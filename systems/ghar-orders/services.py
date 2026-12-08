# services.py - the orders service's logic. The routes only call these.
# Every function says in its docstring what it returns. Missing records raise NotFound; bad input raises Invalid
# (app.py turns both into {"ok": false, "error": "..."} with a 404 or a 400).
from datetime import date

from db import connect, now, today

SHIPMENT_STATUSES = ["in transit", "out for delivery", "delivered", "returned"]
WAREHOUSE = "Bhiwandi"


class NotFound(Exception):
    """A record that doesn't exist (answered with a 404)."""


class Invalid(Exception):
    """A request that can't be carried out as asked (answered with a 400)."""


_SHIPMENT_SELECT = """
SELECT s.id AS shipment_id, c.name AS carrier, s.awb, s.origin, s.destination, s.dispatched_on, s.promised_by,
       s.delivered_on, s.status,
       (SELECT count(*) FROM orders o WHERE o.shipment_id = s.id) AS orders
FROM shipments s JOIN carriers c ON c.id = s.carrier_id
"""

_ORDER_SELECT = """
SELECT o.id AS order_id, o.customer_id, c.name AS customer, c.email, c.phone, c.city,
       (SELECT p.name FROM order_items oi JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id = o.id ORDER BY oi.rowid LIMIT 1) AS first_item,
       (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS lines,
       o.placed_on, o.status, o.payment, o.subtotal, o.shipping_charge,
       o.subtotal + o.shipping_charge AS total,
       (SELECT coalesce(sum(r.amount), 0) FROM refunds r WHERE r.order_id = o.id) AS refunded,
       o.shipment_id, o.note
FROM orders o JOIN customers c ON c.id = o.customer_id
"""


def _days_between(earlier, later):
    return (date.fromisoformat(later) - date.fromisoformat(earlier)).days


def _shipment(row):
    """Add days_late to a shipment row: days past its promised date while it's still on the way, else 0."""
    overdue = row["delivered_on"] is None and row["status"] != "returned" and row["promised_by"] < today()
    row["days_late"] = _days_between(row["promised_by"], today()) if overdue else 0
    return row


def _order(row):
    """Tidy an order row: one readable `item`, and money rounded."""
    first, lines = row.pop("first_item"), row.pop("lines")
    row["item"] = first if lines <= 1 else f"{first} and {lines - 1} more"
    for k in ("subtotal", "shipping_charge", "total", "refunded"):
        row[k] = round(row[k], 2)
    return row


# ── customers ──

def search_customers(name):
    """Customers whose name contains the given text (case-insensitive).

    Returns a list of {customer_id, name, email, phone, city}.
    """
    con = connect()
    rows = con.execute(
        "SELECT id AS customer_id, name, email, phone, city FROM customers WHERE lower(name) LIKE ? ORDER BY name",
        (f"%{name.strip().lower()}%",),
    ).fetchall()
    con.close()
    return rows


def get_customer(customer_id):
    """One customer and their orders, newest first.

    Returns {customer: {customer_id, name, email, phone, city, state, pincode, joined},
    orders: [...same keys as an order in get_order...]}. Raises NotFound.
    """
    con = connect()
    cust = con.execute(
        "SELECT id AS customer_id, name, email, phone, city, state, pincode, joined FROM customers WHERE id = ?",
        (customer_id,),
    ).fetchone()
    if not cust:
        con.close()
        raise NotFound(f"No customer #{customer_id}")
    orders = con.execute(_ORDER_SELECT + " WHERE o.customer_id = ? ORDER BY o.placed_on DESC, o.id DESC",
                         (customer_id,)).fetchall()
    con.close()
    return {"customer": cust, "orders": [_order(o) for o in orders]}


def add_customer(name, email, phone, city, state, pincode):
    """Add a customer. Returns {ok: True, customer_id}. Raises Invalid for a missing name or city, or an email
    that is malformed or already registered."""
    name, email = name.strip(), email.strip().lower()
    if not name or not city.strip():
        raise Invalid("A customer needs a name and a city")
    if "@" not in email or "." not in email.split("@")[-1]:
        raise Invalid(f"'{email}' isn't an email address")
    con = connect()
    if con.execute("SELECT 1 FROM customers WHERE lower(email) = ?", (email,)).fetchone():
        con.close()
        raise Invalid(f"A customer with the email {email} already exists")
    cur = con.execute(
        "INSERT INTO customers (name, email, phone, city, state, pincode, joined) VALUES (?,?,?,?,?,?,?)",
        (name, email, phone.strip(), city.strip(), state.strip(), pincode.strip(), today()),
    )
    con.commit()
    cid = cur.lastrowid
    con.close()
    return {"ok": True, "customer_id": cid}


