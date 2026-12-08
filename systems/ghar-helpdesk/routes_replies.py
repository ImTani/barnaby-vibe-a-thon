# routes_replies.py - new tickets and replies to customers.
from fastapi import APIRouter
from pydantic import BaseModel

import services

router = APIRouter()


class TicketIn(BaseModel):
    customer_email: str
    customer_name: str
    subject: str
    message: str
    order_id: int | None = None
    channel: str | None = None


class ReplyIn(BaseModel):
    message: str


@router.post("/api/tickets")
def create_ticket(body: TicketIn):
    """Open a new ticket for a customer with their first message. channel is email (the default), WhatsApp or web form."""
    return services.create_ticket(body.customer_email, body.customer_name, body.subject, body.message, body.order_id,
                                  body.channel or "email")


@router.post("/api/tickets/{ticket_id}/replies")
def reply_to_ticket(ticket_id: int, body: ReplyIn):
    """Reply to a customer on their ticket (they get the reply by email)."""
    return services.add_reply(ticket_id, body.message)
