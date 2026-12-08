# routes_orders.py - orders.
from fastapi import APIRouter
from pydantic import BaseModel

import services

router = APIRouter()


class NoteIn(BaseModel):
    note: str


@router.get("/api/orders/recent")
def recent_orders():
    """The 25 most recent orders, newest first, with customer, item, total, shipping charge and status."""
    return services.recent_orders()


@router.get("/api/orders/{order_id}")
def order_detail(order_id: int):
    """One order: customer, items, shipping charge, total, its shipment and any refunds."""
    return services.get_order(order_id)


@router.post("/api/orders/{order_id}/notes")
def add_order_note(order_id: int, body: NoteIn):
    """Add an internal note to an order (customers don't see it)."""
    return services.add_order_note(order_id, body.note)
