# services.py - the helpdesk's logic. The routes only call these.
# Every function says in its docstring what it returns. Missing records raise NotFound; bad input raises Invalid
# (app.py turns both into {"ok": false, "error": "..."} with a 404 or a 400).
from db import connect, now, today

STATUSES = ["open", "pending", "resolved", "closed"]
UNRESOLVED = ("open", "pending")
SUPPORT = "Ghar & Co. Support"


class NotFound(Exception):
    """A record that doesn't exist (answered with a 404)."""


class Invalid(Exception):
    """A request that can't be carried out as asked (answered with a 400)."""


_TICKET_SELECT = """
SELECT t.id AS ticket_id, t.customer_name AS customer, t.customer_email AS email, t.subject, t.order_id, t.status,
       t.priority, t.assignee, t.channel, t.created_at, t.updated_at,
       (SELECT count(*) FROM ticket_replies r WHERE r.ticket_id = t.id) AS messages
FROM tickets t
"""


def _status(status):
    status = status.strip().lower()
    if status not in STATUSES:
        raise Invalid(f"Unknown status '{status}'. Use one of: {', '.join(STATUSES)}")
    return status


def _ticket_exists(con, ticket_id):
    row = con.execute("SELECT id, status, assignee FROM tickets WHERE id = ?", (ticket_id,)).fetchone()
    if not row:
        con.close()
        raise NotFound(f"No ticket #{ticket_id}")
    return row


def unresolved_tickets():
    """Every ticket still open or pending, oldest first. Returns a list of {ticket_id, customer, email, subject,
    order_id, status, priority, assignee, channel, created_at, updated_at, messages}."""
    con = connect()
    rows = con.execute(_TICKET_SELECT + " WHERE t.status IN ('open', 'pending') ORDER BY t.created_at, t.id").fetchall()
    con.close()
    return rows


def tickets_with_status(status):
    """Tickets with one status (open, pending, resolved, closed), newest first. Same keys as unresolved_tickets.
    Raises Invalid for an unknown status."""
    status = _status(status)
    con = connect()
    rows = con.execute(_TICKET_SELECT + " WHERE t.status = ? ORDER BY t.created_at DESC, t.id DESC", (status,)).fetchall()
    con.close()
    return rows


def tickets_for_customer(email):
    """A customer's tickets by email address (case-insensitive), newest first. Same keys as unresolved_tickets;
    an empty list if they have never raised one."""
    con = connect()
    rows = con.execute(_TICKET_SELECT + " WHERE lower(t.customer_email) = ? ORDER BY t.created_at DESC, t.id DESC",
                       (email.strip().lower(),)).fetchall()
    con.close()
    return rows


def tickets_for_order(order_id):
    """Tickets that mention an order number, newest first. Same keys as unresolved_tickets."""
    con = connect()
    rows = con.execute(_TICKET_SELECT + " WHERE t.order_id = ? ORDER BY t.created_at DESC, t.id DESC",
                       (order_id,)).fetchall()
    con.close()
    return rows


def get_ticket(ticket_id):
    """One ticket and its conversation, oldest message first.

    Returns {ticket: {...same keys as unresolved_tickets...}, messages: [{reply_id, author, from_customer, message,
    created_at}]}. Raises NotFound.
    """
    con = connect()
    ticket = con.execute(_TICKET_SELECT + " WHERE t.id = ?", (ticket_id,)).fetchone()
    if not ticket:
        con.close()
        raise NotFound(f"No ticket #{ticket_id}")
    messages = con.execute(
        "SELECT id AS reply_id, author, from_customer, message, created_at FROM ticket_replies"
        " WHERE ticket_id = ? ORDER BY created_at, id", (ticket_id,)).fetchall()
    con.close()
    for m in messages:
        m["from_customer"] = bool(m["from_customer"])
    return {"ticket": ticket, "messages": messages}


