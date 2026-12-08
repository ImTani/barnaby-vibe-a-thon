"""The voice bot (voice/bot.py, a Pipecat process in its own venv), started and stopped by the core, as the core
starts the shop (systems.Registry.ensure_running/stop). Settings' voice choices reach it through its environment,
which outranks the .env it reads: BARNABY_LISTEN, SHERPA_WS_URL, WHISPER_DEVICE, and GROQ_API_KEY only when it
listens with Groq (no other key goes to it).

Only the core may use the bot (voice/guard.py): each launch gets a fresh token (BARNABY_VOICE_TOKEN), which the
core's /api/voice/offer proxy adds to every request. The launch is recorded in .demo/barnaby/voicebot.json (pid, the
process's start time, token), so a restarted core still knows the bot it started, and never mistakes a recycled pid
for it. A bot started by hand leaves its own token in voicebot-hand.json; the core uses it but never stops that bot.

Nothing here blocks the event loop: probes are async (status() is for the threadpool), deadlines are clock time, and
stopping (a process kill and wait) runs in a thread.
"""
from __future__ import annotations

import asyncio
import os
import secrets
import subprocess
import time
from urllib.parse import urlparse

import httpx
import psutil

from voice.guard import HAND, HEADER, HEALTH, RECORD, core_origins, is_health, read_record, write_record

from .config import ROOT, STATE, VOICE_PY, settings
from .events import bus
from .store import store

URL = os.environ.get("BARNABY_VOICE_URL", "http://127.0.0.1:7860").rstrip("/")
KOKORO = (ROOT / "models" / "kokoro" / "kokoro-v1.0.onnx", ROOT / "models" / "kokoro" / "voices-v1.0.bin")
PROBE_TIMEOUT = 1.5


def same_process(record: dict) -> psutil.Process | None:
    """The process a record names, if it is still that process (its pid and its start time match); else None."""
    try:
        proc = psutil.Process(int(record["pid"]))
        if abs(proc.create_time() - float(record["create_time"])) > 1.0:
            return None                                    # the pid now belongs to something else
        return proc if proc.is_running() else None
    except (KeyError, TypeError, ValueError, psutil.Error):
        return None


def kill_tree(proc: psutil.Process) -> None:
    try:
        for child in proc.children(recursive=True):
            try:
                child.kill()
            except psutil.Error:
                pass
        proc.kill()
        psutil.wait_procs([proc], timeout=5)
    except psutil.Error:
        pass


