"""The film's timing: every voice line, sound effect, music section and picture mark, laid out from the real rendered
voice durations. Writes video/v2/cues.json (the cue sheet) and video/v2/animatic/cues.js (the same data for the film
and animatic pages).

  runtime/voice/.venv/Scripts/python video/v2/audio/layout.py

How lines are placed: each line's *speech* (first to last 10 ms frame above -40 dB, as SPEECH.md measures) starts a
gap after the previous line's speech ends, so the gaps below are the silences you hear. Gaps follow SPEECH.md:
speaker changes ~200-500 ms (SPK 0.45 s); a beat or an action between lines is written out explicitly. Nothing
overlaps (checked at the end).

v5 (.demo/review/v4_fix/V5_PLAN.md; the director's v4 review: "pacing first"; length doesn't matter, execution does):
- scene 1: no line over the opening; after "It's the one with the spanner." Martin gives up: his chair scrapes, he
  walks away, and says line 55 half to Theo across the room (its onset pinned, its slot fixed: L55_SLOT);
- scene 2: after the "seventeen years" desk, Theo's headphones go down (insert) and his chair takes his weight before
  the push; the tab closes slowed (Ctrl+W, one click on a close box, Ctrl+W); beats after the double-click, the window
  opening and the empty page; the three fields typed by a person (typist.py: cues.json -> keys), Tab between them;
  the connecting card +1 s; the hologram builds across Theo's whole line; "Noted." cuts to the screen and the handover's
  three clicks each get a beat;
- every held line has its talk beat (held(): the press, "Listening..." TALK_BEAT s, then the words; the release
  RELEASE s after them; the bubble BUBBLE s later) and Barnaby never answers sooner than BEAT_B after a bubble lands
  (REPLY);
- every change Synapse draws on Martin's plan (FIX_PLAN rule 19) at a hand's pace: rev() sizes the pen's flight, the
  cloud, the note (leader, mark, words, signature, the time stamped) and the filing to the comp's own natural
  durations (C4's measure: NATURAL, natural.json), with a 2 s hold before the filing; cues.json -> writing has every
  part and the pen's down strokes, which is where the pen sounds; the Compose time-lapse runs the passage and letters
  it at that pace;
- scene 6 stays on the screen from the Coming soon page to the copy (no room beat for "I could write it");
- Priya clicks New conversation, then holds Hold to talk with the mouse; she clicks What he can do after her question;
- Lisbon: one approach, the same typing, the slower hologram, the screen held after it before the room;
- scene 9: Theo's screens snap off one after the other, the laptop a beat later.
Every line's words and take are as in v4; the protected silences (.demo/review/film_v3/PLAN.md section 1) hold or
grow; the two sync points score_v2.py asserts (the click on "fussy", the lift on the tab change) hold.

The holograms' ticks and the pen's strokes are measured on the comps themselves (node video/v2/audio/holo_ticks.js,
node video/v2/audio/pen_strokes.js; each writes a json this file reads): re-run them when a span or a comp changes,
then this file again (neither moves a mark).

Edit the beat sheet in build() and re-run; then re-run voices.py (cached) to refresh the manifest's t values:
  runtime/voice/.venv/Scripts/python video/audio/voices.py --cues video/v2/cues.json --out video/v2/audio/voice \
      --takes video/v2/audio/takes --only none
"""
from __future__ import annotations

import json
import math
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
V2 = HERE.parent
ROOT = V2.parents[1]
sys.path.insert(0, str(V2))
sys.path.insert(0, str(HERE))
from speech_probe import active_span, load  # noqa: E402
import typist  # noqa: E402

CUES = V2 / "cues.json"
MANIFEST = HERE / "voice" / "manifest.json"
PAGE_CUES = V2 / "animatic" / "cues.js"
VERSION = ("5.0 (the v5 clock, 27 Nov 2026: .demo/review/v4_fix/V5_PLAN.md, pacing first; timed from the rendered "
           "voices by video/v2/audio/layout.py)")

SPK, QUICK, SAME = 0.45, 0.30, 0.60   # v2.2: film beats, not phone-call gaps

# v5, decision 4: the talk beat and Barnaby's beat
TALK_BEAT = .72        # the press (Hold to talk or Space) to the first word: "Listening..." shows for ~0.7 s
RELEASE = .12          # the last word to the release (a human lets go just after the word)
BUBBLE = .10           # the release to the bubble landing
BEAT_B = .80           # the bubble to Barnaby's first word, at least (his live thinking line meanwhile)
REPLY = round(RELEASE + BUBBLE + BEAT_B + .03, 2)   # the gap from a held line's speech to Barnaby's reply (1.05 s)
REACT = .35            # a held line after someone else's: the reaction before the press

# v5: rule 19 at a hand's pace. Each part of a landing is sized to the comp's own NATURAL duration for that row (C4:
# look/worlds2/comps/martin-sheet.html, the HAND-DRAWN PACE table; COMP.natural() measured on the sheet's geometry and
# written to look/synapse/frames/v5/natural.json by look/synapse/review.js motion). The scenes drive each part 0..1
# linear in time and the comp plays a hand's moves inside it: at its natural time a part plays at a hand's pace. Read
# from natural.json when it is there; these are its values of 27 Nov (the fallback, so the clock is reproducible).
NATURAL_JSON = V2 / "look" / "synapse" / "frames" / "v5" / "natural.json"
NATURAL = {   # row (0-based, as the record): pen, cloud, note, file (s); stampAt (the thump, as a share of the note)
    1: {"pen": .97, "cloud": 1.52, "note": 4.67, "file": 1.11, "stampAt": .974,
        "noteParts": {"leader": .23, "travel": .83, "mark": .28, "words": 2.38, "signature": .65, "stamp": .3}},
    2: {"pen": .78, "cloud": 3.38, "note": 4.93, "file": .8, "stampAt": .976,
        "noteParts": {"leader": .18, "travel": .83, "mark": .28, "words": 2.68, "signature": .65, "stamp": .3}},
    3: {"pen": .54, "cloud": 4.49, "note": 5.64, "file": .8, "stampAt": .979,
        "noteParts": {"leader": .14, "travel": 1.36, "mark": .28, "words": 2.9, "signature": .65, "stamp": .3}},
    4: {"pen": .4, "cloud": 3.51, "note": 5.05, "file": 1.01, "stampAt": .976,
        "noteParts": {"leader": .11, "travel": 1.06, "mark": .28, "words": 2.66, "signature": .65, "stamp": .3}},
    5: {"pen": .55, "cloud": 1.34, "note": 4.68, "file": .8, "stampAt": .974,
        "noteParts": {"leader": .18, "travel": .83, "mark": .28, "words": 2.44, "signature": .65, "stamp": .3}},
}
HAND_SPACE, HAND_NEWLINE, HAND_HIT = .055, .22, .6   # the comp's HAND: a word space, a new line, the stamp's landing
HOLD = 2.0             # the note held, written and signed, before it files (rule 19: >= 2 s)
PASSAGE_RUN = 3.2      # scene 5: the pen runs the passage as the loop pulls taut (the scene's `taut`)
LETTERING = .9         # scene 5: "Hand back a bike" lettered on (13 letters and three spaces at the comp's pace)
ROOM_INK = 1.6         # scene 6: the pencilled Workload room goes to ink (the comp's `room`, no pen)

# line 55's slot: the Kokoro read is 4.33 s of speech; a real take gets this long before anything else happens (the
# radio, the scene's end). Nothing is placed from the line itself, so a take changes nothing else.
L55_SLOT = 4.4

SCRIPT_TIMES = {1: (0, 12), 2: (12, 40), 3: (40, 56), 4: (56, 73), 5: (73, 95), 6: (95, 128), 7: (128, 144),
                8: (144, 165), 9: (165, 180)}
TITLES = {1: "Nine tabs", 2: "The handover", 3: "Monday", 4: "A key", 5: "The same four steps",
          6: "A room Theo never built", 7: "Priya, day one", 8: "Any house", 9: "Goodnight"}
WHERE = {1: "Shop, Thu 19 Nov 21:47", 2: "Shop, Thu 19 Nov night", 3: "Shop, Mon 23 Nov 08:52",
         4: "Shop, Mon 23 Nov 08:55-08:56", 5: "Shop, Mon 23 Nov 14:20",
         6: "Shop, Mon 23 Nov 14:31 (the lull), 16:14-16:21", 7: "Shop, Tue 24 Nov 08:34",
         8: "Lisbon, Tue 24 Nov 09:39", 9: "Shop 18:40 / Lisbon 20:07, Tue 24 Nov"}

BAR = 4 * 60 / 80                     # score_v2.py: 80 bpm, 4/4; its bar grid is anchored on marks.tab_change
BEAT = BAR / 4
STOPS = ("the job", "the customer", "a text", "the status")   # a hand-back's four stops (proposal 5)


