"""A human typing model for the film's keystroke schedules (layout.py writes them into cues.json -> keys; the scenes
type the letters on screen from them and foley.py puts one keyboard sound on each).

One key at a time, from where the fingers are (a UK ISO keyboard, touch typing): two hands alternating are quick,
one hand moving between fingers is slower, one finger moving between keys is slowest, a reach to the number row or
the bottom corner costs a little more, and the commonest English bigrams (th, he, er, in...) run quicker. Inside a word
the keys come in a burst; at a space the next word is planned (longer for longer words); a capital or a shifted
symbol needs the shift key down first (the other hand's shift, ~0.08 s ahead); punctuation and digits are checked; a
token a developer types every day (http://, localhost, his own home folder) runs from muscle memory; and a field may
have the odd hesitation (recalling a port, the CamelCase in a folder). A seeded random jitter (log-normal, ~16 %) keeps
any two intervals from matching. Between fields: a glance before Tab, Tab, then the eyes to the next field.

  schedule(fields, t0, seed, speed) -> (entries, t_end)
"""
from __future__ import annotations

import math
import random

ROWS = ["`1234567890-=", "qwertyuiop[]", "asdfghjkl;'#", "\\zxcvbnm,./"]
FINGERS = ["LLLLLLRRRRRRR", "LLLLLRRRRRRR", "LLLLLRRRRRRR", "LLLLLLRRRRR"]
FNUM = ["5543226623455", "543226623455", "543226623455", "55432266234"]   # 2 index .. 5 pinky
X0 = [0.0, 1.5, 1.75, 1.25]                                                 # each row's offset, in key widths
SHIFTED = {":": ";", "_": "-", '"': "2", "@": "'", "?": "/", "!": "1", "~": "#", "|": "\\", ">": ".", "<": ",",
           "{": "[", "}": "]", "+": "=", "*": "8", "&": "7", "%": "5", "$": "4", "(": "9", ")": "0"}
COMMON = set("th he in er an re on at en nd ti es or te of ed is it al ar st to nt ng se ha as ou io le ve co me de hi "
             "ri ro ic ne ea ra ce li ch ll be ma si om ur ck ho lo ca os ff ac ba sh op of ffi ic ce ".split())
PUNCT = set(":/\\.'-_")


class Key:
    __slots__ = ("ch", "base", "shift", "hand", "finger", "row", "x")

    def __init__(self, ch: str):
        self.ch = ch
        if ch == " ":
            self.base, self.shift, self.hand, self.finger, self.row, self.x = " ", False, "T", 1, 4, 6.0
            return
        base = SHIFTED.get(ch, ch.lower())
        self.base, self.shift = base, (ch in SHIFTED) or ch.isupper()
        for r, row in enumerate(ROWS):
            i = row.find(base)
            if i >= 0:
                self.hand, self.finger, self.row, self.x = FINGERS[r][i], int(FNUM[r][i]), r, X0[r] + i
                return
        raise ValueError(f"no key for {ch!r}")


def iki(a: Key | None, b: Key) -> float:
    """The interval from key a to key b for a skilled typist, before the word-level and random terms."""
    if a is None:
        return 0.0
    dist = math.hypot(b.x - a.x, b.row - a.row) if a.row < 4 and b.row < 4 else 0.0
    if a.hand == "T" or b.hand == "T":
        base = .118                                  # the thumb on the space bar is its own finger
    elif a.hand != b.hand:
        base = .108                                  # the hands alternate: the next finger is already on its way
    elif a.base == b.base:
        base = .162                                  # the same key again (ff in BackOffice)
    elif a.finger == b.finger:
        base = .188 + .022 * dist                    # one finger travelling between keys
    else:
        base = .138 + .012 * dist                    # one hand, another finger
    if b.row == 0:
        base += .042                                 # the reach to the number row
    if b.base == "\\":
        base += .03                                  # the ISO backslash, bottom left, by the short shift
    if (a.ch + b.ch).lower() in COMMON:
        base *= .78
    return base


