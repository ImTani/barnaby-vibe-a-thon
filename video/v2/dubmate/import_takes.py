"""Bring takes recorded in DubMate back into the film. The takes drive the timing: the film is re-laid around them.

  runtime/voice/.venv/Scripts/python video/v2/dubmate/import_takes.py <DubMate "Project files" .zip or folder>
      [--dry-run] [--dest DIR]

DubMate's Project files export (audio_processor.build_project_zip) has project_manifest.json -> "lines": per line
the text, character, is_recorded, take_file (Raw_Takes/*.mp3: the take as DubMate renders it, trimmed and levelled
with the actor's chosen sound), offset_ms and stretch (DubMate fits a take to the pack's reference line by up to
+/-8%; 1.0 = as recorded).

For each recorded line (never Barnaby: his voice is ElevenLabs/generated):
  - matched to its film line by character + text (normalised), so the pack's old timing doesn't matter, and written
    to video/v2/audio/takes/NN_<Who>.wav;
  - or, a line of the Martin pack (make_pack.py --lines, "Barnaby: Martin's new lines"; make_pack.NEW_LINES) that is
    not a film line, matched by its caption (or its words alone) and written where NEW_LINES says:
      line 55 is a film line:         video/v2/audio/takes/55_Martin.wav   (then retake.py drops it in, see below)
      the breath at dusk ("Right."):  video/v2/audio/takes/lull_Martin.wav (not wired into the mix, see below)
      the product ad's line:          video/ad/takes/ad_Martin.wav
  - DubMate's stretch undone (ffmpeg atempo 1/stretch), so the read keeps the actor's own pace;
  - written as 48 kHz mono, 24-bit.
The offset is ignored: the film is re-timed to the takes. --dest DIR writes under DIR instead of the repo (the same
relative paths), for a test that must not touch the real takes.

After a full-cast pack, re-time everything (in order):
  runtime/voice/.venv/Scripts/python video/audio/voices.py --cues video/v2/cues.json --out video/v2/audio/voice \
      --takes video/v2/audio/takes --only none            # copies takes in, refreshes the manifest
  PYTHONDONTWRITEBYTECODE=1 "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" video/v2/audio/align.py
  runtime/voice/.venv/Scripts/python video/v2/audio/layout.py   # re-lays the film around the real reads
  (voices.py --only none again to refresh the manifest's times), then the sound mix, then the film render.

After the Martin pack, line 55 alone moves nothing else (its onset is pinned, its slot fixed):
  runtime/audio/.venv/Scripts/python video/v2/audio/retake.py
  node video/v2/film/render.js mux --name=barnaby_v5

takes/lull_Martin.wav is not a film line: voices.py only copies takes named NN_<Who>.wav, so the mix is unchanged until
someone wires it. How the mix would use it (score_v2.py, if the chair creak alone doesn't read): one more dialogue
event outside the manifest, the take's start at marks.lull_chair (231.46 s, Martin sits) so "Right." lands before
marks.lamp_on (232.26 s); through Martin's take chain (high-pass, Supertone Clear, his match EQ, the de-esser, the
compressor) but held a few dB under VOICE_LEVEL rather than levelled up to it (a breath and a quiet word), close (not
off-screen: he is in the shot); and the lull's chair one-shot (cues sfx "chair" at lull_chair, foley.chair) loses its
own breath out (the `br` layer, 0.45 s in) so there is one breath, his.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from make_pack import NEW_LINES              # the Martin pack's lines: their captions and where their takes go

HERE = Path(__file__).resolve().parent
V2 = HERE.parent
ROOT = V2.parents[1]
CUES = json.loads((V2 / "cues.json").read_text(encoding="utf-8"))
TAKES = Path("video/v2/audio/takes")         # relative to the repo (or --dest)


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", s.lower().replace("’", "'").replace("'", "")).strip()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("project")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--dest", default=str(ROOT), help="write under this folder instead of the repo (a test)")
    a = ap.parse_args()
    dest = Path(a.dest)
    film = {(v["who"], norm(v["text"])): n for n, v in enumerate(CUES["voice"], 1)}
    extra = {(s["who"], norm(k)): s for s in NEW_LINES if not s["line"] for k in (s["caption"], s["words"])}

    with tempfile.TemporaryDirectory() as td:
        src = Path(a.project)
        if src.suffix.lower() == ".zip":
            with zipfile.ZipFile(src) as z:
                z.extractall(td)
            src = Path(td)
        mans = list(src.rglob("project_manifest.json"))
        if not mans:
            print("no project_manifest.json found: is this DubMate's Project files export?", file=sys.stderr)
            return 1
        root = mans[0].parent
        lines = json.loads(mans[0].read_text(encoding="utf-8")).get("lines", [])
        done, skipped = [], []
        for e in lines:
            if not e.get("is_recorded") or not e.get("take_file"):
                continue
            who, text = e.get("character", ""), e.get("text", "")
            if who == "Barnaby":
                skipped.append(f"line {e.get('line_number')}: Barnaby stays ElevenLabs/generated")
                continue
            n = film.get((who, norm(text)))
            if n is not None:
                rel = TAKES / f"{n:02d}_{who}.wav"
            elif (who, norm(text)) in extra:
                rel = Path(extra[(who, norm(text))]["take"])
            else:
                skipped.append(f"line {e.get('line_number')} ({who}: {text[:40]!r}): no film line with that text")
                continue
            stretch = float(e.get("stretch", 1.0) or 1.0)
            filt = ["-af", f"atempo={1 / stretch:.5f}"] if abs(stretch - 1.0) > 1e-3 else []
            if not a.dry_run:
                (dest / rel).parent.mkdir(parents=True, exist_ok=True)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(root / e["take_file"]), *filt,
                                "-ar", "48000", "-ac", "1", "-c:a", "pcm_s24le", str(dest / rel)], check=True)
            done.append(f"{rel.as_posix()}  {e.get('actor_name', '?')}"
                        + (f"  (DubMate stretch {stretch:.3f} undone)" if filt else ""))

    print(("would write" if a.dry_run else "wrote") + f" under {dest}: {len(done)} take(s)")
    for d in done:
        print("  " + d)
    for s in skipped:
        print("  skipped " + s)
    missing = sorted({v["who"] for v in CUES["voice"]} - {"Barnaby"})
    takes = dest / TAKES
    have = {p.stem.split("_", 1)[1] for p in takes.glob("*_*.wav")} if takes.exists() else set()
    print("characters with takes so far:", sorted(have & set(missing)) or "none")
    return 0


if __name__ == "__main__":
    sys.exit(main())
