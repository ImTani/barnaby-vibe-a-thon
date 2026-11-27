"""The product ad's soundtrack: the film's score re-composed on the ad's clock, the film's foley on the ad's cues, the
voices through the film's chain, one master. Everything is the film's machinery (video/v2/audio/score_v2.py, foley.py),
re-pointed at video/ad/cues.json; nothing in video/v2 is changed.

  runtime/audio/.venv/Scripts/python video/ad/audio/score_ad.py            (a minute or two; Ample needs ~8 s to load)
  ... score_ad.py --no-vst      quick structural check with a plain synth stand-in (never ship this)

Writes video/ad/audio/soundtrack.wav and its stems music.wav + effects.wav + ambience.wav + voice.wav (+ sfx.wav =
effects + ambience), 48 kHz stereo, the cue sheet's length. Caches under .cache/audio/ad/ (never the film's cache).

- Music: the film's band (Ample Guitar M Lite II, MODO BASS 2, Valhalla VintageVerb as a send), its key (D major), tempo
  (80 BPM, bar = 3 s), chords and figures (score_v2.Score), on a grid with a bar line on the tab change, as the film. It
  is re-composed for the ad's sections, not cut from the film's render, so every section starts on its bar and every
  change is played: the hook's soft picking enters after the bell and comes to rest on an Asus4 before the match cut,
  where a D chord resolves it on Monday's mug; Monday walks (the film's "work" picking) from Martin's press through
  the title (a roll on the card) and Ask; Unlock thins (the key exchange nearly dry; the score steps back for the key);
  the montage picks forward with the laps on its beat; it resolves into the dusk; the Build climbs 8 bars into the lift,
  and the climb stops dead for the true silence before "Ah... fussy." (SCRIPT.md), so the lift lands on the tab change
  out of silence; the end resolves: an Asus4 on the dusk desk, the final Dadd9 on the end card (a bar line), picked on
  softly through the card and faded out by marks.fade_out.
- Voices: the film's chain line for line (score_v2.voices()): HP 75 Hz; Supertone Clear on the recorded takes (Martin
  fully, Theo and Priya lightly; the director's ad take included); the 1/3-octave match EQ toward Barnaby's spectrum,
  fitted on the film's takes (plus the ad's new ones: a take joins the spectrum it is fitted on); the de-esser; 2.5:1
  compression; every line to -20.5 LUFS; one short room. A line cut from a film take (Theo's 5, Barnaby's 40) is
  processed whole, exactly as in the film, then cut at the ad's points, so its level is the film's.
- Ducking, the wordless lift, the short-line ducks, the 16 dB clearance guard and the master are the film's.
- Foley: foley.render() on the ad's cues (clicks on their times, the bell, the key, the stamp, the pen on the comp's
  strokes, the build ticks, the hologram's ticks, the hand-back chimes); one ad-only design: Tom's phone buzzing on the
  cafe table (phone_buzz(), below: the film has no phone).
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
AD = HERE.parent
ROOT = AD.parents[1]
FILM_AUDIO = ROOT / "video" / "v2" / "audio"
sys.path.insert(0, str(FILM_AUDIO))
import score_v2 as S  # noqa: E402  (the film's score, chain and master; module state re-pointed below)
sys.path.insert(0, str(HERE))
import voices_ad  # noqa: E402  (the ad's cut points, applied alike to the raw file and the processed line)
import foley  # noqa: E402

cq = S.cq
CUES = json.loads((AD / "cues.json").read_text(encoding="utf-8"))
MARK = CUES["marks"]
SR = S.SR
DUR = float(CUES["duration"])
N = int(SR * DUR)
BAR, BEAT = S.BAR, S.BEAT
LIFT = MARK["tab_change"]
GRID0 = LIFT - BAR * np.floor(LIFT / BAR)
CACHE = ROOT / ".cache" / "audio" / "ad"
# re-point the film's module at the ad's clock (its functions read these globals at call time)
S.CUES, S.MARK, S.DUR, S.N, S.LIFT, S.GRID0 = CUES, MARK, DUR, N, LIFT, GRID0
S.SEC = {m["section"]: m["t"] for m in CUES["music"]}
S.MUSIC_CACHE = CACHE / "music"
cq.DUR, cq.N = DUR, N
cq.T = np.arange(N, dtype=np.float64) / SR
SEC = S.SEC
bar, bar_at = S.bar, S.bar_at
CH = S.CH


def cyc(seq, n):
    return [seq[i % len(seq)] for i in range(max(0, n))]


def end_bar() -> int:
    """The end card's bar (layout_ad puts the card on a bar line)."""
    return int(round((MARK["end_card"] - GRID0) / BAR))


