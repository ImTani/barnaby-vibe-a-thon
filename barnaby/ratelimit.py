"""Waiting out a model provider's limits, so a per-minute limit doesn't end a turn.

A free tier counts requests per minute and per day, per Google project for Gemini (AI Studio's, for Gemini 3.5
Flash-Lite: 15 requests and 250,000 input tokens a minute, 500 requests a day; the day ends at midnight Pacific
time). Over a limit a provider answers 429 (Gemini: RESOURCE_EXHAUSTED), and when it is overloaded 503 or 529.

- Patience: the capability every Agent on the provider brain runs with (the brain worker, the Build writer). It is
  Pydantic AI's own RetryOnModelErrors, which maps each provider's 429, 503 and 529 to one error type with the wait
  the provider stated (a Retry-After or retry-after-ms header; Gemini's google.rpc.RetryInfo retryDelay in the
  body), waits that long or backs off exponentially, gives up when the stated wait is beyond MAX_DELAY, and turns
  the SDK's own retries off. Barnaby's subclass puts each wait on the bus (brain.waiting, then brain.waited once the
  provider answers) and never retries a daily allowance.
- used_up() and busy(): what Barnaby says when the allowance is spent for today (or for longer than he'll wait), or
  the provider is still limiting him after every retry (brain.setup_problem and brain.apology say them).
- compose_wait(): Compose runs in Synapse, which calls the provider itself: the wait its failed output states.
"""
from __future__ import annotations

import json
import re
from datetime import UTC, date, datetime, time, timedelta
from typing import Any, NoReturn

from pydantic_ai.capabilities import TRANSIENT_MODEL_ERRORS, RetryOnModelErrors
from pydantic_ai.exceptions import (
    ModelConnectionError,
    ModelQuotaExceededError,
    ModelRateLimitError,
    ModelUnavailableError,
)

from .events import bus

MAX_ATTEMPTS = 4        # one request, then at most three retries
INITIAL_DELAY = 2.0     # seconds before the first retry when the provider doesn't say; doubled for each after it
MAX_DELAY = 65.0        # Gemini asks for up to a minute at a per-minute limit; a longer stated wait isn't retried

# a daily limit, as the providers word it: Gemini's quota ids (...PerDayPerProjectPerModel-FreeTier), OpenRouter's
# "free-models-per-day", Groq's "tokens per day (TPD)" and "requests per day (RPD)"
_DAILY = re.compile(r"PerDay|per[-_ ]day|\bdaily\b|\b[RT]PD\b", re.IGNORECASE)
_SYSTEMS = {"google-gla": "google", "google-vertex": "google"}     # a model's `system` -> Barnaby's provider id


def _text(exc: BaseException) -> str:
    """Everything an error says: its message and the provider's body."""
    body = getattr(exc, "body", None)
    try:
        body = json.dumps(body) if not isinstance(body, str) else body
    except (TypeError, ValueError):
        body = str(body)
    return f"{exc} {body or ''}"


def says_daily(text: str) -> bool:
    """Whether a provider's words name a daily limit."""
    return bool(_DAILY.search(text or ""))


def daily(exc: BaseException) -> bool:
    """Whether a limit error is a daily one: waiting minutes won't help."""
    return isinstance(exc, ModelRateLimitError | ModelQuotaExceededError) and says_daily(_text(exc))


def _retryable(error: Exception) -> bool:
    """RetryOnModelErrors' own transient errors, less a daily allowance (Gemini's is a quota error already)."""
    return isinstance(error, TRANSIENT_MODEL_ERRORS) and not daily(error)


def _provider(model: object) -> str:
    from .config import settings
    from .store import PROVIDERS
    system = str(getattr(model, "system", "") or "")
    pid = _SYSTEMS.get(system, system)
    return pid if pid in PROVIDERS else settings.provider


def _who(pid: str) -> str:
    from .brain import label
    return label(pid)


def _seconds(s: float) -> str:
    n = max(1, round(s))
    return "1 second" if n == 1 else f"{n} seconds"


_WHY = {"limit": "It limits how often I may ask, so I'm trying again in {}",
        "unreachable": "I couldn't reach it, so I'm trying again in {}",
        "busy": "It's busy just now, so I'm trying again in {}"}


