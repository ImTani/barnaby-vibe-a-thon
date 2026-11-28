"""Which worker does the thinking. The default is the provider brain: Barnaby on any Pydantic AI model
(worker_byom.py), set up in Settings (OpenRouter unless another provider is picked). BARNABY_WORKER_BACKEND=claude-code
(or Settings' "Claude Code login") runs the Claude Agent SDK worker on the local Claude Code login instead.

Both expose ask(text) -> str, busy, turn, close(), refresh(), reload_servers() and context()/set_context(), and emit
the same events.
"""
from __future__ import annotations

from typing import TYPE_CHECKING

from .config import settings

if TYPE_CHECKING:
    from .worker import Worker
    from .worker_byom import ByomWorker


def wants_claude_code() -> bool:
    return settings.worker_backend == "claude-code"


def get_worker() -> Worker | ByomWorker:
    # imported on demand, so each backend loads only its own framework
    if wants_claude_code():
        from .worker import worker
    else:
        from .worker_byom import worker
    return worker


def matches(w: object) -> bool:
    """Whether a worker is the kind Settings asks for now."""
    from .worker_byom import ByomWorker
    return isinstance(w, ByomWorker) != wants_claude_code()


def fresh_worker() -> Worker | ByomWorker:
    """A new worker of the kind Settings asks for, made the module's singleton too (the CLI and tests use those)."""
    if wants_claude_code():
        from . import worker as mod
        mod.worker = mod.Worker()
    else:
        from . import worker_byom as mod
        mod.worker = mod.ByomWorker()
    return mod.worker
