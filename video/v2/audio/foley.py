"""Barnaby's sound effects and ambience from recorded samples (Ableton Live 12 Suite Core Library), for score_v2.py.

Every effect cue in video/v2/cues.json -> sfx is built from Core Library recordings, layered, EQ'd, placed in a room
(short convolution rooms per space: the back office, the workshop through the doorway, Barnaby's worlds, Theo's flat in
Lisbon) and set by level and pan for its perspective. Synthesis is used only where the library has nothing (road
traffic, a low room tone) and for the long ring of the brass bell, which is a modal extension fitted to the sampled bell's
own partials (frequency, amplitude and phase), so the recording hands over to the model without a seam.

The samples are read in place and never copied into the repo: they are licensed for use in productions, not for
redistribution. Conversions to 48 kHz are cached as .npy under the gitignored .cache/audio/samples/.

  render(cues, voice_env, lift=None) -> (sfx, ambience, report)   both stereo (2, N) float32; report: cue -> source/timing
  SOURCES                                                   cue type -> Core Library paths (SOUND.md is written from it)

v3 (the 305.05 s clock): a rubber `stamp` for Synapse's revision rows and the PASSED stamp (stamp()), the Build's four
steps as four celeste ticks (tick()), and the opening's beds brought up where nobody speaks (`lift`, BED_LIFT).

v4 (the 316.54 s clock, .demo/review/v3_fix/FIX_PLAN.md): Martin's wooden footsteps walking in (footsteps()), parcel tape
torn off a roll (tape()), the old shop keyboard built on key-bed clacks (v5: replaced, see below), the shop mouse's
double-click (dblclick()), the hologram's scan shimmer with 23 soft ticks (shimmer()), the six lit endpoints (lit()),
Barnaby's pencil on tracing paper (pencil()) and Synapse's pen (pen()), the Build's six ticks with the sixth the
fullest (tick()); the hand-back chimes on the laps' marks; the workshop up for the lull, then thinned to room tone at
dusk (lull_shape()). No Windows system sounds anywhere: every click is the shop mouse or Theo's own.

v5 (the 442.59 s clock, .demo/review/v4_fix/V5_PLAN.md): two new keyboards with one sound per scheduled keystroke
(key_sound(), keystrokes(): cues.json -> keys, every key on its own time; the shop's worn 2009 board and Theo's modern
one in Lisbon; letters, the space bar, Tab, Shift and Ctrl each their own; the key's release a finger's hold later);
Theo's Space held to talk (space_hold()); every pointer press and talk press/release 4 dB louder with more presence
(CLICK_UP_DB); Synapse's pen on its down strokes only, each in its gesture (pen() modes: cloud, leader, mark, letters,
signature, the passage); the hologram's build in three movements across Theo's line (shimmer()); Martin's chair
scraping back and his footsteps going away (chair_scrape(), footsteps(away=True)); Theo's headphones set down
(headphones()); the tracing paper lifting (paper_lift()); Theo's screens snapping off with a faint tick (panel_off()).
"""
from __future__ import annotations

import hashlib
import importlib.util
import re
from fractions import Fraction
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CL = Path(r"C:\ProgramData\Ableton\Live 12 Suite\Resources\Core Library\Samples")
CACHE = ROOT / ".cache" / "audio" / "samples"
SR = 48000

_spec = importlib.util.spec_from_file_location("cq_foley", ROOT / "video" / "audio" / "compose.quorum.py")
cq = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cq)

# ── the Core Library sources (paths under Samples/) ──
P = {
    "cassette":   "One Shots/Drums/Wood/Wood Insert Cassette.wav",       # a plastic latch: the mouse button
    "vinyl":      "One Shots/Drums/Misc Percussion/Click Vinyl.wav",      # a small dry click: button release, lamp
    "plastic1":   "One Shots/Drums/Misc Percussion/Perc Plastic 1.wav",   # plastic taps: keys
    "plastic2":   "One Shots/Drums/Misc Percussion/Perc Plastic 2.wav",
    "prod":       "One Shots/Drums/Wood/Wood Prod Soft.wav",              # a soft tap: key upstrokes, modern keys
    "coin":       "One Shots/Drums/Misc Percussion/Foley Coin LDre.wav",  # metal on a surface: the key on the keyboard
    "lock":       "One Shots/FX/Foley Door Lock.wav",                     # a key turning in a lock
    "jingle":     "One Shots/Drums/Misc Percussion/Perc Jingle.wav",      # a bunch of keys
    "rattle":     "One Shots/Drums/Misc Percussion/Metallic Rattle.wav",
    "hit_hard":   "One Shots/Drums/Misc Percussion/Perc Hit Hard.aif",    # the clamp lever
    "metal":      "One Shots/FX/Impact Short Metal.wav",                  # the stand's heavy clunk
    "pan":        "One Shots/Drums/Misc Percussion/Perc Pan.wav",         # its ring
    "tiny":       "One Shots/Drums/Misc Percussion/Perc Tiny.wav",        # grains: drive seeks, freewheel pawls
    "machine":    "Loops/Texture/Machine Noise Ambient.wav",              # a running machine: the PC fan, the compressor
    "sink":       "Loops/Texture/Sink Noise.wav",                         # air hiss: the compressor
    "hit_soft":   "One Shots/Drums/Misc Percussion/Perc Hit Soft.aif",    # soft steps
    "marimba":    "One Shots/Instrument/Mallets/Marimba Cloth C3.aif",    # the steps' soft pitch (stylised)
    "scratch":    "One Shots/Drums/Misc Percussion/Perc Wood Scratch.aif",  # the drawer's slide
    "wood_low":   "One Shots/Drums/Wood/Wood Dry Low.aif",                # the drawer's stop
    "drip":       "One Shots/Drums/FX Hit/FX Drip 2.wav",                 # soft pops
    "celeste":    "One Shots/Instrument/Mallets/Celeste C6.wav",          # the checks' ding
    "swell":      "One Shots/FX/Swell Short Noise.wav",                   # time passing
    "bowl":       "One Shots/FX/Bowl Swell B1.aif",
    "bell":       "One Shots/Drums/Bell/Bell Cash.aif",                   # the brass counter bell (strike and body)
    "rain":       "Loops/Texture/Rain and Train.wav",                     # rain (8-22.5 s and 52-64 s: no gusts, no train)
    "radio":      "Loops/Texture/Radio Station Search.wav",               # a radio, played through a small speaker
    "nuts":       "Loops/Texture/Nuts and Bolts.wav",                     # rummaging in a parts tray: the workshop
    "crowd":      "Loops/Texture/Television Crowd.wav",                   # people talking: customers, the street below
    "cups":       "Loops/Texture/Tea Cups.wav",                           # mugs
    "birds":      "Loops/Texture/Forest Ambience.wav",                    # birds over the street
    "wind":       "Loops/Texture/Wind Air God.wav",                       # night air
    "clatter":    "One Shots/Drums/Misc Percussion/Perc Metallic Clatter.aif",  # the shutter's slats
    "squeak":     "One Shots/Drums/FX Hit/FX Squeak.aif",                 # the chair's spring
    "rough":      "One Shots/Drums/Wood/Wood Rough Low.aif",              # wood creak, a door's body
    "breath":     "One Shots/FX/Riser Taka Breath.wav",                   # a breath out (its tail)
    "paper":      "Loops/Texture/Paper LDre.wav",                         # cloth-like rustle: the coat
    "maracas":    "One Shots/Drums/Shaker/Shake Maracas Soft.aif",        # a sleeve's swish
    "slap":       "One Shots/Drums/Misc Percussion/Perc Slap 2.wav",      # a flat slap: a rubber stamp's face on paper
    "wood_dark":  "One Shots/Drums/Wood/Wood Dark.aif",                   # a dull wood knock: the desk under the sheet
    # v4
    "rug":        "One Shots/Drums/Wood/Wood Under The Rug.wav",          # a muffled wood knock: a heel on the boards
    "clog":       "One Shots/Drums/Wood/Wood Clog Medium.wav",            # a wood clack: the board answering, lowered
    "guiro":      "One Shots/Drums/Wood/Guiro C78 Long.aif",              # a ratcheting scrape: parcel tape's screech
    "dirt":       "Loops/Texture/Vinyl Dirt 1.wav",                       # crackle: the tape's adhesive
    "tear":       "One Shots/Drums/Clap/Clap Tear.wav",                   # a tear: the strip torn off
    "glass":      "One Shots/Drums/Misc Percussion/Perc Glass Low.aif",   # a small glass tone: the six lit endpoints
    "ping":       "One Shots/Drums/Misc Percussion/Perc Ping.wav",        # a soft tick: the 23 endpoints found
    "riser":      "One Shots/FX/Riser White Noise.wav",                   # the scan plane's rising air
    "shield":     "Loops/Texture/Grainy Electric Shield.aif",             # the hologram's grain
    # v5
    "gadget":     "Loops/Texture/Gadget LDre.wav",                        # a gadget handled: small plastic button clicks
    "buttoned":   "One Shots/Drums/Electronic Percussion/E-Perc Buttoned.wav",   # a dull button: a damped key's body
    "hit_rattle": "One Shots/Drums/Misc Percussion/Perc Hit Rattle.wav",  # a short rattle: a space bar's stabiliser wire
}


# ── loading and basic processing ──
def S(key: str) -> np.ndarray:
    """A Core Library sample as (2, n) float32 at 48 kHz (cached conversion)."""
    p = CL / P[key]
    st = p.stat()
    h = hashlib.sha1(f"{P[key]}|{st.st_size}|{st.st_mtime_ns}".encode()).hexdigest()[:16]
    c = CACHE / f"{h}.npy"
    if c.exists():
        return np.load(c)
    x, sr = sf.read(str(p), dtype="float64", always_2d=True)
    x = x.T
    x = np.vstack([x, x]) if x.shape[0] == 1 else x[:2]
    if sr != SR:
        g = np.gcd(SR, sr)
        x = signal.resample_poly(x, SR // g, sr // g, axis=1)
    x = x.astype(np.float32)
    CACHE.mkdir(parents=True, exist_ok=True)
    np.save(c, x)
    return x


def M(key: str) -> np.ndarray:
    return S(key).mean(0)


def speed(x: np.ndarray, ratio: float) -> np.ndarray:
    """Varispeed: ratio > 1 plays faster and higher (like a tape)."""
    if abs(ratio - 1) < 1e-4:
        return x.copy()
    f = Fraction(ratio).limit_denominator(400)
    return signal.resample_poly(x, f.denominator, f.numerator, axis=-1).astype(np.float32)


def st(x: np.ndarray, semis: float) -> np.ndarray:
    return speed(x, 2 ** (semis / 12))


def cut(x: np.ndarray, t0: float, t1: float | None = None, a: float = .001, r: float = .01) -> np.ndarray:
    y = x[..., int(t0 * SR): None if t1 is None else int(t1 * SR)].copy()
    return cq.fade(y, a, r)


def filt(x, kind, fc, order=2):
    return cq.sos_filter(x, kind, fc, order).astype(np.float32)


def peq(x, f0, gain_db, q=1.0):
    """RBJ peaking EQ."""
    A = 10 ** (gain_db / 40)
    w = 2 * np.pi * f0 / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]
    a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1).astype(np.float32)


def shelf(x, f0, gain_db, high=True):
    """RBJ shelf (S = 1)."""
    A = 10 ** (gain_db / 40)
    w = 2 * np.pi * f0 / SR
    al = np.sin(w) / 2 * np.sqrt(2)
    c, sA = np.cos(w), 2 * np.sqrt(A) * al
    if high:
        b = [A * ((A + 1) + (A - 1) * c + sA), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sA)]
        a = [(A + 1) - (A - 1) * c + sA, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sA]
    else:
        b = [A * ((A + 1) - (A - 1) * c + sA), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - sA)]
        a = [(A + 1) + (A - 1) * c + sA, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - sA]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1).astype(np.float32)


def tame(x, thr_db=-9.0, ratio=4.0):
    """A fast peak compressor for spiky foley (clicks, the lock's bolt): ~0.3 ms attack, 25 ms release, so a click
    keeps its snap but stops poking 10 dB out of the mix. Returns the clip renormalised to peak 1."""
    a = np.abs(x).max(0) if x.ndim == 2 else np.abs(x)
    a = maximum_filter1d(a, int(.0006 * SR) + 1)
    rel = np.exp(-1 / (.025 * SR))
    env = signal.lfilter([1 - rel], [1, -rel], a)
    env = np.maximum(env, a * .5)
    thr = 10 ** (thr_db / 20) * a.max()
    over = np.maximum(env / thr, 1.0)
    g = over ** (1 / ratio - 1)
    return peak1((x * g).astype(np.float32))


def peak1(x):
    return x / (np.abs(x).max() + 1e-12)


def mix_at(parts: list[tuple[np.ndarray, float, float]]) -> np.ndarray:
    """Sum mono parts [(x, t, gain)] into one mono clip."""
    n = max(int(t * SR) + len(x) for x, t, g in parts)
    out = np.zeros(n, np.float32)
    for x, t, g in parts:
        i = int(t * SR)
        out[i:i + len(x)] += g * x
    return out


def onset(x: np.ndarray, rel_db: float = -20.0) -> float:
    """Seconds to the first sample within rel_db of the clip's peak."""
    a = np.abs(x if x.ndim == 1 else x.max(0))
    return float(np.argmax(a >= a.max() * 10 ** (rel_db / 20)) / SR)


# ── the spaces ──
# Rooms are short convolution reverbs (compose.quorum.make_ir, unit energy). Each effect goes dry plus a send.
SPACES = {
    #            rt60, length, lowpass, predelay, send highpass
    "office":   (0.38, 0.9, 6500, .006, 180),          # the back office: small, books and a carpet
    "workshop": (1.05, 2.0, 4800, .018, 160),          # the workshop, heard through the door
    "world":    (1.30, 2.6, 8500, .012, 250),          # Barnaby's worlds: a soft, slightly magic air
    "lisbon":   (0.45, 1.1, 8000, .007, 200),          # Theo's flat: plaster, a window
}
DEFAULT_SEND = {"office": .22, "workshop": .55, "world": .38, "lisbon": .25}


class Buses:
    def __init__(self, n: int):
        self.n = n
        self.dry = np.zeros((2, n), np.float32)
        self.send = {k: np.zeros((2, n), np.float32) for k in SPACES}

    def put(self, x, t, gain, pan=0.0, space="office", send=None, width=0.0, dry=True):
        """Place a mono (or stereo) clip: dry at gain, plus `send` of it into the space's room."""
        if x.ndim == 1 and width > 0:                  # a little width: a 0.4-1.1 ms offset copy on one side
            d = int(width * SR)
            x = np.stack([x, np.concatenate([np.zeros(d, np.float32), x[:-d]])])
            gl, gr = cq.pan_gains(pan)
            x = x * np.array([[gl], [gr]], np.float32)
            pan = 0.0
        if dry:
            cq.place(self.dry, x, t, gain, pan)
        s = DEFAULT_SEND[space] if send is None else send
        if s:
            cq.place(self.send[space], x, t, gain * s, pan)

    def render(self) -> np.ndarray:
        out = self.dry.copy()
        for k, (rt, ln, lp, pd, hp) in SPACES.items():
            b = self.send[k]
            if np.abs(b).max() < 1e-7:
                continue
            ir = cq.make_ir(rt, ln, f"room-{k}", lp=lp, predelay=pd)
            out += cq.convolve(filt(b, "highpass", hp), ir).astype(np.float32)
        return out


