"""Concept D's soundtrack, on its final clock (video/ad/d/cues.json): one continuous J-rock anime-opening song played
by the band (bed_d.py) whose motifs are the effects, every musical hit growing out of it at its time; the hook on the
lead guitar; the director's own shouts, chants and whoa-ohs stacked from his takes; under every line the song thins to
its dialogue layer, ducks and opens the voice band; the voices through rough cut 1's chain; the foley on D's cues; one
master.

  runtime/audio/.venv/Scripts/python video/ad/d/audio/score_d.py            (first run: the band renders, a few minutes)
  ... score_d.py --fresh                                                     re-render every instrument
  ... score_d.py --guide        also write the vocal guide (.demo/review/ad/d_audio/vocal_guide.wav and .mp3)

Writes video/ad/d/audio/soundtrack.wav and its stems music.wav + vocals.wav + effects.wav + ambience.wav + voice.wav
(+ sfx.wav = effects + ambience), 48 kHz stereo, the cue sheet's length; the band's own stems (one per instrument, mastered) and
score_d.json (what played, the render report) under .cache/audio/ad_d/ for check_d.py.

- Music (band_d.py: the approved sound sketch's band and chip; bed_d.py: the bed): E minor at 168 BPM on the clock's
  grid (cues.json -> grid). The bed runs from Thursday night to To Be Continued (its sections in bed_d.section_map());
  the hits (cues.json -> hits) are figures that reserve their instruments and grow out of it: the slams out of a fill,
  the chimes over it, the scouter out of its pulse into the stop, the fanfare over it, Fusion as three stops, the card as
  its accent, the evolution as the chip taking over, To Be Continued as a record-stop. The song's harmony, its form
  and the hook are bed_d.py's (the royal road; the final chorus up a whole step). Under every line: the dialogue layer,
  the duck, the voice-band carve and its guard (bed_d.py).
- Vocals (vox_stack()): the director's takes, video/ad/d/takes/vox_<hey|chant|whoa>_<n>.wav, each aligned by its onset
  to its place (sc.vox) and stacked into a crowd (two copies a take, a few cents apart, a little timing spread, panned
  wide); silence while there are none. The part list is VOCALS.md.
- Voices: score_ad.voices() line for line (the film's chain: Supertone Clear on the recorded takes, HP 75 Hz, the match
  EQ toward Barnaby, the de-esser, 2.5:1, every line to -20.5 LUFS, one short room), on D's sources: an ad line is
  processed whole as rough cut 1 processes it, then cut by the ad's segments and D's (lines 1 and 2 are the two sentences
  of ad line 1); "You can do that?" is the film's take; "Four hundred, Martin?" (ElevenLabs) is Barnaby's own. Martin's
  two post-credits lines are slots: silent until video/ad/d/takes/<key>_Martin.wav exists, then picked up here (and by
  layout_d.py) on a re-run; so is the proof's question to Barnaby when the clock has it (its slot's key).
- Foley: foley.render() on D's cues as score_ad does (no derived cues: D lists its hand-back stops itself; presses marked
  press_offscreen are not in the list); Tom's phone buzz (score_ad's design); room tone under the proof and the
  post-credits (D's "room" beds); the night beds on Thursday.
- Master: the film's (score_v2.master: glue, -16 LUFS, a true-peak limiter at -1.8 dBTP). The bed's own duck, carve
  and voice-band guard replace the film's ducking and its broadband 16 dB guard (a bed under the words is the point).
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
D = HERE.parent
ROOT = HERE.parents[3]
FILM_AUDIO = ROOT / "video" / "v2" / "audio"
AD_AUDIO = ROOT / "video" / "ad" / "audio"
sys.path.insert(0, str(FILM_AUDIO))
import score_v2 as S  # noqa: E402  (the film's chain, ducks and master; module state re-pointed below)
sys.path.insert(0, str(AD_AUDIO))
import voices_ad  # noqa: E402  (apply_segments: the ad's cuts)
import foley  # noqa: E402
sys.path.insert(0, str(HERE))
import band_d as B  # noqa: E402
import bed_d  # noqa: E402
from band_d import CR1, CR2, HH, KICK, RIM, SN, T1, T2, T3, T4, KS_HARM, KS_PINCH, KS_PM, KS_SUS  # noqa: E402

cq = S.cq
CUES = json.loads((D / "cues.json").read_text(encoding="utf-8"))
MARK = CUES["marks"]
SR = S.SR
DUR = float(CUES["duration"])
N = int(round(SR * DUR))
CACHE = ROOT / ".cache" / "audio" / "ad_d"
MK = {**MARK, "fade_out": DUR - .5, "end": DUR}                 # the master's end fade: the room tone's last 0.5 s
S.CUES, S.MARK, S.DUR, S.N = CUES, MK, DUR, N
S.MUSIC_CACHE = CACHE / "music"
cq.DUR, cq.N = DUR, N
cq.T = np.arange(N, dtype=np.float64) / SR

GRID = CUES["grid"]
BPM = float(GRID["bpm"])
BEAT = 60 / BPM
BAR = 4 * BEAT
T0 = float(GRID["t0"])
TICK = BEAT / 24                                               # the GBA songs' 24 ticks a quarter, at our tempo
H = {h["hit"]: float(h["t"]) for h in CUES["hits"]}
FX0 = DUR + 1.5                                                # the fx zone: one-shots rendered there, reversed, placed
RDUR = FX0 + 6.0
E5, C5, D5, G5 = [40, 47, 52], [48, 55, 60], [50, 57, 62], [43, 50, 55]
MUSIC_LUFS = -19.0          # the band's level (before the ducks), before the master (each line sits at -20.5)
BLIP_AIR = .3              # the post-credits blip comes at least this long after Martin's last line ends
DRUM_LIMIT = 6.0           # dB off the kit's loudest transients (a fast bus limiter), so the master doesn't flatten
#                             the slams (kick, two crashes and the snare at once)
# To Be Continued, in free time (the sketch's): the transcriptions' nominal quarter; the phrase's offsets from
# tue_phrase in quarters, its notes, velocities and lengths (B4; A4 B4 A4 a sixteenth triplet; G4; F#4; A4 held)
RQ = 60 / 133
_o = [0.0, 1.08, 1.08 + 1 / 6, 1.08 + 2 / 6, 1.58, 2.62, 2.62 + 1.5 * 1.06]
PHRASE = [(_o[0], 71, 90, _o[1]), (_o[1], 69, 84, 1 / 6), (_o[2], 71, 66, 1 / 6), (_o[3], 69, 62, _o[6] - _o[3]),
          (_o[4], 67, 82, _o[5] - _o[4]), (_o[5], 66, 84, 9.0), (_o[6], 69, 90, 8.0)]
# the wordless gaps given a figure of their own (the rest stay silent): see compose()
FIGURES = {"readme_swell": "a reversed crash swells from the quests into the title's hit (the chime's shimmer rings "
                           "under the README)",
           "next_bookend": "the Next-time card's light-novel title gets the cold open's slam again: a fill into the "
                           "power-chord hit and two stabs, cut dead into the end card's silence"}


def bar_line_after(t: float) -> float:
    return T0 + BAR * np.ceil((t - T0) / BAR - 1e-6)


# ── the score ───────────────────────────────────────────────────────────────────────────────────────────────────────
class Score:
    def __init__(self):
        self.dr, self.gt, self.cl = B.Part("drums", 1), B.Part("gtr", 2), B.Part("clean", 3)
        self.bs, self.ac = B.Part("bass", 4, transpose=12), B.Part("acoustic", 5)   # MODO plays E1 on MIDI 40
        self.rh, self.arp, self.ld = B.Part("rhythm", 6), B.Part("arp", 7), B.Part("lead", 8)
        self.rh_ks = None                                      # the rhythm guitar's articulation now
        self.chords: dict = {}                                 # bar: chord, the figures' harmony over the sections'
        self.chorus: set = set()                               # chorus bars (power chords with 9ths, the drive)
        self.build: set = set()                                # build bars (the snare climbs)
        self.hooks: list = []                                  # (where, the hook's notes) for score_d.json
        self.vox: list = []                                    # (part, place, the entries) for the vocals and the guide
        self.whoa: list = []                                   # the whoa-ohs' melody (time, MIDI, length)
        self.sections: list = []
        self.chip: list = []
        self.win: dict[str, list] = {}                         # stem: [(from, to, fade out)]
        self.rev: list = []                                    # (fx-zone source, its length, where its peak lands)
        self.played: list = []                                 # (time, figure) for score_d.json
        self.moved: dict = {}                                  # hit: the time it plays, where not the cue sheet's
        self.res: list = []                                    # the figures' reservations: (instruments, from, to, mode)
        self.tags: list = []                                   # (time, crash | fill | lead) onsets, for check_d.py
        self.modes: list = []                                  # (time, full | talk, style) every beat of the bed
        self.crash_back: list = []                             # where the groove comes back with a crash
        self.off: list = []                                    # the bed's stops: (from, to, fade) on drums, guitar, bass
        self.bookend_from = None

    def reserve(self, insts, a, b, mode="off"):
        self.res.append((set(insts), a, b, mode))

    def tag(self, t, kind):
        self.tags.append((round(float(t), 3), kind))

    def crash_back_due(self, t):
        for cb in self.crash_back:
            if abs(t - cb) < 1e-3:
                return True
        return False

    def C(self, ch, t, m, d, v, **o):
        self.chip.append((ch, t, m, d, v, o))

    def w(self, stems, a, b, fo=.3):
        for s in stems:
            self.win.setdefault(s, []).append((a, b, fo))

    # figures (the sketch's)
    def hit(self, t, chord=None, ring=None, crashes=(CR1, CR2), snare=SN, bass=28, vel=124):
        dr, gt, bs = self.dr, self.gt, self.bs
        for x, v in [(KICK, 127)] + [(c, 124 - 6 * i) for i, c in enumerate(crashes)] + ([(snare, 118)] if snare else []):
            dr.n(t, x, v, .3, hum=.002)
        gt.ks(t, KS_SUS)
        gt.chord(t, chord or E5 + [59], vel, ring or BAR)
        bs.n(t, bass, 122, (ring or BAR) * .95, hum=0)

    def chime(self, t, second=True, dur=3.0):
        self.cl.ks(t, KS_HARM)
        self.cl.n(t, 64, 112, dur * BEAT, hum=0)               # E5 (pressed E4: the harmonic sounds an octave up)
        if second:
            self.cl.n(t + BEAT, 71, 118, (dur - .5) * BEAT, hum=0)   # B5

    def fill_beat(self, t_end):
        for i, x in enumerate((SN, SN, T1, T2)):
            self.dr.n(t_end - BEAT + i * BEAT / 4, x, 88 + 8 * i, .1)
        self.tag(t_end - BEAT, "fill")
        self.reserve(["drums"], t_end - BEAT, t_end)


def compose() -> Score:
    sc = Score()
    dr, gt, cl, bs, ac, C = sc.dr, sc.gt, sc.cl, sc.bs, sc.ac, sc.C
    P9, PW = bed_d.POWER9, bed_d.POWER
    bed_inst = ["drums", "bass", "rhythm", "arp"]
    sc.arp.ks(.1, KS_SUS)

    def bar_no(t):                                             # the bar a time falls in (the cue sheet's times are
        return int(np.floor((t - T0) / BAR + .002))           # rounded to the ms: a hit on a bar line may read early)

    sc.sections = bed_d.section_map(MARK, H)

    # the intro hook (the cold open): the fill, the slam on C (the last word lands), two stabs; the hook on the lead
    # over C-D-Bm from the slam to the cut
    f, sl, s1, s2, cut = H["cold_fill"], H["cold_slam"], H["cold_stab1"], H["cold_stab2"], MARK["cold_title_out"]
    for i in range(8):
        dr.n(f + i * BEAT / 4, SN, 58 + 6 * i, .1)
    for i, tom in enumerate([T1, T1, T2, T2, T3, T3, T4, T4]):
        dr.n(f + (2 + i / 4) * BEAT, tom, 100 + 2 * i, .2)
    for b, v in ((2, 100), (3, 105), (3.5, 110)):
        dr.n(f + b * BEAT, KICK, v, .1)
    sc.tag(f, "fill")
    bs.n(f + 3.5 * BEAT, 35, 100, .45 * BEAT)
    sc.hit(sl, P9["C"] + [64], 2.0 * BEAT, crashes=(CR1, CR2), snare=RIM, bass=36)
    for s in (s1, s2):
        dr.n(s, KICK, 118, .1)
        dr.n(s, SN, 114, .1)
    dr.n(s1, CR2, 100, .2)
    gt.chord(s1, P9["C"], 118, .4 * BEAT)
    gt.chord(s2, P9["C"], 122, .9 * BEAT)
    bs.n(s1, 36, 115, .4 * BEAT)
    bs.n(s2, 36, 118, .9 * BEAT)
    b1 = bar_no(sl)
    sc.chords.update({b1: "C", b1 + 1: "D", b1 + 2: "Bm"})
    sc.chorus.update({b1, b1 + 1, b1 + 2})
    sc.reserve(bed_inst, sl, sl + BAR)                          # bar 1 is the slam's
    hk = bed_d.lay_hook(sc, sl, [1, 2, 3], BEAT, cut=cut)
    sc.hooks.append(("intro hook", hk))
    sc.played.append((f, "the intro hook: the fill, the slam on C, two stabs, the hook over C-D-Bm to the cut"))

    # Thursday night: the quiet first verse (Em-C-G-D) under the System chime and the quests' chime; a C-D build into
    # the title; a reversed crash swells into its hit
    t = H["summon_chime"]
    sc.chime(t)
    sc.w(["clean"], t - .05, t + 3 * BEAT, .4)
    t = H["quest_chime"]
    sc.chime(t, dur=4.0)
    sc.w(["clean"], t - .05, H["title_slam"] + .1, 1.0)
    cb = bar_line_after(H["title_slam"] - 1e-3)               # the chorus's downbeat: the slam's bar line, or the
    tt = bar_no(cb + 1e-3)                                     # next one when the slam lands on a beat (a push)
    sc.chords.update({tt - 2: "C", tt - 1: "D"})
    sc.build.update({tt - 2, tt - 1})
    sc.rev.append(("crash", 2 * BEAT, H["title_slam"]))
    sc.w(["reversed"], H["title_slam"] - 2 * BEAT - .05, H["title_slam"] + .03, .03)
    sc.played += [(H["summon_chime"], "the System chime over the quiet verse"), (t, "the quests' chime"),
                  (H["title_slam"] - 2 * BAR, "the build (C-D) into the title, a reversed crash")]

    # the title: the first chorus. The band arrives on C (one crash, the harmonics E5 and B5 together in the shimmer)
    # and BAR-NA-BY! starts on the hit; when the slam lands on a beat it is a push: the hit anticipates the chorus,
    # whose downbeat (the next bar line) the hook starts on
    t, nxt = H["title_slam"], H["ep1_slam"]
    sc.hit(t, P9["C"] + [64], max(BAR, cb - t + BAR), crashes=(CR1,), snare=None, bass=36)
    sc.reserve(bed_inst, t, max(t + BEAT, cb))
    cl.n(t, 64, 108, nxt - t - .3, hum=0)
    cl.n(t + .02, 71, 110, nxt - t - .3, hum=0)
    sc.w(["clean"], t - .05, nxt, .5)
    sc.chords.update({tt: "C", tt + 1: "D", tt + 2: "Bm", tt + 3: "Em"})
    sc.chorus.update({tt, tt + 1, tt + 2, tt + 3})
    hk = bed_d.lay_hook(sc, cb, [1, 2, 3, 4], BEAT)
    sc.hooks.append(("first chorus", hk))
    sc.vox.append(("chant", t, [t, t + BEAT, t + 2 * BEAT]))
    sc.played.append((t, "the first chorus: C-D-Bm-Em, the hook, BAR-NA-BY!"
                      + (f" (the hit a {round((cb - t) / BEAT)}-beat push before its downbeat)" if cb - t > .01 else "")))

    # QUEST CLEARED: the chime over the groove, a one-beat fill into the next slam (the slams: after the card, below)
    for k in (1, 2, 3):
        t, slam = H[f"qc{k}_chime"], H[f"ep{k + 1}_slam"]
        sc.chime(t, dur=2.5)
        sc.fill_beat(slam)
        sc.w(["clean"], t - .05, slam + .6, .5)
        sc.played.append((t, f"QUEST CLEARED {k}: the chime over the groove, a fill into EP. {k + 1}"))
    for b in range(bar_no(H["qc1_chime"]), bar_no(H["ep2_slam"] - .05) + 1):
        sc.chords[b] = "D"                                     # the restart under QUEST CLEARED 1: V into EP. 2

    # the scouter: the palm-mutes accelerate (quarters, then sixteenths climbing E to B) into the squeal; the stop
    q, s16, sq = H["ep1_scouter"], H["ep1_scouter_16ths"], H["ep1_squeal"]
    gt.ks(q, KS_PM)
    for i in range(4):
        t = q + i * BEAT
        gt.chord(t, [40, 47], 100, .85 * BEAT, spread=.003)
        bs.n(t, 28, 100, .7 * BEAT)
        dr.n(t, KICK, 104 if i == 0 else 96, .1)
    for i in range(16):
        t = s16 + i * BEAT / 4
        r = 40 + i // 2
        gt.chord(t, [r, r + 7], 108, .8 * BEAT / 4, spread=.003)
        bs.n(t, 28 + i // 2, 108, .7 * BEAT / 4)
        dr.n(t, KICK, 104 + (8 if i % 4 == 0 else 0), .1)
    for e in range(16):
        dr.n(q + e * BEAT / 2, HH, 70 + 6 * (e % 2 == 0), .05)
    for t in (q + BEAT, q + 3 * BEAT, s16 + BEAT):
        dr.n(t, SN, 110, .1)
    for i in range(4):
        dr.n(s16 + (3 + i / 4) * BEAT, SN, 96 + 8 * i, .08)
    sc.tag(s16 + 3 * BEAT, "fill")
    # the squeal lands with "UNDER TWO!" (ep1_punchline): up a tone, a shake, a dive, all in its beat; then the joke
    # stop, one beat of nothing inside the groove; then the groove picks up into QUEST CLEARED 1 (a crash back in)
    sl_ = BEAT * .95
    gt.ks(sq, KS_PINCH)
    gt.n(sq, 64, 127, sl_, hum=0)
    sc.tag(sq, "lead")
    gt.bend(sq - .05, 0)
    gt.bend(sq + .01, 0)
    for k in range(1, 7):
        gt.bend(sq + .01 + k * .01, 2 * k / 6)
    vt = np.arange(sq + .08, sq + sl_ - .12, .01)
    for t in vt:
        gt.bend(t, 2 + .45 * np.sin(2 * np.pi * 7.0 * (t - vt[0])))
    for k in range(10):
        gt.bend(sq + sl_ - .12 + k * .012, 2 - 11 * (k + 1) / 10)
    gt.bend(sq + sl_ + .06, 0)
    bs.n(sq, 28, 122, sl_)
    for x, v in ((KICK, 127), (CR1, 122), (CR2, 116), (SN, 118)):
        dr.n(sq, x, v, .3, hum=.002)
    sc.off.append((sq + BEAT - .01, sq + 2 * BEAT - .01, .03))     # the stop: one beat
    sc.crash_back.append(round(sq + 2 * BEAT, 6))
    sc.played += [(q, "the scouter: the pulse in quarters"), (s16, "sixteenths climbing"),
                  (sq, "the squeal on UNDER TWO!"), (sq + BEAT, "the joke stop: one beat"),
                  (sq + 2 * BEAT, "the groove picks up into QUEST CLEARED 1")]

    # EP. 2's key click (ep2_hold): an accent on the click (no crash: it lands on the end of Martin's words), the
    # groove stopped for the held beat while the stab rings: a hit-stop
    if "ep2_hold" in MARK:
        kt = MARK["ep2_key_click"]
        hold_end = kt + .4
        ch = bed_d.chord_for_bar(sc, sc.sections, bar_no(kt), T0, BEAT)
        dr.n(kt, KICK, 118, .1, hum=0)
        dr.n(kt, SN, 108, .1, hum=0)
        gt.ks(kt, KS_SUS)
        gt.chord(kt, P9[ch], 114, hold_end - kt + .1)
        bs.n(kt, bed_d.ROOT[ch], 112, hold_end - kt)
        sc.reserve(bed_inst, kt - .01, hold_end)
        sc.played.append((kt, f"EP. 2's key click: the hit-stop on {ch} through the held beat"))

    # EP. 2: an Am-D build into the fanfare (G); the A-button blip; the move-learned fanfare over the groove's kick and
    # hats, its own guitar (octaves) and bass
    blip = H["ep2_blip"]
    fb2 = bar_no(H["ep2_fanfare"])                            # the fanfare's bar
    sc.chords.update({fb2 - 2: "Am", fb2 - 1: "D", fb2: "G", fb2 + 1: "G"})
    sc.build.update({fb2 - 2, fb2 - 1})
    sc_blip(sc, blip)
    f1 = H["ep2_fanfare"] - 8 * TICK
    for tk in (8, 16, 24):
        C("p1", f1 + tk * TICK, 79, 4 * TICK, 100, duty=.25)
        C("wave", f1 + tk * TICK, 71, 4 * TICK, 68)
    C("p1", f1 + 32 * TICK, 86, 40 * TICK, 100, duty=.25, vib=(10 * TICK, 6.0, .25))
    for tk in (8, 16, 24, 32):
        sc.tag(f1 + tk * TICK, "lead")
    C("wave", f1 + 32 * TICK, 79, 40 * TICK, 68, vib=(10 * TICK, 6.0, .25))
    for k in range(6):
        C("p2", f1 + (8 + 4 * k) * TICK, 74, 4 * TICK, 48 if k % 2 == 0 else 20, duty=.125)
    C("p2", f1 + 32 * TICK, 83, 40 * TICK, 48, duty=.125, vib=(10 * TICK, 6.0, .25), fade=(13 * TICK, 15 * TICK))
    gt.ks(f1 + 8 * TICK, KS_SUS)
    for tk in (8, 16, 24):
        gt.chord(f1 + tk * TICK, [55, 67], 112, 3.5 * TICK, spread=.002, hum=.001)
        dr.n(f1 + tk * TICK, SN, 72 + tk, .05, hum=.001)
        bs.n(f1 + tk * TICK, 35, 105, 3.5 * TICK, hum=.001)
    gt.chord(f1 + 32 * TICK, [62, 74], 120, 1.5 * BEAT, spread=.002, hum=.001)
    bs.n(f1 + 32 * TICK, 31, 118, 1.5 * BEAT, hum=.001)
    for x, v in ((KICK, 124), (CR1, 112)):
        dr.n(f1 + 32 * TICK, x, v, .3, hum=.001)
    fend = f1 + 32 * TICK + 1.5 * BEAT
    sc.w(["chip"], blip - .05, fend + .5, .5)
    sc.reserve(["drums"], blip - .02, fend, "talk")
    sc.reserve(["bass", "rhythm", "arp"], blip - .02, fend)
    sc.played += [(blip - 2 * BAR, "EP. 2: the Am-D build"), (blip, "the blip"),
                  (H["ep2_fanfare"], "the move-learned fanfare over the groove (G)")]

    # EP. 3: Fusion: FU (kick and a held low E), SION (D5), HA! on the chorus's C: the band, two crashes, Hey!, the
    # slide, the hook's first bar; the groove crashes back in; a C-D build into EP. 4
    fu, si, ha = H["ep3_fu"], H["ep3_sion"], H["ep3_ha"]
    cd3 = bar_line_after(ha - 1e-3)                            # the chorus's downbeat: HA!'s bar line, or the next one
    hb3 = bar_no(cd3 + 1e-3)                                   # when HA! lands on a beat (a push into it)
    sc.chords.update({hb3 - 1: "D", hb3: "C", hb3 + 1: "D", hb3 + 2: "Bm", hb3 + 3: "Em"})
    sc.chorus.add(hb3)
    dr.n(fu, KICK, 127, .2, hum=0)
    bs.n(fu, 28, 124, 1.9 * BEAT, hum=0)
    gt.ks(si, KS_SUS)
    gt.chord(si, PW["D"], 122, 1.85 * BEAT)
    bs.n(si, 38, 110, 1.85 * BEAT, hum=0)
    for x, v in ((KICK, 127), (SN, 122), (CR1, 126), (CR2, 120), (T4, 110)):
        dr.n(ha, x, v, .3, hum=.002)
    gt.chord(ha, P9["C"] + [64], 126, 1.85 * BEAT)
    bs.n(ha, 36, 126, 1.0 * BEAT, hum=0)
    back = cd3 if cd3 - ha > .01 else ha + 2 * BEAT           # where the groove crashes back in
    gt.bend(ha - .05, 0)
    for k in range(40):                                        # the slide down, into the groove's return
        u = (k + 1) / 40
        gt.bend(ha + .35 * (back - ha) + u * .6 * (back - ha), -12 * u ** 1.6)
    gt.bend(back + .02, 0)
    sc.reserve(bed_inst, fu - .01, back)
    sc.crash_back.append(round(back, 6))
    tom_line = min(float(v["speech"][0]) for v in CUES["voice"] if float(v["speech"][0]) > ha)
    hk = bed_d.lay_hook(sc, cd3, [1, 2], BEAT, cut=tom_line - bed_d.LINE_PRE)
    sc.hooks.append(("Fusion's HA! (chorus)", hk))
    sc.vox.append(("haaah", ha, [ha]))                        # his long HAAAH, solo (the director's take)
    e4 = bar_no(H["ep4_slam"])
    sc.chords.update({e4 - 2: "C", e4 - 1: "D"})
    sc.build.update({e4 - 2, e4 - 1})
    sc.played += [(fu, "FU: the groove stops dead"), (si, "SION (D5)"), (ha, "HA! on the chorus's C, Hey!, the hook"),
                  (back, "the groove crashes back in on the chorus, the hook"),
                  (H["ep4_slam"] - 2 * BAR, "the C-D build into EP. 4")]

    # EP. 4: the card: a reversed crash over the groove into the click; the stab is the groove's accent, then C5, D5
    # held (IV to V of the evolution's G)
    sw, ck = H["ep4_swell"], H["ep4_stab"]
    dr.n(FX0, CR1, 124, .5, hum=0)
    sc.rev.append(("crash", ck - sw, ck))
    sc.w(["reversed"], sw - .05, ck + .03, .03)
    for x, v in ((KICK, 127), (CR1, 124), (SN, 118)):
        dr.n(ck, x, v, .3, hum=.002)
    gt.ks(ck, KS_SUS)
    gt.chord(ck, P9["Em"] + [52], 124, .9 * BEAT)
    bs.n(ck, 28, 124, .9 * BEAT)
    ev = MARK.get("evo_in", H["evo_start"])
    for b, ch, root in ((1, PW["C"], 36), (1.5, PW["D"], 38)):
        ln = .45 * BEAT if b == 1 else ev - (ck + b * BEAT) - .05   # the D5 holds through the activation
        gt.chord(ck + b * BEAT, ch, 120, ln)
        bs.n(ck + b * BEAT, root, 118, ln)
        dr.n(ck + b * BEAT, KICK, 120, .1)
        dr.n(ck + b * BEAT, SN, 114, .1)
    dr.n(ck + 1.5 * BEAT, CR2, 110, .3)
    r0 = bar_line_after(ev - BAR - .01)                        # a soft snare roll rising into the evolution
    k = 0
    while r0 + k * BEAT / 4 < ev - .02:
        if r0 + k * BEAT / 4 > ck + 2 * BEAT:
            dr.n(r0 + k * BEAT / 4, SN, int(36 + 50 * k * BEAT / 4 / max(ev - r0, .1)), .06)
        k += 1
    sc.played += [(sw, "the card's swell over the groove"), (ck, "the stab on the click: the groove's accent"),
                  (ck + 1.5 * BEAT, "C5, then D5 held through the activation, a soft roll into the evolution")]

    # EP. 1-4 slams: the power-chord hit (on the chord of the bar it lands in: E unless a chorus or a build holds it)
    # out of a fill, the groove going on after it; "Hey!"
    for k in (1, 2, 3, 4):
        t = H[f"ep{k}_slam"]
        nb = bar_line_after(t - 1e-3)                          # on a beat, the slam is a push into the next bar
        push = nb - t > .01
        ch = bed_d.chord_for_bar(sc, sc.sections, bar_no(nb + 1e-3) if push else bar_no(t), T0, BEAT)
        sc.hit(t, P9[ch] + [P9[ch][0] + 12], (nb - t) + BEAT if push else BAR, bass=bed_d.ROOT[ch])
        sc.reserve(bed_inst, t, nb if push else t + BEAT)
        if k == 1:
            sc.fill_beat(t)
        sc.vox.append(("hey", t, [t]))
        sc.played.append((t, f"EP. {k} slam out of a fill on {ch}, Hey!"
                          + (f" (a {round((nb - t) / BEAT)}-beat push into its bar)" if push else "")))

    # the evolution (Gen 3 MUS_EVOLUTION_INTRO, MUS_EVOLUTION, MUS_EVOLVED; in G): the chip takes over; the band on the
    # reveal (Hey!); the fanfare; on the hold the chip re-strikes the last chord and the lead sings the hook's bright
    # last bar to the cut
    e0 = H["evo_start"]
    for k in range(4):
        C("p1", e0 + 6 * k * TICK, 79 if k % 2 == 0 else 74, 6 * TICK, 96, duty=.5)
        C("p2", e0 + (6 + 6 * k) * TICK, 79 if k % 2 == 0 else 74, 6 * TICK, 80, duty=.25)
    C("wave", e0, 59, 48 * TICK, 90)
    lp = H["evo_loop"]
    for qn in range(8):
        top, mid, bass, d = (69, 59, 38, 24) if qn == 7 else ((67, 57, 36, 6) if qn % 2 == 0 else (67, 59, 38, 6))
        C("p1", lp + 24 * qn * TICK, top, d * TICK, 100, duty=.5)
        C("p2", lp + 24 * qn * TICK, mid, d * TICK, 90, duty=.25)
        C("wave", lp + 24 * qn * TICK, bass, d * TICK, 110)
    for qn in range(6):
        C("noise", lp + 24 * qn * TICK, 0, 6 * TICK, 90)
    for k in range(16):
        C("noise", lp + (144 + 3 * k) * TICK, 0, 3 * TICK, 60 + 3 * k)
    ar = H["evo_arpeggio"]
    for qn in range(4):
        top, mid = (67, 57) if qn % 2 == 0 else (67, 59)
        C("p1", ar + 24 * qn * TICK, top, 6 * TICK, 100, duty=.5)
        C("p2", ar + 24 * qn * TICK, mid, 6 * TICK, 90, duty=.25)
        for tk, m in ([(0, 48), (12, 36), (18, 43)] if qn % 2 == 0 else [(0, 50), (12, 38), (18, 43)]):
            C("wave", ar + (24 * qn + tk) * TICK, m, 3 * TICK, 110)
    for k in range(8):
        C("noise", ar + 6 * k * TICK, 0, 6 * TICK, 80 + 2 * k)
    for k in range(16):
        C("noise", ar + (48 + 3 * k) * TICK, 0, 3 * TICK, 90 + 2 * k)
    C("noise", MARK["evo_flash"], 0, .12, 127, clock=20000.0)
    rv = H["evo_reveal"]
    for x, v in ((KICK, 127), (CR1, 126), (CR2, 122), (SN, 120)):
        dr.n(rv, x, v, .3, hum=.002)
    gt.ks(rv, KS_SUS)
    gt.chord(rv, G5 + [59], 124, 1.0 * BEAT)
    bs.n(rv, 38, 122, .45 * BEAT)
    lead = [(12, 83, 22), (36, 79, 22), (60, 74, 40), (108, 84, 4), (116, 84, 4), (124, 84, 4), (132, 81, 4),
            (140, 81, 4), (148, 84, 4), (156, 83, 48)]
    harm = [(12, 74, 22), (36, 71, 22), (60, 67, 16), (76, 62, 6), (84, 59, 6), (92, 67, 6), (100, 71, 6),
            (108, 77, 4), (116, 77, 4), (124, 77, 4), (132, 77, 4), (140, 77, 4), (148, 81, 4), (156, 79, 48)]
    arpg = [(12, 79), (20, 74), (28, 71), (36, 79), (44, 74), (52, 71), (60, 74), (68, 71), (76, 67), (84, 71),
            (92, 67), (100, 62), (108, 60), (116, 57), (124, 53), (132, 48), (140, 57), (148, 60)]
    bassl = [(12, 38, 12), (36, 38, 12), (60, 38, 12), (84, 35, 8), (92, 38, 8), (100, 43, 8), (108, 45, 16),
             (132, 48, 16), (156, 47, 40)]
    perc = [12, 36, 44, 52, 60, 76, 84, 92, 100, 108, 124, 132, 140, 144, 148, 152, 156]
    hold, out = MARK["evo_hold"], MARK["evo_out"]
    last = rv + 156 * TICK
    for tk, m, d in lead:
        C("p1", rv + tk * TICK, m, d * TICK, 100, duty=.25, vib=(10 * TICK, 6.0, .2) if d >= 40 else None)
        sc.tag(rv + tk * TICK, "lead")
    for tk, m in arpg:
        C("p2", rv + tk * TICK, m, 8 * TICK, 70, duty=.125)
    C("p2", last, 62, 48 * TICK, 70, duty=.125)
    for tk, m, d in bassl:
        C("wave", rv + tk * TICK, m, d * TICK, 110)
    for tk in perc:
        C("noise", rv + tk * TICK, 0, 4 * TICK, 70)
    k = 0
    while hold + k * BEAT < out - .15:
        t = hold + k * BEAT
        v = 96 * .8 ** k
        C("p1", t, 83, .92 * BEAT, v * .8, duty=.25, vib=(.05, 6.0, .2))
        C("p2", t, 79, .92 * BEAT, v * .7, duty=.125)
        C("wave", t, 47, .92 * BEAT, v)
        k += 1
    for tk, m, d in lead:
        gt.n(rv + tk * TICK, m - 12, 118, (hold - last) if tk == 156 else max(d, 4) * TICK * .95, hum=.002)
    for tk, m, d in harm:
        gt.n(rv + tk * TICK, m - 12, 108, (out - .1 - last) if tk == 156 else max(d, 4) * TICK * .95, hum=.002)
    for tk, m, d in bassl:
        bs.n(rv + tk * TICK, m, 112, (out - .1 - last) if tk == 156 else d * TICK * .95, hum=.002)
    for tk in perc:
        dr.n(rv + tk * TICK, SN, 84 + (tk % 24 == 12) * 16, .05, hum=.002)
    for tk in (12, 60, 108):
        dr.n(rv + tk * TICK, KICK, 112, .1, hum=.002)
    for x, v in ((KICK, 124), (CR1, 116), (CR2, 110)):
        dr.n(last, x, v, .3, hum=.002)
    hk = bed_d.lay_hook(sc, hold - 0 * BEAT, ["4g"], BEAT, hold_to=out - .12)
    sc.hooks.append(("the evolution's reveal (chorus): the bright last bar on the hold", hk))
    sc.off.append((e0 + .3, rv - .02, .3))
    sc.w(["chip"], e0 - .05, out, .3)
    sc.played += [(e0, "evolution intro (the chip takes over)"), (lp, "the evolution loop"), (ar, "the arpeggio bar"),
                  (rv, "the reveal: the band crashes in, Hey!"), (H["evo_fanfare"], "the evolved fanfare"),
                  (hold, f"the hold: the chip re-strikes G {k} times, the lead sings the hook's bright last bar")]

    # ALL QUESTS CLEARED: the final chorus. The chime over the groove and a fill; the key change up a whole step on the
    # next bar line (A major: D-E, then F#m-D-A-E under the words, then C#m-A): BAR-NA-BY!, the hook's first two bars
    # (to Priya's words); after "Guilty." its last two (the bright ending) with the whoa-ohs, held into the record-stop
    t = H["qc4_chime"]
    sc.chime(t, dur=2.5)
    sc.w(["clean"], t - .05, MARK["qc4_out"] + .8, .7)
    kc = bar_line_after(t + 1.5 * BEAT)                         # the chime rings over the groove first
    sc.fill_beat(kc)
    b0 = bar_no(kc)
    sc.chords.update({b0: "D", b0 + 1: "E", b0 + 2: "F#m", b0 + 3: "D", b0 + 4: "A", b0 + 5: "E", b0 + 6: "C#m",
                      b0 + 7: "A", b0 + 8: "A"})
    sc.chorus.update({b0, b0 + 1, b0 + 6, b0 + 7, b0 + 8})
    priya = min(float(v["speech"][0]) for v in CUES["voice"] if float(v["speech"][0]) > kc)
    hk = bed_d.lay_hook(sc, kc, [1, 2], BEAT, transpose=2, cut=priya - bed_d.LINE_PRE)
    sc.hooks.append(("ALL QUESTS CLEARED: the final chorus, up a whole step (bars 1-2)", hk))
    sc.vox.append(("chant", kc, [kc, kc + BEAT, kc + 2 * BEAT]))
    w0, freeze = kc + 6 * BAR, MARK["tue_freeze"]
    hk = bed_d.lay_hook(sc, w0, [3, "4g"], BEAT, transpose=2, hold_to=freeze + bed_d.STOP_LEN)
    sc.hooks.append(("the final chorus (bars 3-4, the bright end) into the record-stop", hk))
    sc.vox.append(("whoa", w0, [n[0] for n in hk]))
    sc.whoa = [(t_, n - 12, d) for t_, n, d in hk]                # the whoa-ohs: the hook an octave down
    sc.played += [(t, "ALL QUESTS CLEARED: the chime over the groove, a fill"),
                  (kc, "the key change up a whole step (A major), BAR-NA-BY!, the hook"),
                  (w0, "the hook's last two bars, the whoa-ohs, into the record-stop")]

    # To Be Continued: the record-stop on the freeze (music()), then the free-time cue alone: the reversed Em swell
    # under the chorus's last bars, the harmonics, the phrase, A4 held, fading under the next card
    sw0, h0, p0, a4 = MARK["tue_tbc"], MARK["tue_freeze"], MARK["tue_phrase"], MARK["tue_held"]
    tb_ = CUES["beats"]["tbc"]
    ac.chord(FX0, [40, 47, 52, 55, 59, 64], 100, 5.0, spread=.02, hum=0)
    bs.n(FX0, 40, 100, 5.0, hum=0)
    sc.rev.append(("swell", h0 - sw0, h0))
    cl.ks(h0, KS_HARM)
    brush = 240 / 960 * RQ
    nxt = H["next_chime"]
    ends = {55: nxt - .05, 59: p0 + _o[4] * RQ, 64: p0}
    for i, m in enumerate((55, 59, 64)):
        cl.n(h0 + i * brush / 2, m, 100, ends[m] - (h0 + i * brush / 2), hum=0)
    for o, m, v, d in PHRASE:
        ac.n(p0 + o * RQ, m, v, d * RQ, hum=0)
    fade0, silent = sw0 + tb_["fade"], sw0 + tb_["silent"]
    sc.w(["reversed"], sw0 - .05, h0 + .03, .03)
    sc.w(["acoustic"], p0 - .05, silent, silent - fade0)
    sc.w(["clean"], h0 - .05, nxt, .05)
    sc.played += [(sw0, "the reversed swell under the chorus's end"), (h0, "the record-stop; the harmonics"),
                  (p0, "the phrase"), (a4, "A4 held"), (fade0, "fading under the next card")]

    # Next time: the chime; the bookend back in the original key: the fill, the hit on G, the hook's bright last bar,
    # two stabs, cut dead into the end card's silence
    t = nxt
    sc.chime(t)
    sc.w(["clean"], t - .05, t + 3 * BEAT, .5)
    endc = MARK["end_in"]
    fb = bar_line_after(t + 1.2)                              # the fill may start under the A4's last fade
    hb = fb + BAR
    sc.bookend_from = fb if hb + 3 * BEAT + .15 < endc else endc
    if hb + 3 * BEAT + .15 < endc:
        for i in range(8):
            dr.n(fb + i * BEAT / 4, SN, 58 + 6 * i, .1)
        for i, tom in enumerate([T1, T1, T2, T2, T3, T3, T4, T4]):
            dr.n(fb + (2 + i / 4) * BEAT, tom, 100 + 2 * i, .2)
        for b, v in ((2, 100), (3, 105), (3.5, 110)):
            dr.n(fb + b * BEAT, KICK, v, .1)
        sc.tag(fb, "fill")
        sc.hit(hb, P9["G"] + [55], 2.0 * BEAT, crashes=(CR1, CR2), snare=RIM, bass=31)
        for b in (2, 3):
            dr.n(hb + b * BEAT, KICK, 118, .1)
            dr.n(hb + b * BEAT, SN, 114, .1)
        gt.chord(hb + 2 * BEAT, P9["G"], 118, .4 * BEAT)
        gt.chord(hb + 3 * BEAT, P9["G"], 122, endc - hb - 3 * BEAT + .2)
        bs.n(hb + 2 * BEAT, 31, 115, .4 * BEAT)
        bs.n(hb + 3 * BEAT, 31, 118, endc - hb - 3 * BEAT + .2)
        hk = bed_d.lay_hook(sc, hb, ["4g"], BEAT, cut=endc)
        sc.hooks.append(("Next time's bookend: the hook's last bar, in the original key", hk))
        sc.played += [(t, "next chime"), (fb, "the bookend's fill"), (hb, "the hit on G, the hook's last bar"),
                      (endc, "cut into the end card's silence")]
    else:
        sc.played.append((t, "next chime (no room for the bookend)"))

    # the end card: it opens on the mark in silence; after about a second the hook returns softly on the clean guitar
    # (C-D, then the bright G), the arpeggio and a light bass under it, and rings out by the end. (Revision 2 cut the
    # post-credits; if a clock still has them, their blip and chip loop are laid below.)
    endc = MARK["end_in"]
    eh = bar_line_after(endc + .75)
    end = MARK.get("end", DUR)
    hook_end = []
    if eh + 2 * BAR < end:
        laid = bed_d.lay_hook(sc, eh, [1, 2, "4g"], BEAT, hold_to=end - .05, vel=74, part=sc.arp)
        hook_end = laid
        for j, ch in enumerate(["C", "D", "G"]):
            t0 = eh + j * BAR
            last = j == 2
            for i in range(8 if not last else 4):
                sc.arp.n(t0 + i * BEAT / 2, bed_d.ARP[ch][bed_d.ARP_ORDER[i] % 4], 44,
                         (end - .05 - (t0 + i * BEAT / 2)) if last and i == 3 else .9 * BEAT, hum=.003)
            bs.n(t0, bed_d.ROOT[ch], 62, (end - .05 - t0) if last else BAR * .95, hum=0)
        sc.off.append((endc, eh - .02, .06))                    # the card's first second: silence
        sc.hooks.append(("the end card: the hook on the clean guitar, ringing out", hook_end))
        sc.played += [(endc, "the end card opens in silence"),
                      (eh, "the hook returns softly on the clean guitar (C-D-G), the arpeggio, a light bass")]
    else:
        sc.off.append((endc, DUR + 1, .06))
    if "post_in" in MARK and "post_blip" in H:
        last_line = max(float(v.get("slot_end") or v["speech"][1]) for v in CUES["voice"]
                        if v["scene"] == CUES["voice"][-1]["scene"])
        pb = max(H["post_blip"], last_line + BLIP_AIR)
        if pb != H["post_blip"]:
            sc.moved["post_blip"] = round(pb, 3)
        sc_blip(sc, pb)
        sc.w(["chip"], pb - .05, pb + .4, .1)
        sc.played.append((pb, f"the last blip, {pb - last_line:.2f} s after Martin's last line"))

    # the bed, around the figures (bed_d.py); every crash's onset tagged for check_d.py
    bed_d.lay_bed(sc, sc.sections, CUES["voice"], T0, BEAT)
    for t, note, _, _ in sc.dr.notes:
        if note in (CR1, CR2):
            sc.tag(t, "crash")
    return sc


def sc_blip(sc: Score, t: float):
    """Gen 3 SE_SELECT (the A press), its own notes on its own clock (300 BPM): A#6, then G7 four times, then G7."""
    st = 60 / 300 / 24
    sc.C("p1", t, 94, 3 * st, 68, duty=.25, bend=.4)
    for k in range(4):
        sc.C("p1", t + (3 + 3 * k) * st, 103, 3 * st, 127 if k % 2 == 0 else 68, duty=.25, bend=.4)
    sc.C("p1", t + 15 * st, 103, 6 * st, 68, duty=.125, bend=.4)
    sc.w(["chip"], t - .05, t + .4, .1)


