"""Barnaby's two new lines for the product ad, made exactly as the film's Barnaby was (video/v2/audio/eleven.py: ElevenLabs
eleven_v4, the voice "George", stability 0.5, similarity 0.75, language en, character timestamps), two seeds each;
then the film's choice (choose_eleven.py: Whisper base with no prompt, score = 10 x WER + 10 x tags spoken +
|pace - 185 wpm| / 185) and the film's adoption (adopt_v4.py: a line of 4+ words under 175 wpm brought toward 180, at
most +10 %; over 200 wpm eased toward 190, at most -8 %; ffmpeg atempo, pitch kept; the word timings scaled with it).

  runtime/voice/.venv/Scripts/python video/ad/audio/eleven_ad.py render       (~240 credits; takes on disk are skipped)
  PYTHONDONTWRITEBYTECODE=1 "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" video/ad/audio/eleven_ad.py choose

render: .demo/review/eleven/ad/<id>_s<seed>.wav (+ .align.json). choose: video/ad/takes/<id>_Barnaby.wav (the picked take,
paced) and video/ad/audio/eleven_ad.json (both takes per line: transcript, errors, pace, score; the pick, its tempo and
its word timings, which voices_ad.py reads). The key is read from .env by eleven.py and never printed.
"""
from __future__ import annotations

import difflib
import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
FILM_AUDIO = ROOT / "video" / "v2" / "audio"
sys.path.insert(0, str(FILM_AUDIO))

GEORGE = "JBFqnCBsd6RMkjVDRZzb"          # the film's Barnaby (.demo/review/eleven/audition_<id>, README: voice "George")
MODEL = "eleven_v4"                      # as eleven.py cmd_passages / adopt_v4.py (the film's adopted takes)
SEEDS = (4404, 5505)                     # two takes per line (the film's re-render seeds)
LINES = {                                # the cue text, as spoken (no tags: punctuation carries the read, as barnaby_v4)
    "greet": "Good morning, Martin. Leave the computer to me.",
    "unlock": "Theo built the system a way to order. I'd need the key. Shall I?",
}
CAND = ROOT / ".demo" / "review" / "eleven" / "ad"
TAKES = HERE.parent / "takes"
RECORD = HERE / "eleven_ad.json"


def credits() -> str:
    """The account's characters used this period (read-only; the key stays inside eleven.py's header)."""
    import eleven
    import requests
    r = requests.get(f"{eleven.API}/v1/user/subscription", headers={"xi-api-key": eleven.key()}, timeout=60)
    if r.status_code != 200:
        return f"(subscription not readable: {r.status_code})"
    j = r.json()
    return f"{j.get('character_count')} of {j.get('character_limit')} characters used this period"


def cmd_render() -> None:
    import eleven
    todo = [(k, s) for k in LINES for s in SEEDS if not (CAND / f"{k}_s{s}.wav").exists()]
    cost = sum(len(LINES[k]) for k, _ in todo)
    print(f"render: {len(todo)} takes, about {cost} credits ({MODEL}, voice {GEORGE}, {eleven.SETTINGS})")
    if not todo:
        return
    print("before:", credits())
    CAND.mkdir(parents=True, exist_ok=True)
    for k, s in todo:
        dest = CAND / f"{k}_s{s}.wav"
        al = eleven.tts(GEORGE, LINES[k], dest, seed=s, model=MODEL)
        print("wrote", dest.name, "(timestamps)" if al else "(no timestamps)")
    print("after: ", credits())


def cmd_choose() -> None:
    sys.path.insert(0, "X:/Tools/DubMate Studio/ai-packages")
    import choose_eleven as ce          # the film's helpers: words_of, number_words, load_wav, active_span, word_times
    import whisper
    model = whisper.load_model("base")
    TAKES.mkdir(parents=True, exist_ok=True)
    rec = {"_about": "Barnaby's new lines for the ad (eleven_ad.py): ElevenLabs " + MODEL + ", voice George (" + GEORGE +
                     "), stability 0.5, similarity 0.75; two seeds each; picked by the film's score (choose_eleven.py) "
                     "and paced as adopt_v4.py. Word times are seconds into the adopted take."}
    for k, text in LINES.items():
        want = ce.words_of(text)
        rows = []
        for s in SEEDS:
            f = CAND / f"{k}_s{s}.wav"
            if not f.exists():
                continue
            got = ce.number_words(ce.words_of(model.transcribe(str(f), language="en", fp16=False)["text"]))
            wer = 1 - difflib.SequenceMatcher(a=want, b=got, autojunk=False).ratio()
            x, sr = ce.load_wav(f)
            span = ce.active_span(x, sr)
            wpm = len(want) / span * 60 if span else 0.0
            score = 10 * wer + 0 + abs(wpm - ce.TARGET) / ce.TARGET          # no tags in these lines: none can leak
            rows.append({"seed": s, "file": f.name, "transcript": " ".join(got), "wer": round(wer, 3), "tags_spoken": 0,
                         "speech_s": round(span, 2), "wpm": round(wpm, 1), "score": round(score, 3)})
        if not rows:
            print(k, "no takes")
            continue
        best = min(rows, key=lambda r: r["score"])
        wpm, n = best["wpm"], len(want)
        tempo = 1.0
        if n >= 4 and wpm < 175:
            tempo = min(1.10, 180 / wpm)
        elif n >= 4 and wpm > 200:
            tempo = max(0.92, 190 / wpm)
        src = CAND / best["file"]
        dest = TAKES / f"{k}_Barnaby.wav"
        if abs(tempo - 1) > 1e-3:
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(src), "-af", f"atempo={tempo:.4f}",
                            "-ar", "48000", "-ac", "1", "-c:a", "pcm_s24le", str(dest)], check=True)
        else:
            shutil.copy(src, dest)
        al = json.loads(src.with_suffix(".align.json").read_text(encoding="utf-8"))
        words = [[w, round(a / tempo, 3), round(b / tempo, 3)] for w, a, b in ce.word_times(al, text)]
        rec[k] = {"text": text, "takes": rows, "pick": best["seed"], "tempo": round(tempo, 4),
                  "file": f"video/ad/takes/{k}_Barnaby.wav", "words": words}
        for r in rows:
            print(f"{k} s{r['seed']}: '{r['transcript']}' wer {r['wer']:.2f} {r['wpm']:.0f} wpm score {r['score']:.3f}"
                  + ("  <- pick" if r is best else ""))
        print(f"   -> {dest.name} x{tempo:.3f} ({wpm:.0f} -> {wpm * tempo:.0f} wpm)"
              + ("   <- CHECK" if best["wer"] > .15 else ""))
    RECORD.write_text(json.dumps(rec, indent=1, ensure_ascii=False), encoding="utf-8")
    print("wrote", RECORD)


if __name__ == "__main__":
    c = sys.argv[1] if len(sys.argv) > 1 else ""
    if c == "render":
        cmd_render()
    elif c == "choose":
        cmd_choose()
    elif c == "credits":
        print(credits())
    else:
        sys.exit(__doc__)
