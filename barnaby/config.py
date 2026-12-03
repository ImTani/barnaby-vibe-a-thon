"""Paths and settings. Everything lives inside the repo (delete the folder and nothing remains).

Settings resolve through store.py: the process environment > .barnaby/settings.json (keys: .barnaby/secrets.json)
> the legacy .env > defaults. `settings` is one live object: Settings in the app changes it in place (reload()).
"""
from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field
from pathlib import Path

from .store import CHILD_STRIP, DEFAULT_PROVIDER, PROVIDERS, ROOT, secretish, store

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
SYSTEM_PY = "python" if sys.platform == "win32" else "python3"   # when a venv is missing: macOS and Linux often have only python3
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
    with BARNABY_BYOM_MODEL ("openai:<model>"); =api is the provider path on Anthropic; claude-code stays.
    The old setting's model stays while its provider is the one chosen and no model has been saved for it, so
    saving that same provider in Settings keeps it (a new provider starts on its default model)."""
    raw = store.get("BARNABY_WORKER_BACKEND").lower()
    mode = "claude-code" if raw == "claude-code" else "provider"
    pid, _, _ = store.lookup("BARNABY_PROVIDER")
    model, model_from, _ = store.lookup("BARNABY_PROVIDER_MODEL")
    legacy_pid, legacy_model = "", ""
    legacy = store.get("BARNABY_BYOM_MODEL")
    if legacy:
        legacy_pid, legacy_model = _legacy_provider(legacy)
    elif raw == "api":
        legacy_pid, legacy_model = "anthropic", store.lookup("BARNABY_WORKER_MODEL")[0]
    pid = pid or legacy_pid or DEFAULT_PROVIDER
    if model_from is None and pid == legacy_pid:
        model = legacy_model
    model = model or PROVIDERS.get(pid, {}).get("default_model", "")
    return {"mode": mode, "provider": pid, "model": model, "base_url": store.get("BARNABY_PROVIDER_BASE_URL")}


def saved_brain() -> dict[str, str]:
    """The brain as Settings has it saved: what the display shows. It runs from the next turn on (server._drain);
    `settings` holds the brain running now."""
    return {**resolve_brain(), "worker_model": store.get("BARNABY_WORKER_MODEL"),
            "builder_model": store.get("BARNABY_BUILDER_MODEL")}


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

    def reload(self, brain: bool = True) -> None:
        """Re-read the settings from the store. brain=False leaves the brain (mode, provider, models) as it is: a
        Settings change reaches those only between turns (server._drain), so a turn, and a Build it starts, keeps
        the brain it began with."""
        if brain:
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
        """The provider Build writer's model: Settings' builder model (a model of the chosen provider), else the
        provider's. The Claude Code writer uses worker_model instead: a provider's model id never reaches it."""
        return self.builder_model_override or self.provider_model

    def provider_key(self) -> str:
        key = PROVIDERS.get(self.provider, {}).get("key_name")
        return store.secret(key) if key else ""

    def worker_env(self) -> dict[str, str]:
        """Env for Agent SDK subprocesses (the claude-code worker and the SDK Build writer): the local Claude Code
        login, never a key (store.child_env drops every key Barnaby holds, the process environment's included)."""
        env = store.child_env()
        # the SDK lays these over its own copy of os.environ, so a key there is blanked, not dropped: Barnaby's keys,
        # and credential-named variables .env put there (store.load_env)
        env.update({k: "" for k in CHILD_STRIP if os.environ.get(k)})
        env.update({k: "" for k in store.dotenv if secretish(k) and os.environ.get(k)})
        oauth = store.secret("CLAUDE_CODE_OAUTH_TOKEN")
        if oauth:
            env["CLAUDE_CODE_OAUTH_TOKEN"] = oauth
        env.setdefault("MCP_TOOL_TIMEOUT", "1800000")   # a Build (write code, test, wait for approval) takes minutes
        return env


settings = Settings()


def demo_today() -> str | None:
    return DEMO_TODAY_FILE.read_text().strip() if DEMO_TODAY_FILE.exists() else None