def delete_customer(customer_id):
    """Delete a customer with their orders, order lines and refunds. Returns {ok: True, customer_id, deleted,
    orders_deleted}. Raises NotFound."""
    con = connect()
    if not con.execute("SELECT 1 FROM customers WHERE id = ?", (customer_id,)).fetchone():
        con.close()
        raise NotFound(f"No customer #{customer_id}")
    ids = [r["id"] for r in con.execute("SELECT id FROM orders WHERE customer_id = ?", (customer_id,)).fetchall()]
    for oid in ids:
        con.execute("DELETE FROM refunds WHERE order_id = ?", (oid,))
        con.execute("DELETE FROM order_items WHERE order_id = ?", (oid,))
    con.execute("DELETE FROM orders WHERE customer_id = ?", (customer_id,))
    con.execute("DELETE FROM customers WHERE id = ?", (customer_id,))
    con.commit()
    con.close()
    return {"ok": True, "customer_id": customer_id, "deleted": True, "orders_deleted": len(ids)}


# ── orders ──

def recent_orders(limit=25):
    """The most recent orders, newest first. Returns a list of {order_id, customer_id, customer, email, phone, city,
    item, placed_on, status, payment, subtotal, shipping_charge, total, refunded, shipment_id, note}."""
    con = connect()
    rows = con.execute(_ORDER_SELECT + " ORDER BY o.placed_on DESC, o.id DESC LIMIT ?", (limit,)).fetchall()
    con.close()
    return [_order(r) for r in rows]


def get_order(order_id):
    """One order with its lines, its shipment and its refunds.

    Returns {order: {...same keys as recent_orders...}, items: [{sku, name, qty, unit_price}],
    shipment: {...same keys as get_shipment's shipment...} or None, refunds: [{refund_id, amount, reason, created_at}]}.
    Raises NotFound.
    """
    con = connect()
    order = con.execute(_ORDER_SELECT + " WHERE o.id = ?", (order_id,)).fetchone()
    if not order:
        con.close()
        raise NotFound(f"No order #{order_id}")
    items = con.execute(
        """SELECT p.sku, p.name, oi.qty, oi.unit_price FROM order_items oi JOIN products p ON p.id = oi.product_id
           WHERE oi.order_id = ? ORDER BY oi.rowid""", (order_id,)).fetchall()
    shipment = None
    if order["shipment_id"]:
        shipment = _shipment(con.execute(_SHIPMENT_SELECT + " WHERE s.id = ?", (order["shipment_id"],)).fetchone())
    refunds = con.execute(
        "SELECT id AS refund_id, amount, reason, created_at FROM refunds WHERE order_id = ? ORDER BY id",
        (order_id,)).fetchall()
    con.close()
    return {"order": _order(order), "items": items, "shipment": shipment, "refunds": refunds}


def add_order_note(order_id, note):
    """Append an internal note to an order. Returns {ok: True, order_id, note} (the order's notes so far).
    Raises NotFound, or Invalid for an empty note."""
    note = note.strip()
    if not note:
        raise Invalid("The note is empty")
    con = connect()
    row = con.execute("SELECT note FROM orders WHERE id = ?", (order_id,)).fetchone()
    if not row:
        con.close()
        raise NotFound(f"No order #{order_id}")
    notes = (row["note"] + "\n" if row["note"] else "") + f"{today()}: {note}"
    con.execute("UPDATE orders SET note = ? WHERE id = ?", (notes, order_id))
    con.commit()
    con.close()
    return {"ok": True, "order_id": order_id, "note": notes}


# ── shipments ──

def delayed_shipments():
    """Shipments past their promised date that haven't been delivered (or returned), most overdue first.
    Returns a list of {shipment_id, carrier, awb, origin, destination, dispatched_on, promised_by, delivered_on,
    status, orders (how many it carries), days_late}."""
    con = connect()
    rows = con.execute(
        _SHIPMENT_SELECT + " WHERE s.delivered_on IS NULL AND s.status != 'returned' AND s.promised_by < ?"
                           " ORDER BY s.promised_by, s.id", (today(),)).fetchall()
    con.close()
    return [_shipment(r) for r in rows]


def shipments_in_transit():
    """Every shipment still on its way (not delivered or returned), soonest promised first. Same keys as
    delayed_shipments; days_late is 0 for those still within their promised date."""
    con = connect()
    rows = con.execute(
        _SHIPMENT_SELECT + " WHERE s.delivered_on IS NULL AND s.status != 'returned' ORDER BY s.promised_by, s.id"
    ).fetchall()
    con.close()
    return [_shipment(r) for r in rows]


def get_shipment(shipment_id):
    """One shipment and the orders it carries.

    Returns {shipment: {shipment_id, carrier, awb, origin, destination, dispatched_on, promised_by, delivered_on,
    status, orders, days_late}, orders: [{order_id, customer_id, customer, email, phone, city, item, placed_on,
    status, payment, subtotal, shipping_charge, total, refunded, shipment_id, note}]}. Raises NotFound.
    """
    con = connect()
    row = con.execute(_SHIPMENT_SELECT + " WHERE s.id = ?", (shipment_id,)).fetchone()
    if not row:
        con.close()
        raise NotFound(f"No shipment #{shipment_id}")
    orders = con.execute(_ORDER_SELECT + " WHERE o.shipment_id = ? ORDER BY o.id", (shipment_id,)).fetchall()
    con.close()
    return {"shipment": _shipment(row), "orders": [_order(o) for o in orders]}


