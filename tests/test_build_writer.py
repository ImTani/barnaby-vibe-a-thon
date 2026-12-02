"""Network-free Build writer and worktree boundary checks."""
import asyncio
import sys
from pathlib import Path

import pytest
from pydantic_ai import ModelResponse, TextPart, ToolCallPart
from pydantic_ai.models.function import FunctionModel


async def test_provider_writes_reads_edits_and_checks_without_claude(tmp_path):
    from barnaby.build_writer import ProviderWriter
    (tmp_path / "README.md").write_text("Follow this convention.")
    steps = iter([
        [ToolCallPart("list_files", {}), ToolCallPart("read_file", {"path": "README.md"})],
        [ToolCallPart("write_file", {"path": "answer.py", "content": "answer = 41\n"})],
        [ToolCallPart("edit_file", {"path": "answer.py", "old": "41", "new": "42"})],
        [ToolCallPart("grep", {"pattern": "42"}), ToolCallPart("run_checks", {})],
        [TextPart("Added an answer.\nNAME: an answer\nDOES: It answers.\nREADS: nothing\nCHANGES: nothing")],
    ])
    seen = []
    def respond(messages, info):
        seen.append((messages, {t.name for t in info.function_tools}))
        return ModelResponse(parts=next(steps))
    writer = ProviderWriter(tmp_path, "shop", model=FunctionModel(respond),
                            check_command=[sys.executable, "-c", "print('1 passed')"])
    reply = await writer.run("Read README.md and write an answer.")
    assert (tmp_path / "answer.py").read_text() == "answer = 42\n"
    assert "NAME: an answer" in reply
    assert seen[0][1] == {"list_files", "read_file", "grep", "write_file", "edit_file", "run_checks"}
    assert "1 passed" in str(seen[-1][0])


@pytest.mark.parametrize("path", ["../outside.txt", ".git", ".git/config", "a/../../outside.txt"])
def test_tools_refuse_escape_and_git_metadata(tmp_path, path):
    from barnaby.build_writer import ProviderWriter
    writer = ProviderWriter(tmp_path, "shop")
    with pytest.raises(ValueError):
        writer.write_file(path, "bad")
    with pytest.raises(ValueError):
        writer.read_file(path)


def test_tools_refuse_symlink_escape_and_ambiguous_edit(tmp_path):
    from barnaby.build_writer import ProviderWriter
    outside = tmp_path.parent / "outside.txt"
    outside.write_text("private")
    link = tmp_path / "link.txt"
    try:
        link.symlink_to(outside)
    except OSError:
        pytest.skip("symlinks unavailable")
    writer = ProviderWriter(tmp_path, "shop")
    with pytest.raises(ValueError):
        writer.read_file("link.txt")
    with pytest.raises(ValueError):
        writer.write_file("link.txt", "bad")
    assert outside.read_text() == "private"
    (tmp_path / "a.py").write_text("same same")
    with pytest.raises(ValueError):
        writer.edit_file("a.py", "same", "different")


async def test_checks_timeout_and_strip_provider_keys(tmp_path, monkeypatch):
    from barnaby.build_writer import ProviderWriter
    monkeypatch.setenv("OPENROUTER_API_KEY", "do-not-pass")
    writer = ProviderWriter(tmp_path, "shop", check_timeout=.1,
                            check_command=[sys.executable, "-c", "import time; time.sleep(10)"])
    result = await asyncio.wait_for(writer.run_checks(), 3)
    assert not result["ok"] and "timed out" in result["output"]
    writer.check_command = [sys.executable, "-c", "import os; print(os.getenv('OPENROUTER_API_KEY', 'absent'))"]
    writer.check_timeout = 3
    result = await writer.run_checks()
    assert result["ok"] and result["output"].strip() == "absent"


def test_file_and_output_limits(tmp_path):
    from barnaby.build_writer import ProviderWriter
    writer = ProviderWriter(tmp_path, "shop", max_file_bytes=8, max_output_chars=20)
    with pytest.raises(ValueError):
        writer.write_file("large.txt", "a" * 9)
    (tmp_path / "large.txt").write_text("a" * 9)
    with pytest.raises(ValueError):
        writer.read_file("large.txt")
    for index in range(20):
        (tmp_path / f"file-{index}").touch()
    assert len(writer.list_files()) <= 20


