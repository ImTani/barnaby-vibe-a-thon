"""Synapse driver: discover a repo's endpoints, expose a chosen set as an MCP server, rebuild after changes.

Barnaby never edits Synapse's job; he wraps it:
- runs the pinned local CLI (node_modules) non-interactively, with its home redirected into the repo
  (Synapse 0.1.9 otherwise writes ~/.synapse even with telemetry off);
- composes (Custom mode) on Barnaby's own model provider through --local by default (compose_route());
- reads .synapse/surface_cache.json, Synapse's list of every endpoint it discovered (Barnaby's map);
- moves the generated server out of the target repo into .demo/barnaby/servers/<system>/server.py so the
  repo stays clean (and the Build tier's diffs never include generated files);
- applies a small, disclosed fix-up pass (fixup()) for known 0.1.9 issues.
"""
from __future__ import annotations

import asyncio
import json
import re
import shutil
import time
from dataclasses import dataclass, field
from pathlib import Path

from . import brain
from .config import ROOT, SERVERS, SYNAPSE_HOME, SYNAPSE_JS, settings
from .events import bus, redact
from .store import PROVIDERS, store

ANSI = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")


@dataclass
class Endpoint:
    method: str
    path: str
    tool: str                       # Synapse's suggested tool name (the handler name)
    description: str
    payload: dict | None
    file: str
    line: int
    path_params: list[str] = field(default_factory=list)

    @property
    def key(self) -> str:
        return f"{self.method} {self.path}"

    @property
    def read_only(self) -> bool:
        return self.method == "GET"

    def brief(self) -> dict:
        return {"key": self.key, "tool": self.tool, "method": self.method, "path": self.path,
                "description": self.description, "read_only": self.read_only,
                "params": self.path_params + list((self.payload or {}).keys())}


@dataclass
class BuildResult:
    ok: bool
    server: Path | None
    seconds: float
    endpoints: int
    output: str


def _env(route: ComposeRoute | None = None) -> dict[str, str]:
    """Synapse's environment: its home redirected into the repo, telemetry off, and of Barnaby's keys only the one
    this run needs: the Synapse key (Auto, hosted Compose), or the model provider's key (Compose on the provider)."""
    SYNAPSE_HOME.mkdir(parents=True, exist_ok=True)
    if route is not None and route.via == "provider":
        env = {k: v for k, v in store.child_env().items() if k not in _LLM_ENV}   # no key, no inherited model choice
        env.update(route.llm_env())
    else:
        env = store.child_env(keys=("SYNAPSE_API_KEY",))     # of Barnaby's keys, Synapse only ever gets its own
        # plain local Auto calls no model, but 0.1.9 still checks for a provider key; Ollama needs none
        env["SYNAPSE_LLM_PROVIDER"] = env.get("SYNAPSE_LLM_PROVIDER") or "ollama"
    env.update({
        "USERPROFILE": str(SYNAPSE_HOME), "HOME": str(SYNAPSE_HOME),
        "SYNAPSE_TELEMETRY": "0",
        "NO_COLOR": "1", "FORCE_COLOR": "0",
    })
    return env


CLI = SYNAPSE_JS / "dist" / "index.js"


def missing() -> str:
    """Why the Synapse CLI can't run, in a sentence with its fix; "" when it can."""
    if not shutil.which("node"):
        return ("Node.js isn't installed (no `node` on PATH): install Node 24 LTS or later (Node 26 LTS is "
                "recommended), then run `npm ci`.")
    if not CLI.exists():
        return "The Synapse CLI isn't installed: run `npm ci` in the repo root."
    return ""


async def _run(args: list[str], cwd: Path, timeout: float = 300,
               env: dict[str, str] | None = None) -> tuple[int, str]:
    why = missing()
    if why:
        return 127, why
    if not Path(cwd).is_dir():
        return 2, f"No folder at {cwd}."
    try:
        proc = await asyncio.create_subprocess_exec(
            "node", str(CLI), *args, cwd=str(cwd), env=_env() if env is None else env,
            stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
        )
    except OSError as e:
        return 127, f"Synapse couldn't start: {e}"
    try:
        out, _ = await asyncio.wait_for(proc.communicate(), timeout)
    except TimeoutError:
        proc.kill()
        return 124, "synapse timed out"
    return proc.returncode or 0, ANSI.sub("", out.decode("utf-8", "replace"))