# ── one-shots ──
def rng(*k):
    return cq.rng_for("foley", *k)


def mouse(seed, weight=1.0, modern=False):
    """The old shop mouse: a plastic latch going down, a lighter click coming up ~90 ms later. Theo's modern mouse in
    Lisbon: the same gesture, smaller and crisper (higher, shorter, a lighter release)."""
    r = rng("mouse", seed, modern)
    down = cut(M("cassette"), .046, None, a=.0005, r=.02)  # the latch alone (the sample's slide-in before it is cut)
    down = st(down, r.uniform(-.6, .6) + (2.5 if modern else -1.0))
    if modern:
        down = cut(down, 0, .035, r=.012)
    up = cut(st(M("vinyl"), (6 if modern else 4) + r.uniform(-.5, .5)), 0, .03 if modern else .035, r=.012)
    y = mix_at([(down, 0, 1.0), (up, (.07 if modern else .085) + r.uniform(-.012, .012), (.22 if modern else .32) * weight)])
    y = filt(filt(y, "highpass", 600 if modern else 380), "lowpass", 11000 if modern else 9000)
    y = peq(y, 3400 if modern else 2600, 3.0, 1.2)     # the plastic's bite
    y = peak1(y)
    return y, onset(y)                              # the latch lands ~8 ms into the clip


def key_tap(seed):
    """The shop key laid on the keyboard: the coin's first impact (a small clean metal tap, its ring damped by the keys)
    on a soft plastic tap."""
    m = cut(M("coin"), .045, .2, a=.0005, r=.09)
    m = filt(m, "highpass", 900)
    p = cut(st(M("plastic2"), -2), 0, .08, r=.03)
    y = mix_at([(m, 0, 1.0), (filt(p, "lowpass", 5000), .002, .35)])
    y = peak1(y)
    return y, onset(y)


def lamp(seed):
    """The desk lamp's push switch: a click down and the latch catching."""
    a = st(M("cassette"), -4)
    b = cut(st(M("vinyl"), 2), 0, .05, r=.02)
    y = mix_at([(b, 0, .7), (a, .012, 1.0)])
    y = filt(filt(y, "highpass", 250), "lowpass", 8000)
    y = peq(y, 1800, 2.0, 1.0)
    y = peak1(y)
    return y, onset(y, -30)                          # the switch's first contact on the cue


def key_turn(seed):
    """A real key turning in a lock (the recording as is: the key in, the turn, the bolt), trimmed of its lead-in."""
    y = cut(M("lock"), .05, None, a=.003, r=.06)
    y = filt(filt(y, "highpass", 140), "lowpass", 11000)
    y = peq(y, 3200, -2.0, 1.0)                        # a touch less bright: on the desk, not in the ear
    y = peak1(y)
    return y, onset(y)


def keys_jingle(seed):
    """Martin's keys as he puts his coat on: three handfuls of the jingle, overlapping, with a metal rattle."""
    r = rng("jingle", seed)
    j = M("jingle")
    parts = [(st(j, r.uniform(-.5, .5)), 0.0, 1.0), (st(j, .6 + r.uniform(-.3, .3)), .19, .5)]
    y = filt(mix_at(parts), "highpass", 500)
    y = peak1(y)
    return y, onset(y)


def clunk(seed):
    """The repair stand's clamp releasing: the lever's crack, the heavy clunk of the jaw, a short metal ring."""
    r = rng("clunk", seed)
    lever = cut(st(M("hit_hard"), r.uniform(-1, 1)), 0, .25, r=.08)
    jaw = cut(st(M("metal"), -2 + r.uniform(-1, 1)), 0, .5, r=.25)
    ring = cut(st(M("pan"), r.uniform(-.7, .7)), 0, .7, r=.4)
    y = mix_at([(lever, 0, .6), (jaw, .035, 1.0), (ring, .04, .25)])
    y = filt(filt(y, "highpass", 70), "lowpass", 5000)
    y = peak1(y)
    return y, onset(y)


def compressor(seed, dur=2.4):
    """The workshop's air compressor, off-screen: the motor spinning up (the machine-noise loop, varispeed), the piston's
    chug, the air."""
    n = int(dur * SR)
    m = M("machine")
    loop = np.concatenate([m] * 3)
    t = np.arange(n) / SR
    rate = .55 + .45 * np.minimum(1, t / .35) ** .6    # spinning up
    pos = np.cumsum(rate) * .8
    motor = np.interp(pos, np.arange(len(loop)), loop).astype(np.float32)
    motor = filt(motor, "lowpass", 2200)
    chug = 1 + .4 * np.sin(2 * np.pi * np.cumsum(9 + 15 * np.minimum(1, t / .35)) / SR)
    air = filt(filt(M("sink")[int(2 * SR): int(2 * SR) + n], "highpass", 1200), "lowpass", 6000)
    y = motor * chug / (np.abs(motor).max() + 1e-9) + .3 * air[:n] / (np.abs(air).max() + 1e-9)
    e = np.minimum(1, t / .12) * np.minimum(1, (dur - t) / .45)
    return peak1((y * e).astype(np.float32)), 0.0


def freewheel(seed, dur=2.6):
    """A freewheel ticking down after a wheel is spun: pawl clicks (sampled grains), slowing."""
    r = rng("fw", seed)
    g = cut(M("tiny"), 0, .012, r=.006)
    parts, t, rate = [], 0.0, 24.0
    while t < dur:
        parts.append((st(g, 6 + r.uniform(-.5, .5)), t, r.uniform(.6, 1) * (1 - .6 * t / dur)))
        t += 1 / rate
        rate = max(5.0, rate * .972)
    y = filt(mix_at(parts), "highpass", 1500)
    return peak1(y), 0.0


def hdd(dur, seed):
    """The 2009 PC's hard drive seeking: short sampled ticks, irregular, with the case's small resonance."""
    r = rng("hdd", seed, dur)
    g = cut(M("tiny"), 0, .01, r=.005)
    parts, t = [], 0.0
    while t < dur:
        parts.append((st(g, r.uniform(-3, 2)), t, r.uniform(.35, 1) if t > 0 else 1.0))   # the first seek is the hardest
        t += r.choice([.016, .024, .038, .06, .1, .19], p=[.25, .25, .2, .15, .1, .05])
    y = mix_at(parts)
    y = peq(filt(filt(y, "highpass", 400), "lowpass", 6500), 900, 5.0, 3.0)    # the drive cage rings a little
    return peak1(y), 0.0


def step(seed, foot=0):
    """Barnaby's steps in his worlds: soft and stylised. A felted tap with a little cloth-mallet pitch (D or A)."""
    r = rng("step", seed)
    tap = filt(cut(st(M("hit_soft"), -5 + r.uniform(-.5, .5)), 0, .16, r=.08), "lowpass", 1400)
    tone = cut(st(M("marimba"), (2 if foot % 2 == 0 else -3) - 12 + r.uniform(-.05, .05)), 0, .22, r=.15)
    y = mix_at([(tap, 0, 1.0), (filt(tone, "lowpass", 900), .004, .35)])
    y = peak1(filt(y, "highpass", 90))
    return y, onset(y)


def drawer(seed):
    """The parts drawer in Barnaby's world: a wooden slide (the scratch, slowed) and a soft stop."""
    sl = filt(st(M("scratch"), -7), "lowpass", 3500)
    sl = sl * np.linspace(.5, 1, len(sl)).astype(np.float32)
    stop = filt(st(M("wood_low"), -3), "lowpass", 2500)
    y = mix_at([(sl, 0, .7), (stop, len(sl) / SR - .02, 1.0)])
    return peak1(y), 0.0


def radio_off(seed):
    """The workshop radio switched off: a small dry switch click (the radio bed stops on it)."""
    y = mix_at([(cut(st(M("vinyl"), -2), 0, .05, r=.02), 0, 1.0), (cut(st(M("cassette"), -5), .046, None, r=.015), .006, .5)])
    y = peak1(filt(filt(y, "highpass", 300), "lowpass", 6000))
    return y, onset(y)


def shutter(seed, dur=2.6):
    """A roller shutter pulled down, off-screen: the slats rattling down the guides (the metallic clatter, slowed and
    looped, pulsing as each slat rolls over), a rumble in the drum, and the bottom bar landing."""
    n = int(dur * SR)
    r = rng("shutter", seed)
    c = st(M("clatter"), -5)
    c = np.concatenate([c, c[::-1], c])[: n]
    c = np.pad(c, (0, max(0, n - len(c))))
    t = np.arange(n) / SR
    rate = 9 + 5 * np.minimum(1, t / .6)                 # slats per second, the pull speeding up
    pulse = .3 + .7 * np.abs(np.sin(np.pi * np.cumsum(rate) / SR)) ** 2
    rum = filt(st(loop_to(S("machine"), int(n * 1.6), seed, xf=.3)[0], -8)[:n], "lowpass", 300)
    rum = np.pad(rum, (0, max(0, n - len(rum))))
    sl = filt(filt(c * pulse, "lowpass", 4500), "highpass", 250)
    rms_ = lambda v: np.sqrt((v ** 2).mean()) + 1e-9
    body = sl / rms_(sl) + .2 * rum / rms_(rum)          # by RMS: the slats lead, the drum only underneath
    body = body * np.minimum(1, t / .04) * np.clip((dur - .1 - t) / .2, 0, 1)
    land = cut(st(M("metal"), -4 + r.uniform(-.5, .5)), 0, .6, r=.3)
    y = mix_at([(body.astype(np.float32), 0, .8), (filt(land, "lowpass", 3500), dur - .15, 1.0)])
    y = peak1(filt(y, "highpass", 60))
    return y, 0.0


def chair(seed):
    """An office chair taking someone's weight: the spring's squeak (low), the seat's creak, the cushion, then a small
    breath out."""
    sq = filt(st(M("squeak"), -7), "lowpass", 4000)
    creak = filt(cut(st(M("rough"), -5), 0, .6, r=.25), "lowpass", 2500)
    seat = filt(cut(st(M("hit_soft"), -8), 0, .2, r=.1), "lowpass", 500)
    br = M("breath")
    br = filt(filt(cut(br, 1.62, None, a=.05, r=.2), "lowpass", 2800), "highpass", 250)
    y = mix_at([(seat, 0, .8), (creak, .02, .7), (sq, .09, .35), (br, .45, .22)])
    y = peak1(filt(y, "highpass", 70))
    return y, onset(y)


def cup(seed):
    """An espresso cup set down on its saucer: one clean ceramic clink (from the tea-cups recording) and a tiny settle."""
    x = M("cups")
    clink = cut(x, 2.865, 3.35, a=.0008, r=.15)
    settle = cut(x, 3.935, 4.06, a=.0008, r=.05)
    y = mix_at([(clink, 0, 1.0), (settle, .075, .18)])
    y = peak1(filt(filt(y, "highpass", 350), "lowpass", 12000))
    return y, onset(y)


def coat(seed):
    """A coat going on: the cloth's rustle (the paper texture, slowed and darkened) and two sleeve swishes."""
    rus = filt(st(M("paper"), -4), "lowpass", 3000)
    sw = filt(st(M("maracas"), -10), "lowpass", 2200)
    y = mix_at([(sw, 0, .6), (rus, .1, 1.0), (sw, .55, .45)])
    y = peak1(filt(y, "highpass", 180))
    return y, onset(y, -30)


def door(seed, size=1.0):
    """A door closing: the latch (the lock recording's bolt) and the door's wooden body (a rough low wood hit, pitched
    down by the door's size)."""
    latch = filt(cut(M("lock"), .33, .62, a=.001, r=.12), "lowpass", 5000)
    body = filt(cut(st(M("rough"), -7 - 3 * (size - 1)), 0, .5, r=.25), "lowpass", 1200)
    y = mix_at([(body, 0, 1.0), (latch, .012, .45)])
    y = peak1(filt(y, "highpass", 80))
    return y, onset(y)


CHIME = [-10, -6, -3, 2]                               # celeste C6 -> D5, F#5, A5, D6: the hand-back's four steps
STEPS4 = ("the job", "the customer", "a text", "the status")


def chime(note: int, dur: float):
    """One note of the hand-back figure: the celeste, tuned down to D5 / F#5 / A5 / D6, short."""
    y = cut(st(M("celeste"), CHIME[note]), 0, dur + .04, a=.0005, r=.6 * dur)
    y = peak1(filt(filt(y, "lowpass", 6000), "highpass", 250))
    return y, onset(y)


TICKS = [-10, -6, -3, 2, 6]                            # the Build's steps 1-5: D5, F#5, A5, D6, F#6


def tick(k: int):
    """v4: one of the Build's six steps ticking in his app (FIX_PLAN rule 24: celeste ticks are the app's steps, even
    when we're elsewhere): step k of 6, one short celeste note, half a second, rising D5 F#5 A5 D6 F#6 (the D F# A D
    motif, then on up: chord tones of the D, A, Bm and Bm/A bars they land on); the sixth (every check, 23 of 23) the
    fullest: D5, F#5, A5 and D6 together, a touch spread, a second long."""
    c = M("celeste")
    if k >= 6:
        y = mix_at([(cut(st(c, n), 0, 1.1, a=.0005, r=.6), .014 * i, g)
                    for i, (n, g) in enumerate(zip(CHIME, (1.0, .8, .75, .7)))])
    else:
        y = cut(st(c, TICKS[max(0, k - 1)]), 0, .54, a=.0005, r=.3)
    y = peak1(filt(filt(y, "lowpass", 6000), "highpass", 250))
    return y, onset(y)


# ── v4: the new designs ──
def mouse_hold(seed, release=False):
    """v4: Martin's "Hold to talk" (rule 11): the shop mouse's button held down for a line, then let go. The press is
    the mouse()'s latch alone, a little lower and softer (LP 7 kHz); the release is its lighter click coming up."""
    r = rng("mouse_hold", seed, release)
    if release:
        y = cut(st(M("vinyl"), 4 + r.uniform(-.5, .5)), 0, .035, r=.012)
    else:
        y = st(cut(M("cassette"), .046, None, a=.0005, r=.02), -1.5 + r.uniform(-.6, .6))
    y = peq(filt(filt(y, "highpass", 380), "lowpass", 7000), 2600, 1.5, 1.2)
    y = peak1(y)
    return y, onset(y)


def dblclick(seed):
    """The shop mouse's double-click (Theo opening Barnaby from the desktop icon): two clicks 0.16 s apart (the
    pointer's two presses in scene 2), the second a touch lighter."""
    a, oa = mouse(seed)
    b, ob = mouse(seed + 1, .85)
    y = mix_at([(a, 0, 1.0), (b, .16 + oa - ob, .9)])
    return peak1(y), oa