def plan() -> list[tuple[int, list[str], str]]:
    """(first bar, chords one per bar, style) for the ad's sections (cues.json -> music). After the lift the strums run
    to the bar before the end card, which is the close: Gmaj7 if there is room, then Asus4 (it leads the cut to the
    dusk desk by at most a bar), and the final Dadd9 on the end card's bar line (compose())."""
    kH = bar_at(MARK["hook_bell"] + 1.0, early=0)          # the first full bar after the bell (the entry roll before it)
    kM = int(round((MARK["world_mug"] - GRID0) / BAR))     # the bar line nearest the match cut: the Asus4 bar ends there
    kW = bar_at(SEC["greeting"])
    kU = bar_at(next(s["start"] for s in CUES["scenes"] if s["id"] == 6))
    k7 = bar_at(SEC["montage"])
    kQ = bar_at(SEC["before_build"])
    kB = bar_at(SEC["build"])
    kL = bar_at(SEC["lift"], early=0)
    kE = end_bar()
    kC = kE - (2 if kE - kL >= 4 else 1)                   # the close's first bar
    build = {8: ["Bm", "Bm/A", "G", "G/F#", "Em7", "Em/D", "Asus4", "A"],
             7: ["Bm", "Bm/A", "G", "G/F#", "Em7", "Asus4", "A"]}
    assert kL - kB in build, f"the build must be 7 or 8 bars into the lift (bars {kB}..{kL})"
    strum = ["D", "A/C#", "Bm", "G"]
    p = [(kH, cyc(["D", "A/C#", "Bm7", "Gmaj7", "D/F#"], kM - kH - 1) + ["Asus4"], "pick_soft"),   # the hook
         (kW, cyc(["D", "G", "Bm", "A"], kU - kW), "pick"),                         # Monday: greeting, title, Ask
         (kU, cyc(["D", "G", "Bm", "A"], k7 - kU), "pick_soft"),                    # Unlock: thinner, nearly dry
         (k7, cyc(["D", "G", "Bm", "A"], kQ - k7), "pick_plus"),                    # the montage: forward
         (kQ, ["D"], "resolve"),                                                    # it resolves into the dusk
         (kQ + 1, cyc(["Bm", "G", "D", "A"], kB - kQ - 1), "pick_soft"),            # under the question: thinner
         (kB, build[kL - kB], "build")]                                             # the code -> (silence) -> the click
    if "tuesday" in SEC:                                                            # the whole sheet: Priya, Lisbon
        kT, kS = bar_at(SEC["tuesday"]), bar_at(SEC["any"])
        p += [(kL, cyc(strum, kT - kL - 1), "strum"), (kT - 1, cyc(strum, kT - kL)[-1:], "ring"),
              (kT, cyc(["D", "G", "Bm", "A"], kS - kT), "pick_soft"), (kS, cyc(strum, kC - kS), "strum_full")]
    elif "any" in SEC:
        kS = bar_at(SEC["any"])
        p += [(kL, cyc(strum, kS - kL), "strum"), (kS, cyc(strum, kC - kS), "strum_full")]
    else:
        p += [(kL, cyc(strum, kC - kL), "strum")]
    p.append((kC, (["Gmaj7"] if kE - kC == 2 else []) + ["Asus4"], "close"))
    return [x for x in p if x[1]]


def chord_at(t: float) -> str:
    k = int(np.floor((t - GRID0) / BAR))
    for first, chords, _ in plan():
        if first <= k < first + len(chords):
            return chords[k - first]
    return "D"


