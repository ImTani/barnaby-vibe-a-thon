"""Build a DubMate scene pack of the film, so friends can voice Martin, Theo and Priya against the picture.

  runtime/voice/.venv/Scripts/python video/v2/dubmate/make_pack.py [--video FILE] [--out DIR] [--install DIR]
  runtime/voice/.venv/Scripts/python video/v2/dubmate/make_pack.py --lines [--video FILE] [--out DIR] [--install DIR]

DubMate standard format (see DubMate's README, "Scene Packs Guide", and pack_loader.load_pack):
  dub_video.mp4        the film, silent (default: the animatic at the locked timing; later the final film)
  _backing_track.wav   music + sound effects, no voices (from video/v2/audio/{music,sfx}.wav, only if they are
                       the film's length; otherwise left out and the pack still works)
  NN_Who_S-mmm.wav     one reference clip per line: the generated voice, cut to its speech, named with the film
                       time (s.mmm) where the clip starts. All the film's lines; Barnaby's stay generated (nobody
                       casts him), so he plays and shows as captions while friends record.
  _captions.json       clip -> "[Character] line"
  _TIMESTAMPS.txt      the same, human-readable
  pack.json            title, subtitle, cover
  cover.png            the two-desk close
  README.txt           casting notes

--lines: a focused pack of the director's new Martin lines (NEW_LINES below; he voices Martin, "Tani" in the credits),
"Barnaby: Martin's new lines". dub_video.mp4 is only the stretches of the v5 film around them (each with a second or two
of lead-in), back to back with a second of black between, and _backing_track.wav is the last mix's music + sfx stems
over the same stretches (no voices: the room he speaks into). One reference clip per line, named with its time in this
pack's video: line 55's current placeholder voice from the manifest, and a silent slot for the two lines that have no
voice yet (DubMate can't fit a take to a silent reference, so those come back as recorded). Takes come back with
import_takes.py, which routes these lines by their captions (NEW_LINES[...]["take"]).

Times come from video/v2/cues.json (the locked clock); clips from video/v2/audio/voice/manifest.json.
Writes the folder to --out (default .demo/dubmate/Barnaby, or .demo/dubmate/Barnaby_Martin with --lines), a zip beside
it for DubMate's Import .ZIP, and copies the folder into --install (default X:/DevProjects/Dubmate/Packs, gitignored
there) if that folder exists.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
V2 = HERE.parent
ROOT = V2.parents[1]
AUDIO = V2 / "audio"
CUES = json.loads((V2 / "cues.json").read_text(encoding="utf-8"))
MANIFEST = json.loads((AUDIO / "voice" / "manifest.json").read_text(encoding="utf-8"))
MARK = CUES["marks"]

PRE, POST = 0.03, 0.15          # seconds kept before the speech onset and after the speech end
SUBTITLE = "Every system deserves a butler. Cast Martin, Theo and Priya; Barnaby stays generated."
README = """Barnaby: a DubMate pack of the short film (3:38)

Cast: Martin (18 lines), Theo (10), Priya (3).
Barnaby (23 lines) is the AI butler and stays generated: please leave him uncast,
so his lines play in his own voice while you record.

Characters, delivery notes and target lengths: see the voice-acting pack the film's
director shared with you. The film's timing is locked, so stay close to the original
line's length; DubMate lines each take up with it.

