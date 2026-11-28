"""Concept D's band bed: one continuous J-rock anime-opening groove under the whole ad (the director, 2026-11-28: "a
constant BGM that then BECOMES the SFX as motifs"; then: bright, the lead guitar on the melody, his own voice for a few
vocal parts), whose hits grow out of it. score_d.py lays the figures (the hits, the hook, the vocal parts) and calls
lay_bed().

- The song: E minor / G major at 168 BPM. Its home loop is J-pop's "royal road" (IV-V-iii-vi: C-D-Bm-Em), resolving to G
  at the bright ends; the verses are Em-C-G-D. The form over the ad: the intro hook (the cold open), a quiet first verse
  (Thursday night), the first chorus (the title card), verses that thin under the dialogue with a pre-chorus build into a
  reference moment and chorus fragments on the big hits, the final chorus up a whole step (A major / F# minor) from ALL
  QUESTS CLEARED to the freeze, the hook's last bar on Next time's bookend. Chords per bar: sc.chords (figures' overrides)
  over each section's loop (PROG); chorus bars: sc.chorus; build bars: sc.build.
- HOOK: the theme, an original four-bar hook over C-D-Bm-Em (and a bright fourth bar over G), sung by the lead guitar.
- The layers: drums (each episode its own pattern), the bass on the roots, the rhythm guitar (open power chords with
  added 9ths in the choruses, palm-mutes in the verses), a clean arpeggio (Thursday night, the proof, EP. 2 under the
  words); the lead only where score_d.py lays the hook.
- The dialogue layer: every 16th inside a line's window (LINE_PRE before its words to LINE_POST after) plays the talk
  pattern (kick and hats, the bass on roots, a palm-muted pulse or the clean arpeggio; no crash, no fill, no lead);
  duck_and_carve() ducks the bed DUCK_DB under every line and carves the voice band (1-4 kHz); band_guard() takes more off
  any line still under BAND_MIN dB in that band.
- Hits grow out of the bed: a figure reserves its instruments for its span (Score.reserve) and the bed plays around it.
- The To Be Continued stop: tape_stop(), a record-stop (the speed falls to nothing over STOP_LEN), not a fade.
"""
from __future__ import annotations

import numpy as np

from band_d import CR1, HH, KICK, KS_PM, KS_SUS, OH, RIM, SN, T1, T2, T3, T4

RIDE = 51
SR = 48000

LINE_PRE, LINE_POST = .45, .2        # a line's window for the dialogue layer (s before its words, after them)
CRASH_CLEAR = .8                     # no crash this close before a line's words
DUCK_DB = -9.0                       # the bed under every line
DUCK_IN, DUCK_OUT = .12, .35         # its ramps (s): down before the words, back up after them
CARVE = ((1400.0, -4.0, .8), (2800.0, -6.0, .8))   # (Hz, dB, Q): the voice band carved out of the bed under a line
BAND_MIN = 12.0                      # dB the voice band must stand over the music's under every line (the guard aims +1)
STOP_LEN = .42                       # the record-stop's length (s)

# ── harmony ─────────────────────────────────────────────────────────────────────────────────────────────────────────
PROG = {"night": ["Em", "C", "G", "D"], "theme": ["C", "D", "Bm", "Em"], "ep1": ["Em", "C", "G", "D"],
        "ep2": ["Em", "C", "G", "D"], "ep3": ["Em", "C", "G", "D"], "ep4": ["Em", "C", "G", "D"],
        "quiet": ["C", "D", "Bm", "Em"]}
ROOT = {"C": 36, "D": 38, "Bm": 35, "Em": 28, "E": 28, "G": 31, "Am": 33, "A": 33, "F#m": 30, "C#m": 37, "B": 35}
_R = {k: (v + 12 if v < 36 else v) for k, v in ROOT.items()}             # the guitar's root (E2 and up)
POWER = {k: [r, r + 7, r + 12] for k, r in _R.items()}                    # root, fifth, octave
POWER9 = {k: [r, r + 7, r + 14] for k, r in _R.items()}                   # root, fifth, ninth (the choruses)
ARP = {"C": [48, 55, 62, 64], "D": [50, 57, 62, 66], "Bm": [47, 54, 57, 62], "Em": [52, 59, 62, 67],
       "G": [43, 50, 59, 62], "Am": [45, 52, 60, 64], "A": [45, 52, 57, 61], "E": [40, 47, 56, 59],
       "F#m": [42, 49, 57, 61], "C#m": [49, 56, 61, 64]}                  # major-leaning, open voicings (clean)
