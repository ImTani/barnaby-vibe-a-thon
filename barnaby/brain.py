"""The brain: which model thinks, whether it can, and what to tell the household when it can't.

- build_model(): the provider brain as a Pydantic AI model, its key and base URL passed explicitly (keys never go
  into os.environ).
- claude_code(): the Claude Code CLI the Agent SDK runs (its bundled one, else `claude` on PATH), its version and
  whether it is signed in, found without spending a token (`claude auth status`, then the credentials file).
- brain_state(): can the chosen brain run right now? The doctor's brain check, Settings' `ready`, and the plain
  words a failed turn says instead of a bare apology (setup_problem()).
- ollama(), ollama_trouble(): for Ollama, which needs no key, whether it answers and has the model pulled (one short,
  cached GET of its /api/tags); brain_state() and Compose's route (synapse.compose_route()) both ask.
"""
from __future__ import annotations

import importlib.util
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import httpx

from .config import settings
from .store import PROVIDERS, store


class SetupError(RuntimeError):
    """Something in Barnaby's setup stops the work; `said` is how Barnaby puts it, `check` the doctor check to open."""

    def __init__(self, check: str, said: str, detail: str = ""):
        super().__init__(detail or said)
        self.check, self.said = check, said


# ── providers ──
def installed(pid: str) -> bool:
    pkg = PROVIDERS.get(pid, {}).get("package")
    if not pkg:
        return True
    try:
        return importlib.util.find_spec(pkg) is not None
    except (ImportError, ValueError):
        return False


def install_fix(pid: str) -> str:
    return "uv sync   (pyproject.toml lists the provider packages: pydantic-ai-slim[anthropic,openai,google,groq,mcp])"


def label(pid: str) -> str:
    return PROVIDERS.get(pid, {}).get("label", pid)


def build_model(provider: str | None = None, model: str | None = None, base_url: str | None = None,
                api_key: str | None = None):
    """The provider brain as a Pydantic AI Model. Raises SetupError when it can't be built. An Agent on it runs with
    ratelimit.patience(), which waits out a per-minute limit (a 429) or an overloaded provider (503, 529)."""
    provider = provider or settings.provider
    model = settings.provider_model if model is None else model
    base_url = settings.provider_base_url if base_url is None else base_url
    meta = PROVIDERS.get(provider, {})
    key_name = meta.get("key_name")
    api_key = (store.secret(key_name) if key_name else "") if api_key is None else api_key
    if not model:
        raise SetupError("brain", "no model is chosen yet. Open Settings to pick one.", "no model chosen")
    if meta and not installed(provider):
        raise SetupError("brain", f"the {label(provider)} package isn't installed on this computer. Settings shows "
                         "how to add it.", f"{meta['package']} not installed")
    if key_name and not api_key:
        raise SetupError("brain", f"there's no {label(provider)} key yet. Open Settings to add one.",
                         f"{key_name} not set")
    from pydantic_ai.models import infer_model
    from pydantic_ai.providers import infer_provider_class

    def factory(name: str):
        kw: dict[str, Any] = {}
        if api_key:
            kw["api_key"] = api_key
        url = base_url or (meta.get("default_base_url") if provider == "ollama" else "")
        if url:
            kw["base_url"] = url
        return infer_provider_class(name)(**kw)

    kind = provider
    if provider == "openai" and base_url and base_url.rstrip("/") != meta["default_base_url"].rstrip("/"):
        kind = "openai-chat"        # an OpenAI-compatible server: chat completions (most have no Responses API)
    try:
        return infer_model(f"{kind}:{model}", provider_factory=factory)
    except ImportError as e:
        raise SetupError("brain", f"the {label(provider)} package isn't installed on this computer. Settings shows "
                         "how to add it.", str(e)) from e


# ── Claude Code ──
_cache: dict[str, tuple[float, Any]] = {}


def _cached(key: str, ttl: float, fn):
    hit = _cache.get(key)
    if hit and time.monotonic() - hit[0] < ttl:
        return hit[1]
    value = fn()
    _cache[key] = (time.monotonic(), value)
    return value


