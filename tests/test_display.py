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
    monkeypatch.setattr(build, "query", scripted_builder(calls))
    monkeypatch.setattr(build, "approvals", cards)
    monkeypatch.setattr(build, "registry", SimpleNamespace(restart=restart, expose=expose))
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
    assert not calls[0].exists()                           # the copy is cleaned up afterwards
