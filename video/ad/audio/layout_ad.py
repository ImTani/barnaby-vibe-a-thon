"""The product ad's clock: every line, sound, music section and picture mark of the beat sheet (video/ad/AD_PLAN.md),
laid out from the ad's real voice lines (voices_ad.py). Writes video/ad/cues.json (the film's cue-sheet shape, so the
engine renders on it: render.js --cues=video/ad/cues.json) and the lines' times back into voice/manifest.json.

  runtime/voice/.venv/Scripts/python video/ad/audio/layout_ad.py
  node video/ad/audio/holo_ticks_ad.js          (the holograms' timelines at the ad's spans; then this file again)

It is the film's clock machinery (video/v2/audio/layout.py: Timeline) with the ad's lines: every held line has its talk
beat (the press, "Listening..." TALK_BEAT s, the words, the release, the bubble) and Barnaby never answers sooner than
BEAT_B after a bubble lands; the speaker changes keep the film's gaps; the key's landing on Martin's plan (rule 19) is
drawn by the comp's own hand, at RUSH x its natural durations (quicker than the film, never hurried: AD_PLAN beat 6),
with the pen's sound on the comp's own strokes; the hand-back laps sit on the score's grid (a bar line on the tab
change, as the film); time passes only across cuts.

The ad is tighter than the film: beats are fewer and each runs whole, so the wordless stretches are shorter than the
film's (the connecting card, the Build's work, the landing's hold), never cut out. Marks are named by beat (hook_,
world_, greet_, title_, ask_, unlock_, compose_, build_, proof_, any_, end_); the helpers' own names are kept where the
film's machinery makes them: talk<n>, talk<n>_up, bubble<n> (n = the ad's line number), rev_b_* (the key's landing,
row B of the record), lap<k>_<stop> (the hand-backs), tab_change and click_build (the two sync points the score keeps).

Martin's ad line (line 2) owns a fixed slot (AD_SLOT, from the director's take: 2.75 s of speech): nothing is placed
from the line itself, so a new take (video/ad/takes/ad_Martin.wav; voices_ad.py, then this file) moves nothing.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
AD = HERE.parent
ROOT = AD.parents[1]
FILM_AUDIO = ROOT / "video" / "v2" / "audio"
sys.path.insert(0, str(FILM_AUDIO))
sys.path.insert(0, str(ROOT / "video" / "v2"))
import layout as L  # noqa: E402  (the film's clock: Timeline, the beats, rev(), the grid)
from speech_probe import active_span, load  # noqa: E402

CUES = AD / "cues.json"
MANIFEST = HERE / "voice" / "manifest.json"
WORDS = HERE / "voice" / "words.json"
HOLO = HERE / "holo_ticks_ad.json"
VERSION = "ad 1.0 (the product ad's clock, 27 Nov 2026: video/ad/AD_PLAN.md; timed from the ad's voices by " \
          "video/ad/audio/layout_ad.py)"

SPK, TALK_BEAT, RELEASE, BUBBLE, BEAT_B, REPLY, REACT = L.SPK, L.TALK_BEAT, L.RELEASE, L.BUBBLE, L.BEAT_B, L.REPLY, L.REACT
BAR, BEAT = L.BAR, L.BEAT
RUSH = .8              # the key's landing: the comp's natural durations x0.8 (AD_PLAN: "quicker than the film but never
#                        hurried"); the hand still draws every part, the pen's sound still sits on its strokes
HOLD = 1.0             # the signed note held before it files (the film: 2.0; the order card follows it, not a cut)
AD_SLOT = 3.0          # Martin's ad line: the director's take is 2.75 s of speech; the slot is fixed (a take moves nothing)
THU_SECS = 5.0         # the hook's hologram builds out of Theo's code across his line (the film's per-route pace at
#                        Quorum's span: 5.0 s; Thursday's 8.76 s is the long cut's)
QUORUM_SECS, BOX_SECS = 2.6, 2.2   # Any system: the two builds under the changing line (6-7 s for the beat)
LAPSE = BAR            # the honest time-lapse: one bar (the film: two), the pen at the comp's pace inside it
PASSAGE_RUN, LETTERING = 1.5, .6   # inside the lapse: the loop pulled taut, then "Hand back a bike" lettered

# The cuts (the AD_PLAN beat sheet runs 3:17 at the review's pacing; the cap is 2:20). Each is one switch; run with
# --cuts=a,b to choose (--cuts=none: the whole beat sheet, but for line 33's trim, which is in the voice set: 3:13 at
# the review's pacing); the default is DEFAULT_CUTS.
CUT_MENU = {
    "any": "Any system folded into the end card (SCRIPT.md's own fallback): beat 10 goes, the end card carries its line",
    "order": "Unlock: lines 16 and 17 go; the order card stays as a silent beat (the key opens ordering; the order is "
             "its own approval: Martin reads the card and clicks Order them)",
    "moment": "Compose: 'Give me a moment.' goes; the time-lapse runs straight from the click",
    "reassign": "Build ends on the Workload tab (Dev 31 of 20 in red): lines 37 and 38 go (and with them the Proof)",
    "proof": "Proof goes: the empty chair, Priya and 'Guilty.'",
    "report": "Build: line 29 'The system can't tell me...' goes; Theo's Reports (coming soon!!) page says it",
}
# the director's choice (27 Nov, about 2:35): the five cuts and line 29; line 33's trim is in the voice set (voices_ad)
DEFAULT_CUTS = {"any", "order", "moment", "reassign", "proof", "report"}
CUTS: set = set(DEFAULT_CUTS)

TITLES = {1: "Hook: the handover", 2: "Martin's world", 3: "The greeting", 4: "Title", 5: "Ask", 6: "Unlock",
          7: "Compose", 8: "Build", 9: "Proof", 10: "Any system", 11: "End"}
WHERE = {1: "Shop, Thu 19 Nov 21:47", 2: "Shop, Mon 23 Nov 08:52", 3: "Shop, Mon 23 Nov 08:52",
         4: "Barnaby's world (Martin's sheet)", 5: "Shop, Mon 23 Nov 08:54", 6: "Shop, Mon 23 Nov 08:55-08:56",
         7: "Shop, Mon 23 Nov 14:20 (and a cafe)", 8: "Shop, Mon 23 Nov 16:14-16:21", 9: "Shop, Tue 24 Nov 08:34",
         10: "Lisbon, Tue 24 Nov", 11: "Shop, Mon 23 Nov dusk; the end card"}
PLAN_S = {1: 14, 2: 4, 3: 7, 4: 3, 5: 12, 6: 18, 7: 24, 8: 38, 9: 7, 10: 6, 11: 9}   # AD_PLAN's target seconds


def holo_timeline(key: str, secs: float, n: int) -> dict:
    """As layout.holo_timeline, from the ad's holo_ticks_ad.json (node video/ad/audio/holo_ticks_ad.js asks the comps
    at the ad's spans); a stand-in and a note when it is missing or was made for another span."""
    if HOLO.exists():
        d = json.loads(HOLO.read_text(encoding="utf-8")).get(key)
        if d and abs(d["secs"] - secs) < 2e-3:
            return {"files": [f["at"] for f in d["files"]], "lands": [r["land"] for r in d["routes"]],
                    "extracted": d.get("extracted", d["routes"][-1]["land"]), "exact": True}
    print(f"note: holo_ticks_ad.json has no {key} build at {secs:.3f} s: a stand-in; run node "
          f"video/ad/audio/holo_ticks_ad.js and this file again")
    lands = [round(secs * (.25 + .61 * k / max(1, n - 1)), 3) for k in range(n)]
    return {"files": [round(secs * .06, 3)], "lands": lands, "extracted": lands[-1], "exact": False}


