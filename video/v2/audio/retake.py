"""Drop a recorded take in (the director's take of line 55, Martin) and rebuild everything that hangs on it, in order,
each step in its own venv. Save the take as video/v2/audio/takes/NN_<Who>.wav (line 55: takes/55_Martin.wav; the same
mic and room as his other takes; any sample rate, mono or stereo), then:

  runtime/audio/.venv/Scripts/python video/v2/audio/retake.py

  1. video/audio/voices.py --only none   copies the take over the placeholder (voice/55_Martin.wav): src "take"
  2. video/v2/audio/layout.py             the clock: line 55 stays pinned by its speech onset (v5: at Martin's exit,
                                          marks.martin_exit, 1.6 s after his chair scrapes) and owns a fixed slot
                                          (layout.L55_SLOT, 4.4 s): nothing is placed from the line itself, so nothing
                                          else moves (its speech end follows the take; a longer take is reported)
  3. video/audio/voices.py --only none   the manifest's times from the new cue sheet
  4. video/v2/audio/subtitles.py          the captions (video/v2/film/barnaby_v5.en.srt)
  5. video/v2/audio/score_v2.py           the mix. A take gets its speaker's whole chain with no edit (score_v2.is_take):
                                          for Martin, Supertone Clear at Ambience -60 dB and Martin's match EQ (the take
                                          joins the spectrum it is fitted on), then the de-esser, the compressor, the same
                                          loudness as every line and, in scene 1, from across the room as he leaves
  6. video/v2/audio/check.py --sound-md --levels   measure; rewrite SOUND.md's tables

Then mux the new soundtrack onto the picture: node video/v2/film/render.js mux --name=barnaby_v5
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
VOICE_PY = ROOT / "runtime" / "voice" / ".venv" / "Scripts" / "python.exe"
AUDIO_PY = ROOT / "runtime" / "audio" / ".venv" / "Scripts" / "python.exe"
VOICES = [str(ROOT / "video" / "audio" / "voices.py"), "--cues", str(HERE.parent / "cues.json"), "--out",
          str(HERE / "voice"), "--takes", str(HERE / "takes"), "--only", "none"]
STEPS = [
    ("the take in place of the placeholder", VOICE_PY, VOICES),
    ("the clock (layout.py)", VOICE_PY, [str(HERE / "layout.py")]),
    ("the manifest's times", VOICE_PY, VOICES),
    ("the captions", VOICE_PY, [str(HERE / "subtitles.py")]),
    ("the mix (score_v2.py)", AUDIO_PY, [str(HERE / "score_v2.py")]),
    ("the measurements and SOUND.md", AUDIO_PY, [str(HERE / "check.py"), "--sound-md", "--levels"]),
]


def sources() -> dict[str, str]:
    man = json.loads((HERE / "voice" / "manifest.json").read_text(encoding="utf-8"))
    return {Path(m["file"]).name: m.get("src", "?") for m in man}


def main() -> int:
    before = sources()
    waiting = [f for f, s in before.items() if s != "take" and not (HERE / "takes" / f).exists()]
    new = [f for f, s in before.items() if s != "take" and (HERE / "takes" / f).exists()]
    print("new takes: " + (", ".join(new) or "none") + "; still placeholders: " + (", ".join(waiting) or "none"))
    for i, (what, py, args) in enumerate(STEPS, 1):
        print(f"\n== {i}/{len(STEPS)} {what}", flush=True)
        r = subprocess.run([str(py), *args], cwd=ROOT)
        if r.returncode and not (args[-1] == "--levels" and r.returncode == 1):     # check.py: 1 = CHECK, still written
            print(f"step {i} failed ({r.returncode}): stopped")
            return r.returncode
    after = sources()
    print("\n" + ", ".join(f"{f}: {before[f]} -> {after.get(f)}" for f in new) if new else "\nno new takes")
    print("then: node video/v2/film/render.js mux --name=barnaby_v5")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
