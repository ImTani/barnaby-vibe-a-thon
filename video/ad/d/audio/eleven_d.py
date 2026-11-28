"""Barnaby's new lines for concept D (the post-credits "Four hundred, Martin?", SCRIPT.md row 18, and EP. 3's offer
re-read for the card's three steps), made by the ad's own
ElevenLabs script (video/ad/audio/eleven_ad.py: eleven_v4, voice George, stability 0.5, similarity 0.75, two seeds,
the film's pick and pacing), pointed at D's line and folders. eleven_ad.py itself is unchanged: this file only sets
its LINES and its three paths, then runs its render and choose.

  runtime/voice/.venv/Scripts/python video/ad/d/audio/eleven_d.py render   (~1 credit a character, two seeds; takes on disk skipped)
  PYTHONDONTWRITEBYTECODE=1 "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" video/ad/d/audio/eleven_d.py choose

render: .demo/review/eleven/ad_d/<id>_s<seed>.wav (+ .align.json). choose: video/ad/d/audio/voice/<id>_Barnaby.wav (the
picked take) and video/ad/d/audio/eleven_d.json (both takes, the pick, its word timings), which layout_d.py reads.
The key is read from .env inside video/v2/audio/eleven.py and never printed or passed on a command line.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT / "video" / "ad" / "audio"))
import eleven_ad as E  # noqa: E402

LINES = {"fourhundred": "Four hundred, Martin?",
         # EP. 3's offer, re-read: the real card shows three steps, and Fusion's three syllables land on them
         "offer": "That's three bikes handed back, the same steps each time. Shall I make it one?"}


def main() -> int:
    E.LINES = LINES
    E.CAND = ROOT / ".demo" / "review" / "eleven" / "ad_d"
    E.TAKES = HERE / "voice"
    E.RECORD = HERE / "eleven_d.json"
    c = sys.argv[1] if len(sys.argv) > 1 else ""
    if c == "render":
        E.cmd_render()
    elif c == "choose":
        E.cmd_choose()
        rec = json.loads(E.RECORD.read_text(encoding="utf-8"))    # eleven_ad writes the ad's own wording and take path
        rec["_about"] = ("Barnaby's new lines for concept D (video/ad/d/audio/eleven_d.py, through "
                         "video/ad/audio/eleven_ad.py): " + rec["_about"].split(": ", 1)[1])
        for k in LINES:
            if k in rec:
                rec[k]["file"] = f"video/ad/d/audio/voice/{k}_Barnaby.wav"
        E.RECORD.write_text(json.dumps(rec, indent=1, ensure_ascii=False), encoding="utf-8")
    else:
        sys.exit(__doc__)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
