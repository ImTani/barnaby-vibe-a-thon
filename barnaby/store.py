"""Barnaby's settings, as the app's Settings sets them: kept in .barnaby/ at the repo root (gitignored).

  .barnaby/settings.json   non-secret settings, by their env-var name ({"BARNABY_LISTEN": "whisper", ...})
  .barnaby/secrets.json    keys, by name; never logged, never put on the event bus, never sent to the display

Every setting resolves the same way, highest first:
  1. the process environment (a variable set in the shell that started Barnaby);
  2. .barnaby/settings.json, or .barnaby/secrets.json for a key;
  3. the legacy .env file (read, never written; it no longer outranks what the app sets);
  4. the default.

Keys are not copied into os.environ: each child process gets the one it needs, explicitly (child_env()).
Standard library only, so voice/bot.py (its own venv) resolves its settings the same way.
"""
from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# ── the brain's providers (Pydantic AI). OpenRouter is the default: one key reaches every major model. ──
DEFAULT_PROVIDER = "openrouter"

# id: label, the Python package it needs, the key it reads, its default base URL and default model
PROVIDERS: dict[str, dict] = {
    "openrouter": {"label": "OpenRouter", "package": "openai", "extra": "openai", "key_name": "OPENROUTER_API_KEY",
                   "default_base_url": "https://openrouter.ai/api/v1", "default_model": "anthropic/claude-sonnet-5.5"},
    "anthropic": {"label": "Anthropic", "package": "anthropic", "extra": "anthropic", "key_name": "ANTHROPIC_API_KEY",
                  "default_base_url": "https://api.anthropic.com", "default_model": "claude-sonnet-5-5"},
    "openai": {"label": "OpenAI", "package": "openai", "extra": "openai", "key_name": "OPENAI_API_KEY",
               "default_base_url": "https://api.openai.com/v1", "default_model": "gpt-6.2-sol"},
    "google": {"label": "Google Gemini", "package": "google.genai", "extra": "google", "key_name": "GOOGLE_API_KEY",
               "default_base_url": "https://generativelanguage.googleapis.com", "default_model": "gemini-3.8-flash"},
    "groq": {"label": "Groq", "package": "groq", "extra": "groq", "key_name": "GROQ_API_KEY",
             "default_base_url": "https://api.groq.com", "default_model": "openai/gpt-oss-120b"},
    "ollama": {"label": "Ollama (on this computer)", "package": "openai", "extra": "openai", "key_name": None,
               "default_base_url": "http://127.0.0.1:11434/v1", "default_model": "qwen3"},
}

# Keys the app may hold. GOOGLE_API_KEY is the name Pydantic AI reads for Gemini (GEMINI_API_KEY is its legacy one).
SECRET_NAMES = ("OPENROUTER_API_KEY", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GOOGLE_API_KEY", "GROQ_API_KEY",
                "SYNAPSE_API_KEY")
_KEY_ALIASES = {"GOOGLE_API_KEY": ("GEMINI_API_KEY",)}
# never handed to a child process unless it is the one that child needs
CHILD_STRIP = SECRET_NAMES + ("GEMINI_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN")
# any variable named like a credential (.env's ELEVENLABS_API_KEY, say) is a secret too: kept from the children that
# inherit Barnaby's environment, and redacted wherever it would be shown
SECRET_SUFFIXES = ("_API_KEY", "_TOKEN", "_SECRET")
MIN_KEY = 8         # shorter isn't a key; redacting one ("e", a quote) would rewrite ordinary text

