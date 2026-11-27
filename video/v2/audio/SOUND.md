# Barnaby: the soundtrack

`video/v2/audio/soundtrack.wav` (48 kHz stereo, the cue sheet's length: 442.59 s for the v5 clock of 27 Nov, with
the real cast's takes, Barnaby as the ElevenLabs takes, Martin's line 55 as a temporary Kokoro read, and the 9 s end
card) and its stems `music.wav` + `sfx.wav` + `voice.wav`, which sum to it; `sfx.wav` is `effects.wav` +
`ambience.wav` (kept whole because the DubMate backing is music + sfx). The film's `render.js mux` reads
`soundtrack.wav`. All wav files are gitignored; this file and the scripts are the record.

```
runtime/audio/.venv/Scripts/python video/v2/audio/score_v2.py     # music (VSTs) + foley + voices -> mix and master
runtime/audio/.venv/Scripts/python video/v2/audio/check.py --sound-md --levels   # measure; rewrite the tables below
runtime/audio/.venv/Scripts/python video/v2/audio/foley.py     # every one-shot alone -> .cache/audio/foley_reel.wav
runtime/audio/.venv/Scripts/python video/v2/audio/retake.py    # a new take in takes/ (line 55) -> clock, captions, mix
node video/v2/audio/holo_ticks.js    # v5: the holograms' build timelines at the clock's spans (then layout.py)
node video/v2/audio/pen_strokes.js   # v5: where Synapse's pen touches the paper, measured on the sheet (then layout.py)
```

- `score_v2.py`: the music (Ample Guitar M Lite II, MODO BASS 2, Valhalla VintageVerb as a send, hosted by DawDreamer;
  renders cached under `.cache/audio/music/`), the voices (`voice/manifest.json`; recorded takes come in through
  `video/audio/voices.py --takes`), ducking, and the master.
- `foley.py`: every effect and ambience bed, from the Ableton Live 12 Suite Core Library. The samples are read in place
  and never copied into the repo (licensed for productions, not redistribution); their 48 kHz conversions are cached as
  `.npy` under the gitignored `.cache/audio/samples/`.
- `check.py`: loudness, true peak, loudness range, cue timing, dialogue clearance, the loudness over time where the
  critique found dead air, excerpts at the key moments.
- `retake.py`: drops a recorded take in and rebuilds what hangs on it (see "Line 55" below).

## v5: the sound pass (the v5 clock, 442.59 s)

The clock is `.demo/review/v4_fix/V5_PLAN.md` laid out in `layout.py` (pacing first: +126.05 s on v4). The lines keep
their takes, their chain and their levels. What changed:

- **The keyboards, one sound per keystroke.** The director (v4): "the sound of the typing, I don't think it's really
  nice. It doesn't quite sit on the keystrokes." Every typed character now has its own time (`cues.json -> keys`, from
  `typist.py`'s human typing: a developer's speed, uneven by finger travel and bigram, bursts inside words, plans at
  spaces, checks at symbols, a hesitation before the port) and its own sound on that time (`foley.keystrokes()`): the
  bottom-out's transient is the key's time, the frame the letter appears on. Each key has the cap bottoming out on the
  frame (the case's hollow), the cap's plastic edge, and its return a finger's hold later (75-120 ms; rolled keys come
  up as the next goes down):
  - **the shop's worn 2009 board** (Thursday; Theo's Ctrl+W closes too): a hollow, clacky membrane board, a rubber
    dome under each key, a loose cap rattling on about a third of them, the space bar's stabiliser wire;
  - **Theo's own board in Lisbon**: rounder and damped, a crisp small cap, the tactile bump just before each key
    lands, quiet returns, no rattle;
  - letters, the space bar, Tab, Shift and Ctrl each sound like themselves (wider keys lower and longer; Shift goes
    down before the character it shifts and comes up just after); each key's pitch, level and place (pan across the
    board, +-0.14) varies, and a key struck on the heels of another is a touch lighter;
  - Theo holding Space to talk (lines 5 and 7 on Thursday, 46 and 48 in Lisbon) is the space bar down 0.72 s before
    his first word and up after his last (`space_press`, `space_release`).
- **Clicks clearly audible.** Every pointer press (the nine tabs, the close box, the double-click, every
  `mouse_click`) and every talk press and release (Martin's and, new, Priya's "Hold to talk") is 4 dB louder than v4
  with +2 dB at 3.2 kHz, so it reads on a laptop's speakers (`foley.CLICK_UP_DB`, `CLICK_PRESENCE_DB`).
- **The talk beat is heard.** Each held line's press now comes 0.72 s before the first word Barnaby hears (line 9:
  0.6 s, the gap the take leaves after "Right."), so the press, the listening and the words are three moments.
- **Synapse's pen only while it draws.** The director heard a drawing sound before the drawing (~3:30 in v4). Each
  rule-19 landing is sized to the comp's own natural durations (C4's measure, `natural.json`), and the pen sounds only
  on its strokes, never in its flights. Phase B measured the strokes on the sheet itself (`pen_strokes.js`: each part
  rendered at 400-1200 steps, the pen down where it is drawn without its in-the-air shadow) and the pen's sound sits
  on them (`cues.json -> writing -> pen_down`, 14-18 strokes a note): the cloud scallop by scallop (the two keys' clouds
  with the hop between), the leader, the mark, every word with the lift at each word space, the signature in one
  run; nothing once the time is stamped; the stamp's thump on the time landing. The Compose passage is one long steady line
  as the loop pulls taut, then "Hand back a bike" lettered. The Workload room's inking has no pen (the comp inks it
  without one): the tracing paper lifting away is a soft paper swell, then the NEW sticker's soft bell.
- **Martin leaves, Theo takes the chair** (decision 1): after "It's the one with the spanner." Martin's chair scrapes
  back over the boards, his footsteps go away towards the workshop door, softer and darker, and line 55 comes half
  over his shoulder (0.4 distance, panned left, away from Theo); no answer; the radio clicks off and the shutter comes
  down over the photo. In scene 2 Theo's headphones go down on the desk (the cups, the band's tick, the cable) and his
  chair takes his weight before the push into the screen.
