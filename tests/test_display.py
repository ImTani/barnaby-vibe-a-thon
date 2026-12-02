"""The structured facts the display draws from (no Synapse, no model, no network): the build's plan and receipt,
the data behind a read, the currency, a shortcut's chain, and approval cards that name the thing.

  .venv/Scripts/python -m pytest -q tests/test_display.py
"""
from __future__ import annotations

import asyncio
import contextlib
import json
import subprocess
from pathlib import Path
from types import SimpleNamespace

import pytest
from claude_agent_sdk import AssistantMessage, ResultMessage, TextBlock, ToolUseBlock

from barnaby import build
from barnaby.events import bus
from barnaby.synapse import BuildResult, Endpoint


class Cards:
    """Stands in for the approvals desk: keeps every card it's shown, and answers each with `answer`."""

    def __init__(self, answer: bool = False):
        self.shown: list[dict] = []
        self.answer = answer

    async def request(self, **card) -> bool:
        self.shown.append(card)
        return self.answer


@contextlib.contextmanager
def heard():
    """Every event emitted inside the block."""
    q = bus.subscribe(replay=0)
    events: list = []
    try:
        yield events
    finally:
        bus.unsubscribe(q)
        while not q.empty():
            events.append(q.get_nowait())


def of(events, type_: str) -> list[dict]:
    return [e.data for e in events if e.type == type_]


# ── Build: the plan, the tally and the receipt ──
def test_check_counts_read_a_pytest_summary():
    assert build.count_checks("24 passed, 1 warning in 3.36s") == {"total": 24, "passed": 24, "failed": 0}
    assert build.count_checks("1 failed, 18 passed, 2 skipped in 0.9s") == {"total": 19, "passed": 18, "failed": 1}
    assert build.count_checks("2 errors in 0.10s") == {"total": 2, "passed": 0, "failed": 2}
    assert build.count_checks("no tests ran in 0.01s") is None and build.count_checks("") is None
    assert build.checks({"total": 19, "passed": 19, "failed": 0}, {"total": 24, "passed": 24, "failed": 0}) == {
        "total": 24, "passed": 24, "theirs": 19, "new": 5}
    assert build.checks(None, {"total": 21, "passed": 21, "failed": 0}) == {
        "total": 21, "passed": 21, "theirs": None, "new": None}


def test_builder_steps_are_tagged_by_phase():
    assert build.step_phase("Read", "README.md") == "read"
    assert build.step_phase("Grep", "def mechanic") == "read" and build.step_phase("Glob", "**/*.py") == "read"
    assert build.step_phase("Edit", "services.py") == "write" and build.step_phase("Write", "routes_reports.py") == "write"
    assert build.step_phase("Write", "tests/test_workload.py") == "test"
    assert build.step_phase("Edit", "tests\\test_api.py") == "test"                    # Windows paths too
    assert build.step_phase("Write", "test_reports.py") == "test"                      # a test file at the root
    assert build.step_phase("Bash", "python -m pytest -q") == "check"
    assert build.step_phase("Bash", "ls -R") == "read"


def test_diff_stats_and_repo_relative_targets(tmp_path):
    assert build.diff_files("41\t0\tservices.py\n12\t3\ttests/test_api.py\n-\t-\tstatic/logo.png\n") == [
        {"path": "services.py", "added": 41, "removed": 0}, {"path": "tests/test_api.py", "added": 12, "removed": 3},
        {"path": "static/logo.png", "added": 0, "removed": 0}]
    wt = Path("X:/Dev/.demo/worktree-api-reports-workload-day-035742")
    assert build._relative(r"X:\Dev\.demo\worktree-api-reports-workload-day-035742\tests\test_api.py", wt) == \
        "tests/test_api.py"
    assert build._relative('cd "/x/Dev/.demo/worktree-api-reports-workload-day-035742" && cat README.md', wt) == \
        'cd "" && cat README.md'                                                      # a Git Bash path too
    assert build._relative("services.py", wt) == "services.py"


def _git(repo: Path, *args: str) -> str:
    return subprocess.run(["git", *args], cwd=repo, check=True, capture_output=True, text=True).stdout


@pytest.fixture
def theo_repo(tmp_path) -> Path:
    """A system's repo with Theo's history: one commit, no Barnaby yet."""
    repo = tmp_path / "shop"
    repo.mkdir()
    (repo / "README.md").write_text("Theo's notes: logic lives in services.py.\n", encoding="utf-8")
    (repo / "services.py").write_text("def jobs():\n    return []\n", encoding="utf-8")
    _git(repo, "init", "-q")
    _git(repo, "add", "-A")
    _git(repo, "-c", "user.name=Theo Hartley", "-c", "user.email=theo@example.com", "commit", "-q", "-m", "first")
    return repo