ARP_ORDER = [0, 1, 2, 3, 2, 1, 2, 3]

# the hook: (position in eighths, MIDI note, length in eighths), four bars over C-D-Bm-Em, and a bright fourth over G
HOOK = {1: [(0, 76, 1), (1, 74, 1), (2, 76, 2), (4, 79, 2), (6, 76, 1), (7, 74, 1)],     # E D E- G- E D
        2: [(0, 74, 1), (1, 76, 1), (2, 78, 2), (4, 81, 3), (7, 79, 1)],                 # D E F#- A-- G
        3: [(0, 78, 2), (2, 74, 1), (3, 71, 1), (4, 74, 2), (6, 76, 1), (7, 78, 1)],     # F#- D B D- E F#
        4: [(0, 79, 3), (3, 78, 1), (4, 76, 4)],                                         # G-- F# E---
        "4g": [(0, 76, 1), (1, 78, 1), (2, 79, 6)]}                                      # E F# G----- (bright)


def chord_of(sc, bar: int, style: str, anchor: int) -> str:
    if bar in sc.chords:
        return sc.chords[bar]
    prog = PROG.get(style, ["Em"])
    return prog[(bar - anchor) % len(prog)]


def chord_for_bar(sc, sections, bar: int, t0: float, beat: float) -> str:
    """One chord a bar: the figures' (sc.chords), else the loop of the section that holds the bar's downbeat (from its
    first bar line), so a section starting mid-bar (a slam on a beat) never changes chord inside the bar."""
    if bar in sc.chords:
        return sc.chords[bar]
    t = t0 + bar * 4 * beat + 1e-6
    sec = next((x for x in sections if x["from"] <= t < x["to"]), None)
    if sec is None or sec["style"] is None:
        return "Em"
    anchor = int(np.ceil((sec["from"] - t0) / (4 * beat) - 1e-6))
    return chord_of(sc, bar, sec["style"], anchor)


# ── the groove: 16 steps a bar; full (between lines) and talk (under them) ───────────────────────────────────────────
def _eighths(note, hi, lo):
    return [(s, note, hi if s % 4 == 0 else lo) for s in range(0, 16, 2)]


DRUMS = {
    "night": {"full": [(0, T4, 78), (0, KICK, 66), (8, T4, 72), (14, T3, 60)],
              "talk": [(0, T4, 62), (8, T4, 54)]},
    "theme": {"full": [(0, KICK, 112), (6, KICK, 100), (8, KICK, 108), (4, SN, 110), (12, SN, 112), (14, OH, 70)]
                      + _eighths(HH, 80, 64),
              "talk": [(0, KICK, 80), (8, KICK, 74)] + _eighths(HH, 50, 38)},
    "ep1": {"full": [(0, KICK, 112), (8, KICK, 108), (10, KICK, 96), (4, SN, 110), (12, SN, 112)]
                    + _eighths(HH, 82, 66),
            "talk": [(0, KICK, 80), (8, KICK, 74)] + _eighths(HH, 50, 38)},
    "ep2": {"full": [(0, KICK, 112), (7, KICK, 96), (10, KICK, 104), (4, SN, 110), (12, SN, 112)]
                    + _eighths(RIDE, 80, 64),
            "talk": [(0, KICK, 80), (8, KICK, 74)] + _eighths(RIDE, 46, 36)},
    "ep3": {"full": [(s, KICK, 110) for s in (0, 4, 8, 12)] + [(4, SN, 108), (12, SN, 112)]
                    + [(s, OH, 72) for s in (2, 6, 10, 14)] + [(s, HH, 40) for s in (1, 3, 5, 7, 9, 11, 13, 15)],
            "talk": [(s, KICK, 76) for s in (0, 4, 8, 12)] + _eighths(HH, 50, 38)},   # driving under the panels
    "ep4": {"full": [(0, KICK, 112), (3, KICK, 90), (6, KICK, 100), (8, KICK, 108), (11, KICK, 92), (4, SN, 110),
                     (12, SN, 112)] + [(s, HH, 82 if s % 4 == 0 else (66 if s % 2 == 0 else 50)) for s in range(16)],
            "talk": [(0, KICK, 80), (8, KICK, 74)] + _eighths(HH, 50, 38)},
    "quiet": {"full": [(4, RIM, 46), (12, RIM, 48)] + _eighths(HH, 40, 32),
              "talk": _eighths(HH, 34, 28)},
}
# the bass: (step, octave, velocity, length in beats)
_8THS = [(s, 12 if s == 14 else 0, 104 if s % 4 == 0 else 92, .45) for s in range(0, 16, 2)]
_TALK_BASS = [(s, 0, 78, .9) for s in (0, 4, 8, 12)]
BASS = {
    "night": {"full": [(0, 0, 90, 1.9), (8, 0, 84, 1.9)], "talk": [(0, 0, 78, 3.9)]},
    "theme": {"full": _8THS, "talk": _TALK_BASS},
    "ep1": {"full": _8THS, "talk": _TALK_BASS},
    "ep2": {"full": [(0, 0, 110, 1.4), (6, 0, 96, .9), (10, 0, 100, .9), (14, 12, 90, .45)], "talk": _TALK_BASS},
    "ep3": {"full": [(s, 12 if s % 4 == 2 else 0, 100, .4) for s in range(0, 16, 2)], "talk": _TALK_BASS},
    "ep4": {"full": [(s, 12 if s in (6, 14) else 0, 106 if s % 4 == 0 else 94, .45) for s in range(0, 16, 2)],
            "talk": _TALK_BASS},
    "quiet": {"full": [(0, 0, 76, 1.9), (8, 0, 72, 1.9)], "talk": [(0, 0, 68, 3.9)]},
}
FILL = [(12, T1, 96), (13, T1, 100), (14, T2, 104), (15, T3, 110)]          # a beat of toms into the next bar


