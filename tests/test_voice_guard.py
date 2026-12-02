"""The voice bot answers only Barnaby's core (voice/guard.py), and the core manages only the bot it started."""
import asyncio
import subprocess
import sys
import time

import httpx
import psutil
import pytest
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient

from voice.guard import HEADER, HEALTH, VoiceGuard, core_origins, write_record

TOKEN = "test-only-voice-token-abcdef"


def pipecat_like_app(token=TOKEN):
    """The runner's app as voice/bot.py leaves it: the guard added first, then Pipecat's own CORS middleware (added
    in pipecat.runner.run.main, so outermost), its origins the core's."""
    app = FastAPI()

    @app.post("/api/offer")
    async def offer(request: Request):
        return {"sdp": "answer", "type": "answer", "got": (await request.json()).get("sdp")}

    app.add_middleware(VoiceGuard, token=token)
    app.add_middleware(CORSMiddleware, allow_origins=core_origins("http://127.0.0.1:8700").split(","),
                       allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
    return app


@pytest.fixture
def bot():
    return TestClient(pipecat_like_app(), base_url="http://127.0.0.1:7860")


def test_a_foreign_page_cannot_reach_the_bot(bot):
    preflight = bot.options("/api/offer", headers={"Origin": "https://evil.example",
                                                   "Access-Control-Request-Method": "POST",
                                                   "Access-Control-Request-Headers": "content-type"})
    assert "access-control-allow-origin" not in preflight.headers
    offer = bot.post("/api/offer", json={"sdp": "x", "type": "offer"}, headers={"Origin": "https://evil.example"})
    assert offer.status_code == 403
    assert "access-control-allow-origin" not in offer.headers
    # even with the token, a rebinding host name is refused
    rebound = bot.post("/api/offer", json={"sdp": "x", "type": "offer"},
                       headers={"Host": "evil.example:7860", HEADER: TOKEN})
    assert rebound.status_code == 403
    assert bot.get(HEALTH).status_code == 403


def test_the_core_with_its_token_is_served(bot):
    assert bot.post("/api/offer", json={"sdp": "x", "type": "offer"}, headers={HEADER: TOKEN}).json()["got"] == "x"
    assert bot.post("/api/offer", json={"sdp": "x", "type": "offer"}, headers={HEADER: TOKEN + "x"}).status_code == 403
    health = bot.get(HEALTH, headers={HEADER: TOKEN})
    assert health.status_code == 200 and health.json()["barnaby_voice"] is True


def test_websockets_need_the_token_too(bot):
    from starlette.websockets import WebSocketDisconnect
    with pytest.raises(WebSocketDisconnect):
        with bot.websocket_connect("/ws-client"):
            pass


def test_no_token_configured_refuses_everything():
    client = TestClient(pipecat_like_app(token=""), base_url="http://127.0.0.1:7860")
    assert client.post("/api/offer", json={}, headers={HEADER: ""}).status_code == 403


@pytest.fixture
def voice_state(tmp_path, monkeypatch):
    from barnaby import voicebot
    monkeypatch.setattr(voicebot, "STATE", tmp_path)
    return voicebot, voicebot.VoiceBot()


async def test_the_offer_proxy_carries_the_token_of_the_bot_the_core_started(voice_state, monkeypatch):
    voicebot, vb = voice_state
    from barnaby import server
    me = psutil.Process()
    write_record(vb.record_path, {"pid": me.pid, "create_time": me.create_time(), "token": TOKEN, "port": 7860})
    monkeypatch.setattr(voicebot, "voicebot", vb)
    real = httpx.AsyncClient

    def through_the_guard(**kw):
        kw.pop("trust_env", None)
        return real(transport=httpx.ASGITransport(app=pipecat_like_app()), **kw)
    monkeypatch.setattr(server.httpx, "AsyncClient", through_the_guard)
    core = TestClient(server.app, base_url="http://127.0.0.1:8700")
    r = core.post("/api/voice/offer", json={"sdp": "mine", "type": "offer"})
    assert r.status_code == 200 and r.json()["got"] == "mine"
    vb.record_path.unlink()                                 # no bot of ours, no token: refused by the bot
    assert core.post("/api/voice/offer", json={"sdp": "mine", "type": "offer"}).status_code == 403


def test_a_recycled_pid_is_not_the_bot(voice_state):
    voicebot, vb = voice_state
    other = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"])
    try:
        write_record(vb.record_path, {"pid": other.pid, "create_time": psutil.Process(other.pid).create_time() - 3600,
                                      "token": TOKEN})
        assert not vb.ours()
        result = vb._kill()
        assert result["ok"] and other.poll() is None          # an unrelated process is never killed
        write_record(vb.record_path, {"pid": other.pid, "create_time": psutil.Process(other.pid).create_time(),
                                      "token": TOKEN})
        assert vb.ours() and vb.token() == TOKEN              # a restarted core still knows the bot it started
    finally:
        other.kill()
        other.wait()


async def test_shutdown_stops_the_bot_barnaby_started(voice_state, monkeypatch):
    voicebot, vb = voice_state
    from barnaby import server
    monkeypatch.setattr(voicebot, "voicebot", vb)

    async def down():
        return "down"
    monkeypatch.setattr(vb, "probe", down)
    monkeypatch.setattr(vb, "probe_sync", lambda: "down")
    child = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)"])
    try:
        write_record(vb.record_path, {"pid": child.pid, "create_time": psutil.Process(child.pid).create_time(),
                                      "token": TOKEN})
        await server.shutdown()
        child.wait(10)
        assert child.returncode is not None and not vb.record_path.exists()
    finally:
        if child.poll() is None:
            child.kill()


