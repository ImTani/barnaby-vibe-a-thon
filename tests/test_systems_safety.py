"""Systems management: only Barnaby's own processes are stopped, names never reach outside his folder, and undo
works in the ordinary cases (the Build brought the only tests, checks that already failed, a dirty repo, a failed
rescan)."""
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import psutil
import pytest


@pytest.fixture
def registry(tmp_path, monkeypatch):
    from barnaby import systems
    monkeypatch.setattr(systems, "REGISTRY", tmp_path / "systems.json")
    r = systems.Registry()
    monkeypatch.setattr(r, "save", lambda: None)
    return r


@pytest.fixture
def sleeper():
    proc = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
    yield proc
    if proc.poll() is None:
        proc.kill()
        proc.wait()


def recorded(proc):
    p = psutil.Process(proc.pid)
    return {"pid": proc.pid, "pid_started": p.create_time(), "pid_cmdline": p.cmdline()}


@pytest.mark.parametrize("record", [
    lambda proc: {"pid": proc.pid},                                          # a pid from an older systems.json
    lambda proc: {**recorded(proc), "pid_started": recorded(proc)["pid_started"] - 3600},  # reused after a reboot
    lambda proc: {**recorded(proc), "pid_cmdline": ["python", "app.py"]},    # a different program
])
async def test_a_saved_pid_that_isnt_barnabys_process_is_never_killed(registry, sleeper, record):
    from barnaby.systems import System
    s = System("shop", "the shop", "C:/nowhere", "http://127.0.0.1:9", **record(sleeper))
    registry.systems["shop"] = s
    assert s.process() is None
    assert await registry.disconnect(s) == {"ok": True, "stopped": False}
    assert sleeper.poll() is None


async def test_barnabys_own_process_is_recognised_and_stopped(registry, sleeper, monkeypatch):
    from barnaby.systems import System
    monkeypatch.setattr(System, "endpoints", lambda self: [])
    s = System("shop", "the shop", "C:/nowhere", "http://127.0.0.1:9", **recorded(sleeper))
    registry.systems["shop"] = s
    assert s.summary()["started_by_barnaby"] is True
    assert (await registry.disconnect(s))["stopped"] is True
    sleeper.wait(10)
    assert s.pid is None


def test_stop_never_lets_a_process_error_escape(registry, sleeper, monkeypatch):
    from barnaby import systems
    s = systems.System("shop", "the shop", "C:/nowhere", "http://127.0.0.1:9", **recorded(sleeper))

    class Gone:
        def __init__(self, pid):
            raise psutil.NoSuchProcess(pid)
    again = systems.System("shop", "the shop", "C:/nowhere", "http://127.0.0.1:9", **recorded(sleeper))
    monkeypatch.setattr(systems.psutil, "Process", Gone)
    assert registry.stop(s) is False and s.pid is None

    class Denied:
        def __init__(self, pid):
            raise psutil.AccessDenied(pid)
    monkeypatch.setattr(systems.psutil, "Process", Denied)
    assert registry.stop(again) is False


async def test_ensure_running_records_what_it_started(registry, tmp_path):
    from barnaby.systems import System
    s = System("shop", "the shop", str(tmp_path), "http://127.0.0.1:9",
               start=[sys.executable, "-c", "import time; time.sleep(60)"])
    assert await registry.ensure_running(s, wait=0.3) is False       # nothing answers on that port
    try:
        assert s.process() is not None and s.pid_cmdline
    finally:
        assert registry.stop(s) is True


@pytest.mark.parametrize("name", ["..\\..", "../..", "a/b", "", "-x", "x" * 65])
async def test_system_names_are_checked_wherever_a_system_is_made(registry, name):
    from barnaby import toolkit
    from barnaby.systems import System
    s = System(name, "odd", "C:/nowhere", "http://127.0.0.1:9")
    assert "letters, digits" in (await registry.connect(s))["error"]
    assert name not in registry.systems


