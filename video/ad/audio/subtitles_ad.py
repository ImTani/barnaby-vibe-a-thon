"""The product ad's captions: every spoken line, named by speaker as the film's SRT does (video/v2/audio/subtitles.py),
timed to the words (AD_PLAN: large, bottom third, one or two lines, timed to words.json).

  runtime/voice/.venv/Scripts/python video/ad/audio/subtitles_ad.py   -> video/ad/barnaby_ad.en.srt

layout_ad.py calls captions() and writes the result into video/ad/cues.json -> captions (the scenes draw them on the
clock); this script writes the SRT from the cue sheet. A line longer than one caption (two lines of about 42
characters) is split at its sentences, then at the most even comma or dash, never inside a word; each caption shows from its
first word (the line's speech onset for the first) to 0.35 s after its last word, at least 1.0 s, never overlapping
the next. Lines whose word timings don't match their text (a short line, a take without words) are one caption.
"""
from __future__ import annotations

import json
import re
import textwrap
from pathlib import Path

HERE = Path(__file__).resolve().parent
AD = HERE.parent
CUES = AD / "cues.json"
WORDS = HERE / "voice" / "words.json"
SRT = AD / "barnaby_ad.en.srt"
WIDTH, MAXLEN, TAIL, MIN_ON = 42, 80, .35, 1.0


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))


def nwords(tok: str) -> int:
    return len([w for w in re.split(r"[—–-]+", tok) if norm(w)])


def split_tokens(toks: list[str]) -> list[list[int]]:
    """Token index groups, each at most MAXLEN characters: sentences packed greedily; a long sentence split at a comma
    or a dash, then between words."""
    ln = lambda ix: len(" ".join(toks[i] for i in ix))
    sents, cur = [], []
    for i, t in enumerate(toks):
        cur.append(i)
        if re.search(r"[.?!…]$", t):
            sents.append(cur)
            cur = []
    if cur:
        sents.append(cur)
    pieces = []
    for s in sents:
        while ln(s) > MAXLEN:
            cut = [j for j in range(1, len(s)) if re.search(r"[,—–;:]$", toks[s[j - 1]]) or toks[s[j]] in "—–"]
            cut = [j for j in cut if ln(s[:j]) <= MAXLEN] or [max(j for j in range(1, len(s)) if ln(s[:j]) <= MAXLEN)]
            j = min(cut, key=lambda j: abs(ln(s[:j]) - ln(s) / 2))      # the most even break
            pieces.append(s[:j])
            s = s[j:]
        pieces.append(s)
    out = []
    for p in pieces:
        if out and ln(out[-1] + p) <= MAXLEN:
            out[-1] = out[-1] + p
        else:
            out.append(p)
    return out


def captions(voice: list[dict], words: dict) -> list[dict]:
    rows = []
    for v in sorted(voice, key=lambda v: v["speech"][0]):
        toks = v["text"].split()
        ws = [w for w in words.get(f"{v['ad_line']:02d}", []) if not str(w[0]).startswith("_")]
        counts = [nwords(t) for t in toks]
        groups = split_tokens(toks) if sum(counts) == len(ws) and len(ws) else [list(range(len(toks)))]
        start_of, end_of, k = {}, {}, 0
        if sum(counts) == len(ws) and len(ws):
            for i, c in enumerate(counts):
                if c:
                    start_of[i], end_of[i] = v["t"] + ws[k][1], v["t"] + ws[k + c - 1][2]
                    k += c
        for gi, g in enumerate(groups):
            timed = [i for i in g if i in start_of]
            a = v["speech"][0] if gi == 0 or not timed else start_of[timed[0]]
            b = v["speech"][1] if gi == len(groups) - 1 or not timed else end_of[timed[-1]]
            rows.append({"line": v["ad_line"], "who": v["who"], "text": " ".join(toks[i] for i in g),
                         "a": round(a, 3), "b": round(b, 3)})
    for i, r in enumerate(rows):                        # on screen to 0.35 s after the last word, >= 1 s, clamped
        end = max(r["b"] + TAIL, r["a"] + MIN_ON)
        if i + 1 < len(rows):
            end = min(end, rows[i + 1]["a"] - .05)
        r["end"] = round(end, 3)
        r["lines"] = textwrap.wrap(r["text"], WIDTH)
        if len(r["lines"]) > 2:
            r["lines"] = textwrap.wrap(r["text"], (len(r["text"]) + 1) // 2 + 4)
    return rows


def ts(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main() -> int:
    cues = json.loads(CUES.read_text(encoding="utf-8"))
    rows = cues.get("captions") or captions(cues["voice"], json.loads(WORDS.read_text(encoding="utf-8")))
    out = []
    for i, r in enumerate(rows, 1):
        lines = textwrap.wrap(f"{r['who'].upper()}: {r['text']}", WIDTH)
        if len(lines) > 2:
            lines = textwrap.wrap(f"{r['who'].upper()}: {r['text']}", (len(r["text"]) + len(r["who"]) + 3) // 2 + 4)
        out.append(f"{i}\n{ts(r['a'])} --> {ts(r['end'])}\n" + "\n".join(lines) + "\n")
    SRT.write_text("\n".join(out), encoding="utf-8")
    print(f"wrote {SRT} ({len(out)} captions from {len(cues['voice'])} lines)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
