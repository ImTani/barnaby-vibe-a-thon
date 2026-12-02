"""One operation at a time, and nothing lost: Settings changes made during a swap, failures while applying them,
brain settings that wait for the turn in progress, and the Settings payload's additions."""
import asyncio
import time

import httpx
import pytest

from barnaby.store import Store


class FakeWorker:
    """Enough of a worker for the server: `kind` is the backend it is ("provider" or "claude-code")."""

    def __init__(self, kind="provider", gate=None, fail_reload=False, fail_ask_early=False):
        self.kind, self.gate, self.fail_reload, self.fail_ask_early = kind, gate, fail_reload, fail_ask_early
        self.busy, self.turn, self.refreshed, self.closed = False, 0, 0, 0

    async def refresh(self):
        if self.gate:
            await self.gate.wait()
        self.refreshed += 1

    async def close(self):
        self.closed += 1

    async def reload_servers(self, names):
        if self.fail_reload:
            raise RuntimeError("MCP server close failed")

    async def ask(self, text):
        from barnaby.events import bus
        if self.fail_ask_early:
            raise RuntimeError("broke before the turn began")
        self.turn += 1
        bus.emit("turn.start", turn=self.turn, text=text)
        bus.emit("say", turn=self.turn, text="ok", final=True)
        bus.emit("turn.end", turn=self.turn)
        return "ok"


@pytest.fixture
def core(tmp_path, monkeypatch):
    """The server with a temporary store, a fake worker, and fresh_worker/matches that follow the store's mode."""
    from barnaby import brain, config, server, setup_routes, voice_routes
    s = Store(tmp_path / "setup", dotenv=tmp_path / "none", environ={})
    for mod in (setup_routes, config, brain, voice_routes):
        monkeypatch.setattr(mod, "store", s)
    snapshot = dict(vars(config.settings))
    config.settings.reload()
    monkeypatch.setattr(server, "worker", FakeWorker(config.settings.worker_backend))
    monkeypatch.setattr(server, "matches", lambda w: w.kind == config.settings.worker_backend)
    monkeypatch.setattr(server, "fresh_worker", lambda: FakeWorker(config.settings.worker_backend))
    monkeypatch.setattr(server, "_setup_pending", False)
    monkeypatch.setattr(server, "_tools_pending", set())
    monkeypatch.setattr(brain, "claude_code", lambda *a, **kw: {"found": False, "signed_in": False})
    yield server, s, config.settings
    config.settings.__dict__.update(snapshot)


def events_of(q):
    out = []
    while not q.empty():
        out.append(q.get_nowait())
    return out


async def test_a_settings_change_during_a_swap_is_not_lost(core):
    server, store, settings = core
    gate = asyncio.Event()
    server.worker = FakeWorker("provider", gate)
    store.update({"BARNABY_PROVIDER_MODEL": "model-two"})
    first = asyncio.create_task(server.apply_setup(True))       # PUT #1: refreshing the worker
    await asyncio.sleep(0.05)
    store.update({"BARNABY_WORKER_BACKEND": "claude-code"})     # PUT #2 arrives meanwhile
    assert await server.apply_setup(True) == "after_turn"
    gate.set()
    assert await first == "now"
    assert server._setup_pending is False and settings.worker_backend == "claude-code"
    assert server.worker.kind == "claude-code"                  # applied by #1's drain, not left for later
    assert not server.api_busy()


async def test_a_failing_reload_neither_hangs_the_turn_nor_fails_every_later_one(core):
    from barnaby.events import bus
    server, store, settings = core
    server.worker = FakeWorker(fail_reload=True)
    server._tools_pending.add("shop")
    q = bus.subscribe(replay=0)
    try:
        assert await server._take()
        await server._ask("hello")
        seen = events_of(q)
    finally:
        bus.unsubscribe(q)
    kinds = [e.type for e in seen]
    assert "turn.start" in kinds and kinds[-1] == "turn.end"
    assert any(e.type == "log" and "Reloading the tools failed" in e.data["text"] for e in seen)
    assert not server._tools_pending and not server.api_busy()


