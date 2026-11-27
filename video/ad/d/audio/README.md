# Concept D's clock

`layout_d.py` lays out the production script (`video/ad/d/SCRIPT.md`, rows 1-18) from the real voice lines and writes
the cue sheet everything else renders on: `video/ad/d/cues.json`, in the film's shape (the same keys as rough cut 1's
`video/ad/cues.json`), so the engine runs on it with `render.js --cues=video/ad/d/cues.json ...`.

## Run

```
runtime/voice/.venv/Scripts/python video/ad/d/audio/layout_d.py            # the whole timeline, printed
runtime/voice/.venv/Scripts/python video/ad/d/audio/layout_d.py --brief    # rows, hits, alignments, checks
```

It exits 1 if a check fails: two lines closer than 0.15 s, music under a line, a hit under a line, Barnaby answering
sooner than his beat, on-screen text shorter than its reading time, a hit off the grid, or a mark without its row's
prefix. Notes (not failures) list the director's fixed lengths that come in under the reading rule, and the
placeholder slots.

Barnaby's post-credits line ("Four hundred, Martin?") was made with the ad's ElevenLabs settings:

```
runtime/voice/.venv/Scripts/python video/ad/d/audio/eleven_d.py render     # ~42 credits; takes on disk are skipped
PYTHONDONTWRITEBYTECODE=1 "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" video/ad/d/audio/eleven_d.py choose
```

## What it reads and writes

- Reads the ad's processed lines (`video/ad/audio/voice`), the film's take of "You can do that?"
  (`video/v2/audio/voice/31_Martin.wav`), `eleven_d.json` and any new takes in `video/ad/d/takes/`.
- Writes `voice/01_Theo.wav` and `voice/02_Theo.wav` (ad line 1 split at its sentence gap), `voice/21_Martin.wav` (the
  film's take, its room-tone tail cut), `voice/manifest.json` (every line's source, span, slot and placed time) and
  `voice/words.json` (word timings keyed by D's line numbers). The other lines are used in place.
- It writes no rough-cut-1 file. It imports `layout_ad`, `layout`, `voices_ad` and `subtitles_ad`.

## Dropping in the new takes

The three post-credits lines have fixed slots (as rough cut 1's `AD_SLOT`). Nothing after them is placed from the
take, so a new take moves nothing. Barnaby's slot (1.8 s) was sized from the ElevenLabs take (1.70 s of speech). Martin's
two are placeholders (2.4 s and 1.4 s) until these files exist:

- `video/ad/d/takes/post_order_Martin.wav`: "Barnaby. Order four hundred brake pads."
- `video/ad/d/takes/post_checking_Martin.wav`: "...Just checking."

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
| 6 Quest cleared | `qc1_` | 12 The evolution | `evo_` | 18 Post-credits | `post_` |

- **Overlays.** Every title card, reference overlay, README shot and QUEST CLEARED insert has `<name>_in` and
  `<name>_out`. Examples: `cold_title`, `summon_system`, `quest_readme`, `quest_window`, `title`, `ep1_title`,
  `ep1_scouter`, `ep1_caption`, `qc1`, `ep2_box`, `ep3_fusion`, `ep4_spell`, `ep4_caption`, `evo_box1`, `evo_box2`,
  `proof_caption`, `tue_freeze`, `tue_arrow`, `next`, `end`. `cues.json -> overlays` has each one's text, its brass
  phrase, and its reading time.
- **Clicks.** `ep2_key_click`, `ep3_hb1_click` to `ep3_hb3_click`, `ep3_fuse_click` (the card offering to fuse the
  steps, on "Can you?"), `ep3_tom_click`, `ep4_soon_click`, `ep4_add_click` ("Yes, add it"), `post_click` (Not now).
  The order card and the reassign are answered by Martin's held "Yes." and "Good idea." (the script's voice
  approvals), so their marks are `ep2_order_yes` and `proof_reassign_yes`: the card turns to "You said yes".
- **The evolution.** `evo_in` (box 1 and the intro), `evo_flicker`, `evo_faster`, `evo_flash`, `evo_reveal` (the band
  joins), `evo_fanfare` (box 2), `evo_out`.
- **Musical hits** are also marks: `cold_fill`, `cold_slam`, `summon_chime`, `quest_chime`, `title_slam`,
  `ep1_slam` to `ep4_slam`, `ep1_scouter`, `ep1_squeal`, `qc1_chime` to `qc4_chime`, `ep2_blip`, `ep2_fanfare`,
  `ep3_fu`, `ep3_sion`, `ep3_ha`, `ep4_swell` (the stab sits on `ep4_add_click`), `tue_tbc`, `tue_freeze` (the
  harmonics), `next_chime`. `cues.json -> hits` lists each with its bar and beat.
- **Helper names.** The film's machinery keeps its own names: `talk<n>` (the press), `talk<n>_up` (the release),
  `bubble<n>`. Here n is D's line number (1-33, in script order; `cues.json -> voice` has each line's `key`, and the
  ad or film line it comes from).

## The music grid

E minor at 168 BPM (a beat is 0.357 s, a bar 1.429 s). Bar 0 is the cold open's drum fill, at 0.30 s. The band
plays only between lines. A musical moment's first hit after a line goes to the nearest beat (the wordless gap moves
by about 0.15 s, never below its minimum). Inside a moment, the sound sketch's lengths hold
(`.demo/review/ad/concepts/d-mix/sound/CUES.md`). Title slams land on bar lines: the wordless hold before them grows
by whole beats. `cues.json -> grid.aligned` lists every move. To Be Continued runs in free time from its swell. Its
parts keep the sketch's offsets.
