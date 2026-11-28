"""The director's vocal takes for concept D, analysed and prepared for the stack (score_d.vox_stack uses this).

  runtime/audio/.venv/Scripts/python video/ad/d/audio/vox_d.py          the analysis, take by take (and vox_d.json)

Every take is a DubMate clip that starts one count-in bar (4 beats) and COUNT_IN_PRE before the part's first entry
(video/ad/d/dubmate/make_pack_d.py), so a take's entry is expected at ENTRY s into its file. For each take:
- its sound: voiced segments on a 10 ms RMS envelope, the pitch on each (YIN, 40 ms frames), its register (chest, or
  head voice / falsetto by pitch and by how little the upper harmonics carry);
- Hey!: one shout, its onset against ENTRY, its length;
- the chant: its three syllables (BAR, NA, BY!) segmented by the envelope's dips between ENTRY and the take's end,
  each syllable's onset against its beat;
- the whoa-ohs: the take's notes tracked against the melody (the whoa notes, allowing the octave): each note's onset,
  its pitch and how far off it is in cents.
For the stack: the chant's syllables (chant_syllables); a head-voice or falsetto take's EQ (high_eq); a whoa-oh take
aligned note by note to the melody and pulled in tune in its own octave (prepare_whoa, by a TD-PSOLA that keeps the
formants); which takes are used and why (plan).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

HERE = Path(__file__).resolve().parent
D = HERE.parent
TAKES = D / "takes"
SR = 48000
BEAT = 60 / 168
COUNT_IN_PRE = .25
ENTRY = 4 * BEAT + COUNT_IN_PRE                     # a take's first entry, s into its file
NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
# the whoa-ohs' melody relative to the first note (s, MIDI, beats): the hook's last two bars up a whole step, an octave
# under the lead (score_d.json -> whoa)
WHOA = [(0.0, 68, 1.0), (1.0, 64, .5), (1.5, 61, .5), (2.0, 64, 1.0), (3.0, 66, .5), (3.5, 68, .5), (4.0, 66, .5),
        (4.5, 68, .5), (5.0, 69, 2.8)]


def note(m: float) -> str:
    r = int(round(m))
    return f"{NAMES[r % 12]}{r // 12 - 1}{(m - r) * 100:+.0f}c"


def read(p: Path) -> np.ndarray:
    y, sr = sf.read(str(p), dtype="float32", always_2d=True)
    y = y.mean(1)
    if sr != SR:
        from scipy.signal import resample_poly
        y = resample_poly(y, SR, sr).astype(np.float32)
    return signal.sosfilt(signal.butter(2, 70, "highpass", fs=SR, output="sos"), y).astype(np.float32)


def envelope(y: np.ndarray, hop: float = .01) -> np.ndarray:
    h = int(hop * SR)
    m = len(y) // h
    return 20 * np.log10(np.sqrt((y[: m * h].reshape(m, h).astype(np.float64) ** 2).mean(1)) + 1e-9)


def segments(env: np.ndarray, rel: float = -30.0, min_len: float = .04, gap: float = .05, hop: float = .01):
    """Voiced segments (s): frames within `rel` dB of the loudest, joined across gaps shorter than `gap`."""
    on = env > env.max() + rel
    segs, i, n = [], 0, len(on)
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]:
                j += 1
            segs.append([i * hop, j * hop])
            i = j
        else:
            i += 1
    out = []
    for a, b in segs:
        if out and a - out[-1][1] < gap:
            out[-1][1] = b
        else:
            out.append([a, b])
    return [(a, b) for a, b in out if b - a >= min_len]


def yin(y: np.ndarray, fmin=70.0, fmax=1100.0, win=.04, hop=.01, thr=.15):
    """YIN pitch per frame: (times, f0 or nan, aperiodicity)."""
    w, h = int(win * SR), int(hop * SR)
    tmin, tmax = int(SR / fmax), int(SR / fmin)
    ts, f0s, ap = [], [], []
    for i in range(0, len(y) - w - tmax, h):
        x = y[i: i + w + tmax].astype(np.float64)
        c2 = np.concatenate([[0.0], np.cumsum(x ** 2)])
        e0 = c2[w]
        et = c2[w: w + tmax + 1] - c2[: tmax + 1]
        r = signal.fftconvolve(x, x[:w][::-1], mode="valid")[: tmax + 1]
        d = np.maximum(e0 + et - 2 * r, 0.0)                     # the difference function, by FFT
        cm = d[1:] * np.arange(1, tmax + 1) / (np.cumsum(d[1:]) + 1e-12)
        cm = np.concatenate([[1.0], cm])
        tau = None
        for t in range(tmin, tmax):
            if cm[t] < thr and cm[t] <= cm[t + 1]:
                tau = t
                break
        ts.append((i + w / 2) / SR)
        if tau is None:
            f0s.append(np.nan)
            ap.append(float(cm[tmin:tmax].min()))
            continue
        a, b, c = cm[tau - 1], cm[tau], cm[tau + 1]          # parabolic refinement
        den = a - 2 * b + c
        t_ = tau + (.5 * (a - c) / den if abs(den) > 1e-12 else 0)
        f0s.append(SR / t_)
        ap.append(float(b))
    return np.array(ts), np.array(f0s), np.array(ap)


def midi(f):
    return 69 + 12 * np.log2(np.asarray(f) / 440.0)


def harmonics_db(y: np.ndarray, a: float, b: float, f0: float) -> float:
    """How much the 2nd-5th harmonics carry against the fundamental (dB): low in a falsetto or a head voice."""
    s = y[int(a * SR): int(b * SR)]
    if len(s) < 2048 or not np.isfinite(f0):
        return float("nan")
    S = np.abs(np.fft.rfft(s * np.hanning(len(s))))
    f = np.fft.rfftfreq(len(s), 1 / SR)
    pk = lambda fr: S[(f > fr * .97) & (f < fr * 1.03)].max() if fr < SR / 2 else 1e-9
    h1 = pk(f0)
    hs = np.sqrt(sum(pk(k * f0) ** 2 for k in range(2, 6)))
    return float(20 * np.log10(hs / (h1 + 1e-9)))


def register(f0: float, harm: float) -> str:
    """Chest, or head voice / falsetto: a man's shout or song above about 400 Hz with weak upper harmonics."""
    if not np.isfinite(f0):
        return "unpitched"
    if f0 > 400 and (not np.isfinite(harm) or harm < 3):
        return "falsetto"
    if f0 > 330:
        return "head (high chest)"
    return "chest"


