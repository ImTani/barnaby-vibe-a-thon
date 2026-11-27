"""The product ad's voice set: every line of the beat sheet (video/ad/AD_PLAN.md) from its source, as one numbered list.

  runtime/voice/.venv/Scripts/python video/ad/audio/voices_ad.py

Sources (LINES below):
- the film's real takes (video/v2/audio/voice/NN_<Who>.wav, the cast's DubMate takes and Barnaby's adopted ElevenLabs
  takes), whole, or cut where the plan and the director say so: Theo's line 5 from "I wrote it...", Barnaby's line 40
  to "Guilty." and Barnaby's line 33 trimmed to "Done. It only reads, and all of Theo's checks still pass. Shall I add
  it?" (the director, 27 Nov: the picture already says the rest). Every cut point is read on the take's own energy, in
  the silence between words (no breath is cut), with a short fade; a splice joins two silences;
- Barnaby's two new lines (eleven_ad.py: video/ad/takes/greet_Barnaby.wav, unlock_Barnaby.wav);
- Martin's ad line: the director's DubMate take video/ad/takes/ad_Martin.wav when it exists (src "take": it gets
  Martin's whole chain in the mix), else a Kokoro placeholder in Martin's film settings (video/audio/voices.py: bm_fable,
  his pace 148 wpm from the film's cue sheet, measured and corrected) (src "tts"). The clock gives the line a fixed slot
  (layout_ad.py: AD_SLOT): a take moves nothing else.

Writes video/ad/audio/voice/NN_<Who>.wav (the raw lines; the mix applies the film's chain), voice/manifest.json (each
line's source, the film line and cut it comes from, its length, rate) and voice/words.json (word timings in seconds
into each ad file: the film's words.json shifted by the cut, or the ElevenLabs alignment for the new lines). Then
layout_ad.py places them (and writes each line's t and speech back into the manifest).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
AD = HERE.parent
ROOT = AD.parents[1]
FILM = ROOT / "video" / "v2"
FILM_VOICE = FILM / "audio" / "voice"
OUT = HERE / "voice"
TAKES = AD / "takes"
sys.path.insert(0, str(FILM))
from speech_probe import active_span, load, rate  # noqa: E402

AD_TAKE = TAKES / "ad_Martin.wav"      # video/v2/dubmate/import_takes.py routes the director's take here
AD_TEXT = "I fix bikes. I don't do computers."

# (who, source). source: ("film", film line, segments) with segments = [(from s, to s or None), ...] kept from the film
# take, or None for the whole take; ("eleven", id); ("martin_ad",). The cut points: line 5's "I" starts at 3.78 s after
# a breath (3.41-3.77, under -31 dB) and the silence after "system" (3.23-3.40, -50 to -89 dB): the file starts at 3.62,
# faded in over 60 ms. Line 40's "Guilty." has decayed under -45 dB by 1.12 s and "Dev" starts at 1.32: the file ends at
# 1.26, faded out from 1.10. Line 33: "Done." has decayed to -73 dB by 0.52 s and "It adds" starts at 0.93; "them" has
# decayed to -72 dB by 4.65 and "It only" starts at 4.93 (both pauses digital silence, -75 dB, no breath): 0-0.72 joins
# 4.72-end, so the pause after "Done." is 0.41 s, the take's own.
LINES = [
    ("Theo", ("film", 5, [(3.62, None)])),       # 1  hook: "I wrote it when I was fourteen, so be kind. Look after them for me."
    ("Martin", ("martin_ad",)),                # 2  Martin's world: "I fix bikes. I don't do computers."
    ("Martin", ("film", 9, None)),             # 3  greeting: "Right. Barnaby, is it?"
    ("Barnaby", ("eleven", "greet")),          # 4  "Good morning, Martin. Leave the computer to me."
    ("Martin", ("film", 11, None)),            # 5  ASK
    ("Barnaby", ("film", 12, None)),           # 6
    ("Martin", ("film", 13, None)),            # 7  UNLOCK: "Alright, order ten from Madison, then."
    ("Barnaby", ("eleven", "unlock")),         # 8  "Theo built the system a way to order. I'd need the key. Shall I?"
    ("Martin", ("film", 15, None)),            # 9  "Go right ahead." (on the click)
    ("Barnaby", ("film", 16, None)),           # 10 the order card
    ("Martin", ("film", 17, None)),            # 11 "Yes."
    ("Martin", ("film", 18, None)),            # 12 COMPOSE: "Barnaby - Sofia's bike's done."
    ("Martin", ("film", 21, None)),            # 13 "Kwame's."
    ("Martin", ("film", 22, None)),            # 14 "And Jana's."
    ("Barnaby", ("film", 23, None)),           # 15 "That's three bikes handed back..."
    ("Martin", ("film", 24, None)),            # 16 "Can you?"
    ("Barnaby", ("film", 25, None)),           # 17 "Give me a moment."
    ("Martin", ("film", 26, None)),            # 18 "Tom's Brompton."
    ("Barnaby", ("film", 27, None)),           # 19 "Tom's been texted, and it's marked ready." (over the phone)
    ("Martin", ("film", 28, None)),            # 20 BUILD: "Okay, who's got too much on this week?"
    ("Barnaby", ("film", 29, None)),           # 21
    ("Barnaby", ("film", 30, None)),           # 22 "I could write it, if you like."
    ("Barnaby", ("film", 32, None)),           # 23 "With your say-so..." (the "You can do that?" exchange is cut)
    ("Barnaby", ("film", 33, [(0.0, .72), (4.72, None)])),   # 24 "Done. It only reads, ... Shall I add it?"
    ("Martin", ("film", 34, None)),            # 25 "Mm-hmm. Add it."
    ("Barnaby", ("film", 35, None)),           # 26 "That one needs your click, Martin..."
    ("Martin", ("film", 36, None)),            # 27 "Ah... fussy."
    ("Barnaby", ("film", 37, None)),           # 28 "Dev's carrying thirty-one hours..."
    ("Martin", ("film", 38, None)),            # 29 "Good idea."
    ("Priya", ("film", 39, None)),             # 30 Proof: "So you're why I've got two wheel builds on my first day?"
    ("Barnaby", ("film", 40, [(0.0, 1.26)])),  # 31 "Guilty."
]
FADE_IN, FADE_OUT, JOIN = .06, .16, .01        # at a cut (line 5's start; line 40's end: from 1.10 to 1.26); a splice
TEXT = {5: "I wrote it when I was fourteen, so be kind. Look after them for me.", 40: "Guilty.",
        33: "Done. It only reads, and all of Theo's checks still pass. Shall I add it?"}


def apply_segments(x: np.ndarray, sr: int, segs) -> np.ndarray:
    """The kept segments of a take, joined: a fade in where the first starts after 0, a fade out where the last ends
    before the take does, a 10 ms fade either side of a splice (both sides are silence). Used for the raw ad file here
    and on the processed line in the mix (score_ad.py), so the two cut alike."""
    parts = []
    for i, (a, b) in enumerate(segs):
        y = x[int(a * sr): len(x) if b is None else int(b * sr)].astype(np.float32).copy()
        if i == 0 and a > 0:
            f = int(FADE_IN * sr)
            y[:f] *= np.linspace(0, 1, f) ** 2
        if i == len(segs) - 1 and b is not None and b < len(x) / sr - 1e-3:
            f = int(FADE_OUT * sr)
            y[-f:] *= np.linspace(1, 0, f) ** 2
        f = int(JOIN * sr)
        if i > 0:
            y[:f] *= np.linspace(0, 1, f)
        if i < len(segs) - 1:
            y[-f:] *= np.linspace(1, 0, f)
        parts.append(y)
    return np.concatenate(parts)


def kept_words(rows, segs) -> list:
    """The film line's word timings that fall inside the kept segments, in seconds into the ad file."""
    out, off = [], 0.0
    for a, b in segs:
        bb = 1e9 if b is None else b
        out += [[w, round(s - a + off, 3), round(t - a + off, 3)] for w, s, t in rows if s >= a - 1e-6 and t <= bb + .05]
        off += bb - a
    return out