def footsteps(dur, seed, away=False):
    """Martin walking into the back office over its old floorboards (scene 1: the approach is his walk): the sole's
    soft weight (a felted hit, low), the heel on wood (the muffled knock under a rug) and the board answering (a wood
    clack, lowered and darkened), a step about every 0.55 s, a little louder as he comes closer, and the boards creaking
    under two of them. v5, away=True: Martin leaving the PC for the workshop door, each step softer and darker as he
    goes (to about 0.45 of the first, the heel's high end closing from 2.2 to 1.2 kHz)."""
    r = rng("footsteps", seed, dur, away)
    parts, t, k = [], .02, 0
    while t < dur - .1:
        u = min(1.0, t / dur)
        g = ((1 - .55 * u) if away else (.75 + .25 * min(1.0, t / dur * 1.5))) * r.uniform(.85, 1.0)
        lp = 2200 - 1000 * u if away else 2200
        sole = filt(cut(st(M("hit_soft"), -8 + r.uniform(-.5, .5)), 0, .15, r=.08), "lowpass", 700)
        heel = filt(st(M("rug"), -3 + r.uniform(-.6, .6)), "lowpass", lp)
        board = filt(cut(st(M("clog"), -9 + r.uniform(-.8, .8)), 0, .14, r=.07), "lowpass", 1600)
        parts += [(sole, t, .7 * g), (heel, t + .006, g), (board, t + .012, .4 * g)]
        if k in ((1, 3) if away else (2, 4)):          # the boards give under him
            cr = filt(cut(st(M("rough"), -9 + r.uniform(-.5, .5)), 0, .45, r=.25), "lowpass", 1100)
            parts.append((cr, t + .05, .28 * g))
        t += .55 + r.uniform(-.04, .04)
        k += 1
    y = peak1(filt(mix_at(parts), "highpass", 60))
    return y, onset(y)


def tape(seed):
    """Parcel tape pulled off a roll (Theo packing his box, off-screen right): the adhesive's fast ratcheting screech
    (three copies of the guiro's scrape, each a little faster and offset, so the ratchet is dense without being pitched
    up; speeding up as he pulls), a sticky crackle under it (vinyl dirt), then the strip torn off against the roll's
    teeth (a tear)."""
    r = rng("tape", seed)
    pull = .55
    n = int(pull * SR)
    t = np.arange(n) / SR
    g = M("guiro")
    scr = np.zeros(n, np.float32)
    for v in (1.2, 1.3, 1.42):
        pos = np.cumsum(v * (1 + .25 * t / pull)) + r.uniform(0, 1.2) * SR
        scr += np.interp(pos % (len(g) - 1), np.arange(len(g)), g).astype(np.float32)
    d = M("dirt")
    pos2 = np.cumsum(np.full(n, 1.3)) + r.uniform(0, 1) * SR
    crk = np.interp(pos2 % (len(d) - 1), np.arange(len(d)), d).astype(np.float32)
    rms_ = lambda v: float(np.sqrt((v.astype(np.float64) ** 2).mean())) + 1e-9
    body = filt(filt(scr, "highpass", 700, 4), "lowpass", 5000, 4)
    crk = filt(filt(crk, "highpass", 1200), "lowpass", 6000)
    body = body / rms_(body) + .35 * crk / rms_(crk)
    e = np.minimum(1, t / .03) * np.clip((pull - t) / .06, 0, 1) * (.7 + .3 * t / pull)
    tear = filt(st(M("tear"), -2 + r.uniform(-.5, .5)), "lowpass", 6000, 4)
    y = mix_at([((body * e).astype(np.float32), 0, 1.0), (tear, pull - .04, .7)])
    y = peak1(filt(y, "highpass", 300))
    return y, onset(y)


def shimmer(dur, seed, files_at=(), ticks_at=(), extracted=None):
    """A hologram building out of its code (scene 2, Theo's shop; scene 8, Quorum and the render box), on the comp's
    own timeline (C3's COMP.timeline, via layout.py and holo_ticks.json: seconds from the build's start): each file
    read is a short patter of tiny pings, quick and uneven like lines of code scrolling (files_at); under it the
    grainy electric texture and the riser's white noise band-passed and swept up from 1.2 to 5 kHz, rising to the
    moment the last route lands (extracted) and settling after; and one soft tick as each route lands (ticks_at), the
    ticks drifting left to right across the build. Kept soft: Thursday's runs under Theo's whole line. Stereo."""
    r = rng("shimmer", seed, dur, len(ticks_at))
    n = int(dur * SR)
    t = np.arange(n) / SR
    ex = float(extracted) if extracted is not None else (ticks_at[-1] if len(ticks_at) else .8 * dur)
    rz = M("riser")
    rz = speed(rz, len(rz) / SR / (ex + .3))[: n]
    rz = np.pad(rz, (0, max(0, n - len(rz))))
    air = cq.tv_biquad(rz.astype(np.float64), "bp", 1200 * (5000 / 1200) ** np.clip(t / max(.1, ex), 0, 1),
                       q=1.2).astype(np.float32)
    sh = M("shield")
    s0 = int(r.uniform(0, max(1, len(sh) - n - 1)))
    grain = filt(filt(sh[s0:s0 + n], "highpass", 900), "lowpass", 3500)
    grain = np.pad(grain, (0, max(0, n - len(grain))))
    rms_ = lambda v: float(np.sqrt((v.astype(np.float64) ** 2).mean())) + 1e-9
    e_air = np.clip(t / max(.1, ex), 0, 1) ** 1.5 * np.clip((ex + .6 - t) / .6, .25, 1) * np.clip((dur - t) / .4, 0, 1)
    e_grain = np.minimum(1, t / .4) * np.clip((dur - t) / .4, 0, 1)
    wash = (air / rms_(air) * e_air + .45 * grain / rms_(grain) * e_grain).astype(np.float32)
    out = np.zeros((2, n + SR), np.float32)
    out[:, :n] += .1 * wash / (np.abs(wash).max() + 1e-9)
    tk = filt(filt(cut(st(M("ping"), -5), 0, .05, a=.0003, r=.035), "lowpass", 6000), "highpass", 800)

    def put(y, at, pn):
        i0 = int(at * SR)
        if 0 <= i0 < out.shape[1]:
            gl, gr = cq.pan_gains(pn)
            m = min(len(y), out.shape[1] - i0)
            out[0, i0:i0 + m] += y[:m] * gl
            out[1, i0:i0 + m] += y[:m] * gr

    # each file read: ~0.35 s of patter, tiny pings about 12 a second, uneven, scattered across the field
    for fa in files_at:
        tp = float(fa)
        while tp < float(fa) + .35:
            put(filt(st(tk, 9 + r.uniform(-2, 2)), "highpass", 2500) * .1 * r.uniform(.4, 1.0), tp, r.uniform(-.5, .5))
            tp += r.choice([.04, .06, .08, .11], p=[.3, .3, .25, .15])
    # one soft tick as each route lands, drifting left to right
    k = len(ticks_at)
    for j, ta in enumerate(ticks_at):
        put(st(tk, r.uniform(-.6, .6)) * .45 * r.uniform(.7, 1.0), float(ta), -.45 + .9 * j / max(1, k - 1))
    y = out[:, : n + int(.1 * SR)]
    return peak1(y), 0.0


LIT = [-11.14, -9.14, -7.14, -4.14, -2.14, .86]       # Perc Glass Low (2236 Hz) -> D6 E6 F#6 A6 B6 D7


def lit(k: int):
    """One of the six read-only endpoints turning white in Theo's hologram: a small glass tone, rising up the D major
    pentatonic, one per endpoint (D6, E6, F#6, A6, B6, D7). Not the celeste: that is the app's steps."""
    y = cut(st(M("glass"), LIT[k % 6]), 0, .5, a=.0005, r=.3)
    y = peak1(filt(filt(y, "lowpass", 7000), "highpass", 400))
    return y, onset(y)


def pencil(dur, seed):
    """Barnaby's pencil on tracing paper (the Build's draft on a copy, rule 21): graphite, grainy and soft. Short grains
    of the wood scratch (slowed 5 st) overlapped into strokes and low-passed at 3.2 kHz, on the paper's tooth (the paper
    texture, darker), in strokes of 0.15-0.5 s with small lifts between."""
    r = rng("pencil", seed, dur)
    body = st(M("scratch"), -5)[int(.01 * SR): int(.12 * SR)]
    rms_ = lambda v: float(np.sqrt((v.astype(np.float64) ** 2).mean())) + 1e-9
    pp = M("paper")
    w = np.hanning(int(.04 * SR)).astype(np.float32)
    n = int(dur * SR)
    out = np.zeros(n + SR, np.float32)
    t = 0.0
    while t < dur - .1:
        L = min(r.uniform(.15, .5), dur - t)
        m = int(L * SR)
        stroke = np.zeros(m + len(w), np.float32)
        for i in range(0, m, int(.018 * SR)):
            a0 = int(r.integers(0, max(1, len(body) - len(w))))
            gr = body[a0:a0 + len(w)]
            stroke[i:i + len(gr)] += gr * w[:len(gr)] * r.uniform(.6, 1.0)
        stroke = stroke[:m]
        s0 = int(r.uniform(0, max(.01, len(pp) / SR - L - .01)) * SR)
        tooth = filt(pp[s0:s0 + m], "lowpass", 2500)
        tooth = np.pad(tooth, (0, max(0, m - len(tooth))))
        tt = np.arange(m) / SR
        env = np.minimum(1, tt / (.008 if t == 0 else .025)) * np.clip((L - tt) / .05, 0, 1) * (.8 + .2 * np.sin(np.pi * tt / L))
        i0 = int(t * SR)
        g0 = 1.0 if t == 0 else r.uniform(.6, 1.0)     # v5: the first stroke lands firmly on the cue
        out[i0:i0 + m] += ((stroke / rms_(stroke) + .4 * tooth / rms_(tooth)) * env * g0).astype(np.float32)
        t += L + r.uniform(.05, .18)
    # v5: the graphite touching down, so the stroke is heard from its first ms (the cue is where the pencil lands)
    tch = cq.fade(body[: int(.012 * SR)].copy() / (rms_(body[: int(.012 * SR)]) + 1e-9), .0005, .006)
    out[: len(tch)] += (tch * .45 * np.abs(out).max()).astype(np.float32)
    y = filt(filt(out[:n], "highpass", 450), "lowpass", 3200)
    return peak1(y), 0.0


def pen(dur, seed, mode="write"):
    """Synapse's pen on Martin's plan (FIX_PLAN rule 19: Synapse is one pen): ink, finer and smoother than the pencil -
    the paper texture band-passed to a pen's whisper (1.8-6 kHz). v5: one cue per stroke the pen actually draws
    (cues.json -> writing -> pen_down, at the comp's natural pace), never in its flights, each in its own gesture:
    mode 'cloud': scallop after scallop (~0.085 s each, the pen slowing into every cusp); 'line': the leader, one ruled
    stroke; 'mark': the change's mark, two short strokes; 'write': letters, quick strokes with a beat at each word
    space; 'sig': the signature, one fluent run; 'passage': the passage pulled taut, a long steady line."""
    r = rng("pen", seed, dur, mode)
    pp = M("paper")
    n = int(dur * SR)
    out = np.zeros(n + SR, np.float32)
    rms_ = lambda v: float(np.sqrt((v.astype(np.float64) ** 2).mean())) + 1e-9
    i = int(np.argmax(uniform_filter1d(pp.astype(np.float64) ** 2, int(.012 * SR))))
    nib = pp[max(0, i - int(.006 * SR)): i + int(.006 * SR)].astype(np.float32)
    nib = (cq.fade(nib / rms_(nib), .0005, .008)).astype(np.float32)

    def stroke(t0, L, flut=(.8, .2), f=(7, 11), w=1.0):
        m = int(L * SR)
        if m < 16:
            return
        s0 = int(r.uniform(0, max(.01, len(pp) / SR - L - .01)) * SR)
        x = pp[s0:s0 + m].astype(np.float32)
        x = np.pad(x, (0, max(0, m - len(x))))
        tt = np.arange(m) / SR
        fl = flut[0] + flut[1] * np.sin(2 * np.pi * r.uniform(*f) * tt + r.uniform(0, 6.28))
        env = np.minimum(1, tt / .004) * np.clip((L - tt) / .02, 0, 1) * fl
        i0 = int(t0 * SR)
        out[i0:i0 + m] += (x / rms_(x) * env * w).astype(np.float32)[: len(out) - i0]
        # the nib touching down: the paper's densest 12 ms grain at the stroke's start, so it is heard from its first ms
        out[i0:i0 + len(nib)] += (nib * 2.2 * w)[: len(out) - i0]

    t = 0.0
    if mode == "cloud":                                 # scallops: each a small arc, slowing into its cusp
        k = max(1, int(round(dur / .085)))
        per = dur / k
        for i in range(k):
            L = per * r.uniform(.8, .92)
            m = int(L * SR)
            if m > 16:
                tt = np.arange(m) / SR
                stroke(i * per, L, flut=(1.0, 0), w=r.uniform(.75, 1.0))
                i0 = int(i * per * SR)
                out[i0:i0 + m] *= (.55 + .45 * np.sin(np.pi * np.clip(tt / L, 0, 1)) ** .7).astype(np.float32)
    elif mode == "line":
        stroke(0, dur, flut=(.92, .08), f=(3, 5))
    elif mode == "mark":
        stroke(0, dur * .45, w=.9)
        stroke(dur * .55, dur * .45, w=.8)
    elif mode in ("sig", "passage"):
        stroke(0, dur, flut=(.8, .2) if mode == "sig" else (.85, .15), f=(5, 8) if mode == "sig" else (3, 6))
    elif dur < .1:                                      # one short stroke of a word (a run of the comp's pen)
        stroke(0, dur, flut=(.85, .15))
    else:                                               # letters
        while t < dur - .04:
            L = min(r.uniform(.06, .2), dur - t)
            stroke(t, L, flut=(.75, .25))
            t += L + (r.uniform(.04, .07) if r.random() < .2 else r.uniform(.01, .035))
    y = filt(filt(out[:n], "highpass", 1800), "lowpass", 6000)
    return peak1(y), 0.0


def stamp(seed, big=False):
    """v3: a rubber stamp pressed onto Barnaby's drawing (Synapse stamps each revision row on the plan, and the PASSED
    stamp after the checks): the rubber face slapping the paper (a flat hand slap, lowered), the handle's soft weight (a
    felted hit), the desk under the sheet (a dull wood knock) and the paper's crisp edge (a 25 ms grain of the paper
    texture). Dry and short: gone in ~0.15 s, so a stamp just before a line never covers its first syllable.
    big=True: the PASSED stamp, a larger stamp: a touch lower and heavier, ~0.2 s."""
    r = rng("stamp", seed, big)
    face = cut(st(M("slap"), (-4.5 if big else -3) + r.uniform(-.4, .4)), 0, .1, a=.0003, r=.06)
    face = filt(filt(face, "lowpass", 2600), "highpass", 140)
    body = filt(cut(st(M("hit_soft"), (-7 if big else -5) + r.uniform(-.3, .3)), 0, .14, r=.08), "lowpass", 900)
    desk = filt(cut(st(M("wood_dark"), -3 + r.uniform(-.3, .3)), 0, .09, r=.06), "lowpass", 1500)
    p = M("paper")
    i = int(np.argmax(uniform_filter1d(p.astype(np.float64) ** 2, int(.025 * SR))))
    paper = filt(cq.fade(p[max(0, i - int(.0125 * SR)): i + int(.0125 * SR)].copy(), .001, .015), "highpass", 2500)
    y = mix_at([(face, 0, 1.0), (body, .002, .85 if big else .6), (desk, .004, .4 if big else .3),
                (peak1(paper), .001, .05)])
    y = peq(filt(y, "highpass", 90), 3000, -3.0, .9)       # a stamp, not a hand: less skin, more thud
    L = .2 if big else .15
    y = tame(peak1(cq.fade(y[: int(L * SR)].copy(), .0003, .07)), -12, 3)
    return y, onset(y)


