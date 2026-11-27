"""Measure concept D's soundtrack (in the spirit of video/ad/audio/check_ad.py, with the film's check tooling pointed at
D's cue sheet): every musical hit sounds at its time, no music under any line, every plugin produced sound, the level of
every stem, no clicks at the edits; and loudness, true peak, the one-shot effects against their cues, the dialogue
against everything under it.

  runtime/audio/.venv/Scripts/python video/ad/d/audio/check_d.py

Reads video/ad/d/audio/*.wav and score_d.py's .cache/audio/ad_d/ (the band's stems, score_d.json); writes
video/ad/d/audio/check_d.json. Targets: -16 LUFS (+-0.5), true peak <= -1.0 dBTP, no sample at full scale; every hit's
onset within 60 ms of its time; the music at digital silence under every line (-80 dBFS); every line >= 14 dB over
everything under it; every one-shot effect within 40 ms of its cue; no click (an isolated spike in the second
difference, 12x over its 20 ms surroundings) at any edit.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import signal

HERE = Path(__file__).resolve().parent
D = HERE.parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT / "video" / "v2" / "audio"))
import check as C  # noqa: E402  (the film's measurements)
import foley  # noqa: E402

CUES = json.loads((D / "cues.json").read_text(encoding="utf-8"))
MARK = CUES["marks"]
C.CUES, C.MARK, C.HERE = CUES, MARK, HERE
foley.extra_cues = lambda cues: []                            # D lists every cue itself (as score_d.py)
CACHE = ROOT / ".cache" / "audio" / "ad_d"
SWELLS = {"ep4_swell", "tue_tbc"}                             # reversed swells: they rise, they have no attack
CLEAR_MIN, HIT_MS, FX_MS, SILENT_DB = 14.0, 60, 40, -80.0


def env_db(x, sr, hop=.002):
    m = np.abs(x).max(0) if x.ndim == 2 else np.abs(x)
    h = int(hop * sr)
    b = m[: len(m) // h * h].reshape(-1, h).max(1)
    return 20 * np.log10(b + 1e-9), hop


def onset(e, hop, t, pre=.03, post=.12, rise=6.0):
    """The first 2 ms frame in t-pre..t+post that rises `rise` dB over the median of the 50 ms before it (and above
    -55 dBFS), or None."""
    for i in range(int((t - pre) / hop), int((t + post) / hop)):
        base = np.median(e[max(0, i - 25): max(1, i - 2)])
        if e[i] > max(base + rise, -55):
            return i * hop
    return None


def clicks(x, sr, at=None, win=.01):
    """Isolated spikes in the second difference against its 20 ms surroundings: (time, ratio) over the whole signal,
    or the largest ratio near each time in `at`."""
    m = x.mean(0) if x.ndim == 2 else x
    d2 = np.abs(np.diff(m.astype(np.float64), 2))
    loc = np.sqrt(np.maximum(signal.fftconvolve(d2 ** 2, np.ones(960) / 960, mode="same"), 0)) + 1e-9
    ratio = d2 / loc
    if at is None:
        idx = np.where((ratio > 12) & (d2 > 2e-3))[0]
        return [(round(i / sr, 3), round(float(ratio[i]), 1)) for i in idx]
    out = []
    for t in at:
        i0, i1 = max(0, int((t - win) * sr)), min(len(ratio), int((t + win) * sr))
        seg_r, seg_d = ratio[i0:i1], d2[i0:i1]
        bad = seg_r[(seg_d > 2e-3)]
        out.append((round(t, 3), round(float(bad.max()), 1) if len(bad) else 0.0))
    return out


def main() -> int:
    path = HERE / "soundtrack.wav"
    mix, sr = sf.read(str(path), always_2d=True)
    mix = mix.T
    st = {k: sf.read(str(HERE / f"{k}.wav"), always_2d=True)[0].T for k in C.STEMS}
    band = {p.stem: sf.read(str(p), always_2d=True)[0].T for p in sorted((CACHE / "stems").glob("*.wav"))}
    rep = json.loads((CACHE / "score_d.json").read_text(encoding="utf-8"))
    meter = pyln.Meter(sr)
    res: dict = {"dur": round(mix.shape[1] / sr, 3), "clock": CUES["duration"]}
    if abs(mix.shape[1] / sr - float(CUES["duration"])) > .01:
        print(f"soundtrack.wav is {mix.shape[1] / sr:.2f} s but the clock is {CUES['duration']} s: re-run score_d.py")
        return 2

    # loudness, peaks, the stems
    res["pyloudnorm_I"] = round(meter.integrated_loudness(mix.T), 2)
    res["true_peak_dbtp_4x"] = round(C.db(C.true_peak(mix.T, sr)), 2)
    res["sample_peak_dbfs"] = round(C.db(np.abs(mix).max()), 2)
    eb = C.ffmpeg_ebur128(path)
    res["ffmpeg"] = {k: eb[k] for k in ("I", "LRA", "TP")}
    res["stems_sum_err_dbfs"] = round(C.db(np.abs(sum(st.values()) - mix).max()), 1)
    res["stems"] = {k: {"I": round(meter.integrated_loudness(x.T), 1) if C.rms(x) > 1e-6 else None,
                        "peak_dbfs": round(C.db(np.abs(x).max()), 1)} for k, x in st.items()}
    print(f"soundtrack {res['dur']} s, {sr} Hz, {mix.shape[0]} ch: {res['pyloudnorm_I']} LUFS (pyloudnorm), ffmpeg I "
          f"{eb['I']} LUFS, LRA {eb['LRA']} LU, true peak {eb['TP']} dBTP (ffmpeg) / {res['true_peak_dbtp_4x']} dBTP "
          f"(4x), sample peak {res['sample_peak_dbfs']} dBFS; stems sum within {res['stems_sum_err_dbfs']} dBFS")
    print("stems: " + "; ".join(f"{k} {v['I']} LUFS, peak {v['peak_dbfs']}" for k, v in res["stems"].items()))

    # 1. every hit at its time: the music stem's onset (or, under a ringing figure, the instrument's own stem)
    e_mus, hop = env_db(st["music"], sr)
    envs = {k: env_db(x, sr)[0] for k, x in band.items()}
    rows, bad_hits = [], []
    for h in CUES["hits"]:
        t = float(rep.get("moved", {}).get(h["hit"], h["t"]))        # where score_d.py placed it (see "moved")
        who = [k for k, x in band.items() if k != "room"
               and C.db(C.rms(x[:, int(t * sr): int((t + .3) * sr)])) > -50]
        if h["hit"] in SWELLS:
            a = C.db(C.rms(st["music"][:, int(t * sr): int((t + .3) * sr)]))
            b = C.db(C.rms(st["music"][:, int((t + .3 * (1 if h["hit"] == "ep4_swell" else 6)) * sr):
                                        int((t + .6 * (1 if h["hit"] == "ep4_swell" else 4.4)) * sr)]))
            ok = bool(b > a + 3 and b > -45)
            rows.append({"hit": h["hit"], "t": t, "kind": "swell", "rises_db": round(b - a, 1), "who": who, "ok": ok})
        else:
            found, via = onset(e_mus, hop, t), "music"
            if found is None:
                for k, e in envs.items():
                    if k == "room":
                        continue
                    f = onset(e, hop, t, rise=4.0)
                    if f is not None and (found is None or abs(f - t) < abs(found - t)):
                        found, via = f, k
            dev = None if found is None else round((found - t) * 1000)
            ok = bool(dev is not None and abs(dev) <= HIT_MS)
            rows.append({"hit": h["hit"], "t": t, "kind": "onset", "dev_ms": dev, "via": via, "who": who, "ok": ok,
                         "peak_dbfs": round(C.db(np.abs(st["music"][:, int(t * sr): int((t + .3) * sr)]).max()), 1)})
        if not rows[-1]["ok"]:
            bad_hits.append(rows[-1])
    devs = [abs(r["dev_ms"]) for r in rows if r.get("dev_ms") is not None]
    res["hits"] = {"n": len(rows), "median_ms": float(np.median(devs)), "max_ms": max(devs), "rows": rows,
                   "failed": bad_hits}
    print(f"\n1. hits: {len(rows)}; onsets within median {np.median(devs):.0f} ms, max {max(devs)} ms of their times; "
          f"{len(bad_hits)} failed")
    for r in rows:
        tag = (f"{r['dev_ms']:+4d} ms ({r['via']})" if r["kind"] == "onset" and r["dev_ms"] is not None
               else (f"swell, rises {r['rises_db']} dB" if r["kind"] == "swell" else "NOT HEARD"))
        print(f"   {r['t']:7.2f} {r['hit']:18} {tag:24} {'ok ' if r['ok'] else 'BAD'} {', '.join(r['who'])}")

    # 2. no music under any line (the slots too)
    under = []
    for v in CUES["voice"]:
        a, b = v["speech"]
        seg = st["music"][:, int(a * sr): int(b * sr)]
        under.append({"line": v["line"], "who": v["who"], "t": a, "music_max_dbfs": round(C.db(np.abs(seg).max()), 1),
                      "slot": v.get("src") == "slot"})
    worst = max(under, key=lambda r: r["music_max_dbfs"])
    res["music_under_lines"] = {"worst": worst, "ok": bool(worst["music_max_dbfs"] <= SILENT_DB)}
    print(f"\n2. music under the lines: the loudest is line {worst['line']} ({worst['who']}, {worst['t']:.2f} s) at "
          f"{worst['music_max_dbfs']} dBFS (silence: <= {SILENT_DB})")

    # 3. every plugin produced sound, and where each instrument plays
    hits_by = {k: sum(k in r["who"] for r in rows) for k in band if k != "room"}
    res["plugins"] = {k: v for k, v in rep["render"].items()}
    silent = [k for k, v in rep["render"].items() if v["peak_dbfs"] < -60]
    res["band_stems"] = {k: {"peak_dbfs": round(C.db(np.abs(x).max()), 1), "hits": hits_by.get(k)}
                         for k, x in band.items()}
    print("\n3. plugins (raw render peak): " + "; ".join(f"{k} ({v['plugin']}) {v['peak_dbfs']} dBFS"
                                                          for k, v in rep["render"].items()))
    print("   band stems (mastered peak, hits sounding): " + "; ".join(
        f"{k} {v['peak_dbfs']} dBFS, {v['hits']}" for k, v in res["band_stems"].items()))
    if silent:
        print("   ! silent: " + ", ".join(silent))

    # 4. levels: the dialogue against everything under it, the speakers, the one-shot effects against their cues
    dl, per = [], {}
    for v in sorted(CUES["voice"], key=lambda v: v["speech"][0]):
        if v.get("src") == "slot" and not v.get("file"):
            continue
        a, b = v["speech"]
        sl = slice(int(a * sr), int(b * sr))
        vo = st["voice"][:, sl]
        und = st["music"][:, sl] + st["effects"][:, sl] + st["ambience"][:, sl]
        dl.append({"line": v["line"], "who": v["who"], "t": a, "clear_db": round(C.db(C.rms(vo)) - C.db(C.rms(und)), 1)})
        if vo.shape[1] > .5 * sr:
            per.setdefault(v["who"], []).append(meter.integrated_loudness(vo.T))
    cl = np.array([r["clear_db"] for r in dl])
    res["dialogue"] = {"min_db": float(cl.min()), "median_db": float(np.median(cl)),
                       "lowest": sorted(dl, key=lambda r: r["clear_db"])[:4]}
    res["speakers"] = {k: {"lines": len(x), "median_lufs": round(float(np.median(x)), 1)} for k, x in per.items()}
    fx_rows = C.cue_onsets(st["effects"].T, sr)
    fdev = [abs(r["dev_ms"]) for r in fx_rows if r["dev_ms"] is not None]
    fbad = [r for r in fx_rows if r["onset"] is None or abs(r["dev_ms"]) > FX_MS]
    res["effects"] = {"one_shots": len(fx_rows), "median_ms": float(np.median(fdev)), "max_ms": max(fdev),
                      "late_or_unheard": [{k: r[k] for k in ("t", "type", "label", "dev_ms")} for r in fbad]}
    print(f"\n4. dialogue over everything under it: min {cl.min():.1f} dB, median {np.median(cl):.1f} dB; speakers: "
          + "; ".join(f"{k} {v['lines']} lines, median {v['median_lufs']} LUFS" for k, v in res["speakers"].items()))
    print(f"   effects: {len(fx_rows)} one-shots, onset vs cue median {np.median(fdev):.0f} ms, max {max(fdev)} ms")
    for r in fbad:
        print(f"   ! {r['type']} at {r['t']:.2f} ({r['label'][:60]}): {r['dev_ms']} ms")

    # 5. clicks: anywhere in the mix and the music, and at every edit (the music's windows, the speech gate, the lines)
    edits = sorted({round(x, 3) for ws in rep["windows"].values() for a, b, fo in ws for x in (a, b, b - fo)}
                   | {round(float(v["speech"][0]) - .37, 3) for v in CUES["voice"]}
                   | {round(float(v["speech"][1]) + .05, 3) for v in CUES["voice"]}
                   | {round(float(r["t"]), 3) for r in rep["voices"]}
                   | {round(float(r["t"]) + float(r["dur"]), 3) for r in rep["voices"]})
    edits = [t for t in edits if .02 < t < res["dur"] - .02]
    anywhere = {"mix": clicks(mix, sr), "music": clicks(st["music"], sr)}
    # a spike the voice stem alone has, inside a line's speech, is the take's own (a consonant: rough cut 1's
    # voice.wav has the same ones at the same offsets into the same lines), not an edit
    in_take = {t for t, _ in clicks(st["voice"], sr)
               if any(float(v["speech"][0]) - .05 <= t <= float(v["speech"][1]) + .05 for v in CUES["voice"])}
    takes = [(t, r) for t, r in anywhere["mix"] if any(abs(t - u) < .003 for u in in_take)]
    stray = [(t, r) for t, r in anywhere["mix"] if (t, r) not in takes]
    at_edits = clicks(mix, sr, edits)
    worst_edit = max(at_edits, key=lambda r: r[1])
    res["clicks"] = {"in_takes": takes, "stray": stray, "music": anywhere["music"], "edits": len(edits),
                     "worst_edit": worst_edit}
    print(f"\n5. clicks: {len(stray)} stray in the mix, {len(anywhere['music'])} in the music; at {len(edits)} edits "
          f"the largest spike ratio is {worst_edit[1]} (at {worst_edit[0]} s; a click is > 12); {len(takes)} spikes "
          f"are inside the takes' own words ({', '.join(sorted({f'{t:.2f} s' for t, _ in takes}))}: consonants, "
          f"the same in rough cut 1)")
    for t, r in stray[:6]:
        print(f"   ! mix: {t} s, x{r}")

    ok = (eb["TP"] is not None and eb["TP"] <= -1.0 and abs(eb["I"] + 16) <= .5 and res["sample_peak_dbfs"] < 0
          and not bad_hits and res["music_under_lines"]["ok"] and not silent and cl.min() >= CLEAR_MIN and not fbad
          and not stray and not anywhere["music"] and worst_edit[1] <= 12 and sr == 48000 and mix.shape[0] == 2)
    res["pass"] = bool(ok)
    (HERE / "check_d.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print("\nPASS" if ok else "\nCHECK")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
