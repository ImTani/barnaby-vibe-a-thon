"""Word timings for every voice line (generated or a recorded take), so the film's marks can sit on the words.

  runtime/voice/.venv/Scripts/python video/v2/audio/align.py [--model small.en] [--only Martin]

Transcribes each file in video/v2/audio/voice/manifest.json with faster-whisper (word timestamps), matches the
recognised words to the script's words for that line (difflib, normalised), and writes
video/v2/audio/voice/words.json:  { "NN": [[word, start_s, end_s], ...] }  times relative to the file's start.
Script words that weren't recognised get times interpolated from their neighbours (flagged "~").

layout.py reads words.json through Timeline.word(n, "five") (falls back to its own offsets when a line has no
timings), so a click lands on "five" and the tab-five page appears with it, whoever reads the line.

Backends (no downloads): OpenAI Whisper from DubMate Studio's own runtime and its cached model (~/.cache/whisper/
base.pt), the default on this machine:
  PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="X:/Tools/DubMate Studio/ai-packages"       "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" video/v2/audio/align.py
or faster-whisper (runtime/voice/.venv) with a model in models/hf: --backend faster --model small.en.

v5 (the live words in the composer show each word on its own start, so the starts must sit on the voice):
  --lines 5,13,34   re-align just those lines; every other line in words.json is kept exactly as it is.
  The script as Whisper's prompt can send it into a loop ("I'm not sure if you can see it..." over a whole take, every
  later word piled at the end): when the prompted pass matches fewer of the script's words than a pass without the
  prompt, the unprompted one is kept (--prompt script|none|auto, default auto).
  Whisper pins a take's first word at 0.0, starts it late or misses it (an ad-lib such as "Alright," or "Mm-hmm."),
  so the first word's start is the take's own voice onset: the first 5 ms step whose 20 ms RMS is within 30 dB of the take's peak
  (breaths and room tone sit lower), as long as that is before the word's end.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
VOICE = HERE / "voice"
MODELS = ROOT / "models" / "hf"


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))


def script_words(text: str) -> list[str]:
    return [w for w in (norm(t) for t in re.split(r"[\s—–-]+", text)) if w]


def voice_onset(path: Path, below_peak_db: float = 30.0) -> float | None:
    """Seconds into the file where the voice starts: the first 5 ms step whose 20 ms RMS is within `below_peak_db`
    of the file's loudest (a breath or the room sits lower). None if the file can't be read."""
    import wave
    import numpy as np
    try:
        with wave.open(str(path)) as w:
            sr, sw, ch, raw = w.getframerate(), w.getsampwidth(), w.getnchannels(), w.readframes(w.getnframes())
    except (wave.Error, OSError):
        return None
    if sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3).astype(np.int32)
        x = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16)
        x = np.where(x >= 1 << 23, x - (1 << 24), x).astype(np.float64)
    elif sw in (2, 4):
        x = np.frombuffer(raw, dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float64)
    else:
        return None
    if ch > 1:
        x = x.reshape(-1, ch).mean(axis=1)
    hop, win = max(1, int(sr * .005)), max(1, int(sr * .02))
    if len(x) <= win:
        return None
    rms = np.sqrt(np.convolve(x * x, np.ones(win) / win, mode="valid")[::hop])
    db = 20 * np.log10(rms + 1e-12)
    over = np.nonzero(db > db.max() - below_peak_db)[0]
    return round(float(over[0]) * hop / sr, 3) if len(over) else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--backend", default="openai", choices=["openai", "faster"])
    ap.add_argument("--model", default="base")
    ap.add_argument("--site", default="X:/Tools/DubMate Studio/ai-packages", help="where OpenAI Whisper is installed")
    ap.add_argument("--only", default="")
    ap.add_argument("--lines", default="", help="re-align only these lines (e.g. 5,13,34); the rest are kept as they are")
    ap.add_argument("--prompt", default="auto", choices=["auto", "script", "none"],
                    help="the script as Whisper's prompt: auto keeps whichever pass matches more of the script's words")
    a = ap.parse_args()
    lines = {int(x) for x in a.lines.replace(" ", "").split(",") if x}
    man = json.loads((VOICE / "manifest.json").read_text(encoding="utf-8"))
    out_path = VOICE / "words.json"
    words = json.loads(out_path.read_text(encoding="utf-8")) if out_path.exists() else {}

    if a.backend == "openai":
        if a.site and a.site not in sys.path:
            sys.path.insert(0, a.site)
        import whisper  # DubMate Studio's ai-packages; loads ~/.cache/whisper/<model>.pt, no download
        cache = Path.home() / ".cache" / "whisper" / f"{a.model}.pt"
        if not cache.exists():
            print(f"no cached model {cache}", file=sys.stderr)
            return 2
        omodel = whisper.load_model(a.model)

        def recognise(path, prompt):
            r = omodel.transcribe(str(path), language="en", word_timestamps=True, initial_prompt=prompt, fp16=False)
            return [(norm(w["word"]), w["start"], w["end"]) for s in r["segments"] for w in s.get("words", [])
                    if norm(w["word"])]
    else:
        from faster_whisper import WhisperModel  # runtime/voice/.venv
        model_dir = MODELS / f"faster-whisper-{a.model}"
        if not (model_dir / "model.bin").exists():
            print(f"no model at {model_dir}", file=sys.stderr)
            return 2
        fmodel = WhisperModel(str(model_dir), device="cpu", compute_type="int8")

        def recognise(path, prompt):
            segs, _ = fmodel.transcribe(str(path), language="en", word_timestamps=True, beam_size=5,
                                        initial_prompt=prompt, vad_filter=False)
            return [(norm(w.word), w.start, w.end) for s in segs for w in (s.words or []) if norm(w.word)]

    def matched(want, got):
        """The script's words with the recognised times that match them, in order (None where nothing matched)."""
        sm = difflib.SequenceMatcher(a=want, b=[g[0] for g in got], autojunk=False)
        times: list = [None] * len(want)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size):
                times[blk.a + k] = (got[blk.b + k][1], got[blk.b + k][2])
        return times

    for i, m in enumerate(man, 1):
        if a.only and m["who"] != a.only:
            continue
        if lines and i not in lines:
            continue
        if any(r and r[0] == "_src" for r in words.get(f"{i:02d}", [])):
            continue                                  # timings straight from ElevenLabs' alignment (choose_eleven.py)
        path = HERE / m["file"]
        want = script_words(m["text"])
        passes = []
        for prompt in ([m["text"]] if a.prompt == "script" else [None] if a.prompt == "none" else [m["text"], None]):
            got = recognise(path, prompt)
            times = matched(want, got)
            passes.append((sum(1 for t in times if t), prompt is not None, got, times))
        _, prompted, got, times = max(passes, key=lambda p: (p[0], p[1]))   # the most words matched; the prompt on a tie
        onset = voice_onset(path)
        if onset is not None and times and times[0] and onset < times[0][1] and abs(times[0][0] - onset) > .005:
            times[0] = (onset, times[0][1])           # Whisper pins the first word at 0.0 (or late): it starts with the voice
        elif onset is not None and times and not times[0] and (len(times) < 2 or not times[1] or onset < times[1][0]):
            nxt = next((t[0] for t in times if t), None)
            times[0] = (onset, round(min(nxt, onset + .6), 3) if nxt is not None else onset + .3)   # a first word Whisper missed
        # fill gaps by interpolation between known neighbours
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
            s = t0 + (t1 - t0) * pos / max(n_gap, 1)
            row.append([w + "~", round(s, 3), round(s + (t1 - t0) / max(n_gap, 1), 3)])
        words[f"{i:02d}"] = row
        miss = sum(1 for r in row if r[0].endswith("~"))
        print(f"{i:02d} {m['who']:8} {len(want):2d} words, {miss} interpolated, {'prompted' if prompted else 'no prompt'}, "
              f"voice at {onset}  | {m['text'][:60]}")
    out_path.write_text(json.dumps(words, ensure_ascii=False, indent=1), encoding="utf-8")
    print("wrote", out_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