async def test_the_connect_tool_cannot_name_a_system_outside_barnabys_folder(registry, monkeypatch, tmp_path):
    from barnaby import toolkit
    monkeypatch.setattr(toolkit, "_registry", lambda: registry)
    said = await toolkit.connect(SimpleNamespace(reload=set()), {"repo": str(tmp_path), "base_url": "http://127.0.0.1:9",
                                                                 "name": "..\\..", "profile": ""})
    assert said.startswith("Couldn't take it on") and not registry.systems


async def test_disconnect_never_deletes_outside_the_servers_folder(registry, monkeypatch, tmp_path):
    from barnaby import systems
    removed = []
    monkeypatch.setattr(systems.shutil, "rmtree", lambda p, **kw: removed.append(Path(p)))
    for name in ("..\\..", ".."):
        s = systems.System(name, "odd", str(tmp_path), "http://127.0.0.1:9")
        registry.systems[name] = s
        await registry.disconnect(s)
    assert removed == []
    (systems.SERVERS / "shop").mkdir(parents=True, exist_ok=True)
    s = systems.System("shop", "the shop", str(tmp_path), "http://127.0.0.1:9")
    await registry.disconnect(s)
    assert removed == [systems.SERVERS / "shop"]


def test_the_route_refuses_a_backslash_name(monkeypatch):
    from fastapi.testclient import TestClient
    from barnaby import server, systems
    removed = []
    monkeypatch.setattr(systems.shutil, "rmtree", lambda p, **kw: removed.append(p))
    client = TestClient(server.app, base_url="http://127.0.0.1:8700")
    assert client.delete("/api/systems/..%5C..").status_code == 404
    assert client.post("/api/connect", json={"name": "..\\..", "repo": "x", "base_url": "http://127.0.0.1:9"}).status_code == 422
    assert removed == []


# ── undo ──
def make_repo(tmp_path, *, tests_before: str | None, build_files: dict[str, str]):
    repo = tmp_path / "repo"
    repo.mkdir()

    def git(*args):
        return subprocess.run(["git", *args], cwd=repo, capture_output=True, text=True, check=True).stdout.strip()
    git("init", "-q")
    git("config", "user.name", "Theo")
    git("config", "user.email", "theo@localhost")
    (repo / "app.py").write_text("a = 1\n")
    if tests_before:
        (repo / "test_old.py").write_text(tests_before)
    git("add", ".")
    git("commit", "-qm", "init")
    for name, text in build_files.items():
        (repo / name).write_text(text)
    git("add", ".")
    git("-c", "user.name=Barnaby", "commit", "-qm", "Add GET /api/report (written by Barnaby, approved)")
    return repo, git, git("rev-parse", "HEAD")


@pytest.fixture
def undoable(registry, monkeypatch):
    from barnaby import build
    lifecycle = []

    async def restart(s):
        lifecycle.append("restart")
        return True

    async def set_exposed(s, keys, discover=False):
        lifecycle.append("discover")
        s.exposed = keys
        return SimpleNamespace(ok=True, output="")
    monkeypatch.setattr(registry, "restart", restart)
    monkeypatch.setattr(registry, "set_exposed", set_exposed)
    monkeypatch.setattr(build, "LEGACY_PY", Path(sys.executable))
    return registry, lifecycle


def shop(repo, sha):
    from barnaby.systems import System
    return System("shop", "the shop", str(repo), "http://127.0.0.1:9", exposed=["GET /api/report", "GET /api/jobs"],
                  builds=[{"sha": sha, "endpoint": "GET /api/report"}])


async def test_undo_when_the_build_brought_the_only_tests(undoable, tmp_path):
    registry, lifecycle = undoable
    repo, git, sha = make_repo(tmp_path, tests_before=None, build_files={
        "report.py": "def report():\n    return 2\n",
        "test_report.py": "from report import report\ndef test_report():\n    assert report() == 2\n"})
    s = shop(repo, sha)
    result = await registry.undo_build(s, sha)
    assert result["ok"], result
    assert not (repo / "test_report.py").exists() and s.builds == [] and s.exposed == ["GET /api/jobs"]