def martin_placeholder(dest: Path) -> dict:
    """Kokoro in Martin's film settings (video/audio/voices.py: his voice and pace from the film's cue sheet), measured
    and corrected to the target rate as the film's placeholders were."""
    sys.path.insert(0, str(ROOT / "video" / "audio"))
    import voices                                     # video/audio/voices.py (Kokoro: voice/tts.py)
    film = json.loads((FILM / "cues.json").read_text(encoding="utf-8"))
    voices.PACE.update(film.get("pace_wpm", {}))
    line = {"who": "Martin", "pace": "dry", "text": AD_TEXT}
    target = voices.target_wpm(line)
    pace = voices.PACE["Martin"] * voices.SITUATION["dry"]
    sp, m, spd, tries = voices.fit(AD_TEXT, film["voices"]["Martin"], target, 1.0,
                                   min(1.2, max(0.8, voices.REF_WPM / pace)))
    voices.save(dest, sp.audio, sp.sr)
    print(f"  Martin's ad line: Kokoro {film['voices']['Martin']}, target {target:.0f} wpm, got {m['wpm']:.0f} "
          f"at speed {spd:.3f} ({tries})")
    return {"target_wpm": round(target), "speed": round(spd, 3), "voice": film["voices"]["Martin"]}


def main() -> int:
    film_cues = json.loads((FILM / "cues.json").read_text(encoding="utf-8"))
    film_man = json.loads((FILM_VOICE / "manifest.json").read_text(encoding="utf-8"))
    film_words = json.loads((FILM_VOICE / "words.json").read_text(encoding="utf-8"))
    eleven = json.loads((HERE / "eleven_ad.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    man, words = [], {}
    for n, (who, src) in enumerate(LINES, 1):
        name = f"{n:02d}_{who}.wav"
        dest = OUT / name
        e = {"n": n, "who": who}
        if src[0] == "film":
            k, segs = src[1], src[2]
            fl = film_cues["voice"][k - 1]
            assert fl["who"] == who, (n, k, fl["who"])
            x, sr = sf.read(FILM_VOICE / Path(film_man[k - 1]["file"]).name, dtype="float32", always_2d=True)
            x = x.mean(1)
            y = x if segs is None else apply_segments(x, sr, segs)
            sf.write(dest, y, sr, subtype="PCM_24")
            rows = [r for r in film_words.get(f"{k:02d}", []) if not str(r[0]).startswith("_")]
            ws = rows if segs is None else kept_words(rows, segs)
            e.update(text=TEXT.get(k, fl["text"]), pace=fl.get("pace", "neutral"), src="take", film_line=k,
                     film_file=f"video/v2/audio/voice/{Path(film_man[k - 1]['file']).name}",
                     segments=None if segs is None else [[a, b] for a, b in segs])
        elif src[0] == "eleven":
            r = eleven[src[1]]
            x, sr = sf.read(AD / "takes" / f"{src[1]}_Barnaby.wav", dtype="float32", always_2d=True)
            sf.write(dest, x.mean(1), sr, subtype="PCM_24")
            ws = r["words"]
            e.update(text=r["text"], pace="neutral", src="take", eleven=src[1], eleven_seed=r["pick"],
                     eleven_tempo=r["tempo"])
        else:
            if AD_TAKE.exists():
                x, sr = sf.read(AD_TAKE, dtype="float32", always_2d=True)
                sf.write(dest, x.mean(1), sr, subtype="PCM_24")
                e.update(src="take", take="video/ad/takes/ad_Martin.wav")
                print(f"  Martin's ad line: the director's take ({AD_TAKE.name})")
            else:
                e.update(src="tts", **martin_placeholder(dest))
            e.update(text=AD_TEXT, pace="dry")
            ws = []                                   # (no word timings: nothing is placed on its words)
        y, sr = load(dest)
        s0, s1 = active_span(y, sr)
        m = rate(y, sr, e["text"])
        e.update(file=f"voice/{name}", dur=round(len(y) / sr, 3), span=[round(s0, 3), round(s1, 3)],
                 wpm=round(m["wpm"]), sps=round(m["sps"], 2))
        man.append(e)
        if ws:
            words[f"{n:02d}"] = ws
        print(f"{n:2d} {who:8} {e['src']:5} {e['dur']:5.2f} s, speech {s0:5.2f}-{s1:5.2f} ({s1 - s0:4.2f} s, "
              f"{m['wpm']:3.0f} wpm)  {e['text'][:60]}")
    (OUT / "manifest.json").write_text(json.dumps(man, indent=1, ensure_ascii=False), encoding="utf-8")
    (OUT / "words.json").write_text(json.dumps(words, indent=1, ensure_ascii=False), encoding="utf-8")
    tot = sum(e["span"][1] - e["span"][0] for e in man)
    print(f"{len(man)} lines, {tot:.1f} s of speech -> {OUT / 'manifest.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
