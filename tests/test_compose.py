"""Compose on Barnaby's own model provider: Synapse's local Custom mode (`build --custom --local`), the env each provider
gets, the hosted fallback, readiness before the card, plain words for a failure, and Settings. No network, no real
keys: Synapse's runner is replaced, except in the plumbing test, which runs the real CLI against a loopback stub."""
from __future__ import annotations

import json
import os
import shutil
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from barnaby.store import Store

ROOT = Path(__file__).resolve().parents[1]
QUERY = "Given a job id, text the customer and mark the job ready."
FAKE = {"OPENROUTER_API_KEY": "or-fake-key-0001", "ANTHROPIC_API_KEY": "an-fake-key-0002",
        "OPENAI_API_KEY": "oa-fake-key-0003", "GOOGLE_API_KEY": "go-fake-key-0004", "GROQ_API_KEY": "gq-fake-key-0005",
        "SYNAPSE_API_KEY": "sy-fake-key-0006"}


@pytest.fixture
def sx(tmp_path, monkeypatch):
    """A fresh store (nothing from this computer), with a process environment that carries stray model settings and
    an unrelated credential, which no Compose run may inherit."""
    from barnaby import brain, config, setup_routes, synapse
    environ = {k: os.environ[k] for k in ("PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "COMSPEC", "TEMP", "TMP",
                                         "APPDATA", "LOCALAPPDATA") if k in os.environ}
    environ.update({"SYNAPSE_LLM_MODEL": "inherited-model", "SYNAPSE_LLM_BASE_URL": "http://inherited.invalid/v1",
                    "SYNAPSE_LLM_PROVIDER": "grok", "XAI_API_KEY": "xai-stray-key-0007"})
    s = Store(tmp_path / "setup", dotenv=tmp_path / "none", environ=environ)
    for mod in (synapse, config, brain, setup_routes):
        monkeypatch.setattr(mod, "store", s)
    snapshot = dict(vars(config.settings))
    config.settings.reload()
    monkeypatch.setattr(synapse, "missing", lambda: "")
    # no network: Ollama "answers" without a model list, so its readiness can't be told and Compose goes ahead
    # (tests/test_ollama_ready.py asks a real loopback stub)
    monkeypatch.setattr(brain, "_probe_ollama", lambda root: {"up": True, "models": None, "error": ""})
    brain.forget()
    yield s
    brain.forget()
    config.settings.__dict__.update(snapshot)


def use(s: Store, keys: tuple[str, ...] = (), **values: str) -> None:
    from barnaby.config import settings
    for k in keys:
        s.set_secret(k, FAKE[k])
    if values:
        s.update(values)
    settings.reload()


class Runs:
    """Stands in for synapse._run: records each call's args and env; `answer(args)` gives (code, output)."""

    def __init__(self, answer=None):
        self.calls: list[dict] = []
        self.answer = answer or (lambda args: (1, "Composition Failed"))

    async def __call__(self, args, cwd, timeout=300, env=None):
        self.calls.append({"args": list(args), "cwd": cwd, "env": env})
        return self.answer(args)


def compose_with(monkeypatch, tmp_path, answer=None):
    from barnaby import synapse
    runs = Runs(answer)
    monkeypatch.setattr(synapse, "_run", runs)
    import asyncio
    res = asyncio.run(synapse.build_custom("shop", tmp_path, QUERY))
    return res, runs


def drained(q) -> list:
    out = []
    while not q.empty():
        out.append(q.get_nowait())
    return out


def keys_in(env: dict) -> set[str]:
    return {k for k, v in env.items() if v and k.upper().endswith(("_API_KEY", "_TOKEN", "_SECRET"))}


