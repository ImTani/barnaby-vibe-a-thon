# routes_shipments.py - shipments from the Bhiwandi warehouse, and the carriers that move them.
from fastapi import APIRouter
from pydantic import BaseModel

import services

router = APIRouter()


class ShipmentStatusIn(BaseModel):
    status: str


@router.get("/api/shipments/delayed")
def delayed_shipments():
    """Shipments past their promised delivery date and still not delivered, most overdue first."""
    return services.delayed_shipments()


@router.get("/api/shipments/in-transit")
def shipments_in_transit():
    """Every shipment still on its way, with carrier, destination, promised date and days late."""
    return services.shipments_in_transit()


@router.get("/api/shipments/{shipment_id}")
def shipment_detail(shipment_id: int):
    """One shipment: carrier, tracking number, route, dates, status, and the orders it carries with each customer's name and email."""
    return services.get_shipment(shipment_id)


@router.post("/api/shipments/{shipment_id}/status")
def update_shipment_status(shipment_id: int, body: ShipmentStatusIn):
    """Update a shipment's tracking status: in transit, out for delivery, delivered or returned."""
    return services.set_shipment_status(shipment_id, body.status)


@router.get("/api/carriers")
def carriers():
    """The courier companies we ship with, and their support contacts."""
    return services.list_carriers()
