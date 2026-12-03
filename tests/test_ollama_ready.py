"""Ollama needs no key, so whether it can think is whether it answers and has the model pulled. The brain check
(brain_state, Settings' `ready`) and Compose's route both ask it, through one short, cached GET of /api/tags. Each
test points the brain at a loopback address: a closed port, or a stub that lists models (with or without the one
chosen). Nothing reaches a real Ollama."""
from __future__ import annotations

import json
import os
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
from fastapi.testclient import TestClient

from barnaby.store import Store


@pytest.fixture
def ox(tmp_path, monkeypatch):
    """A fresh store (nothing from this computer), the brain on Ollama, and no cached probe either side."""
    from barnaby import brain, config, setup_routes, synapse
    environ = {k: os.environ[k] for k in ("PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME")
               if k in os.environ}
    s = Store(tmp_path / "setup", dotenv=tmp_path / "none", environ=environ)
    for mod in (synapse, config, brain, setup_routes):
        monkeypatch.setattr(mod, "store", s)
    snapshot = dict(vars(config.settings))
    monkeypatch.setattr(synapse, "missing", lambda: "")
    brain.forget()
    yield s
    brain.forget()
    config.settings.__dict__.update(snapshot)


def use(s: Store, **values: str) -> None:
    from barnaby.config import settings
    s.update(values)
    settings.reload()


def on_ollama(s: Store, base: str, model: str = "llama3.2", **more: str) -> None:
    use(s, BARNABY_WORKER_BACKEND="provider", BARNABY_PROVIDER="ollama", BARNABY_PROVIDER_MODEL=model,
        BARNABY_PROVIDER_BASE_URL=base, **more)


class Ollama:
    """A loopback stand-in for Ollama's /api/tags: `models` is what it lists (None: it answers 404, as a server that
    isn't Ollama would). Counts the requests, so the cache can be seen."""

    def __init__(self, models: list[str] | None):
        self.models, self.hits = models, 0
        stub = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                stub.hits += 1
                ok = self.path == "/api/tags" and stub.models is not None
                body = json.dumps({"models": [{"name": m, "model": m} for m in stub.models]} if ok
                                  else {"error": "not found"}).encode()
                self.send_response(200 if ok else 404)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *a):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    @property
    def base(self) -> str:
        return f"http://127.0.0.1:{self.server.server_address[1]}/v1"      # as Settings holds it: the /v1 root

    def close(self) -> None:
        self.server.shutdown()
        self.server.server_close()


@pytest.fixture
def stub():
    made: list[Ollama] = []

    def make(models):
        made.append(Ollama(models))
        return made[-1]
    yield make
    for o in made:
        o.close()


def closed_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def test_not_running_is_not_ready_and_says_how_to_start_it(ox):
    from barnaby import brain, synapse
    port = closed_port()
    on_ollama(ox, f"http://127.0.0.1:{port}/v1")
    t0 = time.monotonic()
    b = brain.brain_state()
    assert time.monotonic() - t0 < brain.OLLAMA_TIMEOUT + 1.0             # a closed port fails fast: Settings stays quick
    assert (b["ready"], b["state"]) == (False, "error")
    assert f"127.0.0.1:{port}" in b["detail"] and "/v1" not in b["detail"]   # Ollama's own root, where it was asked
    assert "`ollama serve`" in b["fix"] and "Settings (Brain)" in b["fix"]
    assert b["said"] == "Ollama isn't running on this computer. Settings shows how to start it."
    t0 = time.monotonic()
    r = synapse.compose_route()                                           # the same probe, from the cache
    assert time.monotonic() - t0 < 0.5
    assert (r.ready, r.via, r.state, r.check) == (False, "provider", "warn", "brain")
    assert r.said == "Ollama isn't running on this computer" and "ollama serve" in r.fix
    assert r.detail.startswith("Compose runs on Barnaby's model provider. Ollama isn't answering at")
    words, extra = brain.apology(None)                                    # a failed turn names it
    assert "Ollama isn't running on this computer" in words and extra == {"kind": "setup", "check": "brain"}


def test_running_with_the_model_is_ready_and_asks_once(ox, stub):
    from barnaby import brain, synapse
    o = stub(["qwen3:8b", "llama3.2:latest"])                             # "llama3.2" is Ollama's llama3.2:latest
    on_ollama(ox, o.base)
    b = brain.brain_state()
    assert (b["ready"], b["state"], b["fix"]) == (True, "ok", "")
    r = synapse.compose_route()
    assert (r.ready, r.state, r.model, r.base_url) == (True, "ok", "llama3.2", o.base)
    assert o.hits == 1                                                    # one probe for both, inside its few seconds
    assert brain.brain_state(fresh=True)["ready"] and o.hits == 2         # Settings' Test asks again
    use(ox, BARNABY_COMPOSE_MODEL="qwen3:8b")
    assert synapse.compose_route().ready                                  # Compose's own model, which it has too


def test_running_without_the_model_gives_the_exact_pull(ox, stub):
    from barnaby import brain, synapse
    o = stub(["qwen3:8b"])
    on_ollama(ox, o.base)
    b = brain.brain_state()
    assert (b["ready"], b["state"]) == (False, "missing")
    assert "llama3.2 isn't downloaded" in b["detail"] and "qwen3:8b" in b["detail"]
    assert "`ollama pull llama3.2`" in b["fix"] and "Settings (Brain)" in b["fix"]
    assert b["said"] == "the model llama3.2 isn't downloaded in Ollama yet. Settings shows how to get it."
    r = synapse.compose_route()
    assert (r.ready, r.check, r.model) == (False, "brain", "llama3.2") and "`ollama pull llama3.2`" in r.fix
    # Compose's own model, missing too: it's chosen in Synapse, so the fix (and the section to open) is there
    use(ox, BARNABY_COMPOSE_MODEL="mistral")
    r = synapse.compose_route()
    assert (r.ready, r.check) == (False, "compose")
    assert "`ollama pull mistral`" in r.fix and "Settings (Synapse)" in r.fix and "Brain" not in r.fix
    # a tag is part of the name: "qwen3" is qwen3:latest, which isn't qwen3:8b
    on_ollama(ox, o.base, model="qwen3", BARNABY_COMPOSE_MODEL="")
    assert not brain.brain_state()["ready"]
    on_ollama(ox, o.base, model="qwen3:8b")
    assert brain.brain_state()["ready"]


def test_no_models_at_all_and_a_server_that_isnt_ollama(ox, stub):
    from barnaby import brain
    on_ollama(ox, stub([]).base)
    assert "(it has no models yet)" in brain.brain_state()["detail"]
    # something answers without Ollama's model list (an OpenAI-compatible server in its place): no telling, so the
    # brain's own call decides
    on_ollama(ox, stub(None).base)
    assert brain.brain_state()["ready"]


def test_settings_shows_it(ox, monkeypatch):
    from barnaby import brain, server
    monkeypatch.setattr(brain, "claude_code", lambda *a, **kw: {"found": False, "signed_in": False})
    on_ollama(ox, f"http://127.0.0.1:{closed_port()}/v1")
    d = TestClient(server.app, base_url="http://127.0.0.1:8700").get("/api/setup").json()
    assert d["ready"] is False
    [row] = [c for c in d["checks"] if c["id"] == "brain"]
    assert row["state"] == "error" and "ollama serve" in row["fix"]
    c = d["synapse"]["compose"]
    assert (c["ready"], c["state"], c["uses_model"]) == (False, "warn", "llama3.2") and "Brain" in c["fix"]
