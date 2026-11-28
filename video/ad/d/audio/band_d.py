"""Concept D's band and chip: the machinery of the approved sound sketch (.demo/review/ad/concepts/d-mix/sound/), made
self-contained for the repo. score_d.py composes on it.

- The band, hosted offline by DawDreamer (as the film's score_v2.render_instrument): SSD5 (its kit loaded headless, see
  ssd5_state()), Ample Metal Eclipse (driven by its own amp; or clean, for the natural harmonics), MODO BASS 2, the Ample
  acoustic; Crystallizer, Supermassive, Decapitator and VintageVerb as effects.
- Each part is a MIDI file (notes, keyswitches, the pitch wheel) read by load_midi; renders are cached by their notes.
- The chip: two band-limited pulse channels, a 4-bit 32-step wave channel and a 15-bit LFSR noise channel.

Probed facts the score relies on: SSD5's map (kick 36, snare 38, rimshot 40, hats 42/46, toms 48 47 45 43 41, crashes
57 55); the Eclipse's keyswitches (24 sustain, 25 natural harmonic, sounding an octave up and topping out at D#6,
26 palm mute, 31 two octaves up, used as the pinch squeal); MODO plays E1 on MIDI 40 (Part(transpose=12)); the Ample
acoustic Lite has no harmonic articulation. Guitar Rig 7 (empty rack headless) and Shreddage 3 (Kontakt stays empty
headless) are not used: the Eclipse's own amp is the amp.
"""
from __future__ import annotations

import hashlib
import re
import struct
import time
from pathlib import Path

import mido
import numpy as np
from scipy import signal

SR, BLOCK = 48000, 512
P = Path(r"X:\VST Plugins")
SSD5 = P / "VST3" / "SSDSampler5.vst3"
SSD5_KIT = P / "SSD5Library" / "DrumKitPresets" / "SSD 5 Deluxe 2.lib" / "01 Rock Kits.typ" / "Deluxe 2 Free Edition.ssd5kit"
AME = P / "VST3" / "AME.vst3"
MODO = P / "VST3" / "MODO BASS 2.vst3"
AGML = P / "VST2" / "AGML2.dll"
CRYSTAL = P / "VST2" / "Crystallizer.dll"
DECAP = P / "VST2" / "Decapitator.dll"
SUPERMASSIVE = P / "VST3" / "ValhallaSupermassive.vst3"
VVERB = P / "VST3" / "ValhallaVintageVerb.vst3"
ECHOBOY = P / "VST2" / "EchoBoy.dll"

KICK, SN, RIM, HH, OH, T1, T2, T3, T4, T5, CR1, CR2 = 36, 38, 40, 42, 46, 48, 47, 45, 43, 41, 57, 55
KS_SUS, KS_HARM, KS_PM, KS_PINCH = 24, 25, 26, 31


def db_(x) -> float:
    return 20 * np.log10(max(float(x), 1e-12))


# ── MIDI parts ──────────────────────────────────────────────────────────────────────────────────────────────────────
class Part:
    """Notes (seconds), keyswitches and pitch-wheel points, written as a MIDI file at 120 BPM (960 ticks a second)."""

    def __init__(self, name: str, seed: int, transpose: int = 0):
        self.name, self.rng, self.transpose = name, np.random.default_rng(seed), transpose
        self.notes: list[tuple[float, int, int, float]] = []
        self.bends: list[tuple[float, int]] = []

    def n(self, t, note, vel, dur, hum=.004, vh=4):
        t = max(0.0, t + (self.rng.normal(0, hum) if hum else 0.0))
        v = int(np.clip(vel + (self.rng.normal(0, vh) if vh else 0), 1, 127))
        self.notes.append((t, int(note), v, max(.02, dur)))

    def chord(self, t, notes, vel, dur, spread=.008, **kw):
        for i, x in enumerate(notes):
            self.n(t + i * spread, x, vel, dur, **kw)

    def ks(self, t, key):
        self.notes.append((max(0.0, t - .045), key, 100, .02))

    def bend(self, t, semis, rng=12):
        self.bends.append((t, int(np.clip(round(8191 * semis / rng), -8192, 8191))))

    def midi(self, folder: Path) -> Path:
        ev = []
        notes = sorted(self.notes)
        for i, (t, k, v, d) in enumerate(notes):        # a repeated pitch lets go just before it is struck again
            nxt = [s for s, kk, _, _ in notes[i + 1:] if kk == k]
            if nxt:
                d = min(d, nxt[0] - t - .004)
            kk = k + self.transpose
            ev.append((t, 1, mido.Message("note_on", note=kk, velocity=v)))
            ev.append((t + max(.01, d), 0, mido.Message("note_off", note=kk, velocity=0)))
        for t, b in self.bends:
            ev.append((t, 2, mido.Message("pitchwheel", pitch=b)))
        ev.sort(key=lambda e: (e[0], e[1]))
        mf = mido.MidiFile(ticks_per_beat=480)
        tr = mido.MidiTrack()
        mf.tracks.append(tr)
        tr.append(mido.MetaMessage("set_tempo", tempo=500000))
        last = 0
        for t, _, m in ev:
            tick = int(round(t * 960))
            m.time = max(0, tick - last)
            last = max(last, tick)
            tr.append(m)
        folder.mkdir(parents=True, exist_ok=True)
        path = folder / f"{self.name}.mid"
        mf.save(path)
        return path


