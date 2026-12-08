# routes_reports.py - the support team and ticket counts.
from fastapi import APIRouter

import services

router = APIRouter()


@router.get("/api/reports/summary")
def ticket_summary():
    """Ticket counts: how many are open, pending, resolved and closed, how many came in today, and how many have nobody on them."""
    return services.summary()


@router.get("/api/agents")
def support_agents():
    """The support team, and how many open or pending tickets each one has."""
    return services.list_agents()