def section_map(mk: dict, h: dict) -> list[dict]:
    """The bed's sections, from the clock's marks: (name, from, to, style or None (the bed is off: a figure alone or a
    stop), energy (scales the velocities), what happens)."""
    s = [("the fill", 0.0, h["cold_slam"], None, 0, "the cold open's fill alone"),
         ("the intro hook", h["cold_slam"], mk["cold_title_out"], "theme", 1.0,
          "the hook on the lead over C-D-Bm, from the slam to the cut"),
         ("Thursday night: the first verse", mk["cold_title_out"], h["title_slam"], "night", .85,
          "quiet: the clean arpeggio, the low bass, the toms (Em-C-G-D); a C-D build into the title"),
         ("the title: the first chorus", h["title_slam"], h["ep1_slam"], "theme", 1.0,
          "the full band arrives: C-D-Bm-Em, the hook, BAR-NA-BY!"),
         ("EP. 1: verse", h["ep1_slam"], h["ep1_scouter"], "ep1", .92,
          "Em-C-G-D, thinning under the words; the scouter grows out of its pulse"),
         ("the scouter", h["ep1_scouter"], h["ep1_squeal"] + 8 * (60 / 168) / 4, None, 0,
          "the palm-mutes accelerate into the squeal on UNDER TWO!; the joke stop, one beat"),
         ("the pick-up into QUEST CLEARED 1", h["ep1_squeal"] + 8 * (60 / 168) / 4, h["qc1_chime"], "ep1", .92,
          "the groove picks up after the stop (a crash back in)"),
         ("QUEST CLEARED 1", h["qc1_chime"], h["ep2_slam"], "ep2", .85, "the groove restarts under the chime, a fill"),
         ("EP. 2: verse", h["ep2_slam"], h["qc2_chime"], "ep2", .92,
          "the ride groove; the clean arpeggio under the words; Am-D builds into the fanfare (G)"),
         ("QUEST CLEARED 2", h["qc2_chime"], h["ep3_slam"], "ep3", .9, "the chime over the groove, a fill"),
         ("EP. 3: verse", h["ep3_slam"], h["qc3_chime"], "ep3", .95,
          "four on the floor; Fusion's three stops, HA! on the chorus; a C-D build into EP. 4"),
         ("QUEST CLEARED 3", h["qc3_chime"], h["ep4_slam"], "ep4", .9, "the chime over the groove, a fill"),
         ("EP. 4: verse", h["ep4_slam"], h["ep4_stab"], "ep4", .95, "driving sixteenths; the card's stab its accent"),
         ("the evolution", h["ep4_stab"], mk["proof_in"], None, 0,
          "the chip takes over; the band crashes in on the reveal; the hook's bright last bar on the hold"),
         ("the proof", mk["proof_in"], h["qc4_chime"], "quiet", .75,
          "the quiet version: the clean arpeggio on C-D-Bm-Em, the bass, a rim; the result breathes"),
         ("ALL QUESTS CLEARED: the final chorus", h["qc4_chime"], mk["tue_in"], "theme", 1.0,
          "the chime, a fill, the key change up a whole step (A major), BAR-NA-BY!, the hook"),
         ("Tuesday", mk["tue_in"], mk["tue_freeze"], "theme", .92,
          "the verse in F# minor under the words, then the hook's last two bars with the whoa-ohs, into the record-stop"),
         ("To Be Continued", mk["tue_freeze"], h["next_chime"], None, 0, "the free-time acoustic phrase alone"),
         ("Next time", h["next_chime"], mk["end_in"], None, 0, "the chime; the bookend: the fill, the hook's last bar"),
         ("end card", mk["end_in"], mk.get("post_in", mk.get("end", 1e9)), None, 0,
          "a second of silence on the mark, then the hook softly on the clean guitar, ringing out")]
    if "post_in" in mk:
        s.append(("post-credits", mk["post_in"], 1e9, None, 0, "room tone, the last blip"))
    return [{"name": n, "from": round(a, 3), "to": round(b, 3), "style": st, "energy": e, "does": d}
            for n, a, b, st, e, d in s]


