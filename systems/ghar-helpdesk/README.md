# Ghar & Co. helpdesk

The support team's tickets. Customers reach us by email, WhatsApp or the web form; each conversation is a
ticket. Orders, shipments and refunds live in the orders service; the helpdesk knows customers by their email
address (the same address the orders service holds) and a ticket may mention an order number.

## Running it

```
pip install -r requirements.txt
python seed.py                    # WIPES the database and loads the sample data
uvicorn app:app --port 8103       # the support page is at http://localhost:8103/
pytest                            # the tests
```

`GHAR_HELPDESK_DB` points at a different database file. `GHAR_TODAY=YYYY-MM-DD` fixes "today".

## How support works

- A **ticket** has the customer's name and email, a subject, the channel it came in on (`email`, `WhatsApp`,
  `web form`), an optional `order_id`, a priority (`low`, `normal`, `high`) and an assignee (a support agent,
  or nobody yet).
- Ticket statuses: `open` (waiting on us), `pending` (waiting on the customer), `resolved`, `closed`.
  A ticket is **unresolved** while it is `open` or `pending`.
- The conversation is in `ticket_replies`, oldest first. The customer's first message is the first reply.
  A reply from us is written as the ticket's assignee, or "Ghar & Co. Support" if nobody has it, and goes to the
  customer by email. Replying does not change the status; set it separately.

## The API

All JSON, all under `/api/...`.

- Every route is written with its **full path** in the decorator (e.g. `@router.get("/api/tickets/open")`),
  on an `APIRouter()` with no prefix.
- **Path parameters only** (`/api/tickets/customer/ananya.krishnan@example.com`). No query strings.
- Request bodies are Pydantic models defined in the same file as the route that uses them, with plain
  `str`/`int`/`float` fields (`str | None = None` for optional ones, defaults applied in the handler).
  No `Literal` or enum fields: take a `str` and check it in `services.py`.
- Every route has a one-line docstring in plain English saying what it returns or does. It is shown to
  non-developers, so lead with the plain action, e.g. "Reply to a customer on their ticket."
- Keep each `routes_*.py` file to five endpoints at most (our API tooling reads each file as one record and
  skips oversized ones); start a new file for a new area.
- The logic lives in `services.py`; routes only call it. Every service function's docstring says what it returns.
- Errors: a service raises `services.NotFound("No ticket #123")` or `services.Invalid("why")`. `app.py` turns them
  into `{"ok": false, "error": "..."}` with a 404 or a 400. Successful writes return `{"ok": true, ...}`.
- Dates are `YYYY-MM-DD` strings; timestamps are `YYYY-MM-DD HH:MM:SS`. Use `db.today()` and `db.now()`, never
  the system clock directly.

| File | What's in it |
|---|---|
| `routes_tickets.py` | finding tickets: unresolved, by status, by customer email, by order, one ticket |
| `routes_replies.py` | opening a ticket, replying to the customer |
| `routes_triage.py` | ticket status, assignment, deletion |
| `routes_reports.py` | ticket counts and the support team |
| `services.py` | the logic |
| `db.py` | SQLite connection and schema |
| `seed.py` | sample data |
| `app.py` | the app, error handling and the support page |
| `tests/` | pytest tests against a throwaway database |

## Adding an endpoint

1. Write the logic as a function in `services.py`, with a docstring saying what it returns.
2. Add the route to the right `routes_*.py` file with its full path and a one-line docstring.
3. Add tests in `tests/` (see `tests/test_api.py`; each test gets a freshly seeded throwaway database with
   today fixed).
4. Run `python -m pytest -q`.
