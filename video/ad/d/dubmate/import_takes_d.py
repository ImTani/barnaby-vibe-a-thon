"""Bring the director's takes from concept D's DubMate pack (make_pack_d.py, "Barnaby: the ad's new lines and vocals")
back into the ad, then (a second step, after layout_d.py) give Martin's new lines their word times.

  runtime/voice/.venv/Scripts/python video/ad/d/dubmate/import_takes_d.py <DubMate "Project files" .zip or folder>
      [--dry-run] [--dest DIR]
  PYTHONDONTWRITEBYTECODE=1 "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" \
      video/ad/d/dubmate/import_takes_d.py --words [--dest DIR]

The takes. DubMate's Project files export (audio_processor.build_project_zip) has project_manifest.json -> "lines":
per line its text (the pack's caption without the "[Who]"), character, is_recorded, take_file (Raw_Takes/*.mp3: the take
as DubMate renders it, levelled, with the actor's chosen sound), offset_ms and stretch (DubMate fits a take to its
reference by up to +/-8%; 1.0 = as recorded). Each recorded line is routed by its caption (make_pack_d.LINES, VOX):
  [Martin] <one of his three lines>     -> video/ad/d/takes/<key>_Martin.wav  (proof_ask, post_order, post_checking)
  [Vocals] <a part's words> (take k)    -> video/ad/d/takes/vox_<hey|chant|whoa>_<k>.wav
as import_takes.py does the film's: DubMate's stretch undone (ffmpeg atempo 1/stretch), so a read keeps its own pace;
the offset ignored (layout_d.py places a line's speech at its slot's onset; score_d.py finds where a vocal take's sound
starts and puts it on the beat); 48 kHz mono, 24-bit. A take already there with the same name is replaced; other
takes are kept (score_d.py stacks every vox_<part>_*.wav there). --dest DIR writes under DIR instead of the repo (the
same relative paths), for a test that must not touch the real takes.

The word times (--words). layout_d.py copies a new take into video/ad/d/audio/voice/NN_Martin.wav but has no word times
for it, so the app captures spread a held line's words over its speech by their letters (their manifest's
words_spread). --words transcribes each of Martin's three takes that the clock now uses (video/ad/d/audio/voice/
manifest.json says so: run layout_d.py first) with OpenAI Whisper from DubMate Studio's runtime and its cached model
(~/.cache/whisper/base.pt, no download), matches the words to the line's (as video/v2/audio/align.py does: the script
as a prompt or none, whichever matches more; the first word starts with the voice; missed words interpolated, flagged
"~") and writes them into video/ad/d/audio/voice/words.json under D's line number. layout_d.py rewrites words.json
without them, so run --words again after every layout_d.py.

The steps after an import: video/ad/d/dubmate/README.md.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from make_pack_d import D, LINES, ROOT, VOX  # noqa: E402  (plain data: no numpy needed)

TAKE_TAG = re.compile(r"\s*\(take\s+(\d+)\)\s*$", re.IGNORECASE)


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", s.lower().replace("’", "'").replace("'", "")).strip()


def route(who: str, text: str) -> tuple[str | None, str]:
    """(the take's path relative to the repo, or None; what it is)."""
    m = TAKE_TAG.search(text)
    if m:
        words, k = norm(text[:m.start()]), int(m.group(1))
        for part, x in VOX.items():
            if words == norm(x["words"]):
                return x["take"].format(k=k), f"{part}, take {k}"
        return None, f"a take of no vocal part ({text[:40]!r})"
    for s in LINES:
        if who == s["who"] and norm(text) == norm(s["words"]):
            return s["take"], s["key"]
    return None, f"no line of the pack ({who}: {text[:40]!r})"


def import_takes(a: argparse.Namespace, dest: Path) -> int:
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
        man = json.loads(mans[0].read_text(encoding="utf-8"))
        done, skipped, seen = [], [], {}
        for e in man.get("lines", []):
            if not e.get("is_recorded") or not e.get("take_file"):
                continue
            rel, what = route(e.get("character", ""), e.get("text", ""))
            if rel is None:
                skipped.append(f"line {e.get('line_number')}: {what}")
                continue
            if rel in seen:
                skipped.append(f"line {e.get('line_number')}: {rel} again (line {seen[rel]} has it)")
                continue
            seen[rel] = e.get("line_number")
            stretch = float(e.get("stretch", 1.0) or 1.0)
            filt = ["-af", f"atempo={1 / stretch:.5f}"] if abs(stretch - 1.0) > 1e-3 else []
            if not a.dry_run:
                (dest / rel).parent.mkdir(parents=True, exist_ok=True)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(root / e["take_file"]), *filt,
                                "-ar", "48000", "-ac", "1", "-c:a", "pcm_s24le", str(dest / rel)], check=True)
            done.append(f"{rel:<44} {what:<16} {e.get('actor_name', '?')}"
                        + (f"  (DubMate stretch {stretch:.3f} undone)" if filt else ""))

    print(("would write" if a.dry_run else "wrote") + f" under {dest}: {len(done)} take(s)")
    for d in done:
        print("  " + d)
    for s in skipped:
        print("  skipped " + s)
    takes = dest / "video" / "ad" / "d" / "takes"
    have = sorted(p.name for p in takes.glob("*.wav")) if takes.exists() else []
    lines = [s["key"] for s in LINES if f"{s['key']}_Martin.wav" in have]
    print(f"in {takes.relative_to(dest) if takes.is_relative_to(dest) else takes}: Martin's lines {lines or 'none'}; "
          + "; ".join(f"{p} {sum(1 for h in have if h.startswith(f'vox_{p}_'))} takes" for p in VOX))
    print("next: video/ad/d/dubmate/README.md (layout_d.py, import_takes_d.py --words, score_d.py, the captures, "
          "the render)")
    return 0


