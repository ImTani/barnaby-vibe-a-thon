"""Keys are redacted value by value, never as JSON text; a key must look like one; nothing is cut before it's
redacted; credential-named variables from .env neither reach children nor show on the bus. All values are fakes."""
import json

import pytest

from barnaby.store import Store


@pytest.fixture
def keys(tmp_path, monkeypatch):
    from barnaby import store as store_module
    s = Store(tmp_path / "setup", dotenv=tmp_path / "none", environ={})
    monkeypatch.setattr(store_module, "store", s)
    return s


@pytest.mark.parametrize("value", ['"', "e", "short1", "has space inside", "tab\tinside-it", "nul\x00inside-it"])
def test_something_that_cant_be_a_key_is_refused(keys, value):
    with pytest.raises(ValueError, match="at least 8 characters"):
        keys.set_secret("GROQ_API_KEY", value)
    assert not keys.secret("GROQ_API_KEY")


def test_the_route_answers_a_bad_key_with_a_422(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    from barnaby import brain, config, server, setup_routes
    s = Store(tmp_path / "setup", dotenv=tmp_path / "none", environ={})
    for mod in (setup_routes, config, brain):
        monkeypatch.setattr(mod, "store", s)
    client = TestClient(server.app, base_url="http://127.0.0.1:8700")
    r = client.put("/api/setup/secret", json={"name": "GROQ_API_KEY", "value": "e"})
    assert r.status_code == 422 and "at least 8 characters" in r.json()["detail"]


def test_a_short_value_left_in_env_never_rewrites_the_stream(tmp_path, monkeypatch):
    from barnaby import store as store_module
    from barnaby.events import Event
    (tmp_path / ".env").write_text('GROQ_API_KEY=e\nOPENAI_API_KEY="\n')
    s = Store(tmp_path / "setup", dotenv=tmp_path / ".env", environ={})
    monkeypatch.setattr(store_module, "store", s)
    line = Event("say", {"turn": 1, "text": "Yes, here we are", "final": True}, id=1).json()
    assert json.loads(line)["data"]["text"] == "Yes, here we are"


def test_a_key_with_json_characters_is_redacted_without_breaking_the_line(tmp_path, monkeypatch):
    from barnaby import store as store_module
    from barnaby.events import EventBus
    key = 'sk-"odd\\key-12345'
    s = Store(tmp_path / "setup", dotenv=tmp_path / "none", environ={"OPENAI_API_KEY": key})
    monkeypatch.setattr(store_module, "store", s)
    bus = EventBus()
    try:
        ev = bus.emit("log", level="error", text=f"Provider said no to {key}", nested={"k": [key]})
        parsed = json.loads(ev.json())
    finally:
        bus._log.close()
    assert key not in ev.json() and parsed["data"]["text"] == "Provider said no to [a key]"


def test_a_cleared_key_is_forgotten_and_a_replaced_one_is_not(keys):
    keys.set_secret("OPENROUTER_API_KEY", "first-test-only-key")
    keys.set_secret("OPENROUTER_API_KEY", "second-test-only-key")
    assert {"first-test-only-key", "second-test-only-key"} <= set(keys.secret_values())   # in-flight errors
    keys.set_secret("OPENROUTER_API_KEY", "")
    assert "second-test-only-key" not in keys.secret_values()


def test_text_is_redacted_before_it_is_cut_short(keys, monkeypatch):
    from barnaby import systems
    from barnaby.events import bus
    from barnaby.toolkit import WorkerState
    key = "test-only-provider-key-0123456789"
    keys.set_secret("OPENROUTER_API_KEY", key)
    q = bus.subscribe(replay=0)
    try:
        WorkerState().note_result(1, "call-1", False, "x" * 590 + key)
        preview = q.get_nowait().data["preview"]
    finally:
        bus.unsubscribe(q)
    assert key[:10] not in preview and preview.endswith("[a key]")
    assert key[:6] not in systems._last_line("y" * 295 + key)


def test_credential_named_variables_from_env_stay_out_of_children_and_off_the_bus(tmp_path, monkeypatch):
    from barnaby import config, store as store_module
    from barnaby.events import redact
    voice = "test-only-elevenlabs-value"
    (tmp_path / ".env").write_text(f"ELEVENLABS_API_KEY={voice}\nSOME_SETTING=kept\n")
    environ = {"PATH": "p", "ELEVENLABS_API_KEY": voice, "SOME_SETTING": "kept", "GITHUB_TOKEN": "test-only-gh-token"}
    s = Store(tmp_path / "setup", dotenv=tmp_path / ".env", environ=environ)
    monkeypatch.setattr(store_module, "store", s)
    monkeypatch.setattr(config, "store", s)
    env = s.child_env()
    assert "ELEVENLABS_API_KEY" not in env and "GITHUB_TOKEN" not in env and env["SOME_SETTING"] == "kept"
    assert s.child_env(extra={"SHOP_API_TOKEN": "the-shops-own"})["SHOP_API_TOKEN"] == "the-shops-own"  # given on purpose
    assert redact(f"voice failed with {voice}") == "voice failed with [a key]"
    monkeypatch.setenv("ELEVENLABS_API_KEY", voice)            # what store.load_env() did with .env's line
    assert config.settings.worker_env()["ELEVENLABS_API_KEY"] == ""    # blanked over the SDK's copy of os.environ
