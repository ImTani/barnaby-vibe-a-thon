# seed.py - put the helpdesk database back to a known state.  python seed.py
# Dates are relative to "today" (db.today(), which GHAR_TODAY can override), so the data never goes stale.
# Customers are known by email; the orders service uses the same addresses (first.last@example.com).
import os
from datetime import date, timedelta

import db

AGENTS = [("Meera Joshi", "meera.joshi@gharandco.example.com"), ("Rohan Pillai", "rohan.pillai@gharandco.example.com"),
          ("Sana Sheikh", "sana.sheikh@gharandco.example.com")]

# ticket id, customer, subject, channel, order id, status, priority, assignee,
# [(when, time, author ("" for the customer), message), ...]   the first message is the customer's.
# when: days from today, or "L<n>": n days from the 1st of last month (lines up with the orders service's
# last-month orders and refunds).
TICKETS = [
    (4471, "Neha Srivastava", "Gift wrapping for an order", "web form", None, "closed", "low", "Sana Sheikh", [
        ("L12", "19:15", "", "Can you gift wrap an order and leave the price off the parcel?"),
        ("L13", "10:05", "Sana Sheikh", "Yes. Choose 'This is a gift' at checkout and we wrap it and leave the "
                                      "invoice out of the box.")]),
    (4474, "Lakshmi Narayanan", "Serving tray arrived a day late", "email", 50307, "resolved", "normal", "Meera Joshi", [
        ("L15", "19:40", "", "My serving tray arrived a day after the promised date. Not a big problem, but I wanted "
                           "to let you know."),
        ("L16", "11:24", "Meera Joshi", "Thank you for telling us, Lakshmi. We've refunded the ₹79 shipping charge to "
                                      "your original payment method.")]),
    (4477, "Shreya Ghosh", "Bedsheet delivered two days late", "email", 50308, "resolved", "normal", "Meera Joshi", [
        ("L19", "18:10", "", "My bedsheet set came two days after the date on the order page."),
        ("L20", "15:08", "Meera Joshi", "Sorry about the wait, Shreya. We've refunded the ₹99 shipping charge.")]),
    (4480, "Harsh Patel", "GST invoice for order 50310", "email", 50310, "resolved", "normal", "Sana Sheikh", [
        ("L24", "12:03", "", "Please send a GST invoice for my dinner set order in the name of Patel Interiors."),
        ("L25", "10:30", "Sana Sheikh", "Here is the GST invoice for order 50310, made out to Patel Interiors.")]),
    (4483, "Karan Singh", "Please cancel order 50314", "email", 50314, "closed", "normal", "Rohan Pillai", [
        ("L25", "16:55", "", "I ordered the wrong size of dhurrie. Please cancel the order before it ships."),
        ("L25", "17:42", "Rohan Pillai", "Done, Karan. The order is cancelled and ₹2,598 is on its way back to your "
                                       "card. It usually takes 5 to 7 working days.")]),
    (4486, "Nisha Bora", "Do you deliver to Guwahati?", "web form", None, "resolved", "low", "Sana Sheikh", [
        (-6, "08:47", "", "Do you deliver to Guwahati, and how long does it take?"),
        (-6, "10:10", "Sana Sheikh", "Yes, we deliver across Assam. Guwahati usually takes 5 to 6 days from our "
                                     "warehouse.")]),
    (4488, "Ananya Krishnan", "Bedsheet order 50402 not delivered yet", "email", 50402, "open", "high", "Meera Joshi", [
        (-2, "10:42", "", "My bedsheet set was due yesterday and the tracking hasn't moved since it left "
                          "Bhiwandi. Can you check what's happening?"),
        (-1, "09:55", "Meera Joshi", "Sorry for the wait, Ananya. We've raised it with Delhivery and will update you "
                                     "as soon as we hear back.")]),
    (4489, "Priya Deshmukh", "Cushion covers look different from the photos", "WhatsApp", 50415, "resolved", "normal",
     "Sana Sheikh", [
        (-2, "18:20", "", "The cushion covers are more orange than the mustard in the photos."),
        (-2, "18:46", "Sana Sheikh", "Sorry about that, Priya. We can exchange them free of charge or refund you, "
                                     "whichever you prefer."),
        (-1, "09:12", "", "I'll keep them, they've grown on me. Thank you.")]),
    (4491, "Gurpreet Kaur", "Where is order 50412?", "WhatsApp", 50412, "open", "high", "Rohan Pillai", [
        (-1, "11:26", "", "My bedsheet order should have come yesterday and the tracking hasn't changed in three "
                          "days.")]),
    (4492, "Aditi Sharma", "One dinner plate arrived chipped", "email", 50406, "pending", "normal", "Rohan Pillai", [
        (-1, "13:31", "", "One of the plates in my dinner set has a chip on the rim."),
        (-1, "14:02", "Rohan Pillai", "Sorry to hear that, Aditi. Could you send us a photo of the plate and the box? "
                                      "We'll send a replacement as soon as we have it.")]),
    (4494, "Ishaan Malhotra", "Copper bottles for our office", "email", None, "open", "normal", "Sana Sheikh", [
        (-1, "15:20", "", "We'd like 20 copper bottles for our team in Bengaluru. Do you offer a price for bulk "
                          "orders?")]),
    (4495, "Lakshmi Narayanan", "Parcel late and the box was torn", "email", 50409, "open", "normal", None, [
        (-1, "17:48", "", "My parcel came two days late and the outer box was torn. The cushion covers are fine but "
                          "the table runner has a mark on it.")]),
    (4496, "Kavya Iyer", "Return request: table runner", "web form", 50410, "open", "normal", None, [
        (-1, "20:05", "", "I'd like to return the table runner. The colour doesn't suit our dining table.")]),
    (4498, "Rahul Menon", "Planters still not here", "WhatsApp", 50405, "open", "normal", None, [
        (0, "09:18", "", "I ordered the terracotta planters over a week ago and they still haven't arrived. I need "
                         "them before the weekend.")]),
    (4499, "Zoya Khan", "Deliver to my office instead?", "email", 50423, "open", "normal", None, [
        (0, "10:02", "", "Can my bedsheet order be delivered to my office in Bandra Kurla Complex instead of home?")]),
]


