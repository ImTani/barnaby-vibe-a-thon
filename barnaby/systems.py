"""Systems Barnaby looks after: where each repo lives, how to run it, what's exposed, and its process.

The registry is a small JSON file in .demo/barnaby/systems.json. "Connecting" a repo = Synapse discovers its
endpoints, Barnaby exposes a starter set of read-only ones, and the generated MCP server is ready to attach.
"""
from __future__ import annotations

import asyncio
import contextlib
import json
import os
import re
import shutil
import subprocess
import time
from dataclasses import asdict, dataclass, field, fields
from pathlib import Path

import httpx
import psutil

from . import synapse
from .config import MCP_RUNTIME_PY, SERVERS, STATE
from .events import bus, redact
from .store import CHILD_STRIP, store

REGISTRY = STATE / "systems.json"
NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}")
NAME_RULE = "Use a system name containing letters, digits, underscores or hyphens."
DIRTY = ("The system's folder has changes that aren't saved in git. Commit or put them aside first.")


def valid_name(name: object) -> bool:
    """A system's name is also a folder under SERVERS and an MCP server name: letters, digits, _ and -, nothing else."""
    return isinstance(name, str) and NAME.fullmatch(name) is not None


@dataclass
class System:
    name: str                                   # short id, also the MCP server name (tools: mcp__<name>__<tool>)
    title: str                                  # how Barnaby refers to it ("the shop's back office")
    repo: str                                   # path to the repo Synapse scans
    base_url: str                               # where its HTTP API runs
    start: list[str] = field(default_factory=list)   # command to run it (empty: already running elsewhere)
    env: dict[str, str] = field(default_factory=dict)
    exposed: list[str] = field(default_factory=list)  # endpoint keys exposed as tools ("GET /api/jobs/open")
    denied: list[str] = field(default_factory=list)   # never exposed, whoever asks
    starter: list[str] = field(default_factory=list)  # preferred first exposure (else: read-only endpoints)
    skills: list[dict] = field(default_factory=list)  # composed tools: {server, tool, path, description, name, chain}
    revoked: list[str] = field(default_factory=list)  # keys taken back (Settings): shortcuts using them shut too,
                                                # until the key is given again (toolkit.closed_step)
    builds: list[dict] = field(default_factory=list)  # what Barnaby built and merged, so a Build can be undone after
                                                # a restart: {sha, short, message, endpoint, branch, name}
    pid: int | None = None                      # the process Barnaby started for it, with its start time and command
    pid_started: float | None = None            # line: a pid saved here outlives restarts and reboots, so it only
    pid_cmdline: list[str] = field(default_factory=list)    # counts while all three still match (process())
    currency: str = ""                          # how its money is written, before the amount ("£"); "" if its
                                                # profile names none (amounts then go bare, never a guessed symbol)

    @property
    def repo_path(self) -> Path:
        return Path(self.repo)

    @property
    def server_path(self) -> Path:
        return SERVERS / self.name / "server.py"

    def endpoints(self) -> list[synapse.Endpoint]:
        return synapse.surface(self.repo_path)

    def mcp_config(self) -> dict:
        return {"type": "stdio", "command": str(MCP_RUNTIME_PY), "args": [str(self.server_path)],
                "env": {"ENDPOINT_BASE_URL": self.base_url, **{key: "" for key in CHILD_STRIP}}}

    def skill_configs(self) -> dict[str, dict]:
        """One MCP server per composed skill. Synapse Custom output imports the repo's own modules, so it runs with
        the repo on PYTHONPATH and the system's env (e.g. its database path)."""
        out = {}
        for sk in self.skills:
            out[sk["server"]] = {"type": "stdio", "command": str(MCP_RUNTIME_PY), "args": [sk["path"]],
                                 "env": {**store.child_env(base={"PYTHONPATH": self.repo, **self.env}), **{key: "" for key in CHILD_STRIP}}}
        return out

    def summary(self) -> dict:
        eps = self.endpoints()
        return {"name": self.name, "title": self.title, "repo": self.repo, "base_url": self.base_url,
                "currency": self.currency, "running": self.is_running(), "exposed": self.exposed,
                "denied": self.denied, "skills": [{"chain": [], **k} for k in self.skills],
                "builds": self.builds, "started_by_barnaby": self.process() is not None,
                "endpoints": [e.brief() | {"exposed": e.key in self.exposed, "denied": e.key in self.denied} for e in eps]}

    def is_running(self) -> bool:
        try:
            return httpx.get(self.base_url + "/", timeout=1.0).status_code < 500
        except httpx.HTTPError:
            return False

    def process(self) -> psutil.Process | None:
        """The process Barnaby started for this system, while it is still that one: its pid, start time and command
        line all as recorded when he started it. Anything else (a pid recycled after a restart or a reboot, a record
        from before these were kept) isn't his to stop."""
        if not self.pid or self.pid_started is None or not self.pid_cmdline:
            return None
        try:
            proc = psutil.Process(self.pid)
            if abs(proc.create_time() - self.pid_started) > 1.0 or proc.cmdline() != self.pid_cmdline:
                return None
            return proc
        except (psutil.Error, OSError, ValueError):
            return None