REPORT = Endpoint("GET", "/api/reports/workload/{day}", "workload", "Mechanic workload for the shop week.", None,
                  "routes_reports.py", 40, ["day"])
BUILDER_REPLY = ("Added a weekly workload report.\nNAME: a weekly workload report\nDOES: It shows each mechanic's "
                 "hours this week.\nREADS: the jobs and the mechanics' hours\nCHANGES: nothing\n")


def scripted_builder(query_calls: list):
    """Stands in for the builder agent: reads the notes, writes the change and its checks, runs them, and replies."""
    async def query(prompt, options):
        wt = Path(options.cwd)
        query_calls.append(wt)
        steps = [("Read", {"file_path": str(wt / "README.md")}),
                 ("Edit", {"file_path": str(wt / "services.py")}),
                 ("Write", {"file_path": str(wt / "tests" / "test_workload.py")}),
                 ("Bash", {"command": "python -m pytest -q"})]
        for i, (name, args) in enumerate(steps):
            if name == "Edit":
                (wt / "services.py").write_text("def jobs():\n    return []\n\n\ndef workload(day):\n    return {}\n",
                                                encoding="utf-8")
            elif name == "Write":
                (wt / "tests").mkdir(exist_ok=True)
                (wt / "tests" / "test_workload.py").write_text("def test_it():\n    assert True\n", encoding="utf-8")
            yield AssistantMessage(content=[ToolUseBlock(id=f"t{i}", name=name, input=args)], model="test")
        yield AssistantMessage(content=[TextBlock(BUILDER_REPLY)], model="test")
        yield ResultMessage(subtype="success", duration_ms=1, duration_api_ms=1, is_error=False, num_turns=5,
                            session_id="s")
    return query


def test_a_build_reports_its_plan_its_tally_and_its_commit(theo_repo, monkeypatch):
    runs = iter([(True, "19 passed in 0.41s"), (True, "24 passed, 1 warning in 3.36s")])   # before, then after
    eps: list[Endpoint] = []

    async def restart(s):
        return True

    async def expose(s, add, discover=False):              # Synapse rediscovers the new endpoint and exposes it
        eps[:] = [REPORT]
        s.exposed = list(dict.fromkeys(s.exposed + add))
        return BuildResult(True, None, 0.1, 1, "")

    s = SimpleNamespace(name="shop", title="the shop's back office", repo_path=theo_repo, base_url="http://shop.test",
                        exposed=[], endpoints=lambda: list(eps))
    cards, calls = Cards(answer=True), []
    monkeypatch.setattr(build, "_pytest", lambda cwd: next(runs))
    import claude_agent_sdk
    monkeypatch.setattr(build.settings, "worker_backend", "claude-code")
    monkeypatch.setattr(claude_agent_sdk, "query", scripted_builder(calls))
    monkeypatch.setattr(build, "approvals", cards)
    recorded = []
    monkeypatch.setattr(build, "registry", SimpleNamespace(restart=restart, expose=expose,
        record_build=lambda *args: recorded.append(args)))
    monkeypatch.setattr(build.httpx, "get", lambda *a, **k: SimpleNamespace(
        json=lambda: {"paths": {"/api/reports/workload/{day}": {}}}))
    with heard() as events:
        result = asyncio.run(build.build_endpoint(s, "GET", "/api/reports/workload/{day}", "hours per mechanic"))

    assert result["ok"], result
    types = [e.type for e in events if e.type.startswith("growth.build")]
    assert types[:2] == ["growth.build.started", "growth.build.baseline"]          # the copy's checks, before building
    assert types[2:6] == ["growth.build.step"] * 4 and types[6:] == [
        "growth.build.written", "growth.build.tested", "growth.build.explained", "growth.build.merged",
        "growth.build.done"]
    [baseline] = of(events, "growth.build.baseline")
    assert {k: baseline[k] for k in ("system", "passed", "total", "failed")} == {
        "system": "shop", "passed": True, "total": 19, "failed": 0}
    assert isinstance(baseline["seconds"], float)
    steps = of(events, "growth.build.step")
    assert [(st["tool"], st["target"], st["phase"]) for st in steps] == [
        ("Read", "README.md", "read"), ("Edit", "services.py", "write"), ("Write", "tests/test_workload.py", "test"),
        ("Bash", "python -m pytest -q", "check")]
    [tested] = of(events, "growth.build.tested")
    assert {k: tested[k] for k in ("passed", "total", "failed", "theirs", "new")} == {
        "passed": True, "total": 24, "failed": 0, "theirs": 19, "new": 5}
    [explained] = of(events, "growth.build.explained")
    assert explained["checks"] == {"total": 24, "passed": 24, "theirs": 19, "new": 5}
    assert explained["files"] == [{"path": "services.py", "added": 4, "removed": 0},
                                  {"path": "tests/test_workload.py", "added": 2, "removed": 0}]
    assert "Theo's 19 checks still pass, and so do the 5 new ones." in explained["summary"]
    [card] = cards.shown                                   # the card names the thing, and keeps its old fields
    assert (card["ask"], card["thing"], card["verb"], card["category"]) == (
        "Add a weekly workload report to the shop's back office?", "a weekly workload report", "add it", "build")
    assert card["checks"] == explained["checks"] and card["files"] == explained["files"]
    assert card["title"] == "Add a weekly workload report to the shop's back office" and card["diff"]
    [merged] = of(events, "growth.build.merged")
    head = _git(theo_repo, "rev-parse", "HEAD").strip()
    assert merged["commit"]["sha"] == head and head.startswith(merged["commit"]["short"])
    assert merged["commit"]["message"] == "Add GET /api/reports/workload/{day} (written by Barnaby, approved)"
    assert _git(theo_repo, "log", "-1", "--format=%s").strip() == merged["commit"]["message"]
    assert recorded[0][1]["sha"] == head
    assert not calls[0].exists()                           # the copy is cleaned up afterwards


