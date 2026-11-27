"""Concept D's band bed: one continuous groove under the whole ad (the director, 2026-11-28: "a constant BGM that then
BECOMES the SFX as motifs"), whose hits grow out of it. score_d.py lays the figures (the hits) and calls lay_bed().

The mechanics, all here:
- SECTIONS: the section map, from the clock's marks (section_map()): Thursday night (sparse, building into the title),
  the title (the full groove arrives), the four episodes (each its own drum pattern), the evolution (the chip takes
  over), the proof (quiet), Tuesday, then the stops (To Be Continued, Next time, the end card) and the post-credits.
- The dialogue layer: every 16th-note step inside a line's window (from LINE_PRE before its words to LINE_POST after)
  plays the section's talk pattern (kick and hats, the bass on roots; no crash, no fill, no lead); duck_and_carve()
  then ducks the bed DUCK_DB under every line and carves the voice band (1-4 kHz) out of it, and band_guard() takes
  more off any line still under BAND_MIN dB of clearance in that band.
- Hits grow out of the bed: a figure reserves its instruments for its span (Score.reserve) and the bed plays around
  it; crashes come back in after a stop (Fusion).
- The To Be Continued stop: tape_stop(), a record-stop (the speed falls to nothing over STOP_LEN), not a fade.

HARMONY AND MELODY ARE PLACEHOLDERS in this version (the mechanics stage): CHORDS is a tonic E pedal in every section;
guitar_layer() and melody_layer() lay nothing. The drums and the bass on the chord roots are the placeholder groove.
The song version (the director's J-rock style: the royal-road harmony, the hook on the lead, the vocal parts) is in
progress outside the repo and replaces this module when it lands.
"""
from __future__ import annotations

import numpy as np

from band_d import CR1, CR2, HH, KICK, OH, RIM, SN, T1, T2, T3, T4, db_

RIDE = 51
SR = 48000

LINE_PRE, LINE_POST = .45, .2        # a line's window for the dialogue layer (s before its words, after them)
CRASH_CLEAR = .8                     # no crash this close before a line's window
DUCK_DB = -9.0                       # the bed under every line
DUCK_IN, DUCK_OUT = .12, .35         # its ramps (s): down before the words, back up after them
CARVE = ((1400.0, -4.0, .8), (2800.0, -6.0, .8))   # (Hz, dB, Q): the voice band carved out of the bed under a line
BAND_MIN = 12.0                      # dB the voice band must stand over the music's under every line (the guard aims +1)
STOP_LEN = .42                       # the record-stop's length (s)

# ── harmony: PLACEHOLDER (a tonic pedal), to be replaced by the director's progression ──────────────────────────────
CHORDS = {"night": ["Em"], "theme": ["Em"], "ep1": ["Em"], "ep2": ["Em"], "ep3": ["Em"], "ep4": ["Em"],
          "quiet": ["Em"]}
ROOT = {"Em": 28, "E": 28, "C": 36, "D": 38, "G": 31, "A": 33, "Am": 33, "B": 35, "Bm": 35, "F#": 30, "F#m": 30}


def chord_at(style: str, bar_rel: int) -> str:
    prog = CHORDS.get(style, ["Em"])
    return prog[bar_rel % len(prog)]


def guitar_layer(sc, style, mode, t, step, bar_rel, chord):
    """The guitar's part of the bed (a palm-muted pulse or a clean arpeggio under the lines, the riff between them):
    PLACEHOLDER, held for the director's progression."""
    return


def melody_layer(sc, style, mode, t, step, bar_rel, chord):
    """The recurring theme melody (never under a line): PLACEHOLDER, held for the director's melody direction."""
    return


# ── the groove: 16 steps a bar; full (between lines) and talk (under them) ───────────────────────────────────────────
def _eighths(note, hi, lo):
    return [(s, note, hi if s % 4 == 0 else lo) for s in range(0, 16, 2)]