class Registry:
    def __init__(self):
        self.systems: dict[str, System] = {}
        if REGISTRY.exists():
            known = {f.name for f in fields(System)}
            for d in json.loads(REGISTRY.read_text(encoding="utf-8")):
                self.systems[d["name"]] = System(**{k: v for k, v in d.items() if k in known})

    def save(self) -> None:
        STATE.mkdir(parents=True, exist_ok=True)
        REGISTRY.write_text(json.dumps([asdict(s) for s in self.systems.values()], indent=2), encoding="utf-8")

    def get(self, name: str) -> System:
        if name not in self.systems:
            raise KeyError(f"No system called '{name}'. Connected: {', '.join(self.systems) or 'none'}")
        return self.systems[name]

    # ── processes ──
    async def ensure_running(self, s: System, wait: float = 30) -> bool:
        if await asyncio.to_thread(s.is_running):
            return True
        if not s.start:
            return False
        STATE.mkdir(parents=True, exist_ok=True)
        with open(STATE / f"{s.name}.log", "a", encoding="utf-8") as log:      # the child keeps its own handle
            # the system gets the environment without any of Barnaby's keys, plus its own settings
            proc = subprocess.Popen(s.start, cwd=s.repo, env=store.child_env(extra=s.env), stdout=log,
                                    stderr=subprocess.STDOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        s.pid = proc.pid
        try:
            started = psutil.Process(proc.pid)
            s.pid_started, s.pid_cmdline = started.create_time(), started.cmdline()
        except psutil.Error:
            s.pid_started, s.pid_cmdline = None, []
        self.save()
        deadline = time.monotonic() + wait
        while time.monotonic() < deadline:
            await asyncio.sleep(0.25)
            if await asyncio.to_thread(s.is_running):
                bus.emit("system.started", system=s.name, base_url=s.base_url, pid=proc.pid)
                return True
        return False

    def stop(self, s: System) -> bool:
        """Stop the system if Barnaby started it (System.process()); a process that isn't his is left alone. True if
        one was stopped. Blocking (it waits for the process to go): from async code, run it in a thread."""
        proc = s.process()
        if proc is not None:
            try:
                for child in proc.children(recursive=True):
                    with contextlib.suppress(psutil.Error):
                        child.kill()
                proc.kill()
                psutil.wait_procs([proc], timeout=5)
            except psutil.Error:
                pass
        s.pid, s.pid_started, s.pid_cmdline = None, None, []
        self.save()
        return proc is not None

    async def restart(self, s: System) -> bool:
        """Stop and start a system we launched (after Barnaby's code lands). Deterministic on Windows, where
        uvicorn --reload hangs: its reloader stops workers with a console Ctrl-C a windowless process never gets."""
        if not s.start:
            return await asyncio.to_thread(s.is_running)
        await asyncio.to_thread(self.stop, s)
        deadline = time.monotonic() + 10           # wait for the port to free up
        while time.monotonic() < deadline and await asyncio.to_thread(s.is_running):
            await asyncio.sleep(0.25)
        ok = await self.ensure_running(s)
        bus.emit("system.restarted", system=s.name, ok=ok)
        return ok

    # ── connect / expose ──
    async def connect(self, s: System, starter_limit: int = 6) -> dict:
        """Discover every endpoint, then expose a starter set (configured, else the first read-only ones).

        Connecting a system again under the same name and repo keeps what it was given (keys, shortcuts, builds);
        the same name on another repo is refused. A failed first connection leaves nothing behind."""
        if not valid_name(s.name):
            return {"ok": False, "error": NAME_RULE}
        before = self.systems.get(s.name)
        if before and os.path.normcase(os.path.abspath(before.repo)) != os.path.normcase(os.path.abspath(s.repo)):
            return {"ok": False, "error": f"A system called '{s.name}' is already connected, to {before.repo}. "
                                          "Disconnect it first, or pick another name."}
        if before:
            s.exposed, s.skills, s.builds = before.exposed, before.skills, before.builds
            if not s.pid:
                s.pid, s.pid_started, s.pid_cmdline = before.pid, before.pid_started, before.pid_cmdline
        bus.emit("system.connecting", system=s.name, title=s.title, repo=s.repo)
        self.systems[s.name] = s
        if not s.repo_path.is_dir():
            return self._failed(s, before, f"There's no folder at {s.repo}.")
        await self.ensure_running(s)
        # first pass: discover everything (Synapse needs a selection to build, so build the read-only set)
        res = await synapse.build(s.name, s.repo_path, endpoints=None)
        eps = s.endpoints()
        if not res.ok or not eps:
            why = synapse.missing() or ("Synapse found no HTTP endpoints in that repo" if res.ok or eps else
                                        "Synapse couldn't read that repo: " + _last_line(res.output))
            return self._failed(s, before, why, res.output)
        keys = {e.key for e in eps}
        kept = [k for k in s.exposed if k in keys and k not in s.denied]
        starter = kept or [k for k in s.starter if k in keys] or [e.key for e in eps if e.read_only][:starter_limit]
        res = await synapse.build(s.name, s.repo_path, endpoints=starter)
        if not res.ok:
            return self._failed(s, before, "Synapse could not prepare the selected tools: " + _last_line(res.output), res.output)
        s.exposed = starter
        self.save()
        bus.emit("system.connected", system=s.name, title=s.title, discovered=len(eps), exposed=starter,
                 read_only=sum(e.read_only for e in eps), seconds=round(res.seconds, 2))
        return {"ok": res.ok, "discovered": len(eps), "exposed": starter}

    def _failed(self, s: System, before: System | None, why: str, output: str = "") -> dict:
        """A connection that didn't take: put back what was there (nothing, for a first connection)."""
        if before is None:
            if s.pid:
                self.stop(s)
            self.systems.pop(s.name, None)
        else:
            self.systems[s.name] = before
        self.save()
        bus.emit("system.failed", system=s.name, title=s.title, error=why)
        return {"ok": False, "error": why, "output": redact(output)[-800:]}

    async def compose(self, s: System, description: str, name: str = "",
                      chain: list[str] | None = None) -> synapse.CustomResult:
        """Compose a new skill with Synapse Custom mode and register it as an MCP server for this system.
        `name` is what the household calls it ("Hand back a bike in one step"), for its cards; `chain` the system's
        tools it joins, in order (["job_detail", "notify", "update_status"]), for the display."""
        res = await synapse.build_custom(s.name, s.repo_path, description)
        if res.ok:
            s.skills = [k for k in s.skills if k["tool"] != res.tool]
            taken = {k["server"] for k in s.skills}
            n = next(i for i in range(1, len(taken) + 2) if f"{s.name}-k{i}" not in taken)   # never reuse a name
            s.skills.append({"server": f"{s.name}-k{n}", "tool": res.tool, "path": str(res.server),
                             "description": description, "name": name, "chain": list(chain or [])})
            self.save()
        return res

    async def expose(self, s: System, add: list[str], discover: bool = False) -> synapse.BuildResult:
        """Rebuild the system's MCP server with more endpoints (Unlock, and the last step of Build)."""
        wanted = [k for k in dict.fromkeys(s.exposed + add) if k not in s.denied]
        res = await synapse.build(s.name, s.repo_path, endpoints=wanted, discover=discover)
        if res.ok:
            known = {e.key for e in s.endpoints()}
            s.exposed = [k for k in wanted if k in known]
            s.revoked = [k for k in s.revoked if k not in s.exposed]     # given again: its shortcuts open again
            self.save()
        return res

    # -- management (Settings and What he can do): each takes something back, and says so on the bus --
    async def set_exposed(self, s: System, wanted: list[str], discover: bool = False) -> synapse.BuildResult:
        """Rebuild the system's server with exactly `wanted`. None left: the server goes, so no tool remains (an
        empty selection must never become Synapse's --all-endpoints)."""
        wanted = [k for k in dict.fromkeys(wanted) if k not in s.denied]
        if not wanted:
            if discover:
                res = await synapse.build(s.name, s.repo_path, endpoints=None, discover=True)
                if not res.ok:
                    return res
            s.server_path.unlink(missing_ok=True)
            s.exposed = []
            self.save()
            return synapse.BuildResult(True, None, 0.0, len(s.endpoints()), "")
        res = await synapse.build(s.name, s.repo_path, endpoints=wanted, discover=discover)
        if res.ok:
            known = {e.key for e in s.endpoints()}
            s.exposed = [k for k in wanted if k in known]
            self.save()
        return res

    async def revoke(self, s: System, endpoint: str) -> dict:
        """Take a key back: Unlock in reverse. The tier gate checks `exposed` on every call, so it is shut at once."""
        if endpoint not in s.exposed:
            return {"ok": False, "error": f"{endpoint} isn't open in {s.title}."}
        ep = next((e for e in s.endpoints() if e.key == endpoint), None)
        keep = [k for k in s.exposed if k != endpoint]
        s.exposed = keep                                   # shut before the rebuild, so no call slips through
        s.revoked = list(dict.fromkeys([*s.revoked, endpoint]))     # and every shortcut that uses it
        self.save()
        res = await self.set_exposed(s, keep)
        if not res.ok:
            return {"ok": False, "error": "Synapse couldn't rebuild it: " + _last_line(res.output)}
        from .toolkit import plain_action, skill_name
        shut = [skill_name(k) for k in s.skills if ep and ep.tool in (k.get("chain") or [])]
        bus.emit("growth.key.revoked", system=s.name, endpoint=endpoint, tool=ep.tool if ep else "",
                 ability=plain_action(ep.description) if ep else endpoint, seconds=round(res.seconds, 2), via="click",
                 shortcuts=shut)
        return {"ok": True, "exposed": s.exposed, "shortcuts": shut}

    def remove_skill(self, s: System, tool: str) -> dict:
        sk = next((k for k in s.skills if k["tool"] == tool), None)
        if not sk:
            return {"ok": False, "error": f"No shortcut called {tool} in {s.title}."}
        s.skills = [k for k in s.skills if k is not sk]
        self.save()
        path = Path(sk.get("path") or "")
        if path.is_file() and SERVERS.resolve() in path.resolve().parents:     # only Barnaby's own generated file
            path.unlink()
        bus.emit("growth.skill.removed", system=s.name, tool=tool, server=sk["server"], name=sk.get("name", ""),
                 via="click")
        return {"ok": True, "skills": [k["tool"] for k in s.skills]}

    async def disconnect(self, s: System) -> dict:
        """Forget a system: stop it if Barnaby started it, drop its generated servers. Its repo stays untouched."""
        stopped = await asyncio.to_thread(self.stop, s) if s.pid else False
        self.systems.pop(s.name, None)
        self.save()
        gen = SERVERS / s.name
        # only ever a folder directly in SERVERS: never a name that climbs out of it (`..`, a Windows backslash)
        if valid_name(s.name) and gen.resolve().parent == SERVERS.resolve() and gen.is_dir():
            shutil.rmtree(gen, ignore_errors=True)
        bus.emit("system.removed", system=s.name, title=s.title, stopped=stopped, via="click")
        return {"ok": True, "stopped": stopped}

    async def rescan(self, s: System) -> dict:
        """Synapse reads the repo again (after someone changed its code): what it can do, the same keys open."""
        res = await self.set_exposed(s, s.exposed, discover=True)
        if not res.ok:
            return {"ok": False, "error": "Synapse couldn't read it again: " + _last_line(res.output)}
        n = len(s.endpoints())
        bus.emit("system.rescanned", system=s.name, discovered=n, exposed=s.exposed, seconds=round(res.seconds, 2))
        return {"ok": True, "discovered": n, "exposed": s.exposed}

    def record_build(self, s: System, commit: dict, endpoint: str, branch: str = "", name: str = "") -> None:
        """Keep a merged Build on the system, so it can be undone after a restart."""
        s.builds = [b for b in s.builds if b.get("sha") != commit.get("sha")] + [
            {**commit, "endpoint": endpoint, "branch": branch, "name": name}]
        self.save()

    async def undo_build(self, s: System, sha: str) -> dict:
        """Undo a Build: `git revert` of Barnaby's commit on a worktree, the system's own tests there, then a
        fast-forward into the repo (as a Build lands), a restart, `synapse build --discover`, and its key dropped.
        Nothing in the repo changes unless the revert applies cleanly and the checks still pass: "no tests collected"
        counts as passing (the Build may have brought the repo's only tests), and checks that already failed before
        the undo are compared with how they stood, not held against it."""
        from .build import _git, _rm
        repo = s.repo_path
        if not re.fullmatch(r"[0-9a-fA-F]{4,40}", sha or ""):
            return {"ok": False, "error": "That isn't a commit id."}
        full = _git(repo, "rev-parse", "--verify", "-q", f"{sha}^{{commit}}", check=False).strip()
        if not full:
            return {"ok": False, "error": f"No commit {sha} in {s.title}'s repo."}
        b = next((b for b in s.builds if b.get("sha") == full), None)
        author = _git(repo, "log", "-1", "--format=%an", full).strip()
        if not b and author.lower() != "barnaby":
            return {"ok": False, "error": f"{sha[:12]} isn't one of Barnaby's builds; he only undoes his own."}
        if subprocess.run(["git", "merge-base", "--is-ancestor", full, "HEAD"], cwd=repo,
                          capture_output=True, env=store.child_env()).returncode != 0:
            return {"ok": False, "error": f"{sha[:12]} isn't in {s.title}'s current code."}
        if _git(repo, "log", "--format=%H", f"--grep=This reverts commit {full}", "HEAD", check=False).strip():
            return {"ok": False, "error": "That build has already been undone."}
        if _dirty(repo):
            return {"ok": False, "error": DIRTY}
        message = _git(repo, "log", "-1", "--format=%s", full).strip()
        endpoint = (b or {}).get("endpoint") or _endpoint_of(message)
        stamp = time.strftime("%H%M%S")
        branch, wt = f"barnaby/undo-{full[:7]}-{stamp}", repo.parent / f"worktree-undo-{full[:7]}-{stamp}"
        parents = _git(repo, "rev-list", "--parents", "-n", "1", full).split()
        try:
            _git(repo, "worktree", "add", "-q", "-b", branch, str(wt))
            revert = ["revert", "--no-edit"] + (["-m", "1"] if len(parents) > 2 else []) + [full]
            r = subprocess.run(["git", "-c", "user.name=Barnaby", "-c", "user.email=barnaby@localhost", *revert],
                               cwd=wt, capture_output=True, text=True, env=store.child_env())
            if r.returncode != 0:
                return {"ok": False, "error": "It can't be undone cleanly: later changes touch the same lines. "
                                              + _last_line(r.stderr or r.stdout)}
            tests = await _undo_checks(wt, branch)
            if not tests["passed"] and not tests.get("no_worse"):
                return {"ok": False, "error": f"Undoing it would fail the system's own checks ({tests['result']}); "
                                              "nothing was changed.", "tests": tests}
            if _dirty(repo):                       # changed while the checks ran
                return {"ok": False, "error": DIRTY}
            try:
                _git(repo, "merge", "--ff-only", "-q", branch)
            except RuntimeError as e:
                return {"ok": False, "error": "It couldn't be put into the system's folder, so nothing was changed: "
                                              + _last_line(str(e))}
            revert_sha = _git(repo, "rev-parse", "HEAD").strip()
            rc = {"sha": revert_sha, "short": revert_sha[:7],
                  "message": _git(repo, "log", "-1", "--format=%s", revert_sha).strip()}
        except RuntimeError as e:                  # git itself failed (a worktree it couldn't make, say)
            return {"ok": False, "error": "Git couldn't prepare the undo, so nothing was changed: " + _last_line(str(e))}
        finally:
            _git(repo, "worktree", "remove", "--force", str(wt), check=False)
            if wt.exists():
                _rm(wt)
            _git(repo, "branch", "-D", branch, check=False)
        # the revert has landed: from here the undo is done, whatever else goes wrong, and the record says so
        warnings = []
        try:
            await self.restart(s)
        except Exception as e:  # noqa: BLE001 - reported, not raised: the code change already happened
            warnings.append(f"the system didn't restart ({type(e).__name__}); start it again to load the change")
        try:
            res = await self.set_exposed(s, [k for k in s.exposed if k != endpoint], discover=True)
            rediscovered, why = res.ok, "" if res.ok else _last_line(getattr(res, "output", ""))
        except Exception as e:  # noqa: BLE001
            rediscovered, why = False, f"{type(e).__name__}: {e}"
        if not rediscovered:
            warnings.append("Synapse couldn't read the system again" + (f" ({why})" if why else "")
                            + "; rescan it in Settings")
        s.exposed = [k for k in s.exposed if k != endpoint]     # its key goes even if the rescan didn't happen
        s.builds = [x for x in s.builds if x.get("sha") != full]
        self.save()
        out = {"sha": full, "short": full[:7], "message": message, "revert": rc,
               "endpoints": [endpoint] if endpoint else [], "tests": tests}
        if warnings:
            out["warning"] = "It's undone, but " + "; and ".join(warnings) + "."
        bus.emit("growth.build.undone", system=s.name, **out, ok=True, via="click")
        return {"ok": True, **out}


def _dirty(repo: Path) -> bool:
    """Tracked changes in the live repo that git hasn't saved (a merge into it would fail on, or lose, them)."""
    from .build import _git
    return bool(_git(repo, "status", "--porcelain", "--untracked-files=no", check=False).strip())


def _checks_pass(code: int) -> bool:
    return code in (0, 5)                          # 5: pytest collected no tests (none left once a Build's go)


async def _undo_checks(wt: Path, branch: str) -> dict:
    """The system's own checks on the reverted worktree: {passed, result}. If they fail, they're run on the code as
    it stands before the undo too: if they failed there already and every check failing after the undo was failing
    before it, the undo adds no failures and may go ahead ({no_worse: True, before})."""
    from .build import _git, _pytest_report
    code, result, failing = await asyncio.to_thread(_pytest_report, wt)
    tests = {"passed": _checks_pass(code), "result": result}
    if tests["passed"]:
        return tests
    _git(wt, "checkout", "-q", "--detach", "HEAD~1")
    try:
        base_code, before, failing_before = await asyncio.to_thread(_pytest_report, wt)
    finally:
        _git(wt, "checkout", "-q", branch)
    tests["before"] = before
    if not _checks_pass(base_code) and failing and failing <= failing_before:
        tests["no_worse"] = True
    return tests


def _last_line(text: str) -> str:
    lines = [ln.strip() for ln in (text or "").strip().splitlines() if ln.strip()]
    return redact(lines[-1])[:300] if lines else ""


def _endpoint_of(message: str) -> str:
    """The endpoint a Build added, from its commit subject: "Add GET /api/x/{d} (written by Barnaby, approved)"."""
    m = re.match(r"Add (GET|POST|PUT|PATCH|DELETE) (\S+)", message or "")
    return f"{m.group(1)} {m.group(2)}" if m else ""


registry = Registry()