def envelope_of(wins, n=N) -> np.ndarray:
    """The union of a stem's windows: open from a (5 ms in), closing over `fo` s to b (raised cosine)."""
    t = np.arange(n) / SR
    g = np.zeros(n, np.float32)
    for a, b, fo in wins:
        i0, i1 = max(0, int(a * SR)), min(n, int(b * SR) + 1)
        if i1 <= i0:
            continue
        tt = t[i0:i1]
        up = np.clip((tt - a) / .005, 0, 1)
        dn = np.where(tt < b - fo, 1.0, .5 + .5 * np.cos(np.pi * np.clip((tt - (b - fo)) / max(fo, 1e-3), 0, 1)))
        g[i0:i1] = np.maximum(g[i0:i1], (up * dn).astype(np.float32))
    return g


def off_envelope(spans, n=N) -> np.ndarray:
    """1 except in the bed's stops: (from, to, fade) falls over `fade` s to 0 at `from` (raised cosine), is 0 to `to`,
    back up in 5 ms."""
    t = np.arange(n) / SR
    g = np.ones(n, np.float32)
    for a, b, fo in spans:
        i0, i1 = max(0, int((a - fo) * SR)), min(n, int((b + .005) * SR) + 1)
        tt = t[i0:i1]
        down = .5 + .5 * np.cos(np.pi * np.clip((tt - (a - fo)) / max(fo, 1e-3), 0, 1))
        x = np.where(tt < a, down, np.where(tt > b, np.clip((tt - b) / .005, 0, 1), 0.0))
        g[i0:i1] = np.minimum(g[i0:i1], x.astype(np.float32))
    return g