def compose(sc: "S.Score") -> None:
    sc.roll("D", 46, SEC["hook"] + .35, 4.0, step=.11)                # the entry after the bell (the film's)
    for first, chords, style in plan():
        for i, ch in enumerate(chords):
            k = first + i
            nxt = chords[i + 1] if i + 1 < len(chords) else None
            if style == "pick_soft":
                sc.bar_pick(k, ch, base=46)
                if i >= 2:
                    sc.b(CH[ch][1], 50 + min(6, 2 * i), bar(k), BAR * .95)
            elif style == "resolve":
                sc.roll(ch, 44, bar(k) + .15, 3.0, step=.11)
                sc.b(CH[ch][1], 48, bar(k) + .1, 2.8)
            elif style == "pick":
                sc.bar_pick(k, ch)
                sc.bass_walk(k, ch, nxt)
            elif style == "pick_plus":
                sc.bar_pick(k, ch, base=58)
                sc.bass_walk(k, ch, nxt, vel=74)
                sc.g(min(CH[ch][0][-1] + 12, 76), 40, bar(k) + 2.5 * BEAT, .6)
            elif style == "build":
                sc.bar_build(k, ch, i if i < 4 else i + 8 - len(chords))
            elif style == "ring":
                sc.strum(CH[ch][0], 64, bar(k), 4.2)
                sc.b(CH[ch][1], 62, bar(k), 3.4)
            elif style in ("strum", "strum_full"):
                sc.bar_strum(k, ch, full=style == "strum_full")
            elif style == "close":                                # the film's close: slow rolls, the bass under them
                sc.release_before(bar(k) - .03)
                sc.roll(ch, 46 if ch == "Asus4" else 42, bar(k) + .1, BAR + .4, step=.1)
                sc.b(CH[ch][1], 50, bar(k), BAR * .95)
    # the match cut: the hook's Asus4 rings into a breath, and a D chord resolves it on Monday's mug
    sc.release_before(MARK["world_mug"] - .03)
    sc.roll("D", 48, MARK["world_mug"] + .02, 3.6, step=.11)
    sc.b(CH["D"][1], 50, MARK["world_mug"], 3.2)
    # the title: the guitar opens out with the sheet (the bar's own chord rolled, its top an octave up)
    ct = chord_at(MARK["title_card"])
    sc.roll(ct, 52, MARK["title_card"] - .1, 2.6, step=.08, top=min(CH[ct][0][-1] + 5, 76))
    # the end card: the final Dadd9 on its bar line, then its notes picked on softly through the card, ending on the 9th
    # (score_v2's END_FIGURE), faded out by marks.fade_out (music_gate)
    ec = MARK["end_card"]
    sc.release_before(ec - .03)
    for i, n in enumerate(CH["Dadd9"][0]):
        sc.g(n, 72 - 3 * i, ec + i * .11, 6.0, ms=2)
    sc.b(38, 66, ec, 6.0)
    rs = ec + 2.4
    fig = S.END_FIGURE if MARK["fade_out"] - rs > 9.5 else S.END_FIGURE_9
    # its picking slows into the fade and its last note (the 9th, the bell's E) lands 87 % of the way from the re-strike
    # to marks.fade_out, as the film's card does: on a longer card the figure is played that much slower
    k = max(1.0, .87 * (MARK["fade_out"] - rs) / fig[-1][1])
    sc.figure(rs, MARK["fade_out"] + .5, [(n, round(dt * k, 3), v) for n, dt, v in fig])
    sc.b(38, 48, rs, MARK["fade_out"] + .5 - rs)


def music_gate() -> np.ndarray:
    """Silence where the picture asks for it: nothing before the bell; the true silence before "Ah... fussy." (from
    the end of "...on a word." to the tab change, where the lift lands); on the end card the last chord holds, then
    falls away by marks.fade_out (the film's curve)."""
    t = np.arange(N) / SR
    g = np.ones(N)
    g[t < MARK["hook_bell"]] = 0.0
    voice = {v["ad_line"]: v for v in CUES["voice"]}
    a = voice[26]["speech"][1] + .05                            # "...I don't change the system on a word."
    b = MARK["tab_change"] - .01
    g[(t >= a) & (t < b)] = 0.0
    f = (t >= a - .25) & (t < a)
    g[f] *= .5 + .5 * np.cos(np.pi * (t[f] - (a - .25)) / .25)
    a, b = MARK["end_card"] + 1.5, MARK["fade_out"]
    f = (t >= a) & (t < b)
    u = (t[f] - a) / (b - a)
    g[f] *= .5 + .5 * np.cos(np.pi * u ** 2)
    g[t >= b] = 0.0
    return g.astype(np.float32)