async def test_undo_compares_with_checks_that_already_failed(undoable, tmp_path):
    registry, lifecycle = undoable
    failing = "def test_old():\n    assert False\n"
    repo, git, sha = make_repo(tmp_path, tests_before=failing, build_files={"report.py": "x = 2\n"})
    result = await registry.undo_build(shop(repo, sha), sha)
    assert result["ok"], result
    assert result["tests"]["passed"] is False and result["tests"]["no_worse"] is True


async def test_undo_refuses_when_it_adds_failures_to_already_failing_checks(undoable, tmp_path):
    registry, lifecycle = undoable
    failing = "def test_old():\n    assert False\n"
    repo, git, sha = make_repo(tmp_path, tests_before=failing, build_files={"report.py": "x = 2\n"})
    (repo / "test_later.py").write_text("from report import x\ndef test_x():\n    assert x == 2\n")
    git("add", ".")
    git("commit", "-qm", "later work that uses the build")
    head = git("rev-parse", "HEAD")
    result = await registry.undo_build(shop(repo, sha), sha)
    assert not result["ok"] and "fail the system's own checks" in result["error"]
    assert git("rev-parse", "HEAD") == head and lifecycle == []


async def test_undo_with_unsaved_changes_in_the_repo_says_so(undoable, tmp_path):
    registry, lifecycle = undoable
    repo, git, sha = make_repo(tmp_path, tests_before=None, build_files={"app.py": "a = 1\nreport = 2\n"})
    (repo / "app.py").write_text("a = 1\nreport = 2\n# Theo's unsaved tweak\n")
    result = await registry.undo_build(shop(repo, sha), sha)
    assert result == {"ok": False, "error": "The system's folder has changes that aren't saved in git. "
                                            "Commit or put them aside first."}
    assert git("rev-parse", "HEAD") == sha and not list(tmp_path.glob("worktree-*")) and lifecycle == []


async def test_undo_route_answers_a_dirty_repo_with_a_400(undoable, tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    from barnaby import server, systems
    registry, lifecycle = undoable
    repo, git, sha = make_repo(tmp_path, tests_before=None, build_files={"app.py": "a = 1\nreport = 2\n"})
    (repo / "app.py").write_text("changed\n")
    s = shop(repo, sha)
    registry.systems["shop"] = s
    monkeypatch.setattr(server, "registry", registry)

    class Worker:
        busy = False
        async def reload_servers(self, names): pass
    monkeypatch.setattr(server, "worker", Worker())
    client = TestClient(server.app, base_url="http://127.0.0.1:8700")
    r = client.post(f"/api/systems/shop/builds/{sha}/undo", json={"confirm": True})
    assert r.status_code == 400 and "aren't saved in git" in r.json()["error"]


async def test_undo_is_done_even_when_the_rescan_fails(undoable, tmp_path, monkeypatch):
    from barnaby.events import bus
    registry, lifecycle = undoable
    repo, git, sha = make_repo(tmp_path, tests_before=None, build_files={"report.py": "x = 2\n"})

    async def broken(s, keys, discover=False):
        return SimpleNamespace(ok=False, output="synapse: boom")
    monkeypatch.setattr(registry, "set_exposed", broken)
    s = shop(repo, sha)
    q = bus.subscribe(replay=0)
    try:
        result = await registry.undo_build(s, sha)
        events = [q.get_nowait() for _ in range(q.qsize())]
    finally:
        bus.unsubscribe(q)
    assert result["ok"] and "rescan" in result["warning"] and "boom" in result["warning"]
    assert git("rev-parse", "HEAD") != sha and not (repo / "report.py").exists()
    assert s.builds == [] and s.exposed == ["GET /api/jobs"]
    undone = [e for e in events if e.type == "growth.build.undone"]
    assert undone and undone[0].data["ok"] is True and undone[0].data["warning"] == result["warning"]
    assert "already been undone" in (await registry.undo_build(s, sha))["error"]