async def test_start_refuses_a_port_held_by_something_else(voice_state, monkeypatch):
    voicebot, vb = voice_state

    async def other():
        return "other"
    monkeypatch.setattr(vb, "probe", other)
    monkeypatch.setattr(vb, "_launch", lambda: pytest.fail("must not launch over another server"))
    result = await vb.start()
    assert not result["ok"] and "isn't Barnaby's voice bot" in result["error"] and not result["running"]


async def test_start_waits_by_the_clock_without_blocking_the_loop(voice_state, monkeypatch):
    voicebot, vb = voice_state
    me = psutil.Process()
    monkeypatch.setattr(vb, "problem", lambda: "")
    monkeypatch.setattr(vb, "_launch", lambda: write_record(vb.record_path, {
        "pid": me.pid, "create_time": me.create_time(), "token": TOKEN}))

    async def slow_down():
        await asyncio.sleep(0.3)                    # a refused connection takes this long on Windows, or longer
        return "down"
    monkeypatch.setattr(vb, "probe", slow_down)
    ticks = 0

    async def ticker():
        nonlocal ticks
        while True:
            await asyncio.sleep(0.05)
            ticks += 1
    t = asyncio.create_task(ticker())
    t0 = time.monotonic()
    try:
        result = await vb.start(wait=1)
    finally:
        t.cancel()
    assert not result["ok"] and "in time" in result["error"]
    assert time.monotonic() - t0 < 2.5             # by the clock: not 4 probes per second of `wait`
    assert ticks >= 10                              # the loop kept running throughout


def test_the_bot_hears_from_the_core_on_its_own_port(voice_state, monkeypatch):
    voicebot, vb = voice_state
    monkeypatch.setattr(voicebot.settings, "port", 8899)
    env = vb.env()
    assert env["BARNABY_CORE"] == "http://127.0.0.1:8899"
    assert "*" not in env["PIPECAT_ALLOWED_ORIGINS"] and "http://127.0.0.1:8899" in env["PIPECAT_ALLOWED_ORIGINS"]
    assert "BARNABY_VOICE_TOKEN" not in env


def test_sherpa_needs_an_address_the_person_gave(voice_state, tmp_path, monkeypatch):
    voicebot, vb = voice_state
    from barnaby.store import Store
    s = Store(tmp_path / "setup", dotenv=tmp_path / "none", environ={})
    monkeypatch.setattr(voicebot, "store", s)
    monkeypatch.setattr(voicebot, "VOICE_PY", tmp_path / "python")
    (tmp_path / "python").touch()
    kokoro = tmp_path / "kokoro"
    kokoro.mkdir()
    monkeypatch.setattr(voicebot, "KOKORO", (kokoro / "a", kokoro / "b"))
    for f in voicebot.KOKORO:
        f.touch()
    s.update({"BARNABY_LISTEN": "sherpa"})
    assert "address" in vb.problem()
    assert "SHERPA_WS_URL" not in vb.env()
    s.update({"SHERPA_WS_URL": "ws://127.0.0.1:6007"})
    assert vb.problem() == "" and vb.env()["SHERPA_WS_URL"] == "ws://127.0.0.1:6007"