class AdTimeline(L.Timeline):
    """The film's Timeline on the ad's lines: words from the ad's words.json, the ad's scenes, and the key's landing
    at RUSH x the comp's natural durations (its measured pen strokes scaled with it: the comp plays its hand's moves
    inside each part, so the strokes keep their share of the part)."""

    def __init__(self, lines, spans, grid0=None):
        super().__init__(lines, spans, grid0)
        self._words = json.loads(WORDS.read_text(encoding="utf-8"))
        nat, st = {}, json.loads(json.dumps(self.strokes))
        for row, v in self.natural.items():
            s = {k: (round(v[k] * RUSH, 4) if k in ("pen", "cloud", "note", "file") else v[k]) for k in v}
            s["noteParts"] = {k: round(x * RUSH, 4) for k, x in v["noteParts"].items()}
            nat[row] = s
            if str(row) in st.get("natural", {}):
                st["natural"][str(row)] = {**st["natural"][str(row)], **{k: s[k] for k in ("pen", "cloud", "note", "file")}}
        self.natural, self.strokes = nat, st

    def word(self, n, w, default, edge=0):
        for row in self._words.get(f"{n:02d}", []):
            if row[0].rstrip("~") == w:
                return self.t[n] + row[1 + edge]
        return default

    def rel(self, n, w, edge=0):
        for row in self._words.get(f"{n:02d}", []):
            if row[0].rstrip("~") == w:
                return row[1 + edge] - self.spans[n - 1][0]
        raise KeyError(f"ad line {n} has no word {w!r} in words.json")

    def scene(self, n, start):
        if self.scenes:
            self.scenes[-1]["end"] = round(start, 3)
        self.scenes.append({"id": n, "title": TITLES[n], "where": WHERE[n], "start": round(start, 3), "end": None,
                            "plan_s": PLAN_S[n]})


