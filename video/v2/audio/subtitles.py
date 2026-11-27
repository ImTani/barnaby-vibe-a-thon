"""English captions for the film, from the cue sheet: every voice line, timed to its speech, named by speaker
(nobody is ever on screen, so the name says who's talking).

  runtime/voice/.venv/Scripts/python video/v2/audio/subtitles.py [--name barnaby_v5]  -> video/v2/film/<name>.en.srt

A caption shows from the speech onset to 0.35 s after the speech ends (at least 1.0 s on screen), never overlapping
the next one; lines wrap at about 42 characters, two lines at most.

v3: the captions are sorted by speech onset before each one is clamped to the next, so a line appended to the cue
sheet out of film order (line 55: v3 and v4 played it first) is clamped against the caption that really follows it, and
the captions are numbered in film order.

v4: the captions go to the film's own name (barnaby_v4.en.srt by default); barnaby_v3.en.srt stays as the v3 record.

v5: barnaby_v5.en.srt by default (line 55 now plays at Martin's exit, after "It's the one with the spanner."); the v4
captions stay as barnaby_v4.en.srt.
"""
from __future__ import annotations

import argparse
import json
import textwrap
from pathlib import Path

HERE = Path(__file__).resolve().parent
V2 = HERE.parent
FILM = "barnaby_v5"


def ts(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", default=FILM, help="the film's name: writes video/v2/film/<name>.en.srt")
    out = V2 / "film" / f"{ap.parse_args().name}.en.srt"
    voice = json.loads((V2 / "cues.json").read_text(encoding="utf-8"))["voice"]
    voice = sorted(voice, key=lambda v: v["speech"][0])          # film order first, then clamp to the next caption
    rows = []
    for i, v in enumerate(voice):
        a, b = v["speech"]
        end = max(b + 0.35, a + 1.0)
        if i + 1 < len(voice):
            end = min(end, voice[i + 1]["speech"][0] - 0.05)
        text = f"{v['who'].upper()}: {v['text']}"
        lines = textwrap.wrap(text, 42)
        if len(lines) > 2:
            lines = textwrap.wrap(text, (len(text) + 1) // 2 + 4)
        rows.append(f"{i + 1}\n{ts(a)} --> {ts(end)}\n" + "\n".join(lines) + "\n")
    out.write_text("\n".join(rows), encoding="utf-8")
    print(f"wrote {out} ({len(rows)} captions)")


if __name__ == "__main__":
    main()