# ── the route, provider by provider ──
@pytest.mark.parametrize("pid, synapse_id, key_env, key_from, model, base", [
    ("openrouter", "openrouter", "OPENROUTER_API_KEY", "OPENROUTER_API_KEY", "anthropic/claude-sonnet-5.5", None),
    ("anthropic", "anthropic", "ANTHROPIC_API_KEY", "ANTHROPIC_API_KEY", "claude-sonnet-5-5", None),
    ("openai", "openai", "OPENAI_API_KEY", "OPENAI_API_KEY", "gpt-6.2-sol", None),
    ("groq", "groq", "GROQ_API_KEY", "GROQ_API_KEY", "openai/gpt-oss-120b", None),
    ("google", "custom", "SYNAPSE_LLM_API_KEY", "GOOGLE_API_KEY", "gemini-3.8-flash",
     "https://generativelanguage.googleapis.com/v1beta/openai"),
    ("ollama", "ollama", None, None, "qwen3", "http://127.0.0.1:11434/v1"),
])
def test_each_provider_composes_locally_with_only_its_own_key(sx, monkeypatch, tmp_path, pid, synapse_id, key_env,
                                                              key_from, model, base):
    from barnaby.config import SYNAPSE_HOME
    use(sx, tuple(FAKE), BARNABY_PROVIDER=pid)               # every key saved, the Synapse key too
    res, runs = compose_with(monkeypatch, tmp_path)
    [call] = runs.calls                                       # no `synapse init`: --local needs none
    assert call["args"] == ["build", "--custom", "--local", "-q", QUERY]
    env = call["env"]
    assert env["SYNAPSE_LLM_PROVIDER"] == synapse_id
    assert env["SYNAPSE_LLM_MODEL"] == model                  # always set: Synapse's own defaults are retired ids
    assert env.get("SYNAPSE_LLM_BASE_URL") == base            # the inherited one never leaks through
    assert keys_in(env) == ({key_env} if key_env else set())  # the provider's key and nothing else
    if key_env:
        assert env[key_env] == FAKE[key_from]
    assert "SYNAPSE_API_KEY" not in env and "XAI_API_KEY" not in env
    assert env["HOME"] == env["USERPROFILE"] == str(SYNAPSE_HOME) and env["SYNAPSE_TELEMETRY"] == "0"
    assert not res.ok


def test_the_model_override_and_the_brains_base_url(sx, monkeypatch, tmp_path):
    from barnaby import synapse
    use(sx, ("OPENAI_API_KEY",), BARNABY_PROVIDER="openai", BARNABY_PROVIDER_MODEL="local-coder",
        BARNABY_PROVIDER_BASE_URL="http://127.0.0.1:8000/v1/")
    r = synapse.compose_route()
    assert (r.model, r.base_url) == ("local-coder", "http://127.0.0.1:8000/v1")       # the brain's, when set
    use(sx, BARNABY_COMPOSE_MODEL="gpt-6.2-sol")
    _, runs = compose_with(monkeypatch, tmp_path)
    env = runs.calls[0]["env"]
    assert env["SYNAPSE_LLM_MODEL"] == "gpt-6.2-sol" and env["SYNAPSE_LLM_BASE_URL"] == "http://127.0.0.1:8000/v1"
    # Groq's SDK root gains the /openai/v1 Synapse's endpoint root has; Gemini always uses its OpenAI-compatible one
    use(sx, ("GROQ_API_KEY",), BARNABY_PROVIDER="groq", BARNABY_PROVIDER_BASE_URL="https://api.groq.com",
        BARNABY_COMPOSE_MODEL="")
    assert synapse.compose_route().base_url == "https://api.groq.com/openai/v1"
    use(sx, ("GOOGLE_API_KEY",), BARNABY_PROVIDER="google", BARNABY_PROVIDER_BASE_URL="https://proxy.example/gemini")
    assert synapse.compose_route().base_url == synapse.GEMINI_OPENAI_URL