def surface(repo: Path) -> list[Endpoint]:
    """Every endpoint Synapse discovered in the repo (from its surface cache), in file order."""
    cache = repo / ".synapse" / "surface_cache.json"
    if not cache.exists():
        return []
    data = json.loads(cache.read_text(encoding="utf-8"))
    eps: list[Endpoint] = []
    for fname, entry in sorted(data.get("files", {}).items()):
        for e in entry.get("endpoints", []):
            eps.append(Endpoint(
                method=e["method"].upper(), path=e["path"], tool=e.get("suggested_tool_name") or e["handler_qualname"],
                description=(e.get("description") or "").strip(), payload=e.get("payload_example"),
                file=e.get("file_path", fname), line=e.get("start_line", 0),
                path_params=re.findall(r"\{(\w+)\}", e["path"]),
            ))
    return eps


async def build(system: str, repo: Path, endpoints: list[str] | None = None, discover: bool = False) -> BuildResult:
    """Run `synapse build --auto --local` for the given endpoint keys ("GET /api/x"), or all if None.

    Returns the path of the (fixed-up) server under .demo/barnaby/servers/<system>/server.py.
    """
    t0 = time.perf_counter()
    for stale in repo.glob("synapse_auto_server*.py"):          # 0.1.9 writes _2, _3... if the file exists
        stale.unlink()
    had_env_example = (repo / ".env.example").exists()
    args = ["build", "--auto", "--local"]
    args += ["--endpoints", ",".join(endpoints)] if endpoints else ["--all-endpoints"]
    if discover:
        args.append("--discover")
    bus.emit("synapse.run", system=system, args=args)
    code, out = await _run(args, repo)
    generated = repo / "synapse_auto_server.py"
    if not had_env_example and (repo / ".env.example").exists():
        (repo / ".env.example").unlink()                        # Synapse drops one; keep Theo's repo clean
    m = re.search(r"Extracted (\d+) endpoint", out)
    n = int(m.group(1)) if m else len(surface(repo))
    if code != 0 or not generated.exists():
        bus.emit("synapse.failed", system=system, code=code, output=out[-1500:])
        return BuildResult(False, None, time.perf_counter() - t0, n, out)
    dest_dir = SERVERS / system
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / "server.py"
    src = generated.read_text(encoding="utf-8")
    shutil.move(str(generated), dest_dir / "server.synapse.py")  # keep Synapse's original output for disclosure
    dest.write_text(fixup(src, surface(repo)), encoding="utf-8")
    secs = time.perf_counter() - t0
    bus.emit("synapse.built", system=system, seconds=round(secs, 2), exposed=len(endpoints or []) or n, discovered=n)
    return BuildResult(True, dest, secs, n, out)


# ── Compose: Synapse Custom mode, on Barnaby's own model provider (--local) or on Synapse's hosted service ──
#
# Synapse 0.1.9's hosted Compose runs on claude-sonnet-4-5-20250929, which the API retired on 30 Nov 2026, so it
# fails for everyone (LLM_UNAVAILABLE, a 404). Its --local Custom mode composes on a provider you choose instead, read
# from SYNAPSE_LLM_PROVIDER / _MODEL / _BASE_URL and that provider's key variable; it needs no `synapse init` and no
# Synapse key. Compose runs there by default (BARNABY_COMPOSE_VIA=provider), on the brain's provider and model.

COMPOSE_VIA = ("provider", "hosted")
# Barnaby's brain providers as Synapse names them, and the variable Synapse reads each one's key from. Gemini has no
# provider of its own in Synapse: it goes through "custom" (any OpenAI-compatible endpoint) at Google's
# OpenAI-compatible address (ai.google.dev/gemini-api/docs/openai), its key in SYNAPSE_LLM_API_KEY.
SYNAPSE_PROVIDER = {"openrouter": "openrouter", "anthropic": "anthropic", "openai": "openai", "groq": "groq",
                    "ollama": "ollama", "google": "custom"}
SYNAPSE_KEY_ENV = {"openrouter": "OPENROUTER_API_KEY", "anthropic": "ANTHROPIC_API_KEY", "openai": "OPENAI_API_KEY",
                   "groq": "GROQ_API_KEY", "google": "SYNAPSE_LLM_API_KEY"}
GEMINI_OPENAI_URL = "https://generativelanguage.googleapis.com/v1beta/openai"
# Synapse reads these over its own config: a run on the provider route sets them, and never inherits them
_LLM_ENV = ("SYNAPSE_LLM_PROVIDER", "SYNAPSE_LLM_MODEL", "SYNAPSE_LLM_BASE_URL", "SYNAPSE_LLM_REGION",
            "SYNAPSE_LLM_PROJECT")
