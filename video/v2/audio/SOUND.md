# Barnaby: the soundtrack

`video/v2/audio/soundtrack.wav` (48 kHz stereo, the cue sheet's length: 316.54 s for the v4 clock of 27 Nov, with
the real cast's takes, Barnaby as the ElevenLabs takes, Martin's line 55 as a temporary Kokoro read, and the 9 s end
card) and its stems `music.wav` + `sfx.wav` + `voice.wav`, which sum to it; `sfx.wav` is `effects.wav` +
`ambience.wav` (kept whole because the DubMate backing is music + sfx). The film's `render.js mux` reads
`soundtrack.wav`. All wav files are gitignored; this file and the scripts are the record.

```
runtime/audio/.venv/Scripts/python video/v2/audio/score_v2.py     # music (VSTs) + foley + voices -> mix and master
runtime/audio/.venv/Scripts/python video/v2/audio/check.py --sound-md --levels   # measure; rewrite the tables below
runtime/audio/.venv/Scripts/python video/v2/audio/foley.py     # every one-shot alone -> .cache/audio/foley_reel.wav
runtime/audio/.venv/Scripts/python video/v2/audio/retake.py    # a new take in takes/ (line 55) -> clock, captions, mix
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

Line 55 ("And when you're in Lisbon... who looks after all this, then?", Martin, off-screen from the workshop at 2.6 s)
is a Kokoro read until the director's take lands. Only recorded takes get a speaker's mic chain (`score_v2.is_take`):
- **The Kokoro read** gets the shared chain: HP 75 Hz, the de-esser, the compressor, the same loudness as every line,
  and the off-screen high-cut and farther room. It gets no Supertone Clear and no match EQ.
- **The take** gets Martin's whole chain with no edit: Supertone Clear at Ambience -60 dB, then Martin's match EQ, which
  it joins (his curve is then fitted on 19 takes, not 18), and the rest as above.

To drop the take in:

```
# save the take as video/v2/audio/takes/55_Martin.wav (same mic and room as his other takes), then:
runtime/audio/.venv/Scripts/python video/v2/audio/retake.py
node video/v2/film/render.js mux --name=barnaby_v3
```

`retake.py` runs, in order and each in its own venv, and stops at the first failure:
1. `voices.py --only none` copies the take over the placeholder;
2. `layout.py` re-lays the clock. Line 55 stays pinned by its speech onset and nothing is placed from it, so nothing
   else moves;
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
| integrated loudness | -16 LUFS | -16.0 LUFS (ffmpeg ebur128), -16.07 (pyloudnorm) |
| true peak | <= -1 dBTP | -1.8 dBTP (ffmpeg, 4x), -1.8 dBTP (4x polyphase) |
| loudness range | 10-11 LU or less | 12.0 LU (-26.6 to -14.6 LUFS short-term, 10th to 95th percentile) |
| the beds before the first words (0-2.6 s) | about -32 LUFS short-term | -32.8 LUFS over the 3 s before them (BS.1770; ebur128's short-term starts at 3 s) |
| the first words (2.6 s) | no 25 LU jump | momentary -31.9 LUFS before (median, 0.6-2.5 s), -12.6 LUFS at the words (max, first second): 19.3 LU |
| format | 48 kHz stereo | 48000 Hz, 2 ch, PCM_16, 316.54 s (film 316.54 s) |
| music + effects + ambience + voice = soundtrack | exact | max difference -76.3 dBFS (dither) |
| sfx.wav = effects + ambience | exact | max difference -84.3 dBFS (dither) |
| stems, integrated | - | music -22.1 LUFS, effects -28.6 LUFS, ambience -38.3 LUFS, voice -15.0 LUFS |
| dialogue over everything under it | always clear | min 13.5 dB (line 22), median 19.8 dB over 55 lines (RMS in each line's speech window) |
| voices, level per speaker | consistent | Martin -15.2 LUFS (-16.7..-13.0, 19 lines, cached/take); Theo -15.8 LUFS (-18.2..-14.3, 10 lines, take); Barnaby -14.4 LUFS (-14.9..-13.3, 23 lines, take); Priya -13.9 LUFS (-14.3..-13.3, 3 lines, take) |
| effects on their cues | on the cue | 142 one-shots: median 2 ms, max 30 ms from cue to the first rise in the effects stem |

## Levels by category, against the dialogue

Each category re-rendered alone with the mix's ducking and master gain. The dialogue's reference: its typical short-term (3 s) level -16.5 LUFS and typical momentary (400 ms) level -15.3 LUFS while someone speaks (voice stem: peak -1.5 dBFS, integrated -15.0 LUFS). Targets (v2.4): beds 4-6 dB under v2.3's -14 to -20 LU, so about -20 to -30 LU under the dialogue (short-term max), the opening's rain and fan at the quiet end; foley and UI never louder than a voice (momentary max under the dialogue's typical momentary level). v3: the opening's beds come up where nobody speaks (about -32 LUFS short-term together), so their maxima here are those wordless stretches; under the words they are as in v2.4.

| category | peak dBFS | short-term max LUFS (vs dialogue) | momentary max LUFS (vs dialogue) | integrated while playing LUFS (vs dialogue) |
|---|---|---|---|---|
| rain | -20.2 | -29.5 (-13.1 LU) | -29.1 (-13.8 LU) | -36.5 (-20.0 LU) |
| fan (2009 PC) | -26.8 | -37.1 (-20.6 LU) | -35.0 (-19.7 LU) | -39.7 (-23.2 LU) |
| radio (scene 1) | -27.6 | -41.1 (-24.6 LU) | -38.0 (-22.7 LU) | -44.7 (-28.2 LU) |
| room tone (back office) | -24.3 | -36.2 (-19.7 LU) | -35.2 (-19.9 LU) | -40.8 (-24.3 LU) |
| workshop | -19.4 | -37.7 (-21.2 LU) | -33.6 (-18.3 LU) | -46.5 (-30.0 LU) |
| workshop, Tuesday | -22.6 | -38.8 (-22.3 LU) | -35.4 (-20.1 LU) | -44.6 (-28.1 LU) |
| Lisbon street | -30.4 | -41.0 (-24.5 LU) | -39.0 (-23.7 LU) | -43.7 (-27.2 LU) |
| Lisbon street, night | -29.8 | -39.5 (-23.0 LU) | -38.7 (-23.4 LU) | -43.5 (-27.0 LU) |
| foley | -4.2 | -27.8 (-11.3 LU) | -23.6 (-8.3 LU) | -31.3 (-14.8 LU) |
| UI (clicks, reload, pops, ticks) | -10.6 | -26.2 (-9.7 LU) | -19.4 (-4.1 LU) | -31.9 (-15.4 LU) |
| worlds (steps, chimes, drawer, soft bells, swell, stamps, pen, pencil, hologram) | -10.3 | -23.9 (-7.4 LU) | -20.6 (-5.3 LU) | -27.3 (-10.8 LU) |
| the bell | -6.3 | -25.2 (-8.8 LU) | -17.2 (-1.9 LU) | -24.2 (-7.7 LU) |

## Loudness over time (ffmpeg ebur128)

Momentary (400 ms) and short-term (3 s) loudness of soundtrack.wav, once a second, where the critique found dead air (the windows end at the time shown).

**the opening, 0-10 s**

| t (s) | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| M | -120.7 | -33.6 | -31.4 | -14.2 | -17.1 | -15.5 | -19.0 | -37.3 | -34.3 | -30.7 | -27.3 |
| S | -120.7 | -120.7 | -120.7 | -22.5 | -18.4 | -16.9 | -17.1 | -19.8 | -23.7 | -33.0 | -31.1 |

**the lull, 155.55-159.65 s**

| t (s) | 155 | 156 | 157 | 158 | 159 | 160 | 161 |
|---|---|---|---|---|---|---|---|
| M | -28.0 | -31.8 | -30.0 | -24.4 | -27.3 | -25.6 | -27.9 |
| S | -16.0 | -18.0 | -21.7 | -28.5 | -26.4 | -25.9 | -26.0 |

**the Build gap, 179.29-189.29 s**

| t (s) | 179 | 180 | 181 | 182 | 183 | 184 | 185 | 186 | 187 | 188 | 189 | 190 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M | -13.5 | -43.2 | -22.1 | -22.0 | -20.9 | -27.1 | -19.0 | -22.6 | -21.6 | -20.2 | -20.7 | -37.7 |
| S | -14.4 | -16.1 | -18.4 | -24.0 | -22.7 | -23.3 | -23.5 | -24.0 | -22.8 | -23.1 | -22.1 | -21.4 |

**the end card, 306.54 s to the end**

| t (s) | 306 | 307 | 308 | 309 | 310 | 311 | 312 | 313 | 314 | 315 | 316 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| M | -22.6 | -25.6 | -25.3 | -27.5 | -22.1 | -25.6 | -29.0 | -28.8 | -32.3 | -41.0 | -50.1 |
| S | -24.9 | -23.9 | -23.8 | -24.2 | -25.1 | -24.4 | -25.1 | -26.1 | -29.1 | -32.0 | -35.5 |

## Key moments (excerpts in .cache/audio/excerpts/)

| moment | excerpt | excerpt loudness | at the event: peak / loudest 400 ms | stems RMS at the event (dBFS) |
|---|---|---|---|---|
| s1_first_words | 0.0-5.6 s | -16.4 LUFS | -1.8 dBFS / -12.9 LUFS | music -200.0, effects -96.3, ambience -40.3, voice -17.0 |
| s2_bell_arrival | 37.34-43.34 s | -23.1 LUFS | -6.0 dBFS / -17.0 LUFS | music -33.7, effects -23.3, ambience -33.2, voice -96.3 |
| s2_hologram_builds | 41.64-46.64 s | -16.8 LUFS | -2.6 dBFS / -22.2 LUFS | music -36.8, effects -38.3, ambience -37.3, voice -21.7 |
| s2_handover_beat | 64.86-71.15 s | -28.2 LUFS | -12.5 dBFS / -27.1 LUFS | music -61.0, effects -39.2, ambience -31.4, voice -200.0 |
| s4_key_turn | 104.71-109.01 s | -18.3 LUFS | -4.3 dBFS / -18.0 LUFS | music -21.5, effects -32.3, ambience -46.6, voice -96.5 |
| s5_compose_lapse | 143.73-150.03 s | -18.1 LUFS | -7.0 dBFS / -19.0 LUFS | music -22.1, effects -31.5, ambience -42.6, voice -96.4 |
| s6_lull | 154.55-161.15 s | -25.9 LUFS | -16.1 dBFS / -30.6 LUFS | music -43.1, effects -41.0, ambience -38.8, voice -96.4 |
| s6_build_ticks | 176.59-190.44 s | -19.3 LUFS | -10.4 dBFS / -18.8 LUFS | music -31.9, effects -25.1, ambience -45.0, voice -96.7 |
| s6_click_tab_change | 204.84-209.84 s | -15.6 LUFS | -2.1 dBFS / -15.6 LUFS | music -44.0, effects -37.2, ambience -49.8, voice -20.3 |
| s9_final_bell | 297.34-303.34 s | -23.3 LUFS | -7.3 dBFS / -16.8 LUFS | music -24.0, effects -23.9, ambience -43.4, voice -96.3 |
| s9_end_card | 305.54-316.54 s | -25.5 LUFS | -15.9 dBFS / -24.3 LUFS | music -26.9, effects -96.3, ambience -40.9, voice -96.3 |

## Effect cues: source and processing

Core Library paths are under `C:/ProgramData/Ableton/Live 12 Suite/Resources/Core Library/Samples/`. Measured: onset = cue to the first rise in the effects stem; peak and loudest 400 ms of the effects stem alone (0-0.6 s after the cue; overlapping sounds count).

### rain

Source: `Loops/Texture/Rain and Train.wav`

Processing: rain on the window: random 7-15 s stretches of the steady rain (2 s crossfades), HP 110 Hz, LP 7.5 kHz, -3 dB shelf above 2.5 kHz (the glass), gentle peak compression; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4; from Theo's handover beat after 'Noted.' (v3: the key) to Monday a further 3 dB: the rain carries the handover, the lamp-off and the time-lapse

| from | to | level | label |
|---|---|---|---|
| 0.00 | 72.75 | 1.0 x 0.003 RMS | rain on the window (bed) |
| 282.26 | 316.54 | 0.8 x 0.003 RMS | rain returns over the shop (bed; leads the cut) |

### office_night

Source: synth: room tone; `Loops/Texture/Machine Noise Ambient.wav`

Processing: a low room tone (synth: brown noise LP 160 Hz) with the machine loop -5 st LP 400 Hz under it; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4

| from | to | level | label |
|---|---|---|---|
| 0.00 | 72.75 | 1.0 x 0.003 RMS | the back office at night (derived: scenes 1-2) |
| 283.26 | 316.54 | 0.8 x 0.003 RMS | the back office at night (derived: scene 9) |

### radio

Source: `Loops/Texture/Radio Station Search.wav`

Processing: the radio recording through a small speaker (BP 450 Hz-3 kHz, +4 dB at 1.1 kHz, soft saturation, LP 2.4 kHz), panned right, very low; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4

| from | to | level | label |
|---|---|---|---|
| 0.40 | 71.75 | 0.55 x 0.0021 RMS | a radio far off in the workshop (bed) |

### fan

Source: `Loops/Texture/Machine Noise Ambient.wav`

Processing: the machine loop varispeeded up from 25 % over 1.6 s (the fan spinning up), BP 70 Hz-3.2 kHz, panned left; v3: up 10 dB where nobody speaks in scenes 1-2 (score_v2.wordless: from 0.35 s after a line, over 1.5 s; down by 0.45 s into the next), so the opening sits at about -32 LUFS short-term; under the words as in v2.4

| from | to | level | label |
|---|---|---|---|
| 0.60 | 72.35 | 1.0 x 0.002 RMS | PC fan spins up, then hums (bed) |

### hdd

Source: `One Shots/Drums/Misc Percussion/Perc Tiny.wav`

Processing: 10 ms grains of the tiny perc (-3..+2 st) at irregular seek intervals, HP 400 Hz, LP 6.5 kHz, a +5 dB resonance at 900 Hz (the drive cage); under the desk, left; office room 12 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 4.20 | hard drive chatter | +0 ms | -23.0 | -38.9 LUFS |
| 12.15 |  | -30 ms | -14.5 | -34.3 LUFS |
| 13.80 |  | -30 ms | -14.1 | -32.9 LUFS |
| 14.90 |  | -30 ms | -13.9 | -32.5 LUFS |

### footsteps

Source: `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Wood/Wood Under The Rug.wav`; `One Shots/Drums/Wood/Wood Clog Medium.wav`; `One Shots/Drums/Wood/Wood Rough Low.aif`

Processing: Martin's shoes on the back office's floorboards, a step every 0.55 s (+-0.04) over the cue: the sole's weight (soft hit -8 st LP 700 Hz), the heel (the muffled wood knock -3 st LP 2.2 kHz) and the board (the wood clack -9 st LP 1.6 kHz, 40 %); the boards creak under the third and fifth (rough wood -9 st LP 1.1 kHz); a little louder as he comes in; HP 60 Hz; office room 20 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 6.20 | Martin walks in over the old floorboards: wooden footsteps under the approach | -6 ms | -21.1 | -39.3 LUFS |

### chair

Source: `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Wood/Wood Rough Low.aif`; `One Shots/Drums/FX Hit/FX Squeak.aif`; `One Shots/FX/Riser Taka Breath.wav`

Processing: the cushion (soft hit -8 st LP 500 Hz), the seat's creak (rough wood -5 st LP 2.5 kHz), the spring's squeak -7 st LP 4 kHz, and a breath out 0.45 s later (the breath riser's tail, BP 250 Hz-2.8 kHz); office room 20 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 9.70 | Martin sits at the PC (out of frame): a chair creak and a breath out | -2 ms | -16.0 | -29.7 LUFS |
| 23.60 | Martin gets up: a chair creak (out of frame) | -2 ms | -15.2 | -32.6 LUFS |
| 33.90 | Theo sits at the PC: a chair creak | -2 ms | -18.4 | -32.0 LUFS |
| 75.15 | a chair creaks: Martin sits, a breath out | -30 ms | -16.0 | -28.7 LUFS |
| 158.85 | Martin sits again: a chair creak and a breath out | +6 ms | -14.5 | -28.7 LUFS |

### tab

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: old shop mouse: the cassette's latch (from 46 ms) -1 st (down) + vinyl click +4 st 85 ms later (up); HP 380 Hz, LP 9 kHz, +3 dB at 2.6 kHz; fast peak compressor; a little width; office room 22 %; pan follows the tab a little

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 11.00 |  | -8 ms | -14.7 | -35.4 LUFS |
| 11.55 |  | -8 ms | -14.5 | -35.3 LUFS |
| 12.10 |  | -8 ms | -14.5 | -33.7 LUFS |
| 12.65 |  | -8 ms | -14.3 | -35.3 LUFS |
| 13.20 |  | -8 ms | -14.2 | -35.3 LUFS |
| 13.75 |  | -8 ms | -14.1 | -32.2 LUFS |
| 14.30 |  | -30 ms | -14.0 | -35.3 LUFS |
| 14.85 |  | -8 ms | -13.9 | -31.5 LUFS |
| 15.40 |  | -8 ms | -13.9 | -35.2 LUFS |
| 19.77 |  | -8 ms | -16.4 | -37.3 LUFS |
| 20.71 |  | -8 ms | -16.3 | -37.3 LUFS |

### tape

Source: `One Shots/Drums/Wood/Guiro C78 Long.aif`; `Loops/Texture/Vinyl Dirt 1.wav`; `One Shots/Drums/Clap/Clap Tear.wav`

Processing: parcel tape off a roll: three copies of the guiro's scrape at 1.2x, 1.3x and 1.42x (offset, each speeding up 25 % over the 0.55 s pull: a dense ratchet without pitching it up), HP 700 Hz LP 5 kHz (4th order), with vinyl dirt at 1.3x (BP 1.2-6 kHz, 35 %) for the adhesive, then the tear -2 st LP 6 kHz; HP 300 Hz; off-screen right (Theo packing), office room 30 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 18.90 | parcel tape torn off a roll, off-screen right: Theo packing his box | -8 ms | -17.1 | -33.9 LUFS |

### radio_off

Source: `One Shots/Drums/Misc Percussion/Click Vinyl.wav`; `One Shots/Drums/Wood/Wood Insert Cassette.wav`

Processing: a dry switch: vinyl click -2 st + the cassette latch -5 st, HP 300 Hz, LP 6 kHz; through the workshop door (workshop room 60 %, right); the radio bed stops on it

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 23.94 | the workshop radio clicks off (o.s.) | +0 ms | -15.2 | -34.6 LUFS |

### shutter

Source: `One Shots/Drums/Misc Percussion/Perc Metallic Clatter.aif`; `Loops/Texture/Machine Noise Ambient.wav`; `One Shots/FX/Impact Short Metal.wav`

Processing: the metallic clatter -5 st, looped (forward, reversed) to the cue's length and pulsed at 9-14 slats a second, BP 250 Hz-4.5 kHz, a little rumble (machine loop -8 st LP 300 Hz), and the bottom bar landing (metal impact -4 st, LP 3.5 kHz) at the end; off-screen: workshop room 85 %, right, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 24.44 | Martin pulls the shop shutter down for the night (o.s.) | +14 ms | -13.2 | -24.2 LUFS |

### tab_close

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: as tab, a little lighter

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 34.52 |  | -8 ms | -16.4 | -34.1 LUFS |
| 34.76 |  | -8 ms | -16.5 | -34.0 LUFS |
| 35.00 |  | +0 ms | -16.5 | -34.4 LUFS |
| 35.24 |  | -8 ms | -16.6 | -34.8 LUFS |
| 35.48 |  | -8 ms | -16.8 | -37.8 LUFS |
| 36.04 |  | -8 ms | -16.8 | -37.7 LUFS |
| 36.49 |  | -8 ms | -17.0 | -37.8 LUFS |
| 36.94 |  | -8 ms | -17.1 | -37.8 LUFS |
| 37.39 |  | -8 ms | -17.1 | -37.8 LUFS |

### dblclick

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: the shop mouse (as mouse_click) twice, 0.16 s apart (the pointer's presses), the second at 85 % weight; office room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 38.12 | Theo double-clicks the Barnaby icon beside Shop System (the second click 0.16 s after the first, as the pointer presses) | -8 ms | -10.6 | -28.9 LUFS |

### bell

Source: `One Shots/Drums/Bell/Bell Cash.aif`; modal ring (fitted to the sample)

Processing: the counter bell: Bell Cash tuned +0.3 st to E6; the recording's strike for 0.2 s, then a modal ring fitted to its own four partials (1318, 1998, 3009, 8700 Hz: amplitude and phase measured at 0.2 s; T60 5.0, 1.8, 3.4, 1.0 s; slow doublet beats), a raised-cosine hand-over over 0.25 s with the recording kept at 30 % under it; HP 400 Hz; office room 35 % (50 % for the last bell) plus an air halo in the world room; the score ducks 3 dB for the last one

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 38.84 | the brass bell: the app's first paint, the empty page (dark), the welcome mark rings | +0 ms | -6.3 | -17.2 LUFS |
| 298.84 | the real bell, once | +0 ms | -7.8 | -17.9 LUFS |

### mouse_click

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: the shop: as tab (the old shop mouse). Lisbon: Theo's modern mouse, +2.5 st, shorter, HP 600 Hz, +3 dB at 3.4 kHz, Lisbon room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 40.09 | Theo clicks 'Connect a system' | +0 ms | -11.7 | -24.1 LUFS |
| 42.14 | Connect: 'Reading the shop's back office...' | -8 ms | -11.5 | -32.6 LUFS |
| 65.86 | Theo clicks the sun: the app turns light, his last act, handing it to Martin | -8 ms | -12.3 | -33.3 LUFS |
| 66.85 | he restores Barnaby's window into its slot beside the back office | -8 ms | -12.2 | -33.1 LUFS |
| 67.85 | he closes it: the bell stays pinned on the taskbar | -8 ms | -12.2 | -33.2 LUFS |
| 77.17 | Martin clicks the pinned bell on the taskbar ('Right.' to himself) | -8 ms | -13.8 | -34.7 LUFS |
| 105.21 | Give him the key | -8 ms | -11.1 | -32.0 LUFS |
| 115.57 | Martin clicks Theo's 'Purchase Orders' link | -8 ms | -10.7 | -31.5 LUFS |
| 125.64 | the texting key: yes, on 'Go' | -8 ms | -12.6 | -33.7 LUFS |
| 126.51 | the marking-ready key: yes | -8 ms | -12.7 | -33.6 LUFS |
| 142.47 | the shortcut card: yes, at the end of 'Can you?' | -8 ms | -12.7 | -33.6 LUFS |
| 168.07 | the arrow clicks Reports (coming soon!!): the Coming soon!! page opens | -8 ms | -13.9 | -34.9 LUFS |
| 205.84 |  | -8 ms | -12.4 | -33.3 LUFS |
| 219.66 | the reassign key: yes | -8 ms | -12.7 | -33.6 LUFS |
| 237.54 | Priya clicks 'What he can do' in the pause after 'Fair.' | -8 ms | -13.7 | -34.7 LUFS |
| 257.89 | Theo clicks 'Connect a system': the form opens | -8 ms | -11.6 | -33.5 LUFS |
| 263.50 | Connect | -8 ms | -13.5 | -35.6 LUFS |

### typing

Source: `Multisamples/Upright Home Piano/Upright Home Piano Keys Clacking Noises.aif`; `One Shots/Drums/Misc Percussion/Perc Plastic 1.wav`; `One Shots/Drums/Misc Percussion/Perc Plastic 2.wav`; `One Shots/Drums/Wood/Wood Prod Soft.wav`

Processing: v4, the old shop keyboard (Theo types 'the shop's back office'): 22 keys spread over the cue (a developer's speed), each the upright piano's key-bed clack (one of eight, cut from its transient, +4.5 st +-1: a keyboard's size; the space bar +1.5 st and heavier) with the keycap's plastic tap (two samples, LP 6 kHz, 30 %) and a soft return (the wooden prod +3 st, 60-90 ms later, 12 %); HP 260 Hz, LP 8.5 kHz, -5 dB at 500 Hz, +2 dB at 2 kHz; office room 18 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 40.29 | Theo types 'the shop's back office' on the old keyboard, quietly (trim d: 1.3 s) | +0 ms | -11.7 | -23.5 LUFS |

### keystroke

Source: `Multisamples/Upright Home Piano/Upright Home Piano Keys Clacking Noises.aif`; `One Shots/Drums/Misc Percussion/Perc Plastic 2.wav`; `One Shots/Drums/Wood/Wood Prod Soft.wav`

Processing: one key of the same keyboard pressed firmly (the Tab key): a key-bed clack +3 st, the plastic -2 st, the return 85 ms later; office room 18 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 41.64 | the Tab key: a jump cut, C:\Shop\BackOffice and http://localhost:8101 filled | +0 ms | -11.5 | -28.4 LUFS |

### shimmer

Source: `One Shots/FX/Riser White Noise.wav`; `Loops/Texture/Grainy Electric Shield.aif`; `One Shots/Drums/Misc Percussion/Perc Ping.wav`

Processing: the hologram building (stereo): the riser's white noise varispeeded to the cue, band-passed and swept 1.2 -> 5 kHz (Q 1.2), with the grainy electric texture (HP 900 Hz LP 3.5 kHz, 35 %) under it, rising over the first 45 %; and 23 soft ticks (the ping -5 st, 50 ms, LP 6 kHz HP 800 Hz), quicker as it goes, panned -0.45 -> +0.45 with the scan plane; world room 35 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 43.14 | the hologram builds behind the scan plane: a rising shimmer with 23 soft ticks, one per endpoint | (swell or derived: not timed) | | |

### lit

Source: `One Shots/Drums/Misc Percussion/Perc Glass Low.aif`

Processing: the glass tone tuned up the D major pentatonic, one per lit endpoint (D6 E6 F#6 A6 B6 D7), 0.5 s, LP 7 kHz HP 400 Hz; panned left to right; world room 40 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 54.35 | the six that only read turn white, each with its GET callout: 1 of 6 | -2 ms | -21.5 | -35.0 LUFS |
| 54.63 | the six that only read turn white, each with its GET callout: 2 of 6 | +0 ms | -21.6 | -34.6 LUFS |
| 54.91 | the six that only read turn white, each with its GET callout: 3 of 6 | +0 ms | -22.5 | -34.2 LUFS |
| 55.19 | the six that only read turn white, each with its GET callout: 4 of 6 | +0 ms | -21.8 | -34.5 LUFS |
| 55.47 | the six that only read turn white, each with its GET callout: 5 of 6 | +0 ms | -21.8 | -35.1 LUFS |
| 55.75 | the six that only read turn white, each with its GET callout: 6 of 6 | +0 ms | -21.8 | -37.7 LUFS |

### lamp_click

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: vinyl click +2 st, then the cassette latch -4 st 12 ms later; HP 250 Hz, LP 8 kHz, +2 dB at 1.8 kHz; fast compressor; panned left (the lamp); office room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 69.55 | the lamp clicks off | -2 ms | -10.9 | -31.7 LUFS |

### timelapse

Source: `One Shots/FX/Swell Short Noise.wav`; `One Shots/FX/Bowl Swell B1.aif`

Processing: a noise swell varispeeded to the cue's length, LP 4.5 kHz, with a singing bowl +3 st (B -> D) LP 1.5 kHz; world room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 71.15 | time passes: a soft swell | (swell or derived: not timed) | | |
| 144.23 | time passes: the 45 s of work in 3.3 s | (swell or derived: not timed) | | |
| 156.65 | time passes: afternoon to dusk | (swell or derived: not timed) | | |

### workshop

Source: synth: room tone; `Loops/Texture/Nuts and Bolts.wav`

Processing: room tone (synth) + tools now and then (the parts trays: nuts and bolts, BP 300 Hz-5 kHz, peak-compressed hard so no clink pokes out), thinned in v2.4: only in the pauses between lines (from 0.4 s after one to 0.5 s before the next), a 0.6-1.6 s burst in half the pauses of 1.2 s or more, quieter; no voices, no radio; v4, the lull: up 6 dB on the cut to the empty desk with the tools going (he's back at the bikes), thinned to room tone (-4 dB, no tools) through the dissolve to dusk, back over 1.5 s after the lamp

| from | to | level | label |
|---|---|---|---|
| 73.15 | 225.66 | 1.0 x 0.0039 RMS | workshop morning bed: room, radio, tools |

### freewheel

Source: `One Shots/Drums/Misc Percussion/Perc Tiny.wav`

Processing: 12 ms grains of the tiny perc +6 st at 24 Hz slowing to 5 Hz, HP 1.5 kHz; off-screen: workshop room; v4: the cue's own length (the lull's wheel spins down over 2.4 s)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 74.75 |  | +0 ms | -16.0 | -28.5 LUFS |
| 155.75 | a wheel spins down in the workshop (the lull) | +0 ms | -17.5 | -33.1 LUFS |

### talk_press

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`