def test_claude_code_mode_borrows_a_saved_provider_key_else_falls_back_to_hosted(sx, monkeypatch, tmp_path):
    from barnaby import synapse
    use(sx, BARNABY_WORKER_BACKEND="claude-code")
    r = synapse.compose_route()                                # no key at all: not ready, and nothing runs
    assert not r.ready and "no model provider key" in r.said
    res, runs = compose_with(monkeypatch, tmp_path)
    assert not res.ok and runs.calls == [] and "model provider" in res.reason

    use(sx, ("ANTHROPIC_API_KEY",))                            # OpenRouter is chosen, but Anthropic's key is saved
    r = synapse.compose_route()
    assert (r.ready, r.via, r.provider, r.model) == (True, "provider", "anthropic", "claude-sonnet-5-5")

    sx.set_secret("ANTHROPIC_API_KEY", "")
    use(sx, ("SYNAPSE_API_KEY",))                              # no provider key, a Synapse key: hosted
    (tmp_path / ".synapse").mkdir()
    (tmp_path / ".synapse" / "config.json").write_text(json.dumps({"initialized": True}), encoding="utf-8")
    r = synapse.compose_route()
    assert (r.ready, r.via, r.fallback, r.state) == (True, "hosted", True, "warn")
    assert "failing upstream" in r.detail
    _, runs = compose_with(monkeypatch, tmp_path)
    [call] = runs.calls
    assert call["args"] == ["build", "--custom", "-q", QUERY]
    assert keys_in(call["env"]) == {"SYNAPSE_API_KEY"}


def test_provider_mode_without_its_key_says_so_and_points_at_brain(sx):
    from barnaby import synapse
    r = synapse.compose_route()
    assert (r.ready, r.check) == (False, "brain")
    assert "OpenRouter key" in r.said and "OPENROUTER_API_KEY" in r.detail


# ── the hosted route, and its retired model in plain words ──
HOSTED_RETIRED = """
  ✗  Generation failed  3s
  ╭───────────────────────────────────────────────────────────────────────────────╮
  │  ✗  Composition Failed                                                       │
  │                                                                               │
  │  The model provider is unavailable.  [LLM_UNAVAILABLE]                        │
  │                                                                               │
  │  Details:                                                                     │
  │    Error code: 404 - {'type': 'error', 'error': {'type': 'not_found_error',   │
  │    'message': 'model: claude-sonnet-4-5-20250929 was retired on 2026-11-30'}} │
  │                                                                               │
  │  Session: sess_0000                                                           │
  ╰───────────────────────────────────────────────────────────────────────────────╯
"""


def test_hosted_compose_uses_the_synapse_key_and_names_the_retired_model(sx, monkeypatch, tmp_path):
    from barnaby import synapse
    from barnaby.events import bus
    use(sx, ("SYNAPSE_API_KEY", "OPENROUTER_API_KEY"), BARNABY_COMPOSE_VIA="hosted")
    q = bus.subscribe(replay=0)
    try:
        res, runs = compose_with(monkeypatch, tmp_path, lambda args: (0, "") if args == ["init"] else (1, HOSTED_RETIRED))
    finally:
        bus.unsubscribe(q)
    assert [c["args"][:2] for c in runs.calls] == [["init"], ["build", "--custom"]]      # hosted needs init
    assert "--local" not in runs.calls[1]["args"]
    assert keys_in(runs.calls[1]["env"]) == {"SYNAPSE_API_KEY"}                           # no provider key
    assert not res.ok and synapse.HOSTED_DOWN in res.reason and "Barnaby's model provider" in res.reason
    assert "LLM_UNAVAILABLE" not in res.reason and "404" not in res.reason
    [failed] = [e.data for e in drained(q) if e.type == "synapse.failed"]
    assert failed["reason"] == res.reason and (failed["kind"], failed["check"]) == ("setup", "compose")


def test_hosted_without_a_synapse_key_is_not_ready(sx):
    from barnaby import synapse
    use(sx, ("OPENROUTER_API_KEY",), BARNABY_COMPOSE_VIA="hosted")
    r = synapse.compose_route()
    assert (r.ready, r.via) == (False, "hosted") and "Synapse key" in r.said