def analyse_take(p: Path) -> dict:
    part = p.stem.split("_")[1]
    y = read(p)
    env = envelope(y)
    segs = segments(env)
    ts, f0, ap = yin(y)
    out = {"file": p.name, "part": part, "dur": round(len(y) / SR, 2), "peak_dbfs": round(20 * np.log10(np.abs(y).max()
           + 1e-12), 1), "segments": [(round(a, 2), round(b, 2)) for a, b in segs]}
    # the count-in's clicks bleeding from the headphones would sit at ENTRY - k beats: segments well before the entry
    early = [s for s in segs if s[1] < ENTRY - .25]
    out["before_entry"] = [(round(a, 2), round(b, 2)) for a, b in early]
    body = [s for s in segs if s[1] >= ENTRY - .25]
    if not body:
        out["ok"] = False
        out["why"] = "no sound near the entry"
        return out

    def seg_pitch(a, b):
        sel = (ts >= a + .02) & (ts <= b - .02) & np.isfinite(f0)
        return float(np.median(f0[sel])) if sel.sum() >= 2 else float("nan"), int(sel.sum())

    if part == "hey":
        a, b = body[0][0], body[-1][1]
        fp, n = seg_pitch(a, b)
        hm = harmonics_db(y, a, min(b, a + .4), fp)
        out.update({"onset": round(a, 3), "dev_ms": round((a - ENTRY) * 1000), "length": round(b - a, 2),
                    "f0": round(fp, 1) if np.isfinite(fp) else None, "note": note(midi(fp)) if np.isfinite(fp) else None,
                    "harm_db": round(hm, 1) if np.isfinite(hm) else None, "register": register(fp, hm)})
    elif part == "chant":
        # the three syllables: the envelope's three strongest bursts after the entry, split at its dips
        a0, b0 = body[0][0], body[-1][1]
        hop = .01
        e = env[int(a0 / hop): int(b0 / hop) + 1]
        sm = np.convolve(e, np.ones(3) / 3, mode="same")
        # dips: local minima at least 6 dB under the surrounding peaks
        mins = [i for i in range(2, len(sm) - 2) if sm[i] == sm[i - 2: i + 3].min()]
        cand = []
        for i in mins:
            left, right = sm[max(0, i - 15): i].max() if i > 0 else -99, sm[i + 1: i + 16].max() if i + 1 < len(sm) else -99
            depth = min(left, right) - sm[i]
            if depth > 6:
                cand.append((depth, i))
        expect = [ENTRY + k * BEAT for k in (1, 2)]               # the dips fall between the beats
        cuts = []
        for ex in expect:
            best = None
            for depth, i in cand:
                t = a0 + i * hop
                if abs(t - (ex - BEAT * .35)) < BEAT * .6 and (best is None or depth > best[0]):
                    best = (depth, t)
            cuts.append(best[1] if best else None)
        syl = []
        if all(c is not None for c in cuts) and cuts[0] < cuts[1]:
            bounds = [a0, cuts[0], cuts[1], b0]
            for k in range(3):
                sa, sb = bounds[k], bounds[k + 1]
                # the syllable's onset: the first frame within 12 dB of its own loudest
                ee = env[int(sa / hop): int(sb / hop) + 1]
                on = sa + int(np.argmax(ee > ee.max() - 12)) * hop
                fp, n = seg_pitch(on, sb)
                syl.append({"onset": round(on, 3), "dev_ms": round((on - (ENTRY + k * BEAT)) * 1000),
                            "end": round(sb, 3), "f0": round(fp, 1) if np.isfinite(fp) else None})
        fps = [s["f0"] for s in syl if s["f0"]]
        fp = float(np.median(fps)) if fps else float("nan")
        hm = harmonics_db(y, a0, min(b0, a0 + .3), fp)
        out.update({"syllables": syl, "segmented": len(syl) == 3, "f0": round(fp, 1) if np.isfinite(fp) else None,
                    "note": note(midi(fp)) if np.isfinite(fp) else None, "register": register(fp, hm),
                    "harm_db": round(hm, 1) if np.isfinite(hm) else None})
    else:
        # the whoa-ohs: the pitch track from the entry; each written note's window, its median pitch against the note
        # (allowing an octave either way); the take's octave is the one most notes agree on
        rows = []
        first = body[0][0]
        for k, (off, m, bt) in enumerate(WHOA):
            t0 = ENTRY + off * BEAT
            win = (t0 - .08, t0 + min(bt, 1.5) * BEAT * .9)
            sel = (ts >= win[0]) & (ts <= win[1]) & np.isfinite(f0) & (ap < .3)
            if sel.sum() < 2:
                rows.append({"k": k, "want": NAMES[m % 12], "got": None})
                continue
            got = float(np.median(midi(f0[sel])))
            octs = [o for o in (-12, 0, 12) if abs(got - (m + o)) < 6]
            o = octs[0] if octs else int(round((got - m) / 12)) * 12
            rows.append({"k": k, "t": round(t0, 2), "want": note(m + o), "got": note(got), "cents": round((got - m - o) * 100),
                         "oct": o})
        octs = [r["oct"] for r in rows if r.get("got")]
        o_take = max(set(octs), key=octs.count) if octs else 0
        off = [abs(r["cents"]) for r in rows if r.get("got") and r["oct"] == o_take]
        f_all = f0[(ts > first) & np.isfinite(f0) & (ap < .3)]
        jumpy = float(np.nanstd(np.diff(midi(f_all)))) if len(f_all) > 3 else float("nan")
        hm = harmonics_db(y, first, first + .5, float(np.median(f_all)) if len(f_all) else float("nan"))
        out.update({"onset": round(first, 3), "dev_ms": round((first - ENTRY) * 1000), "notes": rows,
                    "octave": {-12: "an octave under the written one (G#3-A3)", 0: "as written (G#4-A4)",
                               12: "an octave up"}.get(o_take, str(o_take)), "oct": o_take,
                    "notes_found": len(off), "median_off_cents": round(float(np.median(off)), 0) if off else None,
                    "max_off_cents": max(off) if off else None, "frame_jitter_semitones": round(jumpy, 2),
                    "register": register(float(np.median(f_all)) if len(f_all) else float("nan"), hm),
                    "end": round(body[-1][1], 2)})
    return out