async def test_a_turn_that_fails_before_it_starts_still_tells_the_display(core):
    from barnaby.events import bus
    server, store, settings = core
    server.worker = FakeWorker(fail_ask_early=True)
    q = bus.subscribe(replay=0)
    try:
        assert await server._take()
        await server._ask("hello")
        kinds = [(e.type, e.data.get("text")) for e in events_of(q) if e.type != "log"]
    finally:
        bus.unsubscribe(q)
    assert kinds == [("turn.start", "hello"), ("say", server.APOLOGY), ("turn.end", None)]
    assert not server.api_busy()


async def test_a_successful_connect_is_kept_when_attaching_its_tools_fails(core, monkeypatch):
    from barnaby.events import bus
    from barnaby.systems import System
    server, store, settings = core
    server.worker = FakeWorker(fail_reload=True)
    s = System("shop", "the shop", "C:/nowhere", "http://127.0.0.1:9")

    async def connect(system):
        server.registry.systems[system.name] = system
        return {"ok": True, "discovered": 1, "exposed": []}
    monkeypatch.setattr(server.registry, "connect", connect)
    monkeypatch.setattr(server.registry, "save", lambda: None)
    monkeypatch.setitem(server.registry.systems, "placeholder", s)       # restores the registry afterwards
    q = bus.subscribe(replay=0)
    try:
        assert await server._take()
        await server._connect(s)
        seen = events_of(q)
    finally:
        bus.unsubscribe(q)
        server.registry.systems.pop("shop", None)
    assert not any(e.type == "system.failed" for e in seen)
    assert any(e.type == "log" and "Reloading the tools failed" in e.data["text"] for e in seen)
    assert not server.api_busy()


async def test_a_management_change_succeeds_even_if_reloading_fails(core, monkeypatch):
    from barnaby.systems import System
    server, store, settings = core
    server.worker = FakeWorker(fail_reload=True)
    s = System("shop", "the shop", "C:/nowhere", "http://127.0.0.1:9")
    monkeypatch.setitem(server.registry.systems, "shop", s)

    async def rescan(system):
        return {"ok": True, "discovered": 1, "exposed": []}
    monkeypatch.setattr(server.registry, "rescan", rescan)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app), base_url="http://127.0.0.1:8700") as c:
        r = await c.post("/api/systems/shop/rescan")
    assert r.status_code == 200 and r.json()["ok"] is True and not server.api_busy()


async def test_brain_settings_wait_for_the_turn_in_progress(core):
    from barnaby.events import bus
    server, store, settings = core
    assert settings.worker_backend == "provider"
    q = bus.subscribe(replay=0)
    try:
        assert await server._take()                               # a turn is running
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app),
                                     base_url="http://127.0.0.1:8700") as c:
            r = await c.put("/api/setup", json={"brain": {"mode": "claude-code"}, "look": {"theme": "dark"}})
        assert r.status_code == 200 and r.json()["brain"]["mode"] == "claude-code"   # what was saved
        assert settings.worker_backend == "provider"                # the running turn (and its Build) keep theirs
        assert settings.theme == "dark"                             # the rest applies at once
        assert [e.data["applied"] for e in events_of(q) if e.type == "setup.changed"] == ["after_turn"]
        await server._let_go()                                      # the turn ends
    finally:
        bus.unsubscribe(q)
    assert settings.worker_backend == "claude-code" and server.worker.kind == "claude-code"


def test_settings_show_claude_code_whatever_the_brain(core, monkeypatch):
    from fastapi.testclient import TestClient
    from barnaby import brain
    server, store, settings = core
    client = TestClient(server.app, base_url="http://127.0.0.1:8700")
    assert client.get("/api/setup").json()["brain"]["claude_code"] == {
        "found": False, "signed_in": False, "version": "", "auth_method": ""}
    monkeypatch.setattr(brain, "claude_code", lambda *a, **kw: {
        "found": True, "signed_in": True, "version": "2.1.0", "auth_method": "claude.ai", "path": "x", "bundled": True})
    assert client.get("/api/setup").json()["brain"]["claude_code"] == {
        "found": True, "signed_in": True, "version": "2.1.0", "auth_method": "claude.ai"}