@pytest.mark.parametrize("said, words", [
    ("local-backend error: OpenRouter 401: No auth credentials found [LOCAL_BUILD_FAILED]", "turned the key away"),
    ("local-backend error: Anthropic: 401 {\"type\":\"error\"} [LOCAL_BUILD_FAILED]", "turned the key away"),
    ("local-backend error: OpenRouter 402: Insufficient credits [LOCAL_BUILD_FAILED]", "out of credit"),
    ("local-backend error: OpenRouter 404: No endpoints found for x/y [LOCAL_BUILD_FAILED]", "doesn't offer the model"),
    ("local-backend error: OpenRouter 429: rate limited [LOCAL_BUILD_FAILED]", "limiting requests"),
    ("local-backend error: Ollama (local): could not reach http://127.0.0.1:11434/v1/chat/completions (fetch failed) "
     "[LOCAL_BUILD_FAILED]", "couldn't reach"),
    ("local-backend error: generate stage returned no emit_tool_plan call [LOCAL_BUILD_FAILED]", "stronger model"),
])
def test_a_provider_failure_in_plain_words(sx, said, words):
    from barnaby import synapse
    route = synapse.ComposeRoute("provider", True, "", provider="openrouter", model="x/y")
    out = "  ╭──╮\n  │  ✗  Composition Failed  │\n  │  " + said.replace(" [", "\n  │  [") + "  │\n  ╰──╯"
    reason, setup = synapse.failure_reason(1, out, route)
    assert words in reason and "LOCAL_BUILD_FAILED" not in reason
    assert setup == (words != "limiting requests")


def test_a_key_in_synapses_output_is_redacted_before_it_is_cut(sx, monkeypatch, tmp_path):
    import barnaby.store
    from barnaby.events import bus
    monkeypatch.setattr(barnaby.store, "store", sx)          # redaction knows this store's keys
    use(sx, ("OPENROUTER_API_KEY",))
    key = FAKE["OPENROUTER_API_KEY"]
    out = "x" * 3000 + f"\n  │  local-backend error: OpenRouter 418: odd answer for {key}  │\n  │  [LOCAL_BUILD_FAILED]  │\n"
    q = bus.subscribe(replay=0)
    try:
        res, _ = compose_with(monkeypatch, tmp_path, lambda args: (1, out))
    finally:
        bus.unsubscribe(q)
    assert key not in res.output and key not in res.reason and "[a key]" in res.reason
    [failed] = [e.data for e in drained(q) if e.type == "synapse.failed"]
    assert key not in json.dumps(failed) and key[:8] not in failed["output"]


# ── readiness before the card ──
def test_compose_says_why_before_asking_and_asks_only_when_it_can(sx, monkeypatch):
    from barnaby import toolkit
    from barnaby.events import bus
    from barnaby.synapse import CustomResult
    s = SimpleNamespace(name="shop", title="the shop", skills=[], endpoints=lambda: [])
    reg = SimpleNamespace(systems={"shop": s}, get=lambda n: s)
    shown = []

    async def request(**card):
        shown.append(card)
        return False
    monkeypatch.setattr(toolkit, "_registry", lambda: reg)
    monkeypatch.setattr(toolkit, "approvals", SimpleNamespace(request=request))
    import asyncio
    args = {"system": "shop", "description": QUERY}
    q = bus.subscribe(replay=0)
    try:
        said = asyncio.run(toolkit.compose(toolkit.WorkerState(), args))
    finally:
        bus.unsubscribe(q)
    assert shown == [] and "Don't ask the person" in said and "no OpenRouter key yet" in said
    logs = [e.data for e in drained(q) if e.type == "log"]
    assert any(d.get("kind") == "setup" and d.get("check") == "brain" for d in logs)

    use(sx, ("OPENROUTER_API_KEY",))                       # ready: now he asks, and says what it runs on
    asyncio.run(toolkit.compose(toolkit.WorkerState(), args))
    [card] = shown
    assert "OpenRouter" in card["technical"]

    async def compose(system, description, name="", chain=None):
        return CustomResult(False, None, None, 1.0, "noise", reason="OpenRouter turned the key away.")
    reg.compose = compose

    async def yes(**card):
        return True
    monkeypatch.setattr(toolkit, "approvals", SimpleNamespace(request=yes))
    said = asyncio.run(toolkit.compose(toolkit.WorkerState(), args))
    assert "OpenRouter turned the key away." in said and "noise" not in said