def setp(p, values: dict):
    for i, v in values.items():
        p.set_parameter(i, float(v))


def _key(*parts) -> str:
    h = hashlib.sha1()
    for p in parts:
        h.update(p if isinstance(p, bytes) else repr(p).encode())
    return h.hexdigest()[:16]


def render_part(plugin: Path, part: Part, rdur: float, cache: Path, setup=None, wait=8.0, state=None, fresh=False,
                tag="", report: dict | None = None) -> np.ndarray:
    """One plugin, one part, the whole clock (stereo float32), cached by the notes (as score_v2.render_instrument)."""
    rn = int(rdur * SR)
    mid = part.midi(cache / "midi")
    key = _key(str(plugin), plugin.stat().st_mtime_ns, mid.read_bytes(), rdur, tag,
               Path(state).read_bytes() if state else b"")
    c = cache / f"{part.name}-{key}.npy"
    if c.exists() and not fresh:
        out = np.load(c)
        print(f"  {part.name}: cached render ({plugin.name})")
    else:
        import dawdreamer as daw
        t = time.time()
        for attempt in range(2):                      # a busy machine can leave a sampler's samples unloaded: a
            eng = daw.RenderEngine(SR, BLOCK)         # silent render with notes in it is retried once, waiting longer
            p = eng.make_plugin_processor("inst", str(plugin))
            if state:
                p.load_state(str(state))
            if setup:
                setup(p)
            p.load_midi(str(mid), clear_previous=True, beats=False, all_events=True)
            eng.load_graph([(p, [])])
            time.sleep(wait * (1 + 2 * attempt))      # the sampler loads its samples
            eng.render(rdur)
            a = eng.get_audio().astype(np.float32)
            out = np.zeros((2, rn), np.float32)
            m = min(rn, a.shape[1])
            out[:, :m] = a[:2, :m]
            if np.abs(out).max() > 1e-5 or not part.notes:
                break
            print(f"  {part.name}: {plugin.name} rendered silent; retrying with a longer load")
        if np.abs(out).max() > 1e-5 or not part.notes:
            cache.mkdir(parents=True, exist_ok=True)
            np.save(c, out)                           # never cache a silent render
        print(f"  {part.name}: rendered {plugin.name} in {time.time() - t:.0f}s")
    if report is not None:
        report[part.name] = {"plugin": plugin.name, "notes": len(part.notes), "peak_dbfs": round(db_(np.abs(out).max()), 1)}
    return out


def render_fx(plugin: Path, x: np.ndarray, setup, name: str, cache: Path, fresh=False, wait=1.0,
              report: dict | None = None) -> np.ndarray:
    key = _key(str(plugin), x.tobytes()[::997], x.shape, name)
    c = cache / f"fx-{name}-{key}.npy"
    if c.exists() and not fresh:
        out = np.load(c)
    else:
        import dawdreamer as daw
        eng = daw.RenderEngine(SR, BLOCK)
        src = eng.make_playback_processor("src", x.astype(np.float32))
        p = eng.make_plugin_processor("fx", str(plugin))
        setup(p)
        eng.load_graph([(src, []), (p, ["src"])])
        time.sleep(wait)
        eng.render(x.shape[1] / SR)
        a = eng.get_audio().astype(np.float32)
        out = np.zeros_like(x, dtype=np.float32)
        out[:, :min(x.shape[1], a.shape[1])] = a[:2, :x.shape[1]]
        cache.mkdir(parents=True, exist_ok=True)
        np.save(c, out)
        print(f"  fx {name}: {plugin.name}")
    if report is not None:
        report[f"fx {name}"] = {"plugin": plugin.name, "peak_dbfs": round(db_(np.abs(out).max()), 1)}
    return out