def line_windows(voice: list[dict]) -> list[tuple[float, float]]:
    return [(float(v["speech"][0]) - LINE_PRE, float(v["speech"][1]) + LINE_POST) for v in voice]


def lay_bed(sc, sections, voice, t0: float, beat: float) -> None:
    """Lay the groove, 16th by 16th, around the figures' reservations (sc.res: (instruments, from, to, mode)): the
    talk pattern inside a line's window, the full one between; chorus bars drive (power chords with 9ths, open hats, a
    crash on their first bar); build bars climb (snare eighths, then sixteenths); a crash every fourth bar and a tom fill
    every eighth, only between lines; a crash where the groove comes back after a stop (sc.crash_back)."""
    step_len = beat / 4
    wins = line_windows(voice)
    speech_starts = [float(v["speech"][0]) for v in voice]
    talk = lambda t: any(a <= t < b for a, b in wins)
    near_line = lambda t, d: any(0 <= a - t < d for a in speech_starts)

    def reserved(inst, t):
        for insts, a, b, mode in sc.res:
            if inst in insts and a <= t < b:
                return mode
        return None

    for sec in sections:
        st = sec["style"]
        if st is None:
            continue
        a, b, en = sec["from"], sec["to"], sec["energy"]
        k0 = int(np.ceil((a - t0) / step_len - 1e-6))
        k1 = int(np.ceil((b - t0) / step_len - 1e-6))
        anchor = int(np.ceil((a - t0) / (4 * beat) - 1e-6))       # the loop starts on the section's first bar line
        last_bar = (k1 - 1) // 16
        for k in range(k0, k1):
            t = t0 + k * step_len
            i, bar = k % 16, k // 16
            mode = "talk" if talk(t) else "full"
            chorus = bar in sc.chorus
            if i % 4 == 0:
                sc.modes.append((round(t, 3), mode, st))
            chord = chord_for_bar(sc, sections, bar, t0, beat)
            root = ROOT[chord]
            v = lambda x: int(np.clip(x * en, 1, 127))
            dst = "theme" if chorus else st
            # drums
            dm = reserved("drums", t)
            if dm != "off":
                pat = DRUMS[dst]["talk" if (mode == "talk" or dm == "talk") else "full"]
                if bar in sc.build and mode == "full" and dm is None:
                    second = (bar + 1) not in sc.build
                    pat = [p for p in DRUMS[st]["full"] if p[1] not in (SN,)]
                    if second:
                        pat = [(i, KICK, 76 + 2 * i)] + ([(i, SN, 70 + 3 * i)] if i >= 8 else
                                                          ([(i, SN, 64 + 2 * i)] if i % 2 == 0 else []))
                        if i == 12:
                            sc.tag(t, "fill")
                    elif i % 2 == 0:
                        pat = pat + [(i, SN, 58 + 2 * i)]
                for s_, note, vel in pat:
                    if s_ == i:
                        sc.dr.n(t, note, v(vel), .1)
                full_here = mode == "full" and dm is None
                first_chorus = chorus and (bar - 1) not in sc.chorus
                if full_here and i == 0 and (en >= .9 or chorus) and \
                        (((bar - anchor) % 4 == 0 and bar not in sc.build) or first_chorus or sc.crash_back_due(t)) \
                        and not near_line(t, CRASH_CLEAR):
                    sc.dr.n(t, CR1, v(108), .3)
                elif full_here and sc.crash_back_due(t) and not near_line(t, CRASH_CLEAR):
                    sc.dr.n(t, CR1, v(108), .3)
                if (full_here and (bar - anchor) % 8 == 7 and 12 <= i <= 15 and bar < last_bar
                        and bar not in sc.build and (bar + 1) not in sc.build
                        and not talk(t0 + (k - i + 16) * step_len) and not near_line(t, beat * 1.2)):
                    for s_, note, vel in FILL:
                        if s_ == i:
                            sc.dr.n(t, note, v(vel), .15)
                    if i == 12:
                        sc.tag(t, "fill")
            # bass
            if reserved("bass", t) is None:
                for s_, octv, vel, ln in BASS[dst]["talk" if mode == "talk" else "full"]:
                    if s_ == i:
                        sc.bs.n(t, root + octv, v(vel), ln * beat * .95)
            # the rhythm guitar (eighths)
            if i % 2 == 0 and reserved("rhythm", t) is None:
                rhythm(sc, st, mode, chorus, t, i, chord, v, beat)
            # the clean arpeggio (eighths): Thursday night, the proof, EP. 2 under the words
            if i % 2 == 0 and reserved("arp", t) is None and (st in ("night", "quiet") or (st == "ep2" and mode == "talk")):
                notes = ARP[chord]
                base = {"night": (74, 60), "quiet": (66, 56), "ep2": (0, 56)}[st]
                vel = base[1] if mode == "talk" else base[0]
                sc.arp.n(t, notes[ARP_ORDER[i // 2] % len(notes)], v(vel / max(en, .5) * .9), .9 * beat)


def rhythm(sc, st, mode, chorus, t, i, chord, v, beat):
    """The rhythm guitar: open power chords with 9ths in eighths in a chorus; in a verse an open chord on the downbeat,
    then palm-mutes; under the words a soft palm-muted pulse (not in EP. 2, Thursday night or the proof: the clean
    arpeggio is their dialogue layer)."""
    if st in ("night", "quiet"):
        return

    def ks(want):
        if sc.rh_ks != want:
            sc.rh.ks(t, want)
            sc.rh_ks = want

    if mode == "talk":
        if st == "ep2":
            return
        ks(KS_PM)
        sc.rh.chord(t, POWER[chord][:2], v(62), .4 * beat, spread=.003)
        return
    if chorus:
        ks(KS_SUS)
        sc.rh.chord(t, POWER9[chord], v(112 if i in (0, 6) else 100), .46 * beat, spread=.004)
        return
    if st == "ep2":                                            # syncopated: open on 1 and 3, mutes on 4 and its and
        if i in (0, 8):
            ks(KS_SUS)
            sc.rh.chord(t, POWER[chord], v(108), (1.9 if i == 0 else 1.4) * beat, spread=.006)
        elif i in (12, 14):
            ks(KS_PM)
            sc.rh.chord(t, POWER[chord][:2], v(92), .4 * beat, spread=.003)
        return
    if i == 0:
        ks(KS_SUS)
        sc.rh.chord(t, POWER[chord], v(110), 1.4 * beat, spread=.006)
    elif i >= 4:
        ks(KS_PM)
        sc.rh.chord(t, POWER[chord][:2], v(94), .4 * beat, spread=.003)


def lay_hook(sc, t_bar: float, bars: list, beat: float, transpose: int = 0, cut: float | None = None,
             hold_to: float | None = None, vel: int = 104, part=None) -> list:
    """The hook on the lead guitar from the bar line t_bar: the hook's bars in `bars` (1-4, or "4g" the bright last
    bar), one after another; notes at or after `cut` are left out (and none rings past it); the last note held to
    `hold_to`. A long note gets a vibrato (the pitch wheel). Returns the notes laid, (time, MIDI note, length)."""
    laid = []
    bar_len = 4 * beat
    for j, key in enumerate(bars):
        for pos, note, ln in HOOK[key]:
            t = t_bar + j * bar_len + pos * beat / 2
            if cut is not None and t >= cut - .05:
                continue
            d = ln * beat / 2 * .97
            if cut is not None:
                d = min(d, cut - t - .02)
            laid.append([t, note + transpose, d])
    if laid and hold_to is not None:
        laid[-1][2] = hold_to - laid[-1][0]
    pt = sc.ld if part is None else part                       # the lead guitar (or, softly, the clean one)
    for t, note, d in laid:
        pt.n(t, note, vel + (6 if d > beat else 0), d, hum=.003)
        sc.tag(t, "lead")
        if part is None:
            sc.ld.bend(t - .004, 0)
            if d > .3:                                         # vibrato: 5.5 Hz, +-0.22 semitone, after 0.15 s
                for u in np.arange(t + .15, t + d - .02, .015):
                    sc.ld.bend(u, .22 * np.sin(2 * np.pi * 5.5 * (u - t - .15)) * min(1, (u - t - .15) / .2))
    return [(round(t, 3), n, round(d, 3)) for t, n, d in laid]


# ── the mix's mechanics ─────────────────────────────────────────────────────────────────────────────────────────────
def duck_curve(voice: list[dict], n: int) -> np.ndarray:
    """1 under every line (its words, from just before to just after), raised-cosine ramps DUCK_IN before and DUCK_OUT
    after; 0 elsewhere."""
    t = np.arange(n) / SR
    e = np.zeros(n, np.float32)
    for v in voice:
        a, b = float(v["speech"][0]) - .08, float(v["speech"][1]) + .05
        i0, i1 = max(0, int((a - DUCK_IN) * SR)), min(n, int((b + DUCK_OUT) * SR) + 1)
        tt = t[i0:i1]
        up = .5 - .5 * np.cos(np.pi * np.clip((tt - (a - DUCK_IN)) / DUCK_IN, 0, 1))
        dn = .5 + .5 * np.cos(np.pi * np.clip((tt - b) / DUCK_OUT, 0, 1))
        e[i0:i1] = np.maximum(e[i0:i1], np.minimum(up, dn).astype(np.float32))
    return e


def duck_and_carve(x: np.ndarray, env: np.ndarray, peq) -> np.ndarray:
    """The bed under the lines: the voice band carved out (CARVE, crossfaded in by the duck curve), then DUCK_DB."""
    carved = x
    for f0, g, q in CARVE:
        carved = peq(carved, f0, g, q)
    y = x * (1 - env) + carved * env
    return (y * 10 ** (DUCK_DB * env / 20)).astype(np.float32)


def band(x: np.ndarray, lo=1000.0, hi=4000.0) -> np.ndarray:
    from scipy import signal
    sos = signal.butter(4, [lo, hi], btype="bandpass", fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


def band_guard(music: np.ndarray, voice_audio: np.ndarray, voice: list[dict], heard) -> tuple[np.ndarray, list]:
    """Under every heard line whose voice band (1-4 kHz) stands less than BAND_MIN + 1 dB over the music's, the music
    dips by the difference (at most 9 dB), with the duck's ramps."""
    n = music.shape[1]
    t = np.arange(n) / SR
    g = np.zeros(n)
    vb, mb = band(voice_audio.mean(0)), band(music.mean(0))
    rms = lambda x: float(np.sqrt((x.astype(np.float64) ** 2).mean() + 1e-20))
    fixed = []
    for v in voice:
        if not heard(v):
            continue
        a, b = float(v["speech"][0]), float(v["speech"][1])
        i0, i1 = int(a * SR), int(b * SR)
        d = 20 * np.log10(rms(vb[i0:i1]) / rms(mb[i0:i1]))
        need = BAND_MIN + 1.0 - d
        if need <= 0:
            continue
        need = min(9.0, need)
        j0, j1 = max(0, int((a - .2) * SR)), min(n, int((b + .4) * SR))
        tt = t[j0:j1]
        x = np.minimum(np.clip((tt - (a - .14)) / .08, 0, 1), np.clip(((b + .3) - tt) / .3, 0, 1))
        g[j0:j1] = np.minimum(g[j0:j1], -need * x)
        fixed.append((v["line"], round(need, 1)))
    return 10 ** (g / 20), fixed


def tape_stop(x: np.ndarray, t: float, length: float = STOP_LEN, until: float | None = None) -> np.ndarray:
    """A record-stop at t: the playback speed falls from 1 to nothing over `length` (the pitch dives with it), then
    silence until `until` (or the end)."""
    y = x.copy()
    i0, m = int(t * SR), int(length * SR)
    u = np.arange(m) / m
    pos = i0 + np.cumsum((1 - u) ** 1.6)
    src = np.arange(x.shape[1])
    for c in range(x.shape[0]):
        y[c, i0:i0 + m] = np.interp(pos, src, x[c]) * (1 - u ** 6)
    e = x.shape[1] if until is None else int(until * SR)
    y[:, i0 + m:e] = 0.0
    return y