def music(sc: Score, fresh: bool, report: dict) -> tuple[np.ndarray, dict]:
    """Render the band (one plugin at a time), the chip, the reversed one-shots and the effects; the bed's stops and
    its record-stop; the rooms; the balance."""
    bc = CACHE / "band"
    print("rendering the band (one plugin at a time) ...")
    drums = B.render_part(B.SSD5, sc.dr, RDUR, bc, wait=10.0, state=B.ssd5_state(CACHE), fresh=fresh, tag="kit",
                          report=report)
    gtr = B.render_part(B.AME, sc.gt, RDUR, bc, setup=lambda p: B.setp(p, {9: 1.0, 206: 1.0, 95: 1.0}), fresh=fresh,
                        tag="dist", report=report)
    clean = B.render_part(B.AME, sc.cl, RDUR, bc, setup=lambda p: B.setp(p, {9: 0.0, 95: 0.0}), fresh=fresh,
                          tag="clean", report=report)
    bass = B.render_part(B.MODO, sc.bs, RDUR, bc, wait=3.0, fresh=fresh, report=report)
    rhy = B.render_part(B.AME, sc.rh, RDUR, bc, setup=lambda p: B.setp(p, {9: 1.0, 95: 1.0}), fresh=fresh,
                        tag="rhythm", report=report)
    arp = B.render_part(B.AME, sc.arp, RDUR, bc, setup=lambda p: B.setp(p, {9: 0.0, 95: 0.0}), fresh=fresh,
                        tag="arp", report=report)
    lead = B.render_part(B.AME, sc.ld, RDUR, bc, setup=lambda p: B.setp(p, {9: 0.0, 206: 1.0, 95: 1.0}), fresh=fresh,
                         tag="lead", report=report)
    acou = B.render_part(B.AGML, sc.ac, RDUR, bc, wait=8.0, fresh=fresh, report=report)
    ch = B.chip_render(sc.chip, N)
    report["chip"] = {"plugin": "own synthesis", "notes": len(sc.chip),
                      "peak_dbfs": round(B.db_(max(np.abs(x).max() for x in ch.values())), 1)}

    def take(x, t, length):
        i = int(t * SR)
        return x[:, i:i + int(length * SR)].copy()

    rev = {"crash": np.zeros((2, N), np.float32), "swell": np.zeros((2, N), np.float32)}
    for kind, length, t_end in sc.rev:
        n_ = int(length * SR)
        if kind == "crash":
            y = take(drums, FX0, length + .8)[:, ::-1][:, -n_:] * (np.linspace(0, 1, n_) ** 2.2)
        else:
            y = (take(acou, FX0, length + .5)[:, ::-1][:, -n_:] + .6 * take(bass, FX0, length + .5)[:, ::-1][:, -n_:]
                 ) * (np.linspace(0, 1, n_) ** 1.6)
        i1 = int((t_end - .004) * SR)
        rev[kind][:, i1 - n_:i1] += y
    drums, gtr, clean, bass, acou, rhy, arp, lead = (x[:, :N].copy() for x in (drums, gtr, clean, bass, acou, rhy, arp,
                                                                                lead))

    print("effects ...")
    crys = B.render_fx(B.CRYSTAL, clean, B.crystal_setup(BPM), "crystal", bc, fresh, report=report)
    shim = B.render_fx(B.SUPERMASSIVE, crys, B.supermassive_setup, "supermassive", bc, fresh, report=report)
    t = np.arange(N) / SR
    dry_tbc = ((t > MARK["tue_freeze"] - .1) & (t < H["next_chime"] - .05)).astype(np.float32)
    dry_tbc = np.convolve(dry_tbc, np.ones(2400) / 2400, mode="same").astype(np.float32)    # 50 ms crossfades
    clean = clean * dry_tbc + shim * 1.15 * (1 - dry_tbc)
    dcp = B.render_fx(B.DECAP, drums, lambda p: None, "decap_drums", bc, fresh, report=report)
    lead = B.render_fx(B.ECHOBOY, lead, B.echoboy_setup(BPM), "echoboy_lead", bc, fresh, report=report)

    def norm(x, to):
        act = np.abs(x).max(0) > 1e-4
        r = 20 * np.log10(np.sqrt((x[:, act].astype(np.float64) ** 2).mean()) + 1e-12) if act.any() else -120
        return x * 10 ** ((to - r) / 20) if r > -100 else x

    chipst = np.vstack([ch["p1"] * .95 + ch["p2"] * .55 + ch["wave"] * .8 + ch["noise"] * .45,
                        ch["p1"] * .95 + ch["p2"] * .75 + ch["wave"] * .8 + ch["noise"] * .45])
    kit = drums + .35 * norm(dcp, -16.5)
    kit = kit * cq.limiter_gain(kit, B.db_(np.abs(kit).max()) - DRUM_LIMIT)
    stems = {"drums": norm(kit, -16.5), "guitar": norm(gtr, -15.5), "rhythm": norm(rhy, -17.5),
             "arp": norm(arp, -20.5), "lead": norm(lead, -16.5),
             "clean": norm(clean, -19.0), "bass": norm(bass, -17.0), "acoustic": norm(acou, -17.0),
             "chip": norm(chipst, -17.5),
             "reversed": norm(rev["crash"], -21.0) + norm(rev["swell"], -20.0)}   # each kind levelled on its own
    bed = ("drums", "guitar", "bass", "rhythm", "arp", "lead")   # the bed's instruments (and the figures they play)
    off = off_envelope(sc.off)
    for k in stems:
        stems[k] = stems[k] * (off if k in bed else envelope_of(sc.win.get(k, [])))
    freeze, stop_to = MARK["tue_freeze"], (sc.bookend_from or MARK["end_in"]) - .05
    for k in bed:                                              # To Be Continued: the record-stop on the freeze
        stems[k] = bed_d.tape_stop(stems[k], freeze, until=stop_to)
    send_bed = cq.sos_filter(sum(stems[k] * s for k, s in (("drums", .18), ("guitar", .15), ("bass", .05),
                                                           ("rhythm", .12), ("arp", .3), ("lead", .2))),
                             "highpass", 220).astype(np.float32)
    send_fig = cq.sos_filter(sum(stems[k] * s for k, s in (("acoustic", .35), ("chip", .22), ("clean", .2))),
                             "highpass", 220).astype(np.float32)
    room_bed = B.render_fx(B.VVERB, send_bed, B.vverb_setup, "room_bed", bc, fresh, report=report) * .5 * off
    room_bed = bed_d.tape_stop(room_bed, freeze, until=stop_to)            # the room stops with the band
    room_fig = B.render_fx(B.VVERB, send_fig, B.vverb_setup, "room_fig", bc, fresh, report=report) * .5
    stems["room"] = (room_bed + room_fig).astype(np.float32)
    bus = sum(stems.values())
    import pyloudnorm as pyln
    L = pyln.Meter(SR).integrated_loudness(bus.T.astype(np.float64))
    g = 10 ** ((MUSIC_LUFS - L) / 20)
    print(f"  the band (before the ducks): {L:.1f} LUFS -> {MUSIC_LUFS} LUFS ({20 * np.log10(g):+.1f} dB)")
    return (bus * g).astype(np.float32), {k: (x * g).astype(np.float32) for k, x in stems.items()}