def waiting(who: str, pid: str, error: BaseException | None, delay: float, retry: int = 1, retries: int = 1,
            why: str = "") -> dict:
    """The brain.waiting event's fields: the live line ("Waiting for Google Gemini") and why, in plain words."""
    why = why or ("limit" if isinstance(error, ModelRateLimitError) else
                  "unreachable" if isinstance(error, ModelConnectionError) else "busy")
    detail = _WHY[why].format(_seconds(delay))
    status = getattr(error, "status_code", None)
    what = " ".join(str(x) for x in (type(error).__name__ if error else "", status) if x)
    return {"provider": pid, "who": who, "why": why, "seconds": round(delay, 1), "retry": retry, "retries": retries,
            "text": f"Waiting for {who}", "detail": detail,
            "technical": f"{what or 'an error'} from {pid}: retry {retry} of {retries} after {delay:.1f}s"}


class Patience(RetryOnModelErrors[Any]):
    """RetryOnModelErrors that says when it waits, and leaves a daily allowance alone.

    The one override of Pydantic AI's internals is _retry_later(delay), the sleep it takes once it has decided to
    retry (pydantic-ai-slim 2.78; tests/test_ratelimit.py fails if it changes)."""

    def __init__(self, *, max_attempts: int = MAX_ATTEMPTS, initial_delay: float = INITIAL_DELAY,
                 max_delay: float = MAX_DELAY):
        super().__init__(retry_on=_retryable, max_attempts=max_attempts, initial_delay=initial_delay,
                         max_delay=max_delay)
        self._failed: tuple[BaseException, str] | None = None    # the error being waited out, and whose it is
        self._waited: float | None = None                         # seconds waited in this request, if any

    async def on_model_request_error(self, ctx, *, request_context, error):
        self._failed = (error, _provider(request_context.model))
        return await super().on_model_request_error(ctx, request_context=request_context, error=error)

    async def _retry_later(self, delay: float) -> NoReturn:
        error, pid = self._failed or (None, _provider(None))
        bus.emit("brain.waiting", **waiting(_who(pid), pid, error, delay, self._attempt, self.max_attempts - 1))
        self._waited = (self._waited or 0.0) + delay
        await super()._retry_later(delay)

    async def after_model_request(self, ctx, *, request_context, response):
        response = await super().after_model_request(ctx, request_context=request_context, response=response)
        if self._waited is not None:
            pid = _provider(request_context.model)
            bus.emit("brain.waited", provider=pid, who=_who(pid), seconds=round(self._waited, 1))
            self._waited, self._failed = None, None
        return response


def patience() -> list[Patience]:
    """The capabilities for an Agent on the provider brain."""
    return [Patience()]


# ── when it resets ──
def _pacific_daylight(d: date) -> bool:
    """Whether US Pacific time is on daylight time at 00:00 on `d` (second Sunday of March to the first of
    November). Worked out here: Windows has no time zone database without the tzdata package."""
    march, nov = date(d.year, 3, 8), date(d.year, 11, 1)
    start = march + timedelta(days=(6 - march.weekday()) % 7)
    end = nov + timedelta(days=(6 - nov.weekday()) % 7)
    return start < d <= end


def pacific_midnight(now: datetime | None = None) -> datetime:
    """The next midnight in US Pacific time (when Google's daily quotas reset), in UTC."""
    now = now or datetime.now(UTC)
    here = now + timedelta(hours=-7 if _pacific_daylight((now - timedelta(hours=8)).date()) else -8)
    day = here.date() + timedelta(days=1)
    return datetime.combine(day, time(0), UTC) + timedelta(hours=7 if _pacific_daylight(day) else 8)


def _reset_header(exc: BaseException) -> datetime | None:
    """An X-RateLimit-Reset time (OpenRouter's, in milliseconds, in its headers or in the body's metadata)."""
    found = re.search(r'x-ratelimit-reset"?\s*[:=]\s*"?(\d{10,13})\b',
                      json.dumps(getattr(exc, "headers", None) or {}) + _text(exc), re.IGNORECASE)
    if not found:
        return None
    n = int(found.group(1))
    return datetime.fromtimestamp(n / 1000 if n > 10**11 else n, UTC)