# ── a shop to work in: Theo's endpoints (trimmed descriptions), what Barnaby has looked up, and a desk of cards ──
def _ep(method: str, path: str, tool: str, description: str, file: str) -> Endpoint:
    return Endpoint(method, path, tool, description, None, file, 1,
                    [p.strip("{}") for p in path.split("/") if p.startswith("{")])


SHOP = [
    _ep("GET", "/api/customers/{customer_id}", "customer_detail", "One customer: contact details.", "routes_customers.py"),
    _ep("POST", "/api/customers", "add_customer", "Add a new customer.", "routes_customers.py"),
    _ep("POST", "/api/customers/{customer_id}/notify", "notify",
        "Text (channel sms, the default) or email a customer, e.g. to say their bike is ready.", "routes_customers.py"),
    _ep("GET", "/api/jobs/due/{day}", "jobs_due", "Repair jobs due on a given day.", "routes_jobs.py"),
    _ep("GET", "/api/jobs/{job_id}", "job_detail", "One repair job, including the parts it needs.", "routes_jobs.py"),
    _ep("POST", "/api/jobs", "book_job", "Book a new repair job for a customer. due_date is YYYY-MM-DD.",
        "routes_jobs.py"),
    _ep("POST", "/api/jobs/{job_id}/status", "update_status",
        "Change a job's status: booked, in progress, waiting on parts, ready, or collected.", "routes_jobs.py"),
    _ep("POST", "/api/jobs/{job_id}/assign", "assign", "Give a job to a different mechanic, by first name (e.g. Priya).",
        "routes_jobs.py"),
    _ep("DELETE", "/api/jobs/{job_id}", "cancel_job", "Cancel and delete a job completely. Careful!! there is no undo.",
        "routes_jobs.py"),
    _ep("GET", "/api/parts", "parts", "Every part we stock: SKU, name, stock and unit cost.", "routes_parts.py"),
    _ep("GET", "/api/parts/low", "parts_low", "Parts at or below their reorder level (time to order more).",
        "routes_parts.py"),
    _ep("POST", "/api/parts/{part_id}/adjust", "adjust",
        "Add (positive change) or remove (negative change) stock for a part, with a reason.", "routes_parts.py"),
    _ep("POST", "/api/purchase-orders", "create_purchase_order",
        "Order more of a part from a supplier. supplier defaults to the part's usual one.", "routes_parts.py"),
    _ep("POST", "/api/purchase-orders/{po_id}/receive", "receive",
        "Mark a purchase order as delivered and add the parts to stock.", "routes_parts.py"),
]
STARTER = ["GET /api/jobs/due/{day}", "GET /api/jobs/{job_id}", "GET /api/parts/low",
           "GET /api/customers/{customer_id}"]