def analyse(takes_dir: Path = TAKES) -> list[dict]:
    return [analyse_take(p) for p in sorted(takes_dir.glob("vox_*.wav"))]


if __name__ == "__main__":
    res = analyse()
    for r in res:
        print(json.dumps(r, default=float)[:600])
    (HERE.parents[3] / ".cache" / "audio" / "ad_d").mkdir(parents=True, exist_ok=True)
    (HERE.parents[3] / ".cache" / "audio" / "ad_d" / "vox_d.json").write_text(json.dumps(res, indent=1, default=float),
                                                                            encoding="utf-8")


# ── preparing the takes for the stack ──────────────────────────────────────────────────────────────────────────────
HIGH_HZ = 330.0              # a shout or a note above this, with weak upper harmonics, is treated as head voice/falsetto


def chant_syllables(p: Path, a: dict) -> list[tuple[float, float]] | None:
    """The take's three syllables (onset, end) in s: the analysis's dip split, or the voiced segments themselves when
    there are exactly three after the entry; None if neither gives three clean syllables."""
    if a.get("segmented") and len(a["syllables"]) == 3:
        return [(s["onset"], s["end"]) for s in a["syllables"]]
    segs = [s for s in a["segments"] if s[1] >= ENTRY - .25]
    if len(segs) == 3 and all(abs((segs[k][0] - segs[0][0]) - k * BEAT) < .12 for k in range(3)):
        return [(s[0], s[1]) for s in segs]
    return None