# Non-secret settings, by env-var name, with their defaults.
DEFAULTS: dict[str, str] = {
    "BARNABY_WORKER_BACKEND": "provider",      # "provider" (Pydantic AI) | "claude-code" (the Claude Code login)
    "BARNABY_PROVIDER": DEFAULT_PROVIDER,
    "BARNABY_PROVIDER_MODEL": "",              # empty: the provider's default model
    "BARNABY_PROVIDER_BASE_URL": "",           # empty: the provider's own
    "BARNABY_WORKER_MODEL": "claude-opus-5-5",  # the model on the Claude Code login (claude-code mode)
    "BARNABY_BUILDER_MODEL": "",               # empty: the brain's model
    "BARNABY_COMPOSE_VIA": "provider",         # Compose on: "provider" (Synapse --local, the brain's provider) | "hosted"
    "BARNABY_COMPOSE_MODEL": "",               # Compose's model on the provider route; empty: the brain's model
    "BARNABY_LISTEN": "whisper",               # whisper | sherpa | groq
    "SHERPA_WS_URL": "",                       # the sherpa server's address; no default (it's the person's own server)
    "WHISPER_DEVICE": "auto",                  # cuda | cpu
    "WHISPER_MODEL": "large-v3-turbo",
    "WHISPER_LANGUAGE": "en",
    "GROQ_STT_MODEL": "whisper-large-v3-turbo",
    "BARNABY_WAKE": "0",
    "BARNABY_SPEAK": "1",                      # he says his replies aloud (0: he only shows them; he still listens)
    "BARNABY_KOKORO_VOICE": "bm_george:75,bm_fable:25",
    "BARNABY_SPEED": "1.06",
    "BARNABY_VOICE": "kokoro",
    "BARNABY_VOICE_YES": "1",                  # a spoken "yes" may approve data writes
    "BARNABY_AUTO_APPROVE": "",                # comma list of write,grow,build (unattended runs)
    "BARNABY_THEME": "system",                 # light | dark | system
}
LEGACY = ("BARNABY_BYOM_MODEL",)               # "provider:model", the old bring-your-own-model setting
MANAGED = tuple(DEFAULTS) + LEGACY + SECRET_NAMES + ("GEMINI_API_KEY",)


def _parse_dotenv(path: Path) -> dict[str, str]:
    if not path.exists():
        return {}
    try:
        from dotenv import dotenv_values
        return {k: (v or "") for k, v in dotenv_values(path).items()}
    except ImportError:                         # a minimal reader: KEY=value lines, # comments, optional quotes
        out = {}
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.removeprefix("export ").split("=", 1)
            v = v.strip()
            if v[:1] in "\"'" and v[-1:] == v[:1]:
                v = v[1:-1]
            else:
                v = v.split(" #", 1)[0].strip()
            out[k.strip()] = v
        return out


def _read_json(path: Path) -> dict[str, str]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {str(k): str(v) for k, v in data.items() if v is not None} if isinstance(data, dict) else {}


def _write_json(path: Path, data: dict[str, str], secret: bool = False) -> None:
    """Atomic write (a temp file, then a rename), owner-only where the OS has modes."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=path.name, dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, sort_keys=True)
        if secret:
            try:
                os.chmod(tmp, 0o600)
            except OSError:
                pass
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def secretish(name: str) -> bool:
    """A variable holding a credential: one of Barnaby's keys, or any *_API_KEY, *_TOKEN or *_SECRET."""
    return name in CHILD_STRIP or name.upper().endswith(SECRET_SUFFIXES)


def check_key(value: str) -> str:
    """A key as typed into Settings, trimmed; ValueError (in words) for something that can't be one. "" clears."""
    value = (value or "").strip()
    if value and (len(value) < MIN_KEY or any(c.isspace() or not c.isprintable() for c in value)):
        raise ValueError(f"That doesn't look like a key: keys are at least {MIN_KEY} characters, with no spaces or "
                         "control characters.")
    return value


def hint(value: str) -> str:
    """What the display may see of a key: its last four characters ("…abcd"); nothing of a short one."""
    return "…" + value[-4:] if len(value) >= 12 else "…"


