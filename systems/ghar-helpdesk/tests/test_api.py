# tests for the API. each test gets a freshly seeded throwaway database (see conftest.py).
# "today" is fixed to Tuesday 2026-12-08.


def test_tickets_for_customer_by_email(client):
    rows = client.get("/api/tickets/customer/ananya.krishnan@example.com").json()
    assert [(t["ticket_id"], t["status"], t["order_id"]) for t in rows] == [(4488, "open", 50402)]
    assert client.get("/api/tickets/customer/Rahul.Menon@example.com").json()[0]["ticket_id"] == 4498


def test_customer_with_no_tickets_gets_an_empty_list(client):
    r = client.get("/api/tickets/customer/divya.hegde@example.com")
    assert r.status_code == 200 and r.json() == []


def test_tickets_for_customer_newest_first(client):
    rows = client.get("/api/tickets/customer/lakshmi.narayanan@example.com").json()
    assert [(t["ticket_id"], t["status"]) for t in rows] == [(4495, "open"), (4474, "resolved")]


def test_unresolved_tickets(client):
    rows = client.get("/api/tickets/open").json()
    assert [t["ticket_id"] for t in rows] == [4488, 4491, 4492, 4494, 4495, 4496, 4498, 4499]
    assert {t["status"] for t in rows} == {"open", "pending"}


def test_tickets_with_status(client):
    assert [t["ticket_id"] for t in client.get("/api/tickets/status/pending").json()] == [4492]
    assert len(client.get("/api/tickets/status/resolved").json()) == 5
    assert client.get("/api/tickets/status/escalated").status_code == 400


def test_tickets_for_order(client):
    assert [t["ticket_id"] for t in client.get("/api/tickets/order/50405").json()] == [4498]
    assert client.get("/api/tickets/order/50408").json() == []


def test_ticket_detail(client):
    body = client.get("/api/tickets/4488").json()
    assert body["ticket"]["customer"] == "Ananya Krishnan" and body["ticket"]["assignee"] == "Meera Joshi"
    assert [(m["author"], m["from_customer"]) for m in body["messages"]] == [("Ananya Krishnan", True),
                                                                             ("Meera Joshi", False)]


def test_ticket_missing(client):
    r = client.get("/api/tickets/1")
    assert r.status_code == 404 and r.json() == {"ok": False, "error": "No ticket #1"}


def test_reply(client):
    r = client.post("/api/tickets/4498/replies", json={"message": "Sorry, Rahul. We've refunded your shipping."}).json()
    assert r["ok"] is True and r["author"] == "Ghar & Co. Support"
    assert r["to"] == "Rahul Menon <rahul.menon@example.com>" and r["created_at"].startswith("2026-12-08")
    body = client.get("/api/tickets/4498").json()
    assert body["messages"][-1]["message"] == "Sorry, Rahul. We've refunded your shipping."
    assert body["ticket"]["status"] == "open" and body["ticket"]["updated_at"] == r["created_at"]
    assert client.post("/api/tickets/4498/replies", json={"message": "  "}).status_code == 400
    assert client.post("/api/tickets/1/replies", json={"message": "hi"}).status_code == 404


def test_reply_comes_from_the_assignee(client):
    assert client.post("/api/tickets/4488/replies", json={"message": "Update: on its way."}).json()["author"] == "Meera Joshi"


def test_set_status(client):
    r = client.patch("/api/tickets/4488/status/resolved").json()
    assert r == {"ok": True, "ticket_id": 4488, "old_status": "open", "new_status": "resolved"}
    assert client.get("/api/tickets/4488").json()["ticket"]["status"] == "resolved"
    assert client.patch("/api/tickets/4488/status/done").status_code == 400
    assert client.patch("/api/tickets/1/status/open").status_code == 404


def test_create_ticket(client):
    r = client.post("/api/tickets", json={"customer_email": "Divya.Hegde@example.com", "customer_name": "Divya Hegde",
                                          "subject": "Diyas not here yet", "message": "Where are my diyas?",
                                          "order_id": 50408, "channel": None}).json()
    assert r["ok"] is True and r["status"] == "open"
    rows = client.get("/api/tickets/customer/divya.hegde@example.com").json()
    assert [(t["ticket_id"], t["channel"], t["order_id"]) for t in rows] == [(r["ticket_id"], "email", 50408)]
    assert client.post("/api/tickets", json={"customer_email": "nobody", "customer_name": "", "subject": "x",
                                             "message": "y", "order_id": None, "channel": None}).status_code == 400


def test_assign(client):
    r = client.post("/api/tickets/4498/assign", json={"assignee": "rohan"}).json()
    assert r == {"ok": True, "ticket_id": 4498, "from_assignee": None, "to_assignee": "Rohan Pillai"}
    assert client.post("/api/tickets/4498/assign", json={"assignee": "Arjun"}).status_code == 404


def test_delete_ticket(client):
    assert client.delete("/api/tickets/4499").json() == {"ok": True, "ticket_id": 4499, "deleted": True}
    assert client.get("/api/tickets/4499").status_code == 404


def test_summary(client):
    assert client.get("/api/reports/summary").json() == {
        "today": "2026-12-08", "open": 7, "pending": 1, "resolved": 5, "closed": 2, "opened_today": 2, "unassigned": 4}


def test_agents(client):
    rows = client.get("/api/agents").json()
    assert [(a["name"], a["open_tickets"]) for a in rows] == [("Meera Joshi", 1), ("Rohan Pillai", 2),
                                                              ("Sana Sheikh", 1)]


def test_page_renders(client):
    r = client.get("/")
    assert r.status_code == 200 and "Ghar &amp; Co." in r.text and 'http-equiv="refresh"' in r.text
    assert "Bedsheet order 50402 not delivered yet" in r.text


def test_every_endpoint_follows_the_api_rules(client):
    """Full /api/ paths, a docstring on every route, no query parameters (see README.md)."""
    paths = client.get("/openapi.json").json()["paths"]
    assert paths
    for path, ops in paths.items():
        assert path.startswith("/api/"), path
        for method, op in ops.items():
            assert op.get("description", "").strip(), f"{method.upper()} {path} has no docstring"
            assert not [p for p in op.get("parameters", []) if p["in"] == "query"], f"{method.upper()} {path}"