def spot_ducks() -> np.ndarray:
    """The score steps back for the key turning (the film's 5 dB)."""
    spots = [(MARK["unlock_key"], 5.0, .15, 1.0)]
    g = np.zeros(N)
    t = np.arange(N) / SR
    for tc, d, pre, post in spots:
        a, b = tc - pre, tc + post
        up = np.clip((t - (a - .08)) / .08, 0, 1)
        dn = np.clip(((b + .4) - t) / .4, 0, 1)
        g = np.minimum(g, -d * np.minimum(up, dn))
    return cq.db(g)


# ── voices: the film's chain ───────────────────────────────────────────────────────────────────────────────────────
def voices(lines: list[dict]) -> np.ndarray:
    import pyloudnorm as pyln
    meter = pyln.Meter(SR)
    film_man = json.loads((FILM_AUDIO / "voice" / "manifest.json").read_text(encoding="utf-8"))
    ad_man = {e["n"]: e for e in json.loads((HERE / "voice" / "manifest.json").read_text(encoding="utf-8"))}
    # the ad's own takes (the new Barnaby lines, the director's ad take) as absolute paths, for clear_takes()
    own = [{"who": ad_man[v["ad_line"]]["who"], "file": str(HERE / ad_man[v["ad_line"]]["file"]), "src": "take"}
           for v in lines if not ad_man[v["ad_line"]].get("film_line")]
    cleaned = S.clear_takes(film_man + own)                      # cached by bytes: the film's takes are cache hits
    raw = {}
    for line in film_man:
        y = cleaned.get(line["file"])
        y = S._read_mono(FILM_AUDIO / line["file"]) if y is None else y
        raw[line["file"]] = cq.sos_filter(y, "highpass", 75).astype(np.float32)
    for line in own:
        y = cleaned.get(line["file"])
        y = S._read_mono(Path(line["file"])) if y is None else y
        raw[line["file"]] = cq.sos_filter(y, "highpass", 75).astype(np.float32)
    by = {}
    for line in film_man + own:                                   # the match EQ, fitted as the film's
        if S.is_take(line):
            by.setdefault(line["who"], []).append(raw[line["file"]])
    ref = S.ltas(by["Barnaby"])
    curves = {who: S.match_curve(ref, S.ltas(xs), S.f0_median(xs)) for who, xs in by.items() if who != "Barnaby"}
    out, near = cq.bus(), cq.bus()
    grs = []
    for v in lines:
        e = ad_man[v["ad_line"]]
        key = e["film_file"].split("/audio/", 1)[1] if e.get("film_line") else str(HERE / e["file"])
        mono = raw[key]
        if e["who"] in curves and e["src"] == "take":
            mono = S.apply_eq(mono, curves[e["who"]])
        mono, _ = S.deess(mono)
        mono, gr = S.compress(mono, **S.COMP)
        grs.append(gr)
        lk = meter.integrated_loudness(mono.astype(np.float64)) if len(mono) > .6 * SR else -99.0
        if not np.isfinite(lk) or lk < -70:
            act = np.abs(mono) > 1e-3
            kw = cq.k_weight(mono[None, :].astype(np.float64))[0]
            lk = -0.691 + 10 * np.log10((kw[act] ** 2).mean() + 1e-12)
        mono = (mono * 10 ** ((S.VOICE_LEVEL - lk) / 20)).astype(np.float32)
        if e.get("segments"):                                     # the film's line, processed whole, cut as the ad's
            mono = voices_ad.apply_segments(mono, SR, e["segments"])
        pan = {"Barnaby": 0.0, "Martin": -0.12, "Theo": -0.1, "Priya": 0.12}.get(e["who"], 0.0)
        cq.place(out, mono, float(v["t"]), 1.0, pan)
        cq.place(near, mono, float(v["t"]), .16, pan)
    print(f"  {len(lines)} lines; compression {np.median(grs):.1f} dB median on the louder words")
    for who, c in curves.items():
        print(f"  match EQ {who}: largest {np.abs(c).max():.1f} dB")
    near = cq.sos_filter(near, "highpass", 250).astype(np.float32)
    small = cq.convolve(near, cq.make_ir(0.28, .6, "booth", lp=6500, predelay=.004)) * .5
    out = out + small.astype(np.float32)
    pk = float(np.abs(out).max())
    return out * cq.limiter_gain(out, 20 * np.log10(pk) - 6.0)


