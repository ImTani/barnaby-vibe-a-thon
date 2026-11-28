"""Concept D's DubMate pack: Martin's three new lines and the director's vocal parts, against the ad's rough cut.

  runtime/voice/.venv/Scripts/python video/ad/d/dubmate/make_pack_d.py [--video FILE] [--out DIR] [--install DIR]
      [--no-cue-voices]

"Barnaby: the ad's new lines and vocals", in DubMate's standard format (DubMate's README, "Scene Packs Guide", and
pack_loader.load_pack), built like video/v2/dubmate/make_pack.py --lines (whose helpers it uses):
  dub_video.mp4        the rough cut, silent, only the stretches around each clip (LEAD s of lead-in before it, TAIL s
                       after it: DubMate records a clip's length + 0.8 s, so a take ends on picture), back to back with
                       GAP s of black between. A stretch used by several clips is encoded once and repeated.
  _backing_track.wav   what he hears while recording (DubMate plays it from the clip's start):
                       - over a line's stretch: D's music + sfx stems (sfx = effects + ambience) and the other
                         characters' voices from the voice stem, Martin's own lines cut out (the room he speaks into;
                         Barnaby's "Four hundred, Martin?" is the cue for "...Just checking."). --no-cue-voices: no
                         voices at all;
                       - over a vocal stretch: the vocal guide (score_d.py --guide: the song, a one-bar count-in click
                         before every part, a ping on every entry, the whoa-oh melody loud).
                       Silence in the gaps, 10 ms fades at the cuts.
  NN_<key>_Martin_S-mmm.wav       Martin's three lines (cues.json voice, by key): silent slots of their length at their
                       onsets (DubMate can't fit a take to a silent reference, so these come back as recorded).
  NN_<part><k>_Vocals_S-mmm.wav   one clip per take of a vocal part, take k, at one of the part's places (cycled in
                       film order): the guide's own segment there, from just before the count-in to just after the
                       part, so the reference and the backing say the same thing. Hey! 8 takes (its six places, then
                       the first two again), the chant 8 (its two places, alternating), the whoa-ohs 5 (its one place).
  _captions.json, _TIMESTAMPS.txt  "[Martin] <the line>" and "[Vocals] <the part's words> (take k)": import_takes_d.py
                       routes a take by these to video/ad/d/takes/<key>_Martin.wav or vox_<part>_<k>.wav.
  pack.json, cover.png (a frame of the rough cut), README.txt (the recording notes, from VOCALS.md).
S-mmm in a name is the clip's start in this pack's video (DubMate reads it from the name).

Times: video/ad/d/cues.json (the clock); the vocal parts' places from score_d.py's report
(.cache/audio/ad_d/score_d.json -> vox, whoa), which score_d.py --guide writes with the guide. The audio: the stems in
video/ad/d/audio/ and .demo/review/ad/d_audio/vocal_guide.wav, all the clock's length. If the clock was re-laid, run
score_d.py --guide first.

Writes the folder to --out (default .demo/dubmate/Barnaby_D), a zip beside it for DubMate's Import .ZIP, and copies the
folder into --install (default X:/DevProjects/Dubmate/Packs, gitignored there) if that folder exists ("" skips it).

This module's top level is plain data (no numpy), so import_takes_d.py can import LINES, VOX and the take paths under
any Python.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
D = HERE.parent                                    # video/ad/d
ROOT = D.parents[2]
AUDIO = D / "audio"
TAKES_REL = "video/ad/d/takes"                     # where the takes go (relative to the repo)
CUES = json.loads((D / "cues.json").read_text(encoding="utf-8"))
MARK = CUES["marks"]
VOICE = {v["key"]: v for v in CUES["voice"]}
SCORE = ROOT / ".cache" / "audio" / "ad_d" / "score_d.json"
GUIDE = ROOT / ".demo" / "review" / "ad" / "d_audio" / "vocal_guide.wav"
VIDEO = ROOT / "video" / "v2" / "film" / "out" / "barnaby_d_rough-silent.mp4"
BEAT = float(CUES["grid"]["beat"])

TITLE = "Barnaby: the ad's new lines and vocals"
SUBTITLE = ("Martin's three new lines and the song's vocal parts (Hey!, the name chant, the whoa-ohs), several takes "
            "each, against the ad's rough cut.")
LEAD, TAIL, GAP = 1.5, 1.0, 1.0      # s of picture before a clip, after it (>= DubMate's 0.8 s overrun), black between
COUNT_IN_PRE = 0.25                  # a vocal clip starts this long before the count-in's first click
COVER = ("title_out", -0.6)          # the cover: the title lockup, settled

# Martin's three new lines (cues.json voice, by key). "from": the stretch's start (a mark or a line's key, + seconds);
# the slot is the line's onset (speech[0]) and its fixed length (cues "slot"); "card": the direction for README.txt.
LINES = [
    {"key": "proof_ask", "from": ("proof_in", -0.5),
     "card": "Row 13, the proof. Straight after the evolution, Theo's own Reports page, the hour bars level and quiet.\n"
             "Martin presses the talk button (you see the press and \"Listening...\" just before the slot) and\n"
             "asks Barnaby again, now the system can answer. Plain, curious, at the PC; close to the mic.\n"
             "Barnaby answers \"Dev's carrying thirty-one hours...\" after it (not in the backing)."},
    {"key": "post_order", "from": ("post_in", -0.5),
     "card": "Row 18, post-credits: the app, later that day. After the silent end card he presses the talk button\n"
             "and orders, deadpan: he's testing Barnaby (four hundred is absurd). Close to the mic."},
    {"key": "post_checking", "from": ("post_four", -0.3),
     "card": "Row 18, the last line. Barnaby asks \"Four hundred, Martin?\" (you hear it in the backing) and the\n"
             "order card for 400 pairs comes up; Martin, aloud, not pressing: \"...Just checking.\" A beat\n"
             "before it, a little caught out. The pointer goes to Not now as you finish."},
]
for _s in LINES:
    _v = VOICE[_s["key"]]
    assert _v["who"] == "Martin", f"{_s['key']} is not Martin's line: re-laid?"
    _s.update(who="Martin", words=_v["text"], take=f"{TAKES_REL}/{_s['key']}_Martin.wav")

# the vocal parts (VOCALS.md, score_d.vox_stack): the words on their clips, the takes in the pack, the reference's
# length after the part's last entry (the whoa-ohs: after the last note's end)
VOX = {
    "hey": {"words": "Hey!", "takes": 8, "after": 0.6,
            "how": "One short shout, right on the ping (the hit the band lands on). No melody."},
    "chant": {"words": "BAR - NA - BY!", "takes": 8, "after": 0.6,
              "how": "Three syllables on three beats in a row (0.357 s apart), one on each ping. Each short and\n"
                     "punched, about half a beat; BY! the loudest. Shouted, anime-opening style. No melody."},
    "whoa": {"words": "Whoa - oh - oh - whoa - oh - oh / oh - oh - whoa...", "takes": 5, "after": 0.4,
             "how": "Sung: it doubles the lead guitar's hook an octave lower, in A major. The ping is the first\n"
                    "note; the melody is the loud tone in the guide. Hold the last \"whoa\" until the band stops\n"
                    "dead on the freeze. A take or two an octave up (falsetto) thickens it, if it's comfortable.\n"
                    "  Whoa G#4 (a quarter)  oh E4  oh C#4  whoa E4 (a quarter)  oh F#4  oh G#4  oh F#4  oh G#4\n"
                    "  whoa... A4 (held to the stop, about 1 s)"},
}
for _p, _x in VOX.items():
    _x["take"] = f"{TAKES_REL}/vox_{_p}_{{k}}.wav"
WHERE = {"ep1_slam": "EP. 1's title slam", "ep2_slam": "EP. 2's title slam", "ep3_slam": "EP. 3's title slam",
         "ep3_ha": "Fusion's HA! (the click on the card)", "ep4_slam": "EP. 4's title slam",
         "evo_reveal": "the evolution's reveal", "title_slam": "the title card: the first chorus hits"}
WHERE_ELSE = {"chant": "ALL QUESTS CLEARED: the final chorus, on the key change",
              "whoa": "the final chorus's last two bars, after Barnaby's \"Guilty.\"; the band stops dead on the freeze"}


def caption(part: str | None, k: int | None = None, line: dict | None = None) -> str:
    """The words DubMate shows (and exports as the line's text): a line's own words; a part's words and its take."""
    return line["words"] if line else f"{VOX[part]['words']} (take {k})"


def at(ref: tuple[str, float]) -> float:
    """A mark, or a line's onset by its key, + seconds."""
    name, d = ref
    return (MARK[name] if name in MARK else float(VOICE[name]["t"])) + d


def where(part: str, t: float) -> str:
    for k, label in WHERE.items():
        if k in MARK and abs(MARK[k] - t) < 0.02:
            return label
    return WHERE_ELSE.get(part, f"film {t:.2f} s")


def mmss(t: float) -> str:
    return f"{int(t // 60)}:{t % 60:05.2f}"


def vocal_places() -> tuple[dict[str, list], float]:
    """score_d.py's places for each part, in film order: (place, entries, end of the sung/shouted part); the guide's
    length must be the clock's."""
    if not SCORE.exists():
        sys.exit(f"no {SCORE.relative_to(ROOT)}: run video/ad/d/audio/score_d.py --guide first")
    rep = json.loads(SCORE.read_text(encoding="utf-8"))
    dur = float(CUES["duration"])
    if abs(float(rep["duration"]) - dur) > 0.01:
        sys.exit(f"score_d.json is for a {rep['duration']} s clock, cues.json is {dur} s: re-run score_d.py --guide")
    whoa_end = max(t + d for t, _m, d in rep["whoa"]) if rep.get("whoa") else None
    out: dict[str, list] = {p: [] for p in VOX}
    for part, place, entries in rep["vox"]:
        end = whoa_end if part == "whoa" and whoa_end else entries[-1]
        out[part].append((float(place), [float(e) for e in entries], float(end)))
    for p in out:
        out[p].sort()
        if not out[p]:
            sys.exit(f"score_d.json has no place for {p}")
    return out, dur


def clips(places: dict[str, list]) -> list[dict]:
    """Every clip in pack order: Martin's lines, then each part's takes. a/b: the reference's span on the film clock;
    s0/s1: its stretch."""
    out = []
    for s in LINES:
        v = VOICE[s["key"]]
        a = float(v["speech"][0])
        b = a + float(v["slot"])
        out.append({"kind": "line", "line": s, "who": "Martin", "tag": s["key"], "a": a, "b": b,
                    "s0": at(s["from"]), "s1": b + TAIL, "caption": caption(None, line=s), "take": s["take"],
                    "where": f"film {mmss(a)}, a {v['slot']:.1f} s slot"})
    for part, x in VOX.items():
        ps = places[part]
        for k in range(1, x["takes"] + 1):
            place, entries, end = ps[(k - 1) % len(ps)]
            a = entries[0] - 4 * BEAT - COUNT_IN_PRE
            b = end + x["after"]
            out.append({"kind": "vox", "part": part, "k": k, "who": "Vocals", "tag": f"{part}{k}", "a": a, "b": b,
                        "s0": a - LEAD, "s1": b + TAIL, "caption": caption(part, k), "take": x["take"].format(k=k),
                        "where": f"{where(part, place)} (film {mmss(entries[0])})", "entries": entries})
    return out


# ── building (numpy, soundfile and make_pack's helpers from here on) ───────────────────────────────────────────────
def build(a: argparse.Namespace, out: Path) -> int:
    import numpy as np
    import soundfile as sf
    sys.path.insert(0, str(ROOT / "video" / "v2" / "dubmate"))
    import make_pack as MP                       # the film pack's helpers: probe, clip names, clips, texts, zip

    low = {"creationflags": subprocess.BELOW_NORMAL_PRIORITY_CLASS} if sys.platform == "win32" else {}

    def ffmpeg(*args: str) -> None:                # a render may be running: below-normal priority, 4 threads
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], check=True, **low)

    places, dur = vocal_places()
    video = a.video or str(VIDEO)
    fps_s = MP.probe(video, "stream=r_frame_rate")[0]
    num, den = (int(x) for x in fps_s.split("/"))
    fps = num / den
    w, h = MP.probe(video, "stream=width,height")[0].split(",")
    vdur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                 video], capture_output=True, text=True).stdout.strip())
    if abs(vdur - dur) > 0.5:
        print(f"WARNING: the video is {vdur:.2f} s, the clock is {dur:.2f} s: wrong cut?", file=sys.stderr)
    stems = {k: AUDIO / f"{k}.wav" for k in ("music", "sfx", "voice")}
    for p in [*stems.values(), GUIDE]:
        if not p.exists():
            sys.exit(f"no {p}: run video/ad/d/audio/score_d.py --guide")
        i = sf.info(str(p))
        if i.samplerate != 48000 or abs(i.frames / i.samplerate - dur) > 0.05:
            sys.exit(f"{p.name} is {i.frames / i.samplerate:.2f} s at {i.samplerate} Hz, the clock is {dur:.2f} s: "
                     f"re-run score_d.py --guide")
        if p.stat().st_mtime < (D / "cues.json").stat().st_mtime:
            print(f"WARNING: {p.name} is older than cues.json: re-run score_d.py --guide if the clock moved",
                  file=sys.stderr)
    sr = 48000
    spf = sr / fps

    # the clips, their stretches on whole frames, their place in this pack's video
    cl = clips(places)
    gap_f = int(round(GAP * fps))
    pos = 0
    for c in cl:
        f0, f1 = int(round(c["s0"] * fps)), int(round(c["s1"] * fps))
        f0, f1 = max(0, f0), min(f1, int(dur * fps))
        c.update(f0=f0, nf=f1 - f0, p=pos)
        # the clip's start in the pack on a whole ms (DubMate reads it from the name); a: the film time there
        start = round(pos / fps + (c["a"] - f0 / fps), 3)
        c["start"] = start
        c["a"] = f0 / fps + (start - pos / fps)
        assert f0 / fps <= c["a"] and c["b"] <= f1 / fps, f"{c['tag']}: its reference runs off its stretch"
        pos += c["nf"] + gap_f
    total_f = pos - gap_f

    # the picture: each distinct stretch encoded once (whole frames from f0), a black gap, then joined in order
    with tempfile.TemporaryDirectory() as td:
        segs: dict[tuple[int, int], Path] = {}
        for c in cl:
            key = (c["f0"], c["nf"])
            if key in segs:
                continue
            segs[key] = Path(td) / f"s{len(segs):02d}.mp4"
            ffmpeg("-ss", f"{(c['f0'] - 0.5) / fps:.4f}", "-i", video, "-frames:v", str(c["nf"]),
                   "-vf", "setpts=PTS-STARTPTS,setsar=1,format=yuv420p", "-an", "-c:v", "libx264", "-preset", "fast",
                   "-crf", "20", "-pix_fmt", "yuv420p", "-r", fps_s, "-threads", "4", str(segs[key]))
        black = Path(td) / "black.mp4"
        ffmpeg("-f", "lavfi", "-i", f"color=c=black:s={w}x{h}:r={fps_s}", "-frames:v", str(gap_f),
               "-vf", "setsar=1,format=yuv420p", "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "20",
               "-pix_fmt", "yuv420p", "-r", fps_s, "-threads", "4", str(black))
        order = []
        for i, c in enumerate(cl):
            order += ([black] if i else []) + [segs[(c["f0"], c["nf"])]]
        lst = Path(td) / "list.txt"
        lst.write_text("".join(f"file '{p.as_posix()}'\n" for p in order), encoding="utf-8")
        ffmpeg("-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", "-movflags", "+faststart",
               str(out / "dub_video.mp4"))
        print(f"picture: {len(segs)} distinct stretches, {len(cl)} in the video")

    # the backing: per stretch, the guide (a vocal clip) or the room (a line), 10 ms fades at the cuts
    martin = [(float(v["speech"][0]) - 0.25, float(v["speech"][1]) + 0.5) for v in CUES["voice"] if v["who"] == "Martin"]

    def read(p: Path, s0: int, n: int) -> np.ndarray:
        return sf.read(str(p), start=s0, stop=s0 + n, dtype="float32", always_2d=True)[0]

    def room(s0: int, n: int) -> np.ndarray:
        """music + sfx, and the voice stem with every one of Martin's lines cut out (20 ms ramps)."""
        x = read(stems["music"], s0, n) + read(stems["sfx"], s0, n)
        if a.no_cue_voices:
            return x
        v = read(stems["voice"], s0, n)
        g = np.ones(len(v), dtype=np.float32)
        r = int(0.02 * sr)
        for t0, t1 in martin:
            i0, i1 = int(t0 * sr) - s0, int(t1 * sr) - s0
            if i1 <= 0 or i0 >= len(v):
                continue
            g[max(0, i0):max(0, min(len(v), i1))] = 0
            if 0 < i0 < len(v):
                k = min(r, i0)
                g[i0 - k:i0] = np.minimum(g[i0 - k:i0], np.linspace(1, 0, k, dtype=np.float32))
            if 0 < i1 < len(v):
                k = min(r, len(v) - i1)
                g[i1:i1 + k] = np.minimum(g[i1:i1 + k], np.linspace(0, 1, k, dtype=np.float32))
        return x + v * g[:, None]

    back = np.zeros((int(round(total_f * spf)), 2), dtype=np.float32)
    ramp = int(0.01 * sr)
    for c in cl:
        s0, n = int(round(c["f0"] * spf)), int(round(c["nf"] * spf))
        seg = read(GUIDE, s0, n) if c["kind"] == "vox" else room(s0, n)
        seg[:ramp] *= np.linspace(0, 1, ramp, dtype=np.float32)[:, None]
        seg[-ramp:] *= np.linspace(1, 0, ramp, dtype=np.float32)[:, None]
        b0 = int(round(c["p"] * spf))
        back[b0:b0 + len(seg)] = seg[:len(back) - b0]
    backing = MP.write_backing(out, back, sr)

    # the reference clips: a silent slot for each line; the guide's own segment (mono) for each vocal clip
    rows, notes = [], {}
    with tempfile.TemporaryDirectory() as td:
        for i, c in enumerate(cl, 1):
            n = int(round((c["b"] - c["a"]) * sr))
            seg = np.zeros(n, dtype=np.float32) if c["kind"] == "line" \
                else read(GUIDE, int(round(c["a"] * sr)), n).mean(1)
            name = MP.clip_name(f"{i:02d}_{c['tag']}", c["who"], c["start"])
            MP.write_clip(seg, sr, out / name, td)
            c["file"] = name
            rows.append({"filename": name, "start": c["start"], "character": c["who"], "caption": c["caption"]})
            ref = "silent (the slot)" if c["kind"] == "line" else "the vocal guide there (count-in, ping, part)"
            notes[name] = [f"{c['where']}; film {c['f0'] / fps:.2f} to {(c['f0'] + c['nf']) / fps:.2f} s is "
                           f"{c['p'] / fps:.2f} to {(c['p'] + c['nf']) / fps:.2f} s here; the clip is film "
                           f"{c['a']:.3f} to {c['b']:.3f} s; reference: {ref}; the take goes to {c['take']}"]

    MP.write_texts(out, rows, [f"# {TITLE}", "# Martin's three new lines and the vocal parts' takes, against concept "
                               "D's rough cut; film times are D's clock (video/ad/d/cues.json)."], notes)
    MP.finish(out, out.name, TITLE, SUBTITLE, readme(cl, not a.no_cue_voices),
              ["-ss", f"{at(COVER):.3f}", "-i", video], a.install)
    zpath = out.with_suffix(".zip")
    print(f"picture: {total_f / fps:.2f} s ({len(cl)} stretches); backing: {backing}")
    for c in cl:
        print(f"  {c['file']:<34} {c['start']:>8.3f} s  [{c['who']}] {c['caption']}  -> {c['take']}")
    print(f"wrote {out}; zip {zpath} ({zpath.stat().st_size / 1e6:.1f} MB)")
    return 0