def record_notes() -> dict[int, list[str]]:
    """The three lines of each note Synapse writes on Martin's plan (rule 19), in the record's words: what changed,
    "<Verb> by Synapse in <time>", "Yes from <who> <when>". The words are read from look/synapse/data/revisions.js and
    the times from run.js (generated from the run), so a changed figure changes the writing's length here."""
    rv = (V2 / "look" / "synapse" / "data" / "revisions.js").read_text(encoding="utf-8")
    run = (V2 / "look" / "synapse" / "data" / "run.js").read_text(encoding="utf-8")
    times = dict(re.findall(r'"rev":\s*"([A-F])".*?"time":\s*\[\s*"([^"]+)"', run, flags=re.S))
    out = {}
    for i, (rev, what, verb, who, when) in enumerate(re.findall(
            r"\{ rev: '([A-F])', mark: '[a-z]+', what: '([^']+)', verb: '([^']+)', who: '([^']+)', hand: '[a-z]+', "
            r"when: '([^']+)'", rv)):
        out[i] = [what, f"{verb} by Synapse in {times[rev]}", f"Yes from {who} {when}"]
    assert len(out) == 6 and out[1][0] == "Ordering parts", f"revisions.js: the record's rows not found ({len(out)})"
    return out


PEN_STROKES = HERE / "pen_strokes.json"   # where the comp's pen touches the paper (pen_strokes.js; phase B sync)
HOLO_TICKS = HERE / "holo_ticks.json"
QUORUM_SECS, BOX_SECS, BOX_AT = 5.0, 3.0, .3   # C3 and the lead, 27 Nov: Quorum's build ~5 s (Thursday's pace per
#                                                route), the render box 3.0 s from renderbox + 0.3 (its pace was right)


def holo_timeline(key: str, secs: float, n: int) -> dict:
    """A hologram's build as its comp lays it out at `secs` (C3's COMP.timeline: when each file is read and each route
    lands, and when "Extracted" shows), from holo_ticks.json (node video/v2/audio/holo_ticks.js asks the comps at the
    clock's spans). If the file is missing or was made for another span, a stand-in (n landings spread over the middle
    of the build, scaled) and a note to re-run holo_ticks.js."""
    if HOLO_TICKS.exists():
        d = json.loads(HOLO_TICKS.read_text(encoding="utf-8")).get(key)
        if d and abs(d["secs"] - secs) < 2e-3:
            return {"files": [f["at"] for f in d["files"]], "lands": [r["land"] for r in d["routes"]],
                    "extracted": d.get("extracted", d["routes"][-1]["land"]), "exact": True}
    print(f"note: holo_ticks.json has no {key} build at {secs:.3f} s: a stand-in; run node video/v2/audio/holo_ticks.js "
          f"and layout.py again")
    lands = [round(secs * (.25 + .61 * k / max(1, n - 1)), 3) for k in range(n)]
    return {"files": [round(secs * .06, 3)], "lands": lands, "extracted": lands[-1], "exact": False}


def pen_strokes() -> dict:
    """The comp's own pen strokes per landing (pen_strokes.js: Martin's sheet rendered part by part, the pen down where
    it is drawn without its in-the-air shadow), as fractions of the cloud and note parts, with the natural durations
    they were measured at. {} when the file is missing (rev() then estimates the strokes from noteParts)."""
    if not PEN_STROKES.exists():
        print("note: no pen_strokes.json: the pen's strokes are estimated; run node video/v2/audio/pen_strokes.js")
        return {}
    return json.loads(PEN_STROKES.read_text(encoding="utf-8"))


def natural() -> dict[int, dict]:
    """The comp's natural landing durations per row: natural.json (C4's measure of the sheet) when present, else the
    NATURAL table above (its values of 27 Nov). Prints a note when the two differ."""
    if not NATURAL_JSON.exists():
        return NATURAL
    d = json.loads(NATURAL_JSON.read_text(encoding="utf-8"))
    out = {int(k): v for k, v in d.items() if k.isdigit()}
    diff = [r for r in out if r in NATURAL and any(abs(out[r][k] - NATURAL[r][k]) > 1e-6 for k in ("pen", "cloud",
                                                                                                    "note", "file"))]
    if diff:
        print(f"note: natural.json differs from layout.NATURAL for rows {diff}: using natural.json")
    return {**NATURAL, **out}


