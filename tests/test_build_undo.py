"""Undo executes a real revert and check gate in a temporary repository."""
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest


@pytest.mark.parametrize("dependent_change", [False, True])
async def test_undo_checks_worktree_before_changing_live_code(tmp_path, monkeypatch, dependent_change):
    from barnaby import build
    from barnaby.systems import Registry, System
    repo = tmp_path / "repo"
    repo.mkdir()
    def git(*args):
        return subprocess.run(["git", *args], cwd=repo, capture_output=True, text=True, check=True).stdout.strip()
    git("init", "-q")
    git("config", "user.name", "Fixture")
    git("config", "user.email", "fixture@localhost")
    (repo / "test_baseline.py").write_text("def test_baseline():\n    assert True\n")
    git("add", ".")
    git("commit", "-qm", "Initial")
    (repo / "answer.py").write_text("answer = 42\n")
    git("add", ".")
    git("-c", "user.name=Barnaby", "commit", "-qm", "Add GET /answer (written by Barnaby, approved)")
    built_sha = git("rev-parse", "HEAD")
    if dependent_change:
        (repo / "test_dependency.py").write_text("from answer import answer\ndef test_answer():\n    assert answer == 42\n")
        git("add", ".")
        git("commit", "-qm", "Add a later dependency")
    original_sha = git("rev-parse", "HEAD")
    system = System("undo-fixture", "the fixture", str(repo), "http://fixture.test",
                    exposed=["GET /answer", "GET /baseline"],
                    builds=[{"sha": built_sha, "endpoint": "GET /answer"}])
    registry = Registry()
    lifecycle = []
    async def restart(s):
        lifecycle.append("restart")
        return True
    async def set_exposed(s, keys, discover=False):
        lifecycle.append("discover")
        assert discover
        s.exposed = keys
        return SimpleNamespace(ok=True)
    monkeypatch.setattr(registry, "restart", restart)
    monkeypatch.setattr(registry, "set_exposed", set_exposed)
    monkeypatch.setattr(registry, "save", lambda: None)
    monkeypatch.setattr(build, "LEGACY_PY", Path(sys.executable))
    monkeypatch.setenv("OPENROUTER_API_KEY", "fixture-secret")
    original_run = subprocess.run
    def sanitized_run(*args, **kwargs):
        if "OPENROUTER_API_KEY" in kwargs.get("env", __import__("os").environ):
            raise AssertionError("Provider key leaked to a child")
        return original_run(*args, **kwargs)
    monkeypatch.setattr(subprocess, "run", sanitized_run)
    result = await registry.undo_build(system, built_sha)
    # Read git after restoring the wrapper: setup calls intentionally use the test environment.
    monkeypatch.setattr(subprocess, "run", original_run)
    if dependent_change:
        assert not result["ok"] and not result["tests"]["passed"]
        assert git("rev-parse", "HEAD") == original_sha
        assert (repo / "answer.py").read_text() == "answer = 42\n"
        assert system.exposed == ["GET /answer", "GET /baseline"]
        assert len(system.builds) == 1 and lifecycle == []
    else:
        assert result["ok"] and result["tests"]["passed"]
        assert git("rev-parse", "HEAD") != original_sha
        assert not (repo / "answer.py").exists()
        assert system.exposed == ["GET /baseline"] and system.builds == []
        assert lifecycle == ["restart", "discover"]
    assert not list(tmp_path.glob("worktree-*"))
    assert not git("branch", "--list", "barnaby/undo-*")
