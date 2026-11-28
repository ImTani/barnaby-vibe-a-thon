# Concept D's clock

`layout_d.py` lays out the production script (`video/ad/d/SCRIPT.md`, rows 1-17, with its firm edit and Revision 2) from the real
voice lines and writes the cue sheet everything else renders on: `video/ad/d/cues.json`, in the film's shape (the same
keys as rough cut 1's `video/ad/cues.json`), so the engine runs on it with `render.js --cues=video/ad/d/cues.json ...`.

## Run

```
runtime/voice/.venv/Scripts/python video/ad/d/audio/layout_d.py            # the whole timeline, printed
runtime/voice/.venv/Scripts/python video/ad/d/audio/layout_d.py --brief    # rows, hits, alignments, checks
```

It exits 1 if a check fails: two lines closer than 0.15 s, music under a line, a hit under a line, Barnaby answering
sooner than his beat, on-screen text shorter than its reading time, a hit off the grid, or a mark without its row's
prefix. Notes (not failures) list the director's fixed lengths that come in under the reading rule, and the
placeholder slots.

EP. 3's re-read offer ("That's three bikes handed back, the same steps each time. Shall I make it one?") was made
with the ad's ElevenLabs settings. So was "Four hundred, Martin?", for the post-credits scene Revision 2 cut. Its take
and record remain, unused:

```
runtime/voice/.venv/Scripts/python video/ad/d/audio/eleven_d.py render     # ~42 credits; takes on disk are skipped
PYTHONDONTWRITEBYTECODE=1 "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" video/ad/d/audio/eleven_d.py choose
```

## What it reads and writes

- Reads the ad's processed lines (`video/ad/audio/voice`), the film's takes of Theo's line
  (`video/v2/audio/voice/05_Theo.wav`) and "You can do that?" (`31_Martin.wav`), `eleven_d.json` (Barnaby's
  ElevenLabs lines) and any new takes in `video/ad/d/takes/`.
- Writes `voice/01_Theo.wav` and `voice/02_Theo.wav` (the film's take of Theo's line, from "Barnaby" to "kind" and
  from "Look"), `voice/17_Martin.wav` (the film's take, its room-tone tail cut), `voice/manifest.json` (every
  line's source, span, slot and placed time) and `voice/words.json` (word timings keyed by D's line numbers). The other lines are used in place.
- It writes no rough-cut-1 file. It imports `layout_ad`, `layout`, `voices_ad` and `subtitles_ad`.

## The firm edit

The director's "~3:00, firm edit" (SCRIPT.md) is laid in:

- Ad lines 4, 10, 11, 19 and 23 are cut.
- EP. 2's order card is answered by a silent click (`ep2_order_click`).
- In EP. 3 only Sofia's hand-back is held on screen. Kwame's and Jana's press and Listening are off screen:
  `cues.json -> talk` marks them `press_offscreen`, and there is no press sound. (Revision 2 puts them in panels,
  below.)
- Each episode's title slams over the cut to the desk and the first line's press and Listening (`ep<k>_desk` is
  `ep<k>_slam`). It holds its reading time, and the first words start under its last second.
- The System window opens just after Theo's bubble. Its figures count on through his next press and "Look after them
  for me.", over which the README and the quests come up.
- The proof holds 2.5 s after "Good idea.". To Be Continued runs its phrase and about 1 s of the held note.
- From the captures: EP. 3's fusion plays on the card before the click. "Can you?" is said aloud as his pointer
  reaches for it (`ep3_reach`), and the click (`ep3_fuse_click`) lands on HA! (`ep3_ha`). "Mm-hmm. Add it." and
  "Good idea." are spoken answers to a pending card: `cues.json -> talk` gives them kind `card_answer` (no turn, the
  pin stays), every other held line kind `request`. The proof opens on Martin's new question, "So. Who's got too much
  on this week?", reworded "Go on, then. Who's got too much this week?" (a fixed 2.1 s slot until
  `video/ad/d/takes/proof_ask_Martin.wav` exists). Its bubble (`proof_pin`)
  is the request pinned over the hour bars.