# ── the ad's foley: the film's foley.render on the ad's cues ───────────────────────────────────────────────────────
def extra_cues(cues: dict) -> list[dict]:
    """In place of foley.extra_cues (the film's derived effects): Barnaby's steps to drawer 1 in Ask (marks.ask_walk to
    marks.ask_pads, as the film derives them) and the hand-back chimes on the laps (foley.handback_chimes)."""
    mk = cues["marks"]
    out = []
    if "ask_walk" in mk:
        t0, t1 = mk["ask_walk"] + .15, mk["ask_pads"] - .35
        n = int((t1 - t0) / .42) + 1
        out += [{"t": round(t0 + k * (t1 - t0) / max(1, n - 1), 3), "type": "step",
                 "gain": .13 if 0 < k < n - 1 else .1, "label": "Barnaby walks the workshop floor to drawer 1"}
                for k in range(n)]
    out += foley.handback_chimes({"marks": {**mk, "walk4": mk.get("compose_tom_step", 1e9)}})
    return [c for c in out if c["t"] < 1e8]


def foley_cues() -> dict:
    """The ad's cues as foley.render expects the film's: the marks it reads by the film's names (the Lisbon span for
    the modern mouse, Monday for the night beds' lift), the phone buzz taken out (rendered here)."""
    mk = dict(MARK)
    mk.setdefault("lisbon_wide", mk.get("any_desk", 1e9))
    mk.setdefault("shop_night", mk.get("end_dusk", 1e9))
    mk.setdefault("slot_click", mk["monday"])
    return {**CUES, "marks": mk, "sfx": [s for s in CUES["sfx"] if s["type"] != "phone_buzz"]}