def build(T: AdTimeline) -> float:
    m, fx, Ln, on, off, mk, W, held = T.mark, T.fx, T.line, T.on, T.off, T.marks, T.word, T.held

    # ── 1. Hook: the handover (Thu 19 Nov, night) ──────────────────────────────────────────────────────────────────
    T.scene(1, 0.0)
    fx("rain", 0.0, fade_in=.8, level=1.0, label="rain on the window (bed)")
    fx("office_night", 0.0, fade_in=.8, level=1.0, label="the back office at night (bed)")
    fx("fan", .3, level=1.0, label="the shop PC's fan hums (bed)")
    m("light_up", .3)                                      # the night desk comes up from black (Theo at the desk)
    m("hook_wide", 0.0)                                    # the desk wide: the lamp, the shop PC, the rain
    m("hook_push", .9)                                     # the push into the screen (1.2 s, through the glass)
    dn = m("hook_desktop", mk["hook_push"] + 1.2)          # the desktop at 21:47: Shop System, the Barnaby icon
    m("hook_icon_hand", dn + .4)                           # his hand sets off for the icon (0.9 s)
    fx("dblclick", m("hook_dblclick", dn + 1.3), gain=.5,
       label="Theo double-clicks the Barnaby icon (the second click 0.16 s after the first)")
    m("hook_open", mk["hook_dblclick"] + .16 + .85)        # the busy ring ~0.85 s; the window grows 92 -> 100 % (0.25 s)
    bell = fx("bell", m("hook_bell", mk["hook_open"] + .25 + .55), gain=.5,
              label="the brass bell: the app's first paint, the empty page, the welcome mark rings")
    T.section("hook", bell + .15, "sparse, warm acoustic guitar enters after the bell (the film's handover)")
    m("hook_connect_hand", bell + 1.1)                     # the empty page held, then the hand (0.9 s)
    fx("mouse_click", m("hook_connect_click", bell + 2.0), gain=.45, label="Theo clicks 'Connect a system'")
    m("hook_form", mk["hook_connect_click"] + .12)         # the form opens ...
    cut = m("hook_connecting", mk["hook_connect_click"] + .7)   # CUT (time passes: the form filled off screen) to the
    #                                                        connecting card: "Connecting the shop's back office",
    #                                                        "Starting it", "Reading its code" (held, as the film's +1 s)
    m("hook_reading", cut + 1.2)
    m("hook_holo_open", mk["hook_reading"] + .5)           # his hologram opens out of the card's mark
    hb = m("hook_holo_build", mk["hook_holo_open"] + .35)  # builds out of his code, across his whole line
    held(1, "space", at=hb + .3)                           # THEO (Space held): "I wrote it when I was fourteen..."
    built = m("hook_holo_built", hb + THU_SECS)
    tl = holo_timeline("thursday", THU_SECS, 23)
    m("hook_holo_extracted", hb + tl["extracted"])         # "Extracted 23 endpoints"
    fx("shimmer", hb, dur=THU_SECS, gain=.35, files_at=tl["files"], ticks_at=tl["lands"], extracted=tl["extracted"],
       label="the hologram builds out of his code: each file read, 23 soft ticks as the routes land (C3's timeline)")
    lit0 = max(built + .2, off(1) + .25)                   # the six he may read turn white, after his words
    for k in range(6):
        fx("lit", m(f"hook_lit{k + 1}", lit0 + k * .28), k=k, gain=.3,
           label=f"the six he may read turn white, each with its GET callout: {k + 1} of 6")
    m("hook_count", mk["hook_lit6"] + .14)                 # "6 taken, read-only" ...
    s2 = mk["hook_count"] + .9

    # ── 2. Martin's world (Mon 23 Nov, morning) ───────────────────────────────────────────────────────────────────
    T.scene(2, s2)
    m("world_mug", s2)                                     # the mug match cut into Monday (time passes across the cut)
    m("monday", s2)                                        # (the film's name: the beds' morning starts here)
    fx("timelapse", s2 - .9, dur=1.2, gain=.3, label="time passes: a soft swell into the match cut")
    fx("workshop", s2 - .2, level=1.0, label="workshop morning bed: room, radio, tools (leads the cut)")
    m("world_desk", s2 + 1.0)                              # the desk: Martin sits at Theo's PC
    fx("chair", m("world_sits", s2 + .5), gain=.4, label="a chair creaks: Martin sits, a breath out")
    Ln(2, at=m("world_line", s2 + 1.2))                    # MARTIN (the director's take): "I fix bikes. I don't do computers."
    s3 = mk["world_line"] + AD_SLOT + .35                  # the slot's end: fixed, whatever the take

    # ── 3. The greeting ───────────────────────────────────────────────────────────────────────────────────────────
    T.scene(3, s3)
    m("greet_push", s3)                                    # the push through the glass (0.8 s) onto the whole desktop
    fx("freewheel", s3 - .3, gain=.3, label="a wheel spins down in the workshop")
    oc = s3 + .8 + .4 + .85                                # landed; held 0.4 s; the hand to the pinned bell (0.85 s)
    m("greet_hand", oc - .85)
    fx("mouse_click", m("greet_click", oc), gain=.5, label="Martin clicks the pinned bell on the taskbar")
    m("greet_window", oc + .05)                            # the window opens beside Theo's system (92 -> 100 %, 0.25 s)
    m("greet_paint", oc + .6)                              # the client blank, then it paints
    # "Right." is said aloud as it paints; he presses as it ends: the take leaves 0.6 s before "Barnaby" (the film's)
    press = max(oc + .24 + .85 + .15 + .02, oc + .6 + .35)
    beat3 = min(TALK_BEAT, T.rel(3, "barnaby") - T.rel(3, "right", 1) - .02)
    held(3, "mouse", at=press + beat3 - T.rel(3, "barnaby"), word="barnaby", beat=beat3)
    T.section("greeting", s3 + 1.0, "the guitar picks up again as the push lands, light: Monday")
    Ln(4, gap=REPLY)                                       # BARNABY (new): "Good morning, Martin. Leave the computer to me."
    m("greet_reply", on(4) - .1)                           # his reply lands whole in the window

    # ── 4. Title ──────────────────────────────────────────────────────────────────────────────────────────────────
    s4 = off(4) + .35
    T.scene(4, s4)
    m("title_world", s4)                                   # his world opens out of the reply (0.7 s): Martin's sheet,
    #                                                        first sight (row 1, 6 of 23)
    T.section("title", s4, "the title: the guitar opens out with the sheet")
    m("title_card", s4 + .8)                               # "Barnaby. A butler for the software you already run."
    s5 = mk["title_card"] + 2.4

    # ── 5. Ask ────────────────────────────────────────────────────────────────────────────────────────────────────
    T.scene(5, s5)
    m("ask_window", s5)                                    # back in the window (the working frame)
    held(5, "mouse", at=s5 + .35 + TALK_BEAT)              # MARTIN (11): his question in grey as he speaks
    m("ask_live", mk["bubble5"] + .35)                     # Barnaby's beat: "Looking at repair jobs due on Tue 24 Nov"
    fx("compressor", off(5) - 1.0, gain=.22)
    Ln(6, gap=REPLY + .2)                                  # BARNABY (12): the live line visibly counts first
    m("ask_walk", on(6) - .2)                              # his world opens out of the working bell; the walk
    m("ask_pads", W(6, "anika's", on(6) + 2.2))            # drawer 1: the pads note
    s6 = off(6) + .8

    # ── 6. Unlock ─────────────────────────────────────────────────────────────────────────────────────────────────
    T.scene(6, s6)
    m("unlock_window", s6)                                 # back in the window
    held(7, "mouse", at=s6 + .35 + TALK_BEAT)              # MARTIN (13): "Alright, order ten from Madison, then."
    Ln(8, gap=REPLY)                                       # BARNABY (new): "Theo built the system a way to order. ..."
    m("unlock_card", W(8, "need", on(8) + 2.2))            # "I'd need the key": the key card rises in the window
    m("unlock_push", W(8, "shall", on(8) + 3.4))           # the push to the card whole (1.2 s), read whole
    m("unlock_hover", off(8) + .45)                        # the pointer sets off for "Give him the key"... hesitates
    Ln(9, at=off(8) + 1.2)                                 # MARTIN (15): "Go right ahead." (aloud, as he clicks)
    fx("mouse_click", m("unlock_click", off(9)), gain=.6, label="Give him the key")
    m("unlock_world", mk["unlock_click"] + .45)            # his world opens out of "Fitting the new key"
    fx("key_turn", m("unlock_key", mk["unlock_click"] + 1.2), gain=.65, label="a real key turning in a lock")
    fx("bell_soft", mk["unlock_key"] + .9, gain=.32, label="the bell's soft confirm")
    p = mk["unlock_key"] + .5                              # the key's ring filled: the pen leaves the band
    sb = T.rev("b", 1, pen=p, push=p + T.natural[1]["pen"], hold=HOLD)   # Synapse signs it, by the comp's own hand
    if "order" in CUTS:                                    # the order is its own approval, a silent beat: the key
        m("unlock_close", mk["rev_b_filed"] + .35)         # opened ordering; his world closes back into his window,
        o = m("unlock_order", mk["unlock_close"] + .45)    # where the order card arrived meanwhile (as in the run):
        #                                                    "Order 10 x Brake pads (Shimano resin, pair)?", From
        #                                                    Madison, 65.00 at 6.50 each, Order them / Not now: read
        m("unlock_order_hand", o + .8)                     # his pointer sets off for "Order them" (a human trip)
        m("unlock_order_hover", mk["unlock_order_hand"] + .5)   # on the button, ~0.3 s
        fx("mouse_click", m("unlock_order_click", mk["unlock_order_hover"] + .3), gain=.5,
           label="Martin clicks 'Order them'")
        m("unlock_ordered", mk["unlock_order_click"] + .25)    # the receipt "Ordered" lands in the thread; a beat
        m("unlock_po_hand", mk["unlock_ordered"] + .5)     # then the pointer sets off for Theo's Purchase Orders link
        po_click = mk["unlock_po_hand"] + .7
    else:
        Ln(10, at=max(sb + .35, mk["rev_b_filed"] + .1 - T.rel(10, "six")))  # BARNABY (16), after the signature
        m("unlock_order", W(10, "six", on(10) + 1.7))      # the order card pins (after the note has filed)
        assert mk["unlock_order"] >= mk["rev_b_filed"], "the order card pins while the note is still filing"
        held(11, "mouse", at=off(10) + REACT + TALK_BEAT)  # MARTIN (17): "Yes."
        m("unlock_said", mk["bubble11"] + .3)              # the card: "You said yes"; the band's clock to 08:56
        m("unlock_close", mk["unlock_said"] + .7)          # his world closes back into the order receipt
        po_click = mk["unlock_close"] + 1.1
    fx("mouse_click", m("unlock_po_click", po_click), gain=.5,
       label="Martin clicks Theo's 'Purchase Orders' link")
    m("unlock_po", mk["unlock_po_click"] + .05)            # Theo's page loads; order 3 slides in, highlighted
    fx("pop", mk["unlock_po"] + .45, gain=.2, label="order 3 lands")
    s7 = mk["unlock_po"] + 1.7

    # ── 7. Compose (Mon 14:20) ────────────────────────────────────────────────────────────────────────────────────
    T.scene(7, s7)
    m("compose_plan", s7)                                  # the afternoon, on his plan (time passes across the cut)
    T.section("montage", s7, "the montage: the picking a little more forward, the laps on its beat")
    fx("clunk", m("compose_clunk1", s7 + .35), gain=.55, label="repair stand clamp releases: Sofia's")
    held(12, "mouse", at=mk["compose_clunk1"] + .5 + TALK_BEAT)   # MARTIN (18): "Barnaby - Sofia's bike's done."
    w1 = mk["bubble12"] + BEAT_B                           # his beat, then the hand-back (quarters)
    T.lap(1, T.grid(w1, BEAT, w1), BEAT, .16)
    m("compose_walk1", mk["lap1_1"] - .15)
    m("compose_ticket1", mk["lap1_4"] + .3)                # its text sent, its READY ticket
    fx("clunk", m("compose_clunk2", w1 + 4 * BEAT + .55), gain=.5, label="Kwame's")   # (never from a grid point:
    #                                                        the laps float on the grid, nothing is placed from them)
    Ln(13, at=mk["compose_clunk2"] + .45)                  # MARTIN (21): "Kwame's."
    w2 = off(13) + .25                                     # quicker: eighths
    T.lap(2, T.grid(w2, BEAT / 2, w2), BEAT / 2, .15)
    m("compose_walk2", mk["lap2_1"] - .1)
    m("compose_ticket2", mk["lap2_4"] + .25)
    fx("clunk", m("compose_clunk3", w2 + 2 * BEAT + .4), gain=.5, label="Jana's")
    Ln(14, at=mk["compose_clunk3"] + .4)                   # MARTIN (22): "And Jana's."
    T.lap(3, T.grid(on(14) + .8, BEAT / 3, on(14) + .5), BEAT / 3, .14)   # quicker still: triplets, under the line
    m("compose_walk3", mk["lap3_1"] - .1)
    m("compose_ticket3", mk["lap3_4"] + .2)
    Ln(15, at=max(off(14), on(14) + .8 + BEAT / 3 + BEAT + .3) + .6)  # BARNABY (23): "That's three bikes handed back..."
    m("compose_tickets", W(15, "three", on(15) + .5))      # the three READY tickets lift
    for k, w in enumerate(("four", "steps", "each", "time")):
        m(f"compose_station{k + 1}", W(15, w, on(15) + 2.6 + .4 * k))   # the four stations light, one per word
    m("compose_card", W(15, "shall", on(15) + 4.5))       # the shortcut card pins
    Ln(16, gap=.4)                                         # MARTIN (24): "Can you?" (the hand sets off on "Can")
    fx("mouse_click", m("compose_click", off(16)), gain=.5, label="the shortcut card: yes, at the end of 'Can you?'")
    m("compose_live", mk["compose_click"] + .3)            # "Joining the steps into one 0:00"
    if "moment" in CUTS:
        lapse = m("compose_lapse", mk["compose_click"] + .9)   # the honest time-lapse: the timer runs fast, eases to 0:45
    else:
        Ln(17, at=mk["compose_click"] + BEAT_B)            # BARNABY (25): "Give me a moment." (his beat after the click)
        lapse = m("compose_lapse", off(17) + .15)
    fx("timelapse", lapse, dur=LAPSE, gain=.3, label="time passes: the 45 s of work in one bar")
    pd = m("compose_pen", lapse + .1)                      # Synapse's pen flies out to the passage's counter end
    taut = m("compose_taut", pd + T.natural[3]["pen"] / RUSH)
    fx("pen", taut, dur=PASSAGE_RUN, gain=.3, label="Synapse's pen draws the passage as the loop pulls taut")
    letter = m("compose_letter", taut + PASSAGE_RUN + .1)
    fx("pen", letter, dur=LETTERING, gain=.3, label="Synapse's pen writes 'Hand back a bike'")
    made = m("compose_made", lapse + LAPSE)                # "Joined the steps into one 45s"; the chord
    assert made >= letter + LETTERING + .05, "the passage isn't lettered before it's made"
    fx("clunk", m("compose_clunk4", made + 1.0), gain=.5, label="Tom's Brompton")
    Ln(18, at=mk["compose_clunk4"] + .45)                  # MARTIN (26): "Tom's Brompton."
    m("compose_tom_step", off(18) + .15)                   # the one step, along the passage (the chord)
    cafe = m("compose_cafe", mk["compose_tom_step"] + 1.0)  # CUT: Tom's phone on a cafe table (F3's insert)
    fx("street", cafe - .3, level=.55, until=cafe + 3.6, label="a cafe table outdoors: the street (bed; leads the cut)")
    buzz = m("compose_phone", cafe + .7)                   # the phone lights up with the shortcut's own text
    fx("phone_buzz", buzz, gain=.4, label="Tom's phone buzzes twice on the table (the text arrives)")
    Ln(19, at=buzz + .35)                                  # BARNABY (27) over the phone: "Tom's been texted..."
    m("compose_texted", W(19, "texted", on(19) + .6))
    s8 = max(off(19) + .7, cafe + 3.0)

    # ── 8. Build (Mon 16:14-16:21) ────────────────────────────────────────────────────────────────────────────────
    T.scene(8, s8)
    m("build_screen", s8)                                  # dusk, the screen: Theo's Jobs page left, his window right
    T.section("before_build", s8, "the montage resolves into the dusk; thinner under the question")
    # MARTIN (28): "Okay, who's got too much on this week?" (the take breathes 0.34 s before "Okay": the beat is
    # timed to the word, so Listening shows 0.72 s before it, as every other press)
    held(20, "mouse", at=s8 + .45 + TALK_BEAT - T.rel(20, "okay"), word="okay")
    if "report" in CUTS:                                   # his answer is the page: after his beat, the arrow clicks
        fx("mouse_click", m("build_soon", mk["bubble20"] + BEAT_B), gain=.45,      # Reports (coming soon!!) and it
           label="the arrow clicks Reports (coming soon!!): the Coming soon!! page opens")   # opens; read, then
        Ln(22, at=mk["build_soon"] + 1.7)                  # BARNABY (30): "I could write it, if you like."
    else:
        Ln(21, gap=REPLY)                                  # BARNABY (29): "The system can't tell me..."
        fx("mouse_click", m("build_soon", W(21, "always", on(21) + 3.6)), gain=.45,
           label="the arrow clicks Reports (coming soon!!): the Coming soon!! page opens")
        Ln(22, gap=.7)                                     # BARNABY (30): "I could write it, if you like."
    Ln(23, gap=.6)                                         # BARNABY (32): "With your say-so. I'll work on a copy..."
    C = m("build_offer", W(23, "copy", on(23) + 2.0))      # the offer card: "on a copy", "nothing changes until..."
    # the live build plan, then his world, then the plan again: each step a celeste tick (the film's six)
    fx("tick", m("build_tick1", C + 1.0), k=1, gain=.14, label="build step 1 of 6: read how Theo stores jobs")
    fx("tick", m("build_19", off(23) + .55), k=2, gain=.14, label="build step 2 of 6: Theo's 19 checks, 19 of 19")
    bw = m("build_world", off(23) + 1.25)                  # his world opens out of his window
    m("build_paper", bw + .4)                              # the tracing paper slides over: "A copy. Yours stays as it is."
    fx("pencil", m("build_read", bw + .8), dur=1.6, gain=.3,
       label="graphite on tracing paper: the walls, the ring round Theo's label")
    fx("pencil", m("build_room", bw + 2.5), dur=.85, gain=.3, label="graphite: the room drawn inside the 2011 outline")
    fx("tick", m("build_tick3", bw + 3.0), k=3, gain=.14, label="build step 3 of 6: write the report on a copy")
    fx("pencil", m("build_gauges", bw + 3.45), dur=.6, gain=.28, label="graphite: three empty gauges")
    m("build_close", bw + 4.2)                             # closes back into his window: "Running every check"
    fx("tick", m("build_23", mk["build_close"] + .6), k=4, gain=.14, label="build step 4 of 6: the new checks, 23 of 23")
    fx("tick", m("build_tick5", mk["build_close"] + 1.15), k=5, gain=.14, label="build step 5 of 6: every check passes")
    Ln(24, at=mk["build_close"] + 2.0)                     # BARNABY (33, trimmed): "Done. It only reads, and all..."
    fx("tick", m("build_waiting", on(24) - .45), k=6, gain=.2, label="build step 6 of 6: waiting for Martin (the fullest)")
    m("build_card", W(24, "done", on(24)))                 # the Build card arrives, read whole under his line
    m("build_reads", W(24, "only", on(24) + 1.0))          # "It only reads": "23 of 23 checks pass", "Nothing."
    m("build_shall", W(24, "shall", on(24) + 4.4))         # "Shall I add it?": down to the buttons
    held(25, "mouse", at=off(24) + REACT + TALK_BEAT)      # MARTIN (34): "Mm-hmm. Add it." (his spoken yes does nothing)
    Ln(26, gap=REPLY)                                      # BARNABY (35): "That one needs your click, Martin..."
    m("build_cursor", W(26, "click", on(26) + 1.2))        # the arrow rises for "Yes, add it", hovers with a tremor
    Ln(27, gap=.6)                                         # protected: 0.6 s of true silence, then "Ah... fussy."
    fx("mouse_click", m("click_build", W(27, "fussy", on(27) + .4, edge=1)), gain=.62,
       label="'Yes, add it': the click on 'fussy'")
    m("build_click", mk["click_build"])
    m("build_reload", mk["click_build"] + .4)              # Theo's system reloads
    fx("reload", mk["build_reload"], gain=.25, label="the page reloads")
    m("tab_change", mk["build_reload"] + 1.1)              # "Reports (coming soon!!)" -> "Workload"
    m("build_tab", mk["tab_change"])
    T.section("lift", mk["tab_change"], "release on the tab change (after the silence)")
    for nb in (8, 7):                                      # the climb: 8 bars into the lift, else 7 (the film's)
        bt = mk["tab_change"] - nb * BAR + .05
        if bt >= mk["build_world"] - .5 or nb == 7:
            break
    T.section("build", bt, "rising, focused: builds to the click (stops for the silence before 'fussy')")
    if "reassign" in CUTS:
        m("build_dev", mk["tab_change"] + .9)              # the Workload table: Dev's row in red, 31 of 20 h, held
        s9 = mk["build_dev"] + 2.6
    else:
        Ln(28, at=mk["tab_change"] + 1.3)                  # BARNABY (37): "Dev's carrying thirty-one hours..."
        m("build_dev", W(28, "dev's", on(28)))             # Dev's row in red: 31 of 20 h
        m("build_assign", W(28, "shall", on(28) + 4.9))    # the data-write card: "Move 2 wheel builds: Dev -> Priya"
        held(29, "mouse", at=off(28) + REACT + TALK_BEAT)  # MARTIN (38): "Good idea." (approved by voice)
        m("build_said", mk["bubble29"] + BEAT_B)           # the card: "You said yes"
        m("build_moved", mk["build_said"] + .5)            # 4471 and 4472 slide Dev -> Priya
        fx("pop", mk["build_moved"] + .3, gain=.18, label="two rows change")
        s9 = mk["build_moved"] + 1.5
    s10 = s9

    # ── 9. Proof (Tue 24 Nov, 08:34) ──────────────────────────────────────────────────────────────────────────────
    if not CUTS & {"reassign", "proof"}:
        T.scene(9, s9)
        m("proof_chair", s9)                               # the empty chair, the helmet (the v2 chair)
        fx("bustle", s9 + .9, level=1.0, label="Tuesday workshop bustle (bed; leads the cut)")
        T.section("tuesday", s9, "settles: one strum rings over the chair, then soft picking")
        m("proof_priya", s9 + 1.6)                         # Priya at her bench (the Tuesday medium)
        held(30, "mouse", at=mk["proof_priya"] + .8 + TALK_BEAT)   # PRIYA (39): "So you're why I've got two wheel..."
        Ln(31, gap=REPLY)                                  # BARNABY (40, to its first word): "Guilty."
        s10 = off(31) + 1.0

    # ── 10. Any system (Lisbon) ───────────────────────────────────────────────────────────────────────────────────
    if "any" in CUTS:
        return end_beat(T, s10, cafe, s8, s9)
    T.scene(10, s10)
    fx("street", s10 - .4, level=.8, until=s10 + 7.6, label="Lisbon: street below the window (bed; leads the cut)")
    T.section("any", s10, "brighter, fuller: the new desk")
    m("any_desk", s10)                                     # Theo's Lisbon desk
    m("any_line1", s10 + .4)                               # "Looks after a bike shop"
    m("any_line2", s10 + 2.0)                              # "...a crew's notes": his hologram builds Quorum
    qb = m("any_quorum", mk["any_line2"] + .15)
    m("any_quorum_built", qb + QUORUM_SECS)
    tq = holo_timeline("quorum", QUORUM_SECS, 13)
    fx("shimmer", qb, dur=QUORUM_SECS, gain=.3, files_at=tq["files"], ticks_at=tq["lands"], extracted=tq["extracted"],
       label="the Quorum hologram builds out of his code: 13 soft ticks as its routes land")
    m("any_line3", mk["any_quorum_built"] + .2)            # "...a render box": the render box assembles beside it
    rb = m("any_box", mk["any_line3"] + .15)
    m("any_box_built", rb + BOX_SECS)
    tb = holo_timeline("renderbox", BOX_SECS, 28)
    fx("shimmer", rb, dur=BOX_SECS, gain=.28, files_at=tb["files"], ticks_at=tb["lands"], extracted=tb["extracted"],
       label="the render box builds out of its code: 28 soft ticks as its routes land")
    s11 = mk["any_box_built"] + .8
    return end_beat(T, s11, cafe, s8, s9)