Processing: Martin holds 'Hold to talk' (scenes 3-6): the shop mouse's latch alone (the cassette's latch from 46 ms, -1.5 st +-0.6), HP 380 Hz, LP 7 kHz, +1.5 dB at 2.6 kHz; softer than a click; office room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 78.14 | Martin holds 'Hold to talk' for line 9: the shop mouse's button down | -9 ms | -17.2 | -38.1 LUFS |
| 81.17 | Martin holds 'Hold to talk' for line 11: the shop mouse's button down | -8 ms | -16.6 | -37.6 LUFS |
| 94.86 | Martin holds 'Hold to talk' for line 13: the shop mouse's button down | -8 ms | -15.6 | -36.6 LUFS |
| 112.68 | Martin holds 'Hold to talk' for line 17: the shop mouse's button down | -8 ms | -15.8 | -36.9 LUFS |
| 119.57 | Martin holds 'Hold to talk' for line 18: the shop mouse's button down | +0 ms | -16.0 | -37.4 LUFS |
| 160.65 | Martin holds 'Hold to talk' for line 28: the shop mouse's button down | -8 ms | -13.6 | -34.5 LUFS |
| 172.34 | Martin holds 'Hold to talk' for line 31: the shop mouse's button down | -8 ms | -15.6 | -36.6 LUFS |
| 198.74 | Martin holds 'Hold to talk' for line 34: the shop mouse's button down | -8 ms | -15.6 | -36.6 LUFS |
| 218.48 | Martin holds 'Hold to talk' for line 38: the shop mouse's button down | -8 ms | -16.1 | -37.3 LUFS |