- Legibility first (the director's next pass): the title card, Next time and the evolution's second box hold their
  full reading times. The evolution grows after the reveal: the fanfare, then its last chord held (or repeated on the
  chip) from `evo_hold` to the cut. The scouter's chugs are 2 bars: quarters, then sixteenths into the squeal.

## Revision 2

The director, on the rough cut: give the animations their time.

- **The post-credits row is cut.** The ad ends on the end card (`end` = `end_out`). Its three lines and `post_`
  marks are gone.
- **EP. 3's hand-backs are three manga panels running at once.** The clocks are 10:41, 11:58 and 13:30
  (`cues.json -> overlays`, kind `panel`).
  - Sofia's hand-back is held in full in panel 1 (`ep3_panel1_in` is `ep3_slam`).
  - Kwame's and Jana's words follow 0.35 s after the line before. Their panels slash in 0.25 s before the words
    (`ep3_panel2_in`, `ep3_panel3_in`).
  - Each hand-back has its card and click (`ep3_hb<k>_card`, `ep3_hb<k>_click`).
  - The panels clear for the offer at `ep3_panels_out`, 0.4 s after the third click.
- **Holds:**
  - QUEST CLEARED is 6 beats (2.14 s); ALL QUESTS CLEARED is 2.4 s.
  - The two big clicks hold their pressed frame 0.4 s: `ep2_hold`, `ep4_hold`.
  - The spell card activates at `ep4_activated` and lands before `evo_in`.
  - The fused card holds after HA! from `ep3_fused_hold`, 1 s more before Tom's press.
- **The opening, one thing at a time.** Theo's card (`summon_card_theo`, his first bubble), then the System window
  (`summon_chime`), then Barnaby's card (`summon_card_barnaby`). They are about 0.9 s apart, so the cards are 1.8 s
  or more apart.
- **The scouter's punchline.** The caption sets up on the lock (`ep1_caption_in`). "UNDER TWO!" lands with the squeal
  (`ep1_punchline`) and holds about 1.7 s, the caption's reading time. Then QUEST CLEARED follows.

## Dropping in the new takes

Martin's new line in the proof has a fixed slot (as rough cut 1's `AD_SLOT`). Nothing after it is placed from the
take, so a new take moves nothing. It is a 2.1 s placeholder until this file exists:

- `video/ad/d/takes/proof_ask_Martin.wav`: "Go on, then. Who's got too much this week?"

Then run `layout_d.py` again. If a take is longer than its slot, a note says by how much.

## The marks

Every mark starts with its row's prefix:

| Row | Prefix | Row | Prefix | Row | Prefix |
|---|---|---|---|---|---|
| 1 Cold open | `cold_` | 7 EP. 2 Unlock | `ep2_` | 13 The proof | `proof_` |
| 2 The summoning | `summon_` | 8 Quest cleared | `qc2_` | 14 All quests cleared | `qc4_` |
| 3 The quest log | `quest_` | 9 EP. 3 Compose | `ep3_` | 15 Tuesday | `tue_` |
| 4 Title | `title_` | 10 Quest cleared | `qc3_` | 16 Next time | `next_` |
| 5 EP. 1 Ask | `ep1_` | 11 EP. 4 Build | `ep4_` | 17 End card | `end_` |
| 6 Quest cleared | `qc1_` | 12 The evolution | `evo_` | | |

- **Overlays.** Every title card, reference overlay, README shot and QUEST CLEARED insert has `<name>_in` and
  `<name>_out`. Examples: `cold_title`, `summon_system`, `quest_readme`, `quest_window`, `title`, `ep1_title`,
  `ep1_scouter`, `ep1_caption`, `qc1`, `ep2_box`, `ep3_fusion`, `ep4_spell`, `ep4_caption`, `evo_box1`, `evo_box2`,
  `proof_caption`, `tue_freeze`, `tue_arrow`, `next`, `end`. `cues.json -> overlays` has each one's text, its brass
  phrase, and its reading time.
- **Clicks.** `ep2_key_click`, `ep2_order_click` (silent, on "Order them", after `ep2_order_hand` and
  `ep2_order_hover`), `ep3_hb1_click` to `ep3_hb3_click`, `ep3_fuse_click` (the card offering to fuse the steps, on
  HA!), `ep3_tom_click`, `ep4_soon_click`, `ep4_add_click` ("Yes, add it"). The
  reassign is answered by Martin's held "Good idea.", so its mark is `proof_reassign_yes`: the card turns to "You said
  yes".
- **The evolution.** `evo_in` (box 1 and the intro), `evo_flicker`, `evo_faster`, `evo_flash`, `evo_reveal` (the band
  joins), `evo_fanfare` (box 2), `evo_out`.
- **Musical hits** are also marks: `cold_fill`, `cold_slam`, `summon_chime`, `quest_chime`, `title_slam`,
  `ep1_slam` to `ep4_slam`, `ep1_scouter`, `ep1_squeal`, `qc1_chime` to `qc4_chime`, `ep2_blip`, `ep2_fanfare`,
  `ep3_fu`, `ep3_sion`, `ep3_ha`, `ep4_swell` (the stab sits on `ep4_add_click`), `tue_tbc`, `tue_freeze` (the
  harmonics), `next_chime`. `cues.json -> hits` lists each with its bar and beat.
- **Helper names.** The film's machinery keeps its own names: `talk<n>` (the press), `talk<n>_up` (the release),
  `bubble<n>`. Here n is D's line number (1-26, in script order; `cues.json -> voice` has each line's `key`, and the
  ad or film line it comes from).

## The music grid

E minor at 168 BPM (a beat is 0.357 s, a bar 1.429 s). Bar 0 is the cold open's drum fill, at 0.30 s. The band
plays only between lines; a chime's tail is faded before the next line. A musical moment's first hit after a line
goes to the nearest beat (the wordless gap moves by about 0.15 s, never below its minimum). Inside a moment, the
sound sketch's lengths hold (`.demo/review/ad/concepts/d-mix/sound/CUES.md`). A title slam lands on a bar line when
the hold before it grows by no more than 0.4 s to reach it, else on the next beat. `cues.json -> grid.aligned` lists
every move. To Be Continued runs in free time from its swell. Its parts keep the sketch's offsets.