def is_high(a: dict) -> bool:
    f = a.get("f0")
    h = a.get("harm_db")
    return bool(f and f > HIGH_HZ and (h is None or h < 8))


def high_eq(y: np.ndarray) -> np.ndarray:
    """A head-voice or falsetto take sits in the crowd instead of whistling over it: the whistle band (around 3.4 kHz)
    and the air above 7 kHz down, a touch of body at 300 Hz."""
    out = y.astype(np.float64)
    for f0, g, q in ((3400.0, -4.0, .9), (300.0, 2.0, .8)):
        w0 = 2 * np.pi * f0 / SR
        A = 10 ** (g / 40)
        al = np.sin(w0) / (2 * q)
        b = [1 + al * A, -2 * np.cos(w0), 1 - al * A]
        aa = [1 + al / A, -2 * np.cos(w0), 1 - al / A]
        out = signal.lfilter(np.array(b) / aa[0], np.array(aa) / aa[0], out)
    sos = signal.butter(1, 7000, "lowpass", fs=SR, output="sos")
    air = out - signal.sosfilt(sos, out)
    return (out - .5 * air).astype(np.float32)


def psola(y: np.ndarray, ts: np.ndarray, f0: np.ndarray, voiced: np.ndarray, corr_in, warp, out_len: int) -> np.ndarray:
    """TD-PSOLA: the take resynthesised with its pitch moved by corr_in(t_in) semitones and its time mapped by warp
    (output s -> input s); formants stay (grains two periods long, a Hann window, overlap-added). The analysis marks
    follow the waveform's peaks period by period (on a copy low-passed at 1.2 kHz, one polarity), so the grains don't
    jitter: with no correction and no warp it gives the take back (its periodicity unchanged)."""
    n = len(y)
    hop = ts[1] - ts[0]
    yl = signal.sosfiltfilt(signal.butter(4, 1200, "lowpass", fs=SR, output="sos"), y)
    if np.percentile(yl, 99.5) < -np.percentile(yl, .5):
        yl = -yl
    tv, fvv = ts[voiced], f0[voiced]
    marks = []                                       # analysis marks: (centre sample, period in samples, voiced)
    pos = 0.0
    while pos < n - 1:
        t = pos / SR
        v = bool(len(tv)) and bool(voiced[min(len(voiced) - 1, int(round(t / hop)))])
        if v:
            T = SR / float(np.interp(t, tv, fvv))
            c = int(pos)
            lo, hi = max(0, c - int(T / 3)), min(n, c + int(T / 3) + 1)
            if hi > lo:
                c = lo + int(np.argmax(yl[lo:hi]))
            marks.append((c, T, True))
            pos = max(c + T * .7, min(c + T, pos + 1.3 * T))
        else:
            T = .005 * SR
            marks.append((int(pos), T, False))
            pos += T
    centres = np.array([mk[0] for mk in marks], dtype=np.float64)
    out = np.zeros(out_len + 8192, np.float64)
    wsum = np.zeros_like(out)
    t_out = 0.0
    while t_out * SR < out_len:
        t_in = warp(t_out)
        k = int(np.clip(np.searchsorted(centres, t_in * SR), 0, len(marks) - 1))
        if k > 0 and abs(centres[k - 1] - t_in * SR) < abs(centres[k] - t_in * SR):
            k -= 1
        c, T, v = marks[k]
        r = 2 ** (corr_in(t_in) / 12) if v else 1.0
        L = int(T)
        g0, g1 = max(0, c - L), min(n, c + L)
        if g1 - g0 > 8:
            win = np.hanning(2 * L + 1)[(g0 - (c - L)):(g0 - (c - L)) + (g1 - g0)]
            o = int(round(t_out * SR)) - (c - g0)
            if o >= 0 and o + (g1 - g0) <= len(out):
                out[o:o + g1 - g0] += y[g0:g1] * win
                wsum[o:o + g1 - g0] += win
        t_out += (T / r) / SR
    out = out[:out_len] / np.maximum(wsum[:out_len], .35)
    return out.astype(np.float32)


