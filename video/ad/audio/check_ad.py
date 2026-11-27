"""Measure the ad's soundtrack with the film's check tooling (video/v2/audio/check.py, its functions pointed at the ad's
cue sheet): loudness and true peak (pyloudnorm, 4x oversampled, and ffmpeg ebur128), the stems, every effect against
its cue, the dialogue against everything under it, each speaker's level, excerpts at the key moments.

  runtime/audio/.venv/Scripts/python video/ad/audio/check_ad.py

Writes video/ad/audio/check_ad.json (the measurements) and .cache/audio/ad/excerpts/*.wav. Targets: -16 LUFS (+-0.5),
true peak <= -1.0 dBTP, every line >= 14 dB over everything under it, every one-shot within 40 ms of its cue.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf

HERE = Path(__file__).resolve().parent
AD = HERE.parent
ROOT = AD.parents[1]
sys.path.insert(0, str(ROOT / "video" / "v2" / "audio"))
sys.path.insert(0, str(HERE))
import check as C  # noqa: E402  (the film's measurements)
import foley  # noqa: E402
import score_ad  # noqa: E402  (the ad's derived effects, for the cue list)

CUES = json.loads((AD / "cues.json").read_text(encoding="utf-8"))
MARK = CUES["marks"]
C.CUES, C.MARK, C.HERE = CUES, MARK, HERE
foley.extra_cues = score_ad.extra_cues
OUT = ROOT / ".cache" / "audio" / "ad" / "excerpts"
CLEAR_MIN = 14.0


def moments() -> dict:
    v = {x["ad_line"]: x for x in CUES["voice"]}
    return {"hook_bell": (MARK["hook_bell"] - 1.5, MARK["hook_bell"] + 4.0, MARK["hook_bell"]),
            "hook_theo_and_build": (MARK["talk1"] - .5, MARK["hook_count"] + 1.0, MARK["hook_holo_build"]),
            "match_cut_martin": (MARK["world_mug"] - 1.5, v[2]["speech"][1] + 1.0, MARK["world_mug"]),
            "title": (MARK["title_world"] - .5, MARK["title_card"] + 2.5, MARK["title_card"]),
            "unlock_key_landing": (MARK["unlock_click"] - .5, MARK["rev_b_filed"] + .5, MARK["unlock_key"]),
            "compose_laps": (MARK["compose_clunk1"] - .3, v[15]["speech"][0], MARK["lap1_1"]),
            "compose_cafe": (MARK["compose_made"] - .5, v[19]["speech"][1] + .8, MARK["compose_phone"]),
            "build_silence_fussy_lift": (v[26]["speech"][1] - 1.0, MARK["tab_change"] + 3.0, MARK["click_build"]),
            "end_card": (MARK["end_dusk"] - 1.0, CUES["duration"], MARK["end_card"])}


def main() -> int:
    path = HERE / "soundtrack.wav"
    mix, sr = sf.read(str(path), always_2d=True)
    st = {k: sf.read(str(HERE / f"{k}.wav"), always_2d=True)[0] for k in C.STEMS}
    meter = pyln.Meter(sr)
    res = {"dur": round(len(mix) / sr, 3), "clock": CUES["duration"], "cuts": list(CUES.get("cuts", {}))}
    if abs(len(mix) / sr - float(CUES["duration"])) > .01:
        print(f"soundtrack.wav is {len(mix) / sr:.2f} s but the clock is {CUES['duration']} s: re-run score_ad.py")
        return 2
    res["pyloudnorm_I"] = round(meter.integrated_loudness(mix), 2)
    res["true_peak_dbtp_4x"] = round(C.db(C.true_peak(mix, sr)), 2)
    res["sample_peak_dbfs"] = round(C.db(np.abs(mix).max()), 2)
    eb = C.ffmpeg_ebur128(path)
    res["ffmpeg"] = {k: eb[k] for k in ("I", "LRA", "TP", "LRA_low", "LRA_high")}
    res["stems_sum_err_dbfs"] = round(C.db(np.abs(sum(st.values()) - mix).max()), 1)
    res["stems_I"] = {k: (round(meter.integrated_loudness(x), 1) if C.rms(x) > 1e-6 else None) for k, x in st.items()}
    print(f"soundtrack {res['dur']} s: {res['pyloudnorm_I']} LUFS (pyloudnorm), ffmpeg I {eb['I']} LUFS, LRA {eb['LRA']} "
          f"LU, true peak {eb['TP']} dBTP (ffmpeg) / {res['true_peak_dbtp_4x']} dBTP (4x); stems sum within "
          f"{res['stems_sum_err_dbfs']} dBFS; stems {res['stems_I']}")

    rows = C.cue_onsets(st["effects"], sr)
    devs = [abs(r["dev_ms"]) for r in rows if r["dev_ms"] is not None]
    bad = [r for r in rows if r["onset"] is None or abs(r["dev_ms"]) > 40]
    res["cues"] = {"one_shots": len(rows), "median_ms": float(np.median(devs)), "max_ms": max(devs),
                   "late_or_unheard": [{k: r[k] for k in ("t", "type", "label", "dev_ms")} for r in bad]}
    print(f"effect cues: {len(rows)} one-shots; onset vs cue median {np.median(devs):.0f} ms, max {max(devs)} ms")
    for r in bad:
        print(f"  ! {r['type']} at {r['t']:.2f} ({r['label'][:60]}): {r['dev_ms']} ms")
    by = {}
    for r in rows:
        by.setdefault(r["type"], []).append(r)
    res["cue_peaks"] = {k: {"n": len(v), "peak_dbfs": max(r["peak_dbfs"] for r in v)} for k, v in by.items()}

    dl, per = [], {}
    for v in sorted(CUES["voice"], key=lambda v: v["speech"][0]):
        a, b = v["speech"]
        sl = slice(int(a * sr), int(b * sr))
        vo = st["voice"][sl]
        under = st["music"][sl] + st["effects"][sl] + st["ambience"][sl]
        dl.append({"line": v["ad_line"], "who": v["who"], "t": a, "clear_db": round(C.db(C.rms(vo)) - C.db(C.rms(under)), 1),
                   "under": {k: round(C.db(C.rms(st[k][sl])), 1) for k in ("music", "effects", "ambience")}})
        if len(vo) > .5 * sr:
            per.setdefault(v["who"], []).append(meter.integrated_loudness(vo))
    cl = np.array([r["clear_db"] for r in dl])
    res["dialogue"] = {"min_db": float(cl.min()), "median_db": float(np.median(cl)),
                       "lowest": sorted(dl, key=lambda r: r["clear_db"])[:4]}
    res["speakers"] = {k: {"lines": len(x), "median_lufs": round(float(np.median(x)), 1),
                           "range": [round(float(min(x)), 1), round(float(max(x)), 1)]} for k, x in per.items()}
    print(f"dialogue over everything under it: min {cl.min():.1f} dB, median {np.median(cl):.1f} dB")
    for r in res["dialogue"]["lowest"]:
        print(f"  line {r['line']:2d} {r['who']:8} at {r['t']:7.2f}: {r['clear_db']} dB  {r['under']}")
    print("speakers: " + "; ".join(f"{k} {v['lines']} lines, median {v['median_lufs']} LUFS" for k, v in res["speakers"].items()))

    OUT.mkdir(parents=True, exist_ok=True)
    res["moments"] = {}
    for name, (t0, t1, te) in moments().items():
        x = mix[int(t0 * sr): int(t1 * sr)]
        sf.write(str(OUT / f"{name}.wav"), x, sr, subtype="PCM_16")
        ev = slice(int((te - .05) * sr), int((te + .6) * sr))
        res["moments"][name] = {"from": round(t0, 2), "to": round(t1, 2), "lufs": round(meter.integrated_loudness(x), 1)
                                if len(x) > sr * .5 else None, "event_tp_dbtp": round(C.db(C.true_peak(mix[ev], sr)), 1)}
    ok = (eb["TP"] is not None and eb["TP"] <= -1.0 and abs(eb["I"] + 16) <= .5 and cl.min() >= CLEAR_MIN
          and not bad and sr == 48000 and mix.shape[1] == 2)
    res["pass"] = bool(ok)
    (HERE / "check_ad.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print("PASS" if ok else "CHECK")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
