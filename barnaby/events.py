"""In-process event bus. Everything Barnaby does becomes an event; the display streams them over SSE.

Event types and their data (`?` marks a field that can be missing):

Turns and words
  turn.start {turn, text}    turn.end {turn}    turn.result {turn, ok, ms, turns, cost}
  say {turn?, text, final}   what Barnaby says (final=False: words alongside his calls; True: the reply)
  log {level, text}
  conversation.switched {stash, open}   POST /api/conversation: the chat context of conversation `stash` is kept and
    `open`'s is restored (None: a fresh one). Only the chat changes; what he can do and every change stay.

Waiting for the model provider (ratelimit.py; the provider brain, its Build writer and Compose's one retry)
  brain.waiting {provider, who, why, seconds, retry, retries, text, detail, technical}
    the provider asked for a pause (a per-minute limit, 429) or is busy (503, 529), so he waits before asking again:
    text is the live line ("Waiting for Google Gemini"), detail says why ("It limits how often I may ask, so I'm
    trying again in 17 seconds"); why "limit" | "busy" | "unreachable"; retry is which retry this is, of retries
  brain.waited {provider, who, seconds}   the wait is over: the provider answered (Compose: it tries again)
  A daily allowance, or a stated wait beyond ratelimit.MAX_DELAY, isn't waited out: the turn ends with a setup
  apology (say {kind: "setup", check: "brain"}) saying it's used up and, when known, when it starts again.

His calls
  tool.call {turn, id, system, tool, input, tier}
    tier: "read" | "write" | "denied" for a system's tool (a composed skill is "write"); None for his own tools
  tool.result {turn, id, ok, preview, data?}
    preview: the raw result as text, cut at 600 characters
    data: the parsed JSON of a successful read-tier call, MCP text blocks included (one block -> its value; several,
      one per item of a list -> a list, so a one-item list arrives as the item itself). Left out when the call
      wasn't a read, failed, isn't JSON, or is over 16 KB (toolkit.DATA_LIMIT)

Approvals (policy.py; toolkit.py and build.py fill them in)
  approval.requested {id, tier, kind, title, detail, technical, diff, facts, voice_ok, ...card}
  approval.auto      the same, for a tier approved without asking (BARNABY_AUTO_APPROVE)
  approval.resolved  {id, approved, via}   via: "click" or "voice"
    tier "write" | "grow" | "build"; kind "call" | "unlock" | "compose" | "build"
    facts: [[label, text], ...] rows, or None
      message  [["To", "Sofia Ferreira"], ["Message", <the whole text, never cut>]]
      order    [["Item", "10 × Brake pads (Shimano resin, pair)"], ["From", "Madison"], ["Cost", "£65.00 (£6.50 each)"]]
      record   [["Job", "4475, Sofia Ferreira's Giant Defy, full service"], ["Status", "booked → ready"]]
               (before → after where the record being changed has been seen; else just the new value)
    card, worked out without a model from the tool, its docstring, the arguments and the records just seen:
      ask       his question for the card's head: "Order 10 pairs of brake pads from Madison?", "Send Sofia this
                text?", "Mark job 4475 ready?", "May I have the key to ordering parts from your suppliers?",
                "Add a weekly workload report to the shop's back office?"
      thing     what it's about: "10 pairs of brake pads from Madison", "a text to Sofia Ferreira"
      verb      for the yes button: "order them", "send it", "mark it ready", "give it to Priya", "change it",
                "give him the key", "make it", "add it", "go ahead" (using a shortcut)
      category  "message" | "order" | "record" | "key" | "shortcut" | "build"
      unlocks:  opens "ordering parts from your suppliers";
                stays_locked ["adding or removing stock for a part", "marking a purchase order as delivered"]:
                the changes in the same part of the system (its source file) that stay locked, deny-list included
      compose and shortcut calls: chain ["job_detail", "notify", "update_status"]
      build:    checks and files, as on growth.build.explained

Systems and Synapse
  system.connecting {system, title, repo}
  system.connected {system, title, discovered, exposed, read_only, seconds}
  system.started {system, base_url, pid}   system.restarted {system, ok}   system.reloaded {system}
  synapse.run {system, args}   synapse.built {system, seconds, exposed, discovered}
  synapse.composed {system, tool, seconds}   synapse.failed {system, code, output}

Growth
  growth.unlock.proposed {system, endpoint, tool, reason, ability}
  growth.unlock.done {system, endpoint, tool, seconds}
  growth.compose.proposed {system, description, name, chain}
  growth.compose.done {system, tool, server, name, seconds, chain}
    chain: the system's tools the shortcut joins, in order (["job_detail", "notify", "update_status"]); [] if unknown
  growth.build.started {system, method, path, spec, branch}
  growth.build.baseline {system, passed, total, failed, seconds, result}
    the system's own checks, run on the copy before the builder starts (passed: bool, the run's exit; result: the
    pytest summary line; total 0 when it reports none)
  growth.build.step {system, tool, target, phase}
    phase: "read" | "write" | "test" (writing a file under tests/) | "check" (running the test suite)
  growth.build.written {system, seconds, turns, ok}
  growth.build.tested {system, passed, result, total?, failed?, theirs?, new?}
    total/failed when the summary line parses; theirs (the baseline's total) and new (total - theirs) when the
    baseline's did too
  growth.build.explained {system, name, summary, checks, files}
    checks {total, passed, theirs, new} (None where a count couldn't be read)
    files [{path, added, removed}], the change's diff stats
  growth.build.declined {system, path}
  growth.build.merged {system, branch, commit}    commit {sha, short, message} (message: the subject line)
  growth.build.done {system, endpoints, tools, ok}

Setup and management (setup.py, server.py; never a key's value or hint on the bus)
  setup.changed {changed, applied}   changed: the settings' paths ("brain.mode", "voice.listen", "keys.OPENROUTER_API_KEY");
    applied: "now" | "after_turn" (a brain change waits for the turn in progress)
  log {level, text, kind?, check?} and say {turn?, text, final, kind?, check?}: kind "setup" when a turn failed on
    Barnaby's setup (no key, not signed in, a package missing); check names the doctor check (GET /api/doctor) to open
  voice.started {url, pid}   voice.stopped {}   the voice bot, started and stopped from Settings
  growth.key.revoked {system, endpoint, tool, ability, seconds, via, shortcuts}   a key taken back (via "click");
    shortcuts: the names of the composed shortcuts that use it, shut with it until the key is given again
  growth.skill.removed {system, tool, server, name, via}               a shortcut removed
  growth.build.undone {system, sha, short, message, revert, endpoints, tests, ok, via, warning?}
    revert {sha, short, message}: the new commit that undoes it; tests {passed, result, before?, no_worse?}
      (passed: pytest passed or collected no tests; before and no_worse when checks that already failed were
      compared with how they stood before the undo); ok is True once the revert has landed; warning: what didn't
      follow it, in plain words (the restart, or Synapse's rescan, whose key is dropped anyway)
  system.removed {system, title, stopped, via}   a system disconnected (its repo untouched)
  system.rescanned {system, discovered, exposed, seconds}

GET /api/state carries each system's summary (systems.System.summary: currency, skills with their chain, every
endpoint) and the pending approvals in the same shape as approval.requested.
"""
from __future__ import annotations

