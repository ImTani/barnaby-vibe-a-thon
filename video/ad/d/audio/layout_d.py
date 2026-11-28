"""Concept D's clock: every line, overlay, click, music hit and picture mark of the production script
(video/ad/d/SCRIPT.md, rows 1-17 in order, with its firm edit and Revision 2), laid out from the real voice lines. Writes video/ad/d/cues.json (the
film's cue-sheet shape, as rough cut 1's video/ad/cues.json, so the engine renders on it:
render.js --cues=video/ad/d/cues.json ...), D's voice set (voice/manifest.json, voice/words.json, the few files cut
or copied for D) and the lines' times back into the manifest.

  runtime/voice/.venv/Scripts/python video/ad/d/audio/layout_d.py            (the timeline, printed)
  runtime/voice/.venv/Scripts/python video/ad/d/audio/layout_d.py --brief    (the rows, hits and checks only)

It is rough cut 1's machinery, imported, not forked: layout_ad.AdTimeline (the film's Timeline on the ad's lines)
subclassed here for D's line numbers, the fixed slots and the music grid; layout's beats (TALK_BEAT, RELEASE, BUBBLE,
BEAT_B, REPLY, REACT); voices_ad's cutting (apply_segments, kept_words) for the two lines D cuts; subtitles_ad's
captions. No rough-cut-1 file is written.

The firm edit (SCRIPT.md, "The firm edit": the director's "~3:00, firm edit"): ad 4, ad 10, ad 11, ad 19 and ad 23
are cut; EP. 2's order card is answered by a silent click; in EP. 3 only Sofia's hand-back is held on screen, Kwame's
and Jana's are cut in at their words (time passes across the cuts: their press and Listening sit across the cut, off
screen); each episode's title slams over its first silent moment (the cut to the desk, the press, Listening), held its
reading time, the first words no sooner than its last second; the System window opens as Theo's bubble lands and its
figures count on through his next press and "Look after them for me.", over which the README and the quests come up;
the proof holds 2.5 s after its line; To Be Continued runs its phrase and about 1 s of the held note. From the
captures: EP. 3's fusion plays on the card before the click, the click landing on HA!; "Mm-hmm. Add it." is a spoken
answer to the Build card (no turn, the pin stays); Martin asks again in the proof ("So. Who's got too much on this
week?", now "Go on, then. Who's got too much this week?", a new held line with a fixed slot), and that request is
the one pinned over the hour bars. Then legibility
first (the director, 28 Nov): the title card, Next time and the evolution's second box hold their full reading times
(the evolution grows after the reveal), and the scouter's chugs are 2 bars (quarters, then sixteenths).

Revision 2 (SCRIPT.md, "Revision 2": the animations given their time): the post-credits row is cut (the ad ends on
the end card); EP. 3's hand-backs are three manga panels running at once (Sofia's in full in panel 1, Kwame's and
Jana's each following about PANEL_GAP after the last line, in panels that slash in just before their words, each
with its card and click); QUEST CLEARED holds QC_BEATS (about 2 s), ALL QUESTS CLEARED QC4_SECS; the two big clicks
hold CLICK_HOLD on the pressed frame; the spell card's activation lands before the evolution (ACTIVATION); the fused
card holds a beat before Tom (FUSED_HOLD); Theo's card, the System window and Barnaby's card arrive one at a time
(CARD_GAP); "UNDER TWO!" holds PUNCH_HOLD, then QUEST CLEARED, with no dead air.

The voices (LINES below): the ad's processed lines (video/ad/audio/voice, in place), but for
- Theo's line from the film's take (video/v2/audio/voice/05_Theo.wav, which the ad's line 1 is cut from), cut as
  voices_ad cuts it, in the take's own silences (FADE_IN 60 ms, FADE_OUT 160 ms): "Barnaby, this is the shop's
  system. I wrote it when I was fourteen, so be kind." (row 2) from 1.10 s, after "Right." (left out: it is followed
  by a second voiced sound and 0.35 s of silence, about 1.2 s before the address), to 6.57 s, once "kind" has decayed
  under -60 dB; "Look after them for me." (row 3) from 6.68 s, in the silence before his breath (kept whole);
- EP. 3's offer re-read by ElevenLabs (eleven_d.py, the ad's voice settings, the film's pick): "That's three bikes
  handed back, the same steps each time. Shall I make it one?" (the real card shows three steps);
- "You can do that?" from the film's take (video/v2/audio/voice/31_Martin.wav), processed as voices_ad processes a
  film line (mono, 24-bit, the film's word timings), kept to 1.30 s: after "that?" (1.08 s) the take is 1.2 s of room
  tone whose floor crosses the -40 dB speech gate, which would hold the talk button 0.8 s past his words;
- Martin's NEW line in the proof, with a fixed slot (as layout_ad.AD_SLOT): nothing after it is placed from the
  take, so a recorded take drops in and moves nothing; a placeholder until video/ad/d/takes/proof_ask_Martin.wav
  exists (then run this file again).

Every line said to Barnaby is held (the press, "Listening..." TALK_BEAT s, the words, the release, the bubble) and he
never answers sooner than BEAT_B after the bubble. The lines said aloud while clicking a card keep rough cut 1's
staging (the click is the act): "Go right ahead.", "Can you?" and "Ah... fussy.".

Reading: on-screen text nobody reads aloud holds 0.3 s a word + 1.0 s, at least 2.8 s (read()); a stats panel's figure
rows count one word each. The director's fixed lengths win where the script gives one (QUEST CLEARED, the evolution,
the end card).

Music: E minor at 168 BPM, one grid (bar 0 = the cold open's drum fill). The band plays only in the gaps between lines
(checked). A musical moment's first hit after a line goes to the nearest beat, the wordless gap before it moved by
about +-0.15 s, never shortened below its minimum (anchor()); inside a moment the sketch's own lengths hold
(.demo/review/ad/concepts/d-mix/sound/CUES.md); a title slam lands on a bar line, the wordless hold before it (the
QUEST CLEARED insert's lead-in, the title card) growing to reach it, unless that costs more than SLAM_BAR_MAX of
extra hold: then on the next beat (slam(), qc_slam()). A chime's tail is faded before the next line (CHIME_RING). The
To Be Continued cue is in free time from its start: its parts keep the sketch's offsets.

Marks: one prefix per row (cold_, summon_, quest_, title_, ep1_, qc1_, ep2_, qc2_, ep3_, qc3_, ep4_, evo_, proof_,
qc4_, tue_, next_, end_); every overlay has <name>_in and <name>_out; the film's helper names are kept where its
machinery makes them: talk<n>, talk<n>_up, bubble<n> (n = D's line number). cues.json adds to rough cut 1's keys:
overlays (every title, window, box, caption and insert: its text, brass phrase, in and out, reading time), hits (every
reference sound on the grid) and grid.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import soundfile as sf

HERE = Path(__file__).resolve().parent         # video/ad/d/audio
D = HERE.parent                                # video/ad/d
AD = D.parent                                  # video/ad
ROOT = AD.parents[1]
AD_AUDIO = AD / "audio"
sys.path.insert(0, str(AD_AUDIO))
import layout_ad as LA  # noqa: E402  (rough cut 1's clock; it puts the film's clock and speech_probe on the path)
import layout as L  # noqa: E402  (the film's clock: Timeline, the talk beats)
import voices_ad as VA  # noqa: E402  (the ad's voice set: its cutting)
import subtitles_ad  # noqa: E402  (the ad's captions)
from speech_probe import active_span, load, rate  # noqa: E402

CUES = D / "cues.json"
VOICE = HERE / "voice"
MANIFEST = VOICE / "manifest.json"
WORDS = VOICE / "words.json"
ELEVEN = HERE / "eleven_d.json"
TAKES = D / "takes"
AD_VOICE = AD_AUDIO / "voice"
FILM = ROOT / "video" / "v2"
FILM_VOICE = FILM / "audio" / "voice"
VERSION = "d 1.1 (concept D's clock, the firm edit, 28 Nov 2026: video/ad/d/SCRIPT.md; timed from the voices by " \
          "video/ad/d/audio/layout_d.py)"

TALK_BEAT, RELEASE, BUBBLE, BEAT_B, REPLY, REACT = L.TALK_BEAT, L.RELEASE, L.BUBBLE, L.BEAT_B, L.REPLY, L.REACT

# ── the score's grid (the sketch: E minor, 168 BPM, bar 0 a breath into the film) ──────────────────────────────────
BPM = 168
BEAT = 60 / BPM                # 0.357 s
BAR = 4 * BEAT                 # 1.429 s
EIGHTH = BEAT / 2
COLD_LEAD = .30                # the Jobs page alone before the fill (the sketch's T0)
NUDGE = .15                    # a wordless gap before a musical hit moves about this much to land it on a beat
AFTER_LINE = .20               # the band starts no sooner than this after a line's last word (its tail, then music)
QC_BEATS = 6                   # QUEST CLEARED: 6 beats (2.14 s, Revision 2's "about 2 s"), then the next title slam
QC4_SECS = 2.4                 # ALL QUESTS CLEARED (the chime, bigger), Revision 2
EVO_LOOP_BARS = 2              # the evolution loop as the game writes it: 2 bars, seven stabs and a held eighth
# the reveal to the cut: whole beats, long enough for box 2's reading time from the fanfare (the fanfare is 2.74 s in
# the sketch; past it, its last chord holds, or repeats on the chip, to the cut): build() -> T.evo_after
TBC = {"harmonics": 2.707, "phrase": 4.620, "held": 6.519, "fade": 7.619, "silent": 9.519}   # the sketch's To Be
#                                Continued, from its swell (free time: the record's values at a nominal 133 BPM)
# Next time and the title card (row 4) hold their full reading times (legibility first: the director, 28 Nov)
END_SECS = 6.0                 # the end card (the script: about 6 s), in silence
SCOUTER_BARS = 2               # the chugs: quarters, then sixteenths (a bar each), straight into the squeal
SQUEAL_RING = .72              # the squeal dies (the sketch: 8.87 to 9.59)
FANFARE_LEARNED = 4 * BEAT     # the blip to the end of the move-learned fanfare's held note (the sketch: 11.37-12.80)
HA_RING = .68                  # Fusion's HA! rings (the sketch: 16.01 to 16.69)
CHIME_RING = 3 * BEAT          # a chime: E5, B5 a beat later, a beat of shimmer, its tail faded (0.25 s) before a line
SUMMON_RING = BEAT + BAR       # the System chime before "Look after them for me.": its B5 rings a full bar (the score)
SLAM_BAR_MAX = .40             # a title slam takes the bar line unless that costs more hold than this; else a beat
TITLE_OVERLAP = 1.0            # an episode's first words may start under its title's last second
TBC_TAIL = 1.0                 # To Be Continued: its phrase and about 1 s of the held note, then Next time
CARD_GAP = .9                  # the opening, one thing at a time: Theo's card, the System window, Barnaby's card
PUNCH_HOLD = 1.6               # "UNDER TWO!" held from the squeal (its caption set up from the lock), then QC1
CLICK_HOLD = .4                # the two big clicks: the pressed frame held before the next event
ACTIVATION = 1.5               # the spell card's activation, landed before the evolution starts
FUSED_HOLD = 1.0               # the fused card held after HA! (on top of the HA! to the press, FUSION_HOLD)
PANEL_GAP = .35                # EP. 3: Kwame's and Jana's words this long after the line before (Revision 2: 0.35-0.5)
PANEL_LEAD = .25               # a panel slashes in this long before its line's words
PANELS_CLEAR = .4              # the third click to the panels clearing for the offer (its hand-back runs on)

# ── reading ───────────────────────────────────────────────────────────────────────────────────────────────────────
READ_WORD, READ_BASE, READ_MIN = .3, 1.0, 2.8
OPEN_MIN, README_MIN, PROOF_HOLD = 3.2, 3.5, 2.5

# ── the picture's own beats (wordless, at their minimum; the music's anchors move them a little) ──────────────────
PRESS_LEAD = .4                # a cut to the desk, then the press
RECEIPT_HOLD = 1.2             # the receipt ("Ordered") read before the text box
CARD_READ = (.9, .75, .65)     # a hand-back card read and clicked, at speed (quicker each time)
HB_STOP = .15                  # a hand-back's four stops at speed (the job, the customer, a text, the status)
FUSION_HOLD = 1.0              # HA! to Martin's next press (the fused card in its aura; the HA! has rung out)
TOM_CLICK = .8                 # Tom's card read and clicked
PHONE_READ = READ_MIN         # Tom's phone, lit with the shortcut's text, read (the phone says what ad 19 said)
OFFER_READ = 1.2               # EP. 4: the offer card ("run on a copy") read before the plan ticks
SOON_HOLD = 1.7                # "Reports (coming soon!!)" opened and zoomed, then "I could write it"
TICK = .45                     # the plan's six ticks on a copy, in jump cuts
FUSSY_GAP = .6                 # rough cut 1's protected silence before "Ah... fussy."
ORDER_CLICK = (.8, .5, .3)     # EP. 2's order card: read; the hand to "Order them"; the hover; the click (RC1)
TUE_LEAD = .6                  # Tuesday: Priya at the PC, then her first press

# ── the lines, in script order (D's line n = its place here) ──────────────────────────────────────────────────────
# (key, who, source, text): source ("ad", n, segments | None) = the ad's processed line n (segments in seconds into it);
# ("film", k, segments) = the film's take k; ("eleven", id) = eleven_d.json's take; ("new", key) = a take at
# video/ad/d/takes/<key>_<Who>.wav, else a placeholder of its slot. text None = the source's own text.
LINES = [
    ("summon_wrote", "Theo", ("film", 5, [(1.10, 6.57)]),
     "Barnaby — this is the shop's system. I wrote it when I was fourteen, so be kind."),
    ("quest_look", "Theo", ("film", 5, [(6.68, None)]), "Look after them for me."),
    ("ep1_fix", "Martin", ("ad", 2, None), None),
    ("ep1_ask", "Martin", ("ad", 5, None), None),
    ("ep1_answer", "Barnaby", ("ad", 6, None), None),
    ("ep2_order", "Martin", ("ad", 7, None), None),
    ("ep2_key", "Barnaby", ("ad", 8, None), None),
    ("ep2_ahead", "Martin", ("ad", 9, None), None),
    ("ep3_sofia", "Martin", ("ad", 12, None), None),
    ("ep3_kwame", "Martin", ("ad", 13, None), None),
    ("ep3_jana", "Martin", ("ad", 14, None), None),
    ("ep3_offer", "Barnaby", ("eleven", "offer"),
     "That's three bikes handed back, the same steps each time. Shall I make it one?"),
    ("ep3_can", "Martin", ("ad", 16, None), None),
    ("ep3_tom", "Martin", ("ad", 18, None), None),
    ("ep4_who", "Martin", ("ad", 20, None), None),
    ("ep4_could", "Barnaby", ("ad", 22, None), None),
    ("ep4_can_do", "Martin", ("film", 31, [(0.0, 1.30)]), None),
    ("ep4_done", "Barnaby", ("ad", 24, None), None),
    ("ep4_add", "Martin", ("ad", 25, None), None),
    ("ep4_needs", "Barnaby", ("ad", 26, None), None),
    ("ep4_fussy", "Martin", ("ad", 27, None), None),
    ("proof_ask", "Martin", ("new", "proof_ask"), "Go on, then. Who's got too much this week?"),
    ("proof_dev", "Barnaby", ("ad", 28, None), None),
    ("proof_idea", "Martin", ("ad", 29, None), None),
    ("tue_priya", "Priya", ("ad", 30, None), None),
    ("tue_guilty", "Barnaby", ("ad", 31, None), None),
]
N = {k: i for i, (k, *_r) in enumerate(LINES, 1)}
# the fixed slots: Martin's ad line keeps rough cut 1's (the director's take is 2.75 s); his new question in the proof
# (placeholder 2.1 s, video/ad/d/takes/proof_ask_Martin.wav); the post-credits lines' (Martin's two the script's
# placeholders; Barnaby's from the ElevenLabs take: 1.70 s of speech)
SLOTS = {"ep1_fix": LA.AD_SLOT, "proof_ask": 2.1}

# ── the rows ──────────────────────────────────────────────────────────────────────────────────────────────────────
ROWS = {  # row: (prefix, title, where, reference)
    1: ("cold", "Cold open", "Theo's 2009 Jobs page, Thu 19 Nov 21:47", "isekai light-novel title"),
    2: ("summon", "The summoning", "Shop, Thu 19 Nov, night (dark mode)", "Solo Leveling's System window"),
    3: ("quest", "The quest log", "Theo's desktop: README.txt in Notepad", "Solo Leveling (quests)"),
    4: ("title", "Title", "Barnaby's mark", ""),
    5: ("ep1", "EP. 1 Ask", "Shop, Mon 23 Nov 08:52", "Dragon Ball's scouter"),
    6: ("qc1", "Quest cleared", "README.txt, line 2 struck", "Solo Leveling"),
    7: ("ep2", "EP. 2 Unlock", "Shop, Mon 23 Nov 08:55", "Pokemon's text box (GBA, pixel art)"),
    8: ("qc2", "Quest cleared", "README.txt, line 3 struck", ""),
    9: ("ep3", "EP. 3 Compose", "Shop, Mon 23 Nov 10:41-13:30 (and a cafe)", "Dragon Ball's Fusion"),
    10: ("qc3", "Quest cleared", "README.txt, line 4 struck", ""),
    11: ("ep4", "EP. 4 Build", "Shop, Mon 23 Nov 16:14", "Yu-Gi-Oh! spell card"),
    12: ("evo", "The evolution", "Pixel art, 240x160 scaled", "GBA (3rd gen) evolution"),
    13: ("proof", "The proof", "Shop, Mon 23 Nov 16:21", "none"),
    14: ("qc4", "All quests cleared", "README.txt, line 5 struck", ""),
    15: ("tue", "Tuesday", "Shop, Tue 24 Nov 08:35", "JoJo's To Be Continued"),
    16: ("next", "Next time", "The other systems (the any-system looks)", "anime next-episode card"),
    17: ("end", "End card", "The end card, in silence", ""),
}
PREFIXES = {v[0]: r for r, v in ROWS.items()}

# the on-screen words (SCRIPT.md; [brackets] = the phrase on the brass block)
TEXT = {
    "cold_title": "THAT TIME I GOT SUMMONED INTO A BIKE SHOP'S 2009 BACK OFFICE",
    "summon_system": "[ THE SYSTEM ] You have been summoned into: Spokes & Sprockets Back Office v2.3 (2009).",
    "summon_stats": ["Skills found 23.", "Usable now 6.", "Need a key 16.", "Sealed 1.", "Scan time 9.1 s."],
    "quest_window": "[ NEW QUESTS ] from README.txt",
    "quest_rows": ["What's due?", "Supplier logins", "Bike done?", "Reports: coming soon!!"],
    "readme": "README / for whoever looks after it next / 1. The system is this PC. Don't unplug it. / 2. What's due? "
              "Jobs tab, then Parts tab, then the calendar. / 3. Supplier logins are in the red binder. / 4. Bike done? "
              "Mark it ready, find their number, text them. Every time. / 5. Reports: coming soon!! / Look after him. "
              "- T",
    "title": "Barnaby. A butler for the software you already run.",
    "ep1_title": "EP. 1: THE OWNER DOESN'T DO COMPUTERS, SO HE [JUST ASKS ME]",
    "ep1_scouter": "SCAN: JOBS, TUE 24 NOV.",
    "ep1_scouter_rows": ["DUE TOMORROW: 5.", "LOCK: JOB 4478.", "SHORT: BRAKE PADS, 1 OF 2."],
    "ep1_caption": "THE BRAKE PAD LEVEL... IT'S [UNDER TWO!]",
    "qc": "QUEST CLEARED",
    "ep2_title": "EP. 2: I DIDN'T HAVE THE KEY TO ORDER PARTS, SO I [ASKED FOR ONE]",
    "ep2_box": "BARNABY learned ORDER PARTS!",
    "ep3_title": "EP. 3: HE HANDED BACK THREE BIKES THE SAME WAY, SO I [FUSED THE STEPS]",
    "ep3_fusion": "FU... SION... [HA!]",
    "ep4_title": "EP. 4: THE REPORTS TAB HAS SAID \"COMING SOON\" SINCE 2011, SO I [WROTE IT]",
    "ep4_caption": "I ACTIVATE IT... WITH A [CLICK]",
    "evo_box1": "What? THE SHOP'S BACK OFFICE is evolving!",
    "evo_box2": "Congratulations! Your SHOP'S BACK OFFICE evolved into BACK OFFICE + WORKLOAD REPORT!",
    "proof_caption": "DEV: [31 HOURS.] HIS WEEK: 20.",
    "qc4": "ALL QUESTS CLEARED",
    "tue_arrow": "TO BE CONTINUED",
    "next": "NEXT TIME: THAT TIME I GOT SUMMONED INTO A [FILM CREW'S NOTES APP]",
    "end": "Barnaby. A butler for the software you already run. / Ask: 6 of 23 open to start. Unlock: the key fitted "
           "in 0.33 s. Compose: joined in 45 s. Build: 23 of 23 checks (Theo's 19 and 4 new). / Built on Synapse CLI; "
           "the repo; 2nd Brain Labs x Geek Room Vibe-a-thon. / Credits. / Parody small print.",
}


def nwords(text: str) -> int:
    """Words a viewer reads: tokens with a letter or a digit ("&", brackets and "+" are not words; "EP. 1:" is one)."""
    toks = [t for t in text.replace("[", " ").replace("]", " ").split() if any(c.isalnum() for c in t)]
    n = len(toks)
    if len(toks) > 1 and toks[0].upper() == "EP." and toks[1].rstrip(":").isdigit():
        n -= 1
    return n


def read(text: str, rows: list[str] | None = None) -> float:
    """The reading time of on-screen text nobody says: 0.3 s a word + 1.0 s, at least 2.8 s (a figure row, one word)."""
    return round(max(READ_MIN, READ_WORD * (nwords(text) + len(rows or [])) + READ_BASE), 3)


def rel_path(p: Path) -> str:
    return p.resolve().relative_to(ROOT).as_posix()


# ── the voice set ─────────────────────────────────────────────────────────────────────────────────────────────────
def voice_set() -> tuple[list[dict], dict]:
    """D's lines from their sources (LINES), the cut and copied ones written into voice/ as voices_ad writes the ad's;
    -> (manifest rows, word timings keyed by D's line number)."""
    ad_man = json.loads((AD_VOICE / "manifest.json").read_text(encoding="utf-8"))
    ad_words = json.loads((AD_VOICE / "words.json").read_text(encoding="utf-8"))
    film_cues = json.loads((FILM / "cues.json").read_text(encoding="utf-8"))
    film_man = json.loads((FILM_VOICE / "manifest.json").read_text(encoding="utf-8"))
    film_words = json.loads((FILM_VOICE / "words.json").read_text(encoding="utf-8"))
    eleven = json.loads(ELEVEN.read_text(encoding="utf-8")) if ELEVEN.exists() else {}
    VOICE.mkdir(parents=True, exist_ok=True)
    man, words = [], {}

    def cut(src: Path, segs, dest: Path) -> Path:
        x, sr = sf.read(src, dtype="float32", always_2d=True)
        x = x.mean(1)
        sf.write(dest, x if segs is None else VA.apply_segments(x, sr, segs), sr, subtype="PCM_24")
        return dest

    for n, (key, who, src, text) in enumerate(LINES, 1):
        e, ws, f = {"n": n, "key": key, "who": who}, [], None
        dest = VOICE / f"{n:02d}_{who}.wav"
        if src[0] == "ad":
            a = ad_man[src[1] - 1]
            assert a["who"] == who, (key, a["who"])
            rows = ad_words.get(f"{src[1]:02d}", [])
            e.update(text=text or a["text"], pace=a.get("pace", "neutral"), src="take", source=f"ad {src[1]}",
                     ad_line=src[1])
            if a.get("film_line"):
                e["film_line"] = a["film_line"]
            if src[2]:
                f = cut(AD_AUDIO / a["file"], src[2], dest)
                ws = VA.kept_words(rows, src[2])
                e["segments"] = [[x, y] for x, y in src[2]]
            else:
                f, ws = AD_AUDIO / a["file"], rows
        elif src[0] == "film":
            k, segs = src[1], src[2]
            fl = film_cues["voice"][k - 1]
            assert fl["who"] == who, (key, fl["who"])
            f = cut(FILM_VOICE / Path(film_man[k - 1]["file"]).name, segs, dest)
            rows = [r for r in film_words.get(f"{k:02d}", []) if not str(r[0]).startswith("_")]
            ws = rows if segs is None else VA.kept_words(rows, segs)
            e.update(text=text or fl["text"], pace=fl.get("pace", "neutral"), src="take", source=f"film {k}",
                     film_line=k, film_file=f"video/v2/audio/voice/{Path(film_man[k - 1]['file']).name}",
                     segments=None if segs is None else [[x, y] for x, y in segs])
        elif src[0] == "eleven":
            r = eleven.get(src[1])
            e.update(text=text, pace="neutral", source="new (ElevenLabs)")
            if r and (ROOT / r["file"]).exists():
                f, ws = ROOT / r["file"], r["words"]
                e.update(text=r["text"], src="take", eleven=src[1], eleven_seed=r["pick"], eleven_tempo=r["tempo"])
        else:
            take = TAKES / f"{src[1]}_{who}.wav"
            e.update(text=text, pace="neutral", source="new")
            if take.exists():
                f = cut(take, None, dest)
                e.update(src="take", take=rel_path(take))
        if f is not None:
            y, sr = load(f)
            s0, s1 = active_span(y, sr)
            m = rate(y, sr, e["text"])
            e.update(file=rel_path(f), dur=round(len(y) / sr, 3), span=[round(s0, 3), round(s1, 3)],
                     wpm=round(m["wpm"]), sps=round(m["sps"], 2))
        else:                                              # a placeholder: its slot, no file
            if key not in SLOTS:
                sys.exit(f"line {n} ({key}) has no take and no slot: run video/ad/d/audio/eleven_d.py render, then "
                         f"choose (its take is untracked, like the ad's)")
            e.update(src="slot", file=None, dur=SLOTS[key], span=[0.0, SLOTS[key]])
        if key in SLOTS:
            e["slot"] = SLOTS[key]
        man.append(e)
        if ws:
            words[f"{n:02d}"] = ws
    return man, words


# ── the timeline ──────────────────────────────────────────────────────────────────────────────────────────────────
class DTimeline(LA.AdTimeline):
    """Rough cut 1's AdTimeline on D's lines: D's word timings, the fixed slots (a held line's release and the next
    line's place come from its slot, never its take), the rows, the overlays, and the 168 BPM grid with its hits."""

    def __init__(self, lines, spans, words, slots: dict[int, float]):
        super().__init__(lines, spans)
        self._words = words
        self.slots = slots
        self.g0 = 0.0
        self.overlays: list[dict] = []
        self.hits: list[dict] = []
        self.aligned: list[dict] = []

    # -- voice: the slot is the line's length for everything placed after it --
    def end(self, n: int) -> float:
        return self.on(n) + self.slots[n] if n in self.slots else self.off(n)

    def line(self, n, at=None, gap=L.SPK, after=None):
        onset = at if at is not None else self.end(after or self.last) + gap
        self.t[n] = round(onset - self.spans[n - 1][0], 3)
        self.last = n
        return onset

    def held(self, n, how, at, word=None, kb="shop", beat=TALK_BEAT, shown=True, answers=None):
        """layout.Timeline.held, with the release RELEASE after the line's slot when it has one (a take moves nothing).
        shown False: the line is cut in at its words, so its press and Listening sit across the cut, off screen (no
        press sound; cues.json -> talk marks it press_offscreen). answers: the pending card the words answer (the
        app hears a spoken yes on an open card, barnaby/policy.py Approvals.resolve(via="voice"): it starts no turn and
        the pinned request stays; cues.json -> talk kind "card_answer"); else kind "request" (a new turn, pinned)."""
        on = self.line(n, at=at)
        heard = on if word is None else self.word(n, word, on)
        press, release = heard - beat, self.end(n) + RELEASE
        bubble = release + BUBBLE
        self.mark(f"talk{n}", press)
        self.mark(f"talk{n}_up", release)
        self.mark(f"bubble{n}", bubble)
        who = self.lines[n - 1]["who"]
        if how == "mouse":
            if shown:
                self.fx("talk_press", press, gain=.4, label=f"{who} presses and holds 'Hold to talk' for line {n}")
            self.fx("talk_release", release, gain=.4, label=f"{who} lets go after line {n}")
        else:
            self.fx("space_press", press, gain=.4, kb=kb, label=f"{who} holds Space for line {n}")
            self.fx("space_release", release, gain=.4, kb=kb, label=f"{who} lets go of Space after line {n}")
        self.talks.append({"line": n, "who": who, "how": how, "press": round(press, 3),
                           "listening": round(press + .05, 3), "heard": round(heard, 3), "speech": round(on, 3),
                           "release": round(release, 3), "bubble": round(bubble, 3), "heard_from": word,
                           "kind": "card_answer" if answers else "request", **({"card": answers} if answers else {}),
                           **({} if shown else {"press_offscreen": True})})
        return on

    # -- rows, overlays, music --
    def row(self, r: int, start: float) -> None:
        if self.scenes:
            self.scenes[-1]["end"] = round(start, 3)
        p, title, where, ref = ROWS[r]
        self.scenes.append({"id": r, "row": r, "prefix": p, "title": title, "where": where, "reference": ref,
                            "start": round(start, 3), "end": None})

    def ov(self, name: str, kind: str, text, a: float, b: float, need: float | None = None, brass: str | None = None,
           note: str | None = None) -> float:
        """An overlay (a title, a window, a box, a caption, an insert): marks <name>_in, <name>_out; cues.json ->
        overlays with its text, its brass phrase and the reading time it needs."""
        self.mark(f"{name}_in", a)
        self.mark(f"{name}_out", b)
        if brass is None and isinstance(text, str) and "[" in text:
            brass = text[text.index("[") + 1: text.index("]")]
        self.overlays.append({"id": name, "kind": kind, "text": text, "brass": brass, "in": round(a, 3),
                              "out": round(b, 3), "secs": round(b - a, 3), "read": need, **({"note": note} if note
                                                                                              else {})})
        return b

    def section(self, name, t, mood, end=None, cue=None):
        self.music.append({"t": round(t, 3), "section": name, "mood": mood,
                           **({"end": round(end, 3)} if end is not None else {}), **({"cue": cue} if cue else {})})

    def pos(self, t: float) -> str:
        """'bar B beat b' (bar 0 = the fill; beats 1-4, an eighth as .5)."""
        k = round((t - self.g0) / EIGHTH) / 2                # in beats, to the eighth (marks are rounded to 1 ms)
        bar, beat = divmod(k, 4)
        b = beat + 1
        return f"bar {int(bar)} beat {int(b) if b == int(b) else b}"

    def hit(self, name: str, t: float, cue: str, grid: str, label: str, mark: str | bool = True) -> float:
        """A reference sound's time: cues.json -> hits ({t, hit, cue, grid, pos, mark, label}); grid is 'bar', 'beat',
        'eighth' or 'free' (the To Be Continued cue, the last blip). mark True: a mark of the same name; a string: the
        mark it sits on."""
        mname = name if mark is True else mark
        if mark is True:
            self.mark(name, t)
        self.hits.append({"t": round(t, 3), "hit": name, "cue": cue, "grid": grid,
                          "pos": self.pos(t) if grid != "free" else "free time", "mark": mname, "label": label})
        return t

    def beats_from(self, t: float) -> float:
        return (t - self.g0) / BEAT

    def anchor(self, name: str, natural: float, floor: float) -> float:
        """A musical hit after a line or an action: the beat nearest `natural` that is not before `floor` (the wordless
        gap's minimum); the shift is logged (cues.json -> grid.aligned)."""
        k = math.ceil(self.beats_from(floor) - 1e-6)
        cands = [self.g0 + j * BEAT for j in (k, k + 1, k + 2)]
        t = min(cands, key=lambda c: abs(c - natural))
        self.aligned.append({"at": name, "natural": round(natural, 3), "placed": round(t, 3),
                             "shift": round(t - natural, 3), "how": "nearest beat"})
        return t

    def after(self, t: float, step: float) -> float:
        return self.g0 + math.ceil((t - self.g0) / step - 1e-6) * step

    def slam(self, name: str, t: float) -> tuple[float, str]:
        """A title slam after a wordless hold whose minimum ends at t: the next bar line, unless that grows the hold by
        more than SLAM_BAR_MAX; then the next beat. -> (time, 'bar' | 'beat')"""
        s, g = self.after(t, BAR), "bar"
        if s - t > SLAM_BAR_MAX + 1e-9:
            s, g = self.after(t, BEAT), "beat"
        self.aligned.append({"at": name, "natural": round(t, 3), "placed": round(s, 3), "shift": round(s - t, 3),
                             "how": f"next {g} (the hold before it grows)"})
        return s, g

    def qc_slam(self, name: str, chime_min: float) -> tuple[float, float, str]:
        """QUEST CLEARED, then the next episode's title slam QC_BEATS later: on the bar line when a chime no sooner than
        chime_min allows it within SLAM_BAR_MAX of extra hold, else the chime on the next beat (the wordless hold before
        it grows). -> (chime, slam, the slam's grid)"""
        slam, g = self.after(chime_min + QC_BEATS * BEAT, BAR), "bar"
        if slam - (chime_min + QC_BEATS * BEAT) > SLAM_BAR_MAX + 1e-9:
            slam, g = self.after(chime_min, BEAT) + QC_BEATS * BEAT, "beat"
        chime = slam - QC_BEATS * BEAT
        self.aligned.append({"at": name, "natural": round(chime_min, 3), "placed": round(chime, 3),
                             "shift": round(chime - chime_min, 3),
                             "how": f"the chime {QC_BEATS} beats before a slam on the {g} (the hold before it grows)"})
        return chime, slam, g


def build(T: DTimeline) -> float:
    m, fx, mk = T.mark, T.fx, T.marks
    on = lambda k: T.on(N[k])                                       # noqa: E731
    off = lambda k: T.off(N[k])                                     # noqa: E731
    end = lambda k: T.end(N[k])                                     # noqa: E731
    Ln = lambda k, **kw: T.line(N[k], **kw)                         # noqa: E731
    held = lambda k, how, at, **kw: T.held(N[k], how, at, **kw)     # noqa: E731
    W = lambda k, w, d, edge=0: T.word(N[k], w, d, edge)            # noqa: E731
    rel = lambda k, w: T.rel(N[k], w)                               # noqa: E731
    bub = lambda k: mk[f"bubble{N[k]}"]                             # noqa: E731
    click = lambda name, t, label, gain=.5: fx("mouse_click", m(name, t), gain=gain, label=label)   # noqa: E731

    def episode(k: int, slam: float, grid: str) -> float:
        """An episode's title slams over its first silent moment: the cut to the desk, the press and Listening of its
        first line under the title; the title held its reading time; the first words no sooner than TITLE_OVERLAP before
        it goes. -> the time of the first word Barnaby hears."""
        T.hit(f"ep{k}_slam", slam, "title", grid, f"EP. {k}'s title slam: the power-chord hit, over the desk")
        T.section(f"ep{k}_slam", slam, "the title slam's hit, ringing a bar under the card", end=slam + BAR, cue="1a")
        need = read(TEXT[f"ep{k}_title"])
        T.ov(f"ep{k}_title", "title", TEXT[f"ep{k}_title"], slam, slam + need, need)
        m(f"ep{k}_desk", slam)                             # the desk, under the title, from the slam
        return slam + need - TITLE_OVERLAP

    # ── 1. Cold open (Thu 19 Nov, 21:47): Theo's 2009 Jobs page; the title slammed in word by word ─────────────────
    T.row(1, 0.0)
    m("cold_in", 0.0)                                      # Theo's 2009 Jobs page, hard in (the thumbnail frame)
    g0 = T.g0 = COLD_LEAD                                  # bar 0 of the score: the drum fill
    T.hit("cold_fill", g0, "title", "bar", "the drum fill: snare sixteenths rising, toms down the kit")
    m("cold_zoom", g0)                                     # the crash zoom (0.15 s) on the fill's first hit
    slam = g0 + BAR
    words = TEXT["cold_title"].split()
    sixteenths = [0, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15]   # words 1-5 on the fill's eighths, 6-11 on its sixteenths
    for i, s in enumerate(sixteenths):
        m(f"cold_word{i + 1}", g0 + s * BEAT / 4)
    m(f"cold_word{len(words)}", slam)                      # the last word on the hit
    T.hit("cold_slam", slam, "title", "bar", "the title slam: an E5 power chord, two crashes (the last word lands)")
    m("cold_tilt", slam)                                   # the impact frame and the tilt
    T.hit("cold_stab1", slam + 2 * BEAT, "title", "beat", "a stab on beat 3")
    T.hit("cold_stab2", slam + 3 * BEAT, "title", "beat", "a stab on beat 4")
    need = max(OPEN_MIN, read(TEXT["cold_title"]))
    tout = g0 + math.ceil(need / BEAT - 1e-6) * BEAT       # held to its reading time, cut on a beat (the hit rings)
    T.ov("cold_title", "title", TEXT["cold_title"], g0, tout, need)
    T.section("cold", g0, "the title slam: the fill into the power-chord hit, two stabs, ringing into the cut",
              end=tout, cue="1a")

    # ── 2. The summoning (night, dark mode): Theo holds talk; the real connect plan; the System window ─────────────
    s2 = tout
    T.row(2, s2)
    m("summon_in", s2)                                     # night, dark mode: Theo at the PC, Barnaby's window open
    fx("rain", s2 - .2, level=1.0, label="rain on the window (bed)")
    fx("office_night", s2 - .2, level=1.0, label="the back office at night (bed)")
    held("summon_wrote", "space", at=s2 + PRESS_LEAD + TALK_BEAT)   # THEO (Space): "Barnaby, this is the shop's
    #                                                        system. I wrote it when I was fourteen, so be kind."
    b1 = bub("summon_wrote")
    m("summon_card_theo", b1)                              # THEO's character card slides in at his first bubble
    m("summon_plan", b1 + .2)                              # the real connect plan paints as his bubble lands
    # one thing at a time: Theo's card lands, then the System window opens over the plan, with the chime, then
    # Barnaby's card slides out from the window's side
    w = T.anchor("summon_chime", b1 + CARD_GAP + .05, b1 + CARD_GAP)
    T.hit("summon_chime", w, "chime", "beat", "the System chime: E5, then B5 a beat later (clean harmonics, the "
          "shimmer)")
    m("summon_summoned", w + .25)                          # "You have been summoned into: Spokes & Sprockets..."
    m("summon_card_barnaby", max(w + CARD_GAP, b1 + 2 * CARD_GAP))   # BARNABY's card: "Butler. Just summoned."
    for k in range(5):                                     # the figures count up: 23, 6, 16, 1, 9.1 s (on through his
        m(f"summon_stat{k + 1}", w + .9 + .3 * k)          # next press and "Look after them for me.")
    T.section("summon", w, "the System chime, its B5 ringing a full bar before Theo's next line", end=w + SUMMON_RING,
              cue="1b")

    # ── 3. The quest log: the README and the quests come up over "Look after them for me." ─────────────────────────
    # Theo presses again as the figures count; his line (its breath first) once the chime has rung out
    held("quest_look", "space", at=w + SUMMON_RING, word="look")
    s3 = on("quest_look")
    T.row(3, s3)                                           # Theo's desktop: README.txt in Notepad comes up, the System
    heard = W("quest_look", "look", s3)                    # window still over it
    qi = heard + .2                                        # the window lists the README as quests, row by row
    for k in range(4):                                     # README lines 2-5 become quests 1-4 (line 1 never: the stakes)
        m(f"quest_row{k + 1}", qi + .3 + .25 * k)
    q = T.anchor("quest_chime", off("quest_look") + AFTER_LINE + NUDGE, off("quest_look") + AFTER_LINE)
    T.hit("quest_chime", q, "chime", "beat", "the System chime: the quests accepted, after his line")
    T.section("quest", q, "the chime, ringing into the title's hit", end=q + CHIME_RING, cue="1b")
    need_sys = read(TEXT["summon_system"], TEXT["summon_stats"])
    need_q = read(TEXT["quest_window"], TEXT["quest_rows"])
    t4, g4 = T.slam("title_slam", max(w + need_sys, qi + need_q, s3 + README_MIN, q + 2 * BEAT))
    T.ov("summon_system", "window", TEXT["summon_system"] + " " + " ".join(TEXT["summon_stats"]), w, t4, need_sys)
    T.ov("quest_readme", "readme", TEXT["readme"], s3, t4, README_MIN)
    T.ov("quest_window", "window", TEXT["quest_window"], qi, t4, need_q)

    # ── 4. Title: Barnaby's mark; the hit resolves ────────────────────────────────────────────────────────────────
    T.row(4, t4)
    T.hit("title_slam", t4, "title", g4, "the hit resolves: the opening's power chord, resolved under the mark")
    m("title_mark", t4)                                    # the mark, the name, the line
    need = read(TEXT["title"])
    e1, g1 = T.slam("ep1_slam", t4 + need)
    T.ov("title", "title", TEXT["title"], t4, e1, need)
    T.section("title", t4, "the resolving chord under the mark, ringing to the episode's slam", end=e1, cue="1a")

    # ── 5. EP. 1 Ask (Mon 23 Nov, 08:52) ──────────────────────────────────────────────────────────────────────────
    T.row(5, e1)
    w1 = episode(1, e1, g1)
    fx("workshop", e1 - .2, level=1.0, label="workshop morning bed: room, radio, tools")
    held("ep1_fix", "mouse", at=w1)                        # MARTIN, his first press under the title (the slot)
    held("ep1_ask", "mouse", at=bub("ep1_fix") + REACT + TALK_BEAT)   # "Can you tell me what's due tomorrow..."
    m("ep1_live", bub("ep1_ask") + .35)                    # his live line: "Looking at repair jobs due on Tue 24 Nov"
    Ln("ep1_answer", at=off("ep1_ask") + REPLY + .2)       # BARNABY: the real answer (the live line counts first)
    m("ep1_jobs", on("ep1_answer") - .2)                   # the jobs due, as he answers
    m("ep1_anika", W("ep1_answer", "anika's", on("ep1_answer") + 2.2))   # Anika's row
    sc = T.anchor("ep1_scouter", off("ep1_answer") + AFTER_LINE + NUDGE, off("ep1_answer") + AFTER_LINE)
    T.hit("ep1_scouter", sc, "scouter", "beat", "the scouter: palm-muted E5 chugs in quarters (kick on every chug)")
    T.hit("ep1_scouter_16ths", sc + BAR, "scouter", "beat", "sixteenths, climbing a semitone every two (E to B), "
          "straight into the squeal")
    m("ep1_lock", sc + BAR)                                # LOCK: JOB 4478: the reticle locks on Anika's row
    sq = sc + SCOUTER_BARS * BAR
    T.hit("ep1_squeal", sq, "scouter", "beat", "the pinch-harmonic squeal (E6 bent up a tone, diving), crashes")
    need = read(TEXT["ep1_caption"])
    ci = sc + BAR                                          # the caption sets up on the lock ("THE BRAKE PAD LEVEL...")
    m("ep1_punchline", sq)                                 # "UNDER TWO!" lands on its brass block with the squeal
    q1, e2, g2 = T.qc_slam("qc1_chime", sq + max(PUNCH_HOLD, ci + need - sq))   # held, then QUEST CLEARED
    T.ov("ep1_scouter", "overlay", TEXT["ep1_scouter"] + " " + " ".join(TEXT["ep1_scouter_rows"]), sc, q1,
         read(TEXT["ep1_scouter"], TEXT["ep1_scouter_rows"]))
    T.ov("ep1_caption", "caption", TEXT["ep1_caption"], ci, q1, need)
    T.section("ep1_scouter", sc, "the scouter: chugs racing up, the squeal", end=sq + SQUEAL_RING, cue="2")

    # ── 6. QUEST CLEARED: README line 2 struck in brass ───────────────────────────────────────────────────────────
    T.row(6, q1)
    T.hit("qc1_chime", q1, "chime", "beat", "QUEST CLEARED: the System chime")
    m("qc1_strike", q1 + .05)                              # the brass strike through line 2 (0.3 s)
    T.ov("qc1", "insert", TEXT["qc"], q1, e2, 2.0)
    T.section("qc1", q1, "the chime, a one-beat fill into the slam", end=e2, cue="1b")

    # ── 7. EP. 2 Unlock (08:55) ───────────────────────────────────────────────────────────────────────────────────
    T.row(7, e2)
    w2 = episode(2, e2, g2)
    held("ep2_order", "mouse", at=w2)                      # MARTIN: "Alright, order ten from Madison, then."
    Ln("ep2_key", at=off("ep2_order") + REPLY)             # BARNABY: "Theo built the system a way to order..."
    m("ep2_key_card", W("ep2_key", "need", on("ep2_key") + 2.2))   # "I'd need the key": the key card rises
    m("ep2_hover", off("ep2_key") + .45)                   # the pointer sets off for "Give him the key"
    Ln("ep2_ahead", at=off("ep2_key") + 1.2)               # MARTIN, aloud as he clicks: "Go right ahead."
    click("ep2_key_click", off("ep2_ahead"), "Give him the key", .6)
    m("ep2_hold", mk["ep2_key_click"])                     # the cut-in's pressed frame, held CLICK_HOLD
    fx("key_turn", m("ep2_key_fitted", mk["ep2_key_click"] + CLICK_HOLD + .45), gain=.65,
       label="'Fitting the new key' (the run's 0.33 s): a real key turning in a lock")
    oc = m("ep2_order_card", mk["ep2_key_fitted"] + .5)    # the order card (as in the run): "Order 10 x Brake pads?",
    #                                                        From Madison, 65.00 at 6.50 each, Order them / Not now
    m("ep2_order_hand", oc + ORDER_CLICK[0])               # read; his pointer sets off for "Order them"
    m("ep2_order_hover", mk["ep2_order_hand"] + ORDER_CLICK[1])
    click("ep2_order_click", mk["ep2_order_hover"] + ORDER_CLICK[2], "Martin clicks 'Order them' (a silent yes)")
    rc = m("ep2_receipt", mk["ep2_order_click"] + .25)     # the receipt: "Ordered"
    fx("pop", rc, gain=.2, label="the receipt lands")
    bl = T.anchor("ep2_blip", rc + RECEIPT_HOLD + NUDGE, rc + RECEIPT_HOLD)
    T.hit("ep2_blip", bl, "learned", "beat", "the text box's A-button blip (Gen 3 SE_SELECT)")
    T.hit("ep2_fanfare", bl + BEAT, "learned", "beat", "the move-learned fanfare (MUS_LEVEL_UP): three triplets, "
          "the held note; the guitar doubles")
    need = read(TEXT["ep2_box"])
    q2, e3, g3 = T.qc_slam("qc2_chime", bl + need)
    T.ov("ep2_box", "box", TEXT["ep2_box"], bl, q2, need)
    T.section("ep2_learned", bl, "the blip, the move-learned fanfare on the chip", end=bl + FANFARE_LEARNED, cue="4")

    # ── 8. QUEST CLEARED: README line 3 ───────────────────────────────────────────────────────────────────────────
    T.row(8, q2)
    T.hit("qc2_chime", q2, "chime", "beat", "QUEST CLEARED: the chime")
    m("qc2_strike", q2 + .05)
    T.ov("qc2", "insert", TEXT["qc"], q2, e3, 2.0)
    T.section("qc2", q2, "the chime, a one-beat fill into the slam", end=e3, cue="1b")

    # ── 9. EP. 3 Compose: three hand-backs as three manga panels running at once (10:41, 11:58, 13:30) ───────────
    T.row(9, e3)
    w3 = episode(3, e3, g3)
    m("ep3_panel1_in", e3)                                 # panel 1, 10:41: the desk, under the title
    held("ep3_sofia", "mouse", at=w3)                      # held in full: "Barnaby - Sofia's bike's done."
    # Kwame's and Jana's follow quickly, each in its own panel (the same app, captured later: 11:58, 13:30) slashing in
    # beside the last just before his words; their press and Listening are off screen
    held("ep3_kwame", "mouse", at=off("ep3_sofia") + PANEL_GAP, shown=False)       # "Kwame's."
    m("ep3_panel2_in", on("ep3_kwame") - PANEL_LEAD)
    held("ep3_jana", "mouse", at=off("ep3_kwame") + PANEL_GAP, shown=False)        # "And Jana's."
    m("ep3_panel3_in", on("ep3_jana") - PANEL_LEAD)
    for k, line in enumerate(("ep3_sofia", "ep3_kwame", "ep3_jana")):   # each panel: his card, his click, it runs
        c = m(f"ep3_hb{k + 1}_card", bub(line) + BEAT_B)   # the hand-back card (text them, mark it ready)
        kk = c + CARD_READ[k]
        click(f"ep3_hb{k + 1}_click", kk, f"hand-back {k + 1}: yes")
        for s in range(4):                                 # the hand-back runs: the job, the customer, a text, the status
            fx("step", m(f"ep3_hb{k + 1}_stop{s + 1}", kk + .15 + s * HB_STOP), gain=.15,
               label=f"hand-back {k + 1}, stop {s + 1} of 4: {L.STOPS[s]}")
        m(f"ep3_hb{k + 1}_ready", kk + .15 + 4 * HB_STOP)  # its READY ticket
    po3 = m("ep3_panels_out", mk["ep3_hb3_click"] + PANELS_CLEAR)   # the panels clear for the offer
    for k, (a, clock) in enumerate(zip(("ep3_panel1_in", "ep3_panel2_in", "ep3_panel3_in"), ("10:41", "11:58", "13:30"))):
        T.overlays.append({"id": f"ep3_panel{k + 1}", "kind": "panel", "text": clock, "brass": None,
                           "in": mk[a], "out": round(po3, 3), "secs": round(po3 - mk[a], 3), "read": None,
                           "note": "a manga panel with its own clock stamp (marks: ep3_panel<k>_in, ep3_panels_out)"})
    Ln("ep3_offer", at=po3 + .3)                           # BARNABY: "That's three bikes handed back... one?"
    m("ep3_tickets", W("ep3_offer", "three", on("ep3_offer") + .5))   # the three READY tickets lift
    for k, w_ in enumerate(("same", "steps", "time")):    # the card's three steps light, one per stressed word
        m(f"ep3_station{k + 1}", W("ep3_offer", w_, on("ep3_offer") + 2.2 + .4 * k))
    m("ep3_offer_card", W("ep3_offer", "shall", on("ep3_offer") + 4.5))   # the card offering to fuse them pins
    Ln("ep3_can", at=off("ep3_offer") + .4)                # MARTIN, aloud (off the thread): "Can you?"
    m("ep3_reach", on("ep3_can"))                          # his pointer reaches for the card as he says it
    # the fusion happens ON the card, before the click: its three step chips line up on FU, swing in on SION, and the
    # click lands on HA!: the card collapses into its kept line (the chips go on the click, as the real card does)
    fu = T.anchor("ep3_fu", off("ep3_can") + AFTER_LINE + NUDGE, off("ep3_can") + AFTER_LINE)
    T.hit("ep3_fu", fu, "fusion", "beat", "FU: kick and a held low E (the card's three step chips line up)")
    T.hit("ep3_sion", fu + 2 * BEAT, "fusion", "beat", "SION: the chord (C5, the flat sixth); the chips swing together")
    ha = fu + 4 * BEAT
    click("ep3_fuse_click", ha, "the fuse card: yes, on HA! (the card collapses into its kept line)")
    T.hit("ep3_ha", ha, "fusion", "beat", "HA!: the whole band on E5, two crashes, the slide down, on the click: the "
          "flash, the aura, the card collapsing into its kept line")   # mark ep3_ha, on ep3_fuse_click
    need = read(TEXT["ep3_fusion"])
    T.ov("ep3_fusion", "caption", TEXT["ep3_fusion"], fu, max(fu + need, ha + HA_RING), need)
    m("ep3_fused", ha)                                     # the fused card: "Hand back a bike" in one step
    T.section("ep3_fusion", fu, "Fusion: FU, SION, HA!", end=ha + HA_RING, cue="6")
    m("ep3_fused_hold", ha + HA_RING)                      # the fused card held in its aura, the HA! rung out
    held("ep3_tom", "mouse", at=ha + FUSION_HOLD + FUSED_HOLD + TALK_BEAT)   # "Tom's Brompton."
    tc = m("ep3_tom_card", bub("ep3_tom") + BEAT_B)        # Tom's card: the fused step
    click("ep3_tom_click", tc + TOM_CLICK, "Tom's card: yes")
    cafe = m("ep3_cafe", mk["ep3_tom_click"] + .5)         # CUT: Tom's phone on a cafe table
    fx("street", cafe - .3, level=.55, label="a cafe table outdoors: the street (bed; leads the cut)")
    buzz = m("ep3_phone", cafe + .6)                       # it lights: texted, and marked ready (the phone says it)
    fx("phone_buzz", buzz, gain=.4, label="Tom's phone buzzes twice on the table")
    q3, e4, g4_ = T.qc_slam("qc3_chime", buzz + PHONE_READ)

    # ── 10. QUEST CLEARED: README line 4 ──────────────────────────────────────────────────────────────────────────
    T.row(10, q3)
    T.hit("qc3_chime", q3, "chime", "beat", "QUEST CLEARED: the chime")
    m("qc3_strike", q3 + .05)
    T.ov("qc3", "insert", TEXT["qc"], q3, e4, 2.0)
    T.section("qc3", q3, "the chime, a one-beat fill into the slam", end=e4, cue="1b")

    # ── 11. EP. 4 Build (16:14) ───────────────────────────────────────────────────────────────────────────────────
    T.row(11, e4)
    w4 = episode(4, e4, g4_)
    fx("workshop", e4 - .2, level=.8, label="the workshop at dusk (bed)")
    # MARTIN: "Okay, who's got too much on this week?" (the take breathes before "Okay": the beat is timed to the word)
    held("ep4_who", "mouse", at=w4 - rel("ep4_who", "okay"), word="okay")
    click("ep4_soon_click", bub("ep4_who") + BEAT_B, "his arrow clicks Reports (coming soon!!): the page opens", .45)
    m("ep4_soon_zoom", mk["ep4_soon_click"] + .35)         # the crash zoom on "Reports (coming soon!!)", the tilt
    Ln("ep4_could", at=mk["ep4_soon_click"] + SOON_HOLD)   # BARNABY: "I could write it, if you like."
    held("ep4_can_do", "mouse", at=off("ep4_could") + REACT + TALK_BEAT)   # MARTIN (the film's take): "You can do that?"
    of = m("ep4_offer", bub("ep4_can_do") + BEAT_B)        # his answer: the offer card ("run on a copy")
    t = of + OFFER_READ
    for k in range(6):                                     # the plan ticks on a copy, in jump cuts
        fx("tick", m(f"ep4_tick{k + 1}", t + k * TICK), k=k + 1, gain=.14 if k < 5 else .2,
           label=f"build step {k + 1} of 6" + (": waiting for Martin (the fullest)" if k == 5 else ""))
    Ln("ep4_done", at=mk["ep4_tick6"] + .45)               # BARNABY: "Done. It only reads... Shall I add it?"
    m("ep4_card", W("ep4_done", "done", on("ep4_done")))   # the Build card, read whole under his line
    m("ep4_reads", W("ep4_done", "only", on("ep4_done") + 1.0))
    m("ep4_shall", W("ep4_done", "shall", on("ep4_done") + 4.4))
    # "Mm-hmm. Add it.": a spoken answer to the Build card, not a request: the app hears it, refuses it aloud (a
    # click-only card) and starts no turn, so the pinned request stays "Okay, who's got too much on this week?"
    held("ep4_add", "mouse", at=off("ep4_done") + REACT + TALK_BEAT,
         answers="the Build card (click-only: refused aloud, no turn)")
    m("ep4_add_heard", bub("ep4_add"))                     # his words land on the card, not in the thread
    Ln("ep4_needs", at=off("ep4_add") + REPLY)             # BARNABY: "That one needs your click, Martin..."
    m("ep4_cursor", W("ep4_needs", "click", on("ep4_needs") + 1.2))   # the arrow rises for "Yes, add it", hovers
    sp = off("ep4_needs") + .3                             # the Build card turns into the spell card; the caption
    need = read(TEXT["ep4_caption"])
    # "Ah... fussy." after the protected silence, late enough that the caption reads whole before the evolution cuts in
    # (the swell starts after his last word, the click two beats later, the evolution two beats after that)
    fl = T.spans[N["ep4_fussy"] - 1][1] - T.spans[N["ep4_fussy"] - 1][0]
    Ln("ep4_fussy", at=max(off("ep4_needs") + FUSSY_GAP, sp + need - fl - AFTER_LINE - 4 * BEAT))
    sw = T.anchor("ep4_swell", off("ep4_fussy") + AFTER_LINE + NUDGE, off("ep4_fussy") + AFTER_LINE)
    T.hit("ep4_swell", sw, "card", "beat", "the card: a reversed crash swells into the click")
    ck = sw + 2 * BEAT
    click("ep4_add_click", ck, "'Yes, add it': the spell card activates", .62)
    T.hit("ep4_stab", ck, "card", "beat", "the stab on the click: E5, then C5 and D5 held through the activation "
          "into the evolution (IV to V of its G)", mark="ep4_add_click")
    m("ep4_hold", ck)                                      # the cut-in's pressed frame, held CLICK_HOLD
    m("ep4_activated", ck + CLICK_HOLD)                    # the spell card activates (the shockwave), landing ...
    evo = ck + math.ceil((2 * BEAT + CLICK_HOLD + ACTIVATION) / BEAT - 1e-6) * BEAT   # ... before the evolution
    T.ov("ep4_spell", "card", "the Build card as a spell card: WEEKLY WORKLOAD REPORT", sp, evo)
    T.ov("ep4_caption", "caption", TEXT["ep4_caption"], sp, evo, need)
    T.section("ep4_card", sw, "the card: the swell, the stab on the click, into the evolution", end=evo, cue="8")

    # ── 12. The evolution (pixel art) ─────────────────────────────────────────────────────────────────────────────
    T.row(12, evo)
    T.hit("evo_start", evo, "evolution", "beat", "\"What? ... is evolving!\": the G5/D5 trill over B3 "
          "(MUS_EVOLUTION_INTRO)", mark="evo_in")
    fk = m("evo_flicker", evo + 2 * BEAT)                  # the back office flickers between its two forms
    T.hit("evo_loop", fk, "evolution", "beat", f"the evolution loop (MUS_EVOLUTION), {EVO_LOOP_BARS} bar; the "
          "flashes on the noise", mark="evo_flicker")
    fs = m("evo_faster", fk + EVO_LOOP_BARS * BAR)         # faster: the arpeggio bar, the flashes in 16ths then 32nds
    T.hit("evo_arpeggio", fs, "evolution", "beat", "the arpeggio bar, the flashes speeding up", mark="evo_faster")
    rv = fs + BAR
    m("evo_flash", rv - .1)                                # the white flash peaks
    m("evo_reveal", rv)                                    # the white clears: the built Reports page
    T.hit("evo_reveal", rv, "evolution", "beat", "the reveal: the band joins on G over D, crashes", mark="evo_reveal")
    fan = m("evo_fanfare", rv + EIGHTH)                    # "Congratulations!" and the fanfare
    T.hit("evo_fanfare", fan, "evolution", "eighth", "the congratulations fanfare (MUS_EVOLVED), chip and guitar",
          mark="evo_fanfare")
    need2 = read(TEXT["evo_box2"])
    T.evo_after = math.ceil((EIGHTH + need2) / BEAT - 1e-6)   # box 2 read whole from the fanfare, cut on a beat
    eo = rv + T.evo_after * BEAT
    m("evo_hold", rv + EIGHTH + 2.74)                      # the fanfare done: its last chord holds (or repeats) to the cut
    m("evo_in", evo)
    m("evo_out", eo)
    T.ov("evo_box1", "box", TEXT["evo_box1"], evo, rv, read(TEXT["evo_box1"]))
    T.ov("evo_box2", "box", TEXT["evo_box2"], fan, eo, need2)
    T.section("evolution", evo, "the evolution on the chip, the band on the reveal, the fanfare, its last chord held "
              "(or repeated on the chip) to the cut", end=eo, cue="9")

    # ── 13. The proof: his question pinned over the hour bars on Theo's own Reports page; the reassign ─────────────
    T.row(13, eo)
    m("proof_in", eo)                                      # Theo's own Reports page: the hour bars, level and quiet
    fx("room", eo, level=.35, label="near silence: the back office's room tone (bed)")
    held("proof_ask", "mouse", at=eo + PRESS_LEAD + TALK_BEAT)   # MARTIN (new, the slot): "Go on, then. Who's got
    pin = m("proof_pin", bub("proof_ask"))                 # too much this week?": his bubble, pinned over the bars
    Ln("proof_dev", at=end("proof_ask") + REPLY)           # BARNABY, at his beat: "Dev's carrying thirty-one hours..."
    m("proof_dev", W("proof_dev", "dev's", on("proof_dev")))   # Dev's bar: 31 of 20
    held("proof_idea", "mouse", at=off("proof_dev") + REACT + TALK_BEAT,   # MARTIN: "Good idea." (a spoken yes
         answers="the reassign card (a write: the spoken yes approves it, no turn)")   # on the reassign card)
    ra = m("proof_reassign_yes", bub("proof_idea") + BEAT_B)   # the reassign answered by his yes: "You said yes"
    m("proof_reassign", ra + .4)                           # 4471 and 4472 slide Dev -> Priya; Dev's bar falls to 20
    fx("pop", mk["proof_reassign"] + .3, gain=.18, label="two rows change")
    m("proof_reports", mk["proof_reassign"] + .4)          # settled: Theo's own Reports page, the week level
    po = max(off("proof_idea") + PROOF_HOLD, mk["proof_reports"] + .6)   # held 2.5 s after his line
    T.ov("proof_caption", "caption", TEXT["proof_caption"], pin + .3, po, read(TEXT["proof_caption"]))
    m("proof_out", po)

    # ── 14. ALL QUESTS CLEARED ────────────────────────────────────────────────────────────────────────────────────
    q4 = T.anchor("qc4_chime", po + NUDGE, po)
    T.row(14, po)
    T.hit("qc4_chime", q4, "chime", "beat", "ALL QUESTS CLEARED: the chime, bigger (README line 5 struck)")
    m("qc4_strike", q4 + .05)
    T.ov("qc4", "insert", TEXT["qc4"], q4, q4 + QC4_SECS, QC4_SECS)   # ALL QUESTS CLEARED, Revision 2's 2.4 s
    T.section("qc4", q4, "the chime, bigger", end=q4 + QC4_SECS, cue="1b")

    # ── 15. Tuesday (Tue 24 Nov, 08:35): Priya's first press; "Guilty."; To Be Continued ─────────────────────────
    s15 = mk["qc4_out"]
    T.row(15, s15)
    m("tue_in", s15)
    fx("bustle", s15 - .2, level=1.0, label="Tuesday workshop bustle (bed)")
    held("tue_priya", "mouse", at=s15 + TUE_LEAD + TALK_BEAT)   # PRIYA: "So you're why I've got two wheel builds..."
    Ln("tue_guilty", at=off("tue_priya") + REPLY)          # BARNABY: "Guilty."
    tb = T.anchor("tue_tbc", off("tue_guilty") + AFTER_LINE + NUDGE, off("tue_guilty") + AFTER_LINE)
    T.hit("tue_tbc", tb, "tbc", "beat", "To Be Continued: the reversed Em swell (2.7 s); free time from here")
    fr = m("tue_freeze", tb + TBC["harmonics"])            # the harmonic chord: the frame freezes, sepia
    T.hit("tue_harmonics", fr, "tbc", "free", "the 12th-fret harmonics brushed (G4 B4 E5): the freeze",
          mark="tue_freeze")
    T.hit("tue_phrase", tb + TBC["phrase"], "tbc", "free", "the phrase: B4, A4 B4 A4, G4, F#4")
    T.hit("tue_held", tb + TBC["held"], "tbc", "free", "A4 held")
    cut = tb + TBC["held"] + TBC_TAIL                      # the phrase and about 1 s of the held note
    nx = T.anchor("next_chime", cut, cut - NUDGE)          # then Next time, on a beat, the A4 fading under it
    T.ov("tue_freeze", "freeze", "the freeze frame, sepia", fr, nx)
    T.ov("tue_arrow", "arrow", TEXT["tue_arrow"], fr + .1, nx, read(TEXT["tue_arrow"]))
    T.section("tbc", tb, "To Be Continued: the Roundabout intro in free time (swell, harmonics, the phrase, A4 held, "
              "fading under the next card)", end=nx + TBC["silent"] - TBC["fade"], cue="11")

    # ── 16. Next time ─────────────────────────────────────────────────────────────────────────────────────────────
    T.row(16, nx)
    T.hit("next_chime", nx, "chime", "beat", "the System chime on the next-episode card (the held A4 fading under it)")
    T.ov("next", "title", TEXT["next"], nx, nx + read(TEXT["next"]), read(TEXT["next"]))
    T.section("next", nx, "the chime", end=nx + CHIME_RING, cue="1b")

    # ── 17. End card (silence) ────────────────────────────────────────────────────────────────────────────────────
    ec = mk["next_out"]
    T.row(17, ec)
    m("end_mark", ec)                                      # the mark, Barnaby, the line
    m("end_verbs", ec + 1.6)                               # the four verbs with their Synapse steps and figures
    m("end_credits", ec + 3.6)                             # Built on Synapse CLI, the repo, the credits, the small print
    out = T.ov("end", "card", TEXT["end"], ec, ec + END_SECS)   # the ad ends on the end card (Revision 2)
    m("end", out)
    T.scenes[-1]["end"] = round(out, 3)

    # the beds run until the next place or time: the morning workshop gives way to the cafe, the dusk one to the
    # card's swell; the proof's near silence to the last chime
    beds = {"rain": t4, "office_night": t4, "street": q3 + .3, "bustle": fr}
    ws = [s for s in T.sfx if s["type"] == "workshop"]
    ws[0]["until"], ws[1]["until"] = round(cafe, 3), round(sw, 3)
    rooms = [s for s in T.sfx if s["type"] == "room"]
    rooms[0]["until"] = round(q4, 3)
    for s in T.sfx:
        if s["type"] in beds and "until" not in s:
            s["until"] = round(beds[s["type"]], 3)
    return out


def checks(T: DTimeline, man: list[dict]) -> tuple[list[str], list[str]]:
    """-> (problems, notes): speech clashes; music under a line; Barnaby sooner than his beat; reading times; hits
    off the grid; marks without their row's prefix; slots a take overruns."""
    bad, notes = [], []
    order = sorted(T.t, key=lambda n: T.on(n))
    for a, b in zip(order, order[1:]):
        if T.on(b) - T.off(a) < .15:
            bad.append(f"lines {a} and {b} are {T.on(b) - T.off(a):.2f} s apart")
    for s in T.music:
        for n in T.t:
            if s["t"] < T.off(n) - 1e-6 and s.get("end", s["t"]) > T.on(n) + 1e-6:
                bad.append(f"music '{s['section']}' ({s['t']:.2f}-{s['end']:.2f}) under line {n} "
                           f"({T.on(n):.2f}-{T.off(n):.2f})")
    talks = {x["line"]: x for x in T.talks}
    for n in sorted(T.t):
        if T.lines[n - 1]["who"] == "Barnaby":
            prev = max((x for x in talks if T.on(x) < T.on(n)), key=lambda x: T.on(x), default=None)
            if prev is not None and T.on(n) < talks[prev]["bubble"] + BEAT_B - 1e-6:
                bad.append(f"Barnaby's line {n} answers {T.on(n) - talks[prev]['bubble']:.2f} s after bubble {prev}")
    for h in T.hits:
        for n in T.t:
            if T.on(n) - 1e-6 < h["t"] < T.off(n) + 1e-6:
                bad.append(f"hit {h['hit']} ({h['t']:.2f}) sounds under line {n}")
    for o in T.overlays:
        if o["read"] is not None and o["secs"] < o["read"] - 2e-3:
            (notes if o.get("note") else bad).append(
                f"{o['id']}: {o['secs']:.2f} s on screen, its reading time {o['read']:.2f} s"
                + (f" ({o['note']})" if o.get("note") else ""))
    for h in T.hits:
        step = {"bar": BAR, "beat": BEAT, "eighth": EIGHTH}.get(h["grid"])
        if step:
            k = (h["t"] - T.g0) / step
            if abs(k - round(k)) * step > 2e-3:
                bad.append(f"hit {h['hit']} at {h['t']:.3f} is off its {h['grid']} grid")
    helpers = ("talk", "bubble")
    spill = ("summon_stat",)                               # the System window's figures count on into row 3, over
    #                                                        Theo's "Look after them for me." (the firm edit)
    for name in T.marks:
        if name == "end" or name.startswith(helpers):
            continue
        if name.split("_")[0] not in PREFIXES:
            bad.append(f"mark {name} has no row prefix")
        else:
            r = PREFIXES[name.split("_")[0]]
            s = next(x for x in T.scenes if x["id"] == r)
            if not (s["start"] - 1e-3 <= T.marks[name] <= s["end"] + NUDGE) and not name.endswith("_out") \
                    and not name.startswith(spill):
                notes.append(f"mark {name} ({T.marks[name]:.2f}) sits outside row {r} ({s['start']:.2f}-{s['end']:.2f})")
    for e in man:
        n = e["n"]
        if e.get("slot") and e["src"] == "take":
            ln = e["span"][1] - e["span"][0]
            if ln > e["slot"] + 1e-6:
                notes.append(f"line {n} ({e['key']}): the take is {ln:.2f} s, {ln - e['slot']:.2f} s past its slot")
        if e["src"] == "slot":
            notes.append(f"line {n} ({e['key']}): a {e['slot']:.1f} s placeholder slot (no take yet)")
    return bad, notes


def main() -> int:
    brief = "--brief" in sys.argv
    man, words = voice_set()
    spans = [(e["span"][0], e["span"][1], e["dur"]) for e in man]
    lines = [{"who": e["who"], "text": e["text"]} for e in man]
    T = DTimeline(lines, spans, words, {N[k]: s for k, s in SLOTS.items()})
    total = build(T)
    assert set(T.t) == set(range(1, len(LINES) + 1)), f"lines not placed: {sorted(set(range(1, len(LINES) + 1)) - set(T.t))}"
    bad, notes = checks(T, man)

    row_of = lambda t: next((s["id"] for s in T.scenes if s["start"] - 1e-6 <= t < s["end"]), T.scenes[-1]["id"])  # noqa: E731
    voice = []
    for e in man:
        n = e["n"]
        v = {"t": T.t[n], "scene": row_of(T.on(n)), "row": row_of(T.on(n)), "line": n, "key": e["key"], "who": e["who"],
             "pace": e["pace"], "text": e["text"], "speech": [round(T.on(n), 3), round(T.off(n), 3)], "src": e["src"],
             "source": e["source"], "file": e["file"]}
        for k in ("ad_line", "film_line", "segments", "slot"):
            if e.get(k) is not None:
                v[k] = e[k]
        if n in T.slots:
            v["slot_end"] = round(T.end(n), 3)
        tk = next((x for x in T.talks if x["line"] == n), None)
        v["held"] = tk["kind"] if tk else False            # "request", "card_answer", or said aloud (False)
        voice.append(v)
        e.update(t=T.t[n], speech=v["speech"], row=v["row"])
    # the ad's captions, keyed by D's line numbers (subtitles_ad reads the line number from ad_line)
    caps = subtitles_ad.captions([{**v, "ad_line": v["line"]} for v in voice], words)
    for c in caps:
        c["key"] = LINES[c["line"] - 1][0]
    film = json.loads((FILM / "cues.json").read_text(encoding="utf-8"))
    out = {
        "version": VERSION,
        "duration": round(total, 2),
        "fps": film.get("fps", 15),
        "voices": film["voices"],
        "pace_wpm": film.get("pace_wpm", {}),
        "scenes": T.scenes,
        "voice": voice,
        "sfx": sorted(T.sfx, key=lambda s: s["t"]),
        "music": sorted(T.music, key=lambda s: s["t"]),
        "hits": sorted(T.hits, key=lambda h: h["t"]),
        "grid": {"key": "E minor", "bpm": BPM, "beat": round(BEAT, 6), "bar": round(BAR, 6), "t0": T.g0,
                 "about": "bar 0 at t0 (the cold open's drum fill); the band plays only between lines; title slams on "
                          "bar lines, every other musical hit on a beat; To Be Continued in free time from its start",
                 "aligned": T.aligned},
        "overlays": sorted(T.overlays, key=lambda o: o["in"]),
        "marks": dict(sorted(T.marks.items(), key=lambda kv: kv[1])),
        "talk": sorted(T.talks, key=lambda x: x["press"]),
        "keys": [],
        "writing": [],
        "cuts": {},
        "beats": {"talk_beat": TALK_BEAT, "release": RELEASE, "bubble": BUBBLE, "barnaby_beat": BEAT_B, "reply": REPLY,
                  "react": REACT, "slots": SLOTS, "read": {"per_word": READ_WORD, "base": READ_BASE, "min": READ_MIN,
                                                           "opening_min": OPEN_MIN, "readme_min": README_MIN},
                  "proof_hold": PROOF_HOLD, "nudge": NUDGE, "after_line": AFTER_LINE, "qc_beats": QC_BEATS,
                  "qc4": QC4_SECS, "evolution_loop_bars": EVO_LOOP_BARS, "evolution_after_beats": T.evo_after,
                  "tbc": TBC, "tbc_tail": TBC_TAIL, "next": read(TEXT["next"]), "end_card": END_SECS,
                  "slam_bar_max": SLAM_BAR_MAX, "card_gap": CARD_GAP, "punch_hold": PUNCH_HOLD, "click_hold": CLICK_HOLD,
                  "activation": ACTIVATION, "fused_hold": FUSED_HOLD, "panel_gap": PANEL_GAP, "title_overlap": TITLE_OVERLAP, "title_hold": read(TEXT["title"]), "scouter_bars": SCOUTER_BARS,
                  "chime_ring": round(CHIME_RING, 4), "summon_ring": round(SUMMON_RING, 4), "phone_read": PHONE_READ,
                  "firm_edit": "SCRIPT.md, The firm edit: ad 4, 10, 11, 19, 23 cut; titles over the first press; "
                               "Kwame's and Jana's cut in at their words"},
        "captions": caps,
    }
    CUES.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8")
    MANIFEST.write_text(json.dumps(man, indent=1, ensure_ascii=False), encoding="utf-8")
    WORDS.write_text(json.dumps(words, indent=1, ensure_ascii=False), encoding="utf-8")

    if not brief:
        print_timeline(T)
    print(f"\n{'row':<3} {'beat':<20} {'start':>7} {'end':>7} {'len':>6}  speech")
    for s in T.scenes:
        sp = sum(T.off(i) - T.on(i) for i in T.t if s["start"] <= T.on(i) < s["end"])
        print(f"{s['id']:<3} {s['title']:<20} {s['start']:7.2f} {s['end']:7.2f} {s['end'] - s['start']:6.2f}  {sp:5.2f}")
    print("\nhits (168 BPM, bar 0 at %.2f s):" % T.g0)
    for h in sorted(T.hits, key=lambda h: h["t"]):
        print(f"  {h['t']:7.2f}  {h['hit']:<18} {h['pos']:<18} {h['label']}")
    print("\nalignments (natural -> placed):")
    for a in T.aligned:
        print(f"  {a['at']:<14} {a['natural']:7.2f} -> {a['placed']:7.2f}  {a['shift']:+.2f} s  ({a['how']})")
    for x in notes:
        print("note:", x)
    for x in bad:
        print("PROBLEM:", x)
    speech = sum(T.off(n) - T.on(n) for n in T.t)
    print(f"\ntotal {total:.2f} s = {int(total // 60)}:{total % 60:05.2f}; {len(T.t)} lines, {speech:.1f} s of speech; "
          f"{len(T.hits)} hits; {len(T.overlays)} overlays; {len(bad)} problem(s) -> {CUES.relative_to(ROOT)}")
    return 1 if bad else 0


def print_timeline(T: DTimeline) -> None:
    """Row, time, mark, and the line said there, in time order."""
    lab = {h["mark"]: h for h in T.hits}
    ovs = {f"{o['id']}_in": o for o in T.overlays}
    ev = []
    for name, t in T.marks.items():
        if name.startswith("bubble") or (name.startswith("talk") and name.endswith("_up")):
            continue
        txt = ""
        if name in ovs:
            o = ovs[name]
            txt = (o["text"] if isinstance(o["text"], str) else " / ".join(o["text"]))[:96]
            txt = f"[{o['kind']}, {o['secs']:.2f} s] " + txt
        if name in lab:
            txt = (txt + "  " if txt else "") + f"(hit: {lab[name]['cue']}, {lab[name]['pos']})"
        if name.startswith("talk"):
            n = int(name[4:])
            txt = f"(press: line {n})"
        ev.append((t, 0, name, txt))
    for n in T.t:
        ev.append((T.on(n), 1, f"line {n}", f"{T.lines[n - 1]['who'].upper()}: {T.lines[n - 1]['text']}"))
    rows = {s["id"]: s for s in T.scenes}
    cur = None
    for t, _, name, txt in sorted(ev):
        r = next((s["id"] for s in T.scenes if s["start"] - 1e-6 <= t < s["end"] - 1e-6), T.scenes[-1]["id"])
        if r != cur:
            s = rows[r]
            print(f"\n-- row {r}: {s['title']} ({s['where']}) {s['start']:.2f}-{s['end']:.2f} --")
            cur = r
        print(f"{r:>2} {t:7.2f}  {name:<22} {txt}")


if __name__ == "__main__":
    raise SystemExit(main())