@pytest.mark.parametrize("approve", [True, False])
async def test_provider_result_uses_build_gate_and_only_merges_after_click(tmp_path, monkeypatch, approve):
    import subprocess
    from types import SimpleNamespace
    from barnaby import build, build_writer
    from barnaby.config import settings
    from barnaby.events import bus
    from barnaby.policy import approvals
    from barnaby.systems import System, registry

    repo = tmp_path / "repo"
    repo.mkdir()
    def git(*args):
        return subprocess.run(["git", *args], cwd=repo, capture_output=True, text=True, check=True).stdout
    git("init", "-q")
    (repo / "README.md").write_text("Small fixture.")
    (repo / "test_answer.py").write_text("def test_baseline():\n    assert True\n")
    git("add", ".")
    git("-c", "user.name=Fixture", "-c", "user.email=fixture@localhost", "commit", "-qm", "Initial")
    original = git("rev-parse", "HEAD")
    system = System(name="writer-fixture", title="the fixture", repo=str(repo), base_url="http://fixture.test")
    steps = iter([
        [ToolCallPart("read_file", {"path": "README.md"})],
        [ToolCallPart("write_file", {"path": "answer.py", "content": "answer = 42\n"})],
        [TextPart("Added an answer.\nNAME: an answer\nDOES: It gives an answer.\nREADS: nothing\nCHANGES: nothing")],
    ])
    def respond(messages, info):
        return ModelResponse(parts=next(steps))
    monkeypatch.setattr(build_writer, "build_model", lambda **kw: FunctionModel(respond))
    def refuse_claude(*args, **kwargs):
        raise AssertionError("Provider Build must not invoke Claude SDK")
    monkeypatch.setattr(build, "_write_claude", refuse_claude)
    monkeypatch.setattr(settings, "worker_backend", "provider")
    monkeypatch.setattr(settings, "auto_approve", set())
    monkeypatch.setattr(build, "LEGACY_PY", Path(sys.executable))
    monkeypatch.setattr(build_writer, "LEGACY_PY", Path(sys.executable))
    monkeypatch.setattr(registry, "save", lambda: None)
    monkeypatch.setattr(System, "endpoints", lambda s: (
        [SimpleNamespace(key="GET /answer", tool="answer")] if (s.repo_path / "answer.py").exists() else []))
    async def restart(s):
        return None
    async def expose(s, add, discover=False):
        s.exposed = add
        return SimpleNamespace(ok=True)
    monkeypatch.setattr(registry, "restart", restart)
    monkeypatch.setattr(registry, "expose", expose)
    monkeypatch.setattr(build.httpx, "get", lambda *a, **kw: SimpleNamespace(json=lambda: {"paths": {"/answer": {}}}))
    queue = bus.subscribe(replay=0)
    cards = []
    async def answer():
        while True:
            event = await queue.get()
            if event.type == "approval.requested":
                cards.append(event.data)
                assert not (repo / "answer.py").exists()
                assert git("rev-parse", "HEAD") == original
                assert not approvals.resolve(event.data["id"], True, via="voice")
                approvals.resolve(event.data["id"], approve)
    task = asyncio.create_task(answer())
    try:
        result = await asyncio.wait_for(build.build_endpoint(system, "GET", "/answer", "Give the answer."), 30)
    finally:
        task.cancel()
        bus.unsubscribe(queue)
    assert len(cards) == 1
    assert cards[0]["tier"] == "build" and "answer = 42" in cards[0]["diff"]
    if approve:
        assert result["ok"] and result["tools"] == ["mcp__writer-fixture__answer"]
        assert (repo / "answer.py").read_text() == "answer = 42\n"
        assert system.builds and system.builds[-1]["endpoint"] == "GET /answer"
    else:
        assert not result["ok"] and "declined" in result["error"]
        assert not (repo / "answer.py").exists()
        assert git("rev-parse", "HEAD") == original
    assert not list(tmp_path.glob("worktree-*"))


async def test_provider_request_and_tool_limits_stop_runaway_models(tmp_path):
    from barnaby.build_writer import ProviderWriter
    from pydantic_ai.exceptions import UsageLimitExceeded
    def repeat(messages, info):
        return ModelResponse(parts=[ToolCallPart("list_files", {})])
    for limits in ({"request_limit": 1}, {"tool_limit": 1}):
        writer = ProviderWriter(tmp_path, "shop", model=FunctionModel(repeat), **limits)
        with pytest.raises(UsageLimitExceeded):
            await writer.run("Keep looking forever.")


async def test_provider_total_timeout_cancels_model(tmp_path):
    from barnaby.build_writer import ProviderWriter
    async def stall(messages, info):
        await asyncio.sleep(10)
        return ModelResponse(parts=[TextPart("Too late")])
    writer = ProviderWriter(tmp_path, "shop", model=FunctionModel(stall), timeout=.05)
    with pytest.raises(TimeoutError):
        await asyncio.wait_for(writer.run("Wait."), 1)