class Store:
    def __init__(self, directory: Path | str | None = None, dotenv: Path | str | None = None,
                 environ: dict[str, str] | None = None):
        self.dir = Path(directory or os.environ.get("BARNABY_SETUP_DIR") or ROOT / ".barnaby")
        self.dotenv_path = Path(dotenv or os.environ.get("BARNABY_DOTENV") or ROOT / ".env")
        self._environ = environ                 # tests pass their own; else the live os.environ
        self._known_secrets: set[str] = set()
        self.reload()

    @property
    def settings_file(self) -> Path:
        return self.dir / "settings.json"

    @property
    def secrets_file(self) -> Path:
        return self.dir / "secrets.json"

    @property
    def environ(self) -> dict[str, str]:
        return os.environ if self._environ is None else self._environ

    def reload(self) -> None:
        self.settings = _read_json(self.settings_file)
        self.secrets = _read_json(self.secrets_file)
        self.dotenv = _parse_dotenv(self.dotenv_path)
        self.secret_values()

    # ── reading ──
    def _layers(self, secret: bool) -> list[tuple[str, dict[str, str]]]:
        return [("env", self.environ), ("settings", self.secrets if secret else self.settings), ("dotenv", self.dotenv)]

    def lookup(self, *names: str, secret: bool = False) -> tuple[str, str | None, str | None]:
        """(value, the layer it came from, the name it was found under), layer by layer; empty values don't count."""
        for layer, values in self._layers(secret):
            for n in names:
                v = (values.get(n) or "").strip()
                if v or (layer == "settings" and n in values):
                    return v, layer, n
        return "", None, None

    def get(self, name: str, default: str | None = None) -> str:
        v, _, _ = self.lookup(name)
        return v or (DEFAULTS.get(name, "") if default is None else default)

    def source(self, name: str) -> str | None:
        """Where a setting's value comes from: "env", "settings", "dotenv", or None (the default)."""
        return self.lookup(name, *_KEY_ALIASES.get(name, ()), secret=name in SECRET_NAMES)[1]

    def secret(self, name: str) -> str:
        return self.lookup(name, *_KEY_ALIASES.get(name, ()), secret=True)[0]

    def secret_state(self, name: str) -> dict:
        v, layer, _ = self.lookup(name, *_KEY_ALIASES.get(name, ()), secret=True)
        return {"set": bool(v), "hint": hint(v) if v else "", "source": layer}

    def locked(self) -> list[str]:
        """Settings and keys fixed by the process environment: the app can't change them while it runs."""
        return sorted(n for n in (*DEFAULTS, *LEGACY, *SECRET_NAMES) if any((self.environ.get(alias) or "").strip() for alias in (n, *_KEY_ALIASES.get(n, ()))))

    def secret_values(self) -> list[str]:
        """Every key value in play (for redaction): Barnaby's keys and any credential-named variable, in the
        environment, Settings or .env, longest first. A value replaced by a new one is still redacted (an error from
        a call made with it may still arrive); a cleared one is forgotten (set_secret)."""
        for layer in (self.environ, self.secrets, self.dotenv):
            for n, v in list(layer.items()):
                v = (v or "").strip()
                if len(v) >= MIN_KEY and secretish(n):
                    self._known_secrets.add(v)
        return sorted(self._known_secrets, key=len, reverse=True)


    # ── writing ──
    def update(self, values: dict[str, str | None]) -> None:
        """Set non-secret settings (None or "" masks legacy values, so its default applies again)."""
        unknown = set(values) - set(DEFAULTS) - set(LEGACY)
        if unknown:
            raise KeyError(f"unknown setting(s): {', '.join(sorted(unknown))}")
        data = _read_json(self.settings_file)
        for k, v in values.items():
            if v is None or str(v).strip() == "":
                data[k] = ""
            else:
                data[k] = str(v).strip()
        _write_json(self.settings_file, data)
        self.settings = data

    def set_secret(self, name: str, value: str) -> dict:
        """Keep a key ("" clears it). Returns {set, hint, source} as the display may see it."""
        if name not in SECRET_NAMES:
            raise KeyError(f"not a key Barnaby keeps: {name}")
        value = check_key(value)
        data = _read_json(self.secrets_file)
        self.secret_values()
        old = (data.get(name) or "").strip()
        if value:
            self._known_secrets.add(value)
            data[name] = value
        else:
            data[name] = ""
            self._known_secrets.discard(old)          # forgotten, unless it's still in play elsewhere (below)
        _write_json(self.secrets_file, data, secret=True)
        self.secrets = data
        self.secret_values()
        return self.secret_state(name)

    # ── processes ──
    def child_env(self, base: dict[str, str] | None = None, keys: tuple[str, ...] = (),
                  extra: dict[str, str] | None = None) -> dict[str, str]:
        """An environment for a child process: the current one without any key or credential-named variable (or the
        `base` given, without Barnaby's keys), then only the `keys` it needs."""
        if base is None:
            env = {k: v for k, v in self.environ.items() if not secretish(k)}
        else:
            env = {k: v for k, v in base.items() if k not in CHILD_STRIP}
        for k in keys:
            v = self.secret(k)
            if v:
                env[k] = v
        env.update({k: v for k, v in (extra or {}).items() if k not in CHILD_STRIP or k in keys})
        return env

    def load_env(self) -> None:
        """What load_dotenv did, minus the managed names: .env's other variables go into os.environ (the process
        environment still wins). Managed names are resolved through the store instead, so the app outranks .env."""
        for k, v in self.dotenv.items():
            if k not in MANAGED and k not in os.environ:
                os.environ[k] = v


store = Store()
