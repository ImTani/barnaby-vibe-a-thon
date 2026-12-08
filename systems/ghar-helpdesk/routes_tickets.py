# routes_tickets.py - finding tickets: unresolved, by status, by customer email, by order, one ticket.
from fastapi import APIRouter

import services

router = APIRouter()


@router.get("/api/tickets/open")
def open_tickets():
    """Every ticket that isn't resolved or closed yet (open or pending), oldest first, with customer, subject, order and who has it."""
    return services.unresolved_tickets()


@router.get("/api/tickets/status/{status}")
def tickets_with_status(status: str):
    """Tickets with one status: open, pending, resolved or closed, newest first."""
    return services.tickets_with_status(status)


@router.get("/api/tickets/customer/{email}")
def tickets_for_customer(email: str):
    """A customer's tickets, found by their email address, newest first (an empty list if they have none)."""
    return services.tickets_for_customer(email)


@router.get("/api/tickets/order/{order_id}")
def tickets_for_order(order_id: int):
    """Tickets about one order, by its order number."""
    return services.tickets_for_order(order_id)


@router.get("/api/tickets/{ticket_id}")
def ticket_detail(ticket_id: int):
    """One ticket with its whole conversation, oldest message first."""
    return services.get_ticket(ticket_id)
