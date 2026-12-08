# Ghar & Co. orders service

Ghar & Co. sells home goods online across India from Pune. Every order ships from our warehouse in Bhiwandi
with one of five couriers: Delhivery, Blue Dart, Ekart, DTDC and Shadowfax. This service holds customers,
products, orders, shipments, carriers and refunds. The support team's tickets live in a separate service
(the helpdesk), which knows customers by their email address.

## Running it

```
pip install -r requirements.txt
python seed.py                    # WIPES the database and loads the sample data
uvicorn app:app --port 8102       # the ops page is at http://localhost:8102/
pytest                            # the tests
```

`GHAR_ORDERS_DB` points at a different database file. `GHAR_TODAY=YYYY-MM-DD` fixes "today".

## How the business works

- A **customer** has a name, an email (unique; the helpdesk uses it to match tickets), a phone and a city.
- An **order** belongs to one customer and has one or more lines (`order_items`). `subtotal` is the sum of its
  lines, `shipping_charge` is what the customer paid for delivery (usually ₹79, or ₹99 for heavier parcels; free
  on orders of ₹2,999 and above), and `total = subtotal + shipping_charge`.
  Order statuses: `processing` (not shipped yet), `shipped`, `delivered`, `returned`, `cancelled`.
- A **shipment** is one consignment handed to a carrier at Bhiwandi, with the carrier's tracking number (`awb`).
  One shipment can carry several orders going to the same city (`orders.shipment_id`).
  It has `dispatched_on`, `promised_by` (the date the carrier committed to) and `delivered_on` (NULL until it
  arrives). Shipment statuses: `in transit`, `out for delivery`, `delivered`, `returned`.
- **Late shipments.** A shipment is late if it was delivered after its `promised_by` date, or if it still
  hasn't been delivered (and wasn't returned) and its `promised_by` date is before today. A shipment belongs to
  the month of its `promised_by` date (`YYYY-MM`).
- A **refund** pays money back against an order, in rupees, with a reason. The refunds on an order can never add
  up to more than its total. When a delivery is late, support usually refunds the shipping charge.

## The API

All JSON, all under `/api/...`.

- Every route is written with its **full path** in the decorator (e.g. `@router.get("/api/shipments/delayed")`),
  on an `APIRouter()` with no prefix.
- **Path parameters only** (`/api/orders/50402`). No query strings.
- Request bodies are Pydantic models defined in the same file as the route that uses them, with plain
  `str`/`int`/`float` fields (`str | None = None` for optional ones, defaults applied in the handler).
  No `Literal` or enum fields: take a `str` and check it in `services.py`.
- Every route has a one-line docstring in plain English saying what it returns or does. It is shown to
  non-developers, so lead with the plain action, e.g. "Refund a customer for an order (amount in rupees)."
- Keep each `routes_*.py` file to five endpoints at most (our API tooling reads each file as one record and
  skips oversized ones); start a new file for a new area.
- The logic lives in `services.py`; routes only call it. Every service function's docstring says what it returns.
- Errors: a service raises `services.NotFound("No order #123")` or `services.Invalid("why")`. `app.py` turns them
  into `{"ok": false, "error": "..."}` with a 404 or a 400. Successful writes return `{"ok": true, ...}`.
- Dates are `YYYY-MM-DD` strings and months are `YYYY-MM`. Use `db.today()` for today, never `date.today()`.
  Money is rupees as a number.

| File | What's in it |
|---|---|
| `routes_orders.py` | recent orders, one order, internal notes |
| `routes_shipments.py` | delayed and in-transit shipments, one shipment, tracking status, carriers |
| `routes_customers.py` | customer search, one customer, add, delete |
| `routes_refunds.py` | recent refunds, refund an order |
| `routes_catalogue.py` | products |
| `routes_reports.py` | reports for the ops team |
| `services.py` | the logic |
| `db.py` | SQLite connection and schema |
| `seed.py` | sample data |
| `app.py` | the app, error handling and the ops page |
| `tests/` | pytest tests against a throwaway database |

## Adding an endpoint or a report

1. Write the logic as a function in `services.py`, with a docstring saying what it returns.
2. Add the route to the right `routes_*.py` file with its full path and a one-line docstring.
3. Add tests in `tests/` (see `tests/test_api.py`; each test gets a freshly seeded throwaway database with
   today fixed, so counts are exact).
4. Run `python -m pytest -q`.