import asyncio
import itertools
import json
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Any

from .config import STATE


@dataclass
class Event:
    type: str
    data: dict[str, Any]
    id: int = 0
    ts: float = field(default_factory=time.time)

    def json(self) -> str:
        # redacted value by value (a key saved since the event was made included), never as JSON text: no key can
        # change the line's structure
        return json.dumps({"type": redact(self.type), "data": redact_data(self.data), "id": self.id, "ts": self.ts},
                          default=str)


def redact(text: str) -> str:
    """No key ever leaves on the bus or in events.jsonl, even inside an error message: each is replaced whole. Redact
    before cutting text short: a key cut in half is no longer recognised."""
    from .store import store
    for v in store.secret_values():
        if v in text:
            text = text.replace(v, "[a key]")
    return text


def redact_data(value):
    """Sanitize a snapshot before it enters history, so rotating a key cannot reveal old events."""
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, dict):
        return {redact(str(k)): redact_data(v) for k, v in value.items()}
    if isinstance(value, list):
        return [redact_data(v) for v in value]
    if isinstance(value, tuple):
        return tuple(redact_data(v) for v in value)
    if value is None or isinstance(value, (bool, int, float)):
        return value
    return redact(str(value))


class EventBus:
    def __init__(self, history: int = 500):
        self._subs: set[asyncio.Queue[Event]] = set()
        self._history: deque[Event] = deque(maxlen=history)
        self._ids = itertools.count(1)
        STATE.mkdir(parents=True, exist_ok=True)
        self._log = open(STATE / "events.jsonl", "a", encoding="utf-8")

    def emit(self, type: str, **data: Any) -> Event:
        ev = Event(type=redact(type), data=redact_data(data), id=next(self._ids))
        self._history.append(ev)
        self._log.write(ev.json() + "\n")
        self._log.flush()
        for q in list(self._subs):
            q.put_nowait(ev)
        return ev

    def subscribe(self, replay: int = 200) -> asyncio.Queue[Event]:
        q: asyncio.Queue[Event] = asyncio.Queue()
        for ev in list(self._history)[-replay:] if replay > 0 else []:      # [-0:] would be everything
            q.put_nowait(ev)
        self._subs.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue[Event]) -> None:
        self._subs.discard(q)

    def history(self) -> list[Event]:
        return list(self._history)


bus = EventBus()