JOBS = [   # as GET /api/jobs/due/{day} returns them
    {"job_id": 4471, "work": "Wheel build (front, 32 hole)", "estimate_hours": 6.0, "status": "booked",
     "customer_id": 1, "customer": "Rachel Okafor", "bike": "Genesis Croix de Fer", "mechanic_id": 1, "mechanic": "Dev"},
    {"job_id": 4475, "work": "Full service", "estimate_hours": 3.0, "status": "booked", "customer_id": 10,
     "customer": "Sofia Ferreira", "bike": "Giant Defy", "mechanic_id": 2, "mechanic": "Priya"},
    {"job_id": 4481, "work": "Brompton service", "estimate_hours": 2.0, "status": "in progress", "customer_id": 4,
     "customer": "Tom Whitfield", "bike": "Brompton C Line", "mechanic_id": 2, "mechanic": "Priya"},
]
PARTS = [  # as GET /api/parts/low returns them
    {"id": 4, "sku": "TUB-700-25", "name": "Inner tube 700x25c", "stock": 0, "supplier": "Schwalbe UK", "unit_cost": 4.2},
    {"id": 1, "sku": "BP-SH-RES", "name": "Brake pads (Shimano resin, pair)", "stock": 1, "supplier": "Madison",
     "unit_cost": 6.5},
]
HAND_BACK = {"server": "shop-k1", "tool": "hand_back", "path": "x.py", "name": "Hand back a bike in one step",
             "description": "Given a job id, text the customer and mark the job ready.",
             "chain": ["job_detail", "notify", "update_status"]}


def world(monkeypatch, exposed=(), skills=(), currency="£"):
    from barnaby import toolkit
    s = SimpleNamespace(name="shop", title="the shop's back office", exposed=[*STARTER, *exposed],
                        denied=["DELETE /api/jobs/{job_id}"], skills=list(skills), endpoints=lambda: SHOP,
                        currency=currency)
    reg = SimpleNamespace(systems={"shop": s}, get=lambda name: s)
    cards = Cards()
    monkeypatch.setattr(toolkit, "_registry", lambda: reg)
    monkeypatch.setattr(toolkit, "approvals", cards)
    monkeypatch.setattr(toolkit, "SEEN", [])                  # nothing looked up yet
    return s, cards


def looked_up(w, tool: str, rows: list[dict], call_id: str | None = None) -> None:
    """Barnaby calls one of the shop's tools, and its result comes back as MCP text blocks, one per item."""
    w.note_call(1, call_id or tool, f"mcp__shop__{tool}", {})
    w.note_result(1, call_id or tool, True, [{"type": "text", "text": json.dumps(r)} for r in rows])


# ── tool.result data and tool.call tier ──
def test_result_data_parses_mcp_blocks_and_json():
    from barnaby.toolkit import result_data

    def block(v):
        return {"type": "text", "text": json.dumps(v)}

    assert result_data([block({"a": 1})]) == {"a": 1}                              # one block: its value
    assert result_data([block({"a": 1}), block({"a": 2})]) == [{"a": 1}, {"a": 2}]  # one block per item: a list
    assert result_data('{"ok": true}') == {"ok": True} and result_data("[]") == []
    assert result_data({"thing": 7}) == {"thing": 7}                               # already parsed (any-model worker)
    assert result_data([{"type": "service", "hours": 2}]) == [{"type": "service", "hours": 2}]   # records, not blocks
    assert result_data("Not JSON at all") is None and result_data([{"type": "text", "text": "nope"}]) is None
    assert result_data(None) is None


def test_reads_carry_their_result_as_data_and_calls_their_tier(monkeypatch):
    from barnaby.toolkit import DATA_LIMIT, WorkerState
    world(monkeypatch, skills=[HAND_BACK])
    w = WorkerState()
    with heard() as events:
        looked_up(w, "jobs_due", JOBS)                                     # a list: one block per job
        looked_up(w, "parts_low", PARTS[1:])                               # a one-item list arrives as the item
        w.note_call(1, "detail", "mcp__shop__job_detail", {"job_id": 4475})
        w.note_result(1, "detail", True, json.dumps({"ok": True, "job": JOBS[1]}))      # JSON text
        looked_up(w, "update_status", [{"ok": True, "new_status": "ready"}])            # a write: no data
        w.note_call(1, "failed", "mcp__shop__jobs_due", {})
        w.note_result(1, "failed", False, json.dumps({"error": "boom"}))                # failed: no data
        looked_up(w, "parts", [{"rows": "x" * DATA_LIMIT}], call_id="big")              # too big: preview only
        w.note_call(1, "own", "mcp__barnaby__capabilities", {"system": "shop"})
        w.note_result(1, "own", True, [{"type": "text", "text": "[]"}])                 # his own tool: no data
        w.note_call(1, "skill", "mcp__shop-k1__hand_back", {"job_id": 4481})
        w.note_call(1, "never", "mcp__shop__cancel_job", {"job_id": 4481})
    tiers = {c["id"]: c["tier"] for c in of(events, "tool.call")}
    assert tiers == {"jobs_due": "read", "parts_low": "read", "detail": "read", "update_status": "write",
                     "failed": "read", "big": "read", "own": None, "skill": "write", "never": "denied"}
    results = {r["id"]: r for r in of(events, "tool.result")}
    assert results["jobs_due"]["data"] == JOBS
    assert results["parts_low"]["data"] == PARTS[1]
    assert results["detail"]["data"]["job"]["customer"] == "Sofia Ferreira"
    assert all("data" not in results[k] for k in ("update_status", "failed", "big", "own"))
    assert all(r["preview"] for r in results.values())                                # the preview stays
    assert len(results["jobs_due"]["preview"]) == 600