DRUMS = {
    "night": {"full": [(0, T4, 78), (0, KICK, 66), (8, T4, 72), (14, T3, 60)],
              "talk": [(0, T4, 62)]},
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
            "talk": [(0, KICK, 80), (8, KICK, 74)] + _eighths(HH, 50, 38)},
    "ep4": {"full": [(0, KICK, 112), (3, KICK, 90), (6, KICK, 100), (8, KICK, 108), (11, KICK, 92), (4, SN, 110),
                     (12, SN, 112)] + [(s, HH, 82 if s % 4 == 0 else (66 if s % 2 == 0 else 50)) for s in range(16)],
            "talk": [(0, KICK, 80), (8, KICK, 74)] + _eighths(HH, 50, 38)},
    "quiet": {"full": [(4, RIM, 40), (12, RIM, 42)] + _eighths(HH, 36, 28),
              "talk": _eighths(HH, 28, 22)},
}
# the bass: (step, octave, velocity, length in beats)
BASS = {
    "night": {"full": [(0, 0, 90, 3.9)], "talk": [(0, 0, 78, 3.9)]},
    "theme": {"full": [(s, 12 if s == 14 else 0, 104 if s % 4 == 0 else 92, .45) for s in range(0, 16, 2)],
              "talk": [(s, 0, 78, .9) for s in (0, 4, 8, 12)]},
    "ep1": {"full": [(s, 12 if s == 14 else 0, 104 if s % 4 == 0 else 92, .45) for s in range(0, 16, 2)],
            "talk": [(s, 0, 78, .9) for s in (0, 4, 8, 12)]},
    "ep2": {"full": [(0, 0, 110, 1.4), (6, 0, 96, .9), (10, 0, 100, .9), (14, 12, 90, .45)],
            "talk": [(s, 0, 78, .9) for s in (0, 4, 8, 12)]},
    "ep3": {"full": [(s, 12 if s % 4 == 2 else 0, 100, .4) for s in range(0, 16, 2)],
            "talk": [(s, 0, 78, .9) for s in (0, 4, 8, 12)]},
    "ep4": {"full": [(s, 12 if s in (6, 14) else 0, 106 if s % 4 == 0 else 94, .45) for s in range(0, 16, 2)],
            "talk": [(s, 0, 78, .9) for s in (0, 4, 8, 12)]},
    "quiet": {"full": [(0, 0, 70, 1.9), (8, 0, 66, 1.9)], "talk": [(0, 0, 60, 3.9)]},
}
FILL = [(12, T1, 96), (13, T1, 100), (14, T2, 104), (15, T3, 110)]          # a beat of toms into the next bar


def section_map(mk: dict, h: dict, beat: float) -> list[dict]:
    """The bed's sections, from the clock's marks: (name, from, to, style or None (the bed is off: a figure or a stop),
    energy (scales the velocities), what happens)."""
    s = [("cold open", 0.0, mk["cold_title_out"], None, 0, "the slam figure alone"),
         ("Thursday night", mk["cold_title_out"], h["title_slam"], "night", .8,
          "sparse and dark: floor toms, the low bass; building over its last two bars into the title"),
         ("title", h["title_slam"], h["ep1_slam"], "theme", 1.0, "the full groove arrives with the title's hit"),
         ("EP. 1", h["ep1_slam"], h["ep1_scouter"], "ep1", .92, "groove 1; the scouter grows out of it"),
         ("the scouter and its stop", h["ep1_scouter"], h["qc1_chime"], None, 0,
          "the palm-mutes accelerate into the squeal; the stop under IT'S UNDER TWO!"),
         ("QUEST CLEARED 1", h["qc1_chime"], h["ep2_slam"], "ep2", .85, "the groove restarts under the chime, a fill"),
         ("EP. 2", h["ep2_slam"], h["qc2_chime"], "ep2", .92, "groove 2 (the ride); the fanfare over it"),
         ("QUEST CLEARED 2", h["qc2_chime"], h["ep3_slam"], "ep3", .9, "the chime over the groove, a fill"),
         ("EP. 3", h["ep3_slam"], h["qc3_chime"], "ep3", .95, "groove 3 (four on the floor); Fusion's three stops"),
         ("QUEST CLEARED 3", h["qc3_chime"], h["ep4_slam"], "ep4", .9, "the chime over the groove, a fill"),
         ("EP. 4", h["ep4_slam"], h["ep4_stab"], "ep4", .95, "groove 4 (driving sixteenths); the card's accent"),
         ("the evolution", h["ep4_stab"], mk["proof_in"], None, 0,
          "the card's stab, then the chip takes over; the band crashes back in on the reveal"),
         ("the proof", mk["proof_in"], h["qc4_chime"], "quiet", .6, "the quiet version: the result breathes"),
         ("ALL QUESTS CLEARED", h["qc4_chime"], mk["tue_in"], "theme", 1.0, "back up: the chime, the groove, a fill"),
         ("Tuesday", mk["tue_in"], mk["tue_freeze"], "theme", .92, "the theme groove, to the record-stop on the freeze"),
         ("To Be Continued", mk["tue_freeze"], h["next_chime"], None, 0, "the free-time acoustic phrase alone"),
         ("Next time", h["next_chime"], mk["end_in"], None, 0, "the chime, the bookend's fill and hit"),
         ("end card", mk["end_in"], mk["post_in"], None, 0, "silence"),
         ("post-credits", mk["post_in"], mk["end"] if "end" in mk else 1e9, None, 0,
          "room tone and a tiny chip loop, ducked under the lines")]
    return [{"name": n, "from": round(a, 3), "to": round(b, 3), "style": st, "energy": e, "does": d}
            for n, a, b, st, e, d in s]


