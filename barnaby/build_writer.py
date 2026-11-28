"""Provider-backed Build writer with bounded tools confined to its git worktree.

These tools constrain model actions; executing a repository's checks is trusted local
code execution, not an operating-system sandbox.
"""
from __future__ import annotations

import asyncio
import os
import subprocess
import time
from pathlib import Path

from pydantic_ai import Agent
from pydantic_ai.usage import UsageLimits

from .brain import build_model
from .config import LEGACY_PY, settings
from .events import bus
from .store import store


def _check_command() -> list[str]:
    """The same interpreter and fixed command used by Build's independent gate."""
    return [str(LEGACY_PY) if LEGACY_PY.exists() else "python", "-m", "pytest", "-q"]


class ProviderWriter:
    def __init__(self, worktree: Path, system: str, *, model=None, check_command: list[str] | None = None,
                 timeout: float = 900, check_timeout: float = 300, request_limit: int = 40,
                 tool_limit: int = 160, max_file_bytes: int = 256_000, max_output_chars: int = 24_000):
        self.root = worktree.resolve()
        self.system = system
        self.model = model
        self.check_command = check_command or _check_command()
        self.timeout, self.check_timeout = timeout, check_timeout
        self.request_limit, self.tool_limit = request_limit, tool_limit
        self.max_file_bytes, self.max_output_chars = max_file_bytes, max_output_chars

    def _path(self, path: str) -> Path:
        candidate = Path(path)
        if candidate.is_absolute() or candidate.drive or ":" in path:
            raise ValueError("Use a relative path inside the worktree.")
        if any(p.rstrip(" .").lower() == ".git" or p == ".." for p in candidate.parts):
            raise ValueError("Git metadata and parent paths are unavailable.")
        target = (self.root / candidate).resolve()
        if not target.is_relative_to(self.root):
            raise ValueError("Path escapes the worktree.")
        if any(p.rstrip(" .").lower() == ".git" for p in target.relative_to(self.root).parts):
            raise ValueError("Git metadata is unavailable.")
        return target

    def _step(self, tool: str, target: str, phase: str = "read") -> None:
        bus.emit("growth.build.step", system=self.system, tool=tool, target=target[-120:], phase=phase)

    def _files(self, path: str):
        directory = self._path(path)
        if not directory.is_dir():
            raise ValueError("Expected a directory.")
        count = 0
        for root, directories, files in os.walk(directory, followlinks=False):
            directories[:] = sorted(d for d in directories if d.rstrip(" .").lower() != ".git"
                                     and not (Path(root) / d).is_symlink())
            for name in sorted(files):
                count += 1
                if count > 5000:
                    return
                if name.rstrip(" .").lower() == ".git":
                    continue
                relative = (Path(root) / name).relative_to(self.root).as_posix()
                try:
                    self._path(relative)
                except ValueError:
                    continue
                yield relative

    def list_files(self, path: str = ".") -> str:
        """List files under a worktree directory, excluding git metadata."""
        self._step("list_files", path)
        output = ""
        for name in self._files(path):
            output += name + "\n"
            if len(output) >= self.max_output_chars:
                break
        return output[:self.max_output_chars]

    def read_file(self, path: str) -> str:
        """Read a UTF-8 worktree file. Large and binary files are unavailable."""
        self._step("read_file", path)
        target = self._path(path)
        with target.open("rb") as handle:
            data = handle.read(self.max_file_bytes + 1)
        if len(data) > self.max_file_bytes:
            raise ValueError("File exceeds the size limit.")
        return data.decode("utf-8")[:self.max_output_chars]

    def grep(self, pattern: str, path: str = ".") -> str:
        """Find literal text in UTF-8 files under a worktree directory."""
        self._step("grep", pattern)
        lines = []
        length = 0
        for name in self._files(path):
            try:
                text = self.read_file(name)
            except (ValueError, OSError, UnicodeError):
                continue
            for number, line in enumerate(text.splitlines(), 1):
                if pattern in line:
                    item = f"{name}:{number}:{line}\n"
                    lines.append(item)
                    length += len(item)
                    if length >= self.max_output_chars:
                        return "".join(lines)[:self.max_output_chars]
        return "".join(lines)

    def write_file(self, path: str, content: str) -> str:
        """Create or replace a UTF-8 file within the worktree."""
        target = self._path(path)
        data = content.encode("utf-8")
        if len(data) > self.max_file_bytes:
            raise ValueError("File exceeds the size limit.")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        from .build import step_phase
        self._step("write_file", path, step_phase("Write", path))
        return f"Wrote {path}"

    def edit_file(self, path: str, old: str, new: str) -> str:
        """Replace exactly one occurrence of old text; ambiguous edits are refused."""
        target = self._path(path)
        if target.stat().st_size > self.max_file_bytes:
            raise ValueError("File exceeds the size limit.")
        text = target.read_text(encoding="utf-8")
        if not old or text.count(old) != 1:
            raise ValueError("Old text must occur exactly once.")
        return self.write_file(path, text.replace(old, new, 1))

    async def run_checks(self) -> dict:
        """Run the system's fixed pytest command. No shell or model-selected commands."""
        self._step("run_checks", "python -m pytest -q", "check")
        env = store.child_env()
        env.pop("SPOKES_DB", None)
        process = await asyncio.create_subprocess_exec(
            *self.check_command, cwd=self.root, env=env,
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        output = bytearray()
        async def drain():
            while block := await process.stdout.read(4096):
                remaining = self.max_output_chars * 4 - len(output)
                if remaining > 0:
                    output.extend(block[:remaining])
            await process.wait()
        try:
            async with asyncio.timeout(self.check_timeout):
                await drain()
        except (TimeoutError, asyncio.CancelledError) as error:
            # Reap child processes as well: checks may start their own helpers.
            import psutil
            try:
                for child in psutil.Process(process.pid).children(recursive=True):
                    try:
                        child.kill()
                    except psutil.NoSuchProcess:
                        pass
            except psutil.NoSuchProcess:
                pass
            if process.returncode is None:
                try:
                    process.kill()
                except ProcessLookupError:
                    pass
            await process.communicate()
            if isinstance(error, asyncio.CancelledError):
                raise
            return {"ok": False, "output": "Checks timed out."}
        return {"ok": process.returncode == 0,
                "output": output.decode("utf-8", errors="replace")[:self.max_output_chars]}

    async def run(self, prompt: str) -> str:
        started = time.perf_counter()
        model = self.model if self.model is not None else build_model(model=settings.builder_model)
        agent = Agent(model, tools=[self.list_files, self.read_file, self.grep, self.write_file,
                                    self.edit_file, self.run_checks], retries=1)
        try:
            async with asyncio.timeout(self.timeout):
                result = await agent.run(prompt + "\nUse run_checks for the fixed test command; no shell is available.",
                    usage_limits=UsageLimits(request_limit=self.request_limit, tool_calls_limit=self.tool_limit))
        except BaseException:
            bus.emit("growth.build.written", system=self.system,
                     seconds=round(time.perf_counter() - started, 1), turns=0, ok=False)
            raise
        bus.emit("growth.build.written", system=self.system, seconds=round(time.perf_counter() - started, 1),
                 turns=result.usage.requests, ok=True)
        return result.output
