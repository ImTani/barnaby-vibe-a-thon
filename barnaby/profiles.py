"""Known systems for the demo world. Any other repo can be connected through the API with the same fields."""
from __future__ import annotations

from pathlib import Path

from .config import LEGACY_PY, ROOT, demo_today
from .systems import System

SHOP_REPO = ROOT / ".demo" / "spokes-and-sprockets"


def shop() -> System:
    """Spokes & Sprockets: Theo's 2009 back office (the copy made by scripts/demo_reset.py)."""
    today = demo_today() or ""
    return System(
        name="shop",
        title="the shop's back office",
        repo=str(SHOP_REPO),
        base_url="http://127.0.0.1:8101",
        start=[str(LEGACY_PY), "-m", "uvicorn", "app:app", "--port", "8101"],   # no --reload: Barnaby restarts it
        env={"SPOKES_TODAY": today, "SPOKES_DB": str(SHOP_REPO / "shop.db")} if today else {"SPOKES_DB": str(SHOP_REPO / "shop.db")},
        starter=[
            "GET /api/jobs/open", "GET /api/jobs/due/{day}", "GET /api/jobs/{job_id}",
            "GET /api/parts/low", "GET /api/customers/search/{name}", "GET /api/mechanics",
        ],
        denied=["DELETE /api/jobs/{job_id}"],
        currency="£",
    )


GHAR_ORDERS_REPO = ROOT / ".demo" / "ghar-orders"
GHAR_HELPDESK_REPO = ROOT / ".demo" / "ghar-helpdesk"
GHAR_TODAY_FILE = ROOT / ".demo" / "ghar-today"     # written by scripts/ghar_reset.py (the shop's is .demo/today)


def _ghar_env(db_var: str, db_path: Path) -> dict[str, str]:
    """A Ghar & Co. system's settings: its database, and the demo's "today" if scripts/ghar_reset.py set one."""
    today = GHAR_TODAY_FILE.read_text().strip() if GHAR_TODAY_FILE.exists() else ""
    return {db_var: str(db_path), **({"GHAR_TODAY": today} if today else {})}


def orders() -> System:
    """Ghar & Co.'s orders service: customers, orders, shipments from Bhiwandi, carriers and refunds."""
    return System(
        name="orders",
        title="Ghar & Co.'s orders service",
        repo=str(GHAR_ORDERS_REPO),
        base_url="http://127.0.0.1:8102",
        start=[str(LEGACY_PY), "-m", "uvicorn", "app:app", "--port", "8102"],   # no --reload: Barnaby restarts it
        env=_ghar_env("GHAR_ORDERS_DB", GHAR_ORDERS_REPO / "orders.db"),
        starter=[
            "GET /api/shipments/delayed", "GET /api/shipments/{shipment_id}", "GET /api/orders/{order_id}",
            "GET /api/customers/search/{name}", "GET /api/customers/{customer_id}", "GET /api/reports/today",
        ],
        denied=["DELETE /api/customers/{customer_id}"],
        currency="₹",
    )


def helpdesk() -> System:
    """Ghar & Co.'s helpdesk: support tickets and replies, matched to customers by email."""
    return System(
        name="helpdesk",
        title="Ghar & Co.'s helpdesk",
        repo=str(GHAR_HELPDESK_REPO),
        base_url="http://127.0.0.1:8103",
        start=[str(LEGACY_PY), "-m", "uvicorn", "app:app", "--port", "8103"],   # no --reload: Barnaby restarts it
        env=_ghar_env("GHAR_HELPDESK_DB", GHAR_HELPDESK_REPO / "helpdesk.db"),
        starter=[
            "GET /api/tickets/open", "GET /api/tickets/customer/{email}", "GET /api/tickets/order/{order_id}",
            "GET /api/tickets/{ticket_id}", "GET /api/tickets/status/{status}", "GET /api/reports/summary",
        ],
        denied=["DELETE /api/tickets/{ticket_id}"],
        currency="₹",
    )


PROFILES = {"shop": shop, "orders": orders, "helpdesk": helpdesk}
