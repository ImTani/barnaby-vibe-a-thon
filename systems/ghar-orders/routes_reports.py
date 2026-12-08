# routes_reports.py - reports for the ops team.
#
# TODO(ops): carrier scorecard. Ops keep asking which courier has been late most often each month, for the monthly
# carrier review (we have the dates: promised_by against delivered_on). Count each carrier's late shipments in a
# month, using the definition of "late" in README.md, e.g. GET /api/reports/carrier-lateness/{month} (YYYY-MM).
from fastapi import APIRouter

import services

router = APIRouter()


@router.get("/api/reports/today")
def today_summary():
    """Today at a glance: orders placed, orders waiting to ship, shipments in transit and delayed, refunds issued."""
    return services.today_summary()
