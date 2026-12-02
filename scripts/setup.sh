#!/usr/bin/env bash
# One-command setup from a fresh clone (Git Bash on Windows; macOS and Linux work the same way):
#
#   bash scripts/setup.sh [--voice] [--reset] [--dry-run]
#
#   --voice    also the voice runtime, Kokoro's model files and spaCy's English model (about 1.5 GB in all)
#   --reset    recreate the demo world even if it exists (scripts/demo_reset.py; stop `barnaby serve` first)
#   --dry-run  check the prerequisites and print what would run, changing nothing
#
# Idempotent: every step checks first and skips what is already in place, so a second run changes nothing.
# Everything lands inside the repo: uv fetches the pinned Python (.python-version) into .cache/uv-python,
# packages go to .cache/, venvs next to their pyproject, Node packages to node_modules/. Nothing is installed
# system-wide and PATH is never touched. Mirrors scripts/setup.ps1.
set -euo pipefail

VOICE=0 RESET=0 DRY=0
for arg in "$@"; do
  case "$arg" in
    --voice) VOICE=1 ;;
    --reset) RESET=1 ;;
    --dry-run) DRY=1 ;;
    -h|--help) sed -n '2,13p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)" >&2; exit 2 ;;
  esac
done

cd "$(dirname "${BASH_SOURCE[0]}")/.."
# shellcheck source=env.sh
source scripts/env.sh

UV_FLOOR=0.13.6       # the first uv that ships CPython 3.14.10, the interpreter this setup was verified on
KOKORO_URL=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
SPACY_WHEEL=https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl

step() { printf '\n== %s\n' "$*"; }
ok()   { printf '   ok: %s\n' "$*"; }
run()  { printf '   + %s\n' "$*"; if [ "$DRY" = 0 ]; then "$@"; fi; }
die()  { printf '\nSetup stopped: %s\n' "$*" >&2; exit 1; }
venv_py() { if [ -x "$1/Scripts/python.exe" ]; then echo "$1/Scripts/python.exe"; else echo "$1/bin/python"; fi; }
version_ge() { [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" = "$2" ]; }   # version_ge HAVE NEED
size_of() { if [ -f "$1" ]; then wc -c < "$1" | tr -d ' '; else echo 0; fi; }

PY="$(tr -d '[:space:]' < .python-version)"

step "Prerequisites"
command -v git >/dev/null || die "Git isn't installed. Get it from https://git-scm.com/downloads."
ok "$(git --version)"
command -v node >/dev/null || die "Node.js isn't installed. Install the current LTS (Node 26) from https://nodejs.org/en/download, then run this again."
NODE_VERSION="$(node -p 'process.versions.node')"
NODE_FLOOR="$(node -p "(require('./package.json').engines.node.match(/\\d+/) || ['0'])[0]")"
if [ "${NODE_VERSION%%.*}" -lt "$NODE_FLOOR" ]; then
  die "Node.js $NODE_VERSION is too old: Barnaby needs Node $NODE_FLOOR or later, and Node 26 LTS is recommended.
Get the LTS from https://nodejs.org/en/download, or with a version manager: nvm install 26 (this repo's .nvmrc says 26)."
fi
ok "Node.js $NODE_VERSION (needs $NODE_FLOOR or later; 26 LTS recommended)"
command -v uv >/dev/null || die "uv isn't installed. Install it from https://docs.astral.sh/uv/getting-started/installation/, then run this again."
UV_VERSION="$(uv --version | awk '{print $2}')"
if version_ge "$UV_VERSION" "$UV_FLOOR"; then
  ok "uv $UV_VERSION"
else
  printf '   note: uv %s is older than %s, so it may fetch an older Python %s patch than the one verified (3.14.10).\n         `uv self update` gets the current uv.\n' "$UV_VERSION" "$UV_FLOOR" "$PY"
fi

step "Python $PY (repo-local, in .cache/uv-python)"
if FOUND="$(uv python find --system --managed-python "$PY" 2>/dev/null)"; then
  ok "$FOUND"
else
  run uv python install "$PY"
fi

step "Synapse CLI (npm ci)"
if [ -f node_modules/@2ndbrainlabs-ai/synapse-cli/dist/index.js ] && npm ls --depth=0 >/dev/null 2>&1; then
  ok "node_modules matches package-lock.json"
else
  run npm ci
fi

step "Core runtime (.venv)"
run uv sync --locked --compile-bytecode --python "$PY"

step "MCP runtime for Synapse's generated servers (runtime/mcp-servers/.venv)"
run uv sync --locked --compile-bytecode --directory runtime/mcp-servers

step "The demo shop's runtime (runtime/legacy/.venv)"
LEGACY=runtime/legacy/.venv
LEGACY_PY="$(venv_py "$LEGACY")"
HAVE=""
[ -x "$LEGACY_PY" ] && HAVE="$("$LEGACY_PY" -c 'import sys; print("%d.%d" % sys.version_info[:2])' 2>/dev/null || true)"
if [ "$HAVE" = "$PY" ]; then
  ok "$LEGACY (Python $HAVE)"
else
  [ -d "$LEGACY" ] && run rm -rf "$LEGACY"
  run uv venv "$LEGACY" --python "$PY"
fi
run uv pip install --python "$LEGACY" -r systems/spokes-and-sprockets/requirements.txt

if [ "$VOICE" = 1 ]; then
  step "Voice runtime (runtime/voice/.venv)"
  # --inexact keeps spaCy's English model, which isn't in the lock (it comes from a GitHub release, below)
  run uv sync --locked --inexact --compile-bytecode --directory runtime/voice
  VOICE_PY="$(venv_py runtime/voice/.venv)"
  if [ -x "$VOICE_PY" ] && "$VOICE_PY" -c 'import importlib.util, sys; sys.exit(importlib.util.find_spec("en_core_web_sm") is None)' 2>/dev/null; then
    ok "spaCy en_core_web_sm"
  else
    run uv pip install --python runtime/voice/.venv "$SPACY_WHEEL"
  fi
  step "Kokoro model files (models/kokoro)"
  mkdir -p models/kokoro
  for entry in kokoro-v1.0.onnx:325532387 voices-v1.0.bin:28214398; do
    name="${entry%%:*}" want="${entry#*:}" dest="models/kokoro/${entry%%:*}"
    if [ "$(size_of "$dest")" = "$want" ]; then
      ok "$dest ($want bytes)"
    else
      run curl -fL --retry 3 -o "$dest.part" "$KOKORO_URL/$name"
      if [ "$DRY" = 0 ]; then
        [ "$(size_of "$dest.part")" = "$want" ] || die "$name downloaded as $(size_of "$dest.part") bytes, expected $want. Run this again to retry."
        mv -f "$dest.part" "$dest"
      fi
    fi
  done
fi

step "Demo world (.demo/spokes-and-sprockets)"
CORE_PY="$(venv_py .venv)"
if [ "$RESET" = 0 ] && [ -d .demo/spokes-and-sprockets/.git ] && [ -f .demo/spokes-and-sprockets/shop.db ]; then
  ok "exists (--reset recreates it)"
else
  run "$CORE_PY" scripts/demo_reset.py
fi

if [ "$DRY" = 1 ]; then printf '\nDry run complete: nothing was changed.\n'; else printf '\nSetup complete.\n'; fi
printf '\nNext:\n  %s -m barnaby serve\n  then open http://127.0.0.1:8700 and add a model key in Settings > Brain.\n' "$CORE_PY"
[ "$VOICE" = 1 ] || printf '  For voice, run this again with --voice.\n'
