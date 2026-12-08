# tests for the API. each test gets a freshly seeded throwaway database (see conftest.py).
# "today" is fixed to Tuesday 2026-12-08.


def test_delayed_shipments(client):
    rows = client.get("/api/shipments/delayed").json()
    assert [(s["shipment_id"], s["carrier"], s["destination"], s["days_late"], s["orders"]) for s in rows] == [
        (7301, "Delhivery", "Bengaluru", 3, 3), (7310, "DTDC", "Chandigarh", 2, 1)]
    assert rows[0]["origin"] == "Bhiwandi" and rows[0]["promised_by"] == "2026-12-05"


def test_shipment_detail_lists_its_orders_and_customers(client):
    body = client.get("/api/shipments/7301").json()
    assert body["shipment"]["status"] == "in transit" and body["shipment"]["days_late"] == 3
    assert [(o["order_id"], o["customer"], o["email"], o["shipping_charge"]) for o in body["orders"]] == [
        (50402, "Ananya Krishnan", "ananya.krishnan@example.com", 99),
        (50405, "Rahul Menon", "rahul.menon@example.com", 99),
        (50408, "Divya Hegde", "divya.hegde@example.com", 79)]
    assert {o["city"] for o in body["orders"]} == {"Bengaluru"}


def test_shipment_missing(client):
    r = client.get("/api/shipments/9999")
    assert r.status_code == 404 and r.json() == {"ok": False, "error": "No shipment #9999"}


def test_shipments_in_transit(client):
    rows = client.get("/api/shipments/in-transit").json()
    assert [s["shipment_id"] for s in rows] == [7301, 7310, 7317, 7320, 7321, 7319]
    assert [s["days_late"] for s in rows] == [3, 2, 0, 0, 0, 0]


def test_order_detail(client):
    body = client.get("/api/orders/50402").json()
    assert body["order"]["customer"] == "Ananya Krishnan"
    assert (body["order"]["subtotal"], body["order"]["shipping_charge"], body["order"]["total"]) == (1899, 99, 1998)
    assert body["items"] == [{"sku": "GC-BED-Q01", "name": "Handloom cotton bedsheet set (queen)", "qty": 1,
                              "unit_price": 1899}]
    assert body["shipment"]["carrier"] == "Delhivery" and body["shipment"]["days_late"] == 3
    assert body["refunds"] == []


def test_order_missing(client):
    r = client.get("/api/orders/1")
    assert r.status_code == 404 and r.json()["error"] == "No order #1"


def test_recent_orders(client):
    rows = client.get("/api/orders/recent").json()
    assert len(rows) == 25 and rows[0]["order_id"] == 50427 and rows[0]["status"] == "processing"
    assert rows[0]["item"] == "Soy wax candles (pair)"


def test_multi_line_order_item_summary(client):
    assert client.get("/api/orders/50409").json()["order"]["item"] == "Embroidered cushion covers (set of 5) and 1 more"


def test_refund_shipping_charge(client):
    r = client.post("/api/refunds", json={"order_id": 50402, "amount": 99, "reason": "Delivery three days late"}).json()
    assert r["ok"] is True and r["customer"] == "Ananya Krishnan" and r["amount"] == 99
    assert r["created_at"].startswith("2026-12-08") and r["refunded_so_far"] == 99
    assert client.get("/api/orders/50402").json()["order"]["refunded"] == 99
    assert client.get("/api/refunds/recent").json()[0]["refund_id"] == r["refund_id"]
    assert client.get("/api/reports/today").json()["refunded_today"] == 99


def test_refund_cannot_exceed_what_was_paid(client):
    r = client.post("/api/refunds", json={"order_id": 50408, "amount": 900, "reason": "Damaged"})
    assert r.status_code == 400 and "828" in r.json()["error"]
    assert client.post("/api/refunds", json={"order_id": 50314, "amount": 1, "reason": "x"}).status_code == 400


def test_refund_rejects_bad_input(client):
    assert client.post("/api/refunds", json={"order_id": 50402, "amount": 0, "reason": "x"}).status_code == 400
    assert client.post("/api/refunds", json={"order_id": 50402, "amount": 10, "reason": "  "}).status_code == 400
    assert client.post("/api/refunds", json={"order_id": 1, "amount": 10, "reason": "x"}).status_code == 404