def test_tools_refuse_windows_git_aliases(tmp_path):
    from barnaby.build_writer import ProviderWriter
    writer = ProviderWriter(tmp_path, "shop")
    for path in (".git./config", ".GIT /config", ".git:config", str(tmp_path / "absolute")):
        with pytest.raises(ValueError):
            writer.write_file(path, "bad")


def test_independent_build_checks_receive_no_provider_keys(tmp_path, monkeypatch):
    from barnaby import build
    monkeypatch.setenv("OPENROUTER_API_KEY", "must-not-reach-checks")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "must-not-reach-checks")
    monkeypatch.setattr(build, "LEGACY_PY", Path(sys.executable))
    (tmp_path / "test_env.py").write_text(
        "import os\ndef test_no_keys():\n"
        "    assert 'OPENROUTER_API_KEY' not in os.environ\n"
        "    assert 'ANTHROPIC_API_KEY' not in os.environ\n")
    ok, output = build._pytest(tmp_path)
    assert ok, output


@pytest.mark.parametrize("call, said", [
    (ToolCallPart("read_file", {"path": "missing.py"}), "no file at missing.py"),
    (ToolCallPart("edit_file", {"path": "README.md", "old": "x = 1", "new": "x = 2"}), "occurs 2 times"),
    (ToolCallPart("edit_file", {"path": "README.md", "old": "y = 9", "new": "x = 2"}), "isn't in README.md"),
    (ToolCallPart("edit_file", {"path": "nofile.py", "old": "a", "new": "b"}), "create it with write_file"),
    (ToolCallPart("read_file", {"path": "../outside.txt"}), "parent paths are unavailable"),
    (ToolCallPart("write_file", {"path": "../outside.txt", "content": "bad"}), "parent paths are unavailable"),
    (ToolCallPart("read_file", {"path": "logo.png"}), "isn't UTF-8 text"),
    (ToolCallPart("list_files", {"path": "nowhere"}), "no directory at nowhere"),
])
async def test_a_tool_failure_goes_back_to_the_model_and_the_build_carries_on(tmp_path, call, said):
    from pydantic_ai import ToolReturnPart
    from barnaby.build_writer import ProviderWriter
    wt = tmp_path / "worktree"
    wt.mkdir()
    (wt / "README.md").write_text("x = 1\nx = 1\n")
    (wt / "logo.png").write_bytes(b"\x89PNG\r\n\x1a\n\xff\xfe\x00")
    steps = iter([[call], [TextPart("done")]])
    seen = []

    def respond(messages, info):
        seen.append(messages)
        return ModelResponse(parts=next(steps))
    writer = ProviderWriter(wt, "shop", model=FunctionModel(respond),
                            check_command=[sys.executable, "-c", "print('1 passed')"])
    assert await writer.run("go") == "done"
    results = [p for m in seen[-1] for p in getattr(m, "parts", []) if isinstance(p, ToolReturnPart)]
    assert results and results[-1].outcome == "failed" and said in str(results[-1].content)
    assert not (tmp_path / "outside.txt").exists()                   # refusals are still refusals
    assert (wt / "README.md").read_text() == "x = 1\nx = 1\n"


def test_one_step_per_tool_call_however_many_files_it_reads(tmp_path):
    from barnaby.build_writer import ProviderWriter
    from barnaby.events import bus
    for i in range(300):
        (tmp_path / f"f{i}.py").write_text("print(1)\n")
    (tmp_path / "f7.py").write_text("needle = 1\n")
    writer = ProviderWriter(tmp_path, "shop")
    q = bus.subscribe(replay=0)
    try:
        assert writer.grep("needle") == "f7.py:1:needle = 1\n"
        writer.list_files()
        steps = []
        while not q.empty():
            steps.append(q.get_nowait())
    finally:
        bus.unsubscribe(q)
    assert [(e.type, e.data["tool"]) for e in steps] == [("growth.build.step", "grep"),
                                                          ("growth.build.step", "list_files")]


def test_openai_with_its_own_base_url_uses_chat_completions():
    from pydantic_ai.models.openai import OpenAIChatModel, OpenAIResponsesModel
    from barnaby.brain import build_model
    local = build_model("openai", "my-model", "http://127.0.0.1:1234/v1", api_key="test-only-key")
    assert isinstance(local, OpenAIChatModel) and not isinstance(local, OpenAIResponsesModel)
    assert isinstance(build_model("openai", "gpt-x", "", api_key="test-only-key"), OpenAIResponsesModel)
    assert isinstance(build_model("openai", "gpt-x", "https://api.openai.com/v1", api_key="test-only-key"),
                      OpenAIResponsesModel)