# ── v5: the two keyboards, one sound per scheduled keystroke ──
# The director (v4): "the sound of the typing, I don't think it's really nice. It doesn't quite sit on the keystrokes."
# Every keystroke is now its own sound on its own time (cues.json -> keys, written by layout.py from typist.py), built
# from what a key does: the finger's tap on the cap, the cap bottoming out on the frame (the body: the case's hollow
# resonance), the dome or the switch, and the key coming back up a finger's hold later. The bottom-out's transient is
# the scheduled time: the letter appears on screen on the same frame.
GADGET_T = (.076, .278, .332, .368, .438, .480, .562, .860, 1.232, 1.284, 1.746, 1.802, 2.232, 2.340, 2.378, 2.588,
            2.640)                                     # Gadget LDre: small plastic button clicks, 2-8 ms each
_GADGET: list[np.ndarray] = []


def gadget_clicks() -> list[np.ndarray]:
    """The gadget recording's small plastic clicks, each cut 1 ms before its transient to 28 ms after it."""
    if not _GADGET:
        x = M("gadget")
        for t in GADGET_T:
            seg = x[max(0, int((t - .004) * SR)): int((t + .03) * SR)]
            i = int(onset(seg, -18) * SR)
            _GADGET.append(cq.fade(peak1(seg[max(0, i - int(.001 * SR)): i + int(.028 * SR)].copy()), .0003, .012))
    return _GADGET


KB = {
    # the shop's 2009 office keyboard: rubber domes under tall caps, a hollow case, worn (a cap or two rattles)
    "shop": {"body": "plastic1", "body_st": 5.0, "body_len": .045, "body_lp": 5000, "case": (1400, 3.0, 1.0),
             "cap": 1.0, "cap_st": -1.0, "dome": .25, "up": .22, "up_st": 2.0, "rattle": .3, "hold": (.075, .12),
             "hp": 300, "lp": 9000, "room": "office", "send": .18},
    # Theo's own, in Lisbon: a modern low, tactile board; the body damped and round, a crisp small cap, quiet returns
    "lisbon": {"body": "buttoned", "body_st": 3.0, "body_len": .035, "body_lp": 3200, "case": (700, 3.0, 1.0),
               "cap": .7, "cap_st": 0.0, "dome": .0, "up": .1, "up_st": 4.0, "rattle": 0.0, "hold": (.065, .1),
               "hp": 180, "lp": 11000, "room": "lisbon", "send": .16},
}
# the wide keys: semitones lower, longer, the stabiliser's wire (space bar), gain
WIDE = {"space": (-3.5, 1.7, .32, 1.0), "shift": (-2.0, 1.3, .12, .7), "ctrl": (-1.5, 1.2, .0, .75),
        "tab": (-1.5, 1.25, .08, .95)}


def key_sound(kb: str, kind: str, seed, up: bool = False):
    """One key going down (or, up=True, coming back up) on keyboard kb ('shop' or 'lisbon'). kind: key (a letter or a
    symbol), space, shift, ctrl, tab. Returns (mono clip, the transient's offset in it)."""
    K, r = KB[kb], rng("key", kb, kind, seed, up)
    g_st, g_len, wire, _ = WIDE.get(kind, (0.0, 1.0, 0.0, 1.0))
    clicks = gadget_clicks()
    if up:                                              # the key coming back up: the cap's lighter tick, a little air
        tick = st(clicks[int(r.integers(0, len(clicks)))], K["up_st"] + g_st * .5 + r.uniform(-1, 1))
        parts = [(filt(tick, "lowpass", 7000), 0, 1.0)]
        if wire and K["rattle"]:
            w = cut(st(M("hit_rattle"), -2 + r.uniform(-.5, .5)), .065, .11, a=.001, r=.02)
            parts.append((filt(w, "lowpass", 5000), .004, .35 * wire / .32))
        y = mix_at(parts)
    else:
        body = cut(st(M(K["body"]), K["body_st"] + g_st + r.uniform(-.8, .8)), 0, K["body_len"] * g_len, a=.0003,
                   r=.6 * K["body_len"] * g_len)
        body = peq(filt(body, "lowpass", K["body_lp"]), *K["case"])          # the case's hollow
        cap = st(clicks[int(r.integers(0, len(clicks)))], K["cap_st"] + g_st + r.uniform(-1.2, 1.2))
        parts = [(body, 0, 1.0), (filt(cap, "lowpass", 8000), .0005, K["cap"] * r.uniform(.8, 1.15))]
        if K["dome"]:                                   # the rubber dome collapsing: a dull tuk under it
            dome = filt(cut(st(M("hit_soft"), -1 + g_st + r.uniform(-.5, .5)), 0, .03, r=.02), "lowpass", 1300)
            parts.append((dome, .001, K["dome"]))
        if K["rattle"] and (wire or r.random() < .3):  # a worn cap rattling, or the space bar's stabiliser wire
            w = cut(st(M("hit_rattle"), -3 + r.uniform(-1, 1)), .065, .12 if wire else .085, a=.001, r=.025)
            parts.append((filt(w, "lowpass", 5000), .008 + r.uniform(0, .006), (wire or .12) * r.uniform(.7, 1.1)))
        if kb == "lisbon":                              # the tactile bump 6 ms before the bottom-out (24 dB under it)
            bump = filt(st(clicks[int(r.integers(0, len(clicks)))], -6 + r.uniform(-1, 1)), "lowpass", 5000)
            parts = [(bump, 0, .06)] + [(x, t + .006, g) for x, t, g in parts]
        y = mix_at(parts)
    y = filt(filt(y, "highpass", K["hp"]), "lowpass", K["lp"])
    return peak1(y), onset(y)


def keystrokes(entry: dict, part: list | None = None) -> list[tuple[np.ndarray, float, float, float]]:
    """Every key of one schedule (cues.json -> keys entry), or keys[part[0]:part[1]]: [(clip, time, gain, pan)], each
    clip placed so its transient lands on the key's time; each key's release a finger's hold later (a shifted
    character's shift lets go just after it; Ctrl after its last W). Varied by key (letters, the space bar, Tab,
    Shift, Ctrl), by its place on the board (pan, a little pitch) and by the rhythm (a key struck fast on the heels
    of another is a touch lighter)."""
    import typist
    kb = entry.get("kb", "shop")
    K = KB[kb]
    keys = entry["keys"][slice(*(part or (None, None)))]
    out, prev = [], None
    r = rng("keystrokes", entry["id"], tuple(part or ()))
    for j, (t, ch, kind) in enumerate(keys):
        kd = {"Shift": "shift", "Ctrl": "ctrl", "Tab": "tab", " ": "space"}.get(ch, "key")
        try:
            x = typist.Key(ch.lower()).x if kd == "key" else {"shift": 1.0, "ctrl": 1.0, "tab": .5, "space": 6.5}[kd]
        except ValueError:
            x = 6.5
        pan = float(np.clip((x - 6.5) / 6.5 * .14, -.14, .14))
        fast = 1.0 if prev is None else float(np.clip((t - prev) / .14, .75, 1.0))
        g = WIDE.get(kd, (0, 1, 0, 1.0))[3] * r.uniform(.82, 1.0) * (.85 + .15 * fast)
        seed = f"{entry['id']}:{j}"
        y, o = key_sound(kb, kd, seed)
        out.append((y, t - o, g, pan))
        if kd == "shift":                               # the shift lets go just after the character it shifted
            nxt = next((k[0] for k in keys[j + 1:] if k[2] != "shift"), t + .1)
            hold = nxt - t + .06
        elif kd == "ctrl":                              # Ctrl lets go after the last W it held
            ws = [k[0] for k in keys[j + 1:] if k[1] == "w"]
            nx = next((k[0] for k in keys[j + 1:] if k[1] == "Ctrl"), None)
            ws = [w for w in ws if nx is None or w < nx]
            hold = (ws[-1] - t + .14) if ws else .2
        else:
            hold = r.uniform(*K["hold"]) * (1.25 if kd == "space" else 1.0)
            if j + 1 < len(keys) and keys[j + 1][0] - t < hold + .02:
                hold = max(.04, keys[j + 1][0] - t - .02)   # rolled keys: this one comes up as the next goes down
        yu, ou = key_sound(kb, kd, seed, up=True)
        out.append((yu, t + hold - ou, K["up"] * g, pan))
        prev = t
    return out


def space_hold(kb: str, seed, release: bool = False):
    """v5: Theo holding Space to talk (Thursday on the shop's keyboard, Lisbon on his own): the space bar down, held for
    the line, and up again."""
    return key_sound(kb, "space", f"hold:{seed}", up=release)


def chair_scrape(seed):
    """v5: Martin giving up and getting up: the chair's legs dragged back over the floorboards (a low juddering scrape:
    the guiro's ratchet slowed right down and the wood scratch under it), the seat creaking as his weight leaves it,
    the cushion's sigh."""
    r = rng("chair_scrape", seed)
    jud = filt(filt(cut(st(M("guiro"), -14 + r.uniform(-.5, .5)), 0, .55, a=.01, r=.18), "lowpass", 1500), "highpass", 110)
    scr = filt(cut(st(M("scratch"), -9), 0, .5, a=.01, r=.2), "lowpass", 2200)
    creak = filt(cut(st(M("rough"), -6 + r.uniform(-.5, .5)), 0, .5, r=.25), "lowpass", 2200)
    seat = filt(cut(st(M("hit_soft"), -9), 0, .25, r=.15), "lowpass", 450)
    sq = filt(st(M("squeak"), -9), "lowpass", 3000)
    y = mix_at([(seat, 0, .5), (creak, .03, .55), (sq, .08, .25), (jud, .1, 1.0), (scr, .12, .45)])
    return peak1(filt(y, "highpass", 70)), onset(y, -30)


def headphones(seed):
    """v5: Theo's headphones set down on the desk: the padded cups' soft thud on the wood, the headband's plastic tick
    a moment after, and the cable settling."""
    r = rng("headphones", seed)
    cups = filt(cut(st(M("hit_soft"), -6 + r.uniform(-.4, .4)), 0, .14, r=.08), "lowpass", 900)
    band = filt(cut(st(M("plastic2"), 4 + r.uniform(-.5, .5)), 0, .04, r=.02), "lowpass", 6000)
    cable = filt(filt(cut(st(M("paper"), -3), 1.0, 1.32, a=.02, r=.15), "lowpass", 3000), "highpass", 600)
    y = mix_at([(cups, 0, 1.0), (band, .045, .35), (cable, .07, .18)])
    return peak1(filt(y, "highpass", 80)), onset(y)


def paper_lift(dur, seed):
    """v5: the tracing paper lifted off Martin's plan after the yes: the sheet's soft swell and crackle as it leaves."""
    r = rng("paper_lift", seed, dur)
    n = int(dur * SR)
    pp = M("paper")
    s0 = int(r.uniform(0, max(.01, len(pp) / SR - dur - .01)) * SR)
    x = filt(filt(pp[s0:s0 + n].copy(), "highpass", 900), "lowpass", 7000)
    x = np.pad(x, (0, max(0, n - len(x))))
    t = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return peak1((x * e).astype(np.float32)), 0.0


def panel_off(seed, k=0):
    """v5, decision 7: one of Theo's modern screens snapping off: a faint tick (the panel's power relay), barely there."""
    r = rng("panel_off", seed, k)
    y = cut(st(M("vinyl"), 7 + r.uniform(-.5, .5) - 2 * (k == 2)), 0, .02, r=.012)
    y = filt(filt(y, "highpass", 1500), "lowpass", 7000)
    return peak1(y), onset(y)


def chime_chord(dur: float = 2.6):
    """The four notes as one chord: the steps have become one."""
    c = M("celeste")
    y = mix_at([(cut(st(c, n), 0, dur, a=.0005, r=.6 * dur), 0, g) for n, g in zip(CHIME, (1.0, .8, .75, .7))])
    y = peak1(filt(filt(y, "lowpass", 6000), "highpass", 200))
    return y, onset(y)


PENTA = [0, 2, 4, 7, 9, 12, 14]                       # D major pentatonic, from D


def pop(seed, k=0):
    """A soft pop in Barnaby's world: a water drip, tuned up the D pentatonic."""
    y = st(M("drip"), -5 + PENTA[k % len(PENTA)] + rng("pop", seed).uniform(-.05, .05))
    y = filt(filt(y, "lowpass", 4200), "highpass", 250)
    y = peak1(y)
    return y, onset(y)


def ding(seed):
    """Checks pass: the celeste on D, with a quiet A above."""
    c = M("celeste")
    y = mix_at([(cut(st(c, 2), 0, 2.2, r=.8), 0, 1.0), (cut(st(c, 9), 0, 1.6, r=.6), .07, .35)])
    y = peak1(filt(y, "lowpass", 7000))
    return y, onset(y)


def timelapse(dur, seed):
    """Time passes: a soft noise swell with a bowl underneath (tuned to D)."""
    sw = M("swell")
    y = speed(sw, len(sw) / SR / (dur + .4))
    bowl = st(M("bowl"), 3)[: len(y)]
    y = filt(y, "lowpass", 4500) + .35 * filt(np.pad(bowl, (0, len(y) - len(bowl))), "lowpass", 1500)
    e = np.minimum(1, np.arange(len(y)) / SR / (.6 * dur))
    return peak1((y * e).astype(np.float32)), 0.0


