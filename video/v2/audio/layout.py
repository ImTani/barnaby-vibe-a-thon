"""The film's timing: every voice line, sound effect, music section and picture mark, laid out from the real rendered
voice durations. Writes video/v2/cues.json (the cue sheet) and video/v2/animatic/cues.js (the same data for the film
and animatic pages).

  runtime/voice/.venv/Scripts/python video/v2/audio/layout.py

How lines are placed: each line's *speech* (first to last 10 ms frame above -40 dB, as SPEECH.md measures) starts a
gap after the previous line's speech ends, so the gaps below are the silences you hear. Gaps follow SPEECH.md:
speaker changes ~200-500 ms (SPK 0.30 s; QUICK 0.22 s for a snap answer like "Yes." after "Shall I?"); a beat or an
action between lines is written out explicitly. Nothing overlaps (checked at the end).

v4 (the clock of .demo/review/v3_fix/FIX_PLAN.md and the proposals' beat sheets in .demo/review/v3_fix/proposals/):
- scenes 1-2 (proposal 1, with its five trims): the key drop is gone; Theo double-clicks the Barnaby icon, the window
  opens maximized on the empty page, he connects the back office, the hologram builds under "Right. Barnaby...", and
  after "Noted." he switches it to light, restores the window into its slot and closes it (FIX_PLAN D1) before the
  lamp goes off;
- scenes 3-4 (proposal 3): Martin opens Barnaby with a click on the pinned bell, the live line has its moment, the key
  card is clicked, the order is answered by voice, his world closes into the receipt and he clicks Purchase Orders;
- scene 5 (proposal 5): the laps on the score's grid (quarters, eighths, triplets), the 3.3 s time-lapse after "Give
  me a moment.", then 0.8 s on the plan after "...marked ready." (FIX_PLAN 3);
- scene 6 (proposal 5b with its three buy-backs): the lull (the empty afternoon desk, the dissolve to dusk, the chair,
  the lamp), the Build's six ticks around his world on the tracing paper, the Workload hold 2.6 s;
- scenes 7-9 (proposal 6): Priya's click on "What he can do" and her bench, line 42 +0.8 s, Lisbon's hologram marks,
  the goodnights re-timed so the screens sleep after the words, the end card 9 s;
- every change Synapse draws on Martin's plan follows FIX_PLAN rule 19 (rev(): the cloud, the note, the signature's
  stamp, the note filing up into the band).
Every line's words and take are as in v3; the protected silences (.demo/review/film_v3/PLAN.md section 1) and the two
sync points score_v2.py asserts (the click on "fussy", the lift on the tab change) hold.

Edit the beat sheet in build() and re-run; then re-run voices.py (cached) to refresh the manifest's t values:
  runtime/voice/.venv/Scripts/python video/audio/voices.py --cues video/v2/cues.json --out video/v2/audio/voice \
      --takes video/v2/audio/takes --only none
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
V2 = HERE.parent
ROOT = V2.parents[1]
sys.path.insert(0, str(V2))
from speech_probe import active_span, load  # noqa: E402

CUES = V2 / "cues.json"
MANIFEST = HERE / "voice" / "manifest.json"
PAGE_CUES = V2 / "animatic" / "cues.js"
VERSION = ("4.0 (the v4 clock, 27 Nov 2026: .demo/review/v3_fix/FIX_PLAN.md and its proposals' beat sheets; timed from "
           "the rendered voices by video/v2/audio/layout.py)")

SPK, QUICK, SAME = 0.45, 0.30, 0.60   # v2.2: film beats, not phone-call gaps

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
# Martin's lines said holding the app's "Hold to talk" (rule 11), as the scenes press it (P.talk in film/lib/screen.js:
# pressed at the line's speech onset, let go at its end; s3.js, s4.js, s5.js, s6.js)
TALK_LINES = (9, 11, 13, 17, 18, 28, 31, 34, 38)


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

    def rev(self, x: str, what: str, cloud: float, push: float | None = None, note: float | None = None,
            stamp: float | None = None, file: float | None = None) -> float:
        """A change Synapse draws on Martin's plan, read where it happened (FIX_PLAN rule 19; the mark names keep v3's
        rev_<x>). rev_<x>_cloud: the pen leaves the band and inks the cloud round the change (0.5 s); rev_<x>_push: a
        push to a framing that holds the change and its note (only where the beat has one); rev_<x>_note: the pen
        writes the note in the nearest empty floor (the mark, the name, "Redrawn by Synapse in ...", YES FROM); rev_<x>:
        the signature and time finish, with a dry stamp's thump; rev_<x>_file: the note files up into its row in the
        band while the camera returns to the wide and the counts tick. Defaults: the note 0.4 s after the cloud, the
        stamp 1.3 s after it, the filing 1.2 s after the stamp (the note on screen about 2.1 s)."""
        note = cloud + .4 if note is None else note
        stamp = cloud + 1.3 if stamp is None else stamp
        file = stamp + 1.2 if file is None else file
        assert cloud < note < stamp < file, f"rev {x}: cloud, note, stamp, file out of order"
        self.mark(f"rev_{x}_cloud", cloud)
        if push is not None:
            self.mark(f"rev_{x}_push", push)
        self.fx("pen", self.mark(f"rev_{x}_note", note), dur=round(stamp - note, 3), gain=.3,
                label=f"Synapse's pen writes the note for '{what}'")
        self.fx("stamp", self.mark(f"rev_{x}", stamp), gain=.45,
                label=f"'{what}': the signature and the time, a dry stamp's thump")
        self.mark(f"rev_{x}_file", file)
        return stamp

    def lap(self, n: int, start: float, step: float, gain: float) -> None:
        """Hand-back n's four stops (the job, the customer, a text, the status), `step` apart from `start` (on the
        score's grid: quarters, then eighths, then triplets): marks lap<n>_1..4, one of Barnaby's steps on each."""
        for k in range(4):
            t = self.mark(f"lap{n}_{k + 1}", start + k * step)
            self.fx("step", t, gain=gain, label=f"hand-back {n}, stop {k + 1} of 4: {STOPS[k]}")


def build(T: Timeline) -> float:
    """v4 pacing: the v3 beat sheet re-timed to .demo/review/v3_fix/FIX_PLAN.md and the merged proposals. Times in the
    comments are the proposals' film times where they give them (scenes 1-4 on proposal 1 and 3's clocks, scene 5 on
    v3's, scene 6 on 5b's, scenes 7-9 on v3's)."""
    m, fx, L, on, off, mk, W = T.mark, T.fx, T.line, T.on, T.off, T.marks, T.word

    # ── 1: Nine tabs (Thu 19 Nov, 21:47) ─────────────────────────────────────────────────────────────────────────
    # v4 (proposal 1): picture unchanged; re-staged by sound so MARTIN is at the PC, hunting, and Theo is across the
    # room packing.
    T.scene(1, 0.0)
    fx("rain", 0.0, fade_in=3.0, level=1.0, label="rain on the window (bed)")
    fx("fan", 0.6, level=1.0, label="PC fan spins up, then hums (bed)")
    fx("radio", 0.4, level=.55, label="a radio far off in the workshop (bed)")
    m("light_up", 0.3)                                     # the back office comes up from 0.3 s
    L(55, at=2.6)                                          # line 55: Martin in the doorway behind the camera (the camera
    #                                                        is his POV): "And when you're in Lisbon... who looks after
    #                                                        all this, then?" pinned by its onset; nothing is placed from
    #                                                        it, so takes/55_Martin.wav drops in with nothing else moving
    fx("hdd", 4.2, dur=1.6, label="hard drive chatter")
    m("medium", 5.2)                                       # the approach starts (it is his walk in)
    fx("footsteps", m("footsteps", mk["medium"] + 1.0), dur=3.2, gain=.4,
       label="Martin walks in over the old floorboards: wooden footsteps under the approach")
    m("screen", mk["medium"] + 5.0)                        # the approach keeps its 5.0 s (s1_open already plays at 2x)
    fx("chair", m("martin_sits", mk["screen"] - .5), gain=.4,
       label="Martin sits at the PC (out of frame): a chair creak and a breath out")
    m("jiggle", mk["screen"] + .1)                         # the cursor jiggles in a small circle for 0.6 s, during the
    #                                                        push ("where's the pointer?")
    for i in range(9):                                     # nine tabs 0.55 s apart: Martin's hunt (he passes the Parts
        t = m(f"tab{i + 1}", mk["screen"] + .8 + i * .55)  # list at tab5 without recognising it)
        fx("tab", t, pan=-.35 + .08 * i)
        if i in (2, 5, 7):
            fx("hdd", t + .05, dur=.5)
    L(1, at=m("martin_os", mk["tab9"] + .6))              # 0:16.0 "Theo - where's the parts list again?" (now close: over
    #                                                        his shoulder)
    fx("tape", m("tape_rip", off(1) + .07), gain=.4,
       label="parcel tape torn off a roll, off-screen right: Theo packing his box")
    L(2, gap=.7)                                           # Theo, across the room: "Tab four. No - five."
    m("tab4_active", T.word(2, "four", on(2) + .1))
    fx("tab", mk["tab4_active"] + .08, pan=-.1)
    m("tab5_active", T.word(2, "five", on(2) + .9))
    fx("tab", mk["tab5_active"] + .06, pan=-.05)
    L(3, gap=.9)                                           # (beat) "It's the one with the spanner."
    m("spanner", on(3))
    fx("chair", m("martin_up", off(3) + .16), gain=.32, label="Martin gets up: a chair creak (out of frame)")
    fx("radio_off", off(3) + .5, gain=.4, label="the workshop radio clicks off (o.s.)")
    fx("shutter", off(3) + 1.0, dur=2.6, gain=.45, label="Martin pulls the shop shutter down for the night (o.s.)")

    # ── 2: The handover (night, cont'd) ──────────────────────────────────────────────────────────────────────────
    s2 = off(3) + 1.4
    T.scene(2, s2)
    m("photo", s2)                                         # the 2009 photo
    m("calendar", s2 + 2.4)                                # Friday circled
    m("box", mk["calendar"] + 2.0)                         # the moving box
    L(4, at=mk["box"] + 1.0)                               # "Ah... seventeen years."
    fx("chair", m("theo_sits", off(4) + 1.28), gain=.32, label="Theo sits at the PC: a chair creak")
    m("close_tabs", off(4) + 1.6)                          # protected: 1.6 s; then he closes the tabs, one by one
    # Ctrl+W x5, then four clicks; v4 (proposal 1, trim a): the clicks 0.45 s apart after the first
    closes = [.3 + i * .24 for i in range(5)] + [1.82 + k * .45 for k in range(4)]
    for i, dt in enumerate(closes):
        fx("tab_close", mk["close_tabs"] + dt, pan=.3 - .07 * i)
    m("desktop_night", mk["close_tabs"] + closes[-1] + .35)   # trim b: the browser closes 0.35 s after the last tab
    # trim c: the hand leaves for the icon during the browser's close and double-clicks 0.38 s after the desktop shows
    fx("dblclick", m("barnaby_icon", mk["desktop_night"] + .38), gain=.5,
       label="Theo double-clicks the Barnaby icon beside Shop System (the second click 0.16 s after the first, as the "
             "pointer presses)")
    m("barnaby_open", mk["barnaby_icon"] + .17)            # FIX_PLAN rule 3: the busy ring from the second click (~0.5
    #                                                        s); the window grows 92 -> 100 % and fades in over 0.25 s,
    #                                                        MAXIMIZED; the client stays blank 0.3 s
    bell = fx("bell", m("bell_arrive", mk["barnaby_icon"] + .72), gain=.5,
              label="the brass bell: the app's first paint, the empty page (dark), the welcome mark rings")
    T.section("handover", bell + .15, "sparse, warm acoustic guitar enters after the bell")
    m("connect_click", mk["bell_arrive"] + 1.25)           # 1.25 s on the empty page; "Connect a system": the sheet opens
    fx("mouse_click", mk["connect_click"], gain=.45, label="Theo clicks 'Connect a system'")
    fx("typing", m("theo_types", mk["connect_click"] + .2), dur=1.3, gain=.4,
       label="Theo types 'the shop's back office' on the old keyboard, quietly (trim d: 1.3 s)")
    fx("keystroke", m("fields_filled", mk["theo_types"] + 1.35), gain=.4,
       label="the Tab key: a jump cut, C:\\Shop\\BackOffice and http://localhost:8101 filled")
    fx("mouse_click", m("connect_press", mk["fields_filled"] + .5), gain=.45,
       label="Connect: 'Reading the shop's back office...'")
    m("reading", mk["connect_press"] + .45)                # the world opens out of the column card's working mark (0.55 s)
    fx("shimmer", m("holo_build", mk["reading"] + .55), dur=2.0, gain=.35,
       label="the hologram builds behind the scan plane: a rising shimmer with 23 soft ticks, one per endpoint")
    m("holo_built", mk["holo_build"] + 2.0)                # "Extracted 23 endpoints in 9.1 s"; the finished hologram holds
    L(5, at=mk["holo_build"] + .15)                        # "Right. Barnaby - this is the shop's system..." (the lead, 27
    #                                                        Nov: he starts as the shop builds, not 2 s after it)
    L(6, gap=1.0)                                          # protected: 1.0 s after "for me". "Twenty-three endpoints, sir."
    m("holo_sweep", on(6))                                 # all 23 outlines brighten in one sweep
    lit0 = T.word(6, "i've", on(6) + 1.86) + .14           # "I've taken the six that only read": the six turn white
    for k in range(6):
        fx("lit", m(f"lit{k + 1}", lit0 + k * .28), k=k, gain=.3,
           label=f"the six that only read turn white, each with its GET callout: {k + 1} of 6")
    m("count_line", mk["lit6"] + .14)                      # "6 taken, read-only", "16 need a key", "1 kept shut"
    L(7, gap=SPK, after=6)                                 # "It's Theo. And don't call my uncle sir..."
    m("desk_detail", on(7) - .2)                           # the room: the praised pan; the monitor shows his window
    m("old_pc", mk["desk_detail"] - 1.2)                   # his window again: the real app, dark, connected ("He can use
    #                                                        6 of 23"); trim e: held 1.2 s (the hologram's count line
    #                                                        gets the 0.4 s; the lines don't move, so no time is saved)
    m("holo_close", mk["old_pc"] - .6)                     # the world closes back into the same card mark (0.6 s), on
    #                                                        "nobody's given me any keys yet"
    assert mk["holo_close"] > mk["count_line"] + .1, "the hologram closes before its count line"
    L(8, gap=.6)                                           # "Noted."
    # v4 (FIX_PLAN 3 and D1): after the protected beat, Theo hands it over: he switches it to light (the sun), restores
    # the window into its slot beside the back office, and closes it, so Monday shows the bell pinned, not running.
    # The names slot_click and theme_flip are scene 2's first; sun_click and restore_click say what they are.
    fx("mouse_click", m("slot_click", off(8) + 1.51), gain=.42,
       label="Theo clicks the sun: the app turns light, his last act, handing it to Martin")
    m("sun_click", mk["slot_click"])
    fx("mouse_click", m("theme_flip", mk["slot_click"] + .99), gain=.42,   # the hand's trip from the sun, 0.99 s
       label="he restores Barnaby's window into its slot beside the back office")
    m("restore_click", mk["theme_flip"])
    fx("mouse_click", m("app_close", mk["theme_flip"] + 1.0), gain=.42,
       label="he closes it: the bell stays pinned on the taskbar")
    m("mug", mk["app_close"] + .3)                         # the mug in lamplight (cut as the window goes)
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
    L(9, at=mk["clock"] + 2.05)                            # v4 +0.85 (proposal 3): "Right. Barnaby, is it?"
    m("open_hand", on(9) - .83)                            # the cursor sets off for the pinned bell (0.85 s); hover glow
    fx("mouse_click", m("open_click", on(9) + .17), gain=.5,
       label="Martin clicks the pinned bell on the taskbar ('Right.' to himself)")
    m("open_window", mk["open_click"] + .05)               # the window grows 92 -> 100 % in its slot and fades in (0.25 s)
    m("open_paint", mk["open_click"] + .6)                 # the client blank 0.3 s, then Thursday's thread paints
    m("ask_app", T.word(9, "barnaby", on(9) + 1.0))        # on his name: he holds Space, "Listening..."
    m("ask_hi", off(9) + .1)                               # he lets go: his bubble "Barnaby, is it?", "Thinking 0:00"
    L(10, gap=SPK)                                         # "Good morning, Martin." (lands whole at onset)
    m("martin_world", on(10) - .1)                         # the greeting; the push s=1 -> 1.25 (the working frame)
    L(11, gap=.6)                                          # "Can you tell me what's due tomorrow..."
    m("ask_bubble", off(11) + .1)                          # his bubble lands when he lets go
    m("ask_live", mk["ask_bubble"] + .35)                  # the live line: "Looking at repair jobs due on Tue 24 Nov"
    fx("compressor", off(11) - 1.2, gain=.22)
    L(12, gap=1.59)                                        # v4 +0.69: the live line runs 0:00 -> 0:01 on screen
    m("walk", on(12) - .2)                                 # his world opens out of the working bell (0.7 s); the walk
    m("pads_callout", T.word(12, "anika's", on(12) + 2.6))
    m("shelf", off(12) - 1.9)                              # the parts box: one pair of pads inside (3D insert)
    s4 = off(12) + 1.2

    # ── 4: A key (Mon, 08:55-08:56) ──────────────────────────────────────────────────────────────────────────────
    T.scene(4, s4)
    L(13, at=s4 + .6)                                      # back to the working frame. "Alright, order ten from Madison"
    L(14, gap=SPK)                                         # "I can't order parts myself yet..."
    m("unlock_card", on(14) + 1.0)                         # the key card rises (the run's own 1 s after his words); the
    #                                                        column glides to it (0.35 s)
    m("push_card", T.word(14, "but", on(14) + 2.33))       # push 1.25 -> 1.5 over 1.4 s: the card whole
    L(15, gap=1.1)                                         # Martin reads it 1.1 s. "Go right ahead."
    m("unlock_hover", on(15))                              # the hand leaves on "Go" for "Give him the key"
    fx("mouse_click", m("click_unlock", off(15)), gain=.6, label="Give him the key")
    m("unlock_plan", mk["click_unlock"] + .55)             # his world opens out of the "Fitting the new key" bell onto the
    #                                                        back door (08:55)
    fx("key_turn", m("unlock", mk["click_unlock"] + 1.3), gain=.65, label="a real key turning in a lock")
    fx("bell_soft", mk["unlock"] + .9, gain=.32, label="the bell's soft confirm")
    T.rev("b", "Ordering parts", cloud=mk["unlock"] + .29, push=mk["unlock"] + .79)   # into the back half, <= 1.5x
    L(16, at=mk["unlock"] + 1.9)                           # "Ten pairs from Madison, at six pounds fifty a pair. Shall I?"
    m("order_card", T.word(16, "six", on(16) + 1.7))       # the order card pins at the back door (deliveries)
    L(17, gap=.4)                                          # "Yes."
    m("said_order", off(17) - .1)                          # answered by voice: "You said yes" (no click)
    m("close_po", off(17) + .3)                            # his world closes back into the order receipt in his window
    fx("mouse_click", m("click_po", mk["close_po"] + 1.6), gain=.5, label="Martin clicks Theo's 'Purchase Orders' link")
    m("po", mk["click_po"] + .05)                          # the page loads; order 3 slides in, highlighted (+0.35)
    fx("pop", mk["po"] + .45, gain=.2, label="order 3 lands")
    s5 = mk["po"] + 1.85                                   # held at s=1, Barnaby's receipt beside Theo's page

    # ── 5: The same four steps (Mon 14:20) ───────────────────────────────────────────────────────────────────────
    T.scene(5, s5)
    m("afternoon", s5)                                     # light slides across the desk
    fx("clunk", m("clunk1", s5 + 1.4), gain=.55, label="repair stand clamp releases: Sofia's")
    L(18, at=s5 + 2.1)                                     # "Barnaby - Sofia's bike's done."
    L(19, gap=SPK)                                         # "I'll need to text her and mark it ready. May I?"
    m("compose_world", on(19))                             # his world opens out of his window on "I'll"
    m("compose_cards", T.word(19, "may", on(19) + 3.0))    # two key cards pin in the counter's floor; the hand sets off
    m("compose_key1", T.word(19, "text", on(19) + .52))    # (s5, cosmetic) "...text her": the texting key's card
    m("compose_key2", T.word(19, "mark", on(19) + 1.48))   # (s5, cosmetic) "...mark it ready": the marking-ready key's
    L(20, gap=.5)                                          # "Go on." (clicking both keys, D7)
    fx("mouse_click", m("click_text", on(20) - .02), gain=.5, label="the texting key: yes, on 'Go'")
    fx("mouse_click", m("click_ready", on(20) + .85), gain=.5, label="the marking-ready key: yes")
    T.rev("c", "Texting, marking ready", cloud=mk["click_ready"] + .05)   # one note for both keys, files during lap 1
    m("walk1", off(20) + .4)                               # Sofia's hand-back: four stops on the beat (quarters)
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
    m("tickets_lift", T.word(23, "three", on(23) + .5))    # the three READY tickets lift
    for k, w in enumerate(("four", "steps", "each", "time")):
        m(f"station{k + 1}", T.word(23, w, on(23) + 2.6 + .4 * k))   # the four stations light, one per word
    m("compose_same", T.word(23, "same", on(23) + 2.1))
    m("shortcut_card", T.word(23, "shall", on(23) + 4.5))  # the shortcut card pins in the counter's floor
    L(24, gap=.4)                                          # "Can you?" (the hand sets off on "Can")
    fx("mouse_click", m("click_shortcut", off(24)), gain=.5, label="the shortcut card: yes, at the end of 'Can you?'")
    L(25, gap=SPK)                                         # "Give me a moment."
    m("compose_live", mk["click_shortcut"] + .3)           # "Joining the steps into one 0:00", ticking at 1x
    m("compose_lapse", off(25) + .15)                      # the time-lapse: the timer runs fast and eases to 0:45; the
    #                                                        loop pulls taut into the passage (one bar of music: +3.0 s)
    fx("timelapse", mk["compose_lapse"], dur=3.3, gain=.3, label="time passes: the 45 s of work in 3.3 s")
    fx("pen", mk["compose_lapse"] + .2, dur=3.0, gain=.3, label="Synapse's pen draws the passage")
    m("compose_made", mk["compose_lapse"] + 3.3)           # "Joined the steps into one 45s"; the chord
    T.rev("d", "A shortcut: hand back a bike", cloud=mk["compose_made"] + .05, file=mk["compose_made"] + 2.45)
    fx("clunk", m("clunk4", mk["compose_made"] + 2.55), gain=.5, label="Tom's Brompton")
    L(26, at=mk["clunk4"] + .45)                           # "Tom's Brompton."
    m("walk4", off(26) + .1)                               # the one step, along the passage
    L(27, gap=.6)                                          # "Tom's been texted, and it's marked ready."
    m("tom_texted", T.word(27, "texted", on(27) + .6))     # the phone bubble
    m("tom_ready", T.word(27, "marked", on(27) + 1.7))     # his ticket lands fourth at READY
    s6 = off(27) + .8                                      # FIX_PLAN 3: hold the plan 0.8 s, then the empty desk

    # ── 6: A room Theo never built (Mon 14:31, then 16:14-16:21) ────────────────────────────────────────────────
    T.scene(6, s6)
    T.section("lull", s6, "the montage stops on the cut: the workshop and the time-lapse swell carry the lull")
    m("lull", s6)                                          # the empty Monday desk ~14:31 (s5_afternoon's tail); he's back
    #                                                        at the bikes: the workshop up 6 dB
    fx("freewheel", s6 + .2, dur=2.4, gain=.32, label="a wheel spins down in the workshop (the lull)")
    m("lull_dissolve", s6 + 1.1)                           # dissolve (1.9 s) to s6_lamp_on frame 1: dusk, the lamp off
    fx("timelapse", mk["lull_dissolve"], dur=2.4, gain=.3, label="time passes: afternoon to dusk")
    m("lull_dusk", s6 + 3.0)                               # the dim desk held; the beds thin to room tone
    fx("chair", m("lull_chair", s6 + 3.3), gain=.4, label="Martin sits again: a chair creak and a breath out")
    fx("lamp_on", m("lamp_on", s6 + 4.1), gain=.55, label="the desk lamp clicks on: dusk, Martin at Theo's desk")
    m("late", mk["lamp_on"] - .5)                          # s6_lamp_on plays from here (its lamp 0.5 s in)
    T.section("before_build", mk["lamp_on"], "quieter, the walking figure thins out under the question")
    L(28, at=mk["lamp_on"] + 1.0)                          # "Okay, who's got too much on this week?"
    L(29, gap=.6)                                          # "The system can't tell me - there's no report for it..."
    m("sticky", on(29) + .3)                               # the sticky note on the bezel
    m("soon_tab", on(29) + 3.0)                            # the 2D desktop: Theo's Jobs page left, his window right
    fx("mouse_click", m("soon_tap", T.word(29, "always", mk["soon_tab"] + 1.1)), gain=.45,
       label="the arrow clicks Reports (coming soon!!): the Coming soon!! page opens")
    L(30, gap=.7)                                          # "I could write it, if you like." (a slow push to the monitor)
    L(31, gap=SPK)                                         # "You can do that?"
    L(32, gap=SPK)                                         # "With your say-so. I'll work on a copy..." (through the glass)
    C = m("build_copy", T.word(32, "copy", on(32) + 2.0))  # the plan card appears in his window
    m("build_world", C + 4.6)                              # his world opens out of his window
    m("build_plan", C + 5.0)                               # the tracing paper slides over: "A copy. Yours stays as it is."
    m("build_read", C + 5.5)                               # the pencil traces the back office, rings Theo's "planned 2011"
    m("build_write", C + 8.15)                             # draws Workload inside Theo's dashed outline
    m("build_gauges", C + 9.2)                             # three empty gauges: Dev 20, Ravi 30, Priya 30
    m("build_close", C + 10.3)                             # closes back into his window, same framing: "Running every check"
    fx("pencil", mk["build_read"], dur=2.4, gain=.3, label="graphite on tracing paper: the walls, the ring round Theo's label")
    fx("pencil", mk["build_write"], dur=.85, gain=.3, label="graphite: the room drawn inside the 2011 outline")
    fx("pencil", mk["build_gauges"], dur=.7, gain=.28, label="graphite: three empty gauges")
    # the app's steps, one celeste tick each even when we're elsewhere (rule 24): a copy; Theo's checks 19 of 19; read;
    # write; the checks drawn; every check 23 of 23 (the fullest)
    for k, dt in enumerate((1.0, 4.0, 8.0, 9.1, 10.0, 11.85)):
        fx("tick", m(f"tick{k + 1}", C + dt), k=k + 1, gain=.14 if k < 5 else .2,
           label=f"build step {k + 1} of 6: one celeste tick" + (", the fullest" if k == 5 else ""))
    # the build climbs from his world to the click: it must be 7 or 8 bars into the lift (score_v2.py asserts it)
    T.section("build", mk["build_world"] + 2.1, "rising, focused: builds to the click")
    L(33, at=off(32) + 10.0)                               # (buy-back: 10.0 s wordless) "Done. It adds up each mechanic's..."
    m("build_card", T.word(33, "done", on(33)))            # the card arrives; the plan folds to "Waiting for your yes"
    m("glasses", T.word(33, "way", on(33) + 2.9))          # "...the way Theo's notes count them.": glasses on job card 4478
    m("build_reads", T.word(33, "only", on(33) + 5.0))     # "It only reads...": "23 of 23 checks pass", "Nothing."
    m("build_shall", T.word(33, "shall", on(33) + 8.4))    # "Shall I add it?": down to the buttons (one move, 0.9 s)
    L(34, gap=SPK)                                         # "Mm-hmm. Add it." (his spoken yes does nothing)
    L(35, gap=SPK)                                         # "That one needs your click, Martin..."
    m("build_cursor", T.word(35, "click", on(35) + 1.2))   # the arrow rises for "Yes, add it", hovers with a tremor
    L(36, gap=.6)                                          # protected: 0.6 s before "Fussy." (clicking)
    fx("mouse_click", m("click_build", T.word(36, "fussy", on(36) + .4, edge=1)), gain=.62)   # the click on "fussy"
    m("build_click", mk["click_build"])                    # "Adding it..."; cut on the click to the desktop
    m("reload", mk["click_build"] + .4)                    # Theo's system reloads
    fx("reload", mk["reload"], gain=.25, label="the page reloads")
    m("tab_change", mk["reload"] + 1.1)                    # "Reports (coming soon!!)" -> "Reports"
    m("build_tabchange", mk["tab_change"])
    T.section("lift", mk["tab_change"], "release on the click and the tab change")
    m("new_room", mk["tab_change"] + 2.6)                  # 5b: the Workload table held 2.6 s; then his world: the tracing
    m("build_room", mk["new_room"])                        # paper lifts, the pencilled room goes to ink, NEW
    fx("bell_soft", mk["new_room"] + .1, gain=.3, label="a new room")
    T.rev("e", "Workload, a new room", cloud=mk["new_room"] + .2, push=mk["new_room"] + .7)   # stamp 0.1 s before L37
    L(37, at=mk["new_room"] + 1.6)                         # "Dev's carrying thirty-one hours against his twenty..."
    m("room_hours", T.word(37, "his", on(37) + 2.2))       # the workshop push: Dev 31 of 20 ("...his twenty")
    L(38, gap=.6)                                          # "Good idea."
    m("reassign", T.word(38, "idea", off(38) - .2, edge=1) + .2)   # buy-back: the key card pins at "idea" + 0.2 s
    m("build_assigncard", mk["reassign"])
    fx("mouse_click", m("build_assignclick", mk["build_assigncard"] + .6), gain=.5, label="the reassign key: yes")
    # 5b keeps 2.0 s from the card to the Jobs page, so this note is quick (see the handoff: rule 19's 2 s needs +1.4 s)
    T.rev("f", "Reassigning jobs", cloud=mk["build_assignclick"] + .1, note=mk["build_assignclick"] + .3,
          stamp=mk["build_assignclick"] + .8, file=mk["build_assignclick"] + 1.2)
    m("build_records", mk["build_assignclick"] + .8)       # two records answered; tickets 4471, 4472 slide Dev -> Priya
    m("build_jobsflip", mk["build_assigncard"] + 2.0)      # the Jobs page with his window: 4471 and 4472 to Priya, 2.2 s
    fx("pop", mk["build_jobsflip"] + .3, gain=.18, label="two rows change")
    m("s6_chair", mk["build_jobsflip"] + 2.2)              # the empty chair (v2's image, no grade): into Tuesday
    s7 = mk["s6_chair"] + 1.6

    # ── 7: Priya, day one (Tue 24 Nov, 08:34) ───────────────────────────────────────────────────────────────────
    T.scene(7, s7)                                         # x_chair_tuesday 1.8 s, a hard cut from the empty chair
    fx("bustle", s7 - .8, level=1.0, label="Tuesday workshop bustle (bed; leads the cut)")
    T.section("tuesday", s7, "settles: soft picking")
    L(39, at=s7 + 2.4)                                     # "So you're why I've got two wheel builds on my first day?"
    m("priya_push", on(39) + .73)                          # the corner-pin push into the monitor (0.75 s)
    m("priya_window", mk["priya_push"] + .75)              # the whole 2009 desktop, locked: her two jobs; his window
    #                                                        "Listening..." with live bars
    m("priya_bubble", off(39) + .1)                        # her bubble lands
    L(40, gap=.6)                                          # "Guilty. Dev had thirty-one hours booked. You had none."
    m("priya_reply", on(40) - .13)                         # 1.6 s eased push from the desktop to his window
    L(41, gap=.6)                                          # "Fair. What else can this thing do?"
    fx("mouse_click", m("priya_click", on(41) + .94), gain=.45,
       label="Priya clicks 'What he can do' in the pause after 'Fair.'")
    m("priya_app", mk["priya_click"] + .15)                # the sheet open: "He can use 11 of the 24 things it can do"
    L(42, gap=SPK + .8)                                    # v4 +0.8 s: "Your jobs, the parts they need..."
    m("priya_world", on(42))                               # her bench opens out of his window, the bell leading
    m("priya_parts", T.word(42, "parts", on(42) + 1.1))    # "Spokes short / on the shelf" stamps in
    m("priya_collect", T.word(42, "who's", on(42) + 2.0))  # Ready to collect slides in
    m("priya_bench", T.word(42, "and", on(42) + 3.5))      # "And Theo left you a note": the README slip drops in
    m("readme_note", mk["priya_bench"] + .25)              # 2.0 s ease to the note, held: never trust the stock count...
    L(43, gap=.8)                                          # "Noted." (a small laugh): the room, Tuesday medium
    s8 = off(43) + 1.6

    # ── 8: Any house (Lisbon, Tue 24 Nov 09:39) ─────────────────────────────────────────────────────────────────
    T.scene(8, s8)
    fx("street", s8 - 1.0, level=1.0, label="Lisbon: street below the window (bed; leads the cut)")
    T.section("lisbon", s8, "brighter, fuller: the new desk")
    m("lisbon_wide", s8)                                   # lisbon_match_day 1.6 s
    m("nata", s8 + 3.1)
    fx("cup", s8 + 3.4, gain=.35, label="an espresso cup set down on its saucer")
    m("realapp", s8 + 4.8)                                 # the push lands: his dark desktop, the real app tile (DARK)
    fx("mouse_click", m("lis_connect_click", s8 + 6.06), gain=.45, label="Theo clicks 'Connect a system': the form opens")
    m("typing", s8 + 6.56)                                 # he types the name and the address (a 1.2 s push into the tile)
    L(44, at=s8 + 9.4)                                     # "Barnaby - new job. This is the crew's memory."
    m("paste", on(44) - .1)                                # the line starts as he pastes the repo path
    fx("keys_modern", mk["typing"], dur=round(mk["paste"] - mk["typing"], 3), gain=.4,
       label="Theo types the name and the URL, then pastes the repo path")
    m("connect", T.word(44, "memory", on(44) + 2.3))       # Connect pressed on "memory"
    m("connect_hover", mk["connect"] - .5)
    fx("mouse_click", mk["connect"], gain=.5, label="Connect")
    m("synapse_log", mk["connect"] + .3)                   # Synapse reads Quorum: "Extracted 13 endpoint(s)"
    m("pullback", mk["connect"] + .29)                     # ease back out to the whole desktop
    L(45, gap=1.2, after=44)                               # "Thirteen endpoints, sir - and two deadlines in dispute..."
    m("theo_world", on(45))                                # his hologram opens out of the tile: Quorum, 13 cubes, 6 lit
    m("push_deadlines", T.word(45, "two", on(45) + 2.0))   # one 2.0 s reframe: the date pairs split
    L(46, gap=.6)                                          # "Still Theo."
    m("still_theo", on(46) - .1)
    m("sir_strike", on(46))                                # the printed "sir" strikes through
    L(47, gap=.5)                                          # "Theo."
    m("sir_theo", on(47))                                  # "Theo" writes into its place
    L(48, gap=.9)                                          # "And the render box?"
    m("renderbox", on(48))                                 # 1.5 s reframe out; the render box assembles beside Quorum
    L(49, gap=SPK)                                         # "Twenty-eight endpoints. It's on the big card..."
    m("gpu", T.word(49, "big", on(49) + 2.0))              # the GPU slab "gpu0, 48 GB" lights
    m("queued", T.word(49, "three", on(49) + 3.1))         # three cubes stack: "3 queued"
    L(50, gap=.7)                                          # "Show-off." (lisbon_02_medium_day held)
    s9 = off(50) + 1.6                                     # protected: 1.6 s after "Show-off."

    # ── 9: Goodnight (shop 18:40, Lisbon 20:07) ─────────────────────────────────────────────────────────────────
    T.scene(9, s9)
    m("shop_night", s9)
    fx("rain", s9 - 1.0, fade_in=1.6, level=.8, label="rain returns over the shop (bed; leads the cut)")
    T.section("close", s9, "resolve: a held chord, the bell, a last roll")
    L(51, at=s9 + 2.4)                                     # Martin (o.s., coat on, keys): "Night, Barnaby."
    fx("coat", on(51) - 1.4, gain=.3, label="Martin's coat on")
    fx("keys_jingle", on(51) - .6, gain=.3, label="Martin's keys")
    L(52, gap=.6)                                          # "Goodnight, Martin."
    m("shop_dim", T.word(52, "martin", on(52) + .5))       # the shop monitor dims on "Martin" (Blender event)
    m("shop_sleep", mk["shop_dim"] + .8)                   # dark
    m("shop_bell", mk["shop_dim"] + 1.8)                   # the bell full on the sleeping screen
    fx("door_shop", off(52) + .5, gain=.35, label="the back-office door, then the shop door (o.s.)")
    m("lisbon_night", off(52) + 1.7)                       # the dissolve (v4 +0.5)
    fx("street_night", mk["lisbon_night"], level=1.0, label="a quieter street outside in Lisbon (bed)")
    L(53, at=mk["lisbon_night"] + 2.4)                     # Theo (o.s., leaving): "Night, Barnaby."
    L(54, gap=.6)                                          # "Goodnight, Theo."
    m("dim", T.word(54, "theo", on(54) + .5))              # the Lisbon monitors dim on "Theo" (after the words now)
    m("lisbon_dark", mk["dim"] + 1.2)
    m("lisbon_bell", mk["dim"] + 2.1)
    fx("door_lisbon", off(54) + .45, gain=.3, label="the studio door (o.s.)")
    m("two_desks", off(54) + 1.9)
    fx("bell", m("bell_final", mk["two_desks"] + 1.2), gain=.42, label="the real bell, once")
    m("title", mk["bell_final"] + .8)                      # Barnaby / Every system deserves a butler.
    m("new_desk_fades", mk["title"] + 3.2)
    m("old_ones", mk["new_desk_fades"] + .9)               # Even the old ones.
    m("end_card", mk["old_ones"] + 2.8)                    # the end card, beat 1: the mark, "Barnaby", the line, the four
    #                                                        verbs with their synapse flags and the run's times
    m("end_beat2", mk["end_card"] + 4.0)                   # beat 2: Built on Synapse, the shop's figures, the small print
    m("credit", mk["end_beat2"])
    m("small_print", mk["end_beat2"] + .3)
    m("fade_out", mk["end_card"] + 9.0)                    # v4: the card held 9 s (proposal 6)
    end = mk["fade_out"] + 1.0
    m("end", end)
    T.scenes[-1]["end"] = round(end, 3)

    # v4: Martin's "Hold to talk" (rule 11): a soft press of the shop mouse's button as he holds it for a line, a lighter
    # release as he lets go (every press in the film has its click: render.js lint). Line 9's press waits for his hand's
    # trip from the bell (s3.js: the bell's press 0.03 s before open_click, then 0.995 s of hand)
    for n in TALK_LINES:
        a = max(mk["ask_app"], mk["open_click"] - .03 + .995) if n == 9 else on(n)
        fx("talk_press", a, gain=.4, label=f"Martin holds 'Hold to talk' for line {n}: the shop mouse's button down")
        fx("talk_release", off(n), gain=.4, label=f"he lets go after line {n}: the button up, lighter")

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