def end_beat(T: AdTimeline, s11: float, cafe: float, s8: float, s9: float) -> float:
    m, fx, mk = T.mark, T.fx, T.marks
    s2 = mk["world_mug"]
    # ── 11. End ───────────────────────────────────────────────────────────────────────────────────────────────────
    T.scene(11, s11)
    m("end_dusk", s11)                                     # the last thing he did: Monday dusk, the desk, Martin's mug
    fx("workshop", s11 - .3, level=.45, label="the shop at dusk, quieter (bed; leads the cut)")
    dusk_bed = T.sfx[-1]
    T.section("close", s11, "resolve: a held chord on the dusk desk, the final chord on the end card")
    # the end card on a bar line (the music resolves on it); the dusk desk holds 2.2 s at least
    ec = m("end_card", T.grid(s11 + 2.2, BAR, s11 + 2.2))  # "Every system deserves a butler. Even the old ones."
    if "any" in CUTS:                                      # Any system folded in: its line changes on the card first
        for k in range(3):                                 # "Looks after a bike shop", "a crew's notes", "a render box"
            m(f"end_any{k + 1}", ec + .2 + .9 * k)
        ec = m("end_tagline", ec + 2.9)                    # then the tagline, and the card goes on as below
    # beat 2 once the tagline is written (the comp: "Every system deserves a butler." 2.0 s, "Even the old ones." 1.1 s)
    # and read: Barnaby, the four verbs with their Synapse steps and times
    m("end_verbs", ec + 3.6)
    m("end_credits", mk["end_verbs"] + 1.2)                # Built on Synapse CLI, the repo, the credits, the small print
    m("fade_out", mk["end_credits"] + 5.7)                 # beat 2 whole on screen at least 5 s before the fade
    end = m("end", mk["fade_out"] + 1.0)
    T.scenes[-1]["end"] = round(end, 3)

    # the beds run until the next place or time (the film's fades)
    until = {"rain": s2 + .6, "office_night": s2 + .6, "fan": s2 + .4, "workshop": s9 + .8, "bustle": s11 + .3}
    first_ws = True
    dusk_bed["until"] = round(end, 3)
    for s in T.sfx:
        if s["type"] == "workshop" and first_ws:
            s["until"], first_ws = round(cafe + .7, 3), False      # the workshop gives way to the cafe ...
        elif s["type"] in until and "until" not in s and s["t"] < until[s["type"]]:
            s["until"] = round(until[s["type"]], 3)
        if s["type"] == "workshop" and "until" not in s:
            s["until"] = round(end, 3)
    fx("workshop", s8 - .3, level=.8, until=round(s9 + .8, 3), label="the workshop at dusk (bed; leads the cut)")
    return end