def readme(cl: list[dict], cue_voices: bool) -> str:
    lines = [c for c in cl if c["kind"] == "line"]
    out = [TITLE, "",
           "Two kinds of clip, against stretches of the ad's rough cut, back to back with a second of black",
           "between. DubMate records from the clip's start (after its own 3-2-1, which is not in tempo) for",
           "the clip's length plus 0.8 s, with the backing playing from there.", "",
           "MARTIN: three new lines. The backing is the music and effects there (the room you speak into)"
           + (",\nand Barnaby's voice, never Martin's." if cue_voices else ", no voices.")
           + " The references are silent slots of the line's",
           "length: there is no voice for them yet, so DubMate can't line your take up; it comes back as",
           "recorded and the clock places your words at the slot's start. Stay near the slot's length;",
           "layout_d.py notes a take that runs past it.", ""]
    for i, c in enumerate(lines, 1):
        s = c["line"]
        out += [f"{i}. {s['words']}", f"   at {c['start']:.2f} s in this pack's video ({c['where']})", ""]
        out += ["   " + x for x in s["card"].split("\n")] + [""]
    out += ["VOCALS: the song's three parts, shouted or sung by you, several takes each. The score stacks",
            "every take into a crowd at every place the part plays, so the takes are the crowd: each clip is",
            "one take (its caption says which), at one of the part's places.", "",
            "- The backing over these clips is the vocal guide: the song, four clicks (a one-bar count-in) and",
            "  a short high ping on every entry. The reference is the same guide, so leave DubMate's guide",
            "  voice off. Count from the four clicks, not from DubMate's 3-2-1.",
            "- One performance per clip. The score finds where your sound starts and lines it up on the beat.",
            "- Vary each take: step back or to the side, change the pitch of your voice, be a different person",
            "  in the crowd. Some near, some far; some low, some high; some rough, some clean.", ""]
    for part, x in VOX.items():
        cs = [c for c in cl if c.get("part") == part]
        out += [f"{x['words']} ({len(cs)} takes)"] + ["   " + y for y in x["how"].split("\n")]
        out += [f"   take {c['k']}: {c['start']:.2f} s here, {c['where']}" for c in cs] + [""]
    out += ["When you're done, export the room's Project files (.zip) and run, in the ad's repo:",
            "  runtime/voice/.venv/Scripts/python video/ad/d/dubmate/import_takes_d.py <the export .zip>",
            "then the steps in video/ad/d/dubmate/README.md.", ""]
    return "\n".join(out)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--video", default=None, help="the silent picture (default: the rough cut's silent copy)")
    ap.add_argument("--out", default=None, help="the pack folder (default .demo/dubmate/Barnaby_D)")
    ap.add_argument("--install", default=r"X:\DevProjects\Dubmate\Packs", help='DubMate\'s Packs folder ("" skips)')
    ap.add_argument("--no-cue-voices", action="store_true", help="no voices in the backing at all")
    a = ap.parse_args()
    out = Path(a.out or ROOT / ".demo" / "dubmate" / "Barnaby_D")
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    return build(a, out)


if __name__ == "__main__":
    sys.exit(main())
