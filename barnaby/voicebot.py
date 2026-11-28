"""The voice bot (voice/bot.py, a Pipecat process in its own venv), started and stopped by the core, as the core
starts the shop (systems.Registry.ensure_running/stop). Settings' voice choices reach it through its environment,
which outranks the .env it reads: BARNABY_LISTEN, SHERPA_WS_URL, WHISPER_DEVICE, and GROQ_API_KEY only when it
listens with Groq (no other key goes to it).
"""
from __future__ import annotations

import asyncio
import os
import subprocess
from urllib.parse import urlparse

import httpx
import psutil

from .config import ROOT, STATE, VOICE_PY
from .events import bus
from .store import store

URL = os.environ.get("BARNABY_VOICE_URL", "http://127.0.0.1:7860").rstrip("/")
KOKORO = (ROOT / "models" / "kokoro" / "kokoro-v1.0.onnx", ROOT / "models" / "kokoro" / "voices-v1.0.bin")


class VoiceBot:
    def __init__(self):
        self.proc: subprocess.Popen | None = None

    @property
    def port(self) -> int:
        return urlparse(URL).port or 7860

    def is_up(self) -> bool:
        try:
            httpx.get(URL + "/", timeout=0.6)
            return True
        except httpx.HTTPError:
            return False

    def ours(self) -> bool:
        return self.proc is not None and self.proc.poll() is None

    def status(self) -> dict:
        return {"running": self.is_up(), "url": URL, "started_by_barnaby": self.ours(),
                "pid": self.proc.pid if self.ours() else None}

    def env(self) -> dict[str, str]:
        listen = store.get("BARNABY_LISTEN")
        extra = {"BARNABY_LISTEN": listen, "WHISPER_DEVICE": store.get("WHISPER_DEVICE"),
                 "BARNABY_VOICE": store.get("BARNABY_VOICE"), "PYTHONIOENCODING": "utf-8"}
        for name in ("WHISPER_MODEL", "WHISPER_LANGUAGE", "GROQ_STT_MODEL", "BARNABY_KOKORO_VOICE", "BARNABY_SPEED", "BARNABY_WAKE"):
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

    async def start(self, wait: float = 90) -> dict:
        if self.is_up():
            return {"ok": True, **self.status()}
        why = self.problem()
        if why:
            return {"ok": False, "error": why, **self.status()}
        STATE.mkdir(parents=True, exist_ok=True)
        log = open(STATE / "voice.log", "a", encoding="utf-8")
        self.proc = subprocess.Popen([str(VOICE_PY), str(ROOT / "voice" / "bot.py"), "-t", "webrtc", "--port",
                                      str(self.port)], cwd=ROOT, env=self.env(), stdout=log, stderr=subprocess.STDOUT,
                                     creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        for _ in range(int(wait * 4)):                 # Whisper and Kokoro load first: up to a minute and a half
            await asyncio.sleep(0.25)
            if self.proc.poll() is not None:
                return {"ok": False, "error": "The voice bot stopped while starting; see .demo/barnaby/voice.log.",
                        **self.status()}
            if self.is_up():
                bus.emit("voice.started", url=URL, pid=self.proc.pid)
                return {"ok": True, **self.status()}
        return {"ok": False, "error": "The voice bot didn't answer in time; see .demo/barnaby/voice.log.",
                **self.status()}

    def stop(self) -> dict:
        """Stop the bot if the core started it (one started by hand is left alone)."""
        if not self.ours():
            return {"ok": not self.is_up(), **self.status(),
                    **({"error": "That voice bot wasn't started here; stop it where it runs."} if self.is_up() else {})}
        try:
            parent = psutil.Process(self.proc.pid)
            for child in parent.children(recursive=True):
                child.kill()
            parent.kill()
            psutil.wait_procs([parent], timeout=5)
        except psutil.Error:
            pass
        self.proc = None
        bus.emit("voice.stopped")
        return {"ok": True, **self.status()}

    async def restart_if_ours(self) -> None:
        """A voice setting changed: a bot the core started picks it up by starting again."""
        if self.ours():
            self.stop()
            await self.start()


voicebot = VoiceBot()