# ── the currency on a system's profile ──
def test_the_shops_currency_is_on_its_profile_in_the_state_and_in_its_costs(monkeypatch, tmp_path):
    from barnaby import toolkit
    from barnaby.profiles import shop
    from barnaby.systems import System
    monkeypatch.setattr(System, "is_running", lambda self: False)
    assert shop().currency == "£"
    assert System(name="shop", title="t", repo=str(tmp_path), base_url="http://x", currency="£").summary()["currency"] == "£"
    assert System(name="other", title="t", repo=str(tmp_path), base_url="http://x").summary()["currency"] == ""  # no guess
    world(monkeypatch)
    looked_up(toolkit.WorkerState(), "parts_low", PARTS)
    assert toolkit.plain_cost({"part_id": 1, "quantity": 10}, "£") == "£6.50 each, £65.00 in all"
    assert toolkit.plain_cost({"part_id": 1, "quantity": 10}) == "6.50 each, 65.00 in all"
    assert toolkit.plain_cost({"part_id": 1}, "£") == "" and toolkit.plain_cost({"part_id": 9, "quantity": 2}, "£") == ""


# ── Compose records the chain it joins ──
def test_compose_records_the_steps_it_joins(monkeypatch):
    from barnaby import synapse, toolkit
    from barnaby.synapse import CustomResult
    s, cards = world(monkeypatch)
    cards.answer = True
    composed = []
    monkeypatch.setattr(synapse, "compose_route", lambda: synapse.ComposeRoute(     # ready, whatever this computer has
        "provider", True, "OpenRouter, a model", provider="openrouter", model="a/model"))

    async def compose(system, description, name="", chain=None):     # stands in for Registry.compose
        composed.append(chain)
        system.skills.append({"server": "shop-k1", "tool": "hand_back", "path": "x.py", "description": description,
                              "name": name, "chain": list(chain or [])})
        return CustomResult(True, "hand_back", None, 1.0, "")

    toolkit._registry().compose = compose
    chain = ["job_detail", "notify", "update_status"]
    with heard() as events:
        said = asyncio.run(toolkit.compose(toolkit.WorkerState(), {
            "system": "shop", "description": "Given a job id, text the customer and mark it ready.",
            "name": "hand back a bike in one step", "steps": "mcp__shop__job_detail -> notify -> update_status"}))
    assert said.startswith("Composed hand_back")
    assert of(events, "growth.compose.proposed")[0]["chain"] == chain
    assert of(events, "growth.compose.done")[0]["chain"] == chain
    assert composed == [chain] and s.skills[-1]["chain"] == chain
    [card] = cards.shown
    assert (card["ask"], card["thing"], card["verb"], card["category"], card["chain"]) == (
        "Make “Hand back a bike in one step” a shortcut?", "Hand back a bike in one step", "make it", "shortcut", chain)
    assert card["title"] == "Hand back a bike in one step"                       # the old fields as they were
    schema = next(t for t in toolkit.growth_tools() if t.name == "compose").json_schema()
    assert "steps" in schema["properties"] and "steps" not in schema["required"]


def test_the_chain_is_read_from_any_way_the_steps_are_given_else_from_the_habit(monkeypatch):
    from barnaby.toolkit import WorkerState, chain_of
    s, _ = world(monkeypatch)
    w = WorkerState()
    assert chain_of(w, s, "job_detail, notify, update_status") == ["job_detail", "notify", "update_status"]
    assert chain_of(w, s, '["job_detail", "notify"]') == ["job_detail", "notify"]
    assert chain_of(w, s, ["mcp__shop__notify", "update_status", "make_tea"]) == ["notify", "update_status"]
    assert chain_of(w, s, "look up the job, then text them") == []                 # no tool names, no habit yet
    w.calls = [("shop", t) for t in ["job_detail", "notify", "update_status"] * 2]
    assert chain_of(w, s, None) == ["job_detail", "notify", "update_status"]       # what he saw repeated