def phone_buzz(seed: int) -> tuple[np.ndarray, float]:
    """Tom's phone on a cafe table: two short buzzes (0.3 s, 0.16 s apart), the motor (~165 Hz, its harmonics) and the
    table's rattle (band-passed noise gated at the motor's rate), small and a little dull (ad-only: the film has none)."""
    r = np.random.default_rng(seed)
    one = int(.3 * SR)
    t = np.arange(one) / SR
    f0 = 165 + r.normal(0, 2)
    motor = sum(np.sin(2 * np.pi * f0 * k * t + r.uniform(0, 6.28)) / k ** 1.3 for k in range(1, 7))
    rattle = foley.filt(r.normal(0, 1, one), "bandpass", (1400, 4200)) * (.5 + .5 * np.sign(np.sin(2 * np.pi * f0 / 2 * t)))
    env = np.minimum(1, t / .015) * np.clip((t[-1] - t) / .03, 0, 1)
    b = ((motor * .5 + rattle * .35) * env).astype(np.float32)
    gap = np.zeros(int(.16 * SR), np.float32)
    y = np.concatenate([b, gap, b * .95])
    y = foley.filt(y, "lowpass", 3200)
    return (y / (np.abs(y).max() + 1e-9)).astype(np.float32), 0.0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--no-vst", action="store_true")
    ap.add_argument("--fresh", action="store_true")
    ap.add_argument("--target", type=float, default=-16.0)
    a = ap.parse_args()
    t0 = time.time()
    print(f"ad {DUR:.2f} s; grid: bar 0 at {GRID0:.2f} s, lift bar line at {LIFT:.2f} s; cuts: "
          f"{', '.join(CUES.get('cuts', {})) or 'none'}")
    for first, chords, style in plan():
        print(f"  bars {first:3d}-{first + len(chords) - 1:3d}  {bar(first):7.2f}-{bar(first + len(chords)):7.2f}  "
              f"{style:10} {' '.join(chords)}")
    assert abs(bar(bar_at(SEC["lift"], early=0)) - LIFT) < 1e-6, "the lift must land on the tab change"
    assert abs((MARK["end_card"] - GRID0) / BAR - round((MARK["end_card"] - GRID0) / BAR)) < 1e-6, \
        "the end card must sit on a bar line"
    voice_lines = CUES["voice"]
    fussy = next(v for v in voice_lines if v["ad_line"] == 27)
    print(f"  the click {MARK['click_build']:.2f} on 'fussy' ({fussy['speech'][0]:.2f}-{fussy['speech'][1]:.2f})")
    sc = S.Score()
    compose(sc)
    print(f"composed: {len(sc.guitar)} guitar notes, {len(sc.bass)} bass notes")
    if a.no_vst:
        gtr, bass = S.stand_in(sc.guitar), S.stand_in([(n + 12, v, t, d) for n, v, t, d in sc.bass], .2)
    else:
        print("rendering guitar (Ample Guitar M Lite II) ...")
        gtr = S.render_instrument(S.GUITAR, sc.guitar, wait=8.0, fresh=a.fresh)
        print("rendering bass (MODO BASS 2) ...")
        bass = S.render_instrument(S.BASS, sc.bass, wait=2.0, fresh=a.fresh)
    for name, x in (("guitar", gtr), ("bass", bass)):
        if float(np.abs(x).max()) < 1e-4:
            print(f"  !! {name} is silent")
            return 3
    gtr = gtr / (np.abs(gtr).max() + 1e-9) * .5
    bass = bass / (np.abs(bass).max() + 1e-9) * .42
    dry = gtr + bass * .9
    send = cq.sos_filter(gtr + .15 * bass, "highpass", 220).astype(np.float32)
    wet = S.reverb(send) if not a.no_vst else cq.convolve(send, cq.make_ir(2.4, 4.0, "music", lp=8000))
    music = (dry + .32 * wet).astype(np.float32) * .8
    music = music * music_gate()

    man = voice_lines                                             # (each has "speech": the film's helpers read it)
    free = S.wordless(man)
    music = music * cq.db(S.MUSIC_LIFT * free).astype(np.float32)
    print("voices ...")
    voice = voices(voice_lines)
    venv = np.clip(S.envelope(voice, .08, .45) / .05, 0, 1).astype(np.float32)
    look = int(.06 * SR)
    venv = np.concatenate([venv[look:], np.repeat(venv[-1:], look)])
    dip = foley.peq(music, 2500, -3.0, .8)
    ms = S.uniform_filter1d((music.astype(np.float64) ** 2).mean(0), int(.4 * SR))
    mdb = 10 * np.log10(ms + 1e-12)
    ref = float(np.median(mdb[venv > .5]))
    extra = np.clip(mdb - ref, 0, 4) * venv
    music = (music * (1 - venv) + dip * venv) * cq.db(-8.0 * venv - extra).astype(np.float32)
    music = music * spot_ducks().astype(np.float32)
    music = music * S.short_ducks(man).astype(np.float32)
    print("sound effects + ambience (Core Library) ...")
    CACHE.mkdir(parents=True, exist_ok=True)
    np.save(CACHE / "voice_env.npy", venv)
    free_beds = S.wordless(man, **S.BEDS_ENV)
    np.save(CACHE / "wordless.npy", free_beds)
    foley.extra_cues = extra_cues                                  # the ad's derived effects (not the film's)
    sfx, amb, report = foley.render(foley_cues(), N, venv, lift=free_beds)
    phone = foley.Buses(N)
    for k, s in enumerate(c for c in CUES["sfx"] if c["type"] == "phone_buzz"):
        y, o = phone_buzz(k + 7)
        phone.put(y, float(s["t"]) - o, .06 * float(s.get("gain", .4)) / .4, .2, "world", send=.2)
        report.append((s, "phone_buzz", "one-shot", float(s["t"]), float(s["t"]) - o + foley.onset(y)))
    sfx = sfx + phone.render()
    amb = amb * cq.db(-4.0 * venv).astype(np.float32)
    sfx = sfx * cq.db(-2.0 * venv).astype(np.float32)
    music = music * S.clear_ducks(man, voice, music, sfx + amb).astype(np.float32)
    worst = max((abs(ta - t) for _, _, kind, t, ta in report if ta is not None), default=0.0)
    print(f"  {len(report)} cues; one-shots land within {worst * 1000:.0f} ms of their cue (first transient)")
    print("mastering ...")
    st = S.master({"music": music.astype(np.float64), "effects": sfx.astype(np.float64),
                   "ambience": amb.astype(np.float64), "voice": voice.astype(np.float64)}, a.target)
    out = {**st, "sfx": st["effects"] + st["ambience"], "soundtrack": sum(st.values())}
    for name, x in out.items():
        cq.write_wav(str(HERE / f"{name}.wav"), x)
    print(f"wrote {HERE / 'soundtrack.wav'} + stems ({DUR:.2f} s) in {time.time() - t0:.1f}s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
