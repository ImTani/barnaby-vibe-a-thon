"""Barnaby's API + event stream. The display (and later the voice front desk) talk to this.

  GET  /api/state                 systems, exposed/discovered endpoints, pending approvals, busy flag
  POST /api/ask        {text}     start a turn (returns immediately; watch /api/events)
  POST /api/approvals/{id} {approved, via}
  POST /api/connect    {profile} | {name, title, repo, base_url, start?, env?, starter?, denied?, currency?}
  GET  /api/events                Server-Sent Events: every event (see events.py)
"""
from __future__ import annotations

import asyncio
import contextlib
import re
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

import httpx
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from .config import ROOT
from .events import bus
from .policy import approvals
from .profiles import PROFILES
from .systems import System, registry
from .workers import get_worker, fresh_worker, matches

UI = ROOT / "ui"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await shutdown()


async def shutdown() -> None:
    """Barnaby stops: the voice bot he started goes with him (one started by hand stays), and his MCP servers close.
    The systems he started keep running, as they do across his restarts (scripts/demo_reset.py stops those)."""
    from .voicebot import voicebot
    if voicebot.ours():
        with contextlib.suppress(Exception):
            await voicebot.stop()
    with contextlib.suppress(Exception):
        await worker.close()


app = FastAPI(title="Barnaby", lifespan=lifespan)
worker = get_worker()
_operation: asyncio.Task | None = None


def api_busy():
    return worker.busy or (_operation is not None and not _operation.done())


@asynccontextmanager
async def operation():
    global _operation
    if api_busy():
        raise HTTPException(409, "Wait for the current operation to finish.")
    owner = asyncio.current_task()
    _operation = owner
    try:
        yield
    finally:
        if _operation is owner:
            _operation = None
        await apply_setup(False)



class AskIn(BaseModel):
    text: str


class ApprovalIn(BaseModel):
    approved: bool
    via: str = "click"


class ConnectIn(BaseModel):
    profile: str | None = None
    name: str | None = None
    title: str | None = None
    repo: str | None = None
    base_url: str | None = None
    start: list[str] = []
    env: dict[str, str] = {}
    starter: list[str] = []
    denied: list[str] = []
    currency: str = ""          # how its money is written ("£"); left out, amounts go bare


@app.get("/api/state")
def state():
    return {"busy": api_busy(), "systems": [s.summary() for s in list(registry.systems.values())],
            "approvals": approvals.summary()}


@app.post("/api/ask")
async def ask(body: AskIn):
    global _operation
    if api_busy():
        return JSONResponse({"ok": False, "error": "busy"}, status_code=409)
    _operation = asyncio.create_task(_ask(body.text))
    return {"ok": True}


class ConversationIn(BaseModel):
    stash: str | None = None    # the conversation being left: its context is kept under this id
    open: str | None = None     # an earlier conversation to reopen; left out, a fresh one starts


_contexts: dict[str, object] = {}   # the chat contexts of earlier conversations, by the app's conversation id


@app.post("/api/conversation")
async def conversation(body: ConversationIn):
    """Switch the chat while keeping system permissions and approvals."""
    async with operation():
        if body.stash:
            _contexts[body.stash] = worker.context()
        await worker.set_context(_contexts.pop(body.open, None) if body.open else None)
        bus.emit("conversation.switched", stash=body.stash, open=body.open)
        return {"ok": True}


@app.post("/api/approvals/{pid}")
def resolve(pid: str, body: ApprovalIn):
    return {"ok": approvals.resolve(pid, body.approved, body.via)}


@app.post("/api/connect")
async def connect(body: ConnectIn):
    global _operation
    if body.profile:
        if body.profile not in PROFILES:
            raise HTTPException(422, "Unknown system profile.")
        s = PROFILES[body.profile]()
    else:
        if not body.name or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", body.name):
            raise HTTPException(422, "Use a system name containing letters, digits, underscores or hyphens.")
        if not body.repo or not body.base_url:
            raise HTTPException(422, "A repository folder and base URL are required.")
        from .setup_routes import validate_url
        validate_url(body.base_url, ("http", "https"))
        s = System(name=body.name, title=body.title or body.name, repo=body.repo, base_url=body.base_url,
                   start=body.start, env=body.env, starter=body.starter, denied=body.denied, currency=body.currency)
    if api_busy():
        raise HTTPException(409, "Wait for the current operation to finish.")
    _operation = asyncio.create_task(_connect(s))
    return {"ok": True, "system": s.name}


