"""The core's guard has no test-only door, lets a link from another site open the display (never the API), and a
shortcut shuts when a key it needs is taken back."""
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def api():
    from barnaby import server
    return TestClient(server.app, base_url="http://127.0.0.1:8700")


def test_no_test_client_bypass(api):
    from barnaby import server
    assert TestClient(server.app).get("/api/state").status_code == 403           # Host: testserver
    for headers in ({"host": "testserver"}, {"host": "testserver", "x-forwarded-for": "testclient"}):
        assert api.get("/api/doctor", headers=headers).status_code == 403
    assert api.get("/api/state").status_code == 200


def test_a_link_from_another_site_opens_the_display_but_not_the_api(api):
    nav = {"sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document"}
    assert api.get("/", headers=nav).status_code == 200
    assert api.get("/api/state", headers=nav).status_code == 403
    assert api.get("/api/setup", headers=nav).status_code == 403
    assert api.get("/", headers={**nav, "sec-fetch-mode": "no-cors", "sec-fetch-dest": "script"}).status_code == 403
    assert api.post("/api/ask", headers=nav, json={"text": "hi"}).status_code == 403
    assert api.get("/", headers={**nav, "host": "evil.example"}).status_code == 403    # rebinding stays shut


async def test_a_shortcut_shuts_when_a_key_it_needs_is_taken_back(monkeypatch):
    from barnaby import synapse, toolkit
    from barnaby.policy import approvals
    from barnaby.systems import System
    detail = synapse.Endpoint("GET", "/api/jobs/{id}", "job_detail", "Look up a job.", None, "routes_jobs.py", 1)
    notify = synapse.Endpoint("POST", "/api/notify", "notify", "Text or email a customer.", None, "routes_jobs.py", 9)
    s = System("shop", "the shop", "C:/nowhere", "http://127.0.0.1:9", exposed=[detail.key, notify.key],
               skills=[{"server": "shop-k1", "tool": "hand_back", "path": "x.py", "description": "Hand back a bike",
                        "name": "Hand back a bike", "chain": ["job_detail", "notify"]}])
    monkeypatch.setattr(System, "endpoints", lambda self: [detail, notify])
    monkeypatch.setattr(toolkit, "_registry", lambda: SimpleNamespace(systems={"shop": s}, get=lambda n: s))
    asked = []

    async def request(**card):
        asked.append(card)
        return True
    monkeypatch.setattr(approvals, "request", request)
    assert await toolkit.gate("mcp__shop-k1__hand_back", {"job": 4475}) is None and len(asked) == 1
    s.exposed = [detail.key]                     # a step never unlocked doesn't shut it: Compose joins functions
    assert await toolkit.gate("mcp__shop-k1__hand_back", {"job": 4475}) is None and len(asked) == 2
    s.revoked = [notify.key]                     # the key to texting customers taken back (Registry.revoke)
    refusal = await toolkit.gate("mcp__shop-k1__hand_back", {"job": 4475})
    assert "texting or emailing a customer" in refusal and "taken back" in refusal and len(asked) == 2
    s.revoked, s.denied = [], [notify.key]
    assert "taken back" in await toolkit.gate("mcp__shop-k1__hand_back", {"job": 4475})


async def test_revoking_records_the_key_and_giving_it_again_clears_it(tmp_path, monkeypatch):
    from barnaby import synapse, systems
    monkeypatch.setattr(systems, "REGISTRY", tmp_path / "systems.json")
    r = systems.Registry()
    monkeypatch.setattr(r, "save", lambda: None)
    notify = synapse.Endpoint("POST", "/api/notify", "notify", "Text or email a customer.", None, "routes_jobs.py", 9)
    detail = synapse.Endpoint("GET", "/api/jobs/{id}", "job_detail", "Look up a job.", None, "routes_jobs.py", 1)
    monkeypatch.setattr(systems.System, "endpoints", lambda self: [detail, notify])

    async def build(*a, **kw):
        return synapse.BuildResult(True, None, 0.1, 2, "")
    monkeypatch.setattr(synapse, "build", build)
    s = systems.System("shop", "the shop", str(tmp_path), "http://127.0.0.1:9", exposed=[detail.key, notify.key],
                       skills=[{"server": "shop-k1", "tool": "hand_back", "path": "x.py", "name": "Hand back a bike",
                                "description": "", "chain": ["job_detail", "notify"]}])
    result = await r.revoke(s, notify.key)
    assert result["ok"] and s.revoked == [notify.key] and result["shortcuts"] == ["Hand back a bike"]
    await r.expose(s, [notify.key])
    assert s.revoked == [] and notify.key in s.exposed