def set_shipment_status(shipment_id, status):
    """Move a shipment to a new tracking status (in transit, out for delivery, delivered, returned). Delivered sets
    delivered_on to today and marks its orders delivered; returned marks them returned.
    Returns {ok: True, shipment_id, old_status, new_status}. Raises NotFound or Invalid."""
    status = status.strip().lower()
    if status not in SHIPMENT_STATUSES:
        raise Invalid(f"Unknown status '{status}'. Use one of: {', '.join(SHIPMENT_STATUSES)}")
    con = connect()
    row = con.execute("SELECT status FROM shipments WHERE id = ?", (shipment_id,)).fetchone()
    if not row:
        con.close()
        raise NotFound(f"No shipment #{shipment_id}")
    if status == "delivered":
        con.execute("UPDATE shipments SET status = ?, delivered_on = ? WHERE id = ?", (status, today(), shipment_id))
        con.execute("UPDATE orders SET status = 'delivered' WHERE shipment_id = ?", (shipment_id,))
    else:
        con.execute("UPDATE shipments SET status = ? WHERE id = ?", (status, shipment_id))
        if status == "returned":
            con.execute("UPDATE orders SET status = 'returned' WHERE shipment_id = ?", (shipment_id,))
    con.commit()
    con.close()
    return {"ok": True, "shipment_id": shipment_id, "old_status": row["status"], "new_status": status}


def list_carriers():
    """The couriers we ship with. Returns a list of {carrier_id, name, support_phone, support_email}."""
    con = connect()
    rows = con.execute("SELECT id AS carrier_id, name, support_phone, support_email FROM carriers ORDER BY name").fetchall()
    con.close()
    return rows


# ── catalogue ──

def list_products():
    """Everything we sell. Returns a list of {product_id, sku, name, category, price} (price in rupees)."""
    con = connect()
    rows = con.execute("SELECT id AS product_id, sku, name, category, price FROM products ORDER BY category, name").fetchall()
    con.close()
    return rows


# ── refunds ──

def create_refund(order_id, amount, reason):
    """Refund part or all of an order, in rupees. The total refunded can't exceed what the order cost.

    Returns {ok: True, refund_id, order_id, customer, amount, reason, refunded_so_far, created_at}.
    Raises NotFound, or Invalid for a non-positive amount, an empty reason or too large an amount.
    """
    reason = reason.strip()
    if amount <= 0:
        raise Invalid("The amount has to be more than zero")
    if not reason:
        raise Invalid("Give a reason for the refund")
    con = connect()
    order = con.execute(_ORDER_SELECT + " WHERE o.id = ?", (order_id,)).fetchone()
    if not order:
        con.close()
        raise NotFound(f"No order #{order_id}")
    left = round(order["total"] - order["refunded"], 2)
    if amount > left + 1e-9:
        con.close()
        raise Invalid(f"Order #{order_id} has only ₹{left:,.2f} left to refund")
    at = now()
    cur = con.execute("INSERT INTO refunds (order_id, amount, reason, created_at) VALUES (?,?,?,?)",
                      (order_id, round(amount, 2), reason, at))
    con.commit()
    rid = cur.lastrowid
    con.close()
    return {"ok": True, "refund_id": rid, "order_id": order_id, "customer": order["customer"],
            "amount": round(amount, 2), "reason": reason, "refunded_so_far": round(order["refunded"] + amount, 2),
            "created_at": at}


def recent_refunds(limit=20):
    """The most recent refunds, newest first. Returns a list of {refund_id, order_id, customer, amount, reason,
    created_at}."""
    con = connect()
    rows = con.execute(
        """SELECT r.id AS refund_id, r.order_id, c.name AS customer, r.amount, r.reason, r.created_at
           FROM refunds r JOIN orders o ON o.id = r.order_id JOIN customers c ON c.id = o.customer_id
           ORDER BY r.created_at DESC, r.id DESC LIMIT ?""", (limit,)).fetchall()
    con.close()
    return rows


# ── reports ──

def today_summary():
    """Today at a glance. Returns {today, orders_today, orders_processing, shipments_in_transit, shipments_delayed,
    refunds_today, refunded_today (rupees)}."""
    t = today()
    con = connect()
    one = lambda sql, *args: con.execute(sql, args).fetchone()["n"]  # noqa: E731
    summary = {
        "today": t,
        "orders_today": one("SELECT count(*) AS n FROM orders WHERE placed_on = ?", t),
        "orders_processing": one("SELECT count(*) AS n FROM orders WHERE status = 'processing'"),
        "shipments_in_transit": one("SELECT count(*) AS n FROM shipments WHERE delivered_on IS NULL AND status != 'returned'"),
        "shipments_delayed": one("SELECT count(*) AS n FROM shipments WHERE delivered_on IS NULL AND status != 'returned'"
                                 " AND promised_by < ?", t),
        "refunds_today": one("SELECT count(*) AS n FROM refunds WHERE substr(created_at, 1, 10) = ?", t),
        "refunded_today": round(one("SELECT coalesce(sum(amount), 0) AS n FROM refunds WHERE substr(created_at, 1, 10) = ?", t), 2),
    }
    con.close()
    return summary
