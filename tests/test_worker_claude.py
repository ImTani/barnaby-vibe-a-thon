"""The Claude Code worker after an API error: the failed response is read to its end, and the next ask answers itself."""
import asyncio

import pytest
from claude_agent_sdk import AssistantMessage, ResultMessage, TextBlock


def result(sid="s"):
    return ResultMessage(subtype="success", duration_ms=1, duration_api_ms=1, is_error=False, num_turns=1, session_id=sid)


class FakeClient:
    """Buffers as the SDK does: one stream per connection; receive_response() reads until a ResultMessage."""

    def __init__(self, error="server_error"):
        self.q, self.asked, self.error, self.disconnected = asyncio.Queue(), 0, error, 0

    async def query(self, prompt):
        self.asked += 1
        if self.asked == 1:        # the CLI reports the API failure, then ends the response
            self.q.put_nowait(AssistantMessage([TextBlock("API Error: 529 Overloaded")], "m", error=self.error))
            self.q.put_nowait(result())
        else:
            self.q.put_nowait(AssistantMessage([TextBlock(f"Answer to: {prompt}")], "m"))
            self.q.put_nowait(result())

    async def receive_response(self):
        while True:
            m = await self.q.get()
            yield m
            if isinstance(m, ResultMessage):
                return

    async def disconnect(self):
        self.disconnected += 1


@pytest.fixture
def claude_worker(monkeypatch):
    from barnaby import brain
    from barnaby.config import settings
    monkeypatch.setattr(settings, "worker_backend", "claude-code")
    monkeypatch.setattr(brain, "claude_code", lambda *a, **kw: {"found": True, "signed_in": True, "version": "x",
                                                                "path": "claude", "auth_method": "oauth"})
    from barnaby.worker import Worker
    w = Worker()
    w.habit_nudge = lambda *a, **kw: None
    return w


@pytest.mark.parametrize("error", ["server_error", "rate_limit", "billing_error"])
async def test_an_api_error_does_not_shift_later_answers(claude_worker, monkeypatch, error):
    w = claude_worker
    fake = FakeClient(error)

    async def ensure():
        w.client = fake
        return fake
    monkeypatch.setattr(w, "_ensure_client", ensure)
    first = await w.ask("first question")
    assert "sorry" in first.lower()
    assert fake.q.empty()                       # the failed response was read to its end
    assert fake.disconnected == 1 and w.client is None
    assert await w.ask("second question") == "Answer to: second question"
    assert await w.ask("third question") == "Answer to: third question"


async def test_signed_out_still_says_so(claude_worker, monkeypatch):
    from barnaby.events import bus
    w = claude_worker
    fake = FakeClient("authentication_failed")

    async def ensure():
        w.client = fake
        return fake
    monkeypatch.setattr(w, "_ensure_client", ensure)
    q = bus.subscribe(replay=0)
    try:
        said = await w.ask("hello")
        events = []
        while not q.empty():
            events.append(q.get_nowait())
    finally:
        bus.unsubscribe(q)
    assert "signed in" in said
    assert [e.type for e in events][0] == "turn.start" and events[-1].type == "turn.end"
    assert any(e.type == "say" and e.data.get("kind") == "setup" for e in events)


async def test_a_failed_turn_finds_its_cause_off_the_event_loop(claude_worker, monkeypatch):
    import time
    from barnaby import worker as worker_mod
    w = claude_worker
    fake = FakeClient()

    async def ensure():
        w.client = fake
        return fake
    monkeypatch.setattr(w, "_ensure_client", ensure)

    def slow_apology(exc):                  # `claude auth status` can take seconds
        time.sleep(0.5)
        return "sorry", {}
    monkeypatch.setattr(worker_mod, "apology", slow_apology)
    ticks = 0

    async def ticker():
        nonlocal ticks
        while True:
            await asyncio.sleep(0.02)
            ticks += 1
    t = asyncio.create_task(ticker())
    try:
        assert await w.ask("first question") == "sorry"
    finally:
        t.cancel()
    assert ticks >= 10


def test_failed_turns_reuse_a_recent_claude_probe(monkeypatch):
    import time
    from barnaby import brain
    from barnaby.config import settings
    monkeypatch.setattr(settings, "worker_backend", "claude-code")
    calls = []

    def probe():
        calls.append(1)
        return {"found": True, "signed_in": True, "version": "x", "path": "claude", "auth_method": "", "bundled": True}
    monkeypatch.setattr(brain, "_probe_claude", probe)
    brain.forget()
    try:
        for _ in range(3):
            assert brain.apology(RuntimeError("boom"))[1] == {}
        assert len(calls) == 1
        brain._cache["claude"] = (time.monotonic() - 30, brain._cache["claude"][1])
        brain.apology(RuntimeError("boom"))
        assert len(calls) == 2                  # older than 15 s: looked at again, for a sign-out since
    finally:
        brain.forget()
