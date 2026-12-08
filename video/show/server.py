"""Barnaby stage show: serves the pitch's show page and the presenter view, and holds the one shared position
(started, step, blank, the timer) that the show page and the presenter view both follow and drive, over an event
stream. Ported from Quorum's show server (code_cubicle_6/video/v4/show/server.py), without its demo reset, Q&A deck,
sound and phone remote: the presenter is on this machine, so it listens on 127.0.0.1 only.

Run from the repo root:  .venv\\Scripts\\python.exe video\\show\\server.py [port]     (or scripts\\show.ps1)
  show page       http://127.0.0.1:9000/video/show/show.html    (monitor 1: full screen, shared in Meet)
  presenter view  http://127.0.0.1:9000/presenter               (monitor 2)
Served: video/show/ (its web files) and the film engine's own scripts (video/lib.js, components.js, main.js, data.js).
Nothing else in the repo is reachable. It never starts or stops Barnaby; the pre-flight only asks whether he answers.
"""
import asyncio
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlsplit

import httpx
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles

HERE = Path(__file__).resolve().parent          # video/show
VIDEO = HERE.parent                              # video
HOST = "127.0.0.1"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 9000
ENGINE = {"lib.js", "components.js", "main.js", "data.js"}       # the film engine's files the show page loads
WEB = (".html", ".js", ".css", ".json", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".woff2", ".wav", ".mp3")
LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


class Revalidate:
    """The show's Chrome keeps its profile between runs: make it re-check every page and script (a cheap 304 when
    unchanged), so an edited show is never served stale. Plain ASGI, headers only, so the event stream passes."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def send_wrapped(message):
            if message["type"] == "http.response.start":
                headers = [(k, v) for k, v in message.get("headers", []) if k.lower() != b"cache-control"]
                message = {**message, "headers": headers + [(b"cache-control", b"no-cache")]}
            await send(message)

        await self.app(scope, receive, send_wrapped)


app.add_middleware(Revalidate)
state = {"started": False, "step": 0, "count": 1, "blank": False, "timer_start": None, "timer": None,
         "rev": 0, "live_rev": 0, "armed": False, "steps": [], "lives": {}}
listeners: dict[asyncio.Queue, str] = {}        # queue -> who ("show", "presenter", or "")


def public() -> dict:
    return {k: v for k, v in state.items() if k not in ("steps", "lives")}


async def broadcast() -> None:
    state["rev"] += 1
    msg = json.dumps(public())
    for q in list(listeners):
        q.put_nowait(msg)


async def body_of(req: Request) -> dict:
    try:
        data = await req.json()
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def local_url(u) -> bool:
    """Only this machine's pages are checked by the pre-flight (no fetching of arbitrary URLs)."""
    try:
        p = urlsplit(u)
    except (TypeError, ValueError):
        return False
    return isinstance(u, str) and p.scheme in ("http", "https") and p.hostname in LOCAL_HOSTS


@app.post("/api/steps")
async def set_steps(req: Request):
    """The show page registers its steps (title, say, do, live, skip, at), the timer's marks and its live views on load."""
    body = await body_of(req)
    steps = body.get("steps")
    if not isinstance(steps, list) or not all(isinstance(s, dict) for s in steps):
        return JSONResponse({"detail": "steps: a list of objects"}, status_code=400)
    state["steps"] = [{k: s.get(k) for k in ("title", "say", "do", "live", "skip", "at")} for s in steps]
    state["count"] = max(1, len(steps))
    state["step"] = min(state["step"], state["count"] - 1)
    timer = body.get("timer")
    state["timer"] = timer if isinstance(timer, dict) else None
    lives = body.get("lives")
    state["lives"] = {str(k): v for k, v in lives.items() if local_url(v)} if isinstance(lives, dict) else {}
    await broadcast()
    return public()


@app.get("/api/steps")
async def get_steps():
    return {"steps": state["steps"], **public()}


def step_from(i: int, d: int) -> int:
    """Next/Back pass over backup steps (skip: true); those are reached only by jumping to them."""
    steps, j = state["steps"], i + d
    while 0 <= j < len(steps) and steps[j].get("skip"):
        j += d
    return i if not 0 <= j < state["count"] else j


@app.post("/api/cmd")
async def cmd(req: Request):
    """next (the first one starts the show: step 1 plays, the timer starts), back, goto {step}, blank ({value} sets),
    timer_reset (from now if the show is on, else back to 0:00), reset (back to before the start: step 1, timer cleared;
    Barnaby is not touched), reload (the live views' pages), armed (the show page has had its first click, so its
    sound, and its live views', may play)."""
    body = await body_of(req)
    c = body.get("cmd")
    if c == "next":
        if not state["started"]:
            state["started"] = True
        else:
            state["step"] = step_from(state["step"], +1)
        if state["timer_start"] is None:
            state["timer_start"] = time.time()
    elif c == "back":
        if state["started"]:
            state["step"] = step_from(state["step"], -1)
    elif c == "goto":
        try:
            step = int(body.get("step", 0))
        except (TypeError, ValueError):
            return JSONResponse({"detail": "goto: step must be a number"}, status_code=400)
        state["started"] = True
        state["step"] = max(0, min(step, state["count"] - 1))
    elif c == "blank":
        state["blank"] = not state["blank"] if "value" not in body else bool(body["value"])
    elif c == "timer_reset":
        state["timer_start"] = time.time() if state["started"] else None
    elif c == "reset":
        state.update(started=False, step=0, blank=False, timer_start=None)
    elif c == "reload":
        state["live_rev"] += 1
    elif c == "armed":
        state["armed"] = True
    else:
        return JSONResponse({"detail": f"unknown cmd: {c!r}"}, status_code=400)
    await broadcast()
    return public()