When the cast is done, export the room's Project files (.zip) and send it back.
"""

# --lines. Per line: the stretch of film shown ("from"/"to": a cue mark + seconds), the reference slot ("at": a mark +
# seconds; "slot": its length in seconds; line 55's reference is its placeholder voice, cut to its speech), the stage
# cue DubMate shows before the words, the direction for the card, and where import_takes.py writes the take (relative
# to the repo). "line" is the film's line number for a line that is in the cue sheet (import_takes matches it by its
# text like any film line); the others are matched by their caption.
L55 = CUES["voice"][54]
NEW_LINES = [
    {"key": "found", "who": "Martin", "line": None, "words": "Ahh... found it.", "cue": "(the spanner tab: he's found it)",
     "from": ("spanner", -2.0), "to": ("martin_up", 1.2), "at": ("spanner", 1.55), "slot": 1.8,
     "take": "video/v2/audio/takes/found_Martin.wav",
     "card": "Scene 1 (film 23.61 s). Martin has been hunting the tabs; Theo, across the room, says \"It's the\n"
             "one with the spanner.\" and the push lands on PARTS LIST. Martin, at the PC, half to himself:\n"
             "relieved, a little sheepish, a long \"Ahh...\" then \"found it\". Close to the mic (he's at the\n"
             "screen). Say it your way; \"found it\" can be anything natural. When the take is in, the clock\n"
             "moves his getting up (now 24.54 s) after it, so ignore the chair you hear in the backing.\n"
             "The reference is silent: there is no voice for it yet."},
    {"key": "55", "who": "Martin", "line": 55, "words": L55["text"], "cue": "",
     "from": ("martin_up", -1.5), "to": ("martin_asked", 0.9), "at": ("martin_exit", 0.0), "slot": 4.4,
     "take": "video/v2/audio/takes/55_Martin.wav",
     "card": "Line 55, scene 1 (film 26.14 s). After Theo's \"It's the one with the spanner.\" Martin's chair\n"
             "scrapes back (you hear it 1.6 s before the line), he gets up and walks off, and says it half\n"
             "over his shoulder to Theo across the room. Worried, not cross; a small pause on the ellipsis;\n"
             "walking away from the PC. The slot is fixed at 4.4 s (26.14 to 30.54 s): the workshop radio\n"
             "clicks off 0.45 s after it. The reference is the current placeholder voice."},
    {"key": "lull", "who": "Martin", "line": None, "words": "Right.", "cue": "(sits down at dusk: a breath out)",
     "from": ("lull_dissolve", 0.0), "to": ("lamp_on", 0.8), "at": ("lull_chair", 0.0), "slot": 1.2,
     "take": "video/v2/audio/takes/lull_Martin.wav",
     "card": "Optional. Scene 6, the lull (film 231.46 s): the afternoon dissolves to dusk and Martin sits\n"
             "down at Theo's desk. As the chair creaks (the start of the slot): a breath out and a quiet\n"
             "\"Right.\", before the desk lamp clicks on (0.8 s in). A fallback the mix may use if the chair\n"
             "creak alone doesn't read. The backing already has the chair and a soft breath in it; yours\n"
             "would replace that breath. The reference is silent: there is no voice for it yet."},
    {"key": "ad", "who": "Martin", "line": None, "words": "I fix bikes. I don't do computers.",
     "cue": "(for the product ad)",
     "from": ("monday", -1.5), "to": ("clock", 1.5), "at": ("monday", 0.0), "slot": 2.6,
     "take": "video/ad/takes/ad_Martin.wav",
     "card": "For the product ad, not the film. Plain, a little proud, not a joke. There is no ad picture\n"
             "yet: this stretch of the film (the Monday morning desk after the mug, film 107.90 to\n"
             "109.50 s) stands in for it, so the timing is yours; the slot is 2.6 s. The reference is\n"
             "silent: there is no voice for it yet."},
]
for _s in NEW_LINES:
    _s["caption"] = f"{_s['cue']} {_s['words']}".strip()      # what DubMate shows (and exports as the line's text)
LINES_TITLE = "Barnaby: Martin's new lines"
LINES_SUBTITLE = "Four lines for Martin: found it, line 55 as he walks off, a breath at dusk, and the product ad's line."
LINES_GAP = 1.0                 # seconds of black and silence between the stretches
LINES_COVER = ("lamp_on", 0.2)  # the cover: the dusk desk, the lamp just on


def ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], check=True)


def probe(path: str, entries: str) -> list[str]:
    return subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", entries,
                           "-of", "csv=p=0", path], capture_output=True, text=True, check=True).stdout.split()


def clip_name(n: int | str, who: str, start: float) -> str:
    ms = int(round(start * 1000))
    head = f"{n:02d}" if isinstance(n, int) else n
    return f"{head}_{who}_{ms // 1000}-{ms % 1000:03d}.wav"


def speech_clip(n: int) -> tuple[np.ndarray, int, float]:
    """Film line n's generated voice (mono) cut to its speech, PRE before the onset to POST after the end, and the film
    time where the cut starts."""
    v, mm = CUES["voice"][n - 1], MANIFEST[n - 1]
    assert v["text"] == mm["text"], f"manifest out of date at line {n}"
    x, sr = sf.read(str(AUDIO / mm["file"]), dtype="float32", always_2d=True)
    x = x.mean(1)
    t, (on, off) = float(v["t"]), v["speech"]
    a0 = max(0.0, on - t - PRE)
    a1 = min(len(x) / sr, off - t + POST)
    return x[int(a0 * sr):int(a1 * sr)], sr, t + a0


def write_clip(seg: np.ndarray, sr: int, path: Path, td: str) -> None:
    """A reference clip as DubMate's packs have them: 48 kHz mono 16-bit."""
    tmp = Path(td) / path.name
    sf.write(str(tmp), seg, sr, subtype="FLOAT")
    ffmpeg("-i", str(tmp), "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(path))


STEMS = (AUDIO / "music.wav", AUDIO / "sfx.wav")


def stems_rate(dur: float) -> int | None:
    """The music and sfx stems' sample rate if both are this clock's length; else None."""
    if not all(p.exists() for p in STEMS):
        return None
    im, isx = (sf.info(str(p)) for p in STEMS)
    if im.samplerate != isx.samplerate or abs(im.frames / im.samplerate - dur) >= 0.25 \
            or abs(isx.frames / isx.samplerate - dur) >= 0.25:
        return None
    return im.samplerate


def stems_mix(start: int = 0, n: int | None = None) -> np.ndarray:
    """music + sfx (the backing: no voices), samples start to start + n (default: to the end of the shorter)."""
    m, s = (sf.read(str(p), start=start, stop=None if n is None else start + n, dtype="float32", always_2d=True)[0]
            for p in STEMS)
    k = min(len(m), len(s))
    return m[:k] + s[:k]


def write_backing(out: Path, mix: np.ndarray, sr: int) -> str:
    peak = float(np.abs(mix).max()) or 1.0
    mix = mix * min(1.0, 0.89 / peak)
    sf.write(str(out / "_backing_track.wav"), mix, sr, subtype="PCM_16")
    return f"{len(mix) / sr:.2f} s at {sr} Hz"


def write_texts(out: Path, rows: list[dict], header: list[str], notes: dict[str, list[str]] | None = None) -> None:
    """_captions.json and _TIMESTAMPS.txt; notes[filename] adds '#' lines under a clip (DubMate skips them)."""
    caps = {r["filename"]: f"[{r['character']}] {r['caption']}" for r in rows}
    (out / "_captions.json").write_text(json.dumps(caps, ensure_ascii=False, indent=2), encoding="utf-8")
    ts = header + ["# File | start time (s) | subtitle\n"]
    for r in rows:
        ts.append(f"{r['filename']:<40} {r['start']:>10.3f}s   | [{r['character']}] {r['caption']}")
        ts += [f"#   {x}" for x in (notes or {}).get(r["filename"], [])]
    (out / "_TIMESTAMPS.txt").write_text("\n".join(ts) + "\n", encoding="utf-8")


def finish(out: Path, name: str, title: str, subtitle: str, readme: str, cover_in: list[str] | None,
           install: str) -> Path:
    """cover.png, pack.json and README.txt; a zip beside the folder for DubMate's Import .ZIP (the pack folder at its
    root); and a copy in DubMate's Packs folder. Returns the zip."""
    if cover_in:
        ffmpeg(*cover_in, "-frames:v", "1", "-vf", "scale=1280:-2", str(out / "cover.png"))
    (out / "pack.json").write_text(json.dumps({"title": title, "subtitle": subtitle, "icon": "cover.png"},
                                              ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "README.txt").write_text(readme, encoding="utf-8")

    zpath = out.with_suffix(".zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(out.iterdir()):
            z.write(f, f"{name}/{f.name}",
                    compress_type=zipfile.ZIP_STORED if f.suffix in (".mp4", ".png") else zipfile.ZIP_DEFLATED)

    inst = Path(install) if install else None          # --install "" skips the copy
    if inst and inst.is_dir():
        dest = inst / name
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(out, dest)
        print("installed:", dest)
    return zpath


def full_pack(a: argparse.Namespace, out: Path) -> int:
    """Every line of the film, against the whole picture."""
    dur = float(CUES["duration"])
    video = a.video or str(V2 / "animatic" / "out" / "animatic-silent.mp4")
    if not a.cover:
        a.cover = str(V2 / "world" / "out" / "close_two_desks.png")

    # the picture, silent (DubMate plays the backing and the lines over it)
    ffmpeg("-i", video, "-an", "-c:v", "copy", "-movflags", "+faststart", str(out / "dub_video.mp4"))
    vdur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                 str(out / "dub_video.mp4")], capture_output=True, text=True).stdout.strip())
    if abs(vdur - dur) > 0.5:
        print(f"WARNING: video is {vdur:.2f} s, the locked film is {dur:.2f} s: wrong cut?", file=sys.stderr)

    # music + effects, only if they are this cut's length
    sr = stems_rate(dur)
    backing = write_backing(out, stems_mix(), sr) if sr else None
    print("backing:", backing or "left out (music/sfx stems are not this cut's length yet)")

    # one clip per line, cut to its speech, named with its film time
    rows = []
    with tempfile.TemporaryDirectory() as td:
        for n, v in enumerate(CUES["voice"][:len(MANIFEST)], 1):
            seg, sr, start = speech_clip(n)
            name = clip_name(n, v["who"], start)
            write_clip(seg, sr, out / name, td)
            rows.append({"n": n, "filename": name, "start": round(start, 3), "character": v["who"],
                         "caption": v["text"], "len": round(len(seg) / sr, 2)})

    write_texts(out, rows, ["# Barnaby (3:38)", "# Cast Martin, Theo and Priya; Barnaby stays generated."])
    zpath = finish(out, "Barnaby", "Barnaby", SUBTITLE, README,
                   ["-i", a.cover] if Path(a.cover).exists() else None, a.install)

    who = {}
    for r in rows:
        who[r["character"]] = who.get(r["character"], 0) + 1
    print(f"wrote {out} ({len(rows)} lines: {who}); zip {zpath} ({zpath.stat().st_size / 1e6:.1f} MB)")
    return 0