# ── Settings ──
@pytest.fixture
def client(sx, monkeypatch):
    from barnaby import brain, server
    monkeypatch.setattr(brain, "claude_code", lambda *a, **kw: {"found": False, "signed_in": False})
    return TestClient(server.app, base_url="http://127.0.0.1:8700")


def test_settings_payload_patch_doctor_and_test(client, sx, monkeypatch):
    from barnaby import synapse
    c = client.get("/api/setup").json()["synapse"]["compose"]
    assert (c["via"], c["model"], c["ready"], c["route"]) == ("provider", "", False, "provider")
    assert "OpenRouter" in c["detail"]
    use(sx, ("OPENROUTER_API_KEY",))
    c = client.put("/api/setup", json={"synapse": {"compose": {"model": "x/compose"}}}).json()["synapse"]["compose"]
    assert (c["model"], c["uses_model"], c["ready"], c["state"]) == ("x/compose", "x/compose", True, "ok")
    assert FAKE["OPENROUTER_API_KEY"] not in json.dumps(c)
    c = client.put("/api/setup", json={"synapse": {"compose": {"via": "hosted"}}}).json()["synapse"]["compose"]
    assert (c["via"], c["route"], c["ready"]) == ("hosted", "hosted", False)
    for bad in ({"via": "elsewhere"}, {"model": "two words"}, {"model": 7}, {"colour": "red"}):
        assert client.put("/api/setup", json={"synapse": {"compose": bad}}).status_code == 422
    assert client.put("/api/setup", json={"synapse": {"cli": "x"}}).status_code == 422
    [row] = [r for r in client.get("/api/doctor").json()["checks"] if r["id"] == "compose"]
    assert row["label"] == "Compose" and row["state"] == "warn" and "Synapse key" in row["detail"]
    # Test: readiness only. Not ready says why; ready asks Synapse to read the route, and composes nothing
    t = client.post("/api/setup/test", json={"target": "compose"}).json()
    assert not t["ok"] and "Synapse key" in t["detail"]
    client.put("/api/setup", json={"synapse": {"compose": {"via": "provider", "model": ""}}})
    seen = []

    async def check_route(route):
        seen.append(route)
        return True, f"Synapse would compose on {route.detail}"
    monkeypatch.setattr(synapse, "check_route", check_route)
    t = client.post("/api/setup/test", json={"target": "compose"}).json()
    assert t["ok"] and "OpenRouter" in t["detail"] and seen[0].model == "anthropic/claude-sonnet-5.5"


def test_check_route_reads_synapses_verdict_without_the_key(sx, monkeypatch):
    from barnaby import synapse
    use(sx, ("OPENROUTER_API_KEY",))
    route = synapse.compose_route()
    shown = ("  Provider  OpenRouter (env)\n  API key  or-fa************ (env OPENROUTER_API_KEY)\n  Models\n"
             "  generate  anthropic/claude-sonnet-5.5\n  ✓  Ready — synapse build --local will use OpenRouter.\n")
    runs = Runs(lambda args: (0, shown))
    monkeypatch.setattr(synapse, "_run", runs)
    import asyncio
    ok, detail = asyncio.run(synapse.check_route(route))
    assert ok and "or-fa" not in detail and runs.calls[0]["args"] == ["model"]
    assert runs.calls[0]["env"]["OPENROUTER_API_KEY"] == FAKE["OPENROUTER_API_KEY"]
    runs.answer = lambda args: (0, "╭─╮\n│ OpenRouter not ready │\n│ OpenRouter API key required. Set OPENROUTER_API_KEY. │"
                                   "\n│ Change provider with synapse model set <provider>. │")
    ok, detail = asyncio.run(synapse.check_route(route))
    assert not ok and "API key required" in detail