def forget() -> None:
    """Drop cached probes (after a Settings change, or a test)."""
    _cache.clear()


def _bundled_cli() -> tuple[Path | None, str]:
    try:
        import claude_agent_sdk
        from claude_agent_sdk._cli_version import __cli_version__
    except ImportError:
        return None, ""
    exe = Path(claude_agent_sdk.__file__).parent / "_bundled" / ("claude.exe" if sys.platform == "win32" else "claude")
    return (exe if exe.exists() else None), __cli_version__


def _run(cmd: list[str], timeout: float = 15, env: dict | None = None) -> tuple[int, str]:
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, env=store.child_env() if env is None else env,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        return r.returncode, (r.stdout or "") + (r.stderr or "")
    except (OSError, subprocess.SubprocessError) as e:
        return 127, str(e)


def _credentials_file() -> Path:
    base = os.environ.get("CLAUDE_CONFIG_DIR") or str(Path.home() / ".claude")
    return Path(base) / ".credentials.json"


def _probe_claude() -> dict:
    exe, version = _bundled_cli()
    bundled = exe is not None
    if not exe:
        found = shutil.which("claude")
        exe = Path(found) if found else None
        if exe:
            code, out = _run([str(exe), "--version"], 10)
            version = out.strip().split()[0] if code == 0 and out.strip() else ""
    out = {"found": exe is not None, "version": version, "path": str(exe) if exe else "", "bundled": bundled,
           "signed_in": False, "auth_method": ""}
    if not exe:
        return out
    # `claude auth status` prints JSON (loggedIn, authMethod, ...) and exits 1 when signed out; no model call
    code, text = _run([str(exe), "auth", "status", "--json"], 15, env=settings.worker_env())
    try:
        status = json.loads(text[text.index("{"):text.rindex("}") + 1])
        out["signed_in"] = bool(status.get("loggedIn"))
        out["auth_method"] = str(status.get("authMethod") or "") if out["signed_in"] else ""
        return out
    except ValueError:
        pass
    # an older CLI without `auth status`: a token in the environment, or the credentials file it writes on login
    if os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"):
        out.update(signed_in=True, auth_method="oauth token")
    elif _credentials_file().exists():
        out.update(signed_in=True, auth_method="credentials file")
    return out


def claude_code(fresh: bool = False) -> dict:
    """{found, version, path, bundled, signed_in, auth_method}. Cached for a minute (it runs a process, for up to
    15 s: call it from a thread, never on the event loop)."""
    if fresh:
        _cache.pop("claude", None)
    return _cached("claude", 60, _probe_claude)


def _older_than(key: str, seconds: float) -> bool:
    hit = _cache.get(key)
    return hit is None or time.monotonic() - hit[0] > seconds


# ── Ollama: is it running, and has it the model? ──
OLLAMA_TIMEOUT = 1.5    # seconds: Settings asks on every refresh, so an Ollama that isn't running has to fail fast
OLLAMA_CONNECT = 1.0    # per address tried: Windows doesn't refuse a closed port at once, it lets it time out, and
                        # "localhost" is tried twice (::1, then 127.0.0.1)
OLLAMA_TTL = 5          # seconds a probe is trusted: one refresh asks several times, and a started Ollama shows soon


def ollama_root(base_url: str = "") -> str:
    """Ollama's own API root (where /api/tags is) from the OpenAI-compatible base URL the brain uses; no base URL is
    Ollama's default, http://127.0.0.1:11434/v1."""
    root = (base_url or PROVIDERS["ollama"]["default_base_url"]).strip().rstrip("/")
    return root[:-3] if root.endswith("/v1") else root


def _probe_ollama(root: str) -> dict:
    try:
        r = httpx.get(root + "/api/tags", timeout=httpx.Timeout(OLLAMA_TIMEOUT, connect=OLLAMA_CONNECT))
    except (httpx.HTTPError, httpx.InvalidURL, ValueError) as e:     # refused, timed out, no such host
        return {"up": False, "models": None, "error": type(e).__name__}
    try:
        listed = r.json().get("models") if r.status_code == 200 else None
        models = [str(m.get("name") or m.get("model") or "") for m in listed] if isinstance(listed, list) else None
    except (ValueError, AttributeError):
        models = None
    return {"up": True, "models": models, "error": ""}


