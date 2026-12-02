"""Only Barnaby's core may use the voice bot.

The browser never talks to the bot: it reaches it through the core's same-origin proxy (/api/voice/offer), which adds
the token the bot was given when it started. So every HTTP request and WebSocket the bot serves must come to a
loopback host name (no DNS rebinding) and carry that token; anything else is refused with a 403 before Pipecat's
routes (and its CORS handling) see it. The bot also answers HEALTH itself, so the core can tell its own bot from
any other server on the port.

Where the token comes from:
- the core starts the bot: it makes a token for that launch and passes it in BARNABY_VOICE_TOKEN, and keeps its own
  record (pid, start time, token) in RECORD, so a restarted core still knows its bot;
- someone starts the bot by hand: the bot makes a token and writes it to HAND, where the core on this machine reads it.

Standard library only: the core imports this module, and so does voice/bot.py in the voice runtime.
"""
from __future__ import annotations

import hmac
import json
import os
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

HEADER = "x-barnaby-voice-token"
HEALTH = "/barnaby/health"
LOOPBACK = frozenset({"127.0.0.1", "localhost", "::1"})
RECORD = "voicebot.json"            # the bot the core started: {pid, create_time, token, port}
HAND = "voicebot-hand.json"         # a bot started by hand: {pid, token, port}


def state_dir(root: Path) -> Path:
    """Barnaby's state folder, worked out as barnaby/config.py does (the voice runtime doesn't import the core)."""
    return Path(os.environ.get("BARNABY_STATE") or root / ".demo" / "barnaby")


def host_name(value: str) -> str:
    """The host name in a Host header ("127.0.0.1:7860" -> "127.0.0.1", "[::1]:7860" -> "::1"); "" if unusable."""
    try:
        parsed = urlsplit("http://" + value)
        if parsed.username or parsed.password:
            return ""
        return (parsed.hostname or "").lower()
    except ValueError:
        return ""


def allowed(headers: dict[str, str], token: str) -> bool:
    """A request the bot may serve: to a loopback host, with the token. No token configured: nothing is allowed."""
    given = headers.get(HEADER, "")
    return (host_name(headers.get("host", "")) in LOOPBACK and bool(token)
            and hmac.compare_digest(given.encode("utf-8", "replace"), token.encode("utf-8")))


def is_health(response_json: object) -> bool:
    """Whether a HEALTH reply is the voice bot's own."""
    return isinstance(response_json, dict) and response_json.get("barnaby_voice") is True


class VoiceGuard:
    """ASGI middleware in front of the Pipecat runner's app (see the module docstring)."""

    def __init__(self, app, token: str):
        self.app = app
        self.token = token

    async def __call__(self, scope, receive, send):
        if scope["type"] not in ("http", "websocket"):
            return await self.app(scope, receive, send)
        headers: dict[str, str] = {}
        for k, v in scope.get("headers") or []:
            headers.setdefault(k.decode("latin-1").lower(), v.decode("latin-1"))
        if not allowed(headers, self.token):
            if scope["type"] == "websocket":
                await send({"type": "websocket.close", "code": 4003})     # before accept: an HTTP 403
                return
            return await _json(send, 403, {"detail": "Only Barnaby's core may use the voice bot."})
        if scope["type"] == "http" and scope.get("path") == HEALTH:
            return await _json(send, 200, {"barnaby_voice": True, "pid": os.getpid()})
        return await self.app(scope, receive, send)


async def _json(send, status: int, body: dict) -> None:
    data = json.dumps(body).encode()
    await send({"type": "http.response.start", "status": status,
                "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(data)).encode()),
                            (b"cache-control", b"no-store")]})
    await send({"type": "http.response.body", "body": data})


def read_record(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def write_record(path: Path, record: dict) -> None:
    """Atomic, owner-only where the OS has modes: the token is in it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=path.name, dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(record, f)
        try:
            os.chmod(tmp, 0o600)
        except OSError:
            pass
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def core_origins(core: str) -> str:
    """The origins the core is reached at, for Pipecat's CORS list (PIPECAT_ALLOWED_ORIGINS): never "*"."""
    parts = urlsplit(core)
    port = parts.port or (443 if parts.scheme == "https" else 80)
    return ",".join(f"{parts.scheme}://{h}:{port}" for h in ("127.0.0.1", "localhost"))