# the brass counter bell
def _partials(x, t0, freqs, win=.12):
    """Complex amplitude of each partial at t0 (Hann-windowed projection), refined frequency."""
    n = int(win * SR)
    i0 = int(t0 * SR) - n // 2
    seg = x[i0:i0 + n].astype(np.float64)
    w = np.hanning(n)
    tt = (np.arange(n) - n // 2) / SR
    out = []
    for f in freqs:
        best = max(np.linspace(f * .99, f * 1.01, 81), key=lambda g: abs((seg * w * np.exp(-2j * np.pi * g * tt)).sum()))
        c = 2 * (seg * w * np.exp(-2j * np.pi * best * tt)).sum() / w.sum()
        out.append((best, c))
    return out


def bell(soft=False):
    """The brass counter bell. The recording (Core Library 'Bell Cash': a small struck bell with a 1 : 1.52 : 2.28 : 6.6
    partial set) gives the strike and the first 0.2 s; from there a modal model continues each partial with the same
    frequency, amplitude and phase, but the long ring of a counter bell's dome (T60 5 s on the fundamental), with a
    slow beat from each mode's slightly split doublet. Tuned to E6 (the 9th of D: it sits in the score's last chord).
    soft=True: the bell's soft confirm, the strike rounded off and darker."""
    x = M("bell")
    x = st(x, 12 * np.log2(1318.5 / 1296.0))            # E6
    x = x[int(onset(x, -30) * SR):]
    t0, xf = .2, .25
    parts = _partials(x, t0, [1318.5, 1318.5 * 1.515, 1318.5 * 2.282, 1318.5 * 6.6])
    t60 = [5.0, 1.8, 3.4, 1.0]
    beat = [(.9, .15), (1.7, .15), (1.3, .2), (3.1, .15)]  # doublet beat (Hz, depth)
    dur = 6.0
    n = int(dur * SR)
    t = np.arange(n) / SR
    model = np.zeros(n)
    for (f, c), T, (bf, bd) in zip(parts, t60, beat):
        tau = T / 6.9078
        env = np.exp(-np.maximum(t - t0, 0) / tau) * (1 - bd + bd * np.cos(2 * np.pi * bf * np.maximum(t - t0, 0)))
        model += np.real(c * np.exp(2j * np.pi * f * (t - t0))) * env
    w = np.clip((t - t0) / xf, 0, 1)
    w = .5 - .5 * np.cos(np.pi * w)                    # raised-cosine hand-over from the recording to the model
    rec = np.zeros(n)
    rec[: min(n, len(x))] = x[:n]
    # the recording's own decay keeps going under the model (it carries the strike's noise and the room)
    y = rec * (1 - .7 * w) + 1.15 * model * w           # the ring carries on at (a touch over) the strike's level
    y = filt(y.astype(np.float32), "highpass", 400)
    y = cq.fade(y, 0, .5)
    if soft:
        y = filt(y, "lowpass", 3800)
        y = y * (1 - np.exp(-t / .012)).astype(np.float32)
    return peak1(y), 0.0


# ── beds ──
def loop_to(x: np.ndarray, n: int, seed, xf=1.0, lo=0.0, hi=None, ranges=None) -> np.ndarray:
    """Fill n samples (stereo) from random stretches of x[lo:hi] (or of the given (lo, hi) ranges, in seconds), joined
    with equal-power crossfades."""
    r = rng("loop", seed)
    parts = [x[:, int(a * SR): None if b is None else int(b * SR)] for a, b in (ranges or [(lo, hi)])]
    F = int(xf * SR)
    out = np.zeros((2, n + F), np.float32)
    pos, first = 0, True
    while pos < n:
        x = parts[int(r.integers(0, len(parts)))]
        L = x.shape[1]
        seg = min(L, max(F * 3, int(r.uniform(.5, 1) * L)))
        s0 = int(r.integers(0, max(1, L - seg)))
        c = x[:, s0:s0 + seg].copy()
        if not first:
            c[:, :F] *= np.sin(np.linspace(0, np.pi / 2, F))
        c[:, -F:] *= np.cos(np.linspace(0, np.pi / 2, F))
        m = min(c.shape[1], out.shape[1] - pos)
        out[:, pos:pos + m] += c[:, :m]
        pos += seg - F
        first = False
    return out[:, :n]


def gate_env(n, seed, on=.4, min_len=2.0, max_len=7.0, floor=.12):
    """A slow random on/off envelope: someone working, then not."""
    r = rng("gate", seed)
    e = np.zeros(n, np.float32)
    t = 0
    while t < n:
        L = int(r.uniform(min_len, max_len) * SR)
        e[t:t + L] = 1.0 if r.random() < on else floor
        t += L
    return uniform_filter1d(e, int(.6 * SR)).astype(np.float32)


def room_tone(n, seed, lp=180):
    """A low room tone (synth: brown noise, there is no clean room tone in the library)."""
    r = rng("tone", seed)
    x = np.cumsum(r.standard_normal((2, n)), axis=1)
    x = filt(filt(x, "highpass", 30), "lowpass", lp)
    return x / (np.sqrt((x ** 2).mean()) + 1e-12)


def traffic(n, seed, night=False):
    """Road traffic below a window (synth: there is none in the library): low rumble with cars passing, each a swell
    with a slow pan and a slight Doppler-like filter sweep."""
    r = rng("traffic", seed, night)
    base = room_tone(n, seed + 7, lp=260) * (.25 if night else .45)
    t = np.arange(n) / SR
    out = base.copy()
    cars = int(n / SR / (7 if night else 2.8))
    for _ in range(cars):
        c, w = r.uniform(0, n / SR), r.uniform(1.8, 3.5)
        g = np.exp(-((t - c) / w) ** 2) * r.uniform(.4, 1.0)
        i0, i1 = max(0, int((c - 3 * w) * SR)), min(n, int((c + 3 * w) * SR))
        if i1 - i0 < SR:
            continue
        seg = r.standard_normal(i1 - i0)
        seg = cq.tv_biquad(seg, "lowpass", np.linspace(500, 900, i1 - i0) * np.interp(np.arange(i1 - i0), [0, (i1 - i0) / 2, i1 - i0], [.8, 1.3, .7]))
        seg = filt(seg, "highpass", 60)
        p = np.linspace(r.uniform(-.8, -.2), r.uniform(.2, .8), i1 - i0) * (1 if r.random() < .5 else -1)
        gl, gr = cq.pan_gains(p)
        out[0, i0:i1] += 1.2 * seg * g[i0:i1] * gl
        out[1, i0:i1] += 1.2 * seg * g[i0:i1] * gr
    return out


def radio_speaker(x):
    """A small radio's speaker, then a wall: band-limited, a little saturated, boxy."""
    y = filt(filt(x, "highpass", 450), "lowpass", 3000)
    y = peq(y, 1100, 4.0, 1.4)
    y = np.tanh(2.5 * y / (np.abs(y).max() + 1e-9)) / 2.5
    return filt(y.astype(np.float32), "lowpass", 2400)


def clear_of_words(hush: np.ndarray | None, n: int) -> np.ndarray:
    """1 where nobody speaks, 0 under the words (and 0.5 s before / 0.4 s after them), with 120 ms ramps: the voice
    envelope (0-1) over a bed's span, widened. Used to keep the workshop's tool clinks out from under the dialogue."""
    if hush is None:
        return np.ones(n, np.float32)
    h = np.pad(np.asarray(hush, np.float32)[:n], (0, max(0, n - len(hush))))
    busy = (h > .05).astype(np.float32)
    busy = maximum_filter1d(busy, int(.9 * SR), origin=-int(.05 * SR))       # 0.5 s ahead, 0.4 s behind
    return (1 - uniform_filter1d(busy, int(.12 * SR))).clip(0, 1).astype(np.float32)


CLINK = .55                                            # the workshop's tool clinks against its room tone (.7)


def work_in_pauses(free: np.ndarray, seed: int, p: float, min_gap: float = 1.2, burst=(.6, 1.6)) -> np.ndarray:
    """Someone at the parts trays, only between lines: each pause in the dialogue (`free` ~ 1) of at least `min_gap` s
    gets one short burst with probability `p`, `burst` s long, somewhere inside the pause; 150 ms fades; 0 elsewhere."""
    r = rng("pauses", seed)
    n = len(free)
    d = np.diff(np.concatenate([[0], (free > .99).astype(np.int8), [0]]))
    g = np.zeros(n, np.float32)
    for a, b in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]):
        L = (b - a) / SR
        if L < min_gap or r.random() >= p:
            continue
        dur = min(L - .3, r.uniform(*burst))
        s0 = a + int(r.uniform(.15, max(.15, L - dur - .15)) * SR)
        g[s0: s0 + int(dur * SR)] = 1.0
    return (uniform_filter1d(g, int(.15 * SR)) * free).astype(np.float32)


def bed(typ: str, n: int, seed: int, hush: np.ndarray | None = None, clink_force: np.ndarray | None = None,
        clink_mul: np.ndarray | None = None) -> np.ndarray:
    """A stereo ambience bed of n samples, normalised to unit RMS (levels are set in BED_GAIN). `hush`: the voice
    envelope over the bed's span (the workshop's clinks stay out from under it). v4: `clink_force` / `clink_mul` (0-1
    over the span) force the workshop's tools on or take them out (the lull, see lull_shape)."""
    def unit(x):
        x = filt(x, "highpass", 45)
        return x / (np.sqrt((x ** 2).mean()) + 1e-12)

    if typ == "rain":                                  # rain on the window: the steady stretch, softened by the glass
        x = loop_to(S("rain"), n, seed, xf=2.0, ranges=[(8.0, 22.5), (52.0, 64.0)])   # no gusts, no train
        x = tame(shelf(filt(filt(x, "highpass", 110), "lowpass", 7500), 2500, -3.0), -16, 2)
        return unit(x)
    if typ == "fan":                                   # the PC's fan: the machine loop, spun up from rest
        m = loop_to(S("machine"), n + SR, seed, xf=.5)
        t = np.arange(n) / SR
        rate = .25 + .75 * np.minimum(1, t / 1.6) ** .7
        pos = np.cumsum(rate)
        y = np.stack([np.interp(pos, np.arange(m.shape[1]), m[c]) for c in range(2)]).astype(np.float32)
        y = filt(filt(y, "highpass", 70), "lowpass", 3200)
        y = y * np.minimum(1, t / 1.0).astype(np.float32)
        return unit(y)
    if typ == "radio":                                 # a radio far off in the workshop
        x = loop_to(S("radio"), n, seed, xf=1.5)
        return unit(radio_speaker(x.mean(0))[None, :].repeat(2, 0))
    if typ == "office_night":                          # the back office at night: room tone, a distant machine hum
        tone = room_tone(n, seed, lp=160)
        hum = loop_to(S("machine"), n, seed + 1, xf=.5)
        hum = filt(st(hum, -5)[:, :n], "lowpass", 400)
        hum = np.pad(hum, ((0, 0), (0, n - hum.shape[1])))
        return unit(tone + .5 * hum / (np.sqrt((hum ** 2).mean()) + 1e-12))
    if typ in ("workshop", "bustle"):                  # the workshop: room tone and tools now and then (no voices)
        busy = typ == "bustle"
        tone = room_tone(n, seed, lp=220)
        nuts = loop_to(S("nuts"), n, seed + 1, xf=1.0)
        # v2.4: the clinks thinned - fewer, quieter, and never under the dialogue. With the voice envelope (`hush`) they
        # come only in the pauses between lines (a short burst in some of the pauses, see work_in_pauses); without it,
        # on a sparse random gate. The bed's level is the room tone's, so taking clinks out doesn't lift the rest.
        k = 1 / (np.sqrt((filt(.7 * tone, "highpass", 45) ** 2).mean()) + 1e-12)
        nuts = tame(filt(filt(nuts, "lowpass", 5000), "highpass", 300), -30, 4)
        nuts = nuts / (np.sqrt((nuts ** 2).mean()) + 1e-12)               # unit RMS while they sound
        free = clear_of_words(hush, n)
        if hush is not None:
            gate = work_in_pauses(free, seed + 2, p=.65 if busy else .5)
        else:
            gate = gate_env(n, seed + 2, on=.22 if busy else .12, min_len=1.0, max_len=2.5, floor=0.0)
        if clink_force is not None:
            gate = np.maximum(gate, clink_force[:n])
        if clink_mul is not None:
            gate = gate * clink_mul[:n]
        y = .7 * tone + CLINK * nuts * gate
        if busy:                                       # Tuesday: more hands at the trays, a mug now and then
            cups = filt(loop_to(S("cups"), n, seed + 5, xf=.5), "lowpass", 6000)
            cups = cups / (np.sqrt((cups ** 2).mean()) + 1e-12)
            cg = (work_in_pauses(free, seed + 6, p=.2, burst=(.4, .9)) if hush is not None
                  else gate_env(n, seed + 6, on=.08, floor=0))
            y = y + .5 * CLINK * cups * cg
        return (filt(y, "highpass", 45) * k).astype(np.float32)
    if typ in ("street", "street_night"):              # below Theo's window in Lisbon: traffic, birds, night air
        night = typ == "street_night"
        y = traffic(n, seed, night)
        y = y / (np.sqrt((y ** 2).mean()) + 1e-12)
        if night:
            wind = filt(loop_to(S("wind"), n, seed + 5, xf=1.0, lo=0.0, hi=5.5), "lowpass", 2500)
            wind = wind / (np.sqrt((wind ** 2).mean()) + 1e-12)
            y = y + .35 * wind
        else:
            birds = filt(loop_to(S("birds"), n, seed + 5, xf=1.0), "highpass", 1500)
            birds = birds / (np.sqrt((birds ** 2).mean()) + 1e-12)
            y = y + .2 * birds
        return unit(filt(y, "lowpass", 6000 if not night else 4500))   # through the window
    raise ValueError(typ)


# the level audit's categories (check.py --levels)
CATEGORIES = {
    "rain": {"rain"}, "fan (2009 PC)": {"fan"}, "radio (scene 1)": {"radio"}, "room tone (back office)": {"office_night"},
    "workshop": {"workshop"}, "workshop, Tuesday": {"bustle"}, "Lisbon street": {"street"},
    "Lisbon street, night": {"street_night"},
    "foley": {"key_tap", "lamp_click", "lamp_on", "key_turn", "keys_jingle", "clunk", "compressor", "freewheel", "hdd",
              "typing", "chair", "cup", "coat", "door_shop", "door_lisbon", "shutter", "radio_off",
              "footsteps", "tape", "chair_scrape", "headphones", "space_press", "space_release", "panel_off"},
    "UI (clicks, reload, pops, ticks)": {"tab", "tab_close", "mouse_click", "dblclick", "talk_press", "talk_release",
                                         "reload", "pop", "ding", "tick"},
    "worlds (steps, chimes, drawer, soft bells, swell, stamps, pen, pencil, hologram)": {
        "step", "chime", "chime_chord", "drawer", "bell_soft", "timelapse", "stamp", "pen", "pencil", "shimmer", "lit",
        "paper"},
    "the bell": {"bell"},
}

# ambience levels as RMS before the master (the voices sit near -20 dBFS RMS)
# v2.4: every bed 4.4 dB lower than v2.3 (x 0.6), the opening rain and the PC fan 6 dB lower (x 0.5). The workshop
# beds are now levelled by their room tone alone (3 dB under its v2.3 share); most of their drop is the thinned clinks.
BED_GAIN = {"rain": .003, "fan": .002, "radio": .0021, "office_night": .003, "workshop": .0039, "bustle": .0054,
            "street": .0048, "street_night": .0039}   # the beds well under the dialogue (SOUND.md, levels table)