HOSTED_DOWN = ("Synapse's hosted Compose is failing upstream: its service still runs on a Claude model that was "
               "retired on 30 November 2026.")
HOSTED_SWITCH = "Choose “Barnaby's model provider” under Compose in Settings (Synapse); it needs no Synapse key."


@dataclass
class ComposeRoute:
    """How Compose would run right now, and whether it can. Holds key names, never key values."""
    via: str                        # "provider" (Synapse --local on Barnaby's provider) | "hosted" (Synapse's service)
    ready: bool
    detail: str                     # for Settings and the doctor
    said: str = ""                  # why not, as a clause in the household's words ("" when ready)
    fix: str = ""
    check: str = "compose"          # the Settings section that fixes it ("brain" when it's the brain's own key)
    provider: str = ""              # Barnaby's provider id, on the provider route
    model: str = ""
    base_url: str = ""
    key_name: str = ""              # the Barnaby key it uses ("" for Ollama)
    fallback: bool = False          # hosted because there was no model provider key to compose with

    @property
    def state(self) -> str:
        return "ok" if self.ready and self.via == "provider" else "warn"   # optional either way; hosted is down

    @property
    def args(self) -> list[str]:
        return ["build", "--custom", "--local"] if self.via == "provider" else ["build", "--custom"]

    def llm_env(self) -> dict[str, str]:
        """The provider route's Synapse variables, the provider's key among them (read now, from the store)."""
        env = {"SYNAPSE_LLM_PROVIDER": SYNAPSE_PROVIDER[self.provider], "SYNAPSE_LLM_MODEL": self.model}
        if self.base_url:
            env["SYNAPSE_LLM_BASE_URL"] = self.base_url
        key = store.secret(self.key_name) if self.key_name else ""
        if key:
            env[SYNAPSE_KEY_ENV[self.provider]] = key
        return env


def has_key() -> bool:
    return bool(store.secret("SYNAPSE_API_KEY"))


def _synapse_base(pid: str, brain_base: str) -> str:
    """The brain's base URL as Synapse wants it (an OpenAI-style root that /chat/completions is added to), "" for
    Synapse's own default. Gemini always goes to Google's OpenAI-compatible address (the brain's is Gemini's own API);
    Groq's SDK root gets the /openai/v1 its SDK adds; Ollama is where the brain finds it."""
    brain_base = (brain_base or "").strip().rstrip("/")
    if pid == "google":
        return GEMINI_OPENAI_URL
    if pid == "groq" and brain_base and not brain_base.endswith("/openai/v1"):
        return brain_base + "/openai/v1"
    if pid == "ollama":
        return brain_base or PROVIDERS["ollama"]["default_base_url"]
    return brain_base


def _hosted(why_not_provider: str = "") -> ComposeRoute:
    """The hosted route: chosen in Settings, or the fallback (`why_not_provider` says why) when there's no model
    provider key to compose with but there is a Synapse key."""
    if not has_key():
        return ComposeRoute("hosted", False, "Compose is set to Synapse's hosted service, and there's no Synapse key "
                            f"(SYNAPSE_API_KEY). {HOSTED_DOWN}", said="the joining service needs its Synapse key, "
                            "which isn't set", fix="Choose Barnaby's model provider under Compose, or add a Synapse "
                            "key, in Settings (Synapse).")
    how = f"there's no model provider key to compose with ({why_not_provider}), so " if why_not_provider else ""
    return ComposeRoute("hosted", True, f"Synapse's hosted service: {how}it uses the Synapse key. {HOSTED_DOWN}",
                        fix="Add a model provider key in Settings (Brain) to compose without Synapse's service."
                        if why_not_provider else HOSTED_SWITCH, fallback=bool(why_not_provider))