def test_registry_keeps_a_skills_chain_and_the_state_always_shows_one(monkeypatch, tmp_path):
    from barnaby import synapse, systems
    from barnaby.systems import Registry, System

    async def build_custom(system, repo, query):
        return synapse.CustomResult(True, "hand_back", tmp_path / "hand_back_server.py", 1.0, "")

    monkeypatch.setattr(systems.synapse, "build_custom", build_custom)
    monkeypatch.setattr(systems, "REGISTRY", tmp_path / "systems.json")
    monkeypatch.setattr(System, "is_running", lambda self: False)
    s = System(name="shop", title="t", repo=str(tmp_path), base_url="http://x",
               skills=[{"server": "shop-k1", "tool": "older", "path": "p", "description": "d", "name": "n"}])
    reg = Registry()
    reg.systems = {"shop": s}
    assert asyncio.run(reg.compose(s, "hand back", name="Hand back", chain=["job_detail", "notify"])).ok
    assert s.skills[-1]["chain"] == ["job_detail", "notify"]
    assert [k["chain"] for k in s.summary()["skills"]] == [[], ["job_detail", "notify"]]   # older skills: []
    saved = json.loads((tmp_path / "systems.json").read_text(encoding="utf-8"))
    assert saved[0]["skills"][-1]["chain"] == ["job_detail", "notify"]


# ── approval cards name the thing ──
def test_gerunds_for_what_a_key_opens():
    from barnaby.toolkit import gerund
    assert gerund("order parts from your suppliers") == "ordering parts from your suppliers"
    assert gerund("Text or email a customer") == "texting or emailing a customer"
    assert gerund("Cancel and delete a job completely") == "cancelling and deleting a job completely"
    assert gerund("give jobs to a different mechanic") == "giving jobs to a different mechanic"
    assert gerund("stop a repeat order") == "stopping a repeat order" and gerund("see what's due") == "seeing what's due"
    assert gerund("add stock") == "adding stock" and gerund("email a supplier") == "emailing a supplier"
    assert gerund("QR codes for bikes") == "QR codes for bikes"                    # not an instruction: left alone
    assert gerund("Every part we stock") == "every part we stock"


def test_a_key_card_asks_for_the_key_and_says_what_stays_locked(monkeypatch):
    from barnaby.toolkit import WorkerState, unlock
    s, cards = world(monkeypatch)
    asyncio.run(unlock(WorkerState(), {"system": "shop", "endpoint": "POST /api/purchase-orders",
                                       "reason": "For Anika's brake pads.", "ability": "order parts from your suppliers"}))
    [card] = cards.shown
    assert (card["title"], card["detail"]) == ("Let Barnaby order parts from your suppliers", "For Anika's brake pads.")
    assert (card["ask"], card["thing"], card["verb"], card["category"]) == (
        "May I have the key to ordering parts from your suppliers?", "the key to ordering parts from your suppliers",
        "give him the key", "key")
    assert card["opens"] == "ordering parts from your suppliers"
    # the other changes kept with parts and ordering; looking things up isn't touching, so reads aren't listed
    assert card["stays_locked"] == ["adding or removing stock for a part", "marking a purchase order as delivered"]
    # in the jobs' part of the system, a key already given isn't locked; the deny-list is
    s.exposed.append("POST /api/jobs/{job_id}/assign")
    asyncio.run(unlock(WorkerState(), {"system": "shop", "endpoint": "POST /api/jobs/{job_id}/status",
                                       "reason": "To mark Sofia's bike ready."}))
    card = cards.shown[-1]
    assert card["opens"] == "changing a job's status" and card["ask"] == "May I have the key to changing a job's status?"
    assert card["stays_locked"] == ["booking a new repair job for a customer", "cancelling and deleting a job completely"]


def test_a_message_card_says_to_whom_and_shows_the_whole_message(monkeypatch):
    from barnaby.toolkit import WorkerState, gate
    _, cards = world(monkeypatch, exposed=["POST /api/customers/{customer_id}/notify"])
    looked_up(WorkerState(), "jobs_due", JOBS)
    text = ("Hi Sofia, your Giant Defy has had its full service and is ready to collect from Spokes & Sprockets. "
            "See you soon!")
    asyncio.run(gate("mcp__shop__notify", {"customer_id": 10, "message": text, "job_id": 4475}))
    asyncio.run(gate("mcp__shop__notify", {"customer_id": 1, "message": "Your wheel is built.", "channel": "email"}))
    asyncio.run(gate("mcp__shop__notify", {"customer_id": 99, "message": "Hello."}))
    sofia, rachel, stranger = cards.shown
    assert (sofia["ask"], sofia["thing"], sofia["verb"], sofia["category"]) == (
        "Send Sofia this text?", "a text to Sofia Ferreira", "send it", "message")
    assert sofia["facts"] == [["To", "Sofia Ferreira"], ["Message", text]]          # the whole message, never cut
    assert sofia["title"].startswith("Text or email a customer: Sofia Ferreira, “Hi Sofia")   # the title as before
    assert (rachel["ask"], rachel["thing"]) == ("Send Rachel this email?", "an email to Rachel Okafor")
    assert stranger["facts"][0] == ["To", "customer 99"] and stranger["ask"] == "Send customer 99 this text?"