BED_PAN = {"fan": -.25, "radio": .45}
# v3: the opening's beds come up where nobody speaks (dB at the full wordless envelope; under the words they are as in
# v2.4, ducked 4 dB): the rain, the PC fan, the radio and the room tone sit at about -32 LUFS short-term before line 55
# and in the opening's other wordless stretches. The rain carries the lamp-off (v4: marks.slot_click to marks.monday; v3: from marks.key): more again.
BED_LIFT = {"rain": 10.0, "fan": 10.0, "radio": 10.0, "office_night": 10.0}
RAIN_LAMP_LIFT = 3.0
OPEN_FADE = .8                                         # the beds that start the film come up with the picture (0.3 s)
STAMP_GAIN = .16                                       # a revision stamp at the cue's gain .45 (PASSED: .5)
TICK_GAIN = .1                                         # a build tick at the cue's gain .14 (the sixth: .2)
# v4 one-shots at the cue's gain (layout.py's defaults in brackets)
FOOT_GAIN = .085                                       # Martin's footsteps [.4]
TAPE_GAIN = .09                                        # the parcel tape [.4]
KEYS_GAIN = .13                                        # a keystroke [.4] (v5: per key, on its own time)
SHIMMER_GAIN = .07                                     # the hologram's scan shimmer and its 23 ticks [.35]
LIT_GAIN = .06                                         # a lit endpoint's glass tone [.3]
PEN_GAIN = .05                                         # Synapse's pen [.3]
PENCIL_GAIN = .055                                     # Barnaby's pencil [.3]
TALK_PRESS_GAIN, TALK_RELEASE_GAIN = .13, .05          # "Hold to talk": a soft press, a lighter release [.4]
# v5: every pointer press and every talk press/release a few dB louder than v4, with a little more presence at 3.2 kHz,
# so they read on a laptop's speakers (the director, v4: "add click sounds everywhere there are clicks")
CLICK_UP_DB, CLICK_PRESENCE_DB = 4.0, 2.0
PAPER_GAIN = .045                                      # the tracing paper lifting [.3]
PANEL_GAIN = .012                                      # Theo's screens snapping off: a faint tick [.25]
SHIMMER_LONG = .7                                      # a build longer than 2.5 s runs under a line: softer
PEN_MODE_GAIN = {"cloud": 1.0, "line": .8, "mark": .9, "write": 1.0, "sig": 1.0, "passage": 1.0}
# v4: the hand-back's third lap runs in triplets under "And Jana's." (proposal 5), so Barnaby's steps and the chimes
# step back 6 dB wherever they land inside a line's speech (v3's laps ran between the lines)
UNDER_WORDS, UNDER_WORDS_DB = {"step", "chime"}, -6.0

SOURCES = {
    "tab": [P["cassette"], P["vinyl"]],
    "tab_close": [P["cassette"], P["vinyl"]],
    "mouse_click": [P["cassette"], P["vinyl"]],
    "key_tap": [P["coin"], P["plastic2"]],
    "lamp_click": [P["cassette"], P["vinyl"]],
    "key_turn": [P["lock"]],
    "keys_jingle": [P["jingle"]],
    "radio_off": [P["vinyl"], P["cassette"]],
    "shutter": [P["clatter"], P["machine"], P["metal"]],
    "chair": [P["hit_soft"], P["rough"], P["squeak"], P["breath"]],
    "lamp_on": [P["cassette"], P["vinyl"]],
    "cup": [P["cups"]],
    "coat": [P["paper"], P["maracas"]],
    "door_shop": [P["rough"], P["lock"]],
    "door_lisbon": [P["rough"], P["lock"]],
    "clunk": [P["hit_hard"], P["metal"], P["pan"]],
    "compressor": [P["machine"], P["sink"]],
    "freewheel": [P["tiny"]],
    "hdd": [P["tiny"]],
    "reload": [P["tiny"], P["machine"]],
    "step": [P["hit_soft"], P["marimba"]],
    "drawer": [P["scratch"], P["wood_low"]],
    "pop": [P["drip"]],
    "ding": [P["celeste"]],
    "timelapse": [P["swell"], P["bowl"]],
    "bell": [P["bell"], "modal ring (fitted to the sample)"],
    "bell_soft": [P["bell"], "modal ring (fitted to the sample)"],
    "rain": [P["rain"]],
    "fan": [P["machine"]],
    "radio": [P["radio"]],
    "office_night": ["synth: room tone", P["machine"]],
    "workshop": ["synth: room tone", P["nuts"]],
    "bustle": ["synth: room tone", P["nuts"], P["cups"]],
    "chime": [P["celeste"]],
    "chime_chord": [P["celeste"]],
    "street": ["synth: traffic", P["birds"]],
    "street_night": ["synth: traffic", P["wind"]],
    "stamp": [P["slap"], P["hit_soft"], P["wood_dark"], P["paper"]],
    "footsteps": [P["hit_soft"], P["rug"], P["clog"], P["rough"]],
    "tape": [P["guiro"], P["dirt"], P["tear"]],
    "typing": [P["plastic1"], P["buttoned"], P["gadget"], P["hit_soft"], P["hit_rattle"]],
    "space_press": [P["plastic1"], P["buttoned"], P["gadget"], P["hit_rattle"]],
    "space_release": [P["gadget"], P["hit_rattle"]],
    "chair_scrape": [P["guiro"], P["scratch"], P["rough"], P["hit_soft"], P["squeak"]],
    "headphones": [P["hit_soft"], P["plastic2"], P["paper"]],
    "paper": [P["paper"]],
    "panel_off": [P["vinyl"]],
    "dblclick": [P["cassette"], P["vinyl"]],
    "talk_press": [P["cassette"]],
    "talk_release": [P["vinyl"]],
    "shimmer": [P["riser"], P["shield"], P["ping"]],
    "lit": [P["glass"]],
    "pen": [P["paper"]],
    "pencil": [P["scratch"], P["paper"]],
    "tick": [P["celeste"]],
}


# how each kind of cue is built and placed (SOUND.md is generated from this, SOURCES and the measurements)
V3_LIFT = ("; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; "
           "down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4")
LOUD = "; v5: 4 dB louder than v4 and +2 dB at 3.2 kHz, so it reads on a laptop's speakers"
PROCESS = {
    "tab": "old shop mouse: the cassette's latch (from 46 ms) -1 st (down) + vinyl click +4 st 85 ms later (up); HP 380 Hz, LP 9 kHz, "
           "+3 dB at 2.6 kHz; fast peak compressor; a little width; office room 22 %; pan follows the tab a little"
           + LOUD,
    "tab_close": "as tab, a little lighter",
    "mouse_click": "the shop: as tab (the old shop mouse). Lisbon: Theo's modern mouse, +2.5 st, shorter, HP 600 Hz, "
                   "+3 dB at 3.4 kHz, Lisbon room" + LOUD,
    "key_tap": "the coin's first impact only (45-200 ms: the ring damped by the keys), HP 900 Hz, on a plastic tap -2 st "
               "LP 5 kHz; fast compressor; office room 18 %",
    "lamp_click": "vinyl click +2 st, then the cassette latch -4 st 12 ms later; HP 250 Hz, LP 8 kHz, +2 dB at 1.8 kHz; "
                  "fast compressor; panned left (the lamp); office room",
    "key_turn": "the lock recording as is (lead-in trimmed): the key in, the turn, the bolt; HP 140 Hz, LP 11 kHz, -2 dB "
                "at 3.2 kHz; fast compressor; office room 25 %; the score ducks 5 dB around it",
    "keys_jingle": "two overlapping handfuls of the jingle (+-0.5 st), HP 500 Hz, LP 6 kHz; "
                   "off-screen: workshop room 70 %, panned left, low",
    "clunk": "the lever's crack (hit, +-1 st) + the jaw's clunk (metal impact -2 st, 35 ms later) + a short pan ring; "
             "HP 70 Hz, LP 5 kHz; off-screen: workshop room 75 %, panned right, low",
    "compressor": "a 1.2 s run: the machine loop varispeed-spun up (0.55 -> 1.0 in 0.35 s), LP 2.2 kHz, a 9-24 Hz chug, air "
                  "hiss (sink noise, BP 1.2-6 kHz); off-screen: workshop room 80 %, panned right",
    "freewheel": "12 ms grains of the tiny perc +6 st at 24 Hz slowing to 5 Hz, HP 1.5 kHz; off-screen: workshop room; "
                 "v4: the cue's own length (the lull's wheel spins down over 2.4 s)",
    "hdd": "10 ms grains of the tiny perc (-3..+2 st) at irregular seek intervals, HP 400 Hz, LP 6.5 kHz, a +5 dB "
           "resonance at 900 Hz (the drive cage); under the desk, left; office room 12 %",
    "reload": "a 0.55 s burst of the drive's seeks + the fan bed rising and falling over 1.8 s",
    "typing": "v5: one sound per scheduled keystroke (cues.json -> keys, typist.py's human typing; the transient on the "
              "key's time, so the letter and the sound share a frame). The shop's worn 2009 board: the cap bottoming "
              "out (Perc Plastic 1 +5 st, 45 ms, LP 5 kHz, the case's hollow +3 dB at 1.4 kHz), the cap's edge (one of "
              "17 small plastic clicks cut from Gadget LDre, -1 st), the rubber dome's dull tuk (soft hit, LP 1.3 kHz), "
              "a worn cap's rattle on about a third of the keys; HP 300 Hz; the key back up a finger's hold later "
              "(75-120 ms) as a lighter click (centroid ~1.5 kHz down, ~3.4 kHz up). Theo's board in Lisbon: a damped "
              "round body (E-Perc Buttoned +3 st, 35 ms, LP 3.2 kHz, +3 dB at 700 Hz), a crisp small cap, the tactile "
              "bump 6 ms before, quiet returns, no rattle; HP 180 Hz. The space "
              "bar -3.5 st, longer, with its stabiliser wire (Perc Hit Rattle) on the old board; Shift -2 st and "
              "softer, Ctrl -1.5 st, Tab -1.5 st; each key's pitch, level and pan (+-0.14 across the board) varied; "
              "office or Lisbon room 16-18 %",
    "space_press": "v5: Theo holds Space to talk (Thursday: the shop's board; Lisbon: his own): the space bar down",
    "space_release": "the space bar back up after the line, lighter (with the old board's stabiliser wire)",
    "chair_scrape": "v5: Martin gets up: the chair's legs dragged back over the boards (the guiro's ratchet -14 st, LP 1.5 "
                    "kHz, and the wood scratch -9 st), the seat's creak (rough wood -6 st), the spring and the cushion; "
                    "office room 22 %",
    "headphones": "v5: Theo's headphones on the desk: the padded cups (soft hit -6 st, LP 900 Hz), the band's plastic "
                  "tick 45 ms later (+4 st, 35 %), the cable settling (paper texture, BP 600 Hz-3 kHz, 18 %); office room",
    "paper": "v5: the tracing paper lifting off Martin's plan: the paper texture, BP 900 Hz-7 kHz, a soft swell over "
             "0.8 s; world room 30 %",
    "panel_off": "v5: one of Theo's screens snapping off (decision 7): a faint relay tick (the vinyl click +7 st, 20 ms, "
                 "BP 1.5-7 kHz), the laptop's a touch lower; barely there; Lisbon room",
    "dblclick": "the shop mouse (as mouse_click) twice, 0.16 s apart (the pointer's presses), the second at 85 % "
                "weight; office room" + LOUD,
    "talk_press": "Martin holds 'Hold to talk' (scenes 3-6; v5: Priya too, scene 7): the shop mouse's latch alone (the "
                  "cassette's latch from 46 ms, -1.5 st +-0.6), HP 380 Hz, LP 7 kHz, +1.5 dB at 2.6 kHz; softer than a "
                  "click; office room; v5: 0.72 s before the first word Barnaby hears (the talk beat)" + LOUD,
    "talk_release": "he lets go: the mouse's click coming up (vinyl click +4 st, 35 ms), the same filters, about a third "
                    "of the press's level; office room; v5: 0.12 s after the line's last word" + LOUD,
    "footsteps": "Martin's shoes on the back office's floorboards, a step every 0.55 s (+-0.04) over the cue: the sole's "
                 "weight (soft hit -8 st LP 700 Hz), the heel (the muffled wood knock -3 st LP 2.2 kHz) and the board "
                 "(the wood clack -9 st LP 1.6 kHz, 40 %); the boards creak under the third and fifth (rough wood -9 st "
                 "LP 1.1 kHz); a little louder as he comes in; HP 60 Hz; office room 20 %; v5, going away (Martin "
                 "leaving the PC): each step softer, to 0.45, the heel closing from 2.2 to 1.2 kHz, panned left, 30 % "
                 "room",
    "tape": "parcel tape off a roll: three copies of the guiro's scrape at 1.2x, 1.3x and 1.42x (offset, each speeding "
            "up 25 % over the 0.55 s pull: a dense ratchet without pitching it up), HP 700 Hz LP 5 kHz (4th order), with "
            "vinyl dirt at 1.3x (BP 1.2-6 kHz, 35 %) for the adhesive, then the tear -2 st LP 6 kHz; HP 300 Hz; "
            "off-screen right (Theo packing), office room 30 %",
    "shimmer": "v5: a hologram built out of its code, on the comp's own timeline (C3's COMP.timeline via "
               "holo_ticks.json; stereo): each file read a 0.35 s patter of tiny pings (the ping +9 st +-2, HP 2.5 kHz, "
               "about 12 a second, uneven, scattered); under it the grainy electric texture (HP 900 Hz LP 3.5 kHz) and "
               "the riser's white noise band-passed and swept 1.2 -> 5 kHz (Q 1.2), rising to the last landing and "
               "settling after; one soft tick as each route lands (the ping -5 st, 50 ms, LP 6 kHz HP 800 Hz; 23 on "
               "Thursday, 13 for Quorum, 28 for the render box), drifting left to right; a build longer than 2.5 s 3 dB "
               "softer (it runs under a line); world room 35 %",
    "lit": "the glass tone tuned up the D major pentatonic, one per lit endpoint (D6 E6 F#6 A6 B6 D7), 0.5 s, LP 7 kHz "
           "HP 400 Hz; panned left to right; world room 40 %",
    "pencil": "graphite on tracing paper: 40 ms Hann grains of the wood scratch (-5 st) overlapped every 18 ms into "
              "strokes of 0.15-0.5 s, on the paper texture (LP 2.5 kHz, 40 %), lifts of 0.05-0.18 s between; HP 450 "
              "Hz, LP 3.2 kHz (the low-passed scratch); world room 25 %",
    "pen": "v5: ink on paper, only while the pen touches it (cues.json -> writing -> pen_down: the comp's natural pace, "
           "silent in its flights): the paper texture HP 1.8 kHz LP 6 kHz in the stroke's own gesture: a cloud scallop "
           "by scallop (~0.085 s each, easing into every cusp), the leader one ruled stroke, the mark two short "
           "strokes, letters in quick strokes (0.06-0.2 s, a 7-11 Hz flutter, a beat at word spaces), the signature "
           "one fluent run, the passage one long steady line; world room 25 %",
    "tick": "v4: the Build's six steps, one short celeste note each (0.54 s): D5, F#5, A5, D6, F#6 (-10, -6, -3, +2, "
            "+6 st); the sixth (every check, 23 of 23) the fullest: D5 F#5 A5 D6 together, 14 ms apart, 1.1 s; LP 6 "
            "kHz HP 250 Hz; panned left to right; world room 35 %",
    "step": "a soft hit -5 st LP 1.4 kHz + a cloth-mallet marimba note an octave down (D or A, alternate feet) LP 900 Hz; "
            "Barnaby's world room 30 %; alternate pan +-0.08 (the marimba is on D or A)",
    "radio_off": "a dry switch: vinyl click -2 st + the cassette latch -5 st, HP 300 Hz, LP 6 kHz; through the workshop "
                 "door (workshop room 60 %, right); the radio bed stops on it",
    "shutter": "the metallic clatter -5 st, looped (forward, reversed) to the cue's length and pulsed at 9-14 slats a second, "
               "BP 250 Hz-4.5 kHz, a little rumble (machine loop -8 st LP 300 Hz), and the bottom bar landing (metal impact -4 st, LP 3.5 "
               "kHz) at the end; off-screen: workshop room 85 %, right, low",
    "chair": "the cushion (soft hit -8 st LP 500 Hz), the seat's creak (rough wood -5 st LP 2.5 kHz), the spring's squeak "
             "-7 st LP 4 kHz, and a breath out 0.45 s later (the breath riser's tail, BP 250 Hz-2.8 kHz); office room 20 %",
    "lamp_on": "as lamp_click (another take of the same switch)",
    "cup": "one clink from the tea-cups recording (2.865-3.35 s) and a small settle (3.935 s) 75 ms later, HP 350 Hz; "
           "Lisbon room 22 %",
    "coat": "the paper rustle -4 st LP 3 kHz (cloth) between two sleeve swishes (soft maracas -10 st LP 2.2 kHz); "
            "off-screen: workshop room 45 %, left, low",
    "door_shop": "a door = its wooden body (rough low wood -7 st, LP 1.2 kHz) + the latch (the lock's bolt, LP 5 kHz); the "
                 "back-office door, then 1.7 s later the shop door, bigger, darker (LP 2.5 kHz), further off (90 % room)",
    "door_lisbon": "the same door, smaller, LP 3.5 kHz, off in Theo's flat (Lisbon room 70 %), right",
    "drawer": "the wood scratch -7 st (a slow slide, LP 3.5 kHz, rising) and a dry wood knock -3 st as it stops; world room",
    "pop": "a water drip tuned up the D major pentatonic, LP 4.2 kHz, HP 250 Hz; six rising pops 75 ms apart for 'six "
           "light up', two for 'two rows change'; world room 40 %",
    "ding": "v3: the Build's four steps tick, one short celeste note each (0.5 s), the hand-back figure D5, F#5, A5, D6 "
            "(-10, -6, -3, +2 st), LP 6 kHz, panned left to right; world room 35 %. (A 'checks pass' ding without a step "
            "number would be the celeste on D (+2 st) with a quiet A above 70 ms later, LP 7 kHz; world room 45 %.)",
    "stamp": "v4 (FIX_PLAN rule 19): the yes signed on a change's note; v3's design: a rubber stamp on the drawing, "
             "dry and short (0.15 s; PASSED 0.2 s, not used in v4): a flat slap -3 st (PASSED -4.5) "
             "BP 140 Hz-2.6 kHz (the rubber face on the paper) + a soft hit -5 st (-7) LP 900 Hz (the handle's weight) + "
             "a dull wood knock -3 st LP 1.5 kHz (the desk) + a 25 ms grain of the paper texture HP 2.5 kHz; HP 90 Hz, "
             "-3 dB at 3 kHz; fast peak compressor; world room 8 %",
    "timelapse": "a noise swell varispeeded to the cue's length, LP 4.5 kHz, with a singing bowl +3 st (B -> D) LP 1.5 kHz; "
                 "world room",
    "bell": "the counter bell: Bell Cash tuned +0.3 st to E6; the recording's strike for 0.2 s, then a modal ring fitted to "
            "its own four partials (1318, 1998, 3009, 8700 Hz: amplitude and phase measured at 0.2 s; T60 5.0, 1.8, 3.4, "
            "1.0 s; slow doublet beats), a raised-cosine hand-over over 0.25 s with the recording kept at 30 % under it; "
            "HP 400 Hz; office room 35 % (50 % for the last bell) plus an air halo in the world room; the score ducks "
            "3 dB for the last one",
    "bell_soft": "the same bell, its strike rounded (12 ms attack) and darker (LP 3.8 kHz), lower, world room 70 %",
    "rain": "rain on the window: random 7-15 s stretches of the steady rain (2 s crossfades), HP 110 Hz, LP 7.5 kHz, "
            "-3 dB shelf above 2.5 kHz (the glass), gentle peak compression" + V3_LIFT +
            "; from Theo's handover beat after 'Noted.' (v3: the key) to Monday a further 3 dB: the rain carries the "
            "handover, the lamp-off and the time-lapse",
    "fan": "the machine loop varispeeded up from 25 % over 1.6 s (the fan spinning up), BP 70 Hz-3.2 kHz, panned left"
           + V3_LIFT,
    "radio": "the radio recording through a small speaker (BP 450 Hz-3 kHz, +4 dB at 1.1 kHz, soft saturation, LP 2.4 "
             "kHz), panned right, very low" + V3_LIFT,
    "office_night": "a low room tone (synth: brown noise LP 160 Hz) with the machine loop -5 st LP 400 Hz under it"
                    + V3_LIFT,
    "workshop": "room tone (synth) + tools now and then (the parts trays: nuts and bolts, BP 300 Hz-5 kHz, peak-compressed "
                "hard so no clink pokes out), thinned in v2.4: only in the pauses between lines (from 0.4 s after one to "
                "0.5 s before the next), a 0.6-1.6 s burst in half the pauses of 1.2 s or more, quieter; no voices, no radio; "
                "v4, the lull: up 6 dB on the cut to the empty desk with the tools going (he's back at the bikes), thinned "
                "to room tone (-4 dB, no tools) through the dissolve to dusk, back over 1.5 s after the lamp",
    "bustle": "the same, busier (a burst in 65 % of the pauses), and a mug now and then (20 % of the pauses); no voices",
    "street": "traffic below the window (synth: a rumble and passing cars, each a filtered noise swell with a slow pan) + "
              "birds (HP 1.5 kHz); LP 6 kHz (the window); no voices",
    "street_night": "sparser traffic (synth) + night air (wind, LP 2.5 kHz); LP 4.5 kHz",
    "chime": "the hand-back figure, one note per step: the celeste tuned to D5, F#5, A5, D6 (-10, -6, -3, +2 st), cut to "
             "1.2x the step interval (0.9 s, 0.45 s, 0.3 s: v4's laps in quarters, eighths and triplets on the score's "
             "beat), LP 6 kHz; panned left to right across the four stops; world room 35 %",
    "chime_chord": "the four notes at once (D5 F#5 A5 D6), 2.6 s, LP 6 kHz; world room 45 %; v4: when the shortcut is "
                   "made (compose_made) and on Tom's one step",
}