def when(at: datetime, now: datetime | None = None) -> str:
    """A time on this computer's clock: "17:30", "08:00 tomorrow", "Thu 08:00"."""
    local, today = at.astimezone(), (now or datetime.now(UTC)).astimezone().date()
    hm, days = local.strftime("%H:%M"), (local.date() - today).days
    return hm if days <= 0 else f"{hm} tomorrow" if days == 1 else f"{local:%a} {hm}"


# ── what he says ──
def used_up(exc: BaseException | None, who: str, now: datetime | None = None,
            then: str = "Open Settings to choose another model meanwhile.") -> str | None:
    """If the provider's allowance is spent for today, or for longer than he'll wait, the words for it. `then`: what
    to do meanwhile (Settings' own Test says it without sending you to Settings)."""
    if not isinstance(exc, ModelRateLimitError | ModelQuotaExceededError):
        return None
    is_daily, wait = daily(exc), getattr(exc, "retry_after", None)
    if not is_daily and not (isinstance(exc, ModelRateLimitError) and wait is not None and wait > MAX_DELAY):
        return None
    now = now or datetime.now(UTC)
    if is_daily and "PerDay" in _text(exc):         # Gemini's quota ids: its day ends at midnight Pacific time
        tail = f" It starts again at {when(pacific_midnight(now), now)}, midnight Pacific time."
    elif wait is not None:
        tail = f" It starts again at about {when(now + timedelta(seconds=wait), now)}."
    elif reset := _reset_header(exc):
        tail = f" It starts again at about {when(reset, now)}."
    else:
        tail = ""
    return f"{who}'s allowance is used up for {'today' if is_daily else 'now'}.{tail} {then}"


def busy(exc: BaseException | None, who: str) -> str | None:
    """If the provider was still limiting him, or still busy, after every retry, the words for it."""
    if isinstance(exc, ModelRateLimitError):
        return f"{who} is limiting how often I may ask just now. Please ask me again in a minute."
    if isinstance(exc, ModelUnavailableError):       # overloaded (503, 529) or unavailable
        return f"{who} is too busy to answer just now. Please ask me again in a minute."
    return None


def words_for_test(exc: BaseException | None, who: str) -> str | None:
    """Settings' Test of the brain sends one request and doesn't wait a limit out: what it says when the provider
    limits it, is busy, or has no allowance left today, instead of the provider's raw error."""
    spent = used_up(exc, who, then="Choose another model meanwhile.")
    if spent:
        return spent
    if isinstance(exc, ModelRateLimitError):
        return f"{who} limits how often it may be asked, and asks for a moment. Test again in a minute."
    if isinstance(exc, ModelUnavailableError):
        return f"{who} is too busy to answer just now. Test again in a minute."
    return None


# ── Compose (Synapse calls the provider itself) ──
COMPOSE_FALLBACK = 20.0     # seconds, when its output shows a 429 but no wait


def compose_wait(out: str) -> float | None:
    """The wait to take before composing once more, if Synapse's failed output shows a per-minute limit (a 429 or
    RESOURCE_EXHAUSTED, and not a daily one): the stated delay (Gemini's retryDelay or "retry in 17.4s", Groq's
    "try again in 1m2.5s"), else COMPOSE_FALLBACK. None for anything else, or a wait beyond MAX_DELAY."""
    if not re.search(r"\b429\b|RESOURCE_EXHAUSTED|rate[-_ ]limit", out or "", re.IGNORECASE) or says_daily(out):
        return None
    m = (re.search(r'retryDelay\W{0,4}(\d+(?:\.\d+)?)s', out)
         or re.search(r"(?:retry|try again) in (?:(\d+)m)?(\d+(?:\.\d+)?)\s?s\b", out, re.IGNORECASE))
    if not m:
        return COMPOSE_FALLBACK
    seconds = float(m.group(1)) if m.lastindex == 1 else int(m.group(1) or 0) * 60 + float(m.group(2))
    return seconds if seconds <= MAX_DELAY else None