def create_ticket(customer_email, customer_name, subject, message, order_id=None, channel="email"):
    """Open a ticket for a customer with their first message. Returns {ok: True, ticket_id, status}.
    Raises Invalid for a malformed email or an empty subject or message."""
    email, subject, message = customer_email.strip().lower(), subject.strip(), message.strip()
    if "@" not in email:
        raise Invalid(f"'{customer_email}' isn't an email address")
    if not subject or not message:
        raise Invalid("A ticket needs a subject and a message")
    name = customer_name.strip() or email
    at = now()
    con = connect()
    cur = con.execute(
        "INSERT INTO tickets (customer_email, customer_name, subject, channel, order_id, status, priority, assignee,"
        " created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        (email, name, subject, channel, order_id, "open", "normal", None, at, at))
    tid = cur.lastrowid
    con.execute("INSERT INTO ticket_replies (ticket_id, author, from_customer, message, created_at) VALUES (?,?,?,?,?)",
                (tid, name, 1, message, at))
    con.commit()
    con.close()
    return {"ok": True, "ticket_id": tid, "status": "open"}


def add_reply(ticket_id, message):
    """Reply to the customer on a ticket, from the ticket's assignee (or the support team if it has none).
    Returns {ok: True, ticket_id, reply_id, author, to, message, created_at}. Raises NotFound, or Invalid for an
    empty message."""
    message = message.strip()
    if not message:
        raise Invalid("The reply is empty")
    con = connect()
    row = _ticket_exists(con, ticket_id)
    to = con.execute("SELECT customer_name, customer_email FROM tickets WHERE id = ?", (ticket_id,)).fetchone()
    author, at = row["assignee"] or SUPPORT, now()
    cur = con.execute("INSERT INTO ticket_replies (ticket_id, author, from_customer, message, created_at) VALUES (?,?,?,?,?)",
                      (ticket_id, author, 0, message, at))
    con.execute("UPDATE tickets SET updated_at = ? WHERE id = ?", (at, ticket_id))
    con.commit()
    rid = cur.lastrowid
    con.close()
    return {"ok": True, "ticket_id": ticket_id, "reply_id": rid, "author": author,
            "to": f"{to['customer_name']} <{to['customer_email']}>", "message": message, "created_at": at}


def set_status(ticket_id, status):
    """Move a ticket to a new status (open, pending, resolved, closed).
    Returns {ok: True, ticket_id, old_status, new_status}. Raises NotFound or Invalid."""
    status = _status(status)
    con = connect()
    row = _ticket_exists(con, ticket_id)
    con.execute("UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?", (status, now(), ticket_id))
    con.commit()
    con.close()
    return {"ok": True, "ticket_id": ticket_id, "old_status": row["status"], "new_status": status}


def assign(ticket_id, assignee):
    """Give a ticket to a support agent, by name (full or first, case-insensitive).
    Returns {ok: True, ticket_id, from_assignee, to_assignee}. Raises NotFound."""
    con = connect()
    row = _ticket_exists(con, ticket_id)
    wanted = assignee.strip().lower()
    agent = con.execute("SELECT name FROM agents WHERE lower(name) = ? OR lower(name) LIKE ?",
                        (wanted, f"{wanted} %")).fetchone()
    if not wanted or not agent:
        con.close()
        raise NotFound(f"No support agent called '{assignee}'")
    con.execute("UPDATE tickets SET assignee = ?, updated_at = ? WHERE id = ?", (agent["name"], now(), ticket_id))
    con.commit()
    con.close()
    return {"ok": True, "ticket_id": ticket_id, "from_assignee": row["assignee"], "to_assignee": agent["name"]}


def delete_ticket(ticket_id):
    """Delete a ticket and its whole conversation. Returns {ok: True, ticket_id, deleted}. Raises NotFound."""
    con = connect()
    _ticket_exists(con, ticket_id)
    con.execute("DELETE FROM ticket_replies WHERE ticket_id = ?", (ticket_id,))
    con.execute("DELETE FROM tickets WHERE id = ?", (ticket_id,))
    con.commit()
    con.close()
    return {"ok": True, "ticket_id": ticket_id, "deleted": True}


def list_agents():
    """The support team. Returns a list of {agent_id, name, email, open_tickets} (tickets open or pending)."""
    con = connect()
    rows = con.execute(
        """SELECT a.id AS agent_id, a.name, a.email,
                  (SELECT count(*) FROM tickets t WHERE t.assignee = a.name AND t.status IN ('open', 'pending'))
                  AS open_tickets
           FROM agents a ORDER BY a.name""").fetchall()
    con.close()
    return rows


def summary():
    """Ticket counts. Returns {today, open, pending, resolved, closed, opened_today, unassigned (open or pending,
    with nobody on them)}."""
    t = today()
    con = connect()
    counts = {s: 0 for s in STATUSES}
    for row in con.execute("SELECT status, count(*) AS n FROM tickets GROUP BY status").fetchall():
        counts[row["status"]] = row["n"]
    opened = con.execute("SELECT count(*) AS n FROM tickets WHERE substr(created_at, 1, 10) = ?", (t,)).fetchone()["n"]
    unassigned = con.execute("SELECT count(*) AS n FROM tickets WHERE assignee IS NULL AND status IN ('open', 'pending')"
                             ).fetchone()["n"]
    con.close()
    return {"today": t, **counts, "opened_today": opened, "unassigned": unassigned}


def ticket_board():
    """Every ticket for the support page: open first, then pending, resolved and closed, most recently updated first
    within each. Same keys as unresolved_tickets."""
    con = connect()
    rows = con.execute(_TICKET_SELECT + """ ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'pending' THEN 1
                                             WHEN 'resolved' THEN 2 ELSE 3 END, t.updated_at DESC, t.id DESC""").fetchall()
    con.close()
    return rows


def latest_replies(limit=8):
    """The latest messages on any ticket, newest first. Returns a list of {ticket_id, customer, author,
    from_customer, message, created_at}."""
    con = connect()
    rows = con.execute(
        """SELECT r.ticket_id, t.customer_name AS customer, r.author, r.from_customer, r.message, r.created_at
           FROM ticket_replies r JOIN tickets t ON t.id = r.ticket_id
           ORDER BY r.created_at DESC, r.id DESC LIMIT ?""", (limit,)).fetchall()
    con.close()
    return rows
