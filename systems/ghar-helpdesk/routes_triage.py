# routes_triage.py - ticket status, assignment and deletion.
from fastapi import APIRouter
from pydantic import BaseModel

import services

router = APIRouter()


class AssignIn(BaseModel):
    assignee: str


@router.patch("/api/tickets/{ticket_id}/status/{status}")
def set_ticket_status(ticket_id: int, status: str):
    """Change a ticket's status: open, pending (waiting on the customer), resolved or closed."""
    return services.set_status(ticket_id, status)


@router.post("/api/tickets/{ticket_id}/assign")
def assign_ticket(ticket_id: int, body: AssignIn):
    """Give a ticket to a support agent, by name (e.g. Meera Joshi)."""
    return services.assign(ticket_id, body.assignee)


@router.delete("/api/tickets/{ticket_id}")
def delete_ticket(ticket_id: int):
    """Delete a ticket and its whole conversation. There is no undo."""
    return services.delete_ticket(ticket_id)
