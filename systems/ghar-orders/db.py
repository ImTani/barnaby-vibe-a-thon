# db.py - SQLite access and schema for the orders service.
# GHAR_ORDERS_DB points at the database file; GHAR_TODAY=YYYY-MM-DD fixes "today" (local runs and tests).
import os
import sqlite3
from datetime import date, datetime

DB_PATH = os.environ.get("GHAR_ORDERS_DB", os.path.join(os.path.dirname(os.path.abspath(__file__)), "orders.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    pincode TEXT,
    joined TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS carriers (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    support_phone TEXT,
    support_email TEXT
);
CREATE TABLE IF NOT EXISTS shipments (
    id INTEGER PRIMARY KEY,
    carrier_id INTEGER NOT NULL REFERENCES carriers(id),
    awb TEXT NOT NULL,
    origin TEXT NOT NULL,
    destination TEXT NOT NULL,
    dispatched_on TEXT NOT NULL,
    promised_by TEXT NOT NULL,
    delivered_on TEXT,
    status TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    placed_on TEXT NOT NULL,
    status TEXT NOT NULL,
    payment TEXT NOT NULL,
    subtotal REAL NOT NULL,
    shipping_charge REAL NOT NULL,
    shipment_id INTEGER REFERENCES shipments(id),
    note TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS order_items (
    order_id INTEGER NOT NULL REFERENCES orders(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    qty INTEGER NOT NULL,
    unit_price REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS refunds (
    id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id),
    amount REAL NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL
);
"""


def connect():
    """Open the database. Rows come back as dicts."""
    con = sqlite3.connect(DB_PATH)
    con.row_factory = lambda cur, row: {col[0]: row[i] for i, col in enumerate(cur.description)}
    con.execute("PRAGMA foreign_keys = ON")
    return con


def init_db():
    con = connect()
    con.executescript(SCHEMA)
    con.commit()
    con.close()


def today():
    """Today's date as YYYY-MM-DD. GHAR_TODAY overrides it."""
    return os.environ.get("GHAR_TODAY") or date.today().isoformat()


def now():
    """A timestamp for new records, "YYYY-MM-DD HH:MM:SS", on today()'s date."""
    return f"{today()} {datetime.now().strftime('%H:%M:%S')}"