def handback_chimes(cues: dict) -> list[dict]:
    """Scene 5: each of a hand-back's four stops (the job, the customer, a text, the status) gets one note of the same
    figure, D-F#-A-D, on the laps' marks (lap<n>_1..4: quarters, eighths, then triplets on the score's grid, so the
    figure sits on the music's beat). When Synapse has made the shortcut (compose_made), and for Tom's one step (walk4),
    the four notes sound as one chord. (v3 placed them on the walk marks and the passage.)"""
    mk = cues["marks"]
    out = []
    for n in (1, 2, 3):
        ts = [mk.get(f"lap{n}_{k}") for k in (1, 2, 3, 4)]
        if None in ts:
            continue
        iv = (ts[-1] - ts[0]) / 3
        dur = float(np.clip(1.2 * iv, .18, .9))          # each note as long as its step: crisper as he speeds up
        out += [{"t": t, "type": "chime", "note": k, "dur": round(dur, 3), "gain": .3,
                 "label": f"hand-back chime {k + 1}/4 ({STEPS4[k]}), lap {n}"} for k, t in enumerate(ts)]
    made = mk.get("compose_made", mk.get("passage"))
    if made is not None:
        out.append({"t": round(made, 3), "type": "chime_chord", "gain": .3,
                    "label": "the shortcut made: the four notes as one chord"})
    if "walk4" in mk:
        out.append({"t": round(mk["walk4"] + .05, 3), "type": "chime_chord", "gain": .26,
                    "label": "Tom's Brompton in one step: the chord once"})
    return out


LULL_UP, LULL_DOWN = 6.0, -4.0                         # dB: the lull's workshop, then the shop at dusk


def lull_shape(mk: dict, tt: np.ndarray):
    """v4, scene 6's lull (proposal 5b, L1): Martin is back at the bikes, so on the cut to the empty desk the workshop
    comes up 6 dB with the tools going the whole time (clinks forced on); through the dissolve to dusk it thins to room
    tone (the clinks stop, -4 dB) and stays there until the lamp; after the lamp it returns to the scene's evening
    workshop over 1.5 s. Returns (clink force, clink multiplier, level) over the bed's times tt."""
    a, b, c, d = mk["lull"], mk["lull_dissolve"], mk["lull_dusk"], mk["lamp_on"]
    ramp = lambda x0, x1: np.clip((tt - x0) / (x1 - x0), 0, 1)
    up, down, back = ramp(a - .15, a + .35), ramp(b, c), ramp(d, d + 1.5)
    lvl = LULL_UP * up * (1 - down) + LULL_DOWN * down * (1 - back)
    force = up * (1 - ramp(b, b + .8))
    mul = 1 - down * (1 - back)
    return force.astype(np.float32), mul.astype(np.float32), cq.db(lvl).astype(np.float32)


def extra_cues(cues: dict) -> list[dict]:
    """Effects the beat sheet describes but cues.json -> sfx does not carry (voice timing is not ours to change):
    Barnaby's steps across the workshop floor and the parts drawer in scene 3, and the back office's night tone."""
    mk = cues["marks"]
    # the film walks him from marks.walk to drawer 1 by marks.pads_callout - 0.15 (video/v2/film/scenes/s3.js)
    t0, t1 = mk["walk"] + .15, mk["pads_callout"] - .35
    n = int((t1 - t0) / .42) + 1
    out = [{"t": round(t0 + k * (t1 - t0) / max(1, n - 1), 3), "type": "step", "gain": .13 if 0 < k < n - 1 else .1,
            "label": "Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout)"}
           for k in range(n)]
    out += handback_chimes(cues)
    out.append({"t": round(mk["shelf"] + .3, 3), "type": "drawer", "gain": .3,
                "label": "drawer 1 of the parts cabinet slides open in the shelf shot (derived from marks.shelf)"})
    out.append({"t": 0.0, "type": "office_night", "level": 1.0, "fade_in": 2.5, "until": mk["timelapse"] + 1.6,
                "label": "the back office at night (derived: scenes 1-2)"})
    out.append({"t": mk["shop_night"], "type": "office_night", "level": .8, "fade_in": 1.2, "until": mk["end"],
                "label": "the back office at night (derived: scene 9)"})
    return out


def bed_lift_db(cues: dict, typ: str, t: float, m: int, lift: np.ndarray | None) -> np.ndarray | None:
    """v3: how far (dB, per sample over the bed's m samples from t) a bed comes up where nobody speaks. `lift` is the
    film's wordless envelope (score_v2.wordless: 1 in the stretches without dialogue, 0 under it, with ramps). Only the
    opening's beds (scenes 1-2 and the lamp-off, before marks.monday) come up; the rain carries the lamp-off (from
    marks.slot_click, Theo's handover beat after "Noted." (v3: marks.key), to marks.monday it comes up further)."""
    if lift is None or typ not in BED_LIFT or t >= cues["marks"]["monday"]:
        return None
    i0 = int(round(t * SR))
    w = np.pad(np.asarray(lift[i0: i0 + m], np.float32), (0, max(0, m - len(lift[i0: i0 + m]))))
    d = BED_LIFT[typ] * w
    if typ == "rain":
        tt = t + np.arange(m) / SR
        mk = cues["marks"]
        k0, k1 = mk.get("slot_click", mk.get("key")), mk["monday"]     # v4: from Theo's handover beat (v3: the key)
        span = np.clip(np.minimum((tt - (k0 - 1.0)) / 1.0, (k1 - tt) / 1.0), 0, 1)     # 1 s in and out
        d = d + RAIN_LAMP_LIFT * w * span
    return d.astype(np.float32)


