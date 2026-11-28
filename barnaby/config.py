"""Paths and settings. Everything lives inside the repo (delete the folder and nothing remains).

Settings resolve through store.py: the process environment > .barnaby/settings.json (keys: .barnaby/secrets.json)
> the legacy .env > defaults. `settings` is one live object: Settings in the app changes it in place (reload()).
"""
from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field
from pathlib import Path

from .store import CHILD_STRIP, DEFAULT_PROVIDER, PROVIDERS, ROOT, store

store.load_env()                                    # .env's other variables (not the managed ones) into os.environ


def venv_python(venv: Path) -> Path:
    return venv / "Scripts" / "python.exe" if sys.platform == "win32" else venv / "bin" / "python"


STATE = Path(os.environ.get("BARNABY_STATE") or ROOT / ".demo" / "barnaby")   # registry, generated servers, logs
                                                    # (tests point BARNABY_STATE at a temp dir)
SERVERS = STATE / "servers"                         # generated MCP servers live here, never in the target repo
SYNAPSE_HOME = ROOT / ".cache" / "synapse-home"     # Synapse writes ~/.synapse; we point its home here
SYNAPSE_JS = ROOT / "node_modules" / "@2ndbrainlabs-ai" / "synapse-cli"
MCP_RUNTIME_PY = venv_python(ROOT / "runtime" / "mcp-servers" / ".venv")
LEGACY_PY = venv_python(ROOT / "runtime" / "legacy" / ".venv")
VOICE_PY = venv_python(ROOT / "runtime" / "voice" / ".venv")
DEMO_TODAY_FILE = ROOT / ".demo" / "today"
HOST = "127.0.0.1"                                  # the server only ever binds loopback (see server.guard)

MODES = ("provider", "claude-code")
TIERS = ("write", "grow", "build")


def _legacy_provider(model: str) -> tuple[str, str]:
    """BARNABY_BYOM_MODEL "provider:model" -> (provider, model); "google-gla" is Pydantic AI's old name for Gemini."""
    pid, _, name = model.partition(":")
    return ("google" if pid == "google-gla" else pid), name


def resolve_brain() -> dict[str, str]:
    """Which brain runs, with the old env values still understood: BARNABY_WORKER_BACKEND=byom is the provider path
    with BARNABY_BYOM_MODEL ("openai:<model>"); =api is the provider path on Anthropic; claude-code stays."""
    raw = store.get("BARNABY_WORKER_BACKEND").lower()
    mode = "claude-code" if raw == "claude-code" else "provider"
    pid, pid_from, _ = store.lookup("BARNABY_PROVIDER")
    model, model_from, _ = store.lookup("BARNABY_PROVIDER_MODEL")
    legacy = store.get("BARNABY_BYOM_MODEL")
    if not pid and legacy:
        pid, legacy_model = _legacy_provider(legacy)
        model = model or legacy_model
    if not pid and raw == "api":
        pid = "anthropic"
        model = model or store.lookup("BARNABY_WORKER_MODEL")[0]
    pid = pid or DEFAULT_PROVIDER
    model = model or PROVIDERS.get(pid, {}).get("default_model", "")
    return {"mode": mode, "provider": pid, "model": model, "base_url": store.get("BARNABY_PROVIDER_BASE_URL")}


@dataclass
class Settings:
    worker_backend: str = "provider"           # "provider" (Pydantic AI, the default) | "claude-code"
    provider: str = DEFAULT_PROVIDER
    provider_model: str = ""
    provider_base_url: str = ""
    worker_model: str = "claude-opus-5-5"      # the model on the Claude Code login (claude-code mode)
    builder_model_override: str = ""           # Settings' builder model; empty: the brain's model
    voice_yes: bool = True                     # a spoken "yes" may approve data writes (the write tier)
    port: int = field(default_factory=lambda: int(os.environ.get("BARNABY_PORT", "8700").strip() or 8700))
    # auto-approve tiers for unattended runs: any of "write", "grow", "build"
    auto_approve: set[str] = field(default_factory=set)
    theme: str = "system"

    def __post_init__(self):
        self.reload()

    def reload(self) -> None:
        """Re-read every setting from the store (Settings in the app calls this after a change)."""
        b = resolve_brain()
        self.worker_backend, self.provider, self.provider_model = b["mode"], b["provider"], b["model"]
        self.provider_base_url = b["base_url"]
        self.worker_model = store.get("BARNABY_WORKER_MODEL")
        self.builder_model_override = store.get("BARNABY_BUILDER_MODEL")
        self.voice_yes = store.get("BARNABY_VOICE_YES").lower() not in ("0", "false", "no", "off")
        self.auto_approve = {x.strip() for x in store.get("BARNABY_AUTO_APPROVE").split(",") if x.strip() in TIERS}
        self.theme = store.get("BARNABY_THEME")

    @property
    def byom_model(self) -> str:
        """The provider brain as one Pydantic AI model string ("openrouter:anthropic/claude-sonnet-5.5")."""
        return f"{self.provider}:{self.provider_model}" if self.provider_model else ""

    @property
    def builder_model(self) -> str:
        """The model the Build writer uses: Settings' builder model, else the brain's (the Claude model on the
        Claude Code login in claude-code mode, else the provider's model)."""
        if self.builder_model_override:
            return self.builder_model_override
        return self.worker_model if self.worker_backend == "claude-code" else self.provider_model

    def provider_key(self) -> str:
        key = PROVIDERS.get(self.provider, {}).get("key_name")
        return store.secret(key) if key else ""

    def worker_env(self) -> dict[str, str]:
        """Env for Agent SDK subprocesses (the claude-code worker and the SDK Build writer): the local Claude Code
        login, never a key (store.child_env drops every key Barnaby holds, the process environment's included)."""
        env = store.child_env()
        # the SDK lays these over its own copy of os.environ, so a key exported in the shell is blanked, not dropped
        env.update({k: "" for k in CHILD_STRIP if os.environ.get(k)})
        oauth = store.secret("CLAUDE_CODE_OAUTH_TOKEN")
        if oauth:
            env["CLAUDE_CODE_OAUTH_TOKEN"] = oauth
        env.setdefault("MCP_TOOL_TIMEOUT", "1800000")   # a Build (write code, test, wait for approval) takes minutes
        return env


settings = Settings()


def demo_today() -> str | None:
    return DEMO_TODAY_FILE.read_text().strip() if DEMO_TODAY_FILE.exists() else None