class Timeline:
    def __init__(self, lines: list[dict], spans: list[tuple[float, float, float]], grid0: float | None = None):
        self.lines, self.spans = lines, spans          # spans[i] = (speech onset, speech end, file length)
        self.grid0 = grid0                              # the score's bar grid (None on the first pass)
        self.t: dict[int, float] = {}                   # line number (1-based) -> file start time
        self.last = 0
        self.marks: dict[str, float] = {}
        self.sfx: list[dict] = []
        self.music: list[dict] = []
        self.scenes: list[dict] = []
        self.talks: list[dict] = []                     # v5: every held line's beat
        self.keys: list[dict] = []                      # v5: every keystroke schedule
        self.writing: list[dict] = []                   # v5: every note Synapse writes, line by line
        self.notes = record_notes()
        self.natural = natural()
        self.strokes = pen_strokes()

    # -- voice --
    def on(self, n: int) -> float:
        return self.t[n] + self.spans[n - 1][0]

    def off(self, n: int) -> float:
        return self.t[n] + self.spans[n - 1][1]

    def line(self, n: int, at: float | None = None, gap: float = SPK, after: int | None = None) -> float:
        """Place line n so its speech starts at `at`, or `gap` after the speech of line `after` (default: the
        previously placed line) ends. Returns the speech onset."""
        onset = at if at is not None else self.off(after or self.last) + gap
        self.t[n] = round(onset - self.spans[n - 1][0], 3)
        self.last = n
        return onset

    def word(self, n: int, w: str, default: float, edge: int = 0) -> float:
        """Film time of word `w` in line n (edge 0 = its start, 1 = its end), from voice/words.json (align.py), so a
        mark sits on the word whoever reads the line; `default` (the old offset-based time) when there's no timing."""
        if not hasattr(self, "_words"):
            f = HERE / "voice" / "words.json"
            self._words = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
        for row in self._words.get(f"{n:02d}", []):
            if row[0].rstrip("~") == w:
                return self.t[n] + row[1 + edge]
        return default

    def rel(self, n: int, w: str, edge: int = 0) -> float:
        """Where word `w` starts (edge 1: ends) in line n, in seconds after the line's speech onset (words.json counts
        from the file's start; the speech starts spans[n-1][0] into it)."""
        if not hasattr(self, "_words"):
            f = HERE / "voice" / "words.json"
            self._words = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
        for row in self._words.get(f"{n:02d}", []):
            if row[0].rstrip("~") == w:
                return row[1 + edge] - self.spans[n - 1][0]
        raise KeyError(f"line {n} has no word {w!r} in words.json")

    def held(self, n: int, how: str, at: float, word: str | None = None, kb: str = "shop",
             beat: float = TALK_BEAT) -> float:
        """v5, decision 4: line n said holding Hold to talk with the mouse (how 'mouse': the shop mouse's button) or
        Space (how 'space': Theo, on kb 'shop' or 'lisbon'). Its speech starts at `at`; the press is TALK_BEAT before
        the first word Barnaby hears (the line's start, or `word`: the words before it are said aloud, before the
        press); the release RELEASE after the speech; the bubble BUBBLE after that. Marks talk<n> (the press),
        talk<n>_up (the release), bubble<n>; one press and one release sound; cues.json -> talk."""
        on = self.line(n, at=at)
        heard = on if word is None else self.word(n, word, on)
        press = heard - beat
        release = self.off(n) + RELEASE
        bubble = release + BUBBLE
        self.mark(f"talk{n}", press)
        self.mark(f"talk{n}_up", release)
        self.mark(f"bubble{n}", bubble)
        who = self.lines[n - 1]["who"]
        if how == "mouse":
            self.fx("talk_press", press, gain=.4, label=f"{who} presses and holds 'Hold to talk' for line {n}")
            self.fx("talk_release", release, gain=.4, label=f"{who} lets go after line {n}")
        else:
            self.fx("space_press", press, gain=.4, kb=kb, label=f"{who} holds Space for line {n}")
            self.fx("space_release", release, gain=.4, kb=kb, label=f"{who} lets go of Space after line {n}")
        self.talks.append({"line": n, "who": who, "how": how, "press": round(press, 3),
                           "listening": round(press + .05, 3), "heard": round(heard, 3), "speech": round(on, 3),
                           "release": round(release, 3), "bubble": round(bubble, 3), "heard_from": word})
        return on

    # -- everything else --
    def mark(self, name: str, t: float) -> float:
        assert name not in self.marks, f"mark {name} set twice"
        self.marks[name] = round(t, 3)
        return t

    def fx(self, typ: str, t: float, **kw) -> float:
        self.sfx.append({"t": round(t, 3), "type": typ, **{k: (round(v, 3) if isinstance(v, float) else v)
                                                          for k, v in kw.items()}})
        return t

    def section(self, name: str, t: float, mood: str) -> None:
        self.music.append({"t": round(t, 3), "section": name, "mood": mood})

    def scene(self, n: int, start: float) -> None:
        if self.scenes:
            self.scenes[-1]["end"] = round(start, 3)
        self.scenes.append({"id": n, "title": TITLES[n], "where": WHERE[n], "start": round(start, 3), "end": None,
                            "script": list(SCRIPT_TIMES[n])})

    def grid(self, t: float, step: float, floor: float) -> float:
        """The point of the score's grid (bar lines on marks.tab_change, `step` apart: a beat, an eighth, a triplet)
        nearest t, and not before `floor`. On the first pass (no grid yet) t itself: nothing placed from a grid point
        feeds the tab change, so the second pass lands on the same grid."""
        if self.grid0 is None:
            return t
        k = round((t - self.grid0) / step)
        while self.grid0 + k * step < floor - 1e-6:
            k += 1
        return self.grid0 + k * step

    def typed(self, fields, at: float, kb: str, who: str = "Theo") -> float:
        """v5: a person typing the fields (typist.py), from `at` (the first key). One cues.json -> keys entry per field
        with every keystroke's time; one `typing` cue per field (foley.py sounds each keystroke on its time); marks
        <id> (the first key), <id>_end (the last), <id>_tab (the Tab that leaves it). Returns the last key's time."""
        fs, speed, seed = fields
        entries, end = typist.schedule(fs, at, seed, speed)
        for e in entries:
            e.update(who=who, kb=kb)
            self.keys.append(e)
            self.mark(e["id"], e["t0"])
            self.mark(e["id"] + "_end", e["t1"])
            if "tab" in e:
                self.mark(e["id"] + "_tab", e["tab"])
            last = e.get("tab", e["t1"])
            first = e["keys"][0][0]
            self.fx("typing", first, dur=round(last - first + .1, 3), keys=e["id"], kb=kb, gain=.4,
                    label=f"{who} types the {e['field']} '{e['text']}' ({len(e['keys'])} keystrokes)")
        return end

    def rev(self, x: str, row: int, pen: float | None = None, cloud: float | None = None,
            push: float | None = None, hold: float = HOLD) -> float:
        """A change Synapse draws on Martin's plan, read where it happened (FIX_PLAN rule 19), at a hand's pace (v5):
        each part sized to the comp's natural duration for the row (NATURAL). rev_<x>_pen: the pen leaves the band
        (its flight; for the shortcut, the flight to the passage, long before the cloud); rev_<x>_cloud: it inks the
        cloud round the change (two keys: both, with the hop between); rev_<x>_push: a push to a framing that holds
        the change and its note (where the beat has one); rev_<x>_note: the note: the card set down, the leader ruled
        from the cloud, the mark, the words letter by letter, YES FROM, the signature, the time stamped; rev_<x>: the
        stamp's thump (the time landing, stampAt of the note); rev_<x>_written: the note done, the pen lifted off;
        rev_<x>_file: `hold` s later the note files up into its row in the band while the camera returns to the wide
        and the counts tick; rev_<x>_filed: it is in its row. cues.json -> writing has every part and the pen's down
        strokes; the pen sounds only while it touches the paper (the cloud, the leader, the mark, the words, the
        signature), never in its flights. Returns the stamp's time."""
        nat = self.natural[row]
        if cloud is None:
            cloud = pen + nat["pen"]
        if pen is not None:
            self.mark(f"rev_{x}_pen", pen)
        self.mark(f"rev_{x}_cloud", cloud)
        if push is not None:
            self.mark(f"rev_{x}_push", push)
        note = self.mark(f"rev_{x}_note", cloud + nat["cloud"])
        down = [[cloud, note, "the cloud round '" + self.notes[row][0] + "'", "draws"]]
        # the note's own schedule (the comp's order): a hop to the cloud's leader end, the leader, a hop to the mark, the
        # mark, a space, the name, a new line, the second line, a new line, "Yes from", a space, the signature, the stamp
        P = nat["noteParts"]
        hop = max(0.0, (P["travel"] - 2 * HAND_SPACE - 2 * HAND_NEWLINE) / 2)
        texts = [self.notes[row][0], self.notes[row][1], "Yes from"]
        share = [len(t_) / sum(map(len, texts)) * P["words"] for t_ in texts]
        t = note + hop
        down.append([t, t + P["leader"], "the leader", "draws"]); t += P["leader"] + hop
        down.append([t, t + P["mark"], "the mark", "draws"]); t += P["mark"] + HAND_SPACE
        lines = []
        for i, (tx, d) in enumerate(zip(texts, share)):
            down.append([t, t + d, tx, "writes"])
            lines.append({"text": tx if i < 2 else self.notes[row][2], "a": round(t, 3), "b": round(t + d, 3)})
            t += d + (HAND_NEWLINE if i < 2 else HAND_SPACE)
        down.append([t, t + P["signature"], "the signature", "writes"])
        lines[-1]["b"] = round(t + P["signature"], 3)
        t += P["signature"]
        written = note + nat["note"]
        stamp = note + nat["stampAt"] * nat["note"]
        assert abs(t + P["stamp"] - written) < .02, f"rev {x}: the note's parts don't add up to its natural time"
        # phase B: the comp's own strokes (pen_strokes.json) replace the estimate when they were measured at these
        # natural durations: the cloud's runs (two clouds: a hop between), the leader, the mark, every word (a lift at
        # each word space), the signature; nothing once the time is stamped (the pen settles beside the note)
        ms = self.strokes.get("rows", {}).get(str(row))
        mn = self.strokes.get("natural", {}).get(str(row), {})
        if ms and abs(mn.get("cloud", -1) - nat["cloud"]) < .02 and abs(mn.get("note", -1) - nat["note"]) < .02:
            cl = [[cloud + a * nat["cloud"], cloud + b * nat["cloud"], "the cloud round '" + self.notes[row][0] + "'",
                   "draws"] for a, b in ms["cloud"] if (b - a) * nat["cloud"] >= .015]
            cut_at = 1 - P["stamp"] / nat["note"] + 1e-3
            nr = [(a, b) for a, b in ms["note"] if (b - a) * nat["note"] >= .015 and a < cut_at]
            words = []
            for j, (a, b) in enumerate(nr):
                what, verb = (("the leader", "draws") if j == 0 else ("the mark", "draws") if j == 1 else
                              ("the signature", "writes") if j == len(nr) - 1 else (f"the note, stroke {j - 1}", "writes"))
                words.append([note + a * nat["note"], note + b * nat["note"], what, verb])
            down = cl + words
        for a_, b_, what, verb in down:
            self.fx("pen", a_, dur=round(b_ - a_, 3), gain=.3, label=f"Synapse's pen {verb} {what}")
        self.fx("stamp", self.mark(f"rev_{x}", stamp), gain=.45,
                label=f"'{self.notes[row][0]}': the time stamped under the signature, a dry stamp's thump")
        self.mark(f"rev_{x}_written", written)
        file = self.mark(f"rev_{x}_file", written + hold)
        filed = self.mark(f"rev_{x}_filed", file + nat["file"])
        r3 = lambda v: None if v is None else round(v, 3)
        self.writing.append({"rev": x.upper(), "row": row,
                             "pen": None if pen is None else [r3(pen), r3(pen + nat["pen"])],
                             "cloud": [r3(cloud), r3(note)], "push": r3(push), "note": [r3(note), r3(written)],
                             "stamp": r3(stamp), "file": [r3(file), r3(filed)], "hold": hold, "lines": lines,
                             "pen_down": [[r3(a_), r3(b_), what] for a_, b_, what, _ in down],
                             "natural": {k: nat[k] for k in ("pen", "cloud", "note", "file", "stampAt")}})
        return stamp

    def lap(self, n: int, start: float, step: float, gain: float) -> None:
        """Hand-back n's four stops (the job, the customer, a text, the status), `step` apart from `start` (on the
        score's grid: quarters, then eighths, then triplets): marks lap<n>_1..4, one of Barnaby's steps on each."""
        for k in range(4):
            t = self.mark(f"lap{n}_{k + 1}", start + k * step)
            self.fx("step", t, gain=gain, label=f"hand-back {n}, stop {k + 1} of 4: {STOPS[k]}")