# ── --words: Martin's word times (align.py's method), into D's words.json ───────────────────────────────────────────
def words(a: argparse.Namespace, dest: Path) -> int:
    sys.path.insert(0, str(ROOT / "video" / "v2" / "audio"))
    from align import script_words, voice_onset         # the film's aligner: its words and the voice's onset
    voice = dest / "video" / "ad" / "d" / "audio" / "voice"
    cues = json.loads((D / "cues.json").read_text(encoding="utf-8"))
    mpath = voice / "manifest.json"                     # under --dest if a test put one there, else the repo's
    mpath = mpath if mpath.exists() else D / "audio" / "voice" / "manifest.json"
    man = {e["key"]: e for e in json.loads(mpath.read_text(encoding="utf-8"))}
    todo = []
    for s in LINES:
        e, take = man.get(s["key"]), dest / s["take"]
        if not take.exists():
            print(f"  {s['key']}: no take ({s['take']})")
        elif not e or e.get("take") != s["take"] or e.get("src") != "take":
            print(f"  {s['key']}: the clock doesn't use {s['take']} yet: run video/ad/d/audio/layout_d.py first")
        else:
            n = next(v["line"] for v in cues["voice"] if v["key"] == s["key"])
            todo.append((n, s, take, e["text"]))
    if not todo:
        print("no word times to write")
        return 0

    if a.site and a.site not in sys.path:
        sys.path.insert(0, a.site)
    import torch
    import whisper                                      # DubMate Studio's ai-packages; the cached model, no download
    torch.set_num_threads(2)
    cache = Path.home() / ".cache" / "whisper" / f"{a.model}.pt"
    if not cache.exists():
        print(f"no cached model {cache}", file=sys.stderr)
        return 2
    model = whisper.load_model(a.model)

    def recognise(path: Path, prompt: str | None) -> list:
        r = model.transcribe(str(path), language="en", word_timestamps=True, initial_prompt=prompt, fp16=False)
        return [(re.sub(r"[^a-z0-9']", "", w["word"].lower().replace("’", "'")), w["start"], w["end"])
                for seg in r["segments"] for w in seg.get("words", [])
                if re.sub(r"[^a-z0-9']", "", w["word"].lower())]

    def matched(want: list, got: list) -> list:
        sm = difflib.SequenceMatcher(a=want, b=[g[0] for g in got], autojunk=False)
        times: list = [None] * len(want)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                times[blk.a + k] = (got[blk.b + k][1], got[blk.b + k][2])
        return times

    path = voice / "words.json"
    out = json.loads(path.read_text(encoding="utf-8")) if path.exists() else \
        json.loads((D / "audio" / "voice" / "words.json").read_text(encoding="utf-8"))
    for n, s, take, text in todo:
        want = script_words(text)
        passes = []
        for prompt in (text, None):
            got = recognise(take, prompt)
            times = matched(want, got)
            passes.append((sum(1 for t in times if t), prompt is not None, got, times))
        _, prompted, got, times = max(passes, key=lambda p: (p[0], p[1]))
        onset = voice_onset(take)
        if onset is not None and times and times[0] and onset < times[0][1] and abs(times[0][0] - onset) > .005:
            times[0] = (onset, times[0][1])
        elif onset is not None and times and not times[0] and (len(times) < 2 or not times[1] or onset < times[1][0]):
            nxt = next((t[0] for t in times if t), None)
            times[0] = (onset, round(min(nxt, onset + .6), 3) if nxt is not None else onset + .3)
        known = [k for k, t in enumerate(times) if t]
        row = []
        for k, w in enumerate(want):
            if times[k]:
                row.append([w, round(times[k][0], 3), round(times[k][1], 3)])
                continue
            lo = max((j for j in known if j < k), default=None)
            hi = min((j for j in known if j > k), default=None)
            t0 = times[lo][1] if lo is not None else (got[0][1] if got else 0.0)
            t1 = times[hi][0] if hi is not None else (got[-1][2] if got else t0 + 0.3)
            n_gap = (hi if hi is not None else len(want)) - (lo if lo is not None else -1) - 1
            pos = k - (lo if lo is not None else -1) - 1
            t = t0 + (t1 - t0) * pos / max(n_gap, 1)
            row.append([w + "~", round(t, 3), round(t + (t1 - t0) / max(n_gap, 1), 3)])
        out[f"{n:02d}"] = row
        miss = sum(1 for r in row if r[0].endswith("~"))
        print(f"  line {n:02d} {s['key']:<14} {len(want)} words, {miss} interpolated, "
              f"{'prompted' if prompted else 'no prompt'}, voice at {onset}: "
              + " ".join(f"{w}@{t0:.2f}" for w, t0, _t1 in row))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    print("wrote", path)
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project", nargs="?", help="DubMate's Project files export (.zip or its folder)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--dest", default=str(ROOT), help="write under this folder instead of the repo (a test)")
    ap.add_argument("--words", action="store_true", help="Martin's word times into D's words.json (after layout_d.py)")
    ap.add_argument("--model", default="base")
    ap.add_argument("--site", default="X:/Tools/DubMate Studio/ai-packages", help="where OpenAI Whisper is installed")
    a = ap.parse_args()
    dest = Path(a.dest)
    if a.words:
        return words(a, dest)
    if not a.project:
        ap.error("the export .zip (or --words)")
    return import_takes(a, dest)


if __name__ == "__main__":
    sys.exit(main())