def render(cues: dict, n: int, voice_env: np.ndarray | None = None, only: set | None = None,
           lift: np.ndarray | None = None):
    """All effects and beds (or only the cue types in `only`). Returns (sfx (2,n), ambience (2,n), report rows).
    `lift`: the wordless envelope (0-1 per sample, see bed_lift_db): the opening's beds come up where nobody speaks."""
    cq.N, cq.DUR = n, n / SR                          # the helpers (place, convolve) work on buses of the film's length
    cq.T = np.arange(n, dtype=np.float64) / SR
    fx = Buses(n)
    amb = np.zeros((2, n), np.float32)
    report = []
    lisbon = (cues["marks"]["lisbon_wide"], cues["marks"]["shop_night"])
    items = sorted(cues["sfx"] + extra_cues(cues), key=lambda s: s["t"])
    # the passage's soft bell gives way to the chime chord (the steps become one)
    pas = cues["marks"].get("passage")
    if pas is not None:
        items = [s for s in items if not (s["type"] == "bell_soft" and abs(float(s["t"]) - pas) < 1.0)]
    radio_off_t = min((float(s["t"]) for s in items if s["type"] == "radio_off"), default=None)
    speech = [(float(v["speech"][0]), float(v["speech"][1])) for v in cues.get("voice", []) if "speech" in v]
    pops = 0
    keys_by_id = {e["id"]: e for e in cues.get("keys", [])}     # v5: the keystroke schedules
    keys_heard = 0
    for k, s in enumerate(items):
        typ, t = s["type"], float(s["t"])
        if only is not None and typ not in only:
            continue
        g = float(s.get("gain", .5))
        if typ in UNDER_WORDS and any(a - .05 <= t <= b + .05 for a, b in speech):
            g *= cq.db(UNDER_WORDS_DB)                 # v4: Barnaby's steps and chimes step back under a line
        pan = float(s.get("pan", 0.0))
        if typ in BED_GAIN:
            until = float(s.get("until", n / SR))
            fi, fo = float(s.get("fade_in", .6 if "leads the cut" in s.get("label", "") else 1.0)), 1.6
            if t <= cues["marks"].get("light_up", 0.0):
                fi = min(fi, OPEN_FADE)                # v3: the opening's beds come up with the picture, not over 3 s
            if typ == "radio" and radio_off_t and t < radio_off_t < until:
                until, fo = radio_off_t + .02, .03    # switched off: it stops on the click
            m = int((until - t) * SR)
            i0 = int(round(t * SR))
            force = mul = lvl = None
            if typ == "workshop" and "lull" in cues["marks"]:        # v4: the lull (lull_shape)
                force, mul, lvl = lull_shape(cues["marks"], t + np.arange(m) / SR)
            y = bed(typ, m, k, None if voice_env is None else voice_env[i0: i0 + m], clink_force=force, clink_mul=mul)
            tt = np.arange(m) / SR
            e = np.minimum(1, tt / fi) * np.clip((until - t - tt) / fo, 0, 1)
            if lvl is not None:
                e = e * lvl
            up = bed_lift_db(cues, typ, t, m, lift)
            if up is not None:
                e = e * cq.db(up)
            y = y * (e * BED_GAIN[typ] * float(s.get("level", 1.0))).astype(np.float32)
            if typ in BED_PAN:
                gl, gr = cq.pan_gains(BED_PAN[typ])
                y = y * np.array([[gl], [gr]], np.float32)
            cq.place(amb, y, t, 1.0)
            report.append((s, typ, "bed", t, None))
            continue
        in_lisbon = lisbon[0] <= t < lisbon[1]
        if typ in ("tab", "tab_close", "mouse_click"):
            y, o = mouse(k, .8 if typ != "mouse_click" else 1.0, modern=in_lisbon)
            y = peq(tame(y, -10), 3200, CLICK_PRESENCE_DB, 1.1)            # v5: reads on a laptop's speakers
            gg = {"tab": .12, "tab_close": .09, "mouse_click": .2 * g / .55}[typ] * cq.db(CLICK_UP_DB)
            fx.put(y, t - o, gg, .1 + pan * .25, "lisbon" if in_lisbon else "office", width=.0006)
        elif typ == "key_tap":
            y, o = key_tap(k)
            fx.put(tame(y, -8), t - o, .19 * g / .6, .05, "office", send=.18)
        elif typ == "lamp_click":
            y, o = lamp(k)
            fx.put(tame(y, -9), t - o, .15 * g / .55, -.35, "office")
        elif typ == "key_turn":
            y, o = key_turn(k)
            fx.put(tame(y, -10), t - o, .38 * g / .65, .15, "office", send=.25, width=.0008)
        elif typ == "keys_jingle":
            y, o = keys_jingle(k)
            fx.put(filt(y, "lowpass", 6000), t - o, .1 * g / .3, -.35, "workshop", send=.7)
        elif typ == "clunk":
            y, o = clunk(k)
            fx.put(y, t - o, .09 * g / .5, .4, "workshop", send=.75)
        elif typ == "compressor":
            y, o = compressor(k, 1.2)                  # short, and done before Barnaby starts walking
            fx.put(y, t - o, .028 * g / .22, .5, "workshop", send=.8)
        elif typ == "freewheel":
            y, o = freewheel(k, float(s.get("dur", 1.6)))
            fx.put(y, t - o, .06 * g / .3, .45, "workshop", send=.8)
        elif typ == "hdd":
            y, o = hdd(float(s.get("dur", .5)), k)
            fx.put(tame(y, -8), t - o, .05, -.3, "office", send=.12)
        elif typ == "reload":                          # the old PC works: the drive chatters, the fan rises
            y, o = hdd(.55, k)
            fx.put(tame(y, -8), t - o, .1 * g / .25, -.3, "office", send=.12)
            f = bed("fan", int(1.8 * SR), k)[0]
            f = f * np.sin(np.pi * np.arange(len(f)) / len(f)) ** 2
            fx.put(f.astype(np.float32), t, .006, -.3, "office", send=.1)
        elif typ == "typing":                          # v5: every keystroke of a schedule (cues.json -> keys)
            entry = keys_by_id.get(s.get("keys"))
            if entry is None:
                print("  ! no keystroke schedule for", s.get("label", typ))
                continue
            K = KB[entry.get("kb", "shop")]
            strokes = keystrokes(entry, s.get("part"))
            for y, tk, gk, pk in strokes:
                fx.put(tame(y, -10), tk, KEYS_GAIN * gk * g / .4, pk - .03, K["room"], send=K["send"], width=.0004)
            keys_heard += len(strokes)
            y, o = strokes[0][0], t - strokes[0][1]    # (the report: the first key's transient against the cue)
        elif typ in ("space_press", "space_release"):  # v5: Theo holding Space to talk
            kb = s.get("kb", "shop")
            y, o = space_hold(kb, k, typ == "space_release")
            fx.put(tame(y, -10), t - o, KEYS_GAIN * (1.0 if typ == "space_press" else .45) * g / .4, -.03,
                   KB[kb]["room"], send=KB[kb]["send"], width=.0004)
        elif typ in ("talk_press", "talk_release"):   # v4: Martin's "Hold to talk"; v5: Priya's too; louder
            rel = typ == "talk_release"
            y, o = mouse_hold(k, rel)
            y = peq(tame(y, -10), 3200, CLICK_PRESENCE_DB, 1.1)
            fx.put(y, t - o, (TALK_RELEASE_GAIN if rel else TALK_PRESS_GAIN) * g / .4 * cq.db(CLICK_UP_DB), .1,
                   "office", width=.0006)
        elif typ == "dblclick":
            y, o = dblclick(k)
            y = peq(tame(y, -10), 3200, CLICK_PRESENCE_DB, 1.1)
            fx.put(y, t - o, .2 * g / .55 * cq.db(CLICK_UP_DB), .1 + pan * .25, "office", width=.0006)
        elif typ == "footsteps":
            away = bool(s.get("away"))
            y, o = footsteps(float(s.get("dur", 3.0)), k, away=away)
            fx.put(y, t - o, FOOT_GAIN * g / .4, -.2 if away else .05, "office", send=.3 if away else .2, width=.0006)
        elif typ == "chair_scrape":                    # v5: Martin gets up and leaves
            y, o = chair_scrape(k)
            fx.put(y, t - o, .1 * g / .4, -.1, "office", send=.22)
        elif typ == "headphones":                      # v5: Theo's headphones go down
            y, o = headphones(k)
            fx.put(y, t - o, .09 * g / .4, .05, "office", send=.15)
        elif typ == "paper":                           # v5: the tracing paper lifts away
            y, o = paper_lift(float(s.get("dur", .8)), k)
            fx.put(y, t - o, PAPER_GAIN * g / .3, 0.0, "world", send=.3, width=.0009)
        elif typ == "panel_off":                       # v5: Theo's screens snap off, a faint tick each
            j = int(s.get("k", 0))
            y, o = panel_off(k, j)
            fx.put(y, t - o, PANEL_GAIN * g / .25, (-.25, .25, .05)[j % 3], "lisbon", send=.3)
        elif typ == "tape":
            y, o = tape(k)
            fx.put(tame(y, -9), t - o, TAPE_GAIN * g / .4, .45, "office", send=.3)
        elif typ == "shimmer":
            d = float(s.get("dur", 2.0))
            y, o = shimmer(d, k, s.get("files_at", ()), s.get("ticks_at", ()), s.get("extracted"))
            fx.put(y, t - o, SHIMMER_GAIN * (SHIMMER_LONG if d > 2.5 else 1.0) * g / .35, 0.0, "world", send=.35)
        elif typ == "lit":
            j = int(s.get("k", 0))
            y, o = lit(j)
            fx.put(y, t - o, LIT_GAIN * g / .3, -.3 + .12 * j, "world", send=.4)
        elif typ == "pen":                             # v5: one cue per stroke the pen draws (writing -> pen_down)
            lab = s.get("label", "")
            mode = ("cloud" if "cloud" in lab else "line" if "leader" in lab else "mark" if "the mark" in lab else
                    "sig" if "signature" in lab else "passage" if "passage" in lab else "write")
            y, o = pen(float(s.get("dur", 1.0)), k, mode)
            fx.put(y, t - o, PEN_GAIN * PEN_MODE_GAIN.get(mode, 1.0) * g / .3, .05, "world", send=.25)
        elif typ == "pencil":
            y, o = pencil(float(s.get("dur", 1.0)), k)
            fx.put(y, t - o, PENCIL_GAIN * g / .3, -.05, "world", send=.25)
        elif typ == "tick":                            # v4: the Build's six steps
            j = int(s.get("k", 1))
            y, o = tick(j)
            fx.put(y, t - o, TICK_GAIN * g / .14, -.25 + .1 * j, "world", send=.35)
        elif typ == "step":
            foot = int(round(t * 10))
            y, o = step(k, foot)
            fx.put(y, t - o, .075 * g / .16, .08 * (1 if foot % 2 else -1), "world", send=.3)
        elif typ == "radio_off":
            y, o = radio_off(k)
            fx.put(y, t - o, .11 * g / .4, .45, "workshop", send=.6)
        elif typ == "shutter":
            y, o = shutter(k, float(s.get("dur", 2.6)))
            fx.put(y, t - o, .09 * g / .45, .5, "workshop", send=.85, width=.0009)
        elif typ == "chair":
            y, o = chair(k)
            fx.put(y, t - o, .095 * g / .4, -.15, "office", send=.2)
        elif typ == "lamp_on":
            y, o = lamp(k + 101)
            fx.put(tame(y, -9), t - o, .15 * g / .55, -.35, "office")
        elif typ == "cup":
            y, o = cup(k)
            fx.put(y, t - o, .13 * g / .35, .2, "lisbon", send=.22)
        elif typ == "coat":
            y, o = coat(k)
            fx.put(y, t - o, .1 * g / .3, -.3, "workshop", send=.45)
        elif typ == "door_shop":                       # the back-office door, then the shop door further off
            y, o = door(k, 1.0)
            fx.put(y, t - o, .13 * g / .35, -.3, "workshop", send=.5)
            y2, _ = door(k + 1, 1.4)
            fx.put(filt(y2, "lowpass", 2500), t - o + 1.7, .045 * g / .35, -.45, "workshop", send=.8)
        elif typ == "door_lisbon":
            y, o = door(k, .8)
            fx.put(filt(y, "lowpass", 3500), t - o, .08 * g / .3, .35, "lisbon", send=.7)
        elif typ == "drawer":
            y, o = drawer(k)
            fx.put(y, t - o, .12 * g / .3, .15, "world", send=.3)
        elif typ == "pop":
            many = 6 if "six" in s.get("label", "") else 2 if "two" in s.get("label", "") else 1
            for j in range(many):
                y, o = pop(k, j + (2 if many == 1 else 0))
                fx.put(y, t - o + j * .075, .105 * g / .18 * (1 - .05 * j), -.25 + .1 * j if many > 1 else .1, "world", send=.4)
            pops += many
        elif typ == "ding" and re.search(r"step \d of 4", s.get("label", "")):
            note = int(re.search(r"step (\d) of 4", s["label"]).group(1)) - 1    # v3's cue sheet: four ticks
            y, o = tick(note + 1)
            fx.put(y, t - o, TICK_GAIN * g / .14, -.15 + .1 * note, "world", send=.35)
        elif typ == "ding":
            y, o = ding(k)
            fx.put(y, t - o, .1 * g / .25, .1, "world", send=.45)
        elif typ == "stamp":                           # v3: Synapse stamps a revision row (or PASSED) on the plan
            big = "PASSED" in s.get("label", "")
            y, o = stamp(k, big)
            fx.put(y, t - o, STAMP_GAIN * g / .45, .05, "world", send=.08)
        elif typ == "timelapse":
            d = float(s.get("dur", 2.0))
            y, o = timelapse(d, k)
            fx.put(y, t - o, .09 * g / .35, 0, "world", send=.3, width=.0011)
        elif typ == "bell":
            y, o = bell()
            final = t > n / SR - 20
            fx.put(y, t - o, .3 * g / .5, .1, "office", send=.5 if final else .35, width=.0007)
            fx.put(y, t - o, .3 * g / .5 * .5, .1, "world", send=1.0, dry=False)    # and a halo of air
        elif typ == "chime":
            note = int(s["note"])
            y, o = chime(note, float(s["dur"]))
            fx.put(y, t - o, .13 * g / .3, -.15 + .1 * note, "world", send=.35)
        elif typ == "chime_chord":
            y, o = chime_chord()
            fx.put(y, t - o, .11 * g / .3, 0.0, "world", send=.45, width=.0007)
        elif typ == "bell_soft":
            y, o = bell(soft=True)
            fx.put(y, t - o, .1 * g / .3, .05, "world", send=.7, width=.0007)
        else:
            print("  ! no foley for", typ)
            continue
        report.append((s, typ, "one-shot", t, t - o + onset(y)))
    if keys_heard:
        print(f"  keyboards: {keys_heard} keystroke sounds (down and up) from {len(keys_by_id)} schedules")
    sfx = fx.render()
    return sfx, filt(amb, "highpass", 40), report


def reel(path: Path) -> list[tuple[float, str]]:
    """Every one-shot design, dry and alone, one after another (for auditioning): .cache/audio/foley_reel.wav."""
    items = [("mouse (old shop)", mouse(1)), ("mouse (Lisbon, modern)", mouse(1, modern=True)), ("key tap", key_tap(1)),
             ("lamp switch", lamp(1)), ("key turn", key_turn(1)), ("keys jingle", keys_jingle(1)), ("clunk", clunk(1)),
             ("compressor", compressor(1, 1.8)), ("freewheel", freewheel(1)), ("hard drive", hdd(1.6, 1)),
             ("steps", None),
             ("drawer", drawer(1)), ("pops (six)", None), ("ding", ding(1)), ("build ticks", None),
             ("stamp (revision)", stamp(1)), ("stamp (PASSED)", stamp(1, big=True)),
             ("time-lapse swell", timelapse(2.2, 1)),
             ("bell", bell()), ("bell (soft)", bell(soft=True)),
             # v4
             ("footsteps (Martin walks in)", footsteps(3.2, 1)), ("parcel tape", tape(1)),
             ("keyboard, the shop's 2009 (a sentence)", None), ("keyboard, Theo's in Lisbon (a sentence)", None),
             ("double-click (shop mouse)", dblclick(1)), ("hold to talk: press", mouse_hold(1)), ("hold to talk: release", mouse_hold(1, True)), ("hologram build (Thursday's timeline)", shimmer(8.76, 1, (.53, .76, 1.03, 2.22, 3.87, 4.2, 4.75, 6.15),
             [2.22 + .2315 * k for k in range(23)], 7.54)),
             ("six lit endpoints", None), ("pencil (graphite)", pencil(2.4, 1)), ("pen (a note)", pen(.9, 1)),
             ("pen (the passage)", pen(3.0, 1, "passage")), ("pen (a cloud)", pen(1.5, 1, "cloud")),
             ("pen (a signature)", pen(.66, 1, "sig")), ("build ticks (six)", None),
             # v5
             ("chair scraped back", chair_scrape(1)), ("footsteps going away", footsteps(2.6, 1, away=True)),
             ("headphones set down", headphones(1)), ("tracing paper lifted", paper_lift(.8, 1)),
             ("a screen snapping off", panel_off(1)), ("space held (shop)", space_hold("shop", 1)),
             ("space let go (shop)", space_hold("shop", 1, True))]
    out, marks, t = [], [], 0.5
    for name, yo in items:
        if name == "steps":
            y = mix_at([(step(k, k)[0], .4 * k, .8) for k in range(4)])
        elif name.startswith("pops"):
            y = mix_at([(pop(1, k)[0], .075 * k, .8) for k in range(6)])
        elif name == "build ticks":
            y = mix_at([(tick(k + 1)[0], .45 * k, .8) for k in range(4)])
        elif name == "build ticks (six)":
            y = mix_at([(tick(k + 1)[0], .6 * k, .8) for k in range(6)])
        elif name.startswith("keyboard,"):
            kb = "shop" if "shop" in name else "lisbon"
            import typist
            fs, sp, seed = typist.THURSDAY if kb == "shop" else typist.LISBON
            ent = typist.schedule(fs[:1] if kb == "shop" else fs[1:2], 0.0, seed, sp)[0][0]
            ent["kb"] = kb
            y = np.zeros(int((ent["t1"] + .5) * SR), np.float32)
            for c, tk, gk, pk in keystrokes(ent):
                i = int(max(0.0, tk) * SR)
                y[i:i + len(c)] += (gk * c)[: len(y) - i]
        elif name == "six lit endpoints":
            y = mix_at([(lit(k)[0], .28 * k, .8) for k in range(6)])
        else:
            y = yo[0]
        if y.ndim == 2:                                # the stereo designs (the shimmer) audition in mono
            y = y.mean(0)
        marks.append((round(t, 2), name))
        out.append((y, t, .7))
        t += len(y) / SR + .8
    x = mix_at(out)
    sf.write(str(path), np.stack([x, x], 1), SR, subtype="PCM_16")
    return marks


if __name__ == "__main__":
    dst = ROOT / ".cache" / "audio" / "foley_reel.wav"
    dst.parent.mkdir(parents=True, exist_ok=True)
    for t, name in reel(dst):
        print(f"{t:7.2f}  {name}")
    print("wrote", dst)