# ── voices: score_ad.voices(), line for line, on D's sources ───────────────────────────────────────────────────────
def slot_take(v: dict) -> Path | None:
    p = D / "takes" / f"{v['key']}_{v['who']}.wav"
    return p if p.exists() else None


def voices_d(lines: list[dict]) -> tuple[np.ndarray, list]:
    import pyloudnorm as pyln
    meter = pyln.Meter(SR)
    film_man = json.loads((FILM_AUDIO / "voice" / "manifest.json").read_text(encoding="utf-8"))
    ad_man = {e["n"]: e for e in json.loads((AD_AUDIO / "voice" / "manifest.json").read_text(encoding="utf-8"))}
    dman = {e["n"]: e for e in json.loads((HERE / "voice" / "manifest.json").read_text(encoding="utf-8"))}
    # rough cut 1's own takes (its lines without a film take), as score_ad fits on them; plus D's new takes (a take
    # joins the spectrum it is fitted on)
    own = [{"who": e["who"], "file": str(AD_AUDIO / e["file"]), "src": "take"} for e in ad_man.values()
           if not e.get("film_line")]
    placed, new = [], []
    for v in lines:
        if v.get("ad_line"):
            e = ad_man[v["ad_line"]]
            key = e["film_file"].split("/audio/", 1)[1] if e.get("film_line") else str(AD_AUDIO / e["file"])
            segs = ([e["segments"]] if e.get("segments") else []) + ([v["segments"]] if v.get("segments") else [])
            placed.append((v, key, segs, f"ad {v['ad_line']}"))
        elif v.get("film_line"):                               # the film's take, processed whole, cut as D's
            key = dman[v["line"]]["film_file"].split("/audio/", 1)[1]
            placed.append((v, key, [v["segments"]] if v.get("segments") else [], f"film {v['film_line']}"))
        else:
            f = ROOT / v["file"] if v.get("file") else slot_take(v)
            if f is None:
                print(f"  line {v['line']} ({v['who']}, '{v['text']}'): a slot, silent until "
                      f"{(D / 'takes' / (v['key'] + '_' + v['who'] + '.wav')).relative_to(ROOT)} exists")
                continue
            new.append({"who": v["who"], "file": str(f), "src": "take"})
            placed.append((v, str(f), [], "new take"))
    cleaned = S.clear_takes(film_man + own + new)
    raw = {}
    for line in film_man:
        y = cleaned.get(line["file"])
        y = S._read_mono(FILM_AUDIO / line["file"]) if y is None else y
        raw[line["file"]] = cq.sos_filter(y, "highpass", 75).astype(np.float32)
    for line in own + new:
        y = cleaned.get(line["file"])
        y = S._read_mono(Path(line["file"])) if y is None else y
        raw[line["file"]] = cq.sos_filter(y, "highpass", 75).astype(np.float32)
    by = {}
    for line in film_man + own + new:
        if S.is_take(line):
            by.setdefault(line["who"], []).append(raw[line["file"]])
    ref = S.ltas(by["Barnaby"])
    curves = {who: S.match_curve(ref, S.ltas(xs), S.f0_median(xs)) for who, xs in by.items() if who != "Barnaby"}
    out, near = cq.bus(), cq.bus()
    grs, rows = [], []
    for v, key, segs, src in placed:
        mono = raw[key]
        if v["who"] in curves:
            mono = S.apply_eq(mono, curves[v["who"]])
        mono, _ = S.deess(mono)
        mono, gr = S.compress(mono, **S.COMP)
        grs.append(gr)
        lk = meter.integrated_loudness(mono.astype(np.float64)) if len(mono) > .6 * SR else -99.0
        if not np.isfinite(lk) or lk < -70:
            act = np.abs(mono) > 1e-3
            kw = cq.k_weight(mono[None, :].astype(np.float64))[0]
            lk = -0.691 + 10 * np.log10((kw[act] ** 2).mean() + 1e-12)
        mono = (mono * 10 ** ((S.VOICE_LEVEL - lk) / 20)).astype(np.float32)
        for sg in segs:                                        # the ad's cut, then D's (on the processed line)
            mono = voices_ad.apply_segments(mono, SR, sg)
        fi, fo = int(.005 * SR), int(.015 * SR)                # edge fades: some takes end on a non-zero sample (ad
        mono = mono.copy()                                     # 8's does, in rough cut 1 too): no click at the edit
        mono[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
        mono[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
        pan = {"Barnaby": 0.0, "Martin": -0.12, "Theo": -0.1, "Priya": 0.12}.get(v["who"], 0.0)
        cq.place(out, mono, float(v["t"]), 1.0, pan)
        cq.place(near, mono, float(v["t"]), .16, pan)
        rows.append({"line": v["line"], "who": v["who"], "t": v["t"], "src": src, "dur": round(len(mono) / SR, 2)})
    print(f"  {len(placed)} lines placed; compression {np.median(grs):.1f} dB median on the louder words")
    for who, c in curves.items():
        print(f"  match EQ {who}: largest {np.abs(c).max():.1f} dB")
    near = cq.sos_filter(near, "highpass", 250).astype(np.float32)
    small = cq.convolve(near, cq.make_ir(0.28, .6, "booth", lp=6500, predelay=.004)) * .5
    out = out + small.astype(np.float32)
    pk = float(np.abs(out).max())
    return out * cq.limiter_gain(out, 20 * np.log10(pk) - 6.0), rows


# ── foley: score_ad's use of foley.render, on D's cues ─────────────────────────────────────────────────────────────
def foley_cues() -> dict:
    """D's cues as foley.render expects the film's: the marks it reads by the film's names (no Lisbon here; "monday"
    is EP. 1's desk, so the night beds come up where nobody speaks before it), the phone buzz and the room tone taken
    out (rendered here)."""
    mk = dict(MARK)
    mk.setdefault("lisbon_wide", 1e9)
    mk.setdefault("shop_night", 1e9)
    mk.setdefault("monday", MARK["ep1_desk"])
    mk.setdefault("slot_click", mk["monday"])
    return {**CUES, "marks": mk, "sfx": [s for s in CUES["sfx"] if s["type"] not in ("phone_buzz", "room")]}


def phone_buzz(seed: int) -> tuple[np.ndarray, float]:
    """score_ad.phone_buzz: Tom's phone on a cafe table, two short buzzes, the motor and the table's rattle."""
    r = np.random.default_rng(seed)
    one = int(.3 * SR)
    t = np.arange(one) / SR
    f0 = 165 + r.normal(0, 2)
    motor = sum(np.sin(2 * np.pi * f0 * k * t + r.uniform(0, 6.28)) / k ** 1.3 for k in range(1, 7))
    rattle = foley.filt(r.normal(0, 1, one), "bandpass", (1400, 4200)) * (.5 + .5 * np.sign(np.sin(2 * np.pi * f0 / 2 * t)))
    env = np.minimum(1, t / .015) * np.clip((t[-1] - t) / .03, 0, 1)
    b = ((motor * .5 + rattle * .35) * env).astype(np.float32)
    y = np.concatenate([b, np.zeros(int(.16 * SR), np.float32), b * .95])
    y = foley.filt(y, "lowpass", 3200)
    return (y / (np.abs(y).max() + 1e-9)).astype(np.float32), 0.0


ROOM_GAIN = .003            # D's "room" beds: room tone at the night office's level (foley.BED_GAIN), near silence


def room_beds() -> np.ndarray:
    amb = np.zeros((2, N), np.float32)
    for k, s in enumerate(c for c in CUES["sfx"] if c["type"] == "room"):
        t, until = float(s["t"]), float(s.get("until", DUR))
        m = int((until - t) * SR)
        y = foley.room_tone(m, 40 + k, lp=180)
        tt = np.arange(m) / SR
        e = np.minimum(1, tt / 1.0) * np.clip((until - t - tt) / 1.6, 0, 1)
        cq.place(amb, (y * e * ROOM_GAIN * float(s.get("level", 1.0))).astype(np.float32), t, 1.0)
    return amb


VOX_REL = {"hey": 1.0, "chant": 1.0, "whoa": -2.0, "haaah": 2.5}   # dB over the band's own loudness at each place
HIGH_DB = -2.0             # a head-voice or falsetto take, under the others (and its whistle band EQ'd down)
VOX_UNDER, VOX_CREST = 1.0, 9.0   # the vocal bus's peaks: no higher than the band's own (dB under), unless that is
                                  # less than VOX_CREST dB over the vocals' own level (the crowd's stacked onsets)


def _bus_limit(v: np.ndarray, band: np.ndarray | None) -> np.ndarray:
    """The vocal bus's peak limiter (a gain curve, 4 ms look-ahead, 60 ms release): a stack of shouts lines its onsets
    up, so its peaks stand far over its level; left alone, the master's limiter would take the whole mix down at every
    shout. Its ceiling: the band's peak around it (0.5 s) VOX_UNDER dB down, or the vocals' own level (200 ms) VOX_CREST
    dB up, whichever is higher."""
    from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
    v = v.astype(np.float64)
    bp = (maximum_filter1d(np.abs(band).max(0), int(.5 * SR)) * 10 ** (-VOX_UNDER / 20) if band is not None
          else np.zeros(v.shape[1]))
    ms = np.maximum(uniform_filter1d((v ** 2).mean(0), int(.2 * SR)), 0.0)
    cr = np.sqrt(maximum_filter1d(ms, int(.4 * SR))) * 10 ** (VOX_CREST / 20)
    req = np.minimum(1.0, np.maximum(np.maximum(bp, cr), 1e-4) / np.maximum(np.abs(v).max(0), 1e-9))
    L, R = int(.004 * SR), int(.06 * SR)
    return np.minimum(uniform_filter1d(minimum_filter1d(req, 2 * L + 1), L + 1),
                      uniform_filter1d(minimum_filter1d(req, 2 * R + 1), R + 1)).astype(np.float32)


def _kdb(x: np.ndarray) -> float:
    """K-weighted loudness of a (2, n) or (n,) span (dB, ungated): for setting a part against the band."""
    x = x if x.ndim == 2 else x[None, :]
    k = cq.k_weight(x.astype(np.float64))
    return float(-0.691 + 10 * np.log10((k ** 2).sum(0).mean() + 1e-12))


def _fade(y: np.ndarray, a: float = .004, b: float = .02) -> np.ndarray:
    y = y.astype(np.float32).copy()
    fa, fb = min(len(y), int(a * SR)), min(len(y), int(b * SR))
    if fa:
        y[:fa] *= np.linspace(0, 1, fa, dtype=np.float32)
    if fb:
        y[-fb:] *= np.linspace(1, 0, fb, dtype=np.float32)
    return y


def vox_stack(sc: Score, band: np.ndarray | None = None) -> tuple[np.ndarray, dict]:
    """The director's vocal takes (video/ad/d/takes/vox_<part>_<n>.wav, one performance a file), analysed and placed
    (vox_d.py):
    - Hey!: every clean shout, its onset on the hit, at each place (sc.vox), a crowd (two copies a take, 3-9 cents
      either side, 10 ms of timing spread, panned across the field).
    - The HAAAH (vox_hey_4) at Fusion's HA!: solo, its onset on the click, a close double (7 cents, 14 ms, 7 dB down)
      and a short big room, ringing over the fused hold.
    - The chant: every take split into its three syllables, each syllable's onset on its beat (BAR, NA, BY!), its own
      length kept (cut 10 ms before the next one starts), a crowd as Hey!'s.
    - The whoa-ohs: each tracked take aligned note by note to the melody (each note on its beat, the held A on the
      fifth), corrected toward it in its own octave, a held note of his own softened (vox_d.prepare_whoa), plus a light
      double; the take that can't be tracked is left out.
    Every take levelled (K-weighted) before the stack; a head-voice or falsetto take HIGH_DB under the rest with its
    whistle band down (vox_d.high_eq). Each part is set VOX_REL dB against the band's own loudness at its places (band:
    the song before the ducks), then a peak limiter on the bus (_bus_limit) and each part back up to its level. A short
    room under all of it. Silence if there are no takes."""
    import vox_d as V
    rng = np.random.default_rng(23)
    out = np.zeros((2, N), np.float32)
    rep: dict = {"takes": {}}
    files = sorted((D / "takes").glob("vox_*.wav"))
    if not files:
        for part in ("hey", "chant", "whoa", "haaah"):
            rep[part] = {"places": [round(x[1], 3) for x in sc.vox if x[0] == part], "used": []}
        return out, rep
    an = {a["file"]: a for a in V.analyse(D / "takes")}
    pl = V.plan(list(an.values()))
    for f, a in an.items():                                     # the chant's high takes YIN can't track
        if a["part"] == "chant" and a.get("f0") is None and pl[f]["syllables"]:
            y = V.read(D / "takes" / f)
            s0, s1 = pl[f]["syllables"][0][0], pl[f]["syllables"][-1][1]
            _, f0, _ = V.yin(y[int(s0 * SR): int(s1 * SR)], thr=.3)
            ok = np.isfinite(f0)
            if ok.any() and np.median(f0[ok]) > 450:
                pl[f]["high"] = True
                a["f0_relaxed"] = round(float(np.median(f0[ok])), 1)

    def level(y, a_high):
        y = cq.sos_filter(y, "highpass", 90).astype(np.float32)
        act = np.abs(y) > np.abs(y).max() * .05
        y = y * 10 ** ((-20.0 - _kdb(y[act])) / 20)
        if a_high:
            y = V.high_eq(y) * 10 ** (HIGH_DB / 20)
        return y.astype(np.float32)

    parts: dict[str, np.ndarray] = {p: np.zeros((2, N), np.float32) for p in ("hey", "chant", "whoa", "haaah")}
    used: dict[str, list] = {p: [] for p in parts}
    for f, a in an.items():
        d = pl[f]
        part = d["part"]
        rep["takes"][f] = {"part": part, "register": a.get("register"), "f0": a.get("f0") or a.get("f0_relaxed"),
                           "high": d["high"], "entry_dev_ms": a.get("dev_ms")}
        places = [x for x in sc.vox if x[0] == part]
        y = V.read(D / "takes" / f)
        if part == "whoa":
            yy, wr = V.prepare_whoa(D / "takes" / f, a)
            rep["takes"][f].update(wr)
            rep["takes"][f]["octave"] = a.get("octave")
            if yy is None:
                continue
            yy = level(yy, d["high"])
            for _, t, _ in places:
                for c, (cents, dt, gain) in enumerate(((0.0, 0.0, 1.0), (rng.uniform(4, 8), .012, .55))):
                    r = 2 ** (cents / 1200)
                    z = np.interp(np.arange(0, len(yy) - 1, r), np.arange(len(yy)), yy).astype(np.float32)
                    cq.place(parts["whoa"], _fade(z), t - V.PRE + dt, gain, float(np.clip(rng.normal(0, .5), -.75, .75)))
            used["whoa"].append(f)
            continue
        if not d["use"]:
            rep["takes"][f].update(used=False, why=d["why"])
            continue
        rep["takes"][f].update(used=True, why=d["why"])
        if part == "chant":
            syl = d["syllables"]
            pieces = []
            for k, (s0, s1) in enumerate(syl):
                stop = syl[k + 1][0] - .01 if k + 1 < len(syl) else s1 + .08
                pieces.append(_fade(y[int((s0 - .006) * SR): int(min(s1 + .08, stop) * SR)]))
            cat = np.concatenate(pieces)                          # one gain for the take's three syllables
            gk = 10 ** ((-20.0 - _kdb(cat[np.abs(cat) > np.abs(cat).max() * .05])) / 20)
            pieces = [cq.sos_filter(pc, "highpass", 90).astype(np.float32) * gk for pc in pieces]
            if d["high"]:
                pieces = [V.high_eq(pc) * 10 ** (HIGH_DB / 20) for pc in pieces]
            for _, t, entries in places:
                for side in (-1, 1):
                    r = 2 ** (side * rng.uniform(3, 9) / 1200)
                    pan = float(np.clip(rng.normal(0, .45), -.8, .8))
                    for k, pc_ in enumerate(pieces):
                        z = np.interp(np.arange(0, len(pc_) - 1, r), np.arange(len(pc_)), pc_).astype(np.float32)
                        cq.place(parts["chant"], z, entries[k] - .006 + rng.normal(0, .006), 1.0, pan)
            used["chant"].append(f)
        elif part == "hey":
            on = a["onset"]
            clip = level(_fade(y[int((on - .01) * SR): int((on + a["length"] + .15) * SR)]), d["high"])
            for _, t, _ in places:
                for side in (-1, 1):
                    r = 2 ** (side * rng.uniform(3, 9) / 1200)
                    z = np.interp(np.arange(0, len(clip) - 1, r), np.arange(len(clip)), clip).astype(np.float32)
                    cq.place(parts["hey"], z, t - .01 + rng.normal(0, .010), 1.0, float(np.clip(rng.normal(0, .45), -.8, .8)))
            used["hey"].append(f)
        elif part == "haaah":
            on = a["onset"]
            clip = level(_fade(y[int((on - .01) * SR): int((on + a["length"] + .2) * SR)], b=.12), False)
            r = 2 ** (7 / 1200)
            dbl = np.interp(np.arange(0, len(clip) - 1, r), np.arange(len(clip)), clip).astype(np.float32)
            for _, t, _ in places:
                cq.place(parts["haaah"], clip, t - .01, 1.0, 0.0)
                cq.place(parts["haaah"], dbl, t - .01 + .014, 10 ** (-7 / 20), .2)
            used["haaah"].append(f)
    # crowds: a copy count's worth down; each part against the band's loudness at its places
    level_at: dict = {}
    for part, x in parts.items():
        places = [p for p in sc.vox if p[0] == part]
        if not used[part] or not places:
            rep[part] = {"places": [round(p[1], 3) for p in places], "used": used[part]}
            continue
        spans = [(p[2][0] - .02, (p[2][-1] if part != "whoa" else p[2][-1] + 1.0) + .45) for p in places]
        vx = np.concatenate([x[:, int(a_ * SR): int(b_ * SR)] for a_, b_ in spans], 1)
        bd = (np.concatenate([band[:, int(a_ * SR): int(b_ * SR)] for a_, b_ in spans], 1)
              if band is not None else None)
        target = (_kdb(bd) if bd is not None else -20.0) + VOX_REL[part]
        g = 10 ** ((target - _kdb(vx)) / 20)
        parts[part] = (x * g).astype(np.float32)
        rep[part] = {"places": [round(p[1], 3) for p in places], "used": used[part],
                     "gain_db": round(20 * np.log10(g), 1), "over_band_db": VOX_REL[part]}
        level_at[part] = (spans, target)
    # the bus limiter (_bus_limit), then each part back up to its level (twice: the limiter takes a little of it)
    span_x = lambda x, spans: np.concatenate([x[:, int(a_ * SR): int(b_ * SR)] for a_, b_ in spans], 1)
    for _ in range(2):
        g = _bus_limit(sum(parts.values()), band)
        for part, (spans, target) in level_at.items():
            up = float(np.clip(target - _kdb(span_x(parts[part] * g, spans)), 0.0, 3.0))
            parts[part] = (parts[part] * 10 ** (up / 20)).astype(np.float32)
            rep[part]["gain_db"] = round(rep[part]["gain_db"] + up, 1)
    g = _bus_limit(sum(parts.values()), band)
    parts = {part: (x * g).astype(np.float32) for part, x in parts.items()}
    for part, (spans, target) in level_at.items():
        rep[part]["bus_limit_db"] = round(-20 * np.log10(max(float(span_x(g[None, :], spans).min()), 1e-6)), 1)
    out = sum(parts.values()).astype(np.float32)
    if np.abs(out).max() > 0:
        room = cq.convolve(cq.sos_filter(out - parts["haaah"], "highpass", 200).astype(np.float32),
                           cq.make_ir(.7, 1.4, "vox", lp=7000, predelay=.012))
        big = cq.convolve(cq.sos_filter(parts["haaah"], "highpass", 150).astype(np.float32),
                          cq.make_ir(1.1, 2.0, "haaah", lp=6500, predelay=.02))
        out = (out + .28 * room + .35 * big).astype(np.float32)
        t = np.arange(N) / SR                                    # the HAAAH's room is gone before Tom's press
        for _, ha, _ in [p for p in sc.vox if p[0] == "haaah"]:
            nxt = min((float(v["press"]) for v in CUES.get("talk", []) if float(v["press"]) > ha), default=ha + 3)
            fo = (t > nxt - .35) & (t < nxt)
            g = np.ones(N, np.float32)
            g[fo] = np.linspace(1, 0, fo.sum())
            g[t >= nxt] = 0.0
            seg = (t > ha) & (t < nxt + 1.0)
            out[:, seg] = out[:, seg] * g[seg]
    return out, rep


def write_vocals_preview(sc: Score, vocals: np.ndarray, music: np.ndarray) -> Path | None:
    """For the director: every vocal place, with a second of the band around it (the mastered vocals and music),
    back to back with half a second of silence: .demo/review/ad/d_audio/vocals_preview.wav and .mp3."""
    import subprocess
    if np.abs(vocals).max() < 1e-6:
        return None
    segs = []
    for part, place, entries in sorted(sc.vox, key=lambda x: x[1]):
        a = entries[0] - 1.0
        b = {"whoa": MARK["tue_freeze"] + 1.0, "haaah": entries[-1] + 2.4}.get(part, entries[-1] + 1.4)
        x = (vocals + music)[:, int(a * SR): int(b * SR)].astype(np.float32).copy()
        f = int(.02 * SR)
        x[:, :f] *= np.linspace(0, 1, f, dtype=np.float32)
        x[:, -f:] *= np.linspace(1, 0, f, dtype=np.float32)
        segs += [x, np.zeros((2, int(.5 * SR)), np.float32)]
    y = np.concatenate(segs, 1)
    d = ROOT / ".demo" / "review" / "ad" / "d_audio"
    d.mkdir(parents=True, exist_ok=True)
    wav = d / "vocals_preview.wav"
    cq.write_wav(str(wav), y)
    subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav), "-codec:a", "libmp3lame",
                    "-b:a", "192k", str(wav.with_suffix(".mp3"))], check=True)
    return wav


