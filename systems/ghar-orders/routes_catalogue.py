# routes_catalogue.py - the product catalogue.
from fastapi import APIRouter

import services

router = APIRouter()


@router.get("/api/products")
def products():
    """Everything we sell: SKU, name, category and price in rupees."""
    return services.list_products()