def ollama(base_url: str = "", fresh: bool = False) -> dict:
    """{up, models, root, error}: whether Ollama answers at the brain's base URL, and the models it has pulled
    ("llama3.2:latest", ...; None when something answered without Ollama's model list, so the model can't be told).
    One GET of /api/tags, cached for OLLAMA_TTL seconds. It may wait a second or two: call it from a thread,
    never on the event loop."""
    root = ollama_root(base_url)
    key = "ollama " + root
    if fresh:
        _cache.pop(key, None)
    return {**_cached(key, OLLAMA_TTL, lambda: _probe_ollama(root)), "root": root}


def ollama_has(models: list[str], model: str) -> bool:
    """Ollama lists "llama3.2:latest"; a model asked for without a tag means that one."""
    want, have = model.strip().lower(), {m.strip().lower() for m in models}
    return want in have or (":" not in want and f"{want}:latest" in have)


def ollama_trouble(model: str, base_url: str = "", fresh: bool = False, choose_in: str = "Brain") -> dict | None:
    """Why Ollama can't run `model` just now, as {state, detail, fix, said} ("said": a clause in the household's
    words, no full stop), or None when it can. Something that answers without Ollama's model list counts as able (an
    OpenAI-compatible server put in Ollama's place): there is no telling, and the brain's own call will say.
    `choose_in`: the Settings section where another model is chosen (Brain; Synapse for Compose's own model)."""
    o = ollama(base_url, fresh)
    if not o["up"]:
        here = urlsplit(o["root"]).hostname in ("127.0.0.1", "localhost", "::1")
        return {"state": "error", "detail": f"Ollama isn't answering at {o['root']}.",
                "fix": "Start Ollama: open the Ollama app, or run `ollama serve` in a terminal. If it runs at another "
                       "address, set it under Base URL in Settings (Brain).",
                "said": "Ollama isn't running on this computer" if here else "Ollama isn't answering"}
    if o["models"] is None or ollama_has(o["models"], model):
        return None
    has = ", ".join(o["models"][:6]) + (" and more" if len(o["models"]) > 6 else "")
    return {"state": "missing",
            "detail": f"Ollama is running, but {model} isn't downloaded"
                      + (f" (it has {has})." if has else " (it has no models yet)."),
            "fix": f"Download it: run `ollama pull {model}` in a terminal. Or choose a model Ollama already has in "
                   f"Settings ({choose_in}).",
            "said": f"the model {model} isn't downloaded in Ollama yet"}