def build(T: Timeline) -> float:
    """The v5 beat sheet (.demo/review/v4_fix/V5_PLAN.md over the v4 clock of .demo/review/v3_fix/FIX_PLAN.md)."""
    m, fx, L, on, off, mk, W, held = T.mark, T.fx, T.line, T.on, T.off, T.marks, T.word, T.held

    # ── 1: Nine tabs (Thu 19 Nov, 21:47) ─────────────────────────────────────────────────────────────────────────
    # The opening has no line, only the beds (v5, decision 1). MARTIN is at the PC, hunting; Theo across the room.
    T.scene(1, 0.0)
    fx("rain", 0.0, fade_in=3.0, level=1.0, label="rain on the window (bed)")
    fx("fan", 0.6, level=1.0, label="PC fan spins up, then hums (bed)")
    fx("radio", 0.4, level=.55, label="a radio far off in the workshop (bed)")
    m("light_up", 0.3)                                     # the back office comes up from 0.3 s
    fx("hdd", 4.2, dur=1.6, label="hard drive chatter")
    m("medium", 5.2)                                       # the approach starts (it is his walk in)
    fx("footsteps", m("footsteps", mk["medium"] + 1.0), dur=3.2, gain=.4,
       label="Martin walks in over the old floorboards: wooden footsteps under the approach")
    m("screen", mk["medium"] + 5.0)                        # the approach keeps its 5.0 s (s1_open already plays at 2x)
    fx("chair", m("martin_sits", mk["screen"] - .5), gain=.4,
       label="Martin sits at the PC (out of frame): a chair creak and a breath out")
    m("jiggle", mk["screen"] + .1)                         # the cursor jiggles: "where's the pointer?"
    for i in range(9):                                     # nine tabs 0.55 s apart: Martin's hunt
        t = m(f"tab{i + 1}", mk["screen"] + .8 + i * .55)
        fx("tab", t, pan=-.35 + .08 * i)
        if i in (2, 5, 7):
            fx("hdd", t + .05, dur=.5)
    L(1, at=m("martin_os", mk["tab9"] + .6))              # "Theo - where's the parts list again?" (close)
    fx("tape", m("tape_rip", off(1) + .07), gain=.4,
       label="parcel tape torn off a roll, off-screen right: Theo packing his box")
    L(2, gap=.7)                                           # Theo, across the room: "Tab four. No - five."
    m("tab4_active", W(2, "four", on(2) + .1))
    fx("tab", mk["tab4_active"] + .08, pan=-.1)
    m("tab5_active", W(2, "five", on(2) + .9))
    fx("tab", mk["tab5_active"] + .06, pan=-.05)
    L(3, gap=.9)                                           # (beat) "It's the one with the spanner."
    m("spanner", on(3))                                    # the push to the spanner (2.2 s) lands
    # v5, decision 1: Martin gives up. A beat on the page, his chair scrapes back, he walks away from the PC and asks it
    # half to Theo across the room. Line 55 is pinned by its onset and owns a fixed slot: a real take moves nothing.
    up = m("martin_up", off(3) + 1.1)
    fx("chair_scrape", up, gain=.4, label="Martin gives up: his chair scrapes back on the boards as he gets up")
    fx("footsteps", m("martin_away", up + .55), dur=2.6, gain=.4, away=1,
       label="Martin walks away from the PC towards the workshop door: footsteps going away")
    L(55, at=m("martin_exit", up + 1.6))                   # "And when you're in Lisbon... who looks after all this, then?"
    q = on(55) + L55_SLOT                                  # the slot's end: fixed, whatever the take
    m("martin_asked", q)
    fx("radio_off", q + .45, gain=.4, label="no answer; the workshop radio clicks off (o.s.)")
    s2 = q + 1.0
    fx("shutter", s2 - .3, dur=2.8, gain=.45, label="Martin pulls the shop shutter down for the night (o.s.)")

    # ── 2: The handover (night, cont'd) ──────────────────────────────────────────────────────────────────────────
    T.scene(2, s2)
    m("photo", s2)                                         # the 2009 photo
    m("calendar", s2 + 2.4)                                # Friday circled
    m("box", mk["calendar"] + 2.0)                         # the moving box
    L(4, at=mk["box"] + 1.0)                               # "Ah... seventeen years." (the praised desk)
    # v5, decision 1: Theo answers by doing. Protected 1.6 s after "Seventeen years.", then the insert: his headphones
    # go down on the desk (x_headphones_night, a slow push), the chair takes his weight, then the push into the screen
    hp = m("headphones", off(4) + 1.6)
    fx("headphones", hp + .12, gain=.4,
       label="Theo sets his headphones down on the desk: the padded cups, the band's click, the cable")
    fx("chair", m("theo_sits", hp + 1.3), gain=.32, label="Theo sits at the PC: a chair creak")
    ct = m("close_tabs", mk["theo_sits"] + 1.1)            # the push through the glass (0.6 s) onto the nine tabs
    # v5: the closes slowed so each reads. Ctrl+W (his left hand) for the first seven, slowing into a rhythm; his right
    # hand on the mouse clicks the eighth's close box; Ctrl+W for the last, and the browser goes.
    c = [ct + 1.4]
    for g in (.75, .66, .62, .58, .6, .55):
        c.append(c[-1] + g)
    c.append(c[-1] + 1.05)                                 # the hand's trip to the close box
    c.append(c[-1] + .9)
    for i, t in enumerate(c):
        m(f"close{i + 1}", t)
    ctrl = [[round(c[0] - .3, 3), "Ctrl", "ctrl"]] + [[round(t, 3), "w", "key"] for t in c[:7]] \
        + [[round(c[8] - .26, 3), "Ctrl", "ctrl"], [round(c[8], 3), "w", "key"]]
    T.keys.append({"id": "thu_close", "field": None, "text": None, "who": "Theo", "kb": "shop",
                   "what": "Ctrl+W for tabs 1-7 and 9 (Ctrl held from just before the first W, and again for the last)",
                   "t0": ctrl[0][0], "t1": ctrl[-1][0], "keys": ctrl})
    fx("typing", ctrl[0][0], dur=round(c[6] - ctrl[0][0] + .1, 3), keys="thu_close", kb="shop", part=[0, 8], gain=.4,
       label="Theo closes seven tabs with Ctrl+W")
    fx("tab_close", c[7], pan=-.2, label="the eighth: a click on the tab's close box")
    fx("typing", ctrl[8][0], dur=.4, keys="thu_close", kb="shop", part=[8, 10], gain=.4,
       label="Ctrl+W: the last tab, and the browser goes")
    dn = m("desktop_night", c[8] + .4)                     # the browser closes; the desktop at 21:47
    # v5: beats. The desktop held, the hand to the icon (0.9 s); the double-click; the busy ring ~0.85 s; the window
    # grows 92 -> 100 % (0.25 s), MAXIMIZED; the client blank 0.55 s; the empty page held before Connect a system
    m("icon_hand", dn + .7)
    fx("dblclick", m("barnaby_icon", dn + 1.6), gain=.5,
       label="Theo double-clicks the Barnaby icon beside Shop System (the second click 0.16 s after the first)")
    m("barnaby_open", mk["barnaby_icon"] + .16 + .85)
    bell = fx("bell", m("bell_arrive", mk["barnaby_open"] + .25 + .55), gain=.5,
              label="the brass bell: the app's first paint, the empty page (dark), the welcome mark rings")
    T.section("handover", bell + .15, "sparse, warm acoustic guitar enters after the bell")
    m("connect_hand", bell + 1.5)                          # the hand sets off for Connect a system (0.9 s)
    fx("mouse_click", m("connect_click", bell + 2.4), gain=.45, label="Theo clicks 'Connect a system'")
    m("form_open", mk["connect_click"] + .12)              # the form opens; his hands go to the keyboard
    end = T.typed(typist.THURSDAY, mk["connect_click"] + .95, "shop")
    m("theo_types", mk["thu_name"])
    m("fields_filled", end)                                # the last key of the address
    m("connect_hand2", end + .3)                           # his right hand back to the mouse, to Connect
    fx("mouse_click", m("connect_press", end + 1.3), gain=.45, label="Connect: the connecting card")
    m("connecting", mk["connect_press"] + .3)              # "Connecting the shop's back office", "Starting it", "Reading its code"
    m("reading", mk["connect_press"] + 1.45)               # v5: the card held 1 s longer; the world opens out of its mark
    hb = m("holo_build", mk["reading"] + .55)              # the hologram builds out of Theo's code, across his line:
    held(5, "space", at=hb + .4)                           # "Right. Barnaby - this is the shop's system..." (Space held)
    built = off(5) + .3                                    # no dead time: the build ends as his line does
    span = built - hb
    m("holo_built", built)
    tl = holo_timeline("thursday", span, 23)               # C3's COMP.timeline: files read, routes landing, interleaved
    m("holo_extracted", hb + tl["extracted"])              # "Extracted 23 endpoints in 9.1 s"
    fx("shimmer", hb, dur=round(span, 3), gain=.35, files_at=tl["files"], ticks_at=tl["lands"],
       extracted=tl["extracted"], label="the hologram builds out of his code: each file read, 23 soft ticks as the "
       "routes land (C3's timeline)")
    L(6, gap=REPLY, after=5)                               # protected (>= 1.0 s after "for me"), and his beat
    m("holo_sweep", on(6))                                 # all 23 outlines brighten in one sweep
    lit0 = W(6, "i've", on(6) + 1.86) + .14                # "I've taken the six that only read": the six turn white
    for k in range(6):
        fx("lit", m(f"lit{k + 1}", lit0 + k * .28), k=k, gain=.3,
           label=f"the six that only read turn white, each with its GET callout: {k + 1} of 6")
    m("count_line", mk["lit6"] + .14)                      # "6 taken, read-only", "16 need a key", "1 kept shut"
    hc = m("holo_close", max(W(6, "nobody's", on(6) + 4.1), mk["count_line"] + .6))   # closes into the card's mark
    m("old_pc", hc + .6)                                   # his window: the real app, dark, connected ("He can use 6 of 23")
    held(7, "space", at=max(off(6) + REACT, mk["old_pc"] + .9) + TALK_BEAT)   # Theo holds Space on the screen
    m("desk_detail", on(7) - .2)                           # then the room: the praised pan for "It's Theo..."
    L(8, gap=REPLY)                                        # "Noted." (after his beat)
    m("noted_screen", on(8) - .5)                          # v5, decision 3: cut to the screen; his line lands there
    # the handover on the screen, each click with a beat: the sun (light), the restore into the slot, the close
    sun = m("sun_click", off(8) + 2.0)
    m("slot_click", sun)                                   # (v4's name)
    fx("mouse_click", sun, gain=.42, label="Theo clicks the sun: the app turns light, his last act, handing it to Martin")
    rs = m("restore_click", sun + 1.9)
    m("theme_flip", rs)                                    # (v4's name)
    fx("mouse_click", rs, gain=.42, label="he restores Barnaby's window into its slot beside the back office")
    fx("mouse_click", m("app_close", rs + 1.8), gain=.42, label="he closes it: the bell stays pinned on the taskbar")
    m("mug", mk["app_close"] + 1.2)                        # the mug in lamplight
    fx("lamp_click", m("lamp_off", mk["mug"] + 1.4), gain=.55, label="the lamp clicks off")
    s3 = mk["lamp_off"] + 1.6                              # protected: the lamp click to dark, 1.6 s

    # ── 3: Monday (Mon 23 Nov, 08:52) ────────────────────────────────────────────────────────────────────────────
    T.scene(3, s3)
    m("timelapse", s3)                                     # daylight sweeps across the desk; Theo's things gone
    fx("timelapse", s3, dur=3.0, gain=.35, label="time passes: a soft swell")
    fx("workshop", s3 + 2.0, level=1.0, label="workshop morning bed: room, radio, tools")
    m("monday", s3 + 2.2)                                  # the Monday desk: mug, glasses, rag, job card
    m("clock", mk["monday"] + 1.6)                         # the push through the glass (0.8 s) onto the whole desktop
    fx("freewheel", mk["clock"] - .2, gain=.3)
    T.section("work", s3 + 3.0, "light, walking pace")
    fx("chair", mk["clock"] + .2, gain=.4, label="a chair creaks: Martin sits, a breath out")
    # v5: the desktop held 1 s after the push lands, his hand to the pinned bell (0.85 s), the click; the window opens
    # ("loads for a second": as v4) and "Right." is said as it paints; then he presses Hold to talk and Listening shows
    # 0.72 s before "Barnaby, is it?" (the first word Barnaby hears)
    oc = mk["clock"] + .8 + 1.85
    m("open_hand", oc - .85)
    fx("mouse_click", m("open_click", oc), gain=.5, label="Martin clicks the pinned bell on the taskbar")
    m("open_window", oc + .05)                             # the window grows 92 -> 100 % in its slot (0.25 s)
    m("open_paint", oc + .6)                               # the client blank 0.3 s, then Thursday's thread paints
    # the hand: free 0.24 s after the bell's press, a 0.85 s trip, settled 0.15 s: the press no sooner than that
    # "Right." is said aloud as the app paints; he presses as it ends: the take leaves 0.6 s before "Barnaby", so that
    # line's Listening beat is 0.6 s (the others 0.72)
    press9 = max(oc + .24 + .85 + .15 + .02, oc + .6 + .35)
    beat9 = min(TALK_BEAT, T.rel(9, "barnaby") - T.rel(9, "right", 1) - .02)
    held(9, "mouse", at=press9 + beat9 - T.rel(9, "barnaby"), word="barnaby", beat=beat9)
    m("ask_app", mk["talk9"])                              # he holds Hold to talk: "Listening..."
    m("ask_hi", mk["bubble9"])                             # his bubble "Barnaby, is it?"
    L(10, gap=REPLY)                                       # "Good morning, Martin." (lands whole at onset)
    m("martin_world", on(10) - .1)                         # the push s=1 -> 1.25 (the working frame)
    held(11, "mouse", at=off(10) + .4 + TALK_BEAT)         # "Can you tell me what's due tomorrow..."
    m("ask_bubble", mk["bubble11"])
    m("ask_live", mk["ask_bubble"] + .35)                  # the live line: "Looking at repair jobs due on Tue 24 Nov"
    fx("compressor", off(11) - 1.2, gain=.22)
    L(12, gap=1.85)                                        # the live line visibly counts first
    m("walk", on(12) - .2)                                 # his world opens out of the working bell (0.7 s); the walk
    m("pads_callout", W(12, "anika's", on(12) + 2.6))
    m("shelf", off(12) - 1.9)                              # the parts box: one pair of pads inside (3D insert)
    s4 = off(12) + 1.2

    # ── 4: A key (Mon, 08:55-08:56) ──────────────────────────────────────────────────────────────────────────────
    T.scene(4, s4)
    held(13, "mouse", at=s4 + .5 + TALK_BEAT)              # back to the working frame; "Alright, order ten from Madison"
    L(14, gap=REPLY)                                       # "I can't order parts myself yet..."
    m("unlock_card", on(14) + 1.0)                         # the key card rises; the column glides to it
    m("push_card", W(14, "but", on(14) + 2.33))            # push 1.25 -> 1.5 over 1.4 s: the card whole
    L(15, gap=1.1)                                         # Martin reads it 1.1 s. "Go right ahead."
    m("unlock_hover", on(15))                              # the hand leaves on "Go" for "Give him the key"
    fx("mouse_click", m("click_unlock", off(15)), gain=.6, label="Give him the key")
    m("unlock_plan", mk["click_unlock"] + .55)             # his world opens out of "Fitting the new key" (08:55)
    fx("key_turn", m("unlock", mk["click_unlock"] + 1.6), gain=.65, label="a real key turning in a lock")
    fx("bell_soft", mk["unlock"] + .9, gain=.32, label="the bell's soft confirm")
    p = mk["unlock"] + .7                                  # the key's ring filled: the pen leaves the band
    sb = T.rev("b", 1, pen=p, push=p + T.natural[1]["pen"])   # into the back half with the cloud, <= 1.5x
    # "Ten pairs from Madison, at six pounds fifty a pair. Shall I?": after the signature; the card pins on "six", once
    # the note has filed (so the two never move at once)
    L(16, at=max(sb + 1.4, mk["rev_b_filed"] + .15 - T.rel(16, "six")))
    m("order_card", W(16, "six", on(16) + 1.7))            # the order card pins at the back door (after the note files)
    assert mk["order_card"] >= mk["rev_b_filed"], "the order card pins while row 2 is still filing"
    held(17, "mouse", at=off(16) + .4 + TALK_BEAT)         # "Yes." (held; we're in his world)
    m("said_order", mk["bubble17"] + .5)                   # the card: "You said yes"; the band's clock rolls to 08:56
    m("close_po", mk["said_order"] + 1.0)                  # his world closes back into the order receipt
    fx("mouse_click", m("click_po", mk["close_po"] + 1.6), gain=.5, label="Martin clicks Theo's 'Purchase Orders' link")
    m("po", mk["click_po"] + .05)                          # the page loads; order 3 slides in, highlighted (+0.35)
    fx("pop", mk["po"] + .45, gain=.2, label="order 3 lands")
    s5 = mk["po"] + 1.85                                   # held at s=1, Barnaby's receipt beside Theo's page

    # ── 5: The same four steps (Mon 14:20) ───────────────────────────────────────────────────────────────────────
    T.scene(5, s5)
    m("afternoon", s5)                                     # light slides across the desk
    fx("clunk", m("clunk1", s5 + 1.4), gain=.55, label="repair stand clamp releases: Sofia's")
    held(18, "mouse", at=mk["clunk1"] + .8 + .5 + TALK_BEAT)   # through the glass on the clunk; "Barnaby - Sofia's..."
    L(19, gap=REPLY)                                       # "I'll need to text her and mark it ready. May I?"
    m("compose_world", on(19))                             # his world opens out of his window on "I'll"
    m("compose_cards", W(19, "may", on(19) + 3.0))         # two key cards pin in the counter's floor; the hand sets off
    m("compose_key1", W(19, "text", on(19) + .52))         # "...text her": the texting key at the front door
    m("compose_key2", W(19, "mark", on(19) + 1.48))        # "...mark it ready": the marking-ready key at the arch
    L(20, gap=.5)                                          # "Go on." (clicking both keys, D7)
    fx("mouse_click", m("click_text", on(20) - .02), gain=.5, label="the texting key: yes, on 'Go'")
    fx("mouse_click", m("click_ready", on(20) + .85), gain=.5, label="the marking-ready key: yes")
    sc = T.rev("c", 2, pen=mk["click_ready"] + .6)         # both keys turned brass: two clouds, one note
    m("walk1", sc + .4)                                    # Sofia's hand-back starts as the note is signed (quarters)
    T.lap(1, T.grid(mk["walk1"] + .45, BEAT, mk["walk1"] + .1), BEAT, .16)
    fx("clunk", m("clunk2", mk["walk1"] + 2.5), gain=.5, label="Kwame's")
    L(21, at=mk["clunk2"] + .45)                           # "Kwame's."
    m("walk2", off(21) + .1)                               # quicker: eighths
    T.lap(2, T.grid(mk["walk2"] + .2, BEAT / 2, mk["walk2"] + .1), BEAT / 2, .15)
    fx("clunk", m("clunk3", mk["walk2"] + 1.6), gain=.5, label="Jana's")
    L(22, at=mk["clunk3"] + .4)                            # "And Jana's."
    T.lap(3, T.grid(on(22) + .8, BEAT / 3, on(22) + .5), BEAT / 3, .14)   # quicker still: triplets, under the line
    m("walk3", mk["lap3_1"] - .15)
    L(23, gap=.9)                                          # "That's three bikes handed back, and the same four steps..."
    m("tickets_lift", W(23, "three", on(23) + .5))         # the three READY tickets lift
    for k, w in enumerate(("four", "steps", "each", "time")):
        m(f"station{k + 1}", W(23, w, on(23) + 2.6 + .4 * k))   # the four stations light, one per word
    m("compose_same", W(23, "same", on(23) + 2.1))
    m("shortcut_card", W(23, "shall", on(23) + 4.5))      # the shortcut card pins in the counter's floor
    L(24, gap=.4)                                          # "Can you?" (the hand sets off on "Can")
    fx("mouse_click", m("click_shortcut", off(24)), gain=.5, label="the shortcut card: yes, at the end of 'Can you?'")
    L(25, at=mk["click_shortcut"] + BEAT_B)                # "Give me a moment." (Barnaby's beat after the click)
    m("compose_live", mk["click_shortcut"] + .3)           # "Joining the steps into one 0:00", ticking at 1x
    # the time-lapse (two bars): the timer runs fast and eases to 0:45 while Synapse's pen, at a hand's pace, flies out
    # to the passage's counter end, runs along it as the loop pulls taut, and letters it "Hand back a bike"
    lapse = m("compose_lapse", off(25) + .15)
    fx("timelapse", lapse, dur=2 * BAR, gain=.3, label="time passes: the 45 s of work in two bars")
    pd = lapse + .1                                        # rev_d_pen: the pen's flight to the passage's counter end
    taut = m("compose_taut", pd + T.natural[3]["pen"])
    fx("pen", taut, dur=PASSAGE_RUN, gain=.3, label="Synapse's pen draws the passage as the loop pulls taut")
    letter = m("compose_letter", taut + PASSAGE_RUN + .2)
    fx("pen", letter, dur=LETTERING, gain=.3, label="Synapse's pen writes 'Hand back a bike'")
    made = m("compose_made", lapse + 2 * BAR)              # "Joined the steps into one 45s"; the chord
    assert made >= letter + LETTERING + .2, "the passage isn't lettered before it's made"
    sd = T.rev("d", 3, pen=pd, cloud=made + .3)            # the pen is out: the cloud round the passage, the note
    fx("clunk", m("clunk4", sd + 1.4), gain=.5, label="Tom's Brompton")
    L(26, at=mk["clunk4"] + .45)                           # "Tom's Brompton."
    m("walk4", off(26) + .1)                               # the one step, along the passage
    assert mk["walk4"] >= mk["rev_d_filed"], "Tom's step starts while row 4 is still filing"
    L(27, gap=.6)                                          # "Tom's been texted, and it's marked ready."
    m("tom_texted", W(27, "texted", on(27) + .6))          # the phone bubble
    m("tom_ready", W(27, "marked", on(27) + 1.7))          # his ticket lands fourth at READY
    s6 = off(27) + 1.2                                     # hold the plan, then the empty desk

    # ── 6: A room Theo never built (Mon 14:31, then 16:14-16:21) ────────────────────────────────────────────────
    T.scene(6, s6)
    T.section("lull", s6, "the montage stops on the cut: the workshop and the time-lapse swell carry the lull")
    m("lull", s6)                                          # the empty Monday desk ~14:31; he's back at the bikes
    fx("freewheel", s6 + .2, dur=2.4, gain=.32, label="a wheel spins down in the workshop (the lull)")
    m("lull_dissolve", s6 + 1.1)                           # dissolve (1.9 s) to s6_lamp_on frame 1: dusk, the lamp off
    fx("timelapse", mk["lull_dissolve"], dur=2.4, gain=.3, label="time passes: afternoon to dusk")
    m("lull_dusk", s6 + 3.0)                               # the dim desk held; the beds thin to room tone
    fx("chair", m("lull_chair", s6 + 3.3), gain=.4, label="Martin sits again: a chair creak and a breath out")
    fx("lamp_on", m("lamp_on", s6 + 4.1), gain=.55, label="the desk lamp clicks on: dusk, Martin at Theo's desk")
    m("late", mk["lamp_on"] - .5)                          # s6_lamp_on plays from here (its lamp 0.5 s in)
    T.section("before_build", mk["lamp_on"], "quieter, the walking figure thins out under the question")
    held(28, "mouse", at=mk["lamp_on"] + .9 + TALK_BEAT)   # "Okay, who's got too much on this week?"
    L(29, gap=REPLY)                                       # "The system can't tell me - there's no report for it..."
    m("sticky", on(29) + .3)                               # the sticky note on the bezel
    m("soon_tab", on(29) + 3.0)                            # the 2D desktop: Theo's Jobs page left, his window right
    fx("mouse_click", m("soon_tap", W(29, "always", mk["soon_tab"] + 1.1)), gain=.45,
       label="the arrow clicks Reports (coming soon!!): the Coming soon!! page opens")
    # v5: no cut out to the dusk desk for "I could write it": we stay on the screen through 30-32
    L(30, gap=.7)                                          # "I could write it, if you like."
    held(31, "mouse", at=off(30) + REACT + TALK_BEAT)      # "You can do that?" (the press on screen)
    L(32, gap=REPLY)                                       # "With your say-so. I'll work on a copy..."
    C = m("build_copy", W(32, "copy", on(32) + 2.0))       # the plan card appears in his window
    m("build_world", C + 4.6)                              # his world opens out of his window
    m("build_plan", C + 5.0)                               # the tracing paper slides over: "A copy. Yours stays as it is."
    m("build_read", C + 5.5)                               # the pencil traces the back office, rings Theo's "planned 2011"
    m("build_write", C + 8.15)                             # draws Workload inside Theo's dashed outline
    m("build_gauges", C + 9.2)                             # three empty gauges: Dev 20, Ravi 30, Priya 30
    m("build_close", C + 10.3)                             # closes back into his window, same framing: "Running every check"
    fx("pencil", mk["build_read"], dur=2.4, gain=.3, label="graphite on tracing paper: the walls, the ring round Theo's label")
    fx("pencil", mk["build_write"], dur=.85, gain=.3, label="graphite: the room drawn inside the 2011 outline")
    fx("pencil", mk["build_gauges"], dur=.7, gain=.28, label="graphite: three empty gauges")
    for k, dt in enumerate((1.0, 4.0, 8.0, 9.1, 10.0, 11.85)):
        fx("tick", m(f"tick{k + 1}", C + dt), k=k + 1, gain=.14 if k < 5 else .2,
           label=f"build step {k + 1} of 6: one celeste tick" + (", the fullest" if k == 5 else ""))
    L(33, at=off(32) + 10.0)                               # (10.0 s wordless) "Done. It adds up each mechanic's..."
    m("build_card", W(33, "done", on(33)))                 # the card arrives; the plan folds to "Waiting for your yes"
    m("glasses", W(33, "way", on(33) + 2.9))               # "...the way Theo's notes count them.": glasses on job card 4478
    m("build_reads", W(33, "only", on(33) + 5.0))          # "It only reads...": "23 of 23 checks pass", "Nothing."
    m("build_shall", W(33, "shall", on(33) + 8.4))         # "Shall I add it?": down to the buttons (one move, 0.9 s)
    held(34, "mouse", at=off(33) + REACT + TALK_BEAT)      # "Mm-hmm. Add it." (his spoken yes does nothing)
    L(35, gap=REPLY)                                       # "That one needs your click, Martin..."
    m("build_cursor", W(35, "click", on(35) + 1.2))        # the arrow rises for "Yes, add it", hovers with a tremor
    L(36, gap=.6)                                          # protected: 0.6 s before "Fussy." (clicking)
    fx("mouse_click", m("click_build", W(36, "fussy", on(36) + .4, edge=1)), gain=.62)   # the click on "fussy"
    m("build_click", mk["click_build"])                    # "Adding it..."; cut on the click to the desktop
    m("reload", mk["click_build"] + .4)                    # Theo's system reloads
    fx("reload", mk["reload"], gain=.25, label="the page reloads")
    m("tab_change", mk["reload"] + 1.1)                    # "Reports (coming soon!!)" -> "Reports"
    m("build_tabchange", mk["tab_change"])
    T.section("lift", mk["tab_change"], "release on the click and the tab change")
    # the build climbs from his world to the click: 8 bars into the lift, else 7 (score_v2.py asserts 7 or 8)
    for nb in (8, 7):
        bt = mk["tab_change"] - nb * BAR + .05
        if bt >= mk["build_world"] + 1.0 or nb == 7:
            break
    T.section("build", bt, "rising, focused: builds to the click")
    # after the click, at a hand's pace: the Workload table held 2.6 s; his world out of the receipt; the tracing paper
    # lifts away; the pencilled room goes to ink (the comp's `room`, no pen); NEW; then rule 19 for row 5
    nr = m("new_room", mk["tab_change"] + 2.6)
    m("build_room", nr)
    fx("paper", m("room_lift", nr + .6), dur=.8, gain=.3, label="the tracing paper lifts away")
    ink = m("room_ink", nr + 1.4)                          # the pencilled room goes to ink
    m("room_inked", ink + ROOM_INK)
    m("room_new", mk["room_inked"] + .15)                  # the NEW sticker
    fx("bell_soft", mk["room_new"] + .05, gain=.3, label="a new room")
    pe = mk["room_new"] + .35                              # the pen leaves the band for the cloud round the room
    se = T.rev("e", 4, pen=pe, push=pe + T.natural[4]["pen"])
    L(37, at=max(se + 1.4, mk["rev_e_filed"] + .15 - T.rel(37, "his")))   # "Dev's carrying thirty-one hours..."
    m("room_hours", W(37, "his", on(37) + 2.2))            # the workshop push: Dev 31 of 20 ("...his twenty")
    assert mk["room_hours"] >= mk["rev_e_filed"], "the workshop push starts while row 5 is still filing"
    held(38, "mouse", at=off(37) + REACT + TALK_BEAT)      # "Good idea." (held; we're in his world)
    m("reassign", mk["bubble38"] + BEAT_B)                 # the key card pins (the app's answer, after its beat)
    m("build_assigncard", mk["reassign"])
    fx("mouse_click", m("build_assignclick", mk["build_assigncard"] + 1.2), gain=.5, label="the reassign key: yes")
    sf_ = T.rev("f", 5, pen=mk["build_assignclick"] + .6)  # the arch key: rule 19 in full (v4 wrote it into the band)
    m("build_records", sf_ + .6)                           # Barnaby uses it: 4471 and 4472 slide Dev -> Priya
    m("build_jobsflip", mk["rev_f_filed"] + .4)            # it closes into his window: the Jobs page, the two rows to Priya
    fx("pop", mk["build_jobsflip"] + .3, gain=.18, label="two rows change")
    m("s6_chair", mk["build_jobsflip"] + 2.2)              # the empty chair (v2's image, no grade): into Tuesday
    s7 = mk["s6_chair"] + 1.6

    # ── 7: Priya, day one (Tue 24 Nov, 08:34) ───────────────────────────────────────────────────────────────────
    T.scene(7, s7)                                         # x_chair_tuesday 1.8 s, a hard cut from the empty chair
    fx("bustle", s7 - .8, level=1.0, label="Tuesday workshop bustle (bed; leads the cut)")
    T.section("tuesday", s7, "settles: soft picking")
    m("priya_room", s7 + 1.8)                              # the Tuesday medium
    m("priya_push", mk["priya_room"] + 1.4)                # v5: the push through the glass before she speaks (0.75 s)
    m("priya_window", mk["priya_push"] + .75)              # the whole 2009 desktop: Martin's chat still open
    # v5, decision 5: she clicks New conversation (Martin's chat moves to the history), then holds Hold to talk
    fx("mouse_click", m("new_conv", mk["priya_window"] + 1.1), gain=.45, label="Priya clicks 'New conversation'")
    m("new_conv_done", mk["new_conv"] + .6)                # the chat in the history; an empty thread
    held(39, "mouse", at=mk["new_conv_done"] + .9 + TALK_BEAT)   # "So you're why I've got two wheel builds..."
    m("priya_bubble", mk["bubble39"])
    L(40, gap=REPLY)                                       # "Guilty. Dev had thirty-one hours booked. You had none."
    m("priya_reply", on(40) - .13)                         # 1.6 s eased push from the desktop to his window
    held(41, "mouse", at=off(40) + REACT + TALK_BEAT)      # "Fair. What else can this thing do?" (held)
    fx("mouse_click", m("priya_click", mk["bubble41"] + 1.0), gain=.45,
       label="Priya clicks 'What he can do' in the top bar after her question")
    m("priya_app", mk["priya_click"] + .15)                # the sheet open: "He can use 11 of the 24 things it can do"
    L(42, at=mk["priya_app"] + 1.5)                        # "Your jobs, the parts they need..."
    m("priya_world", on(42))                               # her bench opens out of his window, the bell leading
    m("priya_parts", W(42, "parts", on(42) + 1.1))         # "Spokes short / on the shelf" stamps in
    m("priya_collect", W(42, "who's", on(42) + 2.0))       # Ready to collect slides in
    m("priya_bench", W(42, "and", on(42) + 3.5))           # "And Theo left you a note": the README slip drops in
    m("readme_note", mk["priya_bench"] + .25)              # 2.0 s ease to the note, held: never trust the stock count...
    L(43, gap=.8)                                          # "Noted." (a small laugh): the room, Tuesday medium
    s8 = off(43) + 1.6

    # ── 8: Any house (Lisbon, Tue 24 Nov 09:39) ─────────────────────────────────────────────────────────────────
    T.scene(8, s8)
    fx("street", s8 - 1.0, level=1.0, label="Lisbon: street below the window (bed; leads the cut)")
    T.section("lisbon", s8, "brighter, fuller: the new desk")
    m("lisbon_wide", s8)                                   # v5: ONE approach from here into his monitor
    m("nata", s8 + 3.1)
    fx("cup", s8 + 3.4, gain=.35, label="an espresso cup set down on its saucer")
    m("realapp", s8 + 4.8)                                 # the approach lands: his dark desktop, the real app (DARK)
    fx("mouse_click", m("lis_connect_click", mk["realapp"] + 2.0), gain=.45,
       label="Theo clicks 'Connect a system': the form opens")
    end = T.typed(typist.LISBON, mk["lis_connect_click"] + .9, "lisbon")
    m("typing", mk["lis_name"])                            # the first key (the push to the form)
    L(44, at=end + .35)                                    # "Barnaby - new job. This is the crew's memory." (aloud)
    m("connect", W(44, "memory", on(44) + 2.3))            # Connect pressed on "memory"
    m("connect_hover", mk["connect"] - .5)
    fx("mouse_click", mk["connect"], gain=.5, label="Connect")
    m("synapse_log", mk["connect"] + .3)                   # Synapse reads Quorum: "Extracted 13 endpoint(s)"
    m("pullback", mk["connect"] + .29)                     # ease back out to the whole desktop
    m("lis_connecting", mk["connect"] + .45)               # the connecting card, held as on Thursday
    m("theo_world", mk["connect"] + 2.5)                   # his hologram opens out of the card's working bell
    lb = m("lis_build", mk["theo_world"] + .6)             # v5: the slower build, out of his code, at Thursday's pace
    m("lis_built", lb + QUORUM_SECS)
    tq = holo_timeline("quorum", QUORUM_SECS, 13)
    m("lis_extracted", lb + tq["extracted"])               # "Extracted 13 endpoints"
    fx("shimmer", lb, dur=QUORUM_SECS, gain=.35, files_at=tq["files"], ticks_at=tq["lands"], extracted=tq["extracted"],
       label="the Quorum hologram builds out of his code: 13 soft ticks as its routes land (C3's timeline)")
    L(45, at=max(mk["lis_built"] - .5, mk["lis_extracted"] + .3))   # "Thirteen endpoints, sir - and two deadlines..."
    m("push_deadlines", W(45, "two", on(45) + 2.0))        # one 2.0 s reframe: the date pairs split
    held(46, "space", at=off(45) + .3 + TALK_BEAT, kb="lisbon")   # "Still Theo."
    m("still_theo", on(46) - .1)
    m("sir_strike", on(46))                                # the printed "sir" strikes through
    L(47, gap=REPLY)                                       # "Theo."
    m("sir_theo", on(47))                                  # "Theo" writes into its place
    held(48, "space", at=off(47) + .5 + TALK_BEAT, kb="lisbon")   # "And the render box?"
    m("renderbox", on(48))                                 # 1.5 s reframe out; the render box assembles beside Quorum
    rb = m("renderbox_build", mk["renderbox"] + BOX_AT)    # its build (C3: 3.0 s, v4's pace, which was right)
    m("renderbox_built", rb + BOX_SECS)
    tb = holo_timeline("renderbox", BOX_SECS, 28)
    fx("shimmer", rb, dur=BOX_SECS, gain=.3, files_at=tb["files"], ticks_at=tb["lands"], extracted=tb["extracted"],
       label="the render box builds out of its code: 28 soft ticks as its routes land (C3's timeline)")
    L(49, gap=REPLY)                                       # "Twenty-eight endpoints. It's on the big card..."
    assert on(49) >= rb + tb["extracted"], "Barnaby counts the render box's endpoints before they've landed"
    m("gpu", W(49, "big", on(49) + 2.0))                   # the GPU slab "gpu0, 48 GB" lights
    m("queued", W(49, "three", on(49) + 3.1))              # three cubes stack: "3 queued"
    m("lis_close", off(49) + .2)                           # the hologram closes back into the bell (0.6 s)
    m("lis_screen", mk["lis_close"] + .6)                  # v5: his screen, held (no cut straight to the room)
    L(50, gap=.9)                                          # "Show-off." (on his screen)
    m("lis_room", off(50) + 2.2)                           # then the room: lisbon_02_medium_day, held
    s9 = mk["lis_room"] + 1.8                              # protected: 1.6 s after "Show-off." (now 4.0)

    # ── 9: Goodnight (shop 18:40, Lisbon 20:07) ─────────────────────────────────────────────────────────────────
    T.scene(9, s9)
    m("shop_night", s9)
    fx("rain", s9 - 1.0, fade_in=1.6, level=.8, label="rain returns over the shop (bed; leads the cut)")
    T.section("close", s9, "resolve: a held chord, the bell, a last roll")
    L(51, at=s9 + 2.4)                                     # Martin (o.s., coat on, keys): "Night, Barnaby."
    fx("coat", on(51) - 1.4, gain=.3, label="Martin's coat on")
    fx("keys_jingle", on(51) - .6, gain=.3, label="Martin's keys")
    L(52, gap=.6)                                          # "Goodnight, Martin."
    m("shop_dim", W(52, "martin", on(52) + .5))            # Martin's 2009 LCD dims slowly, its colours washing out
    m("shop_sleep", mk["shop_dim"] + .8)                   # dark
    m("shop_bell", mk["shop_dim"] + 1.8)                   # the bell full on the sleeping screen
    fx("door_shop", off(52) + .5, gain=.35, label="the back-office door, then the shop door (o.s.)")
    m("lisbon_night", off(52) + 1.7)                       # the dissolve
    fx("street_night", mk["lisbon_night"], level=1.0, label="a quieter street outside in Lisbon (bed)")
    L(53, at=mk["lisbon_night"] + 2.4)                     # Theo (o.s., leaving): "Night, Barnaby."
    L(54, gap=.6)                                          # "Goodnight, Theo."
    # v5, decision 7: his screens snap off (~0.1 s), one monitor after the other, then the laptop a beat later
    o1 = m("lis_off1", off(54) + .35)
    m("dim", o1)                                           # (v4's name)
    o2 = m("lis_off2", o1 + .3)
    o3 = m("lis_off_laptop", o2 + 1.0)
    for k, t in enumerate((o1, o2, o3)):
        fx("panel_off", t, gain=.25, k=k, label=("the left monitor", "the right monitor", "the laptop")[k]
           + " snaps off: a faint tick")
    m("lisbon_dark", o3 + .1)
    m("lisbon_bell", mk["lisbon_dark"] + .9)               # his bell on the sleeping laptop
    fx("door_lisbon", o3 + .5, gain=.3, label="the studio door (o.s.)")
    m("two_desks", mk["lisbon_dark"] + 1.6)
    fx("bell", m("bell_final", mk["two_desks"] + 1.2), gain=.42, label="the real bell, once")
    m("title", mk["bell_final"] + .8)                      # Barnaby / Every system deserves a butler.
    m("new_desk_fades", mk["title"] + 3.2)
    m("old_ones", mk["new_desk_fades"] + .9)               # Even the old ones.
    m("end_card", mk["old_ones"] + 2.8)                    # the end card, beat 1
    m("end_beat2", mk["end_card"] + 4.0)                   # beat 2: Built on Synapse, the figures, the voices, small print
    m("credit", mk["end_beat2"])
    m("small_print", mk["end_beat2"] + .3)
    m("fade_out", mk["end_card"] + 9.0)                    # the card held 9 s
    end = mk["fade_out"] + 1.0
    m("end", end)
    T.scenes[-1]["end"] = round(end, 3)

    # ambience beds: each runs until the next place or time of day (score_v2 fades them in and out)
    until = {"rain": mk["timelapse"] + 1.6, "fan": s3 + 1.2, "radio": s3 + .6, "workshop": s7 + .8,
             "bustle": s8 + .3, "street": s9 + .6}
    for s in T.sfx:
        if s["type"] in until and "until" not in s and s["t"] < until[s["type"]]:
            s["until"] = round(until[s["type"]], 3)
        if s["type"] in ("rain", "street_night") and "until" not in s:
            s["until"] = round(end, 3)
    return end


