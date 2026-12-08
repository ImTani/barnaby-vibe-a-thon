# db.py - SQLite access and schema for the helpdesk.
# GHAR_HELPDESK_DB points at the database file; GHAR_TODAY=YYYY-MM-DD fixes "today" (local runs and tests).
import os
import sqlite3
from datetime import date, datetime

DB_PATH = os.environ.get("GHAR_HELPDESK_DB", os.path.join(os.path.dirname(os.path.abspath(__file__)), "helpdesk.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS agents (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY,
    customer_email TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    subject TEXT NOT NULL,
    channel TEXT NOT NULL,
    order_id INTEGER,
    status TEXT NOT NULL,
    priority TEXT NOT NULL,
    assignee TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ticket_replies (
    id INTEGER PRIMARY KEY,
    ticket_id INTEGER NOT NULL REFERENCES tickets(id),
    author TEXT NOT NULL,
    from_customer INTEGER NOT NULL,
    message TEXT NOT NULL,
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
