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
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

import httpx
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from .config import ROOT, settings
from .events import bus, redact
from .policy import approvals
from .profiles import PROFILES
from .systems import NAME_RULE, System, registry, valid_name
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

# One operation at a time: a turn, a connection, a management change (Settings, What he can do) or applying a
# Settings change. Whoever holds the lock applies what waited for it (the drain) before letting go, so nothing that
# arrives meanwhile is lost. It is only ever taken when free, never waited for: a request that finds Barnaby busy is
# refused with a 409, not queued.
_lock = asyncio.Lock()
_setup_pending = False              # Settings changed the brain: apply it (settings and worker) between operations
_tools_pending: set[str] = set()    # servers whose tools changed outside a turn: reload them between operations
_running: asyncio.Task | None = None   # the turn or connection in progress (kept referenced while it runs)


def api_busy():
    return worker.busy or _lock.locked()


async def _take() -> bool:
    """Take the lock if it is free. It never waits: free, acquire() returns at once, with no await point between
    the check and the taking."""
    if api_busy():
        return False
    await _lock.acquire()
    return True


async def _let_go() -> None:
    try:
        await _drain()
    finally:
        _lock.release()


@asynccontextmanager
async def operation():
    if not await _take():
        raise HTTPException(409, "Wait for the current operation to finish.")
    try:
        yield
    finally:
        await _let_go()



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
    global _running
    if not await _take():
        return JSONResponse({"ok": False, "error": "busy"}, status_code=409)
    _running = asyncio.create_task(_ask(body.text))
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
    global _running
    if body.profile:
        if body.profile not in PROFILES:
            raise HTTPException(422, "Unknown system profile.")
        s = PROFILES[body.profile]()
    else:
        if not valid_name(body.name):
            raise HTTPException(422, NAME_RULE)
        if not body.repo or not body.base_url:
            raise HTTPException(422, "A repository folder and base URL are required.")
        from .setup_routes import validate_url
        validate_url(body.base_url, ("http", "https"))
        s = System(name=body.name, title=body.title or body.name, repo=body.repo, base_url=body.base_url,
                   start=body.start, env=body.env, starter=body.starter, denied=body.denied, currency=body.currency)
    if not await _take():
        raise HTTPException(409, "Wait for the current operation to finish.")
    _running = asyncio.create_task(_connect(s))
    return {"ok": True, "system": s.name}


async def apply_setup(brain_changed: bool = True) -> str:
    """A Settings change: "now" if it was applied at once, "after_turn" if the operation in progress applies it as
    it ends. A brain change (mode, provider, model, key) takes effect only here, between turns: until then the turn
    in progress, and any Build it starts, keeps the brain it began with."""
    global _setup_pending
    if brain_changed:
        _setup_pending = True
    if not await _take():
        return "after_turn"
    await _let_go()
    return "now"


def _failed_quietly(what: str, exc: BaseException) -> None:
    bus.emit("log", level="error", text=f"{what}: {type(exc).__name__}: {exc}")


async def _drain() -> None:
    """Apply what waited for Barnaby to be free, while the lock is held: a brain change first (Settings' brain
    settings take effect here, then the worker refreshes or is replaced), then the servers whose tools changed. It
    loops until nothing is left, so a change made while it awaits is applied too; each flag is cleared before the
    await that applies it. Never raises: a failure is logged and the rest goes ahead."""
    global worker, _setup_pending
    while _setup_pending or _tools_pending:
        if _setup_pending:
            _setup_pending = False
            try:
                settings.reload()
                if matches(worker):
                    await worker.refresh()
                else:
                    old, worker = worker, fresh_worker()
                    _contexts.clear()
                    await old.close()
            except Exception as exc:  # noqa: BLE001 - logged; the next operation goes ahead
                _failed_quietly("Applying the brain settings failed", exc)
            continue
        names = set(_tools_pending)
        _tools_pending.clear()
        try:
            await worker.reload_servers(names)
        except Exception as exc:  # noqa: BLE001
            _failed_quietly("Reloading the tools failed", exc)


APOLOGY = "I'm terribly sorry, something went wrong on my side."


async def _ask(text: str):
    """A turn, holding the lock. The display always hears how it ended: the worker reports its own failures; one
    that got past it still gets a turn.start (if the worker never sent one), the apology and a turn.end."""
    try:
        await _drain()
        before = getattr(worker, "turn", 0)
        try:
            await worker.ask(text)
        except Exception as exc:  # noqa: BLE001
            turn = getattr(worker, "turn", 0)
            if turn <= before:
                turn = before + 1
                with contextlib.suppress(Exception):
                    worker.turn = turn
                bus.emit("turn.start", turn=turn, text=text)
            _failed_quietly("The turn failed", exc)
            bus.emit("say", turn=turn, text=APOLOGY, final=True)
            bus.emit("turn.end", turn=turn)
    finally:
        await _let_go()


async def _connect(s: System):
    before = registry.systems.get(s.name)
    try:
        try:
            result = await registry.connect(s)
        except Exception as exc:  # noqa: BLE001
            # Registry failures always emit a terminal event, so the connect form leaves its busy state.
            registry._failed(s, before, redact(str(exc))[:500])
            return
        if result.get("ok"):
            _tools_pending.add(s.name)          # attached as the lock is let go; a failure there is only logged
        else:
            bus.emit("system.failed", system=s.name, title=s.title, error=result.get("error", "Connection failed."))
    finally:
        await _let_go()


def managed_system(name):
    try:
        return registry.get(name)
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc


async def management_result(s, result):
    """Inside operation(): its servers reload as the operation lets go of the lock."""
    _tools_pending.add(s.name)
    _tools_pending.update(k["server"] for k in s.skills)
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
        return await management_result(s, await registry.disconnect(s))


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


def _page_navigation(request: Request) -> bool:
    """Following a link to the display from another site: a safe top-level GET of the page, never the API."""
    path = request.url.path
    return (request.method in ("GET", "HEAD") and request.headers.get("sec-fetch-mode") == "navigate"
            and request.headers.get("sec-fetch-dest", "document") == "document"
            and (path == "/" or path.startswith("/ui/")))


@app.middleware("http")
async def guard(request: Request, call_next):
    """Only local hosts and same-origin browser requests may access this unauthenticated local API. A link from
    another site may open the display itself (a top-level GET navigation of the page); /api/* stays same-origin."""
    try:
        host = urlsplit("http://" + request.headers.get("host", ""))
        if host.hostname not in {"localhost", "127.0.0.1", "::1"} or host.username or host.password:
            raise ValueError()
        origin = request.headers.get("origin")
        if origin:
            parsed = urlsplit(origin)
            if parsed.scheme != request.url.scheme or parsed.hostname != host.hostname or (parsed.port or (443 if parsed.scheme == "https" else 80)) != (host.port or 80):
                raise ValueError()
        if request.headers.get("sec-fetch-site") == "cross-site" and not _page_navigation(request):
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
