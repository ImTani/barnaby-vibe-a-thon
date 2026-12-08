# routes_customers.py - customers.
from fastapi import APIRouter
from pydantic import BaseModel

import services

router = APIRouter()


class CustomerIn(BaseModel):
    name: str
    email: str
    city: str
    state: str | None = None
    phone: str | None = None
    pincode: str | None = None


@router.get("/api/customers/search/{name}")
def search_customers(name: str):
    """Find customers whose name contains the given text."""
    return services.search_customers(name)


@router.get("/api/customers/{customer_id}")
def customer_detail(customer_id: int):
    """One customer: contact details, city and their orders, newest first."""
    return services.get_customer(customer_id)


@router.post("/api/customers")
def add_customer(body: CustomerIn):
    """Add a new customer."""
    return services.add_customer(body.name, body.email, body.phone or "", body.city, body.state or "",
                                 body.pincode or "")


@router.delete("/api/customers/{customer_id}")
def delete_customer(customer_id: int):
    """Delete a customer with all their orders and refunds. There is no undo."""
    return services.delete_customer(customer_id)