def prepare_whoa(p: Path, a: dict) -> tuple[np.ndarray | None, dict]:
    """A whoa-oh take, aligned and corrected: its onset at PRE s; its phrase aligned note by note to the written one
    (a dynamic time warp of the pitch contours, its local stretch between 0.6 and 1.6) so each note starts on its
    written beat and the held A on the fifth; every frame more than 30 cents (and less than 2.5 semitones) off its
    aligned written note (in the take's own octave) pulled to it, smoothed over 60 ms (a natural retune speed). Returns
    (audio, report), or (None, report) for a take whose pitch can't be tracked."""
    y = read(p)
    ts, f0, ap = yin(y)
    voiced = np.isfinite(f0) & (ap < .3)
    on = float(a["onset"])
    end = float(a.get("end", ts[-1]))
    body = (ts > on) & (ts < end)
    vfrac = float(voiced[body].mean()) if body.any() else 0.0
    m = np.where(voiced, midi(np.where(voiced, f0, 440.0)), np.nan)
    dm = np.abs(np.diff(m[body]))
    jumps = float(np.mean(dm[np.isfinite(dm)] > 2.0)) if np.isfinite(dm).any() else 1.0
    rep = {"voiced": round(vfrac, 2), "octave_jumps": round(jumps, 2)}
    if vfrac < .6 or jumps > .08:
        rep["used"] = False
        rep["why"] = (f"its pitch can't be tracked: {vfrac:.0%} of the phrase voiced, {jumps:.0%} of its frames jump "
                      "more than two semitones (breathy, or jumping octaves)")
        return None, rep
    o = int(a["oct"])
    target_a = 69 + o
    a_on = None                                      # the held A: 0.3 s within 60 cents of A, 1.2 s or more in
    for t in ts:
        if t < on + 1.2:
            continue
        w = (ts >= t) & (ts < t + .3)
        mm = m[w]
        if len(mm) and np.all(np.isfinite(mm)) and np.all(np.abs(mm - target_a) < .6):
            a_on = float(t)
            break
    span = 5 * BEAT
    a_in = a_on if a_on is not None and .7 < (a_on - on) / span < 1.4 else on + span
    rep["stretch"] = round(span / (a_in - on), 3)    # the phrase overall, first note to the held A
    rep["a_onset_s"] = round(a_on, 2) if a_on is not None else None
    notes = [(off * BEAT, mm_ + o, bt * BEAT) for off, mm_, bt in WHOA]
    # the cadence: his phrase (to its held A) aligned note by note to the written one by a dynamic time warp of the
    # pitch contours (diagonal steps free, a held step 0.25; a frame's cost its distance in semitones, at most 3), the
    # path smoothed and kept monotonic, its local stretch held between 0.6 and 1.6 (gently); after the A, unchanged
    hop = ts[1] - ts[0]
    ii = np.where((ts >= on - .02) & (ts <= a_in + .15))[0]
    jo = np.arange(-.02, span + .15, hop)
    want = np.array([next((n_ for s_, n_, d_ in reversed(notes) if t >= s_ - 1e-6), notes[0][1]) for t in jo])
    sung = m[ii]
    C = np.where(np.isfinite(sung)[:, None], np.minimum(np.abs(sung[:, None] - want[None, :]), 3.0), .5)
    I, J = C.shape
    acc = np.full((I + 1, J + 1), np.inf)
    acc[0, 0] = 0.0
    for i in range(1, I + 1):
        lo, hi = max(1, int(i * J / I) - 25), min(J, int(i * J / I) + 25)
        for j in range(lo, hi + 1):
            acc[i, j] = C[i - 1, j - 1] + min(acc[i - 1, j - 1], acc[i - 1, j] + .25, acc[i, j - 1] + .25)
    i, j, path = I, J, []
    while i > 0 and j > 0:
        path.append((i - 1, j - 1))
        steps = [(acc[i - 1, j - 1], i - 1, j - 1), (acc[i - 1, j] + .25, i - 1, j), (acc[i, j - 1] + .25, i, j - 1)]
        _, i, j = min(steps)
    path = path[::-1]
    t_in_of = np.array([np.mean([ts[ii[pi]] for pi, pj in path if pj == q] or [np.nan]) for q in range(J)])
    good = np.isfinite(t_in_of)
    t_in_of = np.interp(jo, jo[good], t_in_of[good]) if good.any() else on + jo * (a_in - on) / span
    t_in_of = np.convolve(np.pad(t_in_of, 4, mode="edge"), np.ones(9) / 9, mode="valid")
    slope = np.clip(np.diff(t_in_of) / hop, .6, 1.6)               # gently: a local stretch between 0.6 and 1.6
    t_in_of = np.concatenate([[t_in_of[0]], t_in_of[0] + np.cumsum(slope) * hop])
    e0, e1 = on - np.interp(0.0, jo, t_in_of), a_in - np.interp(span, jo, t_in_of)
    t_in_of += e0 + (e1 - e0) * jo / span           # the first note where his starts, the A where his A starts
    shift_end = float(np.interp(span + .15, jo, t_in_of)) - (span + .15)

    def warp(t_out):                                  # output s (0 = the first note) -> input s
        if t_out < jo[0]:
            return float(t_in_of[0] + (t_out - jo[0]))
        if t_out <= span + .15:
            return float(np.interp(t_out, jo, t_in_of))
        return t_out + shift_end

    t_out_of_in = lambda t: float(np.interp(t, t_in_of, jo)) if t <= t_in_of[-1] else t - shift_end
    rep["note_times_in_s"] = [round(float(np.interp(s_, jo, t_in_of)) - on, 2) for s_, _, _ in notes]
    corr = np.zeros(len(ts))
    far = np.zeros(len(ts), bool)
    offs: dict = {}
    for i_, t in enumerate(ts):
        if not voiced[i_] or t < on - .02:
            continue
        to = t_out_of_in(t)
        cur = [(s_, n_) for s_, n_, d_ in notes if s_ - 1e-6 <= to < s_ + d_ + (1.0 if n_ == notes[-1][1] else 0)]
        if not cur:
            continue
        s_, n_ = cur[-1]
        d = n_ - m[i_]
        offs.setdefault(s_, []).append(d)
        if .3 < abs(d) < 2.5:
            corr[i_] = d
        elif abs(d) >= 2.5:
            far[i_] = True
    sm = np.convolve(corr, np.ones(6) / 6, mode="same")
    # a held note of his own (80 ms or more, 2.5 semitones or further from the written one) isn't bent that far: it is
    # softened 6 dB so the stack's other takes carry the tune there
    soft = np.zeros(len(ts))
    k0 = None
    for i_ in range(len(ts) + 1):
        if i_ < len(ts) and far[i_]:
            k0 = i_ if k0 is None else k0
            continue
        if k0 is not None and i_ - k0 >= 8:
            soft[k0:i_] = 1.0
        k0 = None
    rep["own_notes_softened"] = int(np.sum(np.diff(np.concatenate([[0], soft])) > 0))
    g = 10 ** (-6 * np.convolve(soft, np.ones(5) / 5, mode="same") / 20)
    y = y * np.interp(np.arange(len(y)) / SR, ts, g).astype(np.float32)
    med = [float(np.median(offs[s_])) if s_ in offs else None for s_, _, _ in notes]
    rep["note_offsets_cents"] = [None if x is None else int(round(x * 100)) for x in med]
    rep["notes_off_40c"] = sum(1 for x in med if x is not None and abs(x) > .4)
    pre = .03
    out_len = int((pre + (len(y) / SR - shift_end)) * SR)
    yy = psola(y, ts, f0, voiced, lambda t: float(np.interp(t, ts, sm)), lambda t: warp(t - pre), out_len)
    rep["used"] = True
    rep["why"] = (f"{'an octave under the written one (G#3-A3)' if o < 0 else 'the written octave (G#4-A4)'}; "
                  "aligned note by note; "
                  f"{rep['notes_off_40c']} of 9 notes more than 40 cents off, pulled to the melody"
                  + (f"; {rep['own_notes_softened']} note(s) of his own in the run softened 6 dB"
                     if rep["own_notes_softened"] else ""))
    return yy, rep


PRE = .03                                             # a prepared whoa-oh take's onset, s into it


def plan(analysis: list[dict]) -> dict:
    """Every take's use: file -> {"part" (the HAAAH is vox_hey_4), "use", "why", "high", "syllables" (the chant)}."""
    out = {}
    for a in analysis:
        f, part = a["file"], a["part"]
        d = {"part": part, "high": is_high(a) if part != "whoa" else a.get("oct") == 0}
        if part == "hey":
            if f == "vox_hey_4.wav":
                d.update(part="haaah", use=True, why="the long HAAAH for Fusion's HA!: solo")
            else:
                d.update(use=True, why="a clean shout")
        elif part == "chant":
            syl = chant_syllables(TAKES / f, a)
            d["syllables"] = syl
            d.update(use=syl is not None, why="three clean syllables" if syl else "can't be split into three syllables")
        else:
            d.update(use=None, why="decided when it's tracked (prepare_whoa)")
        out[f] = d
    return out