def line_windows(voice: list[dict]) -> list[tuple[float, float]]:
    return [(float(v["speech"][0]) - LINE_PRE, float(v["speech"][1]) + LINE_POST) for v in voice]


def lay_bed(sc, sections, voice, t0: float, beat: float) -> None:
    """Lay the groove, 16th by 16th, around the figures' reservations (sc.res: (instruments, from, to, mode)):
    the talk pattern inside a line's window, the full one between; a crash on every fourth bar's downbeat and a tom fill
    at every eighth bar's end, only between lines; a crash where the groove comes back after a stop (sc.crash_back)."""
    step_len = beat / 4
    wins = line_windows(voice)
    starts = [a for a, _ in wins]
    talk = lambda t: any(a <= t < b for a, b in wins)
    near_line = lambda t, d: any(0 <= a - t < d for a in starts)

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
        bar0 = k0 // 16
        last_bar = (k1 - 1) // 16
        for k in range(k0, k1):
            t = t0 + k * step_len
            i, bar = k % 16, k // 16
            bar_rel = bar - bar0
            mode = "talk" if talk(t) else "full"
            if i % 4 == 0:
                sc.modes.append((round(t, 3), mode, st))
            chord = chord_at(st, bar_rel)
            root = ROOT[chord]
            v = lambda x: int(np.clip(x * en, 1, 127))
            build = st == "night" and bar >= last_bar - 1 and b == sec["to"] and sec["name"] == "Thursday night"
            # drums
            dm = reserved("drums", t)
            if dm != "off":
                pat = DRUMS[st]["talk" if (mode == "talk" or dm == "talk") else "full"]
                if build:                                      # into the title: kick eighths rising, a snare roll
                    u = (bar - (last_bar - 1)) * 16 + i
                    pat = [(i, KICK, 70 + u)] if i % 2 == 0 else []
                    if bar == last_bar and i >= 8:
                        pat = pat + [(i, SN, 70 + 3 * (i - 8) + 10 * (i >= 12))]
                    if bar == last_bar and i >= 12:
                        sc.tag(t, "fill")
                for s_, note, vel in pat:
                    if s_ == i:
                        sc.dr.n(t, note, v(vel), .1)
                full_here = mode == "full" and dm is None
                if full_here and i == 0 and en >= .9 and (bar_rel % 4 == 0 or sc.crash_back_due(t)) \
                        and not near_line(t, CRASH_CLEAR):
                    sc.dr.n(t, CR1, v(108), .3)
                    sc.tag(t, "crash")
                if (full_here and bar_rel % 8 == 7 and 12 <= i <= 15 and bar < last_bar and not build
                        and not talk(t0 + (k - i + 16) * step_len) and not near_line(t, beat * 1.2)):
                    for s_, note, vel in FILL:
                        if s_ == i:
                            sc.dr.n(t, note, v(vel), .15)
                    if i == 12:
                        sc.tag(t, "fill")
            # bass
            if reserved("bass", t) is None:
                for s_, octv, vel, ln in BASS[st]["talk" if mode == "talk" else "full"]:
                    if s_ == i:
                        sc.bs.n(t, root + octv, v(vel), ln * beat * .95)
            guitar_layer(sc, st, mode, t, i, bar_rel, chord)
            if mode == "full":
                melody_layer(sc, st, mode, t, i, bar_rel, chord)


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
