# app.py - Ghar & Co. helpdesk.  run:  uvicorn app:app --port 8103
# The JSON API lives in the routes_*.py files; "/" is a read-only support page that refreshes itself.
import os

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

import routes_replies
import routes_reports
import routes_tickets
import routes_triage
import services
from db import init_db, today

HERE = os.path.dirname(os.path.abspath(__file__))

app = FastAPI(title="Ghar & Co. helpdesk", version="2.1")
for r in (routes_tickets, routes_replies, routes_triage, routes_reports):
    app.include_router(r.router)

app.mount("/static", StaticFiles(directory=os.path.join(HERE, "static")), name="static")
templates = Jinja2Templates(directory=os.path.join(HERE, "templates"))

init_db()


@app.exception_handler(services.NotFound)
def not_found(request: Request, exc: services.NotFound):
    return JSONResponse({"ok": False, "error": str(exc)}, status_code=404)


@app.exception_handler(services.Invalid)
def invalid(request: Request, exc: services.Invalid):
    return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


def home(request: Request):
    return templates.TemplateResponse(request, "index.html", {
        "today": today(), "summary": services.summary(), "tickets": services.ticket_board(),
        "replies": services.latest_replies()})


app.add_api_route("/", home, methods=["GET"], include_in_schema=False)