def type_field(text: str, t: float, rng: random.Random, speed: float, familiar: tuple[str, ...] = (),
               hesitate: dict[int, float] | None = None) -> tuple[list[list], float]:
    """Keystrokes for one field from film time t (its first key). Returns ([[t, char, kind], ...], last key's t);
    kind: key, space, shift (the shift key going down for the next character)."""
    fam = [False] * len(text)
    for tok in familiar:
        i = text.find(tok)
        while i >= 0:
            for j in range(i + 1, i + len(tok)):
                fam[j] = True
            i = text.find(tok, i + 1)
    hesitate = hesitate or {}
    out, prev, pos = [], None, 0
    for i, ch in enumerate(text):
        k = Key(ch)
        if i:
            dt = iki(prev, k)
            if text[i - 1] == " ":                       # a new word: plan it (longer words, longer plans)
                n = len(text[i:].split(" ")[0])
                dt += .07 + .022 * n + rng.uniform(0, .08)
            if pos >= 3 and ch.isalpha():
                dt *= .93                                # the burst inside a word
            if k.shift:
                dt += .07                                # the shift key first
            if ch in PUNCT or k.base in PUNCT:
                dt += .05                                # a symbol is checked
            if ch.isdigit():
                dt += .03
            if fam[i]:
                dt *= .8                                 # muscle memory
            dt += hesitate.get(i, 0.0)
            dt *= speed * rng.lognormvariate(0, .16)
            t += dt
        if k.shift:
            out.append([round(t - rng.uniform(.07, .11) * speed, 3), "Shift", "shift"])
        out.append([round(t, 3), ch, "space" if ch == " " else "key"])
        pos = 0 if ch in " /\\:." else pos + 1
        prev = k
    return out, t


def schedule(fields: list[dict], t0: float, seed: int, speed: float = 1.0) -> tuple[list[dict], float]:
    """Several fields typed one after another with Tab between them (a glance at the field before Tab, then the eyes
    to the next). fields: [{id, field, text, familiar?, hesitate?}]. Returns (entries, the last key's t): one entry per
    field {id, field, text, t0, t1, keys}, the Tab at the end of the field it leaves."""
    rng = random.Random(seed)
    out, t = [], t0
    for n, f in enumerate(fields):
        keys, t1 = type_field(f["text"], t, rng, speed, tuple(f.get("familiar", ())), f.get("hesitate"))
        e = {"id": f["id"], "field": f["field"], "text": f["text"], "t0": keys[0][0] if keys[0][2] != "shift" else
             keys[1][0], "t1": round(t1, 3), "keys": keys}
        t = t1
        if n + 1 < len(fields):
            t += (.26 + rng.uniform(0, .14)) * speed     # a glance at what he typed
            e["keys"].append([round(t, 3), "Tab", "tab"])
            e["tab"] = round(t, 3)
            t += (.38 + rng.uniform(0, .2)) * speed      # the eyes to the next field
        out.append(e)
    return out, t


# Theo's two connect forms (the fields as ui/ and film/capture_app.js name them). Thursday on the shop's worn 2009
# keyboard (stiff, unfamiliar: a little slower), Lisbon on his own; the same hands, the same model. The hesitations:
# the CamelCase of BackOffice, and recalling the port (8101, 8001).
THURSDAY = ([{"id": "thu_name", "field": "name", "text": "the shop's back office"},
             {"id": "thu_repo", "field": "repo", "text": "C:\\Shop\\BackOffice", "familiar": ("C:\\",),
              "hesitate": {8: .22}},
             {"id": "thu_url", "field": "base_url", "text": "http://localhost:8101",
              "familiar": ("http://", "localhost"), "hesitate": {17: .34}}], 1.2, 7)
LISBON = ([{"id": "lis_name", "field": "name", "text": "quorum"},
           {"id": "lis_repo", "field": "repo", "text": "/home/theo/crew/quorum", "familiar": ("/home/theo/",)},
           {"id": "lis_url", "field": "base_url", "text": "http://localhost:8001",
            "familiar": ("http://", "localhost"), "hesitate": {17: .3}}], 1.1, 7)


if __name__ == "__main__":
    for name, (fs, sp, seed) in (("Thursday", THURSDAY), ("Lisbon", LISBON)):
        es, end = schedule(fs, 0.0, seed, sp)
        print(name, f"{end:.2f} s")
        for e in es:
            ch = [k for k in e["keys"] if k[2] in ("key", "space")]
            d = e["t1"] - e["t0"]
            print(f"  {e['field']:9} {e['t0']:6.2f}-{e['t1']:6.2f} {d:5.2f} s  {len(ch)} chars, {len(ch) / max(d, 1e-9):4.1f}/s"
                  f"  ivs {min(b[0] - a[0] for a, b in zip(ch, ch[1:])):.3f}-{max(b[0] - a[0] for a, b in zip(ch, ch[1:])):.3f}")
            print("   ", " ".join(f"{k[1] if k[1] != ' ' else '_'}{k[0]:.2f}" for k in e["keys"]))
