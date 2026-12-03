"""Waiting out a model provider's limits (barnaby/ratelimit.py), against a local stub HTTP server on 127.0.0.1:
no real provider, no network, no real key. Each provider's own model class and SDK makes the requests (Settings'
provider through brain.build_model, pointed at the stub's base URL), so the 429 is read the way a real one is.

  .venv/Scripts/python -m pytest -q tests/test_ratelimit.py
"""
from __future__ import annotations

import asyncio
import json
import threading
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
from pydantic_ai import Agent
from pydantic_ai.capabilities import RetryOnModelErrors

from barnaby import brain, ratelimit, synapse
from barnaby.brain import build_model
from barnaby.config import settings
from barnaby.events import bus
from barnaby.toolkit import jargon

KEY = "test-only-key"

# ── what the providers answer ──
OPENAI_OK = {"id": "c1", "object": "chat.completion", "created": 0, "model": "m", "provider": "stub",
             "choices": [{"index": 0, "message": {"role": "assistant", "content": "OK"}, "finish_reason": "stop"}],
             "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}}
ANTHROPIC_OK = {"id": "msg_1", "type": "message", "role": "assistant", "model": "m",
                "content": [{"type": "text", "text": "OK"}], "stop_reason": "end_turn", "stop_sequence": None,
                "usage": {"input_tokens": 1, "output_tokens": 1}}
GOOGLE_OK = {"candidates": [{"content": {"role": "model", "parts": [{"text": "OK"}]}, "finishReason": "STOP"}],
             "usageMetadata": {"promptTokenCount": 1, "candidatesTokenCount": 1, "totalTokenCount": 2},
             "modelVersion": "m"}
RATE_LIMITED = {"error": {"message": "Rate limit reached for requests", "type": "requests",
                          "code": "rate_limit_exceeded"}}
PER_MINUTE = "GenerateRequestsPerMinutePerProjectPerModel-FreeTier"
PER_DAY = "GenerateRequestsPerDayPerProjectPerModel-FreeTier"


def gemini_429(quota: str = PER_MINUTE, delay: str = "0.2s") -> tuple[int, dict, dict]:
    """Gemini's 429 as AI Studio sends it: RESOURCE_EXHAUSTED, a QuotaFailure naming the quota, a RetryInfo."""
    return 429, {}, {"error": {
        "code": 429, "status": "RESOURCE_EXHAUSTED",
        "message": f"You exceeded your current quota, please check your plan and billing details. Please retry in {delay}.",
        "details": [
            {"@type": "type.googleapis.com/google.rpc.QuotaFailure", "violations": [{
                "quotaMetric": "generativelanguage.googleapis.com/generate_content_free_tier_requests",
                "quotaId": quota, "quotaDimensions": {"location": "global", "model": "m"}, "quotaValue": "15"}]},
            {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": delay}]}}


class Stub:
    """A provider on 127.0.0.1: answers each POST with the next scripted (status, headers, body); the last one
    repeats. `hits` lists the paths asked for."""

    def __init__(self, *script: tuple[int, dict, dict]):
        self.script, self.hits = list(script), []
        stub = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                self.rfile.read(int(self.headers.get("content-length") or 0))
                stub.hits.append(self.path)
                status, headers, body = stub.script.pop(0) if len(stub.script) > 1 else stub.script[0]
                data = json.dumps(body).encode()
                self.send_response(status)
                self.send_header("content-type", "application/json")
                self.send_header("content-length", str(len(data)))
                for k, v in headers.items():
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(data)

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"


@pytest.fixture
def stub():
    made: list[Stub] = []

    def make(*script):
        made.append(Stub(*script))
        return made[-1]
    yield make
    for s in made:
        s.server.shutdown()
        s.server.server_close()


@pytest.fixture
def heard():
    """What went on the bus during the test."""
    q = bus.subscribe(replay=0)
    events: list = []

    def drain():
        while not q.empty():
            events.append(q.get_nowait())
        return events
    yield drain
    bus.unsubscribe(q)


def on_provider(monkeypatch, pid: str) -> None:
    monkeypatch.setattr(settings, "worker_backend", "provider")
    monkeypatch.setattr(settings, "provider", pid)
    monkeypatch.setattr(brain, "brain_state", lambda *a, **kw: {"ready": True, "said": ""})   # the key is the stub's


# Settings' provider, the model id, the stub's base URL under its root, the path the SDK asks, its 429, its answer
PROVIDERS = {
    "openai": ("m", "/v1", "/v1/chat/completions", (429, {"retry-after-ms": "200"}, RATE_LIMITED), OPENAI_OK),
    "openrouter": ("openai/m", "/api/v1", "/api/v1/chat/completions", (429, {"retry-after": "0"}, RATE_LIMITED),
                   OPENAI_OK),
    "groq": ("m", "", "/openai/v1/chat/completions", (429, {"retry-after-ms": "200"}, RATE_LIMITED), OPENAI_OK),
    "anthropic": ("m", "", "/v1/messages", (429, {"retry-after-ms": "200"}, {"type": "error", "error": {
        "type": "rate_limit_error", "message": "This request would exceed your rate limit."}}), ANTHROPIC_OK),
    "google": ("m", "", "/v1beta/models/m:generateContent", gemini_429(), GOOGLE_OK),
}


@pytest.mark.parametrize("pid", list(PROVIDERS))
def test_a_429_with_a_stated_delay_is_waited_out_then_answered(stub, heard, monkeypatch, pid):
    """Each provider's 429 with its stated wait (Retry-After or retry-after-ms; Gemini's retryDelay in the body):
    one labelled wait on the bus, then the answer."""
    on_provider(monkeypatch, pid)
    model_id, root, path, limited, ok = PROVIDERS[pid]
    s = stub(limited, (200, {}, ok))
    agent = Agent(build_model(pid, model_id, s.url + root, api_key=KEY), capabilities=ratelimit.patience())
    assert asyncio.run(agent.run("Which repairs are due?")).output == "OK"
    assert s.hits == [path, path]                              # the SDK's own retries are off: one wait, one retry
    events = [e for e in heard() if e.type.startswith("brain.")]
    assert [e.type for e in events] == ["brain.waiting", "brain.waited"]
    wait = events[0].data
    assert wait["provider"] == pid and wait["why"] == "limit" and wait["who"] == brain.label(pid)
    assert wait["seconds"] <= 0.2 and (wait["retry"], wait["retries"]) == (1, ratelimit.MAX_ATTEMPTS - 1)
    assert wait["text"] == f"Waiting for {brain.label(pid)}" and not jargon(wait["text"] + " " + wait["detail"])
    assert "·" not in wait["text"] + wait["detail"]


def test_the_worker_waits_a_gemini_minute_limit_out_and_the_turn_carries_on(stub, heard, monkeypatch):
    from barnaby.worker_byom import ByomWorker
    on_provider(monkeypatch, "google")
    s = stub(gemini_429(), (200, {}, GOOGLE_OK))
    worker = ByomWorker(model=build_model("google", "m", s.url, api_key=KEY))

    async def go():
        try:
            return await worker.ask("Which repairs are due tomorrow?")
        finally:
            await worker.close()
    assert asyncio.run(go()) == "OK"
    types = [e.type for e in heard()]
    assert types.index("turn.start") < types.index("brain.waiting") < types.index("brain.waited") < types.index("turn.end")
    assert not any(e.type == "say" and e.data.get("kind") == "setup" for e in heard())


def test_gemini_s_daily_allowance_isnt_retried_and_the_apology_says_when_it_starts_again(stub, heard, monkeypatch):
    from barnaby.worker_byom import ByomWorker
    on_provider(monkeypatch, "google")
    s = stub(gemini_429(PER_DAY, "40000s"))
    worker = ByomWorker(model=build_model("google", "m", s.url, api_key=KEY))

    async def go():
        try:
            return await worker.ask("Which repairs are due tomorrow?")
        finally:
            await worker.close()
    said = asyncio.run(go())
    assert len(s.hits) == 1                                   # waiting minutes won't help: no retry, no wait
    assert not any(e.type == "brain.waiting" for e in heard())
    assert said.startswith("I'm terribly sorry, I can't think just now: Google Gemini's allowance is used up for today.")
    assert "midnight Pacific time" in said and "It starts again at" in said
    [final] = [e for e in heard() if e.type == "say" and e.data.get("final")]
    assert final.data["kind"] == "setup" and final.data["check"] == "brain"   # the display offers Open Settings
    assert not jargon(said) and "·" not in said


def test_a_minute_limit_that_outlasts_every_retry_ends_with_a_plain_apology(stub, heard, monkeypatch):
    on_provider(monkeypatch, "openai")
    s = stub((429, {"retry-after-ms": "20"}, RATE_LIMITED))
    agent = Agent(build_model("openai", "m", s.url + "/v1", api_key=KEY), capabilities=ratelimit.patience())
    with pytest.raises(Exception) as caught:
        asyncio.run(agent.run("Which repairs are due?"))
    assert len(s.hits) == ratelimit.MAX_ATTEMPTS               # bounded
    assert sum(e.type == "brain.waiting" for e in heard()) == ratelimit.MAX_ATTEMPTS - 1
    said, why = brain.apology(caught.value)
    assert said == "I'm terribly sorry, OpenAI is limiting how often I may ask just now. Please ask me again in a minute."
    assert why == {} and not jargon(said)


def test_a_stated_wait_beyond_the_cap_isnt_taken_and_says_when(stub, heard, monkeypatch):
    on_provider(monkeypatch, "groq")
    s = stub((429, {"retry-after": "600"}, RATE_LIMITED))
    agent = Agent(build_model("groq", "m", s.url, api_key=KEY), capabilities=ratelimit.patience())
    with pytest.raises(Exception) as caught:
        asyncio.run(agent.run("Which repairs are due?"))
    assert len(s.hits) == 1 and not any(e.type == "brain.waiting" for e in heard())
    said, why = brain.apology(caught.value)
    assert said.startswith("I'm terribly sorry, I can't think just now: Groq's allowance is used up for now. It "
                           "starts again at about ")
    assert why == {"kind": "setup", "check": "brain"} and not jargon(said)


def test_the_build_writer_waits_too(stub, heard, monkeypatch, tmp_path):
    from barnaby.build_writer import ProviderWriter
    on_provider(monkeypatch, "openrouter")
    s = stub((429, {"retry-after": "0"}, RATE_LIMITED), (200, {}, OPENAI_OK))
    writer = ProviderWriter(tmp_path, "shop", model=build_model("openrouter", "openai/m", s.url + "/api/v1",
                                                                 api_key=KEY))
    assert asyncio.run(writer.run("Add a report.")) == "OK"
    types = [e.type for e in heard()]
    assert types[:2] == ["brain.waiting", "brain.waited"] and "growth.build.written" in types
    assert [e.data["ok"] for e in heard() if e.type == "growth.build.written"] == [True]


# ── the words, and when it starts again ──
def test_midnight_pacific_on_both_sides_of_daylight_time():
    assert ratelimit.pacific_midnight(datetime(2026, 12, 3, 20, 0, tzinfo=UTC)) == datetime(2026, 12, 4, 8, 0, tzinfo=UTC)
    assert ratelimit.pacific_midnight(datetime(2026, 7, 1, 6, 30, tzinfo=UTC)) == datetime(2026, 7, 1, 7, 0, tzinfo=UTC)
    assert ratelimit.pacific_midnight(datetime(2026, 3, 8, 12, 0, tzinfo=UTC)) == datetime(2026, 3, 9, 7, 0, tzinfo=UTC)
    assert ratelimit.pacific_midnight(datetime(2026, 11, 1, 12, 0, tzinfo=UTC)) == datetime(2026, 11, 2, 8, 0, tzinfo=UTC)


def test_the_daily_words_name_the_local_time():
    from pydantic_ai import ModelHTTPError, ModelQuotaExceededError
    now = datetime(2026, 12, 3, 20, 0, tzinfo=UTC)
    error = ModelHTTPError.for_category(ModelQuotaExceededError, status_code=429, model_name="m",
                                        body=gemini_429(PER_DAY)[2])
    said = ratelimit.used_up(error, "Google Gemini", now)
    reset = datetime(2026, 12, 4, 8, 0, tzinfo=UTC).astimezone()
    assert f"It starts again at {reset:%H:%M}" in said and "midnight Pacific time" in said
    assert ratelimit.used_up(ModelHTTPError.for_category(ModelQuotaExceededError, status_code=429, model_name="m",
                                                         body=gemini_429(PER_MINUTE)[2]), "Google Gemini") is None


def test_openrouter_s_free_daily_limit_isnt_retried():
    from pydantic_ai import ModelHTTPError, ModelRateLimitError
    body = {"error": {"message": "Rate limit exceeded: free-models-per-day.", "code": 429,
                      "metadata": {"headers": {"X-RateLimit-Reset": "1796428800000"}}}}
    error = ModelHTTPError.for_category(ModelRateLimitError, status_code=429, model_name="openai/m", body=body)
    assert ratelimit.daily(error) and not ratelimit._retryable(error)
    assert "used up for today. It starts again at about" in ratelimit.used_up(error, "OpenRouter")


@pytest.mark.parametrize("out, wait", [
    ('local-backend error: Google Gemini 429: {"status": "RESOURCE_EXHAUSTED", "retryDelay": "17s"}', 17.0),
    ("local-backend error: 429 You exceeded your current quota. Please retry in 17.469s.", 17.469),
    ("local-backend error: Groq 429: Rate limit reached. Please try again in 1m2.5s.", 62.5),
    ("local-backend error: OpenRouter 429: Rate limit exceeded", ratelimit.COMPOSE_FALLBACK),
    ('local-backend error: 429 {"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', None),
    ('local-backend error: 429 {"retryDelay": "300s"}', None),
    ("local-backend error: OpenRouter 404: no such model", None),
])
def test_compose_reads_the_wait_from_synapse_s_output(out, wait):
    assert ratelimit.compose_wait(out) == wait


def compose(monkeypatch, tmp_path, outputs: list[tuple[int, str]]):
    """build_custom on Gemini's route, with synapse._run answering `outputs` in turn (success writes the server)."""
    calls = []

    async def run(args, cwd, timeout=300, env=None):
        calls.append(list(args))
        code, out = outputs.pop(0)
        if code == 0:
            (tmp_path / "hand_back_server.py").write_text("# composed\n", encoding="utf-8")
        return code, out
    monkeypatch.setattr(synapse, "_run", run)
    monkeypatch.setattr(synapse, "_env", lambda route=None: {})
    route = synapse.ComposeRoute("provider", True, "Google Gemini, m", provider="google", model="m",
                                 key_name="GOOGLE_API_KEY")
    return asyncio.run(synapse.build_custom("shop", tmp_path, "hand a bike back", route=route)), calls


def test_compose_waits_out_a_minute_limit_and_tries_once_more(monkeypatch, tmp_path, heard):
    limited = 'local-backend error: Google Gemini 429: {"status": "RESOURCE_EXHAUSTED", "retryDelay": "0.05s"}'
    res, calls = compose(monkeypatch, tmp_path, [(1, limited), (0, "Tool hand_back\nOutput hand_back_server.py")])
    assert res.ok and res.tool == "hand_back" and len(calls) == 2
    types = [e.type for e in heard()]
    assert types == ["synapse.run", "brain.waiting", "brain.waited", "synapse.composed"]
    assert heard()[1].data["who"] == "Google Gemini" and heard()[1].data["why"] == "limit"


def test_compose_doesnt_retry_a_daily_allowance(monkeypatch, tmp_path, heard):
    limited = f'local-backend error: Google Gemini 429: {{"quotaId": "{PER_DAY}"}}'
    res, calls = compose(monkeypatch, tmp_path, [(1, limited), (0, "unused")])
    assert not res.ok and len(calls) == 1
    assert res.reason == "Google Gemini's allowance for today is used up."
    assert not any(e.type == "brain.waiting" for e in heard())


def test_the_one_private_hook_patience_overrides_is_still_there():
    """Patience emits its wait from RetryOnModelErrors._retry_later(delay), pydantic-ai-slim 2.78's sleep before a
    retry: a newer Pydantic AI that renames it fails here, and in the end-to-end tests above."""
    assert callable(getattr(RetryOnModelErrors, "_retry_later", None))
    assert "_retry_later" in ratelimit.Patience.__dict__


def test_settings_test_of_the_brain_says_a_limit_in_plain_words(stub, monkeypatch):
    """Settings' Test sends one request and doesn't wait a limit out: a per-minute limit, or a day's allowance spent,
    reads in plain words rather than the provider's raw error (and doesn't send you to the Settings you're in)."""
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from barnaby import setup_routes
    on_provider(monkeypatch, "google")
    app = FastAPI()
    app.include_router(setup_routes.router)
    client = TestClient(app)
    for script, expect in ((gemini_429(), "limits how often it may be asked"),
                           (gemini_429(PER_DAY, "40000s"), "allowance is used up for today")):
        s = stub(script)
        monkeypatch.setattr(brain, "build_model", lambda s=s: build_model("google", "m", s.url, api_key=KEY))
        r = client.post("/api/setup/test", json={"target": "brain"}).json()
        assert r["ok"] is False and expect in r["detail"], r
        assert "Open Settings" not in r["detail"] and not jargon(r["detail"]) and "·" not in r["detail"]