### talk_release

Source: `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: he lets go: the mouse's click coming up (vinyl click +4 st, 35 ms), the same filters, about a third of the press's level; office room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 79.12 | he lets go after line 9: the button up, lighter | -2 ms | -24.0 | -41.6 LUFS |
| 84.78 | he lets go after line 11: the button up, lighter | +0 ms | -23.5 | -41.2 LUFS |
| 96.92 | he lets go after line 13: the button up, lighter | -2 ms | -23.9 | -41.6 LUFS |
| 113.67 | he lets go after line 17: the button up, lighter | -2 ms | -23.9 | -41.7 LUFS |
| 121.29 | he lets go after line 18: the button up, lighter | -2 ms | -23.9 | -41.7 LUFS |
| 163.33 | he lets go after line 28: the button up, lighter | -2 ms | -23.9 | -41.7 LUFS |
| 174.15 | he lets go after line 31: the button up, lighter | -2 ms | -23.1 | -40.8 LUFS |
| 199.76 | he lets go after line 34: the button up, lighter | -2 ms | -23.9 | -41.7 LUFS |
| 219.08 | he lets go after line 38: the button up, lighter | -2 ms | -12.7 | -41.7 LUFS |

### compressor

Source: `Loops/Texture/Machine Noise Ambient.wav`; `Loops/Texture/Sink Noise.wav`

Processing: a 1.2 s run: the machine loop varispeed-spun up (0.55 -> 1.0 in 0.35 s), LP 2.2 kHz, a 9-24 Hz chug, air hiss (sink noise, BP 1.2-6 kHz); off-screen: workshop room 80 %, panned right

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 83.58 |  | (swell or derived: not timed) | | |

### step

Source: `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Instrument/Mallets/Marimba Cloth C3.aif`

Processing: a soft hit -5 st LP 1.4 kHz + a cloth-mallet marimba note an octave down (D or A, alternate feet) LP 900 Hz; Barnaby's world room 30 %; alternate pan +-0.08 (the marimba is on D or A)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 86.32 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | -2 ms | -22.8 | -38.1 LUFS |
| 86.79 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | +0 ms | -28.3 | -43.7 LUFS |
| 87.26 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | +0 ms | -28.3 | -42.8 LUFS |
| 87.72 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | -1 ms | -28.9 | -43.5 LUFS |
| 88.19 | Barnaby walks the workshop floor to drawer 1 (derived from marks.walk, marks.pads_callout) | -1 ms | -30.3 | -45.7 LUFS |
| 127.09 | hand-back 1, stop 1 of 4: the job | -2 ms | -14.1 | -24.5 LUFS |
| 127.84 | hand-back 1, stop 2 of 4: the customer | +0 ms | -10.3 | -21.9 LUFS |
| 128.59 | hand-back 1, stop 3 of 4: a text | +0 ms | -13.6 | -21.5 LUFS |
| 129.34 | hand-back 1, stop 4 of 4: the status | +0 ms | -11.1 | -19.3 LUFS |
| 130.84 | hand-back 2, stop 1 of 4: the job | -2 ms | -14.0 | -24.2 LUFS |
| 131.22 | hand-back 2, stop 2 of 4: the customer | +1 ms | -13.2 | -22.7 LUFS |
| 131.59 | hand-back 2, stop 3 of 4: a text | +0 ms | -12.7 | -21.1 LUFS |
| 131.97 | hand-back 2, stop 4 of 4: the status | -1 ms | -11.6 | -20.2 LUFS |
| 133.34 | hand-back 3, stop 1 of 4: the job | -2 ms | -19.9 | -29.4 LUFS |
| 133.59 | hand-back 3, stop 2 of 4: the customer | +0 ms | -20.3 | -28.8 LUFS |
| 133.84 | hand-back 3, stop 3 of 4: a text | +0 ms | -20.3 | -27.7 LUFS |
| 134.09 | hand-back 3, stop 4 of 4: the status | +0 ms | -20.3 | -29.3 LUFS |

### drawer

Source: `One Shots/Drums/Misc Percussion/Perc Wood Scratch.aif`; `One Shots/Drums/Wood/Wood Dry Low.aif`

Processing: the wood scratch -7 st (a slow slide, LP 3.5 kHz, rising) and a dry wood knock -3 st as it stops; world room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 91.46 | drawer 1 of the parts cabinet slides open in the shelf shot (derived from marks.shelf) | +0 ms | -17.1 | -31.1 LUFS |

### key_turn

Source: `One Shots/FX/Foley Door Lock.wav`

Processing: the lock recording as is (lead-in trimmed): the key in, the turn, the bolt; HP 140 Hz, LP 11 kHz, -2 dB at 3.2 kHz; fast compressor; office room 25 %; the score ducks 5 dB around it

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 106.51 | a real key turning in a lock | -6 ms | -4.2 | -24.9 LUFS |

### pen

Source: `Loops/Texture/Paper LDre.wav`

Processing: ink on paper: the paper texture in strokes (writing a note: 0.08-0.32 s with a 7-11 Hz flutter for the letters' loops; drawing the passage: 0.3-0.8 s, steadier), HP 1.8 kHz, LP 6 kHz; world room 25 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 107.20 | Synapse's pen writes the note for 'Ordering parts' | (swell or derived: not timed) | | |
| 126.96 | Synapse's pen writes the note for 'Texting, marking ready' | (swell or derived: not timed) | | |
| 144.43 | Synapse's pen draws the passage | (swell or derived: not timed) | | |
| 147.98 | Synapse's pen writes the note for 'A shortcut: hand back a bike' | (swell or derived: not timed) | | |
| 210.54 | Synapse's pen writes the note for 'Workload, a new room' | (swell or derived: not timed) | | |
| 219.96 | Synapse's pen writes the note for 'Reassigning jobs' | (swell or derived: not timed) | | |

### bell_soft

Source: `One Shots/Drums/Bell/Bell Cash.aif`; modal ring (fitted to the sample)

Processing: the same bell, its strike rounded (12 ms attack) and darker (LP 3.8 kHz), lower, world room 70 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 107.41 | the bell's soft confirm | +0 ms | -14.2 | -22.3 LUFS |
| 210.04 | a new room | +0 ms | -15.2 | -23.3 LUFS |

### stamp

Source: `One Shots/Drums/Misc Percussion/Perc Slap 2.wav`; `One Shots/Drums/Misc Percussion/Perc Hit Soft.aif`; `One Shots/Drums/Wood/Wood Dark.aif`; `Loops/Texture/Paper LDre.wav`

Processing: v4 (FIX_PLAN rule 19): the yes signed on a change's note; v3's design: a rubber stamp on the drawing, dry and short (0.15 s; PASSED 0.2 s, not used in v4): a flat slap -3 st (PASSED -4.5) BP 140 Hz-2.6 kHz (the rubber face on the paper) + a soft hit -5 st (-7) LP 900 Hz (the handle's weight) + a dull wood knock -3 st LP 1.5 kHz (the desk) + a 25 ms grain of the paper texture HP 2.5 kHz; HP 90 Hz, -3 dB at 3 kHz; fast peak compressor; world room 8 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 108.10 | 'Ordering parts': the signature and the time, a dry stamp's thump | +0 ms | -12.1 | -26.6 LUFS |
| 127.86 | 'Texting, marking ready': the signature and the time, a dry stamp's thump | -22 ms | -10.3 | -22.5 LUFS |
| 148.88 | 'A shortcut: hand back a bike': the signature and the time, a dry stamp's thump | +0 ms | -12.4 | -27.7 LUFS |
| 211.44 | 'Workload, a new room': the signature and the time, a dry stamp's thump | +0 ms | -11.9 | -27.3 LUFS |
| 220.46 | 'Reassigning jobs': the signature and the time, a dry stamp's thump | -14 ms | -12.4 | -27.5 LUFS |

### pop

Source: `One Shots/Drums/FX Hit/FX Drip 2.wav`

Processing: a water drip tuned up the D major pentatonic, LP 4.2 kHz, HP 250 Hz; six rising pops 75 ms apart for 'six light up', two for 'two rows change'; world room 40 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 116.07 | order 3 lands | -4 ms | -14.5 | -29.7 LUFS |
| 221.36 | two rows change | -4 ms | -15.0 | -27.3 LUFS |

### clunk

Source: `One Shots/Drums/Misc Percussion/Perc Hit Hard.aif`; `One Shots/FX/Impact Short Metal.wav`; `One Shots/Drums/Misc Percussion/Perc Pan.wav`

Processing: the lever's crack (hit, +-1 st) + the jaw's clunk (metal impact -2 st, 35 ms later) + a short pan ring; HP 70 Hz, LP 5 kHz; off-screen: workshop room 75 %, panned right, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 118.87 | repair stand clamp releases: Sofia's | -2 ms | -14.4 | -26.1 LUFS |
| 129.45 | Kwame's | +2 ms | -11.1 | -20.2 LUFS |
| 132.21 | Jana's | +2 ms | -11.6 | -23.5 LUFS |
| 150.08 | Tom's Brompton | -2 ms | -14.2 | -25.5 LUFS |

### chime

Source: `One Shots/Instrument/Mallets/Celeste C6.wav`

Processing: the hand-back figure, one note per step: the celeste tuned to D5, F#5, A5, D6 (-10, -6, -3, +2 st), cut to 1.2x the step interval (0.9 s, 0.45 s, 0.3 s: v4's laps in quarters, eighths and triplets on the score's beat), LP 6 kHz; panned left to right across the four stops; world room 35 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 127.09 | hand-back chime 1/4 (the job), lap 1 | -2 ms | -14.1 | -24.5 LUFS |
| 127.84 | hand-back chime 2/4 (the customer), lap 1 | -2 ms | -10.3 | -21.9 LUFS |
| 128.59 | hand-back chime 3/4 (a text), lap 1 | -2 ms | -13.6 | -21.5 LUFS |
| 129.34 | hand-back chime 4/4 (the status), lap 1 | -2 ms | -11.1 | -19.3 LUFS |
| 130.84 | hand-back chime 1/4 (the job), lap 2 | -2 ms | -14.0 | -24.2 LUFS |
| 131.22 | hand-back chime 2/4 (the customer), lap 2 | -1 ms | -13.2 | -22.7 LUFS |
| 131.59 | hand-back chime 3/4 (a text), lap 2 | +0 ms | -12.7 | -21.1 LUFS |
| 131.97 | hand-back chime 4/4 (the status), lap 2 | -1 ms | -11.6 | -20.2 LUFS |
| 133.34 | hand-back chime 1/4 (the job), lap 3 | -2 ms | -19.9 | -29.4 LUFS |
| 133.59 | hand-back chime 2/4 (the customer), lap 3 | +0 ms | -20.3 | -28.8 LUFS |
| 133.84 | hand-back chime 3/4 (a text), lap 3 | +0 ms | -20.3 | -27.7 LUFS |
| 134.09 | hand-back chime 4/4 (the status), lap 3 | +0 ms | -20.3 | -29.3 LUFS |

### chime_chord

Source: `One Shots/Instrument/Mallets/Celeste C6.wav`

Processing: the four notes at once (D5 F#5 A5 D6), 2.6 s, LP 6 kHz; world room 45 %; v4: when the shortcut is made (compose_made) and on Tom's one step

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 147.53 | the shortcut made: the four notes as one chord | -2 ms | -15.6 | -25.6 LUFS |
| 152.01 | Tom's Brompton in one step: the chord once | -2 ms | -18.9 | -28.8 LUFS |

### lamp_on

Source: `One Shots/Drums/Wood/Wood Insert Cassette.wav`; `One Shots/Drums/Misc Percussion/Click Vinyl.wav`

Processing: as lamp_click (another take of the same switch)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 159.65 | the desk lamp clicks on: dusk, Martin at Theo's desk | +0 ms | -10.8 | -31.0 LUFS |

### tick

Source: `One Shots/Instrument/Mallets/Celeste C6.wav`

Processing: v4: the Build's six steps, one short celeste note each (0.54 s): D5, F#5, A5, D6, F#6 (-10, -6, -3, +2, +6 st); the sixth (every check, 23 of 23) the fullest: D5 F#5 A5 D6 together, 14 ms apart, 1.1 s; LP 6 kHz HP 250 Hz; panned left to right; world room 35 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 177.59 | build step 1 of 6: one celeste tick | -2 ms | -18.0 | -28.3 LUFS |
| 180.59 | build step 2 of 6: one celeste tick | -2 ms | -16.5 | -26.2 LUFS |
| 184.59 | build step 3 of 6: one celeste tick | -2 ms | -16.1 | -24.0 LUFS |
| 185.69 | build step 4 of 6: one celeste tick | -2 ms | -15.6 | -23.0 LUFS |
| 186.59 | build step 5 of 6: one celeste tick | -2 ms | -15.1 | -24.9 LUFS |
| 188.44 | build step 6 of 6: one celeste tick, the fullest | -2 ms | -12.0 | -19.2 LUFS |

### pencil

Source: `One Shots/Drums/Misc Percussion/Perc Wood Scratch.aif`; `Loops/Texture/Paper LDre.wav`

Processing: graphite on tracing paper: 40 ms Hann grains of the wood scratch (-5 st) overlapped every 18 ms into strokes of 0.15-0.5 s, on the paper texture (LP 2.5 kHz, 40 %), lifts of 0.05-0.18 s between; HP 450 Hz, LP 3.2 kHz (the low-passed scratch); world room 25 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 182.09 | graphite on tracing paper: the walls, the ring round Theo's label | (swell or derived: not timed) | | |
| 184.74 | graphite: the room drawn inside the 2011 outline | (swell or derived: not timed) | | |
| 185.79 | graphite: three empty gauges | (swell or derived: not timed) | | |

### reload

Source: `One Shots/Drums/Misc Percussion/Perc Tiny.wav`; `Loops/Texture/Machine Noise Ambient.wav`

Processing: a 0.55 s burst of the drive's seeks + the fan bed rising and falling over 1.8 s

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 206.24 | the page reloads | +0 ms | -16.9 | -33.1 LUFS |

### bustle

Source: synth: room tone; `Loops/Texture/Nuts and Bolts.wav`; `Loops/Texture/Tea Cups.wav`

Processing: the same, busier (a burst in 65 % of the pauses), and a mug now and then (20 % of the pauses); no voices

| from | to | level | label |
|---|---|---|---|
| 224.06 | 252.13 | 1.0 x 0.0054 RMS | Tuesday workshop bustle (bed; leads the cut) |

### street

Source: synth: traffic; `Loops/Texture/Forest Ambience.wav`

Processing: traffic below the window (synth: a rumble and passing cars, each a filtered noise swell with a slow pan) + birds (HP 1.5 kHz); LP 6 kHz (the window); no voices

| from | to | level | label |
|---|---|---|---|
| 250.83 | 283.86 | 1.0 x 0.0048 RMS | Lisbon: street below the window (bed; leads the cut) |

### cup

Source: `Loops/Texture/Tea Cups.wav`

Processing: one clink from the tea-cups recording (2.865-3.35 s) and a small settle (3.935 s) 75 ms later, HP 350 Hz; Lisbon room 22 %

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 255.23 | an espresso cup set down on its saucer | -2 ms | -13.0 | -30.1 LUFS |

### keys_modern

Source: `One Shots/Drums/Misc Percussion/Perc Plastic 1.wav`; `One Shots/Drums/Misc Percussion/Perc Plastic 2.wav`

Processing: Theo's modern keyboard: the same taps -4 st, 50 ms long, LP 3.8 kHz, -7 dB at 380 Hz, quicker, no upstroke; Lisbon room

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 258.39 | Theo types the name and the URL, then pastes the repo path | +0 ms | -16.3 | -33.2 LUFS |

### coat

Source: `Loops/Texture/Paper LDre.wav`; `One Shots/Drums/Shaker/Shake Maracas Soft.aif`

Processing: the paper rustle -4 st LP 3 kHz (cloth) between two sleeve swishes (soft maracas -10 st LP 2.2 kHz); off-screen: workshop room 45 %, left, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 284.26 | Martin's coat on | -8 ms | -23.3 | -35.8 LUFS |

### keys_jingle

Source: `One Shots/Drums/Misc Percussion/Perc Jingle.wav`

Processing: two overlapping handfuls of the jingle (+-0.5 st), HP 500 Hz, LP 6 kHz; off-screen: workshop room 70 %, panned left, low

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 285.06 | Martin's keys | +0 ms | -15.2 | -25.3 LUFS |

### door_shop

Source: `One Shots/Drums/Wood/Wood Rough Low.aif`; `One Shots/FX/Foley Door Lock.wav`

Processing: a door = its wooden body (rough low wood -7 st, LP 1.2 kHz) + the latch (the lock's bolt, LP 5 kHz); the back-office door, then 1.7 s later the shop door, bigger, darker (LP 2.5 kHz), further off (90 % room)

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 289.48 | the back-office door, then the shop door (o.s.) | -2 ms | -15.6 | -27.4 LUFS |

### street_night

Source: synth: traffic; `Loops/Texture/Wind Air God.wav`

Processing: sparser traffic (synth) + night air (wind, LP 2.5 kHz); LP 4.5 kHz

| from | to | level | label |
|---|---|---|---|
| 290.68 | 316.54 | 1.0 x 0.0039 RMS | a quieter street outside in Lisbon (bed) |

### door_lisbon

Source: `One Shots/Drums/Wood/Wood Rough Low.aif`; `One Shots/FX/Foley Door Lock.wav`

Processing: the same door, smaller, LP 3.5 kHz, off in Theo's flat (Lisbon room 70 %), right

| cue (s) | label | onset | peak dBFS | loudest 400 ms |
|---|---|---|---|---|
| 296.19 | the studio door (o.s.) | -2 ms | -14.5 | -29.3 LUFS |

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