@app.get("/api/events")
async def events(req: Request, who: str = ""):
    q: asyncio.Queue = asyncio.Queue()
    listeners[q] = who

    async def gen():
        try:
            yield f"data: {json.dumps(public())}\n\n"
            while True:
                if await req.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(q.get(), timeout=10)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
        finally:
            listeners.pop(q, None)
            if who == "show" and "show" not in listeners.values() and state["armed"]:
                state["armed"] = False          # a new show page needs its own first click
                await broadcast()

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/api/preflight")
async def preflight():
    """Before the start: is the show page open, and does each live view's page answer (and a replay's fixture).
    Each check is {name, ok: true | false | "warn", detail}. GETs only: the show never starts, stops or changes Barnaby."""
    async def get(c, url):
        try:
            r = await c.get(url, timeout=2, follow_redirects=True)
            return r.status_code
        except httpx.HTTPError:
            return None

    checks = []
    shows = sum(1 for who in listeners.values() if who == "show")
    checks.append({"name": "Show page", "ok": shows > 0,
                   "detail": f"open ({shows})" if shows else "not open: scripts\\show.ps1 opens it"})
    if shows:
        checks.append({"name": "Show sound", "ok": True if state["armed"] else "warn",
                       "detail": "armed" if state["armed"] else
                       "click the show page once (in an everyday Chrome, sound waits for a first click)"})
    async with httpx.AsyncClient() as c:
        for kind, url in state["lives"].items():
            name = mock_name(url)
            if kind.startswith("mock:") and name:
                ok = name in mocks_written()
                checks.append({"name": f"Mock: {kind[5:]}", "ok": True if ok else "warn",
                               "detail": "ready" if ok else f"mocks/{name}.html not written yet: blank paper shows"})
                continue
            code = await get(c, url)
            detail = f"{url} answers" if code and code < 400 else f"{url}: {'HTTP ' + str(code) if code else 'not answering'}"
            fixture = (parse_qs(urlsplit(url).query).get("fixture") or [None])[0]
            ok = bool(code and code < 400)
            if ok and fixture:
                fx = f"/ui/fixtures/{fixture}.json" if FIXTURE_NAME.fullmatch(fixture) else fixture
                fcode = await get(c, urljoin(url, fx))
                if not (fcode and fcode < 400):
                    ok, detail = False, f"its fixture {fx}: {'HTTP ' + str(fcode) if fcode else 'not answering'}"
            checks.append({"name": f"Live view: {kind}", "ok": ok, "detail": detail if ok or code else detail + " (start Barnaby: serve)"})
    return {"checks": checks}


FIXTURE_NAME = re.compile(r"[\w-]+")          # ui/mock.js: fixture=<name> is /ui/fixtures/<name>.json


def mocks_written() -> set[str]:
    d = HERE / "mocks"
    return {p.stem for p in d.glob("*.html")} if d.is_dir() else set()


def mock_name(url: str) -> str | None:
    """the mock's name, if url is one of this server's mocks pages (/video/show/mocks/<name>.html)"""
    p = urlsplit(url)
    m = re.fullmatch(r"/video/show/mocks/([\w-]+)\.html", p.path or "")
    return m.group(1) if m and p.hostname in LOCAL_HOSTS and p.port == PORT else None


@app.get("/api/mocks")
async def mocks():
    """The mock pages written so far (video/show/mocks/*.html), by name. The show leaves one not written yet as blank
    paper; asking here rather than fetching the page keeps a missing one out of the console."""
    return {"mocks": sorted(mocks_written())}


@app.get("/api/now")
async def now():
    return {"now": time.time()}


@app.get("/presenter")
async def presenter():
    return FileResponse(HERE / "presenter.html")


@app.get("/")
async def index():
    return RedirectResponse("/video/show/show.html")


@app.get("/video/{name}")
async def engine(name: str):
    """The film engine's own scripts, by name; nothing else in video/."""
    if name not in ENGINE:
        return Response(status_code=404)
    return FileResponse(VIDEO / name, media_type="text/javascript")


class ShowFiles(StaticFiles):
    """video/show's web files only (pages, scripts, styles, images, fonts, sound): not server.py."""

    async def get_response(self, path, scope):
        if not path.lower().endswith(WEB):
            return Response(status_code=404)
        return await super().get_response(path, scope)


app.mount("/video/show", ShowFiles(directory=HERE), name="show")


if __name__ == "__main__":
    print(f"Show page:      http://{HOST}:{PORT}/video/show/show.html")
    print(f"Presenter view: http://{HOST}:{PORT}/presenter")
    uvicorn.run(app, host=HOST, port=PORT, log_level="warning", timeout_graceful_shutdown=2)