def build_bars(marks: dict, music: list[dict]) -> int:
    """How many bars the build climbs into the lift, as score_v2.py counts them (its grid has a bar line on the tab
    change; the build starts on the first bar at or after its cue, allowing 0.15 bar early). It asserts 7 or 8."""
    lift = marks["tab_change"]
    grid0 = lift - BAR * math.floor(lift / BAR)
    sec = {x["section"]: x["t"] for x in music}
    k_lift = math.ceil((sec["lift"] - grid0) / BAR)
    k_build = math.ceil((sec["build"] - grid0) / BAR - .15)
    return k_lift - k_build


def protected(T: Timeline) -> list[str]:
    """The written silences (.demo/review/film_v3/PLAN.md section 1): each at least as long as it was."""
    mk, on, off = T.marks, T.on, T.off
    rows = [("'Seventeen years.' to the next sound of Theo", mk["headphones"] - off(4), 1.6),
            ("after 'for me'", on(6) - off(5), 1.0),
            ("'Noted.' to his first click", mk["sun_click"] - off(8), 1.3),
            ("the lamp click to dark", mk["timelapse"] - mk["lamp_off"], 1.6),
            ("before 'Fussy.'", on(36) - off(35), .6),
            ("after 'Show-off.'", mk["shop_night"] - off(50), 1.6)]
    bad = [f"{w}: {got:.2f} s < {need} s" for w, got, need in rows if got < need - 1e-6]
    return bad


