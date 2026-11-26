"""The film's timing: every voice line, sound effect, music section and picture mark, laid out from the real rendered
voice durations. Writes video/v2/cues.json (the cue sheet) and video/v2/animatic/cues.js (the same data for the film
and animatic pages).

  runtime/voice/.venv/Scripts/python video/v2/audio/layout.py

How lines are placed: each line's *speech* (first to last 10 ms frame above -40 dB, as SPEECH.md measures) starts a
gap after the previous line's speech ends, so the gaps below are the silences you hear. Gaps follow SPEECH.md:
speaker changes ~200-500 ms (SPK 0.30 s; QUICK 0.22 s for a snap answer like "Yes." after "Shall I?"); a beat or an
action between lines is written out explicitly. Nothing overlaps (checked at the end).

v3 (the clock of .demo/review/film_v3/PLAN.md, section 2 and the director's decisions): the trims in scenes 1-2, line 55,
the Build's longer wordless gap, the real-app inserts (R2, R3, R9, R10, R12, R13), the plan's own small cards (R4, R5-R7,
R11), the revision rows Synapse stamps on the plan (rev_a..rev_f, see video/v2/look/synapse), Lisbon 2.5 s sooner and
the end card held 10 s. Every line's words, take and in-scene gaps are as in v2 (SPK/QUICK/SAME untouched).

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
VERSION = ("3.0 (the v3 clock, locked 26 Nov 2026: .demo/review/film_v3/PLAN.md; timed from the rendered voices by "
           "video/v2/audio/layout.py)")

SPK, QUICK, SAME = 0.45, 0.30, 0.60   # v2.2: film beats, not phone-call gaps

SCRIPT_TIMES = {1: (0, 12), 2: (12, 40), 3: (40, 56), 4: (56, 73), 5: (73, 95), 6: (95, 128), 7: (128, 144),
                8: (144, 165), 9: (165, 180)}
TITLES = {1: "Nine tabs", 2: "The handover", 3: "Monday", 4: "A key", 5: "The same four steps",
          6: "A room Theo never built", 7: "Priya, day one", 8: "Any house", 9: "Goodnight"}
WHERE = {1: "Shop, Thu 19 Nov 21:47", 2: "Shop, Thu 19 Nov night", 3: "Shop, Mon 23 Nov 08:52", 4: "Shop, Mon 23 Nov",
         5: "Shop, Mon 23 Nov afternoon", 6: "Shop, Mon 23 Nov 16:08-16:21", 7: "Shop, Tue 24 Nov 08:34",
         8: "Lisbon, Tue 24 Nov 09:39", 9: "Shop 18:40 / Lisbon 20:07, Tue 24 Nov"}

BAR = 4 * 60 / 80                     # score_v2.py: 80 bpm, 4/4; its bar grid is anchored on marks.tab_change


class Timeline:
    def __init__(self, lines: list[dict], spans: list[tuple[float, float, float]]):
        self.lines, self.spans = lines, spans          # spans[i] = (speech onset, speech end, file length)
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

    def rev(self, x: str, stamp: float, cloud: float | None = None, push: float | None = None) -> float:
        """A revision row Synapse stamps on the plan (video/v2/look/synapse: change, cloud, corner). rev_<x>_cloud: the
        revision cloud starts inking round the change (about 0.5 s of pen; the delta drops when it closes);
        rev_<x>_push: the push into the title block's corner starts (eases in about 0.8 s); rev_<x>: the row is
        stamped and the REV letter turns over, with a dry thump. No cloud on a first issue (A); no push where the row
        lands in the wide (C reads above D in D's push-in; F, see the report)."""
        if cloud is not None:
            self.mark(f"rev_{x}_cloud", cloud)
        if push is not None:
            self.mark(f"rev_{x}_push", push)
        self.fx("stamp", self.mark(f"rev_{x}", stamp), gain=.45,
                label=f"Rev {x.upper()} stamped on the plan's title block: a dry thump")
        return stamp


def build(T: Timeline) -> float:
    """v3 pacing on the v2.2 beat sheet: picture gets its own time (establishing holds, human-speed screen work, a beat
    after every line that lands); speaker changes are film beats (SPK 0.45 s). Times in the comments are the v3 film
    times the plan's section 2 gives."""
    m, fx, L, on, off, mk = T.mark, T.fx, T.line, T.on, T.off, T.marks

    # ── 1 · Nine tabs (Thu 19 Nov, 21:47) ─────────────────────────────────────────────────────────────────────────
    T.scene(1, 0.0)
    fx("rain", 0.0, fade_in=3.0, level=1.0, label="rain on the window (bed)")
    fx("fan", 0.6, level=1.0, label="PC fan spins up, then hums (bed)")
    fx("radio", 0.4, level=.55, label="a radio far off in the workshop (bed)")
    m("light_up", 0.3)                                     # v3: the back office comes up from 0.3 s (v2 1.0)
    L(55, at=2.6)                                          # v3, line 55: Martin (o.s., the workshop) over the held wide:
    #                                                        "And when you're in Lisbon... who looks after all this, then?"
    #                                                        pinned by its onset, and nothing below is placed from it, so
    #                                                        takes/55_Martin.wav drops in with nothing else moving
    fx("hdd", 4.2, dur=1.6, label="hard drive chatter")
    m("medium", 5.2)                                       # v3: the approach starts at 5.2 s (v2 8.0)
    m("screen", mk["medium"] + 5.0)                        # the approach keeps its 5.0 s (s1_open already plays at 2x)
    for i in range(9):                                     # nine tabs, v3: 0.55 s apart (v2 0.85)
        t = m(f"tab{i + 1}", mk["screen"] + .8 + i * .55)
        fx("tab", t, pan=-.35 + .08 * i)
        if i in (2, 5, 7):
            fx("hdd", t + .05, dur=.5)
    L(1, at=m("martin_os", mk["tab9"] + .6))              # 0:16.0 (v2 0:21.2) "Theo - where's the parts list again?"
    L(2, gap=.7)                                           # "Tab four. No - five."
    m("tab4_active", T.word(2, "four", on(2) + .1))
    fx("tab", mk["tab4_active"] + .08, pan=-.1)
    m("tab5_active", T.word(2, "five", on(2) + .9))
    fx("tab", mk["tab5_active"] + .06, pan=-.05)
    L(3, gap=.9)                                           # (beat) "It's the one with the spanner."
    m("spanner", on(3))
    fx("radio_off", off(3) + .5, gain=.4, label="the workshop radio clicks off (o.s.)")
    fx("shutter", off(3) + 1.0, dur=2.6, gain=.45, label="Martin pulls the shop shutter down for the night (o.s.)")

    # ── 2 · The handover (night, cont'd) ──────────────────────────────────────────────────────────────────────────
    s2 = off(3) + 1.4
    T.scene(2, s2)
    m("photo", s2)                                         # the 2009 photo
    m("calendar", s2 + 2.4)                                # Friday circled (v3: the photo 3.2 -> 2.4 s)
    m("box", mk["calendar"] + 2.0)                         # the moving box (v3: the calendar 2.7 -> 2.0 s)
    L(4, at=mk["box"] + 1.0)                               # "Ah... seventeen years." (v3: the box 1.1 -> 1.0 s)
    m("close_tabs", off(4) + 1.6)                          # protected: 1.6 s; then he closes the tabs, one by one
    # v3: the closes take 3.5 s (v2 4.5): Ctrl+W x5, then four clicks; the clicks stay >= 0.55 s apart, the gap s2.js
    # needs to show his hand reaching each close box
    closes = [.3 + i * .24 for i in range(5)] + [1.26 + k * .56 for k in range(1, 5)]
    for i, dt in enumerate(closes):
        fx("tab_close", mk["close_tabs"] + dt, pan=.3 - .07 * i)
    m("desktop_night", mk["close_tabs"] + closes[-1] + .5)
    bell = fx("bell", m("bell_arrive", mk["desktop_night"] + .8), gain=.5,   # v3: desktop to bell 1.0 -> 0.8 s
              label="the brass bell: Barnaby arrives")
    T.section("handover", bell + .15, "sparse, warm acoustic guitar enters after the bell")
    L(5, at=bell + 1.9)                                    # "Right. Barnaby - this is the shop's system..."
    m("reading", on(5) + .15)                              # Theo's view: Synapse reading his code (the plan draws itself)
    m("six_lit", off(5) - .2)                              # the survey done: 23 endpoints; six light up
    fx("pop", mk["six_lit"] + .1, gain=.18, label="six light up")
    # Rev A (Ask: a survey, 23 things, 6 open): a first issue has no cloud; the push into the corner in the 1.0 s after
    # "for me", the row stamped just before Barnaby speaks, held to the cut on "six"
    T.rev("a", off(5) + .9, push=off(5) + .1)
    L(6, gap=1.0)                                          # protected: 1.0 s after "for me". Barnaby: "Twenty-three
    #                                                        endpoints, sir..." (v3: 0:50, v2 0:58)
    m("old_pc", T.word(6, "six", on(6) + 3.2))             # on "six": his window on the 2009 desktop (R1, Connected note)
    L(7, gap=SPK)                                          # Theo: "It's Theo. And don't call my uncle sir..."
    m("desk_detail", on(7) - .2)
    L(8, gap=.6)                                           # Barnaby: "Noted."
    m("key", off(8) + 1.3)                                 # protected: 1.3 s; the key slides off his ring
    fx("key_tap", m("key_land", mk["key"] + .21), gain=.6, label="the key on the keyboard: a small clean metal tap")
    fx("lamp_click", m("lamp_off", mk["key"] + 2.2), gain=.55, label="the lamp clicks off")   # v3: key push 2.9 -> 2.2
    s3 = mk["lamp_off"] + 1.6                              # protected: the lamp click to dark, 1.6 s

    # ── 3 · Monday (Mon 23 Nov, 08:52) ────────────────────────────────────────────────────────────────────────────
    T.scene(3, s3)
    m("timelapse", s3)                                     # daylight sweeps across the desk; Theo's things gone
    fx("timelapse", s3, dur=3.0, gain=.35, label="time passes: a soft swell")
    fx("workshop", s3 + 2.0, level=1.0, label="workshop morning bed: room, radio, tools")
    m("monday", s3 + 2.2)                                  # the Monday desk: mug, glasses, rag, job card
    m("clock", mk["monday"] + 1.6)                         # the screen clock: 08:52 (v3: the desk-to-clock push 2.2 -> 1.6)
    fx("freewheel", mk["clock"] - .2, gain=.3)
    T.section("work", s3 + 3.0, "light, walking pace")
    fx("chair", mk["clock"] + .2, gain=.4, label="a chair creaks: Martin sits, a breath out")
    L(9, at=mk["clock"] + 1.2)                             # Martin (sitting, a sigh): "Right. Barnaby, is it?"
    m("ask_app", T.word(9, "barnaby", on(9) + 1.0))        # v3 R2: on his name, cut to his window, the real app
    L(10, gap=SPK)                                         # "Good morning, Martin."
    m("martin_world", on(10) - .1)                         # R2: the greeting (v2: his world opened here)
    L(11, gap=.6)                                          # "What's due tomorrow - and are we short on anything?"
    m("ask_bubble", on(11))                                # R2: Martin's bubble
    m("ask_live", off(11))                                 # R2: the live line starts ("Looking at repair jobs due...")
    m("walk", off(11) + .2)                                # v3: his world opens out of the window; Barnaby walks the
    #                                                        workshop floor, then the drawer
    fx("compressor", off(11) - 1.2, gain=.22)
    L(12, gap=.9)                                          # "Five bikes due tomorrow. Only Anika's is a problem..."
    m("pads_callout", T.word(12, "anika's", on(12) + 2.6))
    m("shelf", off(12) - 1.9)                              # the parts box: one pair of pads inside
    s4 = off(12) + 1.2

    # ── 4 · A key (Mon, 08:55-09:04) ──────────────────────────────────────────────────────────────────────────────
    T.scene(4, s4)
    L(13, at=s4 + .6)                                      # "Order ten from Madison, then."
    L(14, gap=SPK)                                         # "I can't order parts myself yet..."
    m("card", T.word(14, "theo", on(14) + 2.2))            # the plan: the walk to the back door, the key disc
    m("unlock_card", T.word(14, "shall", on(14) + 4.8))    # v3 R3: on "Shall I take that on?" the real key card, enlarged
    L(15, gap=1.1)                                         # v3: Martin reads it 1.1 s (v2 0.8). "Go right ahead."
    m("unlock_hover", on(15))                              # R3: the cursor on "Yes, go ahead"
    m("click_unlock", off(15) + .7)                        # R3 pressed
    fx("mouse_click", mk["click_unlock"] + .12, gain=.6)
    m("unlock_plan", mk["click_unlock"] + .25)             # back to the plan: the push into the back door
    fx("key_turn", m("unlock", mk["click_unlock"] + .6), gain=.65, label="a real key turning in a lock")
    fx("bell_soft", mk["unlock"] + .9, gain=.32, label="the bell's soft confirm")
    m("engine_unlock", mk["unlock"] + .6)                  # (v2's UNLOCK view; v3: Rev B)
    # Rev B (Unlock, a key: Ordering): the back door clouded, the delta drops with the soft bell; the push catches the
    # cloud and the corner together (the back door is beside the title block)
    T.rev("b", mk["unlock"] + 1.6, cloud=mk["unlock"] + .3, push=mk["unlock"] + .8)
    L(16, at=mk["unlock"] + 1.9)                           # "Ten pairs from Madison, at six pounds fifty a pair. Shall I?"
    m("order_card", T.word(16, "six", on(16) + 1.7))       # v3 R4 on the plan: its own small card (10 x brake pads, the
    #                                                        cost) as the corner releases, on the price
    L(17, gap=.4)                                          # "Yes."
    m("click_order", off(17) + .3)                         # v3: the card answered by voice, "You said yes" (no click)
    m("po", mk["click_order"] + .2)                        # Purchase Orders: order 3 slides in
    fx("pop", mk["po"] + .6, gain=.2, label="order 3 lands")
    s5 = mk["po"] + 3.0                                    # hold on the order

    # ── 5 · The same four steps (Mon afternoon) ──────────────────────────────────────────────────────────────────
    T.scene(5, s5)
    m("afternoon", s5)                                     # light slides across the desk
    fx("clunk", m("clunk1", s5 + 1.4), gain=.55, label="repair stand clamp releases: Sofia's")
    L(18, at=s5 + 2.1)                                     # "Barnaby - Sofia's bike's done."
    L(19, gap=SPK)                                         # "I'll need to text her and mark it ready. May I?"
    m("cards2", on(19) + 1.2)                              # (v2's two cards)
    m("compose_cards", T.word(19, "may", on(19) + 3.0))    # v3 R5 on the plan: two small key cards on "May I?"
    L(20, gap=.5)                                          # "Go on." (clicking both)
    fx("mouse_click", m("click_text", on(20) + .1), gain=.5)
    fx("mouse_click", m("click_ready", on(20) + .85), gain=.5)
    # Rev C (Unlock, two keys: Texting, Marking ready): each key fills its own dot, the deltas drop on the two rooms'
    # dots and the row lands in the wide before he walks (no push: C reads above D in D's push-in)
    T.rev("c", mk["click_ready"] + .3, cloud=mk["click_ready"] + .05)
    m("walk1", off(20) + .4)                               # Barnaby walks four rooms (the three walks keep their timing)
    for k in range(4):
        fx("step", mk["walk1"] + .2 + k * .45, gain=.16)
    fx("clunk", m("clunk2", mk["walk1"] + 2.5), gain=.5, label="Kwame's")
    L(21, at=mk["clunk2"] + .45)                           # "Kwame's."
    m("walk2", off(21) + .1)
    for k in range(4):
        fx("step", mk["walk2"] + .12 + k * .26, gain=.15)
    fx("clunk", m("clunk3", mk["walk2"] + 1.6), gain=.5, label="Jana's")
    L(22, at=mk["clunk3"] + .4)                            # "And Jana's."
    m("walk3", off(22) + .05)
    L(23, gap=.9)                                          # "That's three bikes handed back, and the same four steps..."
    m("compose_same", T.word(23, "same", on(23) + 2.1))    # v3: the three walks traced over one another on the plan
    #                                                        (replaces v2's 7.25 s freeze)
    m("shortcut_card", T.word(23, "shall", on(23) + 4.5))  # v3 R7 on the plan: the shortcut card, "Shall I make it one?"
    L(24, gap=.4)                                          # "Can you?"
    fx("mouse_click", m("click_shortcut", off(24)), gain=.5, label="the shortcut card: yes, at the end of 'Can you?'")
    L(25, gap=SPK)                                         # "Give me a moment."
    m("compose_live", on(25) - .1)                         # v3: the live line under it, at 0:03
    m("compose_timecut", off(25) + .1)                     # v3: time-cut to 0:45 (Synapse --custom, 45 s)
    m("passage", off(25) + .5)                             # a passage opens through the four rooms
    fx("bell_soft", mk["passage"] + .4, gain=.28, label="the passage opens")
    m("engine_compose", mk["passage"] + .7)                # (v2's COMPOSE view; v3: Rev D)
    # Rev D (Compose, a passage: Hand back a bike): the cloud wraps the new passage; the push-in shows row D, C above it
    T.rev("d", mk["passage"] + 1.9, cloud=mk["passage"] + .6, push=mk["passage"] + 1.1)
    fx("clunk", m("clunk4", mk["passage"] + 2.5), gain=.5, label="Tom's Brompton")   # v3: +0.5 s, row D held 2 s
    L(26, at=mk["clunk4"] + .45)                           # "Tom's Brompton."
    m("walk4", off(26) + .1)                               # one step
    L(27, gap=.6)                                          # "Tom's been texted, and it's marked ready."
    s6 = off(27) + 1.3

    # ── 6 · A room Theo never built (Mon 16:08-16:21) ────────────────────────────────────────────────────────────
    T.scene(6, s6)
    m("late", s6)
    fx("lamp_on", m("lamp_on", s6 + .5), gain=.55, label="the desk lamp clicks on: dusk, Martin at Theo's desk")
    L(28, at=s6 + 1.9)                                     # "Okay, who's got too much on this week?"
    T.section("before_build", s6, "quieter, the walking figure thins out under the question")
    L(29, gap=.6)                                          # "The system can't tell me - there's no report for it..."
    m("sticky", on(29) + .3)                               # the sticky note on the bezel
    m("soon_tab", on(29) + 3.0)                            # Reports (coming soon!!)
    fx("tab", m("soon_tap", T.word(29, "always", mk["soon_tab"] + 1.1)), pan=-.1,
       label="the cursor taps Reports (coming soon!!): nothing happens")
    L(30, gap=.7)                                          # "I could write it, if you like." (a slow push to the monitor)
    L(31, gap=SPK)                                         # "You can do that?"
    L(32, gap=SPK)                                         # "With your say-so. I'll work on a copy..." (R9: his words)
    m("build_copy", T.word(32, "copy", on(32) + 2.0))      # R9: on "copy", the live line "Started on the missing piece"
    gap0 = off(32)                                         # v3: the wordless Build, 10.0 s (v2 7.0) to "Done."
    m("build_plan", gap0 + .4)                             # the tracing paper slides over the plan: "Workload, ON A COPY"
    m("build_code", gap0 + 1.4)                            # working frame: the pencil draws the room; one code line
    m("code", mk["build_code"])                            # (v2's name for the code)
    fx("typing", mk["build_code"], dur=3.3, gain=.55, label="keyboard foley under the code line")
    m("build_ticks", gap0 + 4.8)                           # R9: the four steps tick
    for k in range(4):
        fx("ding", m(f"build_tick{k + 1}", mk["build_ticks"] + .25 + k * .45), gain=.14,
           label=f"build step {k + 1} of 4 ticks: one celeste tick")
    m("build_timecut", mk["build_ticks"] + 1.9)            # R9: the timer cuts 0:41 -> 1:28
    m("build_stamps", gap0 + 7.2)                          # detail A: Dev's bar past 20 h; 24 stamps (19 THEO'S, 5 NEW)
    m("checks", mk["build_stamps"])                        # (v2's name for the checks)
    fx("stamp", m("build_passed", gap0 + 8.8), gain=.5, label="24 PASSED: the stamp's thump")
    # risk 6: the build climbs 7-8 bars into the lift (score_v2.py asserts it): it starts 3 s after the tracing paper
    T.section("build", mk["build_plan"] + 3.0, "rising, focused: builds to the click")
    L(33, at=gap0 + 10.0)                                  # "Done. It adds up each mechanic's hours... Shall I add it?"
    m("build_card", T.word(33, "done", on(33)))            # R10: cut on "Done." to the real Build card, enlarged
    m("glasses", on(33) + 4.0)
    L(34, gap=SPK)                                         # "Mm-hmm. Add it."
    L(35, gap=SPK)                                         # "That one needs your click, Martin..."
    m("build_cursor", T.word(35, "click", on(35) + 1.2))   # R10: the cursor rises, drifts to "Yes, add it", hesitates
    L(36, gap=.6)                                          # protected: 0.6 s before "Fussy." (clicking)
    fx("mouse_click", m("click_build", T.word(36, "fussy", on(36) + .4, edge=1)), gain=.62)   # the click on "fussy"
    m("build_click", mk["click_build"])                    # R10: "You said yes, Added it"
    m("reload", mk["click_build"] + .4)                    # Theo's system reloads
    fx("reload", mk["reload"], gain=.25, label="the page reloads")
    m("tab_change", mk["reload"] + 1.1)                    # "Reports (coming soon!!)" -> "Reports"
    m("build_tabchange", mk["tab_change"])
    T.section("lift", mk["tab_change"], "release on the click and the tab change")
    m("new_room", mk["tab_change"] + 3.1)                  # v3: the 2009 Workload table, the push to Dev's row held 3.1 s
    #                                                        (v2 1.8); then his world: the Workload room fills, NEW
    m("build_room", mk["new_room"])
    fx("bell_soft", mk["new_room"] + .1, gain=.3, label="a new room")
    # Rev E (Build, a new room: Workload): the room clouded with its NEW sticker; the corner; then the room's hours
    T.rev("e", mk["new_room"] + 1.5, cloud=mk["new_room"] + .3, push=mk["new_room"] + .8)
    L(37, at=mk["new_room"] + 1.6)                         # "Dev's carrying thirty-one hours against his twenty..."
    m("same_butler", on(37) + .4)                          # (v2's three worlds)
    m("room_hours", T.word(37, "his", on(37) + 2.2))       # back on the room: Dev 31 of 20 ("...his twenty")
    L(38, gap=.6)                                          # "Good idea."
    m("reassign", off(38) + .4)                            # (v2's name) Dev -> Priya
    m("build_assigncard", mk["reassign"])                  # R11 on the plan: the key card for reassigning jobs
    fx("mouse_click", m("build_assignclick", mk["build_assigncard"] + .6), gain=.5, label="the reassign key: yes")
    # Rev F (Unlock, a key: Reassigning): the cloud round the workshop; the row lands in the wide (no push: see the report)
    T.rev("f", mk["build_assignclick"] + .7, cloud=mk["build_assignclick"] + .1)
    m("build_records", mk["build_assignclick"] + .8)       # R11: two records cards answered (4471, 4472 -> Priya)
    m("build_jobsflip", mk["build_assigncard"] + 2.0)      # the Jobs page: 4471 and 4472 flip from Dev to Priya, 2.2 s
    fx("pop", mk["build_jobsflip"] + .3, gain=.18, label="two rows change")
    m("s6_chair", mk["build_jobsflip"] + 2.2)              # the empty chair at dusk, re-lit: the match cut into Tuesday
    s7 = mk["s6_chair"] + 1.6

    # ── 7 · Priya, day one (Tue 24 Nov, 08:34) ───────────────────────────────────────────────────────────────────
    T.scene(7, s7)
    fx("bustle", s7 - .8, level=1.0, label="Tuesday workshop bustle (bed; leads the cut)")
    T.section("tuesday", s7, "settles: soft picking")
    L(39, at=s7 + 2.4)                                     # "So you're why I've got two wheel builds on my first day?"
    L(40, gap=.6)                                          # "Guilty. Dev had thirty-one hours booked. You had none."
    m("priya_world", on(40) - .1)
    L(41, gap=.6)                                          # "Fair. What else can this thing do?"
    m("priya_app", T.word(41, "what", on(41) + 1.0))       # v3 R12: the real "What he can do", held under his answer
    L(42, gap=SPK)                                         # "Your jobs, the parts they need, who's collecting what..."
    m("priya_bench", T.word(42, "and", on(42) + 3.5))      # v3: her bench, for the Friday note ("And Theo left you...")
    m("readme_note", on(42) + 4.6)                         # never trust the stock count on a Friday
    L(43, gap=.8)                                          # "Noted." (a small laugh)
    s8 = off(43) + 1.6

    # ── 8 · Any house (Lisbon, Tue 24 Nov 09:39) ─────────────────────────────────────────────────────────────────
    T.scene(8, s8)
    fx("street", s8 - 1.0, level=1.0, label="Lisbon: street below the window (bed; leads the cut)")
    T.section("lisbon", s8, "brighter, fuller: the new desk")
    m("lisbon_wide", s8)
    m("nata", s8 + 3.1)
    m("realapp", s8 + 4.8)                                 # the real Barnaby app in a browser tile (R13: Connect)
    m("realapp_full", s8 + 5.5)
    fx("cup", s8 + 3.4, gain=.35, label="an espresso cup set down on its saucer")
    m("typing", s8 + 5.8)                                  # R13: a state for each keystroke
    L(44, at=s8 + 9.4)                                     # v3 (-2.5 s): "Barnaby - new job. This is the crew's memory."
    m("paste", on(44) - .1)                                # the line starts as he pastes the repo path
    fx("keys_modern", mk["typing"], dur=round(mk["paste"] - mk["typing"], 3), gain=.4,
       label="Theo types the name and the URL, then pastes the repo path")
    m("connect", T.word(44, "memory", on(44) + 2.3))       # v3: Connect pressed on "memory"
    m("connect_hover", mk["connect"] - .5)
    fx("mouse_click", mk["connect"], gain=.5, label="Connect")
    m("synapse_log", mk["connect"] + .3)                   # Synapse reads it in seconds
    L(45, gap=1.2, after=44)                               # "Thirteen endpoints, sir - and two deadlines in dispute..."
    m("theo_world", off(44) + 1.4)
    m("push_deadlines", T.word(45, "two", on(45) + 2.0))   # v3: push in on "2 deadlines in dispute"
    L(46, gap=.6)                                          # "Still Theo."
    m("still_theo", on(46) - .1)
    L(47, gap=.5)                                          # "Theo."
    L(48, gap=.9)                                          # "And the render box?" (nodding at the second monitor)
    m("render_box", on(48) - .15)
    L(49, gap=SPK)                                         # "Twenty-eight endpoints. It's on the big card..."
    m("queue", on(49) + 1.6)
    m("push_queued", T.word(49, "three", on(49) + 3.1))    # v3: push in on "3 queued"
    L(50, gap=.7)                                          # "Show-off."
    s9 = off(50) + 1.6                                     # protected: 1.6 s after "Show-off."

    # ── 9 · Goodnight (shop 18:40, Lisbon 20:07) ─────────────────────────────────────────────────────────────────
    T.scene(9, s9)
    m("shop_night", s9)
    fx("rain", s9 - 1.0, fade_in=1.6, level=.8, label="rain returns over the shop (bed; leads the cut)")
    T.section("close", s9, "resolve: a held chord, the bell, a last roll")
    L(51, at=s9 + 2.4)                                     # Martin (o.s., coat on, keys): "Night, Barnaby."
    fx("coat", on(51) - 1.4, gain=.3, label="Martin's coat on")
    fx("keys_jingle", on(51) - .6, gain=.3, label="Martin's keys")
    L(52, gap=.6)                                          # "Goodnight, Martin."
    m("shop_sleep", off(52) + .4)                          # the shop monitor falls asleep (Blender event)
    fx("door_shop", off(52) + .5, gain=.35, label="the back-office door, then the shop door (o.s.)")
    m("lisbon_night", off(52) + 1.2)
    fx("street_night", mk["lisbon_night"], level=1.0, label="a quieter street outside in Lisbon (bed)")
    m("dim", mk["lisbon_night"] + .9)
    L(53, at=mk["lisbon_night"] + 2.4)                     # Theo (o.s., leaving): "Night, Barnaby."
    L(54, gap=.6)                                          # "Goodnight, Theo."
    fx("door_lisbon", off(54) + .45, gain=.3, label="the studio door (o.s.)")
    m("two_desks", off(54) + 1.4)
    fx("bell", m("bell_final", mk["two_desks"] + 1.2), gain=.42, label="the real bell, once")
    m("title", mk["bell_final"] + .8)                      # Barnaby / Every system deserves a butler.
    m("new_desk_fades", mk["title"] + 3.2)
    m("old_ones", mk["new_desk_fades"] + .9)               # Even the old ones.
    m("end_card", mk["old_ones"] + 2.8)                    # the product end card: mark, what he is, the Synapse steps
    m("credit", mk["end_card"] + .4)                       # Built on Synapse · 2nd Brain Labs × Geek Room Vibe-a-thon
    m("small_print", mk["credit"] + .3)                    # recreated from a real recorded run...; the voices credit
    m("fade_out", mk["end_card"] + 10.0)                   # v3: the card held 10 s (v2 6)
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
    T = Timeline(lines, spans)
    end = build(T)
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
        "music": T.music,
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
