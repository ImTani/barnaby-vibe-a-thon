# app.py - Ghar & Co. orders service.  run:  uvicorn app:app --port 8102
# The JSON API lives in the routes_*.py files; "/" is a read-only ops page that refreshes itself.
import os

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

import routes_catalogue
import routes_customers
import routes_orders
import routes_refunds
import routes_reports
import routes_shipments
import services
from db import init_db, today

HERE = os.path.dirname(os.path.abspath(__file__))

app = FastAPI(title="Ghar & Co. orders service", version="1.6")
for r in (routes_orders, routes_shipments, routes_customers, routes_refunds, routes_catalogue, routes_reports):
    app.include_router(r.router)

app.mount("/static", StaticFiles(directory=os.path.join(HERE, "static")), name="static")
templates = Jinja2Templates(directory=os.path.join(HERE, "templates"))


def rupees(value):
    """₹1,899 or ₹2,598.50: whole rupees without paise."""
    value = float(value or 0)
    return f"₹{value:,.0f}" if value.is_integer() else f"₹{value:,.2f}"


templates.env.filters["rupees"] = rupees

init_db()


@app.exception_handler(services.NotFound)
def not_found(request: Request, exc: services.NotFound):
    return JSONResponse({"ok": False, "error": str(exc)}, status_code=404)


@app.exception_handler(services.Invalid)
def invalid(request: Request, exc: services.Invalid):
    return JSONResponse({"ok": False, "error": str(exc)}, status_code=400)


def home(request: Request):
    return templates.TemplateResponse(request, "index.html", {
        "today": today(), "summary": services.today_summary(), "shipments": services.shipments_in_transit(),
        "orders": services.recent_orders(30), "refunds": services.recent_refunds(10)})


app.add_api_route("/", home, methods=["GET"], include_in_schema=False)