def write_vocals_md(sc: Score) -> Path:
    """VOCALS.md, the director's part list, with the times of this clock (the parts' places, the whoa-ohs' notes)."""
    names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    note = lambda m: names[m % 12] + str(m // 12 - 1)
    mmss = lambda t: f"{int(t // 60)}:{t % 60:05.2f}"
    where = {H.get("ep1_slam"): "EP. 1's title slam", H.get("ep2_slam"): "EP. 2's title slam",
             H.get("ep3_slam"): "EP. 3's title slam", H.get("ep3_ha"): "Fusion's HA! (the click on the card)",
             H.get("ep4_slam"): "EP. 4's title slam", H.get("evo_reveal"): "the evolution's reveal"}
    hey = sorted(x[1] for x in sc.vox if x[0] == "hey")
    haaah = sorted(x[1] for x in sc.vox if x[0] == "haaah")
    chant = [x for x in sc.vox if x[0] == "chant"]
    whoa = sc.whoa
    sylls = ["Whoa", "oh", "oh", "whoa", "oh", "oh", "oh", "oh", "whoa..."]
    eighth = BEAT / 2
    length = lambda d: ("held to the stop (about %.1f s)" % d if d > 4 * eighth else
                        ("a quarter" if d > 1.5 * eighth else "an eighth"))
    version = CUES.get("version", "")
    lines = [
        "# Concept D: the director's vocal parts", "",
        "Three short parts for the ad's song, shouted or sung by you, several times each. The score stacks your takes "
        "into a crowd: each take twice, a few cents apart, a little timing spread, panned across the field. Nothing is "
        "used until a take exists, so record as few or as many as you like and re-run `score_d.py`.", "",
        f"The times are on the clock of {DUR // 60:.0f}:{DUR % 60:05.2f} (`video/ad/d/cues.json`; this file is written "
        "by `score_d.py --guide`). The song is in E minor at 168 BPM, so a beat is 0.357 s and a bar is 1.429 s. The "
        "final chorus is a whole step up, in A major.", "",
        "## How to record",
        "- Play the guide in headphones: `.demo/review/ad/d_audio/vocal_guide.wav` (or the `.mp3`). It's the song with:",
        "  - four clicks before every part (a one-bar count-in);",
        "  - a short high ping on every entry;",
        "  - the whoa-oh melody played loud.",
        "- One performance per file. Leave a little silence before the sound; the score finds where it starts and "
        "lines it up on the beat.",
        "- Mono is fine, any sample rate.",
        "- Vary each take: step back or to the side, change the pitch of your voice, be a different person in the "
        "crowd.",
        "- Save the takes as `video/ad/d/takes/vox_<part>_<n>.wav`: `vox_hey_1.wav`, `vox_hey_2.wav`, ... Then re-run "
        "`score_d.py`.", "",
        "## 1. Hey! (part `hey`)",
        '- **Words:** "Hey!"',
        "- **Rhythm:** one short shout, right on the hit (the beat the band lands on).",
        "- **Melody:** none; shouted.",
        "- **Takes to stack:** 6 to 8.",
        f"- **Where it plays:** {len(hey)} places, the same stack each time.", "",
        "| Time | Where |", "|---|---|"] + [f"| {mmss(t)} | {where.get(t, 'a hit')} |" for t in hey] + [
        "", "The evolution's reveal has no shout (your call: it doesn't suit the moment).", "",
        "## 1b. HAAAH (Fusion's HA!)",
        '- **Words:** "HAAAH": one long scream, the super saiyan kind but shorter (about 1.2 s).',
        "- **Rhythm:** it starts on the click and rings over the fused card's hold.",
        "- **Takes:** one, used solo (your performance is the moment), with a close double and a short big room.", ""] + [
        f"- **Where:** {mmss(t)}, Fusion's HA! (the click on the card)." for t in haaah] + [
        "", "## 2. The name chant (part `chant`)",
        '- **Words:** "BAR - NA - BY!"',
        "- **Rhythm:** three syllables, one on each of three beats in a row (0.357 s apart). Each is short and punched, "
        "about half a beat; BY! is the loudest.",
        "- **Melody:** none; shouted, anime-opening style.",
        "- **Takes to stack:** 6 to 8.",
        f"- **Where it plays:** {len(chant)} times.", "",
        "| BAR | NA | BY! | Where |", "|---|---|---|---|"] + [
        f"| {mmss(e[0])} | {mmss(e[1])} | {mmss(e[2])} | "
        + ("the title card: the first chorus hits" if i == 0 else "ALL QUESTS CLEARED: the final chorus, on the key "
           "change") + " |" for i, (_, _, e) in enumerate(chant)] + [
        "", "## 3. Whoa-ohs (part `whoa`)",
        '- **Words:** "Whoa - oh - oh - whoa - oh - oh / oh - oh - whoa..."',
        f"- **Where:** the final chorus's last two bars, from {mmss(whoa[0][0])}, right after Barnaby's \"Guilty.\". "
        f"The last \"whoa\" is held until the band stops dead on the freeze at {mmss(MARK['tue_freeze'])}.",
        "- **Melody:** it doubles the lead guitar's hook an octave lower, in A major. Sing one take per file, the whole "
        "phrase.", "",
        "| Time | Note | Length | Syllable |", "|---|---|---|---|"] + [
        f"| {mmss(t)} | {note(m)} | {length(d)} | {sylls[i] if i < len(sylls) else 'oh'} |"
        for i, (t, m, d) in enumerate(whoa)] + [
        "", "- **Takes to stack:** 4 to 6. A take or two an octave up (falsetto) thickens it, if it's comfortable.", "",
        "## What the score does with them",
        "`score_d.py` (`vox_stack()`, with `vox_d.py`) does the following:",
        "- analyses every take: where it starts, its pitch and register (chest, or head voice and falsetto);",
        "- levels every take; a head-voice or falsetto take sits a little under the rest, its whistle band down;",
        "- Hey!: puts each shout's start on the hit;",
        "- HAAAH: solo, its start on the click, a close double and a short big room, gone before Tom's line;",
        "- the chant: splits each take into its three syllables and puts each one on its beat, keeping its length;",
        "- the whoa-ohs: keeps each take's own octave, lines its notes up with the melody's (each note on its beat), "
        "pulls notes more than 40 cents off to the melody, and leaves out a take whose pitch can't be followed;",
        "- stacks two copies of every take at every place: 3 to 9 cents apart, about 10 ms of timing spread, panned "
        "wide (the HAAAH excepted);",
        "- keeps the stack's peaks in check (a crowd lines its onsets up), each part back up to its level;",
        "- adds a short room;",
        "- record-stops the whoa-ohs with the band on the freeze.", "",
        "The result is the `vocals.wav` stem next to the soundtrack.", ""]
    out = HERE / "VOCALS.md"
    out.write_text("\n".join(lines), encoding="utf-8")
    return out


def write_guide(sc: Score, bed: np.ndarray) -> Path:
    """The recording guide: the song (before the ducks), the whoa-ohs' melody loud (the notes to sing, an octave below
    the lead), a one-bar count-in click before every part, a cue tone on every entry (each shout, each syllable of the
    chant, the whoa-ohs' first note). -16 LUFS; .demo/review/ad/d_audio/vocal_guide.wav and .mp3."""
    import subprocess
    out = bed.astype(np.float32).copy()
    t = np.arange(int(.6 * SR)) / SR
    for t0, m, d in sc.whoa:                                   # the melody: a plain, clear tone
        f = 440 * 2 ** ((m - 69) / 12)
        n = int(d * SR)
        tt = np.arange(n) / SR
        y = (np.sin(2 * np.pi * f * tt) + .3 * np.sin(4 * np.pi * f * tt)) * np.minimum(1, tt / .01) \
            * np.clip((d - tt) / .03, 0, 1)
        cq.place(out, (.25 * y).astype(np.float32), t0, 1.0, 0.0)
    click = lambda acc: (np.random.default_rng(1).normal(0, 1, len(t)) * np.exp(-t / .006) * (1.0 if acc else .6)
                         ).astype(np.float32)
    cue = (np.sin(2 * np.pi * 1760 * t) * np.exp(-t / .12) * .5).astype(np.float32)
    for part, place, entries in sc.vox:
        for j in range(4):                                     # the count-in: the bar before the first entry
            cq.place(out, foley.filt(click(j == 0), "bandpass", (1500, 4000)) * .35, entries[0] - (4 - j) * BEAT, 1.0)
        for e in (entries if part != "whoa" else entries[:1]):
            cq.place(out, cue, e, .35, .25)
    import pyloudnorm as pyln
    L = pyln.Meter(SR).integrated_loudness(out.T.astype(np.float64))
    out = out * 10 ** ((-16.0 - L) / 20)
    out = out * cq.limiter_gain(out, -1.5)
    d = ROOT / ".demo" / "review" / "ad" / "d_audio"
    d.mkdir(parents=True, exist_ok=True)
    wav = d / "vocal_guide.wav"
    cq.write_wav(str(wav), out)
    subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav), "-codec:a", "libmp3lame",
                    "-b:a", "192k", str(wav.with_suffix(".mp3"))], check=True)
    return wav


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--fresh", action="store_true")
    ap.add_argument("--target", type=float, default=-16.0)
    ap.add_argument("--guide", action="store_true", help="also write the vocal guide")
    a = ap.parse_args()
    t0 = time.time()
    print(f"concept D, {DUR:.2f} s; {GRID['key']} at {BPM:.0f} BPM, bar 0 at {T0:.2f} s; {len(CUES['hits'])} hits")
    sc = compose()
    report: dict = {}
    mus, sub = music(sc, a.fresh, report)
    lines = CUES["voice"]
    print("voices ...")
    voice, vrows = voices_d(lines)
    venv = np.clip(S.envelope(voice, .08, .45) / .05, 0, 1).astype(np.float32)
    look = int(.06 * SR)
    venv = np.concatenate([venv[look:], np.repeat(venv[-1:], look)])
    bed_pre = mus.copy()                                        # the song before the ducks (for the guide)
    vocals, vrep = vox_stack(sc, bed_pre)
    vocals = bed_d.tape_stop(vocals, MARK["tue_freeze"], until=(sc.bookend_from or MARK["end_in"]) - .05)
    print("  vocals: " + "; ".join(f"{k} {len(v['used'])} takes at {len(v['places'])} places"
                                   + (f" ({v['gain_db']:+.1f} dB, bus limiter {v['bus_limit_db']:.1f} dB)"
                                      if "bus_limit_db" in v else "")
                                   for k, v in vrep.items() if k != "takes"))
    for f, r in vrep.get("takes", {}).items():
        print(f"    {f}: {r['part']}, {r.get('register')}{' (high: EQ, -2 dB)' if r.get('high') else ''}, "
              f"{'used' if r.get('used') else 'NOT used'}: {r.get('why')}")
    # the bed under the lines (the slots too): the duck and the voice-band carve, then the voice-band guard
    duck = bed_d.duck_curve(lines, N)
    mus = bed_d.duck_and_carve(mus, duck, foley.peq)
    guard, fixed = bed_d.band_guard(mus, voice, lines, lambda v: bool(v.get("file") or slot_take(v)))
    mus = (mus * guard).astype(np.float32)
    print(f"  the bed under the lines: {bed_d.DUCK_DB:+.0f} dB, the voice band carved; the guard took more under "
          + (", ".join(f"line {ln} ({d} dB)" for ln, d in fixed) if fixed else "no line"))
    print("sound effects + ambience ...")
    CACHE.mkdir(parents=True, exist_ok=True)
    free_beds = S.wordless(lines, **S.BEDS_ENV)
    foley.extra_cues = lambda cues: []                        # D lists every stop itself
    sfx, amb, frep = foley.render(foley_cues(), N, venv, lift=free_beds)
    phone = foley.Buses(N)
    for k, s in enumerate(c for c in CUES["sfx"] if c["type"] == "phone_buzz"):
        y, o = phone_buzz(k + 7)
        phone.put(y, float(s["t"]) - o, .06 * float(s.get("gain", .4)) / .4, .2, "world", send=.2)
    sfx = sfx + phone.render()
    amb = amb + room_beds()
    amb = amb * cq.db(-4.0 * venv).astype(np.float32)
    sfx = sfx * cq.db(-2.0 * venv).astype(np.float32)
    print("mastering ...")
    st = S.master({"music": mus.astype(np.float64), "vocals": vocals.astype(np.float64),
                   "effects": sfx.astype(np.float64),
                   "ambience": amb.astype(np.float64), "voice": voice.astype(np.float64)}, a.target)
    out = {**st, "sfx": st["effects"] + st["ambience"], "soundtrack": sum(st.values())}
    for name, x in out.items():
        cq.write_wav(str(HERE / f"{name}.wav"), x)
    k = np.load(S.MUSIC_CACHE.parent / "master_gain.npy")
    (CACHE / "stems").mkdir(parents=True, exist_ok=True)
    for name, x in sub.items():                               # the band's own stems, mastered (before the ducks)
        sf.write(CACHE / "stems" / f"{name}.wav", (x * k).T, SR, subtype="FLOAT")
    (CACHE / "score_d.json").write_text(json.dumps({
        "duration": DUR, "bpm": BPM, "t0": T0, "music_lufs_before_master": MUSIC_LUFS, "figures": FIGURES,
        "played": [{"t": round(t, 3), "what": w} for t, w in sorted(sc.played)], "moved": sc.moved, "render": report,
        "voices": vrows, "windows": {k: v for k, v in sc.win.items()}, "sections": sc.sections,
        "tags": sorted(set(sc.tags)), "modes": sc.modes, "guard": fixed, "off": sc.off, "chords": sc.chords,
        "chorus": sorted(sc.chorus), "build": sorted(sc.build), "hooks": sc.hooks, "vox": sc.vox, "whoa": sc.whoa,
        "vocals": vrep,
        "record_stop": [MARK["tue_freeze"], bed_d.STOP_LEN],
        "edits": sorted({round(x, 3) for a_, b_, fo in sc.off for x in (a_ - fo, a_, b_)}
                        | {round(x, 3) for v in lines for x in (float(v["speech"][0]) - .2, float(v["speech"][1]) + .4)}
                        | {round(MARK["tue_freeze"] + bed_d.STOP_LEN, 3)}
                        | {round(x, 3) for ws in sc.win.values() for a_, b_, fo in ws for x in (a_, b_, b_ - fo)}
                        | {round(float(r["t"]), 3) for r in vrows} | {round(float(r["t"]) + float(r["dur"]), 3)
                                                                     for r in vrows})}, indent=1), encoding="utf-8")
    if a.guide:
        print(f"wrote the vocal guide: {write_guide(sc, bed_pre)}; the part list: {write_vocals_md(sc)}")
    pv = write_vocals_preview(sc, st["vocals"], st["music"])
    if pv:
        print(f"wrote the vocals preview: {pv}")
    print(f"wrote {HERE / 'soundtrack.wav'} + stems ({DUR:.2f} s) in {time.time() - t0:.0f}s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