def lines_pack(a: argparse.Namespace, out: Path) -> int:
    """NEW_LINES only: the stretches of film around them, back to back, with their backing and a slot each."""
    assert L55["who"] == "Martin" and "Lisbon" in L55["text"], "line 55 is not Martin's Lisbon line: renumbered?"
    video = a.video or str(V2 / "film" / "out" / "barnaby_v5-silent.mp4")
    dur = float(CUES["duration"])
    fps_s = probe(video, "stream=r_frame_rate")[0]
    num, den = (int(x) for x in fps_s.split("/"))
    fps = num / den
    w, h = probe(video, "stream=width,height")[0].split(",")
    vdur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                 video], capture_output=True, text=True).stdout.strip())
    if abs(vdur - dur) > 0.5:
        print(f"WARNING: video is {vdur:.2f} s, the clock is {dur:.2f} s: wrong cut?", file=sys.stderr)
    sr = stems_rate(dur)
    if sr is None:
        print("the music/sfx stems are not this clock's length: run the mix (score_v2.py) first", file=sys.stderr)
        return 1

    # the stretches, on whole frames of the film; where each starts in this pack's video
    at = lambda m: MARK[m[0]] + m[1]                                    # noqa: E731
    gap_f = int(round(LINES_GAP * fps))
    spans, pos = [], 0
    for s in NEW_LINES:
        f0, f1 = int(round(at(s["from"]) * fps)), int(round(at(s["to"]) * fps))
        spans.append((f0, f1 - f0, pos))
        pos += (f1 - f0) + gap_f
    total_f = pos - gap_f

    # the picture: the stretches with a second of black between, re-encoded (cuts fall between keyframes)
    args, chain, labels = [], [], []
    for i, (f0, nf, _) in enumerate(spans):
        args += ["-ss", f"{(f0 - 0.5) / fps:.4f}", "-i", video]       # half a frame early: frame f0 is the first kept
        chain.append(f"[{i}:v]trim=end_frame={nf},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v{i}]")
        labels.append(f"[v{i}]")
        if i < len(spans) - 1:
            chain.append(f"color=c=black:s={w}x{h}:r={fps_s}:d={gap_f / fps:.4f},setsar=1,format=yuv420p[g{i}]")
            labels.append(f"[g{i}]")
    chain.append("".join(labels) + f"concat=n={len(labels)}:v=1:a=0[v]")
    ffmpeg(*args, "-filter_complex", ";".join(chain), "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "fast",
           "-crf", "20", "-pix_fmt", "yuv420p", "-r", fps_s, "-threads", "4", "-movflags", "+faststart",
           str(out / "dub_video.mp4"))

    # the backing over the same frames (music + sfx, no voices), 10 ms fades at the cuts, silence in the gaps
    spf = sr / fps
    back = np.zeros((int(round(total_f * spf)), sf.info(str(STEMS[0])).channels), dtype=np.float32)
    ramp = int(0.01 * sr)
    for f0, nf, p in spans:
        seg = stems_mix(int(round(f0 * spf)), int(round(nf * spf)))
        seg[:ramp] *= np.linspace(0, 1, ramp, dtype=np.float32)[:, None]
        seg[-ramp:] *= np.linspace(1, 0, ramp, dtype=np.float32)[:, None]
        b0 = int(round(p * spf))
        back[b0:b0 + len(seg)] = seg
    backing = write_backing(out, back, sr)

    # one reference clip per line, named with its time in this pack's video
    rows, notes, cards = [], {}, []
    with tempfile.TemporaryDirectory() as td:
        for s, (f0, nf, p) in zip(NEW_LINES, spans):
            if s["line"]:
                seg, csr, film_t = speech_clip(s["line"])
            else:
                csr, film_t = 48000, at(s["at"])
                seg = np.zeros(int(round(s["slot"] * csr)), dtype=np.float32)     # a silent slot
            assert f0 / fps <= film_t and film_t + len(seg) / csr <= (f0 + nf) / fps, f"{s['key']}: slot off its stretch"
            start = p / fps + (film_t - f0 / fps)
            name = clip_name(s["key"], s["who"], start)
            write_clip(seg, csr, out / name, td)
            rows.append({"filename": name, "start": round(start, 3), "character": s["who"], "caption": s["caption"]})
            ref = f"the placeholder voice from film {film_t:.2f} s" if s["line"] else "silent"
            notes[name] = [f"film {f0 / fps:.2f} to {(f0 + nf) / fps:.2f} s is {p / fps:.2f} to {(p + nf) / fps:.2f} s "
                           f"here; the slot is {s['slot']:.1f} s from film {at(s['at']):.2f} s; reference: {ref}; "
                           f"the take goes to {s['take']}"]
            cards.append(f"{len(cards) + 1}. {s['caption']}\n   at {start:.2f} s in this pack's video\n\n"
                         + "\n".join("   " + x for x in s["card"].split("\n")))

    write_texts(out, rows, [f"# {LINES_TITLE}", "# Martin's four new lines (the director voices him). The video is "
                            "four stretches of the v5 film back to back; film times are the v5 clock (cues.json)."],
                notes)
    readme = (f"{LINES_TITLE}\n\n"
              "Four lines for Martin, against the stretches of the film (v5) they belong to. The video\n"
              "is those stretches back to back, a second of black between, each with a second or two\n"
              "of lead-in. The backing is the last mix's music and effects there, no voices: the room\n"
              "you are speaking into.\n\n" + "\n\n".join(cards) + "\n\n"
              "DubMate fits a take to its reference line by up to 8%; the import undoes that, so each\n"
              "read keeps its own pace. The two silent references can't be fitted: those come back as\n"
              "recorded.\n\n"
              "When you're done, export the room's Project files (.zip) and run, in the film's repo:\n"
              "  runtime/voice/.venv/Scripts/python video/v2/dubmate/import_takes.py <the export .zip>\n")
    zpath = finish(out, out.name, LINES_TITLE, LINES_SUBTITLE, readme,
                   ["-ss", f"{at(LINES_COVER):.3f}", "-i", video], a.install)

    print(f"picture: {total_f / fps:.2f} s ({len(spans)} stretches); backing: {backing}")
    for r in rows:
        print(f"  {r['filename']:<28} {r['start']:>7.3f} s  [{r['character']}] {r['caption']}")
    print(f"wrote {out}; zip {zpath} ({zpath.stat().st_size / 1e6:.1f} MB)")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--lines", action="store_true", help="a pack of Martin's new lines only (NEW_LINES)")
    ap.add_argument("--video", default=None, help="the silent picture (default: the animatic; --lines: the v5 film)")
    ap.add_argument("--out", default=None)
    ap.add_argument("--install", default=r"X:\DevProjects\Dubmate\Packs")
    ap.add_argument("--cover", default=None, help="the full pack's cover (default: the two-desk close)")
    a = ap.parse_args()

    out = Path(a.out or ROOT / ".demo" / "dubmate" / ("Barnaby_Martin" if a.lines else "Barnaby"))
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    return lines_pack(a, out) if a.lines else full_pack(a, out)


if __name__ == "__main__":
    sys.exit(main())