_setup_pending = False
_tools_pending: set[str] = set()
_apply_lock = asyncio.Lock()


async def apply_setup(brain_changed: bool = True) -> str:
    """Apply brain changes between operations and reserve the worker while its clients close."""
    global worker, _setup_pending, _operation
    if brain_changed:
        _setup_pending = True
    owner = asyncio.current_task()
    if worker.busy or (_operation is not None and _operation is not owner and not _operation.done()):
        return "after_turn"
    reserved = _operation is None or _operation.done()
    if reserved:
        _operation = owner
    try:
        async with _apply_lock:
            if worker.busy:
                return "after_turn"
            if _setup_pending:
                if matches(worker):
                    await worker.refresh()
                else:
                    await worker.close()
                    worker = fresh_worker()
                    _contexts.clear()
                _setup_pending = False
            if _tools_pending:
                names = set(_tools_pending)
                await worker.reload_servers(names)
                _tools_pending.difference_update(names)
        return "now"
    finally:
        if reserved and _operation is owner:
            _operation = None



async def _ask(text: str):
    global _operation
    await apply_setup(False)
    try:
        await worker.ask(text)
    finally:
        if _operation is asyncio.current_task():
            _operation = None
        await apply_setup(False)


async def _connect(s: System):
    global _operation
    before = registry.systems.get(s.name)
    try:
        result = await registry.connect(s)
        if result.get("ok"):
            _tools_pending.add(s.name)
            await apply_setup(False)
        else:
            bus.emit("system.failed", system=s.name, title=s.title, error=result.get("error", "Connection failed."))
    except Exception as exc:
        from .store import store
        text = str(exc)
        for secret in store.secret_values():
            text = text.replace(secret, "[redacted]")
        # Registry failures always emit a terminal event, so the connect form leaves its busy state.
        registry._failed(s, before, text[:500])
    finally:
        if _operation is asyncio.current_task():
            _operation = None
        await apply_setup(False)


def managed_system(name):
    try:
        return registry.get(name)
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc


async def management_result(s, result):
    _tools_pending.add(s.name)
    _tools_pending.update(k["server"] for k in s.skills)
    await apply_setup(False)
    return JSONResponse(result, status_code=200 if result.get("ok") else 400)


@app.post("/api/systems/{name}/keys/revoke")
async def revoke_key(name: str, request: Request):
    async with operation():
        s = managed_system(name)
        from .setup_routes import json_body
        body = await json_body(request)
        endpoint = body.get("endpoint") if isinstance(body, dict) else None
        if not isinstance(endpoint, str):
            raise HTTPException(422, "An endpoint is required.")
        return await management_result(s, await registry.revoke(s, endpoint))


@app.delete("/api/systems/{name}/skills/{tool}")
async def remove_skill(name: str, tool: str):
    async with operation():
        s = managed_system(name)
        _tools_pending.update(k["server"] for k in s.skills)
        return await management_result(s, registry.remove_skill(s, tool))


@app.post("/api/systems/{name}/rescan")
async def rescan(name: str):
    async with operation():
        s = managed_system(name)
        return await management_result(s, await registry.rescan(s))


@app.delete("/api/systems/{name}")
async def disconnect(name: str):
    async with operation():
        s = managed_system(name)
        return await management_result(s, registry.disconnect(s))


@app.post("/api/systems/{name}/builds/{sha}/undo")
async def undo_build(name: str, sha: str, request: Request):
    async with operation():
        s = managed_system(name)
        from .setup_routes import json_body
        body = await json_body(request)
        if not isinstance(body, dict) or body.get("confirm") is not True:
            raise HTTPException(422, "Confirm the build undo first.")
        return await management_result(s, await registry.undo_build(s, sha))


from .setup_routes import router as setup_router
app.include_router(setup_router)
from .voice_routes import router as voice_router
app.include_router(voice_router)