def compose_route() -> ComposeRoute:
    """Compose's route and readiness, from Settings: BARNABY_COMPOSE_VIA (provider, the default, or hosted), the
    brain's provider, model and base URL, BARNABY_COMPOSE_MODEL (empty: the brain's model) and which keys are saved.
    Runs nothing; on Ollama it asks Ollama whether it is running and has the model (brain.ollama_trouble(): cached,
    but it may wait a second or two, so call it from a thread). In Claude Code mode the brain has no provider key of
    its own, so Compose takes the Brain section's provider if its key is saved, else any provider with a saved key (at
    its default model); with none, the hosted route if there's a Synapse key."""
    why = missing()
    via = store.get("BARNABY_COMPOSE_VIA").strip().lower()
    via = via if via in COMPOSE_VIA else "provider"
    if why:
        return ComposeRoute(via, False, why, said="the Synapse command line isn't installed on this computer",
                            fix="npm ci")
    if via == "hosted":
        return _hosted()
    pid, model, base = settings.provider, settings.provider_model, settings.provider_base_url
    claude_code = settings.worker_backend == "claude-code"

    def keyed(p: str) -> bool:
        meta = PROVIDERS.get(p)
        return bool(meta) and p in SYNAPSE_PROVIDER and (not meta["key_name"] or bool(store.secret(meta["key_name"])))

    if not keyed(pid) and claude_code:
        alt = next((p for p, m in PROVIDERS.items() if m["key_name"] and keyed(p)), None)
        if alt:
            pid, model, base = alt, PROVIDERS[alt]["default_model"], ""
    if not keyed(pid):
        meta = PROVIDERS.get(pid)
        if not meta or pid not in SYNAPSE_PROVIDER:
            why_not = f"Synapse can't compose on the provider '{pid}'"
        elif claude_code:
            why_not = "no model provider key is saved, and the Claude Code login can't compose"
        else:
            why_not = f"there's no {meta['label']} key yet ({meta['key_name']})"
        if has_key():
            return _hosted(why_not)
        if meta and pid in SYNAPSE_PROVIDER and not claude_code:     # the brain's own key: Brain fixes both
            return ComposeRoute("provider", False, f"Compose runs on Barnaby's model provider, and {why_not}.",
                                said=f"there's no {meta['label']} key yet", check="brain",
                                fix=f"Paste your {meta['label']} key in Settings (Brain).")
        return ComposeRoute("provider", False, f"Compose runs on a model provider, and {why_not}.",
                            said="there's no model provider key for the joining to use yet",
                            fix="Add a model provider key in Settings (Brain), or a Synapse key in Settings (Synapse).")
    meta = PROVIDERS[pid]
    own = store.get("BARNABY_COMPOSE_MODEL").strip()
    model = own or model or meta["default_model"]
    base = _synapse_base(pid, base)
    if pid == "ollama":             # no key to check: whether Ollama answers, and has the model, is what decides
        trouble = brain.ollama_trouble(model, base, choose_in="Synapse" if own else "Brain")
        if trouble:                 # Compose's own model is chosen in Synapse; the address, and the brain's model, in Brain
            return ComposeRoute("provider", False, f"Compose runs on Barnaby's model provider. {trouble['detail']}",
                                said=trouble["said"], fix=trouble["fix"],
                                check="compose" if own and trouble["state"] == "missing" else "brain",
                                provider=pid, model=model, base_url=base)
    where = f" at {base}" if base and (pid != "ollama" or settings.provider_base_url) else ""
    borrowed = "" if not claude_code else (
        " (the Claude Code login can't compose, so Compose uses this provider's saved key)" if meta["key_name"]
        else " (the Claude Code login can't compose, so Compose uses this provider)")
    return ComposeRoute("provider", True, f"{meta['label']}, {model}{where}, through Synapse's local Custom mode; no "
                        f"Synapse key needed{borrowed}.", provider=pid, model=model, base_url=base,
                        key_name=meta["key_name"] or "")


def _flat(out: str) -> str:
    """Synapse's boxed output as one line: box edges and wrapping gone."""
    return re.sub(r"\s+", " ", re.sub(r"[│╭╮╰╯─✗✖✓]", " ", out or "")).strip()


async def check_route(route: ComposeRoute) -> tuple[bool, str]:
    """Synapse's own reading of the provider route, with nothing composed and no model called: `synapse model`, run
    with the route's environment, says which provider, model and key a local build would use, or what's missing.
    Only its verdict comes back (it prints the key's first characters, which stay here)."""
    code, out = await _run(["model"], SYNAPSE_HOME, timeout=30, env=_env(route))
    flat = _flat(out)
    if code == 0 and re.search(r"\bReady\b", flat) and route.model in flat:
        return True, f"Synapse would compose on {route.detail}"
    m = re.search(r"not ready (.+?) Change provider", flat)
    return False, f"Synapse can't compose on it: {m.group(1).strip() if m else 'it did not say it was ready'}."