# ── can the brain run? ──
def brain_state(fresh: bool = False, max_age: float | None = None) -> dict:
    """{ready, state, detail, fix, said}: the doctor's brain check, and what Barnaby says if a turn fails on it.
    `fresh`: probe Claude Code, or Ollama, again. `max_age`: probe Claude Code again if the cached probe is older than
    that many seconds. On Ollama it may wait a second or two for an answer: call it from a thread."""
    if settings.worker_backend == "claude-code":
        cc = claude_code(fresh or (max_age is not None and _older_than("claude", max_age)))
        if not cc["found"]:
            return {"ready": False, "state": "missing", "detail": "Claude Code isn't installed.",
                    "fix": "uv sync (the Claude Agent SDK brings its own Claude Code), or install Claude Code",
                    "said": "Claude Code isn't installed on this computer. Settings shows how to fix it."}
        if not cc["signed_in"]:
            return {"ready": False, "state": "error", "detail": f"Claude Code {cc['version']} is installed but not "
                    "signed in.", "fix": f'"{cc["path"]}" auth login   (or switch the brain to a provider in Settings)',
                    "said": "I'm not signed in to Claude. Open Settings to fix it."}
        how = f", signed in ({cc['auth_method']})" if cc["auth_method"] else ", signed in"
        return {"ready": True, "state": "ok", "detail": f"Claude Code {cc['version']}{how}, model "
                f"{settings.worker_model}", "fix": "", "said": ""}
    pid, meta = settings.provider, PROVIDERS.get(settings.provider)
    name = label(pid)
    if not meta:
        try:
            import pydantic_ai.providers as p
            p.infer_provider_class(pid)
        except Exception:  # noqa: BLE001 - unknown or not installed: either way it can't run
            return {"ready": False, "state": "error", "detail": f"'{pid}' isn't a provider Barnaby knows.",
                    "fix": "Pick a provider in Settings (Brain).", "said": "the model provider in my settings "
                    "isn't one I know. Open Settings to pick one."}
    if not settings.provider_model:
        return {"ready": False, "state": "missing", "detail": f"{name}: no model chosen.",
                "fix": "Pick a model in Settings (Brain).", "said": "no model is chosen yet. Open Settings to pick one."}
    if meta and not installed(pid):
        return {"ready": False, "state": "missing", "detail": f"{name} needs the '{meta['package']}' package, "
                "which isn't installed.", "fix": install_fix(pid),
                "said": f"the {name} package isn't installed on this computer. Settings shows how to add it."}
    key = (meta or {}).get("key_name")
    if key and not store.secret(key):
        return {"ready": False, "state": "missing", "detail": f"{name}: no key yet ({key}).",
                "fix": f"Paste your {name} key in Settings (Brain).",
                "said": f"there's no {name} key yet. Open Settings to add one."}
    if pid == "ollama":             # no key to check: whether it answers, and has the model, is what decides
        trouble = ollama_trouble(settings.provider_model, settings.provider_base_url, fresh)
        if trouble:
            how = "start it" if trouble["state"] == "error" else "get it"
            return {"ready": False, "state": trouble["state"], "detail": trouble["detail"], "fix": trouble["fix"],
                    "said": f"{trouble['said']}. Settings shows how to {how}."}
    where = f" at {settings.provider_base_url}" if settings.provider_base_url else ""
    return {"ready": True, "state": "ok", "detail": f"{name}, {settings.provider_model}{where}", "fix": "", "said": ""}


def setup_problem(exc: BaseException | None = None) -> dict | None:
    """If a failed turn comes down to setup, {check, said}: what Barnaby says in place of a bare apology."""
    if isinstance(exc, SetupError):
        return {"check": exc.check, "said": exc.said}
    status = getattr(exc, "status_code", None)
    if status in (401, 403) and settings.worker_backend == "provider":
        return {"check": "brain", "said": f"{label(settings.provider)} turned my key away. Open Settings to check it."}
    if status == 402 and settings.worker_backend == "provider":
        return {"check": "brain", "said": f"{label(settings.provider)} says the account is out of credit. Open "
                "Settings to check it."}
    if settings.worker_backend == "provider":      # the allowance spent for today, or for longer than he'll wait
        from .ratelimit import used_up
        spent = used_up(exc, label(settings.provider))
        if spent:
            return {"check": "brain", "said": spent}
    b = brain_state(max_age=15)     # recent enough to name a sign-out, without a process for every failed turn
    if not b["ready"]:
        return {"check": "brain", "said": b["said"]}
    return None


def apology(exc: BaseException | None) -> tuple[str, dict]:
    """The words for a failed turn and the extra event fields: setup causes are named, everything else is the old
    apology. Setup causes carry kind='setup' and the doctor check, so the display can open Settings there."""
    problem = setup_problem(exc)
    if problem:
        return f"I'm terribly sorry, I can't think just now: {problem['said']}", {"kind": "setup",
                                                                                  "check": problem["check"]}
    if settings.worker_backend == "provider":      # still limited, or still busy, after every retry (ratelimit.py)
        from .ratelimit import busy
        said = busy(exc, label(settings.provider))
        if said:
            return f"I'm terribly sorry, {said}", {}
    return "I'm terribly sorry, something went wrong on my side.", {}