@app.get("/api/events")
async def events(request: Request):
    q = bus.subscribe()

    async def gen():
        try:
            while not await request.is_disconnected():
                try:
                    ev = await asyncio.wait_for(q.get(), 15)
                    yield {"event": "message", "id": str(ev.id), "data": ev.json()}
                except TimeoutError:
                    yield {"event": "ping", "data": "{}"}
        finally:
            bus.unsubscribe(q)

    return EventSourceResponse(gen())


_voice_lock = asyncio.Lock()
_voice_restart_task = None
_voice_generation = 0


def restart_voice():
    global _voice_restart_task, _voice_generation
    _voice_generation += 1
    if _voice_restart_task and not _voice_restart_task.done():
        return
    async def run():
        from .voicebot import voicebot
        async with _voice_lock:
            while True:
                generation = _voice_generation
                await voicebot.restart_if_ours()
                if generation == _voice_generation:
                    break
    _voice_restart_task = asyncio.create_task(run())


@app.get("/api/voice/status")
def voice_status():
    from .voicebot import voicebot
    return voicebot.status()


@app.post("/api/voice/start")
async def voice_start():
    from .voicebot import voicebot
    async with _voice_lock:
        result = await voicebot.start()
    return JSONResponse(result, status_code=200 if result.get("ok") else 400)


@app.post("/api/voice/stop")
async def voice_stop():
    from .voicebot import voicebot
    async with _voice_lock:
        result = await voicebot.stop()
    return JSONResponse(result, status_code=200 if result.get("ok") else 400)


async def _voice_proxy(method: str, request: Request, timeout: float):
    """Same-origin proxy for the voice bot's WebRTC offer (Pipecat SmallWebRTC on :7860). The bot only answers the
    core: the proxy adds its token (voice/guard.py), so no web page can reach the bot itself."""
    from .voicebot import URL, voicebot
    try:
        async with httpx.AsyncClient(timeout=timeout, trust_env=False) as c:
            r = await c.request(method, f"{URL}/api/offer", content=await request.body(),
                                headers={"Content-Type": "application/json", **voicebot.headers()})
    except httpx.HTTPError:
        return JSONResponse({"detail": "The voice bot isn't answering. Start it in Settings."}, status_code=503)
    try:
        body = r.json()
    except ValueError:
        body = {"detail": r.text[:300]}
    return JSONResponse(body, status_code=r.status_code)


@app.post("/api/voice/offer")
async def voice_offer(request: Request):
    return await _voice_proxy("POST", request, 20)


@app.patch("/api/voice/offer")
async def voice_ice(request: Request):
    return await _voice_proxy("PATCH", request, 10)


@app.middleware("http")
async def guard(request: Request, call_next):
    """Only local hosts and same-origin browser requests may access this unauthenticated local API."""
    try:
        host = urlsplit("http://" + request.headers.get("host", ""))
        allowed = {"localhost", "127.0.0.1", "::1"}
        if request.client and request.client.host == "testclient":
            allowed.add("testserver")
        if host.hostname not in allowed or host.username or host.password:
            raise ValueError()
        origin = request.headers.get("origin")
        if origin:
            parsed = urlsplit(origin)
            if parsed.scheme != request.url.scheme or parsed.hostname != host.hostname or (parsed.port or (443 if parsed.scheme == "https" else 80)) != (host.port or 80):
                raise ValueError()
        if request.headers.get("sec-fetch-site") == "cross-site":
            raise ValueError()
    except ValueError:
        return JSONResponse({"detail": "Only local, same-origin requests are allowed."}, status_code=403)
    return await call_next(request)


@app.middleware("http")
async def revalidate_ui(request: Request, call_next):
    """The display's files are checked with the server on every load (a 304 when unchanged), so an updated app.js
    or skin is never shown stale from the browser's cache."""
    response = await call_next(request)
    if request.url.path == "/" or request.url.path.startswith("/ui/"):
        response.headers["Cache-Control"] = "no-cache"
    return response


if UI.exists():
    app.mount("/ui", StaticFiles(directory=UI), name="ui")


@app.get("/")
def index():
    page = UI / "index.html"
    return FileResponse(page) if page.exists() else JSONResponse({"barnaby": "running", "ui": "not built yet"})
