"""Hold-to-talk, end to end. The display tells the bot over the WebRTC data channel when you press and let go
({"type": "barnaby-talk", "state": "down" | "up"}). While you hold, the bridge keeps what it hears instead of sending
each pause as its own request. When you let go, the listening layer finishes the sentence at once and then sends
TalkEndFrame after the last words. The bridge then sends everything you said as one request.

Hands-free and the wake phrase never send these messages, so they work as before: each final transcript is a request.
"""
from __future__ import annotations

from dataclasses import dataclass

from pipecat.frames.frames import DataFrame

TALK = "barnaby-talk"


@dataclass
class TalkEndFrame(DataFrame):
    """You let go, and every word said while holding has been transcribed: what the bridge kept is one request.
    A DataFrame, so it stays in order behind the last TranscriptionFrame."""