- **The holograms build on the comps' own timelines** (C3's `COMP.timeline` at the clock's spans, asked by
  `holo_ticks.js` into `holo_ticks.json`): each file of the code read is a fine patter, the swept air rises to the
  last landing, and one soft tick lands with each route (Thursday's 23 across Theo's line, 8.76 s; Quorum's 13 over
  5.0 s; the render box's 28 over 3.0 s), all kept under the words.
- **Theo's screens snap off** (decision 7): a faint relay tick each, the left monitor, the right, the laptop a beat
  later; Martin's 2009 LCD keeps its slow fade (no sound).
- **Every line clear of the music.** The re-laid clock moves the bar grid against the lines, so a guard
  (`score_v2.clear_ducks()`) dips the music under any line it would stand less than 16 dB under, as far as it takes
  and at most 9 dB: Theo's "And the render box?" (8.6 dB: the Lisbon strums), "Kwame's." and "And Jana's." (9 dB;
  the hand-back's steps and chimes are the rest of what sits under them), "Barnaby - new job" (2.4 dB) and five lines
  under 1 dB.
- **Phase B sync (the scenes rebuilt on this clock).** `render.js clicks`: all 42 pointer presses and talk releases
  sit within 0.02 s of their cues (Priya's New conversation and What he can do, Theo's two Lisbon clicks included);
  `render.js keys`: the 133 keys the screens type are the 133 the keyboards sound; the scenes build the holograms
  over the spans the ticks were measured at; `render.js lint 0 442.59 --kinds=foley,keys`: clean. The corrected
  word timings of the held lines (d980706) moved no mark.
- Unchanged: the lull's beds, the rain's lift through the handover, the hand-back chimes on the laps, the stamps, the
  Build's ticks and pencil, the one-word ducks, the end card's re-struck chord; the two syncs (the click on "fussy", the
  lift on the tab change) and the build 8 bars into the lift.

New designs in `foley.py`:

| cue | design | Core Library sources |
|---|---|---|
| `typing` (every keystroke) | key_sound(), keystrokes() | Perc Plastic 1 and E-Perc Buttoned (the bodies), Gadget LDre (17 small plastic clicks: caps and returns), Perc Hit Soft (the dome), Perc Hit Rattle (the stabiliser, a worn cap) |
| `space_press`, `space_release` | space_hold() | the same |
| `chair_scrape` | chair_scrape() | Guiro C78 Long, Perc Wood Scratch, Wood Rough Low, Perc Hit Soft, FX Squeak |
| `footsteps` (away) | footsteps(away=True) | as v4's footsteps |
| `headphones` | headphones() | Perc Hit Soft, Perc Plastic 2, Paper LDre |
| `paper` | paper_lift() | Paper LDre |
| `panel_off` | panel_off() | Click Vinyl |
| `pen` (v5 gestures) | pen(mode) | Paper LDre |
| `shimmer` (v5, the comps' timelines) | shimmer(files_at=, ticks_at=, extracted=) | Riser White Noise, Grainy Electric Shield, Perc Ping |

Gone: the v4 keyboard on the upright piano's key-bed clacks (`old_keys()`, `keystroke()`) and v2.3's `typing()`.

The mix (measured below, `check.py --sound-md --levels`):

| | v4 | v5 |
|---|---|---|
| integrated loudness | -16.0 LUFS | -16.0 LUFS (pyloudnorm -16.06) |
| true peak | -1.8 dBTP | -1.8 dBTP |
| loudness range | 12.0 LU (-26.6 to -14.6) | 12.3 LU (-26.6 to -14.3) |
| dialogue over everything under it | min 13.5 dB (line 22), median 19.8 dB | min 14.7 dB (line 21, "Kwame's."), median 19.3 dB |
| keystrokes on their letters | one cue per field | 133 of 133 scheduled keys heard; median 2 ms, max 17 ms from the key's time to its sound; 118 within 10 ms |
| clicks (peaks, effects stem) | mouse_click -10.7, tab -13.9, dblclick -10.6, talk press -13.6 dBFS | -5.4, -8.6, -5.3, -8.2 dBFS (+5.3 dB) |
| effects on their cues | 142 one-shots, median 2 ms, max 30 ms | 157 one-shots, median 2 ms, max 30 ms |
| before the first words | line 55 at 2.6 s: beds -32.8 LUFS, the words 19.3 LU above | line 1 at 16.0 s: -28.1 LUFS over the 3 s before (the hunt's tabs and the walk-in), the words 13.8 LU above |

check.py says CHECK, as for v4: the loudness range is over its 11 LU guide (the wordless beats the director asked
for: the handover, the lull's dusk, the Build's gap), and the Kwame's clunk (189.45 s) reads as masked because it
falls in the ring of lap 1's third chime (0.49 s earlier): it is there and on time, the rise detector can't separate
it. The hologram builds' first sounds come 0.35-0.53 s after their cues by design: the first file each comp reads.

## v4: the sound pass (the v4 clock, 316.54 s)

The clock is `.demo/review/v3_fix/FIX_PLAN.md` and its proposals laid out in `layout.py`. The lines keep their takes,
their chain and their levels. What changed:

- **Scene 1 is staged by sound with Martin at the PC** (proposal 1; `score_v2.offscreen()` finds the lines by their
  words): his "where's the parts list" is close, over his shoulder; Theo answers from across the room while he packs
  (distance 0.45, panned right); line 55 comes from the doorway behind the camera, which is Martin's eyes (0.4, v3
  0.85). Under it:
  - Martin's footsteps on the boards as the camera walks in (from 6.2 s);
  - his chair as he sits (9.7 s) and as he gets up (23.6 s);
  - parcel tape torn off a roll off-screen right (18.9 s);
  - Theo's chair as he sits (33.9 s).
- **Scene 2, Theo's way in:**
  - the shop mouse's double-click on the Barnaby icon (its two clicks 0.16 s apart, as the pointer presses);
  - the bell on the app's first paint;
  - a click on "Connect a system", 1.3 s of the old keyboard, the Tab key, then Connect;
  - the hologram builds under a rising scan shimmer with 23 soft ticks, one per endpoint, as Theo starts "Right.
    Barnaby..." (the lead's re-time: his line starts as the shop builds);
  - the six read-only endpoints turn white on six glass tones up the D pentatonic (D6 E6 F#6 A6 B6 D7).
  - Gone: the stamp (no Rev A in Theo's world), the key tap (no key drop) and the "six light up" pops.
- **The handover beat after "Noted.":**
  - the handover's music resolves on "Noted." and its last D rings through Theo's three clicks (the sun: the light
    theme; the window restored into its slot; the close);
  - the rain comes up 3 dB from his first click (v3: from the key) and carries the mug, the lamp-off and the
    time-lapse;
  - no music from the mug to Monday's walk.
- **Scenes 3-4:** every click on the shop PC is the shop mouse (the pinned bell, "Give him the key", Purchase Orders).
  Each change Synapse draws on Martin's plan (FIX_PLAN rule 19) gets Synapse's pen while the note writes and the dry
  stamp as the signature and time finish: B here, C and D in scene 5, E and F in scene 6.
- **Scene 5:**
  - The hand-back figure (D F# A D on the celeste) sits on the laps' own marks, on the score's beat: quarters, eighths,
    then triplets. The third lap runs under "And Jana's.", so Barnaby's steps and the chimes step back 6 dB wherever
    they fall inside a line (`foley.UNDER_WORDS`).
  - The time-lapse after "Give me a moment." is the `timelapse` swell (3.3 s) with Synapse's pen drawing the passage.
  - The four notes sound as one chord when the shortcut is made, and once more on Tom's one step.
- **Scene 6, the lull** (proposal 5b, L1):
  - The montage resolves on D under "...marked ready." and rings over the cut. The empty desk has no music.
  - The workshop comes up 6 dB with the tools going (he's back at the bikes), and a wheel spins down.
  - Through the dissolve to dusk: the `timelapse` swell, the workshop thinning to room tone (-4 dB, no tools), then the
    chair and a breath as he sits.
  - The music comes back on the bar before the lamp.
- **The Build:**
  - Six celeste ticks for the app's six steps (D F# A D F# rising; the sixth, every check passing, is the four notes
    together).
  - Barnaby's pencil on the tracing paper (graphite strokes from the wood scratch, low-passed) for reading, writing
    and the gauges.
  - Gone: the PASSED stamp and the typing under the code line.
- **The end card is 9 s:** the re-struck Dadd9's picking slows a beat sooner and ends on the 9th at the same place in
  the fade.
- **One-word answers:** the v4 clock moved the bar grid against the lines, so a strum or a bass note could land under
  "Yes." or "Show-off.". Under every line shorter than 1.3 s the music dips a further 4 dB (`score_v2.short_ducks()`).
- **No Windows system sounds:** every click is the shop's old mouse, or Theo's own mouse in Lisbon.
- **Every press in the film has its click** (`node video/v2/film/render.js clicks` lists them; `render.js lint` checks
  each has a click-like cue within 0.08 s). Martin's "Hold to talk" (lines 9, 11, 13, 17, 18, 28, 31, 34 and 38,
  pressed at the line's onset and let go at its end, as the scenes' `P.talk` does) is the shop mouse's button held:
  a soft press (the latch alone) and a lighter release (`talk_press`, `talk_release`). Priya clicks the shop mouse;
  Theo's Lisbon clicks are his modern mouse; Space held to talk (Theo, Priya) has no sound.

New designs in `foley.py`:

| cue | design | Core Library sources |
|---|---|---|
| `footsteps` | footsteps() | Wood Under The Rug, Wood Clog Medium, Perc Hit Soft, Wood Rough Low |
| `tape` | tape() | Guiro C78 Long, Vinyl Dirt 1, Clap Tear |
| `typing` (scene 2) | old_keys() | Upright Home Piano Keys Clacking Noises (key-bed clacks), Perc Plastic 1 and 2, Wood Prod Soft |
| `keystroke` | keystroke() | the same |
| `dblclick` | dblclick() | the shop mouse (Wood Insert Cassette, Click Vinyl) |
| `talk_press`, `talk_release` | mouse_hold() | the shop mouse's latch, its click coming up |
| `shimmer` | shimmer() | Riser White Noise, Grainy Electric Shield, Perc Ping |
| `lit` | lit() | Perc Glass Low |
| `pencil` | pencil() | Perc Wood Scratch, Paper LDre |
| `pen` | pen() | Paper LDre |
| `tick` | tick() | Celeste C6 |

The samples are read in place and never copied into the repo; a long recording (the piano's key noises) is read only
in the stretches the design uses.

The mix (measured below, `check.py --sound-md --levels`):

| | v3 | v4 |
|---|---|---|
| integrated loudness | -16.0 LUFS | -16.0 LUFS (pyloudnorm -16.07) |
| true peak | -1.8 dBTP | -1.8 dBTP |
| loudness range | 10.8 LU (-25.3 to -14.5) | 12.0 LU (-26.6 to -14.6) |
| dialogue over everything under it | min 12.9 dB, median 18.3 dB | min 13.5 dB (line 22, "And Jana's."), median 19.8 dB |
| the beds before line 55 | -32.6 LUFS | -32.8 LUFS; the first words 19.3 LU above them |
| effects on their cues | | 142 one-shots, median 2 ms, max 30 ms |

The range is wider because v4 adds two quiet wordless beats the director asked for: Theo's handover after "Noted."
(the rain and three clicks, -28 to -31 LUFS short-term) and the lull's dusk (-26 to -29). Every foley and UI category
stays under the dialogue's typical momentary level (foley -8.4 LU, UI -4.1, worlds -5.3; the bell -1.9 as in v3).

## v3: the sound pass (the v3 clock, 305.05 s)

The clock is locked (`cues.json`, `layout.py`) and nothing here moves a cue. The 54 recorded lines keep their takes,
their chain and their levels: the match EQ below is fitted on the takes alone, and its deltas and the compression (3.4
dB median) are what v2.4 measured. What changed, from the critique (`.demo/review/critique/CRITIQUE.md` §3.6, fix 6) and
`.demo/review/film_v3/PLAN.md` §5:

- **The beds come up where nobody speaks.** `score_v2.wordless()` marks every stretch of 2.5 s or more between one
  line's speech and the next. There, in scenes 1-2, the rain, the PC fan, the radio and the back office's room tone come
  up 10 dB (`foley.BED_LIFT`): from 0.35 s after a line, over 1.5 s, and down again by 0.45 s into the next line, so a bed
  never dips ahead of the words. Under the words they sit where v2.4 put them, ducked 4 dB. They come up with the picture
  (0.8 s from 0, not over the cue's 3 s). Before line 55 they measure -32.6 LUFS over the 3 s (momentary -31 to -33).
  The opening's other wordless stretches sit at -30 to -34 LUFS short-term: the tabs, the photo and the calendar, the
  tab closes before the bell.
- **The rain carries the lamp-off.** The rain comes up 3 dB more from the key to Monday (momentary -28 LUFS from 64 to
  68 s). There is still no music from the key (63.28) until Monday's walk (69.73).
- **The music comes up 5 dB in the wordless stretches** (`MUSIC_LIFT`; from 0.35 s after a line, over 1.2 s, and down
  0.1 s before the next). That covers the Build's 10 s gap (now -20 to -22 LUFS short-term), the lift on the tab change,
  the Lisbon arrival, the titles and the end card. Under the words the music ducks as in v2.4.
- **The end card re-strikes the final chord.** The card is 10 s and the music's fade runs 8.5 s (295.55 → 304.05):
  - The final Dadd9 is struck again as the card comes up: a slow roll, 0.45 s a string, at velocity 56-58 (the final
    chord's is 74).
  - It is then picked on the way the score's soft picking is, thumb and finger on the beat, slowing, and ends on the 9th
    (E5, the bell's E). One strike dies in about 5 s on this guitar (6 dB a second), so the picking carries the chord
    across the fade.
  - The fade holds, then falls (a cosine of u²: -1.4 dB halfway, -8 dB at three quarters). The card measures -22 to
    -27 LUFS short-term until 303 s (it measured -35 to -41 in v2).
- **The titles valley is filled.** Between the bell's chord and "Even the old ones." a few of the chord's notes are
  picked on the beat: the stretch that fell to -31 is now -22 to -24. The roll under "Even the old ones." is a little
  fuller and slower.
- **Strums at the cuts.** The strums that ring over the cuts into Tuesday and into the night are at velocity 64 (v2:
  58); the held Asus4 at the cut to the shop at night is at 48 (v2: 42).
- **The stamp** (`foley.stamp`): a dry rubber stamp on the drawing, for each revision row (Rev A-F) and the PASSED stamp.
  - **Layers:** the rubber face on the paper (a flat slap), the handle's weight (a felted hit), the desk under the sheet
    (a dull wood knock) and a 25 ms grain of paper.
  - **Length:** 0.15 s (PASSED: 0.2 s, a bigger stamp, lower), so a stamp 0.1 s before Barnaby's line (Rev A, Rev E)
    never covers its first syllable.
  - **Level:** momentary -25 to -28 LUFS in the effects stem, 10-13 LU under the dialogue's typical -15.2.
  - **The PASSED label:** the canonical run passes **23** checks, so the stamp is "23 PASSED". The cue sheet's label
    still says 24; the label is the locked file's text, not a sound.
- **The Build's four steps tick:** one short celeste note each, the hand-back figure D5 F#5 A5 D6 (chord tones of the
  build's Bm and Bm/A bars), at momentary -23 to -26 LUFS.
- **The new clicks use the existing designs:** the shortcut (136.56), the reassign key (208.97), the tap on Reports
  (156.46) and Theo's 3.5 s of typing.
- **The syncs:** `score_v2.py` asserts that the lift lands on the tab change (195.73, +0.00 s) and, new, that the click
  lands on "fussy" (194.23, the end of the word, 193.97-194.23).
- **The mix** (measured below):
  - **Loudness:** I -16.0 LUFS, true peak -1.8 dBTP, loudness range 10.8 LU (v2.4: 14.6). The range's low end (-25.3)
    is the opening's beds: about 22 s of the film sit at -30 to -34 LUFS short-term by design.
  - **The first words:** about 19 LU above the beds (v2: about 25 LU over near-silence).
  - **Dialogue:** at least 12.9 dB clear ("Fussy." 16.0 dB).
  - **Dialogue level:** the master re-normalises to -16 LUFS, and the opening's beds now count (in v2 they sat below
    the gate), so the master gain is up slightly. The voice stem reads -14.9 LUFS (v2.4: -15.3): every line is 0.4 dB
    hotter and still sits at the same level against the others.

### Line 55: the director's take

Line 55 ("And when you're in Lisbon... who looks after all this, then?", Martin; v5: at his exit, 26.14 s, after "It's
the one with the spanner.", his chair and a few steps; v3 and v4 played it at 2.6 s) is a Kokoro read until the
director's take lands. Its onset is pinned (`marks.martin_exit`) and it owns a fixed slot (`layout.L55_SLOT`, 4.4 s):
the radio's click and the cut to the photo hang on the slot, not on the line, so a take of any length moves nothing
else (a take longer than the slot plays over the radio's click and, past 5.4 s, into the photo; `layout.py` says so). Only recorded takes get a speaker's mic chain (`score_v2.is_take`):
- **The Kokoro read** gets the shared chain: HP 75 Hz, the de-esser, the compressor, the same loudness as every line,
  and the off-screen high-cut and farther room. It gets no Supertone Clear and no match EQ.
- **The take** gets Martin's whole chain with no edit: Supertone Clear at Ambience -60 dB, then Martin's match EQ, which
  it joins (his curve is then fitted on 19 takes, not 18), and the rest as above.

To drop the take in:

```
# save the take as video/v2/audio/takes/55_Martin.wav (same mic and room as his other takes), then:
runtime/audio/.venv/Scripts/python video/v2/audio/retake.py
node video/v2/film/render.js mux --name=barnaby_v5
```

`retake.py` runs, in order and each in its own venv, and stops at the first failure:
1. `voices.py --only none` copies the take over the placeholder;
2. `layout.py` re-lays the clock. Line 55 stays pinned by its speech onset and its slot is fixed, so nothing else
   moves;
3. `voices.py --only none` again, for the manifest's times;
4. `subtitles.py` writes the captions;
5. `score_v2.py` makes the mix;
6. `check.py --sound-md --levels` measures it and rewrites these tables.

## v2.4: the real cast in one room (review cut 3)

Martin, Theo and Priya are now real people, each recorded on a different mic; Barnaby is ElevenLabs. The director's
notes: there is noise, especially on Martin's lines; run a simple vocal chain (EQ, compression); make everyone sound
cohesive, matched to Barnaby; the beds are still a little loud; the tool clinks are overused. Every line now goes
through one chain in `score_v2.py`'s voice stage, so any re-run applies it:

1. **High-pass at 75 Hz** (as before).
2. **Supertone Clear** (`X:\VST Plugins\VST3\Clear.vst3`, AI noise reduction) runs headless in DawDreamer on the
   recorded takes. It loads in about 20 s with no UI and no licence prompt. Settings: Ambience at -60 dB on Martin's
   takes. His mic's noise floor was about -62 dBFS; between words it now measures about -88 dB (median over 18 takes)
   while the words keep their level (the 95th-percentile 10 ms frame is the same before and after). Theo's and Priya's takes get a light clean (Ambience
   -20.7 dB). Voice and Voice Reverb stay at 0 dB. The plugin adds about 36 ms of latency; it is measured on each take by
   cross-correlation and removed. The cleaned takes are cached in `.cache/audio/voice_chain/`, keyed by the take's
   bytes and the setting. Barnaby is the reference and is not cleaned.
3. **Match EQ to Barnaby.** For each speaker, the long-term average spectrum over the voiced frames of all their lines,
   in 1/3-octave bands. The correction is Barnaby's spectrum minus the speaker's, then:
   - level-matched over 150 Hz (or 1.25x the speaker's pitch, if higher) to 6 kHz;
   - smoothed across neighbouring bands;
   - held to +-6 dB;
   - eased to 0 dB below the speaker's own median pitch (Martin ~117 Hz, Theo ~121 Hz, Priya ~207 Hz; Barnaby ~143
     Hz) and above 12 kHz. Priya's voice has nothing below its pitch to match, so it gets no low boost.

   It is applied as a linear-phase FIR. The deltas (dB):

   | speaker | 100 | 125 | 160 | 200 | 400 | 630 | 800 | 1k | 2k | 3.15k | 5k | 8k | 10k | 12.5k |
   |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
   | Martin | +1.8 | +6.0 | +6.0 | +2.1 | +1.1 | -2.0 | -3.4 | -2.7 | +0.5 | +1.1 | -1.5 | -1.6 | -2.7 | -4.7 |
   | Theo | -0.2 | +0.1 | +1.7 | +1.5 | +1.6 | -1.8 | -2.8 | -1.9 | +1.7 | -1.7 | -1.3 | -2.8 | -4.2 | -4.4 |
   | Priya | 0 | 0 | 0 | +4.9 | +1.7 | -4.5 | -6.0 | -3.4 | -0.1 | +2.6 | +3.0 | +0.4 | +0.2 | -1.3 |

   How far each speaker's spectrum sits from Barnaby's, from 150 Hz (Priya: 259 Hz) to 10 kHz, as the RMS of the
   per-band differences (largest band in brackets), whole chain against Barnaby through the same de-esser and
   compressor: Martin 2.5 dB (7.0) before, 1.1 dB (1.9) after; Theo 2.3 dB (4.2) before, 1.1 dB (2.6) after; Priya
   3.5 dB (8.1) before, 1.6 dB (3.5) after.
4. **De-esser, 5-9 kHz,** split band. A zero-phase FIR band plus the rest add back to the line exactly. The band comes
   down only on the sibilants: where it runs above its own 92nd percentile in the line's voiced frames, or comes within
   3 dB of the whole voice (an "s" dominating). The cut is 0.6 dB per dB over, at most 6 dB, with 2 ms attack and 60 ms
   release. It cuts more than 3 dB on 3-7 % of the voiced time.
5. **Compressor:** 2.5:1, RMS detection, 15 ms attack, 150 ms release, a 6 dB soft knee. The threshold is set per line
   so the louder words (the 90th percentile of the voiced envelope) see about 3 dB of gain reduction. On the final sheet
   the median is 3.4 dB, the range 3.0-5.0 dB. Barnaby goes through the de-esser and the compressor too.
6. **The same loudness for every line** (BS.1770, gated, as before). Then **one short room for all four voices**: a
   0.28 s room (HP 250 Hz, LP 6.5 kHz, 4 ms predelay) at a low send, so they sit in one space. The off-screen lines keep
   their treatment: Martin from the workshop in scene 1 and the two goodnights get a high-cut and the farther 0.55 s room.

- **Beds 4-6 dB lower.** Every bed is down 4.4 dB from v2.3. The rain and the PC fan (the opening) are down 6 dB. The
  workshop beds are now levelled by their room tone alone, 3 dB under its v2.3 share; most of their drop comes from the
  thinned clinks. Short-term max against the dialogue (the levels table below), v2.3 then now:

  | bed | v2.3 | now |
  |---|---|---|
  | rain | -19.0 LU | -25.9 LU |
  | fan | -23.7 LU | -30.7 LU |
  | radio | -29.8 LU | -35.0 LU |
  | back-office room tone | -24.6 LU | -29.8 LU |
  | workshop | -14.5 LU | -24.4 LU |
  | Tuesday | -15.8 LU | -26.3 LU |
  | Lisbon street | -17.2 LU | -23.9 LU |
  | Lisbon at night | -20.4 LU | -23.7 LU |

  The night street's short-term max is only 3.3 LU lower. Its integrated level, while it plays, is 5.5 LU lower (-22.4
  to -27.9 LU).
- **The tool clinks thinned.** The parts trays' nuts and bolts (and Tuesday's mug) now sound only in the pauses between
  lines, from 0.4 s after one line to 0.5 s before the next. They come as one 0.6-1.6 s burst in half the pauses of 1.2
  s or more (65 % on Tuesday; the mug in 20 %), and they are quieter. Measured on the 1-5 kHz band of the two workshop
  beds over the film (50 ms RMS):
  - bursts: 62 in v2.3, 6 now;
  - loudest: -32.3 dB in v2.3, -44.6 dB now;
  - share of speech time with a clink above -60 dB: 18 % in v2.3, 0 % now.

  In the mix, the loudest workshop moment (a clink between lines) peaks at -24.3 dBFS, against -17.7 in v2.3. Its
  momentary max is -21.2 LU under the dialogue, against -13.1. The two workshop beds as a whole are 4.8 and 4.7 dB
  quieter (RMS, before the master).

## v2.3: the director's sound notes (review cut 2)

- **Beds much lower, the opening especially.** Every category is measured alone against the dialogue (the levels table
  below, from `check.py --levels`). Rain went down 9.5 dB, the PC fan 6 dB, the street 6 dB, the
  workshop 4.6 dB, Tuesday 4.4 dB, the radio 2 dB;
  the workshop's tool clinks are peak-compressed hard so none pokes out.
- **No voices in any bed.** The crowd recording is gone from the workshop, Tuesday and Lisbon; the talk radio is gone
  from the workshop beds too (it stays only in scene 1, far off, where it is switched off on screen). What is left:
  room tone, tools now and then, a mug, traffic, birds, night air.
- **Targeted effects:** the compressor runs 1.2 s, the freewheel 1.6 s, Martin's keys are two handfuls, not three; the
  passage's soft bell gives way to the hand-back chord.
- **The hand-back chimes (scene 5).** A hand-back is four steps (the job, the customer, a text, the status); each step
  gets one note of the same figure, **D5-F#5-A5-D6** (the score's key, D major), on the celeste (`Celeste C6`, tuned down
  10, 6 and 3 semitones and up 2), each note as long as its step (1.2x the interval) and panned left to right across the
  four stops. The notes sit on Barnaby's steps from the cue sheet: walk 1 (`marks.walk1`, steps 0.45 s apart), walk 2
  (`walk2`, 0.26 s apart), walk 3 (`walk3`: the sheet has no steps there, so four are derived 0.17 s apart, quicker
  again). At the passage (`marks.passage` + 0.35 s) the four notes sound as **one chord**: the steps have become one.
  For Tom's Brompton (`marks.walk4`) the chord sounds once more, alone.
- **Every line at the same loudness.** Each voice line is levelled to the same BS.1770 loudness (gated, so pauses don't
  count) before the mix, so the ElevenLabs Barnaby (mastered louder and more compressed) sits with the TTS voices; the
  per-speaker check is in the table below.
- **The timing follows the cue sheet.** Everything is placed from `cues.json` (marks, sfx, music sections) and the
  voice manifest, so a new layout (faster Barnaby, or an ElevenLabs voice) only needs `score_v2.py` and `check.py` re-run.

## The approach

- **Real recordings first.** Each cue is the best-fitting Core Library recording, layered where one sample is not the
  whole gesture (a mouse is a press and a release; the stand's clamp is a lever, a jaw and a ring), pitched by varispeed,
  EQ'd and placed in one of four short convolution rooms: the back office (0.38 s), the workshop heard through the door
  (1.05 s, darker, more send: everything off-screen goes here), Barnaby's worlds (1.3 s, a soft air for the stylised
  sounds) and Theo's flat in Lisbon (0.45 s). Level and pan follow the perspective: the desk is close and centred, the
  lamp left, the drive under the desk, the workshop off to the right and further back.
- **The bell.** Barnaby's signature is the Core Library's `Bell Cash`, a small struck bell recorded dry, whose partials
  (1 : 1.52 : 2.28 : 6.6) sit where a counter bell's do; it is tuned to E6, the 9th of D, so it belongs to the score's
  last chord. The recording is damped (it dies in ~0.7 s), so its strike plays as recorded and a modal model fitted to its
  own four partials (frequency, amplitude and phase measured 0.2 s in) carries the ring on for ~4 s with the slow beat of
  each mode's split doublet. The model hands over from the recording without a seam because it starts in phase with it.
- **Synthesis only where the library has nothing:** road traffic in Lisbon (filtered noise swells with Doppler-ish
  sweeps and slow pans), and the low room tone under the back office and the workshop (brown noise, low-passed). The
  derived cues (Barnaby's steps across the workshop floor and drawer 1 sliding open in scene 3, which the shot plan
  describes but `cues.json` does not carry) come from marks, not from changes to the voice timing.
- **The implied people (v2.2):** the radio switched off and the roller shutter coming down as Martin leaves (scene 1-2),
  the chair taking Martin's weight and his breath out (scene 3), the lamp switched on at dusk (scene 6), Theo's espresso
  cup (scene 8), Martin's coat and keys and the two doors as he leaves, and Theo's studio door (scene 9). All are
  Core Library recordings: the shutter is the metallic clatter looped and pulsed slat by slat over a rumble, landing on a
  metal impact; a door is a rough low wood hit (its body) with the lock recording's bolt (its latch).
- **Sound leads picture:** the beds the cue sheet marks "leads the cut" (the Tuesday bustle, the Lisbon street, the rain
  for goodnight) start a second before their scene with a short (0.6 s; the rain 1.6 s) fade in; the outgoing bed
  carries on under the first second of the new scene and fades over 1.6 s.
- **The mix:** dialogue first. Under speech (with 60 ms of look-ahead, so the first syllable is clear) the music ducks 8 dB (up to 4 dB
  more where it runs hot, as in the Lisbon strums) with a further 3 dB presence dip around 2.5 kHz; the ambience ducks 4 dB and the effects 2 dB. The score steps
  back 5 dB for the key turning and 3 dB from "Fussy." through the click. Off-screen lines (Martin from the
  workshop, the two goodnights from the door) are high-cut and sent further into the room. One gain curve masters all
  four stems: a slow glue compressor, the end fade, the level to -16 LUFS integrated and a true-peak limiter (4x
  oversampled detection) at -1.8 dBTP.

## The music against the clock

The same instruments and the same grid (D major, 80 BPM, a bar line exactly on `marks.tab_change`), fitted to whatever
the cue sheet says, under the shot plan's rule that the music is Barnaby (`video/v2/SHOTLIST.md`, section 4).
`score_v2.py` prints each section's cue time against its bar line on every run and refuses to render if the lift misses
the tab change or the handover has not resolved before the key.

- **Nothing before the bell:** the music stem is digital silence until `marks.bell_arrive`; the entry roll comes 0.5 s
  after the bell, the soft picking on the first full bar after it.
- **The handover resolves before the key:** the picking ends on Asus4, then one D roll whose notes end 0.5 s before
  `marks.key`; the stem is faded to silence over the last 0.6 s. **Rain only** under the key, the lamp-off and the
  time-lapse, until Monday's walking music starts on the first bar of the `work` section.
- **It thins under "Who's got too much on this week?"** and **builds from the code to the click** (8 bars from the first
  bar line after `marks.code`, climbing to sixteenths) into **the lift, exactly on the tab change**; the score steps back
  3 dB from "Fussy." through the click.
- One strum rings over the cut into Tuesday; the soft picking settles for Priya. **Brighter for Lisbon** (full strums
  after the street has come in), one strum ringing into the night, held chords under the goodnights, and **the final
  Dadd9 resolves on the last bell** (0.25 s after `marks.bell_final`: the bell is heard first and becomes its 9th).
- **The end card:** the roll under "Even the old ones." carries into the end card (`marks.end_card`). v3: there the final
  Dadd9 is struck again, softly, and picked on across the card's 8.5 s fade, gone by `marks.fade_out` (see "v3: the
  sound pass").
- **Up where nobody speaks (v3):** in every stretch of 2.5 s or more without dialogue the score is 5 dB up.

<!-- generated by check.py --sound-md: begin -->

## Mix: targets and measured

| | target | measured |
|---|---|---|
| integrated loudness | -16 LUFS | -16.0 LUFS (ffmpeg ebur128), -16.06 (pyloudnorm) |
| true peak | <= -1 dBTP | -1.8 dBTP (ffmpeg, 4x), -1.8 dBTP (4x polyphase) |
| loudness range | 10-11 LU or less | 12.2 LU (-26.6 to -14.3 LUFS short-term, 10th to 95th percentile) |
| the beds before the first words (0-16.0 s) | about -32 LUFS short-term | -28.1 LUFS over the 3 s before them (BS.1770; ebur128's short-term starts at 3 s) |
| the first words (16.0 s) | no 25 LU jump | momentary -27.4 LUFS before (median, 14.0-15.9 s), -13.6 LUFS at the words (max, first second): 13.8 LU |
| format | 48 kHz stereo | 48000 Hz, 2 ch, PCM_16, 442.59 s (film 442.59 s) |
| music + effects + ambience + voice = soundtrack | exact | max difference -76.3 dBFS (dither) |
| sfx.wav = effects + ambience | exact | max difference -84.3 dBFS (dither) |
| stems, integrated | - | music -18.3 LUFS, effects -29.6 LUFS, ambience -36.4 LUFS, voice -14.9 LUFS |
| dialogue over everything under it | always clear | min 14.8 dB (line 22), median 19.2 dB over 55 lines (RMS in each line's speech window) |
| voices, level per speaker | consistent | Martin -15.2 LUFS (-16.5..-12.8, 19 lines, cached/take); Theo -15.7 LUFS (-18.1..-14.1, 10 lines, take); Barnaby -14.3 LUFS (-14.9..-13.1, 23 lines, take); Priya -13.7 LUFS (-14.4..-13.0, 3 lines, take) |
| effects on their cues | on the cue | 156 one-shots: median 2 ms, max 30 ms from cue to the first rise in the effects stem |
| keystrokes on their letters (v5) | on the key's time | 133 of 133 scheduled keys heard; median 2.0 ms, max 17.0 ms from the key's time to the first rise; 118 within 10 ms |

## Levels by category, against the dialogue

Each category re-rendered alone with the mix's ducking and master gain. The dialogue's reference: its typical short-term (3 s) level -16.8 LUFS and typical momentary (400 ms) level -15.2 LUFS while someone speaks (voice stem: peak -1.5 dBFS, integrated -14.9 LUFS). Targets (v2.4): beds 4-6 dB under v2.3's -14 to -20 LU, so about -20 to -30 LU under the dialogue (short-term max), the opening's rain and fan at the quiet end; foley and UI never louder than a voice (momentary max under the dialogue's typical momentary level). v3: the opening's beds come up where nobody speaks (about -32 LUFS short-term together), so their maxima here are those wordless stretches; under the words they are as in v2.4.

| category | peak dBFS | short-term max LUFS (vs dialogue) | momentary max LUFS (vs dialogue) | integrated while playing LUFS (vs dialogue) |
|---|---|---|---|---|
| rain | -19.3 | -29.0 (-12.1 LU) | -28.8 (-13.6 LU) | -34.0 (-17.2 LU) |
| fan (2009 PC) | -26.6 | -36.4 (-19.6 LU) | -34.8 (-19.6 LU) | -37.8 (-20.9 LU) |
| radio (scene 1) | -27.6 | -41.1 (-24.2 LU) | -37.4 (-22.2 LU) | -43.5 (-26.7 LU) |
| room tone (back office) | -24.2 | -35.7 (-18.9 LU) | -34.0 (-18.8 LU) | -38.1 (-21.3 LU) |
| workshop | -18.7 | -36.9 (-20.1 LU) | -31.6 (-16.4 LU) | -45.8 (-29.0 LU) |
| workshop, Tuesday | -23.5 | -40.3 (-23.5 LU) | -36.4 (-21.2 LU) | -44.2 (-27.4 LU) |
| Lisbon street | -27.8 | -37.4 (-20.6 LU) | -36.7 (-21.5 LU) | -42.0 (-25.1 LU) |
| Lisbon street, night | -29.6 | -39.3 (-22.5 LU) | -39.0 (-23.8 LU) | -43.3 (-26.5 LU) |
| foley | -3.8 | -28.0 (-11.2 LU) | -23.4 (-8.3 LU) | -31.0 (-14.2 LU) |
| UI (clicks, reload, pops, ticks) | -5.3 | -26.0 (-9.2 LU) | -19.2 (-4.0 LU) | -29.3 (-12.5 LU) |
| worlds (steps, chimes, drawer, soft bells, swell, stamps, pen, pencil, hologram) | -11.3 | -23.8 (-6.9 LU) | -20.7 (-5.5 LU) | -30.5 (-13.6 LU) |
| the bell | -6.1 | -25.0 (-8.2 LU) | -17.0 (-1.8 LU) | -24.1 (-7.3 LU) |

## Loudness over time (ffmpeg ebur128)

Momentary (400 ms) and short-term (3 s) loudness of soundtrack.wav, once a second, where the critique found dead air (the windows end at the time shown).

**the opening, 0-10 s**

| t (s) | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| M | -120.7 | -33.3 | -31.4 | -30.5 | -30.7 | -29.8 | -30.7 | -29.5 | -30.0 | -30.1 | -27.2 |
| S | -120.7 | -120.7 | -120.7 | -32.3 | -31.1 | -30.4 | -30.3 | -30.0 | -30.1 | -30.1 | -29.7 |

**the lull, 228.16-232.26 s**

| t (s) | 228 | 229 | 230 | 231 | 232 | 233 | 234 |
|---|---|---|---|---|---|---|---|
| M | -38.5 | -28.3 | -26.0 | -23.9 | -39.0 | -21.7 | -28.2 |
| S | -16.9 | -20.9 | -30.4 | -26.8 | -26.4 | -24.9 | -23.7 |

**the Build gap, 254.19-264.19 s**

| t (s) | 254 | 255 | 256 | 257 | 258 | 259 | 260 | 261 | 262 | 263 | 264 | 265 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M | -15.8 | -32.2 | -21.7 | -22.6 | -22.8 | -22.4 | -25.2 | -21.3 | -24.6 | -22.1 | -22.1 | -39.2 |
| S | -14.5 | -16.0 | -18.7 | -25.2 | -22.1 | -22.3 | -22.5 | -24.5 | -23.2 | -22.7 | -21.7 | -21.1 |

**the end card, 432.59 s to the end**

| t (s) | 432 | 433 | 434 | 435 | 436 | 437 | 438 | 439 | 440 | 441 | 442 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| M | -21.3 | -24.4 | -23.2 | -28.2 | -21.0 | -24.0 | -24.6 | -27.7 | -30.2 | -37.9 | -46.6 |
| S | -24.3 | -24.1 | -23.6 | -24.3 | -24.3 | -23.8 | -23.4 | -24.2 | -26.2 | -30.5 | -33.7 |

## Key moments (excerpts in .cache/audio/excerpts/)

| moment | excerpt | excerpt loudness | at the event: peak / loudest 400 ms | stems RMS at the event (dBFS) |
|---|---|---|---|---|
| s1_first_words | 0.0-19.0 s | -21.9 LUFS | -1.8 dBFS / -13.7 LUFS | music -200.0, effects -96.4, ambience -43.4, voice -17.6 |
| s2_bell_arrival | 52.74-58.74 s | -23.0 LUFS | -6.2 dBFS / -16.7 LUFS | music -32.6, effects -23.0, ambience -32.7, voice -200.0 |
| s2_hologram_builds | 70.72-83.48 s | -16.0 LUFS | -17.9 dBFS / -26.7 LUFS | music -32.9, effects -60.0, ambience -33.4, voice -49.9 |
| s2_handover_beat | 96.8-105.7 s | -26.5 LUFS | -6.5 dBFS / -24.8 LUFS | music -39.9, effects -34.6, ambience -30.9, voice -200.0 |
| s4_key_turn | 143.29-147.89 s | -18.5 LUFS | -3.6 dBFS / -23.4 LUFS | music -32.1, effects -31.9, ambience -45.3, voice -96.4 |
| s5_compose_lapse | 204.08-213.08 s | -17.6 LUFS | -5.9 dBFS / -15.6 LUFS | music -19.6, effects -31.6, ambience -45.8, voice -200.0 |
| s6_lull | 227.16-233.76 s | -24.5 LUFS | -16.0 dBFS / -29.3 LUFS | music -38.0, effects -40.4, ambience -38.2, voice -96.8 |
| s6_build_ticks | 251.49-265.34 s | -19.1 LUFS | -10.4 dBFS / -18.6 LUFS | music -31.5, effects -24.9, ambience -45.5, voice -96.7 |
| s6_click_tab_change | 280.96-285.96 s | -16.0 LUFS | -2.1 dBFS / -15.5 LUFS | music -43.2, effects -33.6, ambience -49.1, voice -20.3 |
| s9_final_bell | 423.39-429.39 s | -22.2 LUFS | -7.8 dBFS / -16.5 LUFS | music -23.2, effects -23.7, ambience -43.0, voice -96.4 |
| s9_end_card | 431.59-442.59 s | -24.7 LUFS | -13.6 dBFS / -24.3 LUFS | music -26.5, effects -96.3, ambience -43.0, voice -96.3 |
| s1_martin_leaves | 24.04-32.54 s | -18.9 LUFS | -1.8 dBFS / -12.8 LUFS | music -200.0, effects -44.2, ambience -40.4, voice -16.9 |
| s2_typing | 57.09-70.72 s | -21.9 LUFS | -4.9 dBFS / -17.5 LUFS | music -21.3, effects -31.8, ambience -33.3, voice -200.0 |
| s4_key_landing | 145.79-156.66 s | -16.6 LUFS | -6.4 dBFS / -15.4 LUFS | music -18.3, effects -49.9, ambience -45.4, voice -96.4 |
| s8_typing | 365.78-375.73 s | -14.8 LUFS | -3.9 dBFS / -21.3 LUFS | music -21.7, effects -33.7, ambience -45.5, voice -200.0 |
| s9_screens_off | 419.69-423.59 s | -16.8 LUFS | -33.0 dBFS / -43.8 LUFS | music -93.5, effects -63.7, ambience -46.3, voice -96.3 |

## Effect cues: source and processing

Core Library paths are under `C:/ProgramData/Ableton/Live 12 Suite/Resources/Core Library/Samples/`. Measured: onset = cue to the first rise in the effects stem; peak and loudest 400 ms of the effects stem alone (0-0.6 s after the cue; overlapping sounds count).

### rain

Source: `Loops/Texture/Rain and Train.wav`

Processing: rain on the window: random 7-15 s stretches of the steady rain (2 s crossfades), HP 110 Hz, LP 7.5 kHz, -3 dB shelf above 2.5 kHz (the glass), gentle peak compression; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4; from Theo's handover beat after 'Noted.' (v3: the key) to Monday a further 3 dB: the rain carries the handover, the lamp-off and the time-lapse

| from | to | level | label |
|---|---|---|---|
| 0.00 | 107.30 | 1.0 x 0.003 RMS | rain on the window (bed) |
| 406.86 | 442.59 | 0.8 x 0.003 RMS | rain returns over the shop (bed; leads the cut) |

### office_night

Source: synth: room tone; `Loops/Texture/Machine Noise Ambient.wav`

Processing: a low room tone (synth: brown noise LP 160 Hz) with the machine loop -5 st LP 400 Hz under it; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4

| from | to | level | label |
|---|---|---|---|
| 0.00 | 107.30 | 1.0 x 0.003 RMS | the back office at night (derived: scenes 1-2) |
| 407.86 | 442.59 | 0.8 x 0.003 RMS | the back office at night (derived: scene 9) |

### radio

Source: `Loops/Texture/Radio Station Search.wav`

Processing: the radio recording through a small speaker (BP 450 Hz-3 kHz, +4 dB at 1.1 kHz, soft saturation, LP 2.4 kHz), panned right, very low; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4

| from | to | level | label |
|---|---|---|---|
| 0.40 | 106.30 | 0.55 x 0.0021 RMS | a radio far off in the workshop (bed) |

### fan

Source: `Loops/Texture/Machine Noise Ambient.wav`

Processing: the machine loop varispeeded up from 25 % over 1.6 s (the fan spinning up), BP 70 Hz-3.2 kHz, panned left; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4

| from | to | level | label |
|---|---|---|---|
| 0.60 | 106.90 | 1.0 x 0.002 RMS | PC fan spins up, then hums (bed) |

### hdd

Source: `One Shots/Drums/Misc Percussion/Perc Tiny.wav`

Processing: 10 ms grains of the tiny perc (-3..+2 st) at irregular seek intervals, HP 400 Hz, LP 6.5 kHz, a +5 dB resonance at 900 Hz (the drive cage); under the desk, left; office room 12 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 4.20 | hard drive chatter | +0 ms | -20.8 | -36.7 LUFS |
| 12.15 |  | -30 ms | -9.2 | -30.1 LUFS |
| 13.80 |  | -30 ms | -8.7 | -29.5 LUFS |
| 14.90 |  | -30 ms | -8.5 | -29.3 LUFS |

### footsteps

Source: `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Wood/Wood Under The Rug.wav`; `One Shots/Drums/Wood/Wood Clog Medium.wav`; `One Shots/Drums/Wood/Wood Rough Low.aif`

Processing: Martin's shoes on the back office's floorboards, a step every 0.55 s (+-0.04) over the cue: the sole's weight (soft hit -8 st LP 700 Hz), the heel (the muffled wood knock -3 st LP 2.2 kHz) and the board (the wood clack -9 st LP 1.6 kHz, 40 %); the boards creak under the third and fifth (rough wood -9 st LP 1.1 kHz); a little louder as he comes in; HP 60 Hz; office room 20 %; v5, going away (Martin leaving the PC): each step softer, to 0.45, the heel closing from 2.2 to 1.2 kHz, panned left, 30 % room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 6.20 | Martin walks in over the old floorboards: wooden footsteps under the approach | -6 ms | -20.4 | -37.8 LUFS |
| 25.09 | Martin walks away from the PC towards the workshop door: footsteps going away | -28 ms | -16.5 | -33.3 LUFS |

### chair

Source: `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Wood/Wood Rough Low.aif`; `One Shots/Drums/FX Hit/FX Squeak.aif`; `One Shots/FX/Riser Taka Breath.wav`

Processing: the cushion (soft hit -8 st LP 500 Hz), the seat's creak (rough wood -5 st LP 2.5 kHz), the spring's squeak -7 st LP 4 kHz, and a breath out 0.45 s later (the breath riser's tail, BP 250 Hz-2.8 kHz); office room 20 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 9.70 | Martin sits at the PC (out of frame): a chair creak and a breath out | -2 ms | -15.8 | -29.4 LUFS |
| 42.22 | Theo sits at the PC: a chair creak | -2 ms | -17.8 | -31.4 LUFS |
| 109.70 | a chair creaks: Martin sits, a breath out | -30 ms | -15.7 | -27.9 LUFS |
| 231.46 | Martin sits again: a chair creak and a breath out | +6 ms | -14.2 | -28.4 LUFS |

### tab

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: old shop mouse: the cassette's latch (from 46 ms) -1 st (down) + vinyl click +4 st 85 ms later (up); HP 380 Hz, LP 9 kHz, +3 dB at 2.6 kHz; fast peak compressor; a little width; office room 22 %; pan follows the tab a little; v5: 4 dB louder than v4 and +2 dB at 3.2 kHz, so it reads on a laptop's speakers

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 11.00 |  | -8 ms | -9.4 | -30.5 LUFS |
| 11.55 |  | -8 ms | -9.2 | -30.4 LUFS |
| 12.10 |  | -8 ms | -9.2 | -29.8 LUFS |
| 12.65 |  | -8 ms | -9.0 | -30.4 LUFS |
| 13.20 |  | -8 ms | -8.9 | -30.4 LUFS |
| 13.75 |  | -8 ms | -8.7 | -29.1 LUFS |
| 14.30 |  | -30 ms | -8.7 | -30.4 LUFS |
| 14.85 |  | -8 ms | -8.5 | -28.7 LUFS |
| 15.40 |  | -8 ms | -8.5 | -30.3 LUFS |
| 19.77 |  | -8 ms | -11.1 | -32.4 LUFS |
| 20.71 |  | -8 ms | -11.0 | -32.4 LUFS |

### tape

Source: `One Shots/Drums/Wood/Guiro C78 Long.aif`; `Loops/Texture/Vinyl Dirt 1.wav`; `One Shots/Drums/Clap/Clap Tear.wav`

Processing: parcel tape off a roll: three copies of the guiro's scrape at 1.2x, 1.3x and 1.42x (offset, each speeding up 25 % over the 0.55 s pull: a dense ratchet without pitching it up), HP 700 Hz LP 5 kHz (4th order), with vinyl dirt at 1.3x (BP 1.2-6 kHz, 35 %) for the adhesive, then the tear -2 st LP 6 kHz; HP 300 Hz; off-screen right (Theo packing), office room 30 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 18.90 | parcel tape torn off a roll, off-screen right: Theo packing his box | -8 ms | -16.9 | -33.7 LUFS |

### chair_scrape

Source: `One Shots/Drums/Wood/Guiro C78 Long.aif`; `One Shots/Drums/Misc Percussion/Perc Wood Scratch.aif`; `One Shots/Drums/Wood/Wood Rough Low.aif`; `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/FX Hit/FX Squeak.aif`

Processing: v5: Martin gets up: the chair's legs dragged back over the boards (the guiro's ratchet -14 st, LP 1.5 kHz, and the wood scratch -9 st), the seat's creak (rough wood -6 st), the spring and the cushion; office room 22 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 24.54 | Martin gives up: his chair scrapes back on the boards as he gets up | -2 ms | -16.3 | -27.6 LUFS |

### radio_off

Source: `One Shots/Drums/Misc Percussion/Click Vinyl.wav`; `One Shots/Drums/Wood/Wood Insert Cassette.wav`

Processing: a dry switch: vinyl click -2 st + the cassette latch -5 st, HP 300 Hz, LP 6 kHz; through the workshop door (workshop room 60 %, right); the radio bed stops on it

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 30.99 | no answer; the workshop radio clicks off (o.s.) | -2 ms | -12.1 | -25.3 LUFS |

### shutter

Source: `One Shots/Drums/Misc Percussion/Perc Metallic Clatter.aif`; `Loops/Texture/Machine Noise Ambient.wav`; `One Shots/FX/Impact Short Metal.wav`

Processing: the metallic clatter -5 st, looped (forward, reversed) to the cue's length and pulsed at 9-14 slats a second, BP 250 Hz-4.5 kHz, a little rumble (machine loop -8 st LP 300 Hz), and the bottom bar landing (metal impact -4 st, LP 3.5 kHz) at the end; off-screen: workshop room 85 %, right, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 31.24 | Martin pulls the shop shutter down for the night (o.s.) | +30 ms | -12.1 | -23.7 LUFS |

### headphones

Source: `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Misc Percussion/Perc Plastic 2.wav`; `Loops/Texture/Paper LDre.wav`

Processing: v5: Theo's headphones on the desk: the padded cups (soft hit -6 st, LP 900 Hz), the band's plastic tick 45 ms later (+4 st, 35 %), the cable settling (paper texture, BP 600 Hz-3 kHz, 18 %); office room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 41.04 | Theo sets his headphones down on the desk: the padded cups, the band's click, the cable | -2 ms | -17.1 | -32.3 LUFS |

### typing

Source: `One Shots/Drums/Misc Percussion/Perc Plastic 1.wav`; `One Shots/Drums/Electronic Percussion/E-Perc Buttoned.wav`; `Loops/Texture/Gadget LDre.wav`; `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Misc Percussion/Perc Hit Rattle.wav`

Processing: v5: one sound per scheduled keystroke (cues.json -> keys, typist.py's human typing; the transient on the key's time, so the letter and the sound share a frame). The shop's worn 2009 board: the cap bottoming out (Perc Plastic 1 +5 st, 45 ms, LP 5 kHz, the case's hollow +3 dB at 1.4 kHz), the cap's edge (one of 17 small plastic clicks cut from Gadget LDre, -1 st), the rubber dome's dull tuk (soft hit, LP 1.3 kHz), a worn cap's rattle on about a third of the keys; HP 300 Hz; the key back up a finger's hold later (75-120 ms) as a lighter click (centroid ~1.5 kHz down, ~3.4 kHz up). Theo's board in Lisbon: a damped round body (E-Perc Buttoned +3 st, 35 ms, LP 3.2 kHz, +3 dB at 700 Hz), a crisp small cap, the tactile bump 6 ms before, quiet returns, no rattle; HP 180 Hz. The space bar -3.5 st, longer, with its stabiliser wire (Perc Hit Rattle) on the old board; Shift -2 st and softer, Ctrl -1.5 st, Tab -1.5 st; each key's pitch, level and pan (+-0.14 across the board) varied; office or Lisbon room 16-18 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 44.42 | Theo closes seven tabs with Ctrl+W | -2 ms | -13.8 | -30.0 LUFS |
| 50.17 | Ctrl+W: the last tab, and the browser goes | -2 ms | -13.5 | -30.0 LUFS |
| 57.59 | Theo types the name 'the shop's back office' (23 keystrokes) | -2 ms | -14.9 | -26.1 LUFS |
| 61.87 | Theo types the repo 'C:\Shop\BackOffice' (24 keystrokes) | -2 ms | -13.7 | -26.2 LUFS |
| 66.03 | Theo types the base_url 'http://localhost:8101' (23 keystrokes) | -2 ms | -14.4 | -26.8 LUFS |
| 366.28 | Theo types the name 'quorum' (7 keystrokes) | -7 ms | -13.7 | -30.6 LUFS |
| 367.68 | Theo types the repo '/home/theo/crew/quorum' (23 keystrokes) | -6 ms | -13.8 | -29.4 LUFS |
| 371.32 | Theo types the base_url 'http://localhost:8001' (23 keystrokes) | -6 ms | -14.1 | -29.2 LUFS |

### tab_close

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: as tab, a little lighter

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 49.53 | the eighth: a click on the tab's close box | -8 ms | -11.7 | -32.9 LUFS |

### dblclick

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: the shop mouse (as mouse_click) twice, 0.16 s apart (the pointer's presses), the second at 85 % weight; office room; v5: 4 dB louder than v4 and +2 dB at 3.2 kHz, so it reads on a laptop's speakers

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 52.43 | Theo double-clicks the Barnaby icon beside Shop System (the second click 0.16 s after the first) | -8 ms | -5.3 | -24.0 LUFS |

### bell

Source: `One Shots/Drums/Bell/Bell Cash.aif`; modal ring (fitted to the sample)

Processing: the counter bell: Bell Cash tuned +0.3 st to E6; the recording's strike for 0.2 s, then a modal ring fitted to its own four partials (1318, 1998, 3009, 8700 Hz: amplitude and phase measured at 0.2 s; T60 5.0, 1.8, 3.4, 1.0 s; slow doublet beats), a raised-cosine hand-over over 0.25 s with the recording kept at 30 % under it; HP 400 Hz; office room 35 % (50 % for the last bell) plus an air halo in the world room; the score ducks 3 dB for the last one

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 54.24 | the brass bell: the app's first paint, the empty page (dark), the welcome mark rings | +0 ms | -6.1 | -16.9 LUFS |
| 424.89 | the real bell, once | -1 ms | -7.6 | -17.7 LUFS |

### mouse_click

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: the shop: as tab (the old shop mouse). Lisbon: Theo's modern mouse, +2.5 st, shorter, HP 600 Hz, +3 dB at 3.4 kHz, Lisbon room; v5: 4 dB louder than v4 and +2 dB at 3.2 kHz, so it reads on a laptop's speakers

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 56.64 | Theo clicks 'Connect a system' | -8 ms | -6.2 | -27.6 LUFS |
| 71.22 | Connect: the connecting card | -8 ms | -6.3 | -27.7 LUFS |
| 97.80 | Theo clicks the sun: the app turns light, his last act, handing it to Martin | -8 ms | -6.9 | -28.3 LUFS |
| 99.70 | he restores Barnaby's window into its slot beside the back office | -8 ms | -6.9 | -28.3 LUFS |
| 101.50 | he closes it: the bell stays pinned on the taskbar | -8 ms | -6.8 | -28.2 LUFS |
| 112.15 | Martin clicks the pinned bell on the taskbar | -8 ms | -5.4 | -26.8 LUFS |
| 143.79 | Give him the key | -8 ms | -5.7 | -27.2 LUFS |
| 164.12 | Martin clicks Theo's 'Purchase Orders' link | -8 ms | -5.3 | -26.9 LUFS |
| 176.11 | the texting key: yes, on 'Go' | -8 ms | -7.3 | -28.8 LUFS |
| 176.98 | the marking-ready key: yes | -8 ms | -7.3 | -28.8 LUFS |
| 202.47 | the shortcut card: yes, at the end of 'Can you?' | -8 ms | -7.4 | -28.7 LUFS |
| 241.75 | the arrow clicks Reports (coming soon!!): the Coming soon!! page opens | -8 ms | -8.6 | -30.0 LUFS |
| 281.96 |  | -8 ms | -7.4 | -28.6 LUFS |
| 310.03 | the reassign key: yes | -9 ms | -5.4 | -27.0 LUFS |
| 329.25 | Priya clicks 'New conversation' | -9 ms | -6.2 | -27.7 LUFS |
| 345.79 | Priya clicks 'What he can do' in the top bar after her question | -9 ms | -6.6 | -27.9 LUFS |
| 365.38 | Theo clicks 'Connect a system': the form opens | -7 ms | -6.5 | -28.5 LUFS |
| 377.55 | Connect | -7 ms | -8.4 | -30.6 LUFS |

### space_press

Source: `One Shots/Drums/Misc Percussion/Perc Plastic 1.wav`; `One Shots/Drums/Electronic Percussion/E-Perc Buttoned.wav`; `Loops/Texture/Gadget LDre.wav`; `One Shots/Drums/Misc Percussion/Perc Hit Rattle.wav`

Processing: v5: Theo holds Space to talk (Thursday: the shop's board; Lisbon: his own): the space bar down

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 72.90 | Theo holds Space for line 5 | -2 ms | -13.8 | -30.5 LUFS |
| 88.76 | Theo holds Space for line 7 | -2 ms | -15.7 | -31.1 LUFS |
| 389.99 | Theo holds Space for line 46 | -7 ms | -15.8 | -37.1 LUFS |
| 393.74 | Theo holds Space for line 48 | -7 ms | -15.8 | -37.6 LUFS |

### shimmer

Source: `One Shots/FX/Riser White Noise.wav`; `Loops/Texture/Grainy Electric Shield.aif`; `One Shots/Drums/Misc Percussion/Perc Ping.wav`

Processing: v5: a hologram built out of its code, on the comp's own timeline (C3's COMP.timeline via holo_ticks.json; stereo): each file read a 0.35 s patter of tiny pings (the ping +9 st +-2, HP 2.5 kHz, about 12 a second, uneven, scattered); under it the grainy electric texture (HP 900 Hz LP 3.5 kHz) and the riser's white noise band-passed and swept 1.2 -> 5 kHz (Q 1.2), rising to the last landing and settling after; one soft tick as each route lands (the ping -5 st, 50 ms, LP 6 kHz HP 800 Hz; 23 on Thursday, 13 for Quorum, 28 for the render box), drifting left to right; a build longer than 2.5 s 3 dB softer (it runs under a line); world room 35 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 73.22 | the hologram builds out of his code: each file read, 23 soft ticks as the routes land (C3's timeline) | (swell or derived: not timed) | | |
| 380.65 | the Quorum hologram builds out of his code: 13 soft ticks as its routes land (C3's timeline) | (swell or derived: not timed) | | |
| 394.76 | the render box builds out of its code: 28 soft ticks as its routes land (C3's timeline) | (swell or derived: not timed) | | |

### space_release

Source: `Loops/Texture/Gadget LDre.wav`; `One Shots/Drums/Misc Percussion/Perc Hit Rattle.wav`

Processing: the space bar back up after the line, lighter (with the old board's stabiliser wire)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 81.80 | Theo lets go of Space after line 5 | -2 ms | -22.7 | -39.8 LUFS |
| 93.76 | Theo lets go of Space after line 7 | -2 ms | -22.7 | -42.8 LUFS |
| 391.77 | Theo lets go of Space after line 46 | -1 ms | -22.7 | -43.8 LUFS |
| 396.85 | Theo lets go of Space after line 48 | -1 ms | -21.5 | -32.8 LUFS |

### lit

Source: `One Shots/Drums/Misc Percussion/Perc Glass Low.aif`

Processing: the glass tone tuned up the D major pentatonic, one per lit endpoint (D6 E6 F#6 A6 B6 D7), 0.5 s, LP 7 kHz HP 400 Hz; panned left to right; world room 40 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 84.73 | the six that only read turn white, each with its GET callout: 1 of 6 | -2 ms | -21.3 | -34.8 LUFS |
| 85.01 | the six that only read turn white, each with its GET callout: 2 of 6 | +0 ms | -21.3 | -34.4 LUFS |
| 85.29 | the six that only read turn white, each with its GET callout: 3 of 6 | +0 ms | -22.3 | -34.0 LUFS |
| 85.57 | the six that only read turn white, each with its GET callout: 4 of 6 | +0 ms | -21.6 | -34.2 LUFS |
| 85.85 | the six that only read turn white, each with its GET callout: 5 of 6 | +0 ms | -21.6 | -34.9 LUFS |
| 86.13 | the six that only read turn white, each with its GET callout: 6 of 6 | +0 ms | -21.6 | -37.5 LUFS |

### lamp_click

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: vinyl click +2 st, then the cassette latch -4 st 12 ms later; HP 250 Hz, LP 8 kHz, +2 dB at 1.8 kHz; fast compressor; panned left (the lamp); office room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 104.10 | the lamp clicks off | -2 ms | -10.6 | -31.5 LUFS |

### timelapse

Source: `One Shots/FX/Swell Short Noise.wav`; `One Shots/FX/Bowl Swell B1.aif`

Processing: a noise swell varispeeded to the cue's length, LP 4.5 kHz, with a singing bowl +3 st (B -> D) LP 1.5 kHz; world room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 105.70 | time passes: a soft swell | (swell or derived: not timed) | | |
| 204.58 | time passes: the 45 s of work in two bars | (swell or derived: not timed) | | |
| 229.26 | time passes: afternoon to dusk | (swell or derived: not timed) | | |

### workshop

Source: synth: room tone; `Loops/Texture/Nuts and Bolts.wav`

Processing: room tone (synth) + tools now and then (the parts trays: nuts and bolts, BP 300 Hz-5 kHz, peak-compressed hard so no clink pokes out), thinned in v2.4: only in the pauses between lines (from 0.4 s after one to 0.5 s before the next), a 0.6-1.6 s burst in half the pauses of 1.2 s or more, quieter; no voices, no radio; v4, the lull: up 6 dB on the cut to the empty desk with the tools going (he's back at the bikes), thinned to room tone (-4 dB, no tools) through the dissolve to dusk, back over 1.5 s after the lamp

| from | to | level | label |
|---|---|---|---|
| 107.70 | 325.00 | 1.0 x 0.0039 RMS | workshop morning bed: room, radio, tools |

### freewheel

Source: `One Shots/Drums/Misc Percussion/Perc Tiny.wav`

Processing: 12 ms grains of the tiny perc +6 st at 24 Hz slowing to 5 Hz, HP 1.5 kHz; off-screen: workshop room; v4: the cue's own length (the lull's wheel spins down over 2.4 s)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 109.30 |  | +0 ms | -15.7 | -27.8 LUFS |
| 228.36 | a wheel spins down in the workshop (the lull) | +0 ms | -17.7 | -32.4 LUFS |

### talk_press

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`

Processing: Martin holds 'Hold to talk' (scenes 3-6; v5: Priya too, scene 7): the shop mouse's latch alone (the cassette's latch from 46 ms, -1.5 st +-0.6), HP 380 Hz, LP 7 kHz, +1.5 dB at 2.6 kHz; softer than a click; office room; v5: 0.72 s before the first word Barnaby hears (the talk beat); v5: 4 dB louder than v4 and +2 dB at 3.2 kHz, so it reads on a laptop's speakers

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 113.41 | Martin presses and holds 'Hold to talk' for line 9 | -8 ms | -10.4 | -31.8 LUFS |
| 117.55 | Martin presses and holds 'Hold to talk' for line 11 | -10 ms | -10.2 | -31.6 LUFS |
| 132.12 | Martin presses and holds 'Hold to talk' for line 13 | -8 ms | -8.5 | -30.0 LUFS |
| 159.09 | Martin presses and holds 'Hold to talk' for line 17 | -8 ms | -10.2 | -31.7 LUFS |
| 168.72 | Martin presses and holds 'Hold to talk' for line 18 | -8 ms | -8.5 | -30.0 LUFS |
| 233.16 | Martin presses and holds 'Hold to talk' for line 28 | -8 ms | -8.2 | -29.7 LUFS |
| 245.92 | Martin presses and holds 'Hold to talk' for line 31 | -8 ms | -10.2 | -31.6 LUFS |
| 273.54 | Martin presses and holds 'Hold to talk' for line 34 | -8 ms | -10.3 | -31.8 LUFS |
| 306.49 | Martin presses and holds 'Hold to talk' for line 38 | -9 ms | -10.3 | -31.8 LUFS |
| 330.75 | Priya presses and holds 'Hold to talk' for line 39 | -9 ms | -8.2 | -29.6 LUFS |
| 341.01 | Priya presses and holds 'Hold to talk' for line 41 | -9 ms | -10.2 | -31.7 LUFS |

### talk_release

Source: `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: he lets go: the mouse's click coming up (vinyl click +4 st, 35 ms), the same filters, about a third of the press's level; office room; v5: 0.12 s after the line's last word; v5: 4 dB louder than v4 and +2 dB at 3.2 kHz, so it reads on a laptop's speakers

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 115.22 | Martin lets go after line 9 | -2 ms | -19.1 | -37.2 LUFS |
| 122.00 | Martin lets go after line 11 | +0 ms | -18.5 | -36.7 LUFS |
| 135.02 | Martin lets go after line 13 | -2 ms | -19.1 | -37.2 LUFS |
| 160.92 | Martin lets go after line 17 | -2 ms | -19.1 | -37.2 LUFS |
| 171.28 | Martin lets go after line 18 | -2 ms | -19.1 | -37.3 LUFS |
| 236.68 | Martin lets go after line 28 | -2 ms | -19.1 | -37.3 LUFS |
| 248.57 | Martin lets go after line 31 | -2 ms | -18.1 | -36.1 LUFS |
| 275.40 | Martin lets go after line 34 | -2 ms | -19.1 | -37.3 LUFS |
| 307.93 | Martin lets go after line 38 | -1 ms | -19.1 | -37.3 LUFS |
| 335.55 | Priya lets go after line 39 | -1 ms | -19.1 | -37.2 LUFS |
| 344.69 | Priya lets go after line 41 | -1 ms | -19.1 | -37.3 LUFS |

### compressor

Source: `Loops/Texture/Machine Noise Ambient.wav`; `Loops/Texture/Sink Noise.wav`

Processing: a 1.2 s run: the machine loop varispeed-spun up (0.55 -> 1.0 in 0.35 s), LP 2.2 kHz, a 9-24 Hz chug, air hiss (sink noise, BP 1.2-6 kHz); off-screen: workshop room 80 %, panned right

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 120.68 |  | (swell or derived: not timed) | | |

### step

Source: `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Instrument/Mallets/Marimba Cloth C3.aif`

Processing: a soft hit -5 st LP 1.4 kHz + a cloth-mallet marimba note an octave down (D or A, alternate feet) LP 900 Hz; Barnaby's world room 30 %; alternate pan +-0.08 (the marimba is on D or A)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 123.68 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | -2 ms | -28.6 | -44.0 LUFS |
| 124.14 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | +0 ms | -27.9 | -43.6 LUFS |
| 124.61 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | +0 ms | -27.9 | -43.0 LUFS |
| 125.08 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | -1 ms | -28.5 | -43.1 LUFS |
| 125.55 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | -1 ms | -30.4 | -45.4 LUFS |
| 187.46 | hand-back 1, stop 1 of 4: the job | -2 ms | -11.3 | -22.5 LUFS |
| 188.21 | hand-back 1, stop 2 of 4: the customer | +0 ms | -12.5 | -22.8 LUFS |
| 188.96 | hand-back 1, stop 3 of 4: a text | +0 ms | -14.0 | -22.0 LUFS |
| 189.71 | hand-back 1, stop 4 of 4: the status | +0 ms | -10.7 | -20.4 LUFS |
| 190.84 | hand-back 2, stop 1 of 4: the job | -1 ms | -13.7 | -24.0 LUFS |
| 191.21 | hand-back 2, stop 2 of 4: the customer | +0 ms | -13.3 | -22.5 LUFS |
| 191.59 | hand-back 2, stop 3 of 4: a text | -1 ms | -12.7 | -20.9 LUFS |
| 191.96 | hand-back 2, stop 4 of 4: the status | +0 ms | -12.7 | -20.0 LUFS |
| 193.46 | hand-back 3, stop 1 of 4: the job | -2 ms | -19.6 | -29.3 LUFS |
| 193.71 | hand-back 3, stop 2 of 4: the customer | +0 ms | -19.6 | -28.5 LUFS |
| 193.96 | hand-back 3, stop 3 of 4: a text | +0 ms | -20.1 | -27.5 LUFS |
| 194.21 | hand-back 3, stop 4 of 4: the status | +0 ms | -20.1 | -29.1 LUFS |

### drawer

Source: `One Shots/Drums/Misc Percussion/Perc Wood Scratch.aif`; `One Shots/Drums/Wood/Wood Dry Low.aif`

Processing: the wood scratch -7 st (a slow slide, LP 3.5 kHz, rising) and a dry wood knock -3 st as it stops; world room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 128.82 | drawer 1 of the parts cabinet slides open in the shelf shot (derived from marks.shelf) | +0 ms | -17.0 | -31.0 LUFS |

### key_turn

Source: `One Shots/FX/Foley Door Lock.wav`

Processing: the lock recording as is (lead-in trimmed): the key in, the turn, the bolt; HP 140 Hz, LP 11 kHz, -2 dB at 3.2 kHz; fast compressor; office room 25 %; the score ducks 5 dB around it

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 145.39 | a real key turning in a lock | -6 ms | -3.8 | -24.6 LUFS |

### bell_soft

Source: `One Shots/Drums/Bell/Bell Cash.aif`; modal ring (fitted to the sample)

Processing: the same bell, its strike rounded (12 ms attack) and darker (LP 3.8 kHz), lower, world room 70 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 146.29 | the bell's soft confirm | +0 ms | -14.0 | -22.0 LUFS |
| 289.26 | a new room | +0 ms | -14.6 | -22.6 LUFS |

### pen

Source: `Loops/Texture/Paper LDre.wav`

Processing: v5: ink on paper, only while the pen touches it (cues.json -> writing -> pen_down: the comp's natural pace, silent in its flights): the paper texture HP 1.8 kHz LP 6 kHz in the stroke's own gesture: a cloud scallop by scallop (~0.085 s each, easing into every cusp), the leader one ruled stroke, the mark two short strokes, letters in quick strokes (0.06-0.2 s, a 7-11 Hz flutter, a beat at word spaces), the signature one fluent run, the passage one long steady line; world room 25 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 147.06 | Synapse's pen draws the cloud round 'Ordering parts' | (swell or derived: not timed) | | |
| 148.58 | Synapse's pen draws the leader | (swell or derived: not timed) | | |
| 149.13 | Synapse's pen draws the mark | (swell or derived: not timed) | | |
| 149.53 | Synapse's pen writes the note, stroke 1 | (swell or derived: not timed) | | |
| 149.93 | Synapse's pen writes the note, stroke 2 | (swell or derived: not timed) | | |
| 150.33 | Synapse's pen writes the note, stroke 3 | (swell or derived: not timed) | | |
| 150.75 | Synapse's pen writes the note, stroke 4 | (swell or derived: not timed) | | |
| 150.89 | Synapse's pen writes the note, stroke 5 | (swell or derived: not timed) | | |
| 151.23 | Synapse's pen writes the note, stroke 6 | (swell or derived: not timed) | | |
| 151.34 | Synapse's pen writes the note, stroke 7 | (swell or derived: not timed) | | |
| 151.56 | Synapse's pen writes the note, stroke 8 | (swell or derived: not timed) | | |
| 151.78 | Synapse's pen writes the note, stroke 9 | (swell or derived: not timed) | | |
| 152.03 | Synapse's pen writes the note, stroke 10 | (swell or derived: not timed) | | |
| 152.30 | Synapse's pen writes the signature | (swell or derived: not timed) | | |
| 178.36 | Synapse's pen draws the cloud round 'Texting, marking ready' | (swell or derived: not timed) | | |
| 180.30 | Synapse's pen draws the cloud round 'Texting, marking ready' | (swell or derived: not timed) | | |
| 181.74 | Synapse's pen draws the leader | (swell or derived: not timed) | | |
| 182.24 | Synapse's pen draws the mark | (swell or derived: not timed) | | |
| 182.64 | Synapse's pen writes the note, stroke 1 | (swell or derived: not timed) | | |
| 183.00 | Synapse's pen writes the note, stroke 2 | (swell or derived: not timed) | | |
| 183.37 | Synapse's pen writes the note, stroke 3 | (swell or derived: not timed) | | |
| 183.78 | Synapse's pen writes the note, stroke 4 | (swell or derived: not timed) | | |
| 184.18 | Synapse's pen writes the note, stroke 5 | (swell or derived: not timed) | | |
| 184.31 | Synapse's pen writes the note, stroke 6 | (swell or derived: not timed) | | |
| 184.65 | Synapse's pen writes the note, stroke 7 | (swell or derived: not timed) | | |
| 184.77 | Synapse's pen writes the note, stroke 8 | (swell or derived: not timed) | | |
| 184.99 | Synapse's pen writes the note, stroke 9 | (swell or derived: not timed) | | |
| 185.20 | Synapse's pen writes the note, stroke 10 | (swell or derived: not timed) | | |
| 185.46 | Synapse's pen writes the note, stroke 11 | (swell or derived: not timed) | | |
| 185.72 | Synapse's pen writes the signature | (swell or derived: not timed) | | |
| 205.22 | Synapse's pen draws the passage as the loop pulls taut | (swell or derived: not timed) | | |
| 208.62 | Synapse's pen writes 'Hand back a bike' | (swell or derived: not timed) | | |
| 210.88 | Synapse's pen draws the cloud round 'A shortcut: hand back a bike' | (swell or derived: not timed) | | |
| 215.78 | Synapse's pen draws the leader | (swell or derived: not timed) | | |
| 216.35 | Synapse's pen draws the mark | (swell or derived: not timed) | | |
| 216.77 | Synapse's pen writes the note, stroke 1 | (swell or derived: not timed) | | |
| 216.87 | Synapse's pen writes the note, stroke 2 | (swell or derived: not timed) | | |
| 217.29 | Synapse's pen writes the note, stroke 3 | (swell or derived: not timed) | | |
| 217.56 | Synapse's pen writes the note, stroke 4 | (swell or derived: not timed) | | |
| 217.81 | Synapse's pen writes the note, stroke 5 | (swell or derived: not timed) | | |
| 217.92 | Synapse's pen writes the note, stroke 6 | (swell or derived: not timed) | | |
| 218.27 | Synapse's pen writes the note, stroke 7 | (swell or derived: not timed) | | |
| 218.55 | Synapse's pen writes the note, stroke 8 | (swell or derived: not timed) | | |
| 218.69 | Synapse's pen writes the note, stroke 9 | (swell or derived: not timed) | | |
| 219.04 | Synapse's pen writes the note, stroke 10 | (swell or derived: not timed) | | |
| 219.16 | Synapse's pen writes the note, stroke 11 | (swell or derived: not timed) | | |
| 219.32 | Synapse's pen writes the note, stroke 12 | (swell or derived: not timed) | | |
| 219.54 | Synapse's pen writes the note, stroke 13 | (swell or derived: not timed) | | |
| 219.79 | Synapse's pen writes the note, stroke 14 | (swell or derived: not timed) | | |
| 220.06 | Synapse's pen writes the signature | (swell or derived: not timed) | | |
| 289.96 | Synapse's pen draws the cloud round 'Workload, a new room' | (swell or derived: not timed) | | |
| 293.77 | Synapse's pen draws the leader | (swell or derived: not timed) | | |
| 294.15 | Synapse's pen draws the mark | (swell or derived: not timed) | | |
| 294.54 | Synapse's pen writes the note, stroke 1 | (swell or derived: not timed) | | |
| 294.97 | Synapse's pen writes the note, stroke 2 | (swell or derived: not timed) | | |
| 295.08 | Synapse's pen writes the note, stroke 3 | (swell or derived: not timed) | | |
| 295.28 | Synapse's pen writes the note, stroke 4 | (swell or derived: not timed) | | |
| 295.66 | Synapse's pen writes the note, stroke 5 | (swell or derived: not timed) | | |
| 296.00 | Synapse's pen writes the note, stroke 6 | (swell or derived: not timed) | | |
| 296.14 | Synapse's pen writes the note, stroke 7 | (swell or derived: not timed) | | |
| 296.49 | Synapse's pen writes the note, stroke 8 | (swell or derived: not timed) | | |
| 296.61 | Synapse's pen writes the note, stroke 9 | (swell or derived: not timed) | | |
| 296.84 | Synapse's pen writes the note, stroke 10 | (swell or derived: not timed) | | |
| 297.05 | Synapse's pen writes the note, stroke 11 | (swell or derived: not timed) | | |
| 297.30 | Synapse's pen writes the note, stroke 12 | (swell or derived: not timed) | | |
| 297.57 | Synapse's pen writes the signature | (swell or derived: not timed) | | |
| 311.18 | Synapse's pen draws the cloud round 'Reassigning jobs' | (swell or derived: not timed) | | |
| 312.52 | Synapse's pen draws the leader | (swell or derived: not timed) | | |
| 313.02 | Synapse's pen draws the mark | (swell or derived: not timed) | | |
| 313.43 | Synapse's pen writes the note, stroke 1 | (swell or derived: not timed) | | |
| 313.95 | Synapse's pen writes the note, stroke 2 | (swell or derived: not timed) | | |
| 314.29 | Synapse's pen writes the note, stroke 3 | (swell or derived: not timed) | | |
| 314.68 | Synapse's pen writes the note, stroke 4 | (swell or derived: not timed) | | |
| 314.83 | Synapse's pen writes the note, stroke 5 | (swell or derived: not timed) | | |
| 315.16 | Synapse's pen writes the note, stroke 6 | (swell or derived: not timed) | | |
| 315.28 | Synapse's pen writes the note, stroke 7 | (swell or derived: not timed) | | |
| 315.49 | Synapse's pen writes the note, stroke 8 | (swell or derived: not timed) | | |
| 315.71 | Synapse's pen writes the note, stroke 9 | (swell or derived: not timed) | | |
| 315.97 | Synapse's pen writes the note, stroke 10 | (swell or derived: not timed) | | |
| 316.25 | Synapse's pen writes the signature | (swell or derived: not timed) | | |

### stamp

Source: `One Shots/Drums/Misc Percussion/Perc Slap 2.wav`; `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Wood/Wood Dark.aif`; `Loops/Texture/Paper LDre.wav`

Processing: v4 (FIX_PLAN rule 19): the yes signed on a change's note; v3's design: a rubber stamp on the drawing, dry and short (0.15 s; PASSED 0.2 s, not used in v4): a flat slap -3 st (PASSED -4.5) BP 140 Hz-2.6 kHz (the rubber face on the paper) + a soft hit -5 st (-7) LP 900 Hz (the handle's weight) + a dull wood knock -3 st LP 1.5 kHz (the desk) + a 25 ms grain of the paper texture HP 2.5 kHz; HP 90 Hz, -3 dB at 3 kHz; fast peak compressor; world room 8 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 153.12 | 'Ordering parts': the time stamped under the signature, a dry stamp's thump | -1 ms | -12.5 | -27.6 LUFS |
| 186.55 | 'Texting, marking ready': the time stamped under the signature, a dry stamp's thump | -2 ms | -12.5 | -27.4 LUFS |
| 220.89 | 'A shortcut: hand back a bike': the time stamped under the signature, a dry stamp's thump | -2 ms | -11.9 | -27.0 LUFS |
| 298.40 | 'Workload, a new room': the time stamped under the signature, a dry stamp's thump | -1 ms | -12.6 | -27.4 LUFS |
| 317.08 | 'Reassigning jobs': the time stamped under the signature, a dry stamp's thump | -1 ms | -12.0 | -26.9 LUFS |

### pop

Source: `One Shots/Drums/FX Hit/FX Drip 2.wav`

Processing: a water drip tuned up the D major pentatonic, LP 4.2 kHz, HP 250 Hz; six rising pops 75 ms apart for 'six light up', two for 'two rows change'; world room 40 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 164.62 | order 3 lands | -4 ms | -14.3 | -29.5 LUFS |
| 320.70 | two rows change | -3 ms | -14.8 | -27.2 LUFS |

### clunk

Source: `One Shots/Drums/Misc Percussion/Perc Hit Hard.aif`; `One Shots/FX/Impact Short Metal.wav`; `One Shots/Drums/Misc Percussion/Perc Pan.wav`

Processing: the lever's crack (hit, +-1 st) + the jaw's clunk (metal impact -2 st, 35 ms later) + a short pan ring; HP 70 Hz, LP 5 kHz; off-screen: workshop room 75 %, panned right, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 167.42 | repair stand clamp releases: Sofia's | -2 ms | -13.9 | -23.9 LUFS |
| 189.45 | Kwame's | (masked) | -10.7 | -20.3 LUFS |
| 192.21 | Jana's | +2 ms | -12.9 | -23.1 LUFS |
| 222.29 | Tom's Brompton | -2 ms | -12.5 | -23.5 LUFS |

### chime

Source: `One Shots/Instrument/Mallets/Celeste C6.wav`

Processing: the hand-back figure, one note per step: the celeste tuned to D5, F#5, A5, D6 (-10, -6, -3, +2 st), cut to 1.2x the step interval (0.9 s, 0.45 s, 0.3 s: v4's laps in quarters, eighths and triplets on the score's beat), LP 6 kHz; panned left to right across the four stops; world room 35 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 187.46 | hand-back chime 1/4 (the job), lap 1 | -2 ms | -11.3 | -22.5 LUFS |
| 188.21 | hand-back chime 2/4 (the customer), lap 1 | -2 ms | -12.5 | -22.8 LUFS |
| 188.96 | hand-back chime 3/4 (a text), lap 1 | -2 ms | -14.0 | -22.0 LUFS |
| 189.71 | hand-back chime 4/4 (the status), lap 1 | -22 ms | -10.7 | -20.4 LUFS |
| 190.84 | hand-back chime 1/4 (the job), lap 2 | -1 ms | -13.7 | -24.0 LUFS |
| 191.21 | hand-back chime 2/4 (the customer), lap 2 | +0 ms | -13.3 | -22.5 LUFS |
| 191.59 | hand-back chime 3/4 (a text), lap 2 | -1 ms | -12.7 | -20.9 LUFS |
| 191.96 | hand-back chime 4/4 (the status), lap 2 | +0 ms | -12.7 | -20.0 LUFS |
| 193.46 | hand-back chime 1/4 (the job), lap 3 | -2 ms | -19.6 | -29.3 LUFS |
| 193.71 | hand-back chime 2/4 (the customer), lap 3 | +0 ms | -19.6 | -28.5 LUFS |
| 193.96 | hand-back chime 3/4 (a text), lap 3 | +0 ms | -20.1 | -27.5 LUFS |
| 194.21 | hand-back chime 4/4 (the status), lap 3 | +0 ms | -20.1 | -29.1 LUFS |

### chime_chord

Source: `One Shots/Instrument/Mallets/Celeste C6.wav`

Processing: the four notes at once (D5 F#5 A5 D6), 2.6 s, LP 6 kHz; world room 45 %; v4: when the shortcut is made (compose_made) and on Tom's one step

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 210.58 | the shortcut made: the four notes as one chord | -2 ms | -15.9 | -25.6 LUFS |
| 224.22 | Tom's Brompton in one step: the chord once | -2 ms | -18.7 | -28.6 LUFS |

### lamp_on

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: as lamp_click (another take of the same switch)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 232.26 | the desk lamp clicks on: dusk, Martin at Theo's desk | +0 ms | -10.6 | -30.8 LUFS |

### tick

Source: `One Shots/Instrument/Mallets/Celeste C6.wav`

Processing: v4: the Build's six steps, one short celeste note each (0.54 s): D5, F#5, A5, D6, F#6 (-10, -6, -3, +2, +6 st); the sixth (every check, 23 of 23) the fullest: D5 F#5 A5 D6 together, 14 ms apart, 1.1 s; LP 6 kHz HP 250 Hz; panned left to right; world room 35 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 252.49 | build step 1 of 6: one celeste tick | -2 ms | -17.7 | -28.2 LUFS |
| 255.49 | build step 2 of 6: one celeste tick | -2 ms | -16.3 | -26.0 LUFS |
| 259.49 | build step 3 of 6: one celeste tick | -2 ms | -15.9 | -23.9 LUFS |
| 260.59 | build step 4 of 6: one celeste tick | -2 ms | -15.4 | -22.7 LUFS |
| 261.49 | build step 5 of 6: one celeste tick | -2 ms | -14.9 | -24.7 LUFS |
| 263.34 | build step 6 of 6: one celeste tick, the fullest | -2 ms | -11.8 | -19.0 LUFS |

### pencil

Source: `One Shots/Drums/Misc Percussion/Perc Wood Scratch.aif`; `Loops/Texture/Paper LDre.wav`

Processing: graphite on tracing paper: 40 ms Hann grains of the wood scratch (-5 st) overlapped every 18 ms into strokes of 0.15-0.5 s, on the paper texture (LP 2.5 kHz, 40 %), lifts of 0.05-0.18 s between; HP 450 Hz, LP 3.2 kHz (the low-passed scratch); world room 25 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 256.99 | graphite on tracing paper: the walls, the ring round Theo's label | (swell or derived: not timed) | | |
| 259.64 | graphite: the room drawn inside the 2011 outline | (swell or derived: not timed) | | |
| 260.69 | graphite: three empty gauges | (swell or derived: not timed) | | |

### reload

Source: `One Shots/Drums/Misc Percussion/Perc Tiny.wav`; `Loops/Texture/Machine Noise Ambient.wav`

Processing: a 0.55 s burst of the drive's seeks + the fan bed rising and falling over 1.8 s

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 282.36 | the page reloads | +0 ms | -16.7 | -30.5 LUFS |

### paper

Source: `Loops/Texture/Paper LDre.wav`

Processing: v5: the tracing paper lifting off Martin's plan: the paper texture, BP 900 Hz-7 kHz, a soft swell over 0.8 s; world room 30 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 286.66 | the tracing paper lifts away | (swell or derived: not timed) | | |

### bustle

Source: synth: room tone; `Loops/Texture/Nuts and Bolts.wav`; `Loops/Texture/Tea Cups.wav`

Processing: the same, busier (a burst in 65 % of the pauses), and a mug now and then (20 % of the pauses); no voices

| from | to | level | label |
|---|---|---|---|
| 323.40 | 358.88 | 1.0 x 0.0054 RMS | Tuesday workshop bustle (bed; leads the cut) |

### street

Source: synth: traffic; `Loops/Texture/Forest Ambience.wav`

Processing: traffic below the window (synth: a rumble and passing cars, each a filtered noise swell with a slow pan) + birds (HP 1.5 kHz); LP 6 kHz (the window); no voices

| from | to | level | label |
|---|---|---|---|
| 357.58 | 408.46 | 1.0 x 0.0048 RMS | Lisbon: street below the window (bed; leads the cut) |

### cup

Source: `Loops/Texture/Tea Cups.wav`

Processing: one clink from the tea-cups recording (2.865-3.35 s) and a small settle (3.935 s) 75 ms later, HP 350 Hz; Lisbon room 22 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 361.98 | an espresso cup set down on its saucer | -1 ms | -12.8 | -29.9 LUFS |

### coat

Source: `Loops/Texture/Paper LDre.wav`; `One Shots/Drums/Shaker/Shake Maracas Soft.aif`

Processing: the paper rustle -4 st LP 3 kHz (cloth) between two sleeve swishes (soft maracas -10 st LP 2.2 kHz); off-screen: workshop room 45 %, left, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 408.86 | Martin's coat on | -7 ms | -23.1 | -35.6 LUFS |

### keys_jingle

Source: `One Shots/Drums/Misc Percussion/Perc Jingle.wav`

Processing: two overlapping handfuls of the jingle (+-0.5 st), HP 500 Hz, LP 6 kHz; off-screen: workshop room 70 %, panned left, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 409.66 | Martin's keys | -1 ms | -13.6 | -25.2 LUFS |

### door_shop

Source: `One Shots/Drums/Wood/Wood Rough Low.aif`; `One Shots/FX/Foley Door Lock.wav`

Processing: a door = its wooden body (rough low wood -7 st, LP 1.2 kHz) + the latch (the lock's bolt, LP 5 kHz); the back-office door, then 1.7 s later the shop door, bigger, darker (LP 2.5 kHz), further off (90 % room)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 414.08 | the back-office door, then the shop door (o.s.) | -3 ms | -15.4 | -27.2 LUFS |

### street_night

Source: synth: traffic; `Loops/Texture/Wind Air God.wav`

Processing: sparser traffic (synth) + night air (wind, LP 2.5 kHz); LP 4.5 kHz

| from | to | level | label |
|---|---|---|---|
| 415.28 | 442.59 | 1.0 x 0.0039 RMS | a quieter street outside in Lisbon (bed) |

### panel_off

Source: `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: v5: one of Theo's screens snapping off (decision 7): a faint relay tick (the vinyl click +7 st, 20 ms, BP 1.5-7 kHz), the laptop's a touch lower; barely there; Lisbon room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 420.69 | the left monitor snaps off: a faint tick | -1 ms | -35.3 | -57.2 LUFS |
| 420.99 | the right monitor snaps off: a faint tick | -1 ms | -35.3 | -60.2 LUFS |
| 421.99 | the laptop snaps off: a faint tick | -1 ms | -12.4 | -33.4 LUFS |

### door_lisbon

Source: `One Shots/Drums/Wood/Wood Rough Low.aif`; `One Shots/FX/Foley Door Lock.wav`

Processing: the same door, smaller, LP 3.5 kHz, off in Theo's flat (Lisbon room 70 %), right

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 422.49 | the studio door (o.s.) | -3 ms | -12.4 | -27.2 LUFS |

<!-- generated by check.py --sound-md: end -->

## What could be better

- In the dense opening (tabs every 0.34 s with drive chatter between them) the onset column can show a neighbouring
  click; each sound is placed on its cue by construction (the first transient of the clip on the cue time).
- The time-lapse swell and the compressor rise slowly by design and are not timed by onset.
- The grid is locked to the tab change, so a section starts on a bar line, not on its cue. On the v4 clock: Monday's
  walking music starts 1.19 s after its cue (75.34, with the push through the glass); the music comes back 0.31 s
  before the lamp after the lull (159.34); the build starts 0.05 s after its cue, 8 bars before the lift. On the v3
  clock:
  - the build starts 0.65 s after its cue (171.73), 8 bars before the lift;
  - Tuesday's soft picking starts 0.44 s before its cut (one strum rings over the cut);
  - Lisbon's strums start 3.4 s after the cut, after the street has come in.

  "Fussy." is now 16.0 dB clear (v2.4: 9.5 dB).
- The wordless lifts are fader rides, not a different mix. The opening's beds move about 14 dB between a gap (+10) and
  the words (ducked 4 dB), over 1.5 s up and 0.6 s down. They are slow enough to read as the room settling, but listen
  to the opening on headphones before the final mux.
- The loudness range (v4: 12.0 LU; v3 10.8) is set at the low end by the opening's beds at -32 LUFS and, new in v4, by
  Theo's handover beat after "Noted." and the lull's dusk, both wordless and quiet by design. If the phone copy needs
  it under 11 LU, the place to lift is the lull's dusk (foley.LULL_DOWN, -4 dB) and the rain under the handover beat
  (foley.RAIN_LAMP_LIFT), not the music.
- No shutter, door, coat or breath recordings exist in the library: the shutter and the doors are built from metal and
  wood hits and the lock's bolt; the coat from a paper rustle and soft maracas (kept quiet, off-screen); the chair's breath
  out is the tail of a breath riser, kept low under Martin's own sigh.
- The film-pace voices peak harder: the limiter takes up to 2.1 dB on a few plosives.

- The library has no road traffic, so Lisbon's street is part synthesis; it sits low, behind people and birds.
- The radio (scene 1 only) is the library's `Radio Station Search` through a small speaker in another room: very low,
  so it reads as a radio rather than as a programme.