def failure_reason(code: int, out: str, route: ComposeRoute) -> tuple[str, bool]:
    """Why a Compose run failed, in plain words, and whether Settings can fix it (a setup cause: the display offers
    Open Settings). Recognises the hosted service's retired model (LLM_UNAVAILABLE, a 404 "retired on 2026-11-30"),
    and on the provider route the provider's own answer (a key turned away, an unknown model, no credit...)."""
    flat = _flat(out)
    if route.via == "hosted":
        if re.search(r"LLM_UNAVAILABLE|retired|claude-sonnet-4-5-20250929", flat, re.I):
            return f"{HOSTED_DOWN} {HOSTED_SWITCH}", True
        if re.search(r"AUTH_INVALID|invalid or expired", flat, re.I):
            return "Synapse turned the Synapse key away. Check it in Settings (Synapse).", True
        if re.search(r"QUOTA_EXCEEDED|Quota Exceeded", flat):
            return "The Synapse account is over its free quota.", False
        if "synapse init failed" in flat:
            return "Synapse couldn't set this system up for its hosted service (`synapse init` failed).", False
    else:
        label = PROVIDERS.get(route.provider, {}).get("label", route.provider)
        m = re.search(r"\bnot ready (.+?) Inspect or change it", flat)      # Synapse's own check of the provider
        if m:
            return f"Synapse couldn't use {label}: {m.group(1).strip()}", True
        m = re.search(r"local-backend error: (.+?)(?: \[[A-Z_]+\]|$)", flat)
        said = m.group(1) if m else ""      # "OpenRouter 404: ...", "Anthropic: 401 {...}", "...: could not reach ..."
        if re.search(r"could not reach|ECONNREFUSED|fetch failed|ENOTFOUND", said, re.I):
            return f"Synapse couldn't reach {label}{' at ' + route.base_url if route.base_url else ''}.", True
        status = re.match(r"[^:]{0,40}?:? ?\b([45]\d\d)\b", said)       # the status follows the provider's name
        http = status.group(1) if status else ""
        if http in ("401", "403"):
            return f"{label} turned the key away. Check it in Settings (Brain).", True
        if http == "402":
            return f"{label} says the account is out of credit.", True
        if http == "404":
            return (f"{label} doesn't offer the model {route.model} (it may have been retired). Choose another model "
                    "for Compose in Settings (Synapse)."), True
        if http == "429":
            from .ratelimit import says_daily
            if says_daily(flat):
                return f"{label}'s allowance for today is used up.", False
            return f"{label} is limiting requests just now. Try again in a minute.", False
        if http.startswith("5"):
            return f"{label} had a problem on its side ({http}). Try again shortly.", False
        if re.search(r"emit_tool_plan|LLM_OUTPUT_INVALID", flat):
            return (f"The model {route.model} couldn't give Synapse the plan in the shape it needs; a stronger model "
                    "usually can (Settings, Synapse)."), True
        if said:
            return f"Synapse couldn't compose it: {said[:240]}", False
    if code == 124:
        return "Synapse took too long to compose it.", False
    m = re.search(r"(?:Failed|Error|Not Initialized|Missing API Key) (.+?)(?: \[[A-Z_]+\]| Session:|$)", flat)
    what = (m.group(1) if m else flat[-200:] or f"it stopped (exit {code})").strip()
    return f"Synapse couldn't compose it: {what[:240]}", False


@dataclass
class CustomResult:
    ok: bool
    tool: str | None
    server: Path | None
    seconds: float
    output: str
    reason: str = ""                # why it failed, in plain words


async def ensure_init(repo: Path) -> bool:
    """Hosted builds need `synapse init` once per repo (it writes .synapse/config.json; the key stays in the env).
    The provider route (--local) needs no init."""
    cfg = repo / ".synapse" / "config.json"
    try:
        if cfg.exists() and json.loads(cfg.read_text(encoding="utf-8")).get("initialized"):
            return True
    except ValueError:
        pass
    code, out = await _run(["init"], repo, timeout=90)
    return code == 0