class VoiceBot:
    def __init__(self):
        self.proc: subprocess.Popen | None = None     # the bot this process launched (for its exit code)

    @property
    def port(self) -> int:
        return urlparse(URL).port or 7860

    @property
    def record_path(self):
        return STATE / RECORD

    # ── whose bot ──
    def launched(self) -> psutil.Process | None:
        """The bot the core started (in this run or an earlier one), while it is still that process."""
        return same_process(read_record(self.record_path))

    def ours(self) -> bool:
        return self.launched() is not None

    def token(self) -> str:
        """The token of the bot that should be answering: the one the core started, else one started by hand."""
        if self.launched():
            return str(read_record(self.record_path).get("token") or "")
        return str(read_record(STATE / HAND).get("token") or "")

    def headers(self) -> dict[str, str]:
        token = self.token()
        return {HEADER: token} if token else {}

    # ── is it up? "bot": the voice bot answers with our token; "other": something else answers there; "down" ──
    @staticmethod
    def _verdict(response: httpx.Response) -> str:
        try:
            return "bot" if response.status_code == 200 and is_health(response.json()) else "other"
        except ValueError:
            return "other"

    async def probe(self) -> str:
        try:
            async with httpx.AsyncClient(timeout=PROBE_TIMEOUT, trust_env=False) as c:
                return self._verdict(await c.get(URL + HEALTH, headers=self.headers()))
        except httpx.HTTPError:
            return "down"

    def probe_sync(self) -> str:
        """For the threadpool (GET /api/setup, /api/voice/status); on the event loop, await probe()."""
        try:
            return self._verdict(httpx.get(URL + HEALTH, headers=self.headers(), timeout=PROBE_TIMEOUT, trust_env=False))
        except httpx.HTTPError:
            return "down"

    def _status(self, state: str) -> dict:
        proc = self.launched()
        out = {"running": state == "bot", "url": URL, "started_by_barnaby": proc is not None,
               "pid": proc.pid if proc else None}
        if state == "other":
            out["error"] = (f"Something else is answering at {URL}, and it isn't Barnaby's voice bot. Stop it, or "
                            "set BARNABY_VOICE_URL to a free port.")
        return out

    def status(self) -> dict:
        return self._status(self.probe_sync())

    async def astatus(self) -> dict:
        return self._status(await self.probe())

    # ── how it runs ──
    def env(self) -> dict[str, str]:
        listen = store.get("BARNABY_LISTEN")
        core = f"http://127.0.0.1:{settings.port}"
        extra = {"BARNABY_LISTEN": listen, "WHISPER_DEVICE": store.get("WHISPER_DEVICE"),
                 "BARNABY_VOICE": store.get("BARNABY_VOICE"), "PYTHONIOENCODING": "utf-8",
                 "BARNABY_CORE": core, "PIPECAT_ALLOWED_ORIGINS": core_origins(core), "BARNABY_STATE": str(STATE)}
        for name in ("WHISPER_MODEL", "WHISPER_LANGUAGE", "GROQ_STT_MODEL", "BARNABY_KOKORO_VOICE", "BARNABY_SPEED", "BARNABY_WAKE", "BARNABY_SPEAK"):
            extra[name] = store.get(name)
        if store.get("SHERPA_WS_URL"):
            extra["SHERPA_WS_URL"] = store.get("SHERPA_WS_URL")
        return store.child_env(keys=("GROQ_API_KEY",) if listen == "groq" else (), extra=extra)

    def problem(self) -> str:
        """Why it can't start, with the fix; "" when it can."""
        if not VOICE_PY.exists():
            return "The voice runtime isn't installed: run `cd runtime/voice && uv sync`."
        if not all(p.exists() for p in KOKORO):
            return ("Kokoro's voice files are missing: put kokoro-v1.0.onnx and voices-v1.0.bin (the kokoro-onnx "
                    "v1.0 model files release) in models/kokoro/.")
        listen = store.get("BARNABY_LISTEN")
        if listen == "groq" and not store.secret("GROQ_API_KEY"):
            return "Listening with Groq needs a Groq key: add it in Settings, or listen with Whisper."
        if listen == "sherpa" and not store.get("SHERPA_WS_URL"):
            return "Listening with sherpa needs its server's address (ws://...) in Settings."
        return ""

    def _launch(self) -> None:
        STATE.mkdir(parents=True, exist_ok=True)
        token = secrets.token_urlsafe(32)
        env = self.env()
        env["BARNABY_VOICE_TOKEN"] = token
        with open(STATE / "voice.log", "a", encoding="utf-8") as log:     # the child keeps its own handle
            self.proc = subprocess.Popen([str(VOICE_PY), str(ROOT / "voice" / "bot.py"), "-t", "webrtc", "--host",
                                          "127.0.0.1", "--port", str(self.port)], cwd=ROOT, env=env, stdout=log,
                                         stderr=subprocess.STDOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        try:
            created = psutil.Process(self.proc.pid).create_time()
        except psutil.Error:
            created = None
        write_record(self.record_path, {"pid": self.proc.pid, "create_time": created, "token": token,
                                        "port": self.port})

    async def start(self, wait: float = 90) -> dict:
        state = await self.probe()
        if state == "bot":
            return {"ok": True, **self._status(state)}
        if state == "other":
            return {"ok": False, **self._status(state)}
        why = self.problem()
        if why:
            return {"ok": False, "error": why, **self._status(state)}
        if not self.ours():                            # one we started that is still loading is waited for, not doubled
            self._launch()
        deadline = time.monotonic() + wait             # Whisper and Kokoro load first: up to a minute and a half
        while time.monotonic() < deadline:
            await asyncio.sleep(0.25)
            proc = self.launched()
            if proc is None:
                return {"ok": False, "error": "The voice bot stopped while starting; see .demo/barnaby/voice.log.",
                        **self._status("down")}
            state = await self.probe()
            if state == "bot":
                bus.emit("voice.started", url=URL, pid=proc.pid)
                return {"ok": True, **self._status(state)}
        return {"ok": False, "error": "The voice bot didn't answer in time; see .demo/barnaby/voice.log.",
                **await self.astatus()}

    def _kill(self) -> dict:
        """Stop the bot if the core started it (one started by hand is left alone). Blocking: run it in a thread."""
        proc = self.launched()
        if proc is None:
            self.record_path.unlink(missing_ok=True)
            state = self.probe_sync()
            if state == "bot":
                return {"ok": False, **self._status(state),
                        "error": "That voice bot wasn't started here; stop it where it runs."}
            return {"ok": True, "stopped": False, **self._status(state)}
        kill_tree(proc)
        self.record_path.unlink(missing_ok=True)
        self.proc = None
        return {"ok": True, "stopped": True, **self._status("down")}

    async def stop(self) -> dict:
        result = await asyncio.to_thread(self._kill)
        if result.pop("stopped", False):
            bus.emit("voice.stopped")
        return result

    async def restart_if_ours(self) -> None:
        """A voice setting changed: a bot the core started picks it up by starting again."""
        if self.ours():
            await self.stop()
            await self.start()


voicebot = VoiceBot()