def email(name):
    return name.lower().replace(" ", ".") + "@example.com"


def seed():
    if os.path.exists(db.DB_PATH):
        os.remove(db.DB_PATH)
    db.init_db()
    t = date.fromisoformat(db.today())
    last_month = (t.replace(day=1) - timedelta(days=1)).replace(day=1)
    d = lambda n: (t + timedelta(days=n)).isoformat()  # noqa: E731
    when = lambda n: (last_month + timedelta(days=int(n[1:]))).isoformat() if isinstance(n, str) else d(n)  # noqa: E731
    con = db.connect()
    for name, mail in AGENTS:
        con.execute("INSERT INTO agents (name, email) VALUES (?,?)", (name, mail))
    for tid, customer, subject, channel, order_id, status, priority, assignee, messages in TICKETS:
        stamps = [f"{when(n)} {at}:00" for n, at, _, _ in messages]
        con.execute("INSERT INTO tickets (id, customer_email, customer_name, subject, channel, order_id, status,"
                    " priority, assignee, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (tid, email(customer), customer, subject, channel, order_id, status, priority, assignee,
                     stamps[0], stamps[-1]))
        for (n, at, author, message), stamp in zip(messages, stamps):
            con.execute("INSERT INTO ticket_replies (ticket_id, author, from_customer, message, created_at)"
                        " VALUES (?,?,?,?,?)", (tid, author or customer, 0 if author else 1, message, stamp))
    con.commit()
    con.close()
    return {"db": db.DB_PATH, "today": d(0), "tickets": len(TICKETS),
            "open": [tid for tid, *_rest in TICKETS if _rest[4] == "open"]}


if __name__ == "__main__":
    print(seed())