def main() -> int:
    cues = json.loads(CUES.read_text(encoding="utf-8"))
    man = json.loads(MANIFEST.read_text(encoding="utf-8"))
    lines = cues["voice"]
    assert len(man) == len(lines), "manifest and cue lines differ: re-run voices.py first"
    spans = []
    for v, mm in zip(lines, man):
        assert v["text"] == mm["text"], f"manifest out of date for: {v['text']}"
        x, sr = load(HERE / mm["file"])
        a, b = active_span(x, sr)
        spans.append((a, b, len(x) / sr))
    # two passes: the first finds the tab change (the score's bar grid); the second puts scene 5's laps on that grid.
    # Nothing placed from a grid point feeds the tab change, so the grid is the same both times.
    first = Timeline(lines, spans)
    build(first)
    lift = first.marks["tab_change"]
    T = Timeline(lines, spans, grid0=lift - BAR * math.floor(lift / BAR))
    end = build(T)
    assert abs(T.marks["tab_change"] - lift) < 1e-9, "the laps moved the tab change"
    missing = [i for i in range(1, len(lines) + 1) if i not in T.t]
    assert not missing, f"lines not placed: {missing}"
    bars = build_bars(T.marks, T.music)
    assert bars in (7, 8), f"the build is {bars} bars into the lift: score_v2.py wants 7 or 8 (move the build section)"
    bad = protected(T)
    assert not bad, "protected silences shortened: " + "; ".join(bad)
    # line 55's slot: a take longer than the slot still moves nothing; it plays over the radio's click and, past
    # L55_SLOT + 1.0 s, over the cut to the photo (an L-cut), and the clash check below still guards line 4
    l55 = T.off(55) - T.on(55)
    if l55 > L55_SLOT:
        print(f"note: line 55 is {l55:.2f} s, {l55 - L55_SLOT:.2f} s past its slot: it runs over the radio's click"
              + (" and into the photo" if l55 > L55_SLOT + 1.0 else ""))

    # nothing overlaps (speech end of one line to the speech onset of the next, in time order)
    order = sorted(T.t, key=lambda n: T.on(n))
    worst = min(T.on(b) - T.off(a) for a, b in zip(order, order[1:]))
    clashes = [(a, b) for a, b in zip(order, order[1:]) if T.on(b) - T.off(a) < 0.15]

    for i, v in enumerate(lines, 1):
        v["t"] = T.t[i]
        v["speech"] = [round(T.on(i), 3), round(T.off(i), 3)]
    out = {
        "version": VERSION,
        "duration": round(end, 2),
        "fps": 15,
        "voices": cues["voices"],
        "pace_wpm": cues.get("pace_wpm", {}),
        "scenes": T.scenes,
        "voice": lines,
        "sfx": sorted(T.sfx, key=lambda s: s["t"]),
        "music": sorted(T.music, key=lambda s: s["t"]),
        "marks": T.marks,
        # v5: the held lines' beats, every keystroke, and every note Synapse writes (line by line)
        "talk": sorted(T.talks, key=lambda x: x["press"]),
        "keys": sorted(T.keys, key=lambda x: x["t0"]),
        "writing": sorted(T.writing, key=lambda x: x["note"]),
        "beats": {"talk_beat": TALK_BEAT, "release": RELEASE, "bubble": BUBBLE, "barnaby_beat": BEAT_B,
                  "reply": REPLY, "landing_hold": HOLD, "passage_run": PASSAGE_RUN, "lettering": LETTERING,
                  "room_ink": ROOM_INK, "line55_slot": L55_SLOT,
                  "natural_source": "look/synapse/frames/v5/natural.json" if NATURAL_JSON.exists() else "layout.NATURAL"},
    }
    CUES.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    PAGE_CUES.parent.mkdir(parents=True, exist_ok=True)
    PAGE_CUES.write_text("/* generated by video/v2/audio/layout.py: do not edit */\nwindow.CUES = "
                         + json.dumps(out, ensure_ascii=False) + ";\n", encoding="utf-8")

    print(f"{'scene':<28} {'start':>7} {'end':>7} {'len':>6}   script")
    for s in T.scenes:
        a, b = s["script"]
        print(f"{s['id']} {s['title']:<26} {s['start']:7.2f} {s['end']:7.2f} {s['end'] - s['start']:6.2f}   "
              f"{a // 60}:{a % 60:02d}-{b // 60}:{b % 60:02d} ({b - a}s)")
    print(f"total {end:.2f}s = {int(end // 60)}:{end % 60:05.2f}; tightest gap {worst * 1000:.0f} ms; "
          f"{len(clashes)} clash(es) {clashes or ''}; the build climbs {bars} bars into the lift")
    return 1 if clashes else 0


if __name__ == "__main__":
    raise SystemExit(main())