def test_whisper_language_is_a_code_whisper_knows(core):
    from fastapi.testclient import TestClient
    server, store, settings = core
    client = TestClient(server.app, base_url="http://127.0.0.1:8700")
    assert client.put("/api/setup", json={"voice": {"whisper_language": " EN "}}).json()["voice"]["whisper_language"] == "en"
    assert client.put("/api/setup", json={"voice": {"whisper_language": "auto"}}).status_code == 200
    for bad in ("english", "xx", "en-GB;rm"):
        r = client.put("/api/setup", json={"voice": {"whisper_language": bad}})
        assert r.status_code == 422 and "language code" in r.json()["detail"]
    assert store.get("WHISPER_LANGUAGE") == "auto"


async def test_the_voice_check_runs_off_the_event_loop(core, monkeypatch):
    from barnaby import voice_routes
    server, store, settings = core

    def slow_checks():
        time.sleep(0.5)
        return []
    monkeypatch.setattr(voice_routes, "voice_checks", slow_checks)
    ticks = 0

    async def ticker():
        nonlocal ticks
        while True:
            await asyncio.sleep(0.02)
            ticks += 1
    t = asyncio.create_task(ticker())
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=server.app),
                                     base_url="http://127.0.0.1:8700") as c:
            r = await c.post("/api/setup/test", json={"target": "voice"})
    finally:
        t.cancel()
    assert r.json()["ok"] is True and ticks >= 10


def test_an_old_byom_model_survives_saving_the_same_provider(tmp_path, monkeypatch):
    from barnaby import config
    (tmp_path / ".env").write_text("BARNABY_WORKER_BACKEND=byom\nBARNABY_BYOM_MODEL=openai:gpt-4.1\n")
    s = Store(tmp_path / "setup", dotenv=tmp_path / ".env", environ={})
    monkeypatch.setattr(config, "store", s)
    assert config.resolve_brain()["model"] == "gpt-4.1"
    s.update({"BARNABY_PROVIDER": "openai"})
    assert config.resolve_brain() | {} == {**config.resolve_brain(), "provider": "openai", "model": "gpt-4.1"}
    s.update({"BARNABY_PROVIDER": "anthropic", "BARNABY_PROVIDER_MODEL": ""})     # another provider: its default
    assert config.resolve_brain()["model"] == config.PROVIDERS["anthropic"]["default_model"]
    (tmp_path / ".env").write_text("BARNABY_WORKER_BACKEND=api\nBARNABY_WORKER_MODEL=claude-old\n")
    s = Store(tmp_path / "setup2", dotenv=tmp_path / ".env", environ={})
    monkeypatch.setattr(config, "store", s)
    s.update({"BARNABY_PROVIDER": "anthropic"})
    assert config.resolve_brain()["model"] == "claude-old"


async def test_the_builder_model_setting_never_reaches_claude_code(monkeypatch, tmp_path):
    import claude_agent_sdk
    from barnaby import build
    from barnaby.config import settings
    from barnaby.systems import System
    monkeypatch.setattr(settings, "worker_backend", "claude-code")
    monkeypatch.setattr(settings, "worker_model", "claude-opus-5-5")
    monkeypatch.setattr(settings, "provider_model", "anthropic/claude-sonnet-5.5")
    monkeypatch.setattr(settings, "builder_model_override", "openai/gpt-6.2-sol")
    seen = {}

    async def query(prompt, options):
        seen["model"] = options.model
        return
        yield
    monkeypatch.setattr(claude_agent_sdk, "query", query)
    await build._write_claude(System("shop", "the shop", str(tmp_path), "http://127.0.0.1:9"), tmp_path, "go")
    assert seen["model"] == "claude-opus-5-5"
    assert settings.builder_model == "openai/gpt-6.2-sol"          # the provider writer's