def test_an_order_card_names_the_item_the_supplier_and_the_cost(monkeypatch):
    from barnaby.toolkit import WorkerState, gate
    _, cards = world(monkeypatch, exposed=["POST /api/purchase-orders"])
    looked_up(WorkerState(), "parts_low", PARTS)
    asyncio.run(gate("mcp__shop__create_purchase_order", {"part_id": 1, "quantity": 10}))    # the usual supplier
    asyncio.run(gate("mcp__shop__create_purchase_order", {"part_id": 4, "quantity": 1, "supplier": "Halfords"}))
    asyncio.run(gate("mcp__shop__create_purchase_order", {"part_id": 7, "quantity": 3}))     # never looked up
    pads, tube, unknown = cards.shown
    assert (pads["ask"], pads["thing"], pads["verb"], pads["category"]) == (
        "Order 10 pairs of brake pads from Madison?", "10 pairs of brake pads from Madison", "order them", "order")
    assert pads["facts"] == [["Item", "10 × Brake pads (Shimano resin, pair)"], ["From", "Madison"],
                             ["Cost", "£65.00 (£6.50 each)"]]
    assert pads["title"] == "Order more of a part from a supplier: 10 × Brake pads (Shimano resin, pair)"
    assert (tube["ask"], tube["verb"]) == ("Order 1 × Inner tube 700x25c from Halfords?", "order it")
    assert tube["facts"] == [["Item", "1 × Inner tube 700x25c"], ["From", "Halfords"], ["Cost", "£4.20"]]
    assert (unknown["ask"], unknown["facts"]) == ("Order 3 × part 7?", [["Item", "3 × part 7"]])


def test_an_order_names_a_part_seen_as_a_line_on_a_job(monkeypatch):
    """The recorded run: Barnaby read Anika's job, whose parts are lines {"part_id": 1, "name": ...}, then ordered part
    1. The card names the part ("part 1" was the bug); a record whose own id is another (a job carrying a part_id
    and a name of its own) doesn't name it."""
    from barnaby.toolkit import WorkerState, gate
    _, cards = world(monkeypatch, exposed=["POST /api/purchase-orders"])
    job = {"job": {"job_id": 4478, "work": "Brake service", "customer_id": 3, "customer": "Anika Banerjee"},
           "parts": [{"part_id": 1, "sku": "BP-SH-RES", "name": "Brake pads (Shimano resin, pair)", "qty_needed": 2,
                      "in_stock": 1}, {"part_id": 10, "sku": "FLD-DOT51", "name": "Brake fluid DOT 5.1 (500ml)",
                                       "qty_needed": 1, "in_stock": 3}]}
    looked_up(WorkerState(), "job_detail", [job])
    asyncio.run(gate("mcp__shop__create_purchase_order", {"part_id": 1, "quantity": 10}))
    pads = cards.shown[-1]
    assert pads["facts"][0] == ["Item", "10 × Brake pads (Shimano resin, pair)"]
    assert pads["ask"] == "Order 10 pairs of brake pads?" and "part 1" not in pads["title"]
    looked_up(WorkerState(), "jobs_open", [{"job_id": 4490, "part_id": 7, "name": "Bottom bracket job"}])
    asyncio.run(gate("mcp__shop__create_purchase_order", {"part_id": 7, "quantity": 2}))
    assert cards.shown[-1]["facts"][0] == ["Item", "2 × part 7"]


def test_a_record_card_shows_what_changes_from_what_to_what(monkeypatch):
    from barnaby.toolkit import WorkerState, gate
    _, cards = world(monkeypatch, exposed=["POST /api/jobs/{job_id}/status", "POST /api/jobs/{job_id}/assign",
                                           "POST /api/jobs"])
    w = WorkerState()
    looked_up(w, "jobs_due", JOBS)
    asyncio.run(gate("mcp__shop__update_status", {"job_id": 4475, "status": "ready"}))
    looked_up(w, "update_status", [{"ok": True, "job_id": 4475, "old_status": "booked", "new_status": "ready"}])
    asyncio.run(gate("mcp__shop__update_status", {"job_id": 4475, "status": "collected"}))
    asyncio.run(gate("mcp__shop__assign", {"job_id": 4471, "mechanic": "Priya"}))
    asyncio.run(gate("mcp__shop__update_status", {"job_id": 5000, "status": "ready"}))
    asyncio.run(gate("mcp__shop__book_job", {"customer_id": 10, "work": "Puncture repair", "mechanic": "Dev"}))
    ready, collected, moved, unseen, booked = cards.shown
    assert (ready["ask"], ready["thing"], ready["verb"], ready["category"]) == (
        "Mark job 4475 ready?", "job 4475 (Sofia Ferreira's Giant Defy)", "mark it ready", "record")
    assert ready["facts"] == [["Job", "4475, Sofia Ferreira's Giant Defy, full service"], ["Status", "booked → ready"]]
    assert ready["title"] == "Change a job's status: job 4475 to ready"                 # the title as before
    assert collected["facts"][1] == ["Status", "ready → collected"]                     # after his own change
    assert (moved["ask"], moved["verb"], moved["facts"][1]) == (
        "Give job 4471 to Priya?", "give it to Priya", ["Mechanic", "Dev → Priya"])
    assert (unseen["thing"], unseen["facts"]) == ("job 5000", [["Job", "5000"], ["Status", "ready"]])
    assert booked["ask"] == "Book a new repair job for a customer: Sofia Ferreira, Puncture repair to Dev?"
    assert (booked["verb"], booked["facts"][0]) == ("book it", ["Customer", "Sofia Ferreira"])