# ── plumbing: the real CLI, --custom --local, against a loopback OpenAI-compatible stub ──
def _shop() -> Path | None:
    for p in (ROOT / ".demo" / "spokes-and-sprockets", ROOT / "systems" / "spokes-and-sprockets"):
        if (p / "app.py").exists():
            return p
    return None


@pytest.mark.skipif(not shutil.which("node") or not (ROOT / "node_modules" / "@2ndbrainlabs-ai" / "synapse-cli" /
                                                       "dist" / "index.js").exists() or _shop() is None,
                    reason="needs node, the Synapse CLI (npm ci) and the demo shop")
async def test_plumbing_the_real_cli_reaches_the_provider_with_the_right_model(sx, monkeypatch, tmp_path):
    from barnaby import synapse
    monkeypatch.setattr(synapse, "missing", lambda: "")
    repo = tmp_path / "shop"                                  # a copy: the demo shop itself is never touched
    shutil.copytree(_shop(), repo, ignore=shutil.ignore_patterns(".git", ".synapse", "__pycache__", "*.db",
                                                                 "*_server.py", ".env*"))
    home = tmp_path / "synapse-home"                          # its own home, with today's version check done
    (home / ".synapse").mkdir(parents=True)
    version = json.loads((synapse.SYNAPSE_JS / "package.json").read_text(encoding="utf-8"))["version"]
    (home / ".synapse" / ".version-check.json").write_text(json.dumps(
        {"latestVersion": version, "checkedAt": int(time.time() * 1000)}), encoding="utf-8")
    monkeypatch.setattr(synapse, "SYNAPSE_HOME", home)
    seen: list[dict] = []

    class Stub(BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            seen.append({"path": self.path, "model": body.get("model"), "auth": self.headers.get("Authorization"),
                         "tools": [t["function"]["name"] for t in body.get("tools", [])]})
            out = json.dumps({"error": {"message": "stub-model was retired", "type": "not_found"}}).encode()
            self.send_response(404)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(out)))
            self.end_headers()
            self.wfile.write(out)

        def log_message(self, *a):
            pass

    stub = ThreadingHTTPServer(("127.0.0.1", 0), Stub)
    threading.Thread(target=stub.serve_forever, daemon=True).start()
    try:
        use(sx, ("GOOGLE_API_KEY",), BARNABY_PROVIDER="google")
        route = synapse.compose_route()
        assert synapse.SYNAPSE_PROVIDER[route.provider] == "custom"
        route.base_url = f"http://127.0.0.1:{stub.server_address[1]}/v1"     # Google's address, pointed at the stub
        route.model = "stub/compose-model"
        res = await synapse.build_custom("shop", repo, QUERY, route=route)
    finally:
        stub.shutdown()
        stub.server_close()
    assert seen, f"the request never reached the stub:\n{res.output[-1500:]}"
    assert seen[0]["path"] == "/v1/chat/completions" and seen[0]["model"] == "stub/compose-model"
    assert seen[0]["auth"] == f"Bearer {FAKE['GOOGLE_API_KEY']}" and seen[0]["tools"]
    assert not res.ok and "doesn't offer the model stub/compose-model" in res.reason
    assert not (repo / ".synapse" / "config.json").exists()          # no `synapse init` for --local
    assert not list(repo.glob("*_server.py"))