def build_bars(marks: dict, music: list[dict]) -> int:
    return L.build_bars(marks, music)


def main() -> int:
    arg = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--cuts=")), None)
    if arg is not None:
        CUTS.clear()
        CUTS.update(c for c in arg.split(",") if c and c != "none")
        assert CUTS <= set(CUT_MENU), f"unknown cut(s): {CUTS - set(CUT_MENU)}"
    man = json.loads(MANIFEST.read_text(encoding="utf-8"))
    spans = []
    for e in man:
        x, sr = load(HERE / e["file"])
        a, b = active_span(x, sr)
        spans.append((a, b, len(x) / sr))
    lines = [{"who": e["who"], "text": e["text"]} for e in man]
    first = AdTimeline(lines, spans)
    build(first)
    lift = first.marks["tab_change"]
    T = AdTimeline(lines, spans, grid0=lift - BAR * math.floor(lift / BAR))
    end = build(T)
    assert abs(T.marks["tab_change"] - lift) < 1e-9, "the laps moved the tab change"
    dropped = {"order": [10, 11], "moment": [17], "reassign": [28, 29, 30, 31], "proof": [30, 31], "report": [21]}
    want = set(range(1, len(lines) + 1)) - {n for c in CUTS for n in dropped.get(c, [])}
    assert set(T.t) == want, f"lines placed {sorted(set(T.t) ^ want)} differ from the cuts' list"
    bars = build_bars(T.marks, T.music)
    assert bars in (7, 8), f"the build is {bars} bars into the lift"
    assert T.on(27) - T.off(26) >= .6 - 1e-6, "the silence before 'Fussy.' is under 0.6 s"
    l2 = T.off(2) - T.on(2)
    if l2 > AD_SLOT:
        print(f"note: Martin's ad line is {l2:.2f} s, {l2 - AD_SLOT:.2f} s past its slot: it runs into the push")
    order = sorted(T.t, key=lambda n: T.on(n))
    worst = min(T.on(b) - T.off(a) for a, b in zip(order, order[1:]))
    clashes = [(a, b) for a, b in zip(order, order[1:]) if T.on(b) - T.off(a) < 0.15]

    scene_of = lambda t: next(s["id"] for s in T.scenes if s["start"] <= t < s["end"])
    voice = []
    for i, e in enumerate(man, 1):
        if i not in T.t:
            e["used"] = False                              # cut from this clock (CUTS): kept in the set, not placed
            for k in ("t", "speech", "scene"):
                e.pop(k, None)
            continue
        e["used"] = True
        v = {"t": T.t[i], "scene": scene_of(T.on(i)), "who": e["who"], "pace": e.get("pace", "neutral"),
             "text": e["text"], "speech": [round(T.on(i), 3), round(T.off(i), 3)], "ad_line": i}
        if e.get("film_line"):
            v["film_line"] = e["film_line"]
        if e.get("segments"):
            v["segments"] = e["segments"]
        voice.append(v)
        e.update(t=T.t[i], speech=v["speech"], scene=v["scene"])
    film = json.loads((ROOT / "video" / "v2" / "cues.json").read_text(encoding="utf-8"))
    out = {
        "version": VERSION,
        "duration": round(end, 2),
        "fps": film.get("fps", 15),
        "voices": film["voices"],
        "pace_wpm": film.get("pace_wpm", {}),
        "scenes": T.scenes,
        "voice": voice,
        "sfx": sorted(T.sfx, key=lambda s: s["t"]),
        "music": sorted(T.music, key=lambda s: s["t"]),
        "marks": T.marks,
        "talk": sorted(T.talks, key=lambda x: x["press"]),
        "keys": [],
        "writing": sorted(T.writing, key=lambda x: x["note"]),
        "cuts": {c: CUT_MENU[c] for c in sorted(CUTS)},
        "beats": {"talk_beat": TALK_BEAT, "release": RELEASE, "bubble": BUBBLE, "barnaby_beat": BEAT_B, "reply": REPLY,
                  "landing_rush": RUSH, "landing_hold": HOLD, "ad_slot": AD_SLOT, "hook_build": THU_SECS,
                  "quorum_build": QUORUM_SECS, "box_build": BOX_SECS, "lapse": LAPSE, "passage_run": PASSAGE_RUN,
                  "lettering": LETTERING, "bar": BAR,
                  "natural_source": "film natural.json x landing_rush (layout_ad.AdTimeline)"},
    }
    sys.path.insert(0, str(HERE))
    import subtitles_ad                                    # the captions, timed to the words (the scenes draw them)
    out["captions"] = subtitles_ad.captions(voice, json.loads(WORDS.read_text(encoding="utf-8")))
    CUES.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    MANIFEST.write_text(json.dumps(man, indent=1, ensure_ascii=False), encoding="utf-8")

    print("cuts: " + (", ".join(sorted(CUTS)) or "none (the whole beat sheet)"))
    print(f"{'beat':<24} {'start':>7} {'end':>7} {'len':>6} {'plan':>5}  speech")
    for s in T.scenes:
        sp = sum(T.off(i) - T.on(i) for i in T.t if s["start"] <= T.on(i) < s["end"])
        print(f"{s['id']:2d} {s['title']:<21} {s['start']:7.2f} {s['end']:7.2f} {s['end'] - s['start']:6.2f} "
              f"{s['plan_s']:5d}  {sp:5.2f}")
    print(f"total {end:.2f} s = {int(end // 60)}:{end % 60:05.2f}; tightest gap {worst * 1000:.0f} ms; "
          f"{len(clashes)} clash(es) {clashes or ''}; the build climbs {bars} bars into the lift")
    return 1 if clashes else 0


if __name__ == "__main__":
    raise SystemExit(main())