def test_a_job_listed_under_a_mechanic_is_that_mechanics(monkeypatch):
    """The real Act beat: the last thing seen of Dev's wheel builds is the workload report, where each job sits in
    its mechanic's list and doesn't repeat the mechanic's name."""
    from barnaby.toolkit import WorkerState, gate
    _, cards = world(monkeypatch, exposed=["POST /api/jobs/{job_id}/assign"])
    w = WorkerState()
    week = {"ok": True, "week_start": "2026-11-23", "mechanics": [
        {"mechanic_id": 1, "mechanic": "Dev", "capacity_hours": 20.0, "workload_hours": 31.0, "jobs": [
            {"job_id": 4471, "work": "Wheel build (front, 32 hole)", "status": "booked", "customer": "Rachel Okafor"}]},
        {"mechanic_id": 2, "mechanic": "Priya", "capacity_hours": 30.0, "workload_hours": 12.0, "jobs": []}]}
    looked_up(w, "workload", [week])
    asyncio.run(gate("mcp__shop__assign", {"job_id": 4471, "mechanic": "Priya"}))
    looked_up(w, "assign", [{"ok": True, "job_id": 4471, "from_mechanic": "Dev", "to_mechanic": "Priya"}])
    asyncio.run(gate("mcp__shop__assign", {"job_id": 4471, "mechanic": "Dev"}))
    moved, back = cards.shown
    assert moved["facts"] == [["Job", "4471, Rachel Okafor, wheel build (front, 32 hole)"], ["Mechanic", "Dev → Priya"]]
    assert back["facts"][1] == ["Mechanic", "Priya → Dev"]                     # his own change is the newest word


def test_using_a_shortcut_names_what_its_for_and_the_steps_it_joins(monkeypatch):
    from barnaby.toolkit import WorkerState, gate
    _, cards = world(monkeypatch, skills=[HAND_BACK])
    looked_up(WorkerState(), "jobs_due", JOBS)
    asyncio.run(gate("mcp__shop-k1__hand_back", {"job_id": 4481}))
    [card] = cards.shown
    assert card["title"] == "Hand back a bike in one step: job 4481"
    assert (card["ask"], card["thing"], card["verb"], card["category"]) == (
        "Hand back a bike in one step for job 4481?", "job 4481 (Tom Whitfield's Brompton C Line)", "go ahead",
        "record")
    assert card["facts"] == [["Job", "4481, Tom Whitfield's Brompton C Line, brompton service"]]
    assert card["chain"] == HAND_BACK["chain"]


def test_card_fields_reach_the_events_and_the_state(monkeypatch):
    from barnaby.config import settings
    from barnaby.policy import Approvals
    monkeypatch.setattr(settings, "auto_approve", {"write"})
    ap = Approvals()

    async def run():
        await ap.request(tier="write", kind="call", title="Order more", ask="Order 10?", thing="10", verb="order them",
                         category="order")
        pending = asyncio.create_task(ap.request(tier="grow", kind="unlock", title="Let Barnaby order parts",
                                                 ask="May I have the key?", opens="ordering", stays_locked=["x"],
                                                 category="key"))
        await asyncio.sleep(0.05)
        [card] = ap.summary()                                                      # what /api/state shows
        assert (card["title"], card["opens"], card["stays_locked"], card["category"]) == (
            "Let Barnaby order parts", "ordering", ["x"], "key")
        ap.resolve(card["id"], False)
        await pending

    with heard() as events:
        asyncio.run(run())
    auto = of(events, "approval.auto")[0]
    assert (auto["ask"], auto["verb"], auto["title"]) == ("Order 10?", "order them", "Order more")
    assert of(events, "approval.requested")[0]["stays_locked"] == ["x"]