async def build_custom(system: str, repo: Path, query: str, route: ComposeRoute | None = None) -> CustomResult:
    """Compose internal functions into ONE tool with `synapse build --custom [--local] -q "<query>"`, on the route
    compose_route() picks: Barnaby's model provider (--local, the default) or Synapse's hosted service.

    Synapse writes <tool>_server.py into the repo root; we move it to .demo/barnaby/servers/<system>/skills/ so the
    repo stays clean and later Custom builds don't scan earlier outputs (a known 0.1.9 issue).
    """
    t0 = time.perf_counter()
    route = route or await asyncio.to_thread(compose_route)     # on Ollama it asks Ollama, for up to a second or two
    if not route.ready:
        return CustomResult(False, None, None, 0, route.detail, reason=route.detail)
    if route.via == "hosted" and not await ensure_init(repo):
        out = "synapse init failed"
        return CustomResult(False, None, None, time.perf_counter() - t0, out, reason=failure_reason(1, out, route)[0])
    before = {p.name for p in repo.glob("*_server.py")}
    had_env_example = (repo / ".env.example").exists()
    args = [*route.args, "-q", query]
    bus.emit("synapse.run", system=system, args=args)
    code, out = await _run(args, repo, timeout=600 if route.via == "provider" else 420, env=_env(route))
    out = redact(out)               # before any of it is cut short (a provider's error may quote the key)
    if code != 0 and route.via == "provider":
        from .ratelimit import compose_wait, waiting
        wait = compose_wait(out)    # a per-minute limit at the provider: wait as asked, then compose once more
        if wait is not None:
            who = PROVIDERS.get(route.provider, {}).get("label", route.provider)
            bus.emit("brain.waiting", **waiting(who, route.provider, None, wait, why="limit"))
            await asyncio.sleep(wait)
            bus.emit("brain.waited", provider=route.provider, who=who, seconds=round(wait, 1))
            code, out = await _run(args, repo, timeout=600, env=_env(route))
            out = redact(out)
    if not had_env_example and (repo / ".env.example").exists():
        (repo / ".env.example").unlink()
    m = re.search(r"Tool\s+(\w+)", out)
    o = re.search(r"Output\s+(\S+_server\.py)", out)
    created = [p for p in repo.glob("*_server.py") if p.name not in before]
    src = (repo / o.group(1)) if o and (repo / o.group(1)).exists() else (created[0] if created else None)
    if code != 0 or not src:
        reason, setup = failure_reason(code, out, route)
        bus.emit("synapse.failed", system=system, code=code, output=out[-1500:], reason=reason,
                 **({"kind": "setup", "check": "compose"} if setup else {}))
        return CustomResult(False, None, None, time.perf_counter() - t0, out, reason=reason)
    dest_dir = SERVERS / system / "skills"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / src.name
    shutil.move(str(src), dest)
    tool = m.group(1) if m else src.stem.removesuffix("_server")
    secs = time.perf_counter() - t0
    bus.emit("synapse.composed", system=system, tool=tool, seconds=round(secs, 1))
    return CustomResult(True, tool, dest, secs, out)


# ── fix-up pass (disclosed in the README): known Synapse 0.1.9 output issues ──

_ERR_RETURN = (
    "    if resp.status_code >= 400:\n"
    "        try:\n"
    "            return {\"ok\": False, \"status_code\": resp.status_code, \"error\": resp.json()}\n"
    "        except ValueError:\n"
    "            return {\"ok\": False, \"status_code\": resp.status_code, \"error\": resp.text[:2000]}\n"
)


def _py_type(example) -> str | None:
    if isinstance(example, bool):
        return "bool"
    if isinstance(example, (int, float)):
        return "float"
    if isinstance(example, str):
        return "str"
    return None


def fixup(source: str, endpoints: list[Endpoint]) -> str:
    """1) error bodies reach the agent instead of a bare 'raise_for_status' exception;
    2) parameters get types and required-ness back (0.1.9 emits every one as `Any = None`):
       path params -> required str; body fields with a typed example -> required; null examples stay optional;
    3) the base URL defaults to the system's configured URL if the env var is missing (set by Barnaby anyway).
    """
    source = source.replace("    resp.raise_for_status()\n", _ERR_RETURN)
    by_tool = {e.tool: e for e in endpoints}

    def retype(m: re.Match) -> str:
        name, params = m.group(1), m.group(2)
        ep = by_tool.get(name)
        if not ep or not params.strip():
            return m.group(0)
        required, optional = [], []
        for p in [p.strip() for p in params.split(",") if p.strip()]:
            pname = p.split(":")[0].strip()
            if pname in ep.path_params:
                required.append(f"{pname}: str | int")     # agents pass ids as numbers; pydantic won't coerce int->str
                continue
            t = _py_type((ep.payload or {}).get(pname))
            if t:
                required.append(f"{pname}: {t}")
            else:
                optional.append(f"{pname}: Any = None")
        return f"def {name}({', '.join(required + optional)}) -> dict:"

    source = re.sub(r"def (\w+)\(([^)]*)\) -> dict:", retype, source)
    return "# Fixed up by Barnaby (see barnaby/synapse.py: fixup). Synapse's original output: server.synapse.py\n" + source