# ── SSD5's kit, headless (it loads empty): its state is the kit file's XML inside SSD_SAMPLER_STATE ────────────────
_ALPHA = ".ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+"


def _b64_decode(s: str) -> bytes:                     # JUCE MemoryBlock base64 ("<bytes>.<6-bit little-endian chars>")
    n, body = s.split(".", 1)
    n = int(n)
    out = bytearray(n)
    for i, ch in enumerate(body):
        v = _ALPHA.index(ch)
        for b in range(6):
            if v >> b & 1:
                bit = i * 6 + b
                if bit // 8 < n:
                    out[bit // 8] |= 1 << (bit % 8)
    return bytes(out)


def _b64_encode(data: bytes) -> str:
    nbits = len(data) * 8
    chars = []
    for i in range((nbits + 5) // 6):
        v = 0
        for b in range(6):
            bit = i * 6 + b
            if bit < nbits and data[bit // 8] >> (bit % 8) & 1:
                v |= 1 << b
        chars.append(_ALPHA[v])
    return f"{len(data)}." + "".join(chars)


def _vc2(b: bytes):
    n = struct.unpack("<I", b[4:8])[0]
    return b[8:8 + n].decode("utf-8"), b[8 + n:]


def ssd5_state(cache: Path) -> Path:
    """A state file that loads SSD5 with the "Deluxe 2 Free Edition" kit (built once from the plugin's default state)."""
    out = cache / "ssd5_kit_state.bin"
    if out.exists():
        return out
    import dawdreamer as daw
    cache.mkdir(parents=True, exist_ok=True)
    default = cache / "ssd5_default_state.bin"
    eng = daw.RenderEngine(SR, BLOCK)
    eng.make_plugin_processor("d", str(SSD5)).save_state(str(default))
    raw = default.read_bytes()
    size = struct.unpack("<I", raw[4:8])[0]
    outer = raw[8:8 + size].decode("utf-8")
    comp = _b64_decode(re.search(r"<IComponent>(.*?)</IComponent>", outer, re.S).group(1).strip())
    st, tail = _vc2(comp)
    kit, _ = _vc2(SSD5_KIT.read_bytes())
    a = kit.index("<SAMPLER_Kit") + len("<SAMPLER_Kit")
    attrs = kit[a: kit.rindex("/>")].strip()
    xml = (st[:st.index("<SSD_SAMPLER_STATE")] + '<SSD_SAMPLER_STATE pluginVersion="2" ' + attrs +
           ' MixerOutputMapInfoVersion="1" MixerOutputMapName="" numPairs="0" '
           f'm_lastLoadedKitFileName="{SSD5_KIT}" m_bRespectOsScaling="0" m_bEnableReducedUISize="0" '
           'm_masterVol="0.699999988079071"/>').encode("utf-8")
    comp = b"VC2!" + struct.pack("<I", len(xml)) + xml + tail
    outer = re.sub(r"<IComponent>.*?</IComponent>", f"<IComponent>{_b64_encode(comp)}</IComponent>", outer, flags=re.S)
    b = outer.encode("utf-8")
    out.write_bytes(b"VC2!" + struct.pack("<I", len(b)) + b)
    return out


# ── the chip ────────────────────────────────────────────────────────────────────────────────────────────────────────
WAVE = np.round(7.5 + 7.5 * np.concatenate([np.linspace(-1, 1, 16), np.linspace(1, -1, 16)])) / 7.5 - 1.0


def _polyblep(ph, dt):
    y = np.zeros_like(ph)
    a = ph < dt
    t = ph[a] / dt[a]
    y[a] = t + t - t * t - 1
    b = ph > 1 - dt
    t = (ph[b] - 1) / dt[b]
    y[b] = t * t + t + t + 1
    return y


def _lfsr(n: int) -> np.ndarray:
    s, out = 0x7FFF, np.empty(n, np.float32)
    for i in range(n):
        bit = (s ^ (s >> 1)) & 1
        s = (s >> 1) | (bit << 14)
        out[i] = 1.0 if s & 1 else -1.0
    return out


NOISE = _lfsr(1 << 15)


def chip_render(events, n: int) -> dict[str, np.ndarray]:
    """events: (channel p1|p2|wave|noise, t, midi, dur, velocity, options: duty, bend, vib=(delay, rate, depth), fade)."""
    out = {k: np.zeros(n, np.float32) for k in ("p1", "p2", "wave", "noise")}
    for ch, t, m, d, v, o in events:
        i0 = int(round(t * SR))
        rel = .03 if ch != "noise" else .0
        k = int((d + rel) * SR)
        tt = np.arange(k) / SR
        if ch == "noise":
            idx = (np.arange(k) * o.get("clock", 12000.0) / SR).astype(int) % len(NOISE)
            y = NOISE[idx] * np.exp(-tt / max(.012, d * .45))
            y = signal.sosfilt(signal.butter(2, 1500, "highpass", fs=SR, output="sos"), y)
        else:
            f = 440.0 * 2 ** ((m - 69) / 12) * np.ones(k)
            if o.get("bend"):
                f *= 2 ** (o["bend"] / 12)
            if o.get("vib"):
                dl, rate, depth = o["vib"]
                on = np.clip((tt - dl) / .08, 0, 1)
                f *= 2 ** (depth * on * np.sin(2 * np.pi * rate * np.maximum(0, tt - dl)) / 12)
            ph = np.cumsum(f / SR) % 1.0
            dt = f / SR
            if ch == "wave":
                y = WAVE[(ph * 32).astype(int) % 32].astype(np.float64)
            else:
                duty = o.get("duty", .5)
                y = np.where(ph < duty, 1.0, -1.0) + _polyblep(ph, dt) - _polyblep((ph - duty) % 1.0, dt)
                y -= 2 * duty - 1
        env = np.ones(k)
        a = int(.002 * SR)
        env[:a] = np.linspace(0, 1, a)
        hold = int(d * SR)
        if ch != "noise":
            env[:hold] *= np.maximum(.72, np.exp(-tt[:hold] / .35))
            if hold < k:
                env[hold:] = env[hold - 1] * np.linspace(1, 0, k - hold)
            if o.get("fade"):
                fa, fl = o["fade"]
                env *= np.clip(1 - (tt - fa) / fl, 0, 1)
        y = y * env * (v / 127)
        e = min(n, i0 + k)
        if e > i0:
            out[ch][i0:e] += y[: e - i0].astype(np.float32)
    lp = signal.butter(2, 9000, "lowpass", fs=SR, output="sos")
    hp = signal.butter(1, 40, "highpass", fs=SR, output="sos")
    return {k: signal.sosfilt(hp, signal.sosfilt(lp, x)).astype(np.float32) for k, x in out.items()}


# ── effect settings (the sketch's) ──────────────────────────────────────────────────────────────────────────────────
def crystal_setup(bpm: float):
    """Crystallizer: an octave up (+1200 cents), forward, synced splices, regenerating, 45 % wet."""
    return lambda p: setp(p, {14: 0.5 + 1200 / 7200, 9: 0.0, 10: 1.0, 25: (bpm - 30) / 210, 17: .5, 20: .5, 5: .45,
                              3: .45})


def supermassive_setup(p):
    """Supermassive: Lyra, 55 % wet, long feedback."""
    setp(p, {13: .318, 0: .55, 3: .25, 6: .72, 7: .6, 8: 1.0})


def echoboy_setup(bpm: float, mix: float = .22, feedback: float = .28):
    """EchoBoy on the lead: ping-pong, both echoes a dotted eighth (found on its time knob by its own readout), the
    Analog Delay style, 22 % wet, a little feedback: the vocal lead's delay."""
    target = 60000 / bpm * .75

    def setup(p):
        setp(p, {4: .5, 5: 0.0, 8: 0.0, 3: mix, 11: feedback / 1.25, 23: .5})
        lo, hi = .5, .75
        for _ in range(28):
            mid = (lo + hi) / 2
            p.set_parameter(7, mid)
            if float(p.get_parameter_text(7)) < target:
                lo = mid
            else:
                hi = mid
        p.set_parameter(7, (lo + hi) / 2)
        p.set_parameter(10, (lo + hi) / 2)
    return setup


def vverb_setup(p):
    """VintageVerb as the film's score sets it, fully wet (a send)."""
    setp(p, {0: 1.0, 2: .26, 1: .25})
