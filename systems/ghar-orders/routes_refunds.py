# routes_refunds.py - refunds to customers.
from fastapi import APIRouter
from pydantic import BaseModel

import services

router = APIRouter()


class RefundIn(BaseModel):
    order_id: int
    amount: float
    reason: str


@router.get("/api/refunds/recent")
def recent_refunds():
    """The most recent refunds, newest first, with order, customer, amount and reason."""
    return services.recent_refunds()


@router.post("/api/refunds")
def create_refund(body: RefundIn):
    """Refund a customer for an order (amount in rupees)."""
    return services.create_refund(body.order_id, body.amount, body.reason)