def test_recent_refunds(client):
    assert [r["order_id"] for r in client.get("/api/refunds/recent").json()] == [50314, 50308, 50307]


def test_customer_search_and_detail(client):
    found = client.get("/api/customers/search/hegde").json()
    assert [c["name"] for c in found] == ["Divya Hegde"]
    detail = client.get(f"/api/customers/{found[0]['customer_id']}").json()
    assert detail["customer"]["city"] == "Bengaluru" and [o["order_id"] for o in detail["orders"]] == [50408]


def test_customer_missing(client):
    assert client.get("/api/customers/999").status_code == 404


def test_add_customer(client):
    body = {"name": "Meera Iyer", "email": "meera.iyer@example.com", "city": "Chennai", "state": "Tamil Nadu",
            "phone": None, "pincode": None}
    r = client.post("/api/customers", json=body).json()
    assert r["ok"] is True
    assert client.get(f"/api/customers/{r['customer_id']}").json()["customer"]["joined"] == "2026-12-08"
    assert client.post("/api/customers", json=body).status_code == 400
    assert client.post("/api/customers", json={**body, "email": "not-an-email"}).status_code == 400


def test_shipment_delivered(client):
    r = client.post("/api/shipments/7301/status", json={"status": "delivered"}).json()
    assert r == {"ok": True, "shipment_id": 7301, "old_status": "in transit", "new_status": "delivered"}
    body = client.get("/api/shipments/7301").json()
    assert body["shipment"]["delivered_on"] == "2026-12-08" and body["shipment"]["days_late"] == 0
    assert {o["status"] for o in body["orders"]} == {"delivered"}
    assert [s["shipment_id"] for s in client.get("/api/shipments/delayed").json()] == [7310]


def test_shipment_status_rejects_unknown(client):
    assert client.post("/api/shipments/7301/status", json={"status": "lost"}).status_code == 400
    assert client.post("/api/shipments/1/status", json={"status": "delivered"}).status_code == 404


def test_order_note(client):
    r = client.post("/api/orders/50402/notes", json={"note": "Customer asked for an update"}).json()
    assert r["ok"] is True and r["note"] == "2026-12-08: Customer asked for an update"
    assert client.post("/api/orders/50402/notes", json={"note": " "}).status_code == 400


def test_carriers_and_products(client):
    assert {c["name"] for c in client.get("/api/carriers").json()} == {"Delhivery", "Blue Dart", "Ekart", "DTDC",
                                                                       "Shadowfax"}
    products = client.get("/api/products").json()
    assert len(products) == 15 and all(p["price"] > 0 for p in products)


def test_today_summary(client):
    assert client.get("/api/reports/today").json() == {
        "today": "2026-12-08", "orders_today": 2, "orders_processing": 3, "shipments_in_transit": 6,
        "shipments_delayed": 2, "refunds_today": 0, "refunded_today": 0}


def test_delete_customer(client):
    cid = client.get("/api/customers/search/karan").json()[0]["customer_id"]
    r = client.delete(f"/api/customers/{cid}").json()
    assert r == {"ok": True, "customer_id": cid, "deleted": True, "orders_deleted": 1}
    assert client.get(f"/api/customers/{cid}").status_code == 404
    assert client.get("/api/orders/50314").status_code == 404


def test_page_renders(client):
    r = client.get("/")
    assert r.status_code == 200 and "Ghar &amp; Co." in r.text and 'http-equiv="refresh"' in r.text
    assert "1490811230417" in r.text and "Ananya Krishnan" in r.text


def test_every_endpoint_follows_the_api_rules(client):
    """Full /api/ paths, a docstring on every route, no query parameters (see README.md)."""
    paths = client.get("/openapi.json").json()["paths"]
    assert paths
    for path, ops in paths.items():
        assert path.startswith("/api/"), path
        for method, op in ops.items():
            assert op.get("description", "").strip(), f"{method.upper()} {path} has no docstring"
            assert not [p for p in op.get("parameters", []) if p["in"] == "query"], f"{method.upper()} {path}"
