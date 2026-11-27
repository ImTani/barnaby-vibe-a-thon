# The product ad: production plan (27 Nov)

The lead video of the submission: it sells Barnaby. The script is `video/ad/SCRIPT.md` (draft 2, the director's answers
in it); this file turns it into shots built from the story film's v5 pieces. Output name **barnaby_ad**. Target about
**2:00-2:10, hard cap 2:20**. Every spoken line captioned (it must work muted).

## What carries over from the story film (all of it)
- **The grammar** (`.demo/review/v3_fix/FIX_PLAN.md` section 1, with v5's additions in `.demo/review/v4_fix/V5_PLAN.md`):
  nothing appears without a cause; screens arrive whole and move once; never blown up; the cursor always somewhere;
  live, not stills; time jumps only across a cut; each person's own world; a change is read where it happens. The
  director's v4 review (`.demo/review/v4_fix/REVIEW_V4.md`) applies in full: pacing that gives each beat its due,
  typing like a person, talk beats (press, "Listening..." ~0.6 s, then speech; words in grey in the composer),
  Barnaby's beat before he answers, hand-drawn landings, full frame rate everywhere.
- **The pieces**: the engine (`video/v2/film/shots.js`, `render.js` with `--cues=` and `--scenes=`), the shop PC
  (`look/shop-pc`), Martin's sheet (`martin-sheet.html`), Theo's hologram (`theo-handover.html`), Priya's bench, the
  Blender renders (`video/v2/world/out`), the app captures (`capture_app.js`), the voices (`video/v2/audio/voice`: the
  cast's real takes and Barnaby's ElevenLabs takes), the sound tools (`foley.py`, `score_v2.py`, `check.py`).
- **Ad-specific:** an ad is tighter than the film, so it cuts more: **time passes across cuts** (never on a held shot),
  beats are fewer, each one executed fully. No dead air, but no haste inside a beat.

## The beat sheet (times are targets; the clock agent sets the real ones)
| # | Beat | Picture | Sound | ~s |
|---|---|---|---|---|
| 1 | Hook: the handover | Night, the desk wide; push into the screen; Theo double-clicks Barnaby; the window opens; the empty page; he clicks Connect a system; **cut** (time passes) to the connecting card; his hologram opens out of its mark and **builds from his code**; the six he may read light | THEO (from line 5's take, from "I wrote it..."): "I wrote it when I was fourteen, so be kind. Look after them for me." | 14 |
| 2 | Martin's world | The mug match cut into Monday; the desk | MARTIN (**new**, placeholder until his DubMate take): "I fix bikes. I don't do computers." | 4 |
| 3 | The greeting | Push into the screen; he clicks the pinned bell; the window opens beside Theo's system; he holds Hold to talk | MARTIN (line 9): "Right. Barnaby, is it?" BARNABY (**new**, ElevenLabs): "Good morning, Martin. Leave the computer to me." | 7 |
| 4 | Title | His world opens out of the reply: Martin's sheet, first sight (row 1, 6 of 23); the title card over it | **Title:** *Barnaby. A butler for the software you already run.* | 3 |
| 5 | ASK | Back in the window: his question in grey as he speaks; Barnaby's beat; the answer; the plan walk to drawer 1, the pads note | MARTIN (line 11), BARNABY (line 12) | 12 |
| 6 | UNLOCK | His request; the key card in the window, read whole; the hesitating pointer; the click; the key turns on his plan, Synapse signs it (hand-drawn, quicker than the film but never hurried); the order card by voice; Theo's Purchase Orders page, order 3 | MARTIN (line 13) "Alright, order ten from Madison, then."; BARNABY (**new**): "Theo built the system a way to order. I'd need the key. Shall I?"; MARTIN (line 15) "Go right ahead." on the click; BARNABY (line 16); MARTIN (line 17) "Yes." | 18 |
| 7 | COMPOSE | Three hand-backs as a quick montage on the plan (each lap leaves its text and its READY ticket); the stations light on "four steps"; the shortcut card; the click; the honest time-lapse (the loop pulled taut); "Tom's Brompton.": the one step down the passage; **proof in the world: Tom's phone on a café table lights up** with the shortcut's own text | MARTIN (18, 21, 22), BARNABY (23), MARTIN (24) "Can you?", BARNABY (25), MARTIN (26) "Tom's Brompton.", BARNABY (27) over the phone | 24 |
| 8 | BUILD (the centrepiece) | Theo's "Reports (coming soon!!)" page; the offer; the live build plan (19 of 19 first); the tracing paper; 23 of 23; the Build card read whole; "needs your click"; the hesitating cursor; the click on "fussy"; Theo's page grows its Workload tab; Dev 31 of 20; the reassign | MARTIN (28), BARNABY (29, 30), BARNABY (32) "With your say-so..." (the "You can do that?" exchange is cut), BARNABY (33), MARTIN (34), BARNABY (35), MARTIN (36), BARNABY (37), MARTIN (38) | 38 |
| 9 | Proof | The empty chair, the helmet (the v2 chair); Priya at her bench | PRIYA (39), BARNABY (line 40 cut to its first word) "Guilty." | 7 |

Line numbers are the film's (`video/v2/cues.json` voice order; captions `video/v2/film/barnaby_v5.en.srt`).
| 10 | Any system | Theo's Lisbon desk; one line of type whose last words change: "Looks after a bike shop", "a crew's notes", "a render box", over his hologram building Quorum, then the render box | music | 6 |
| 11 | End | The last thing he did: Monday dusk, the desk, Martin's mug; then the end card: *Every system deserves a butler. Even the old ones.*, Barnaby, the four verbs with their Synapse steps and real times, Built on Synapse CLI, the repo, "Barnaby's voice: ElevenLabs", the voices | the music resolves | 9 |
No closing line (the director: show, don't tell).

**Director's call, 27 Nov (the full sheet ran 3:17 at the film's pacing): about 2:35.** Cuts: Any system folded into
the end card; Unlock with one yes (the key card carries the order and £65.00; lines 16 and 17 out); "Give me a
moment." out; the Proof (chair, Priya, "Guilty.") out; the reassign out (the Build ends on the Workload tab, Dev 31 of
20 in red); line 29 out (the "coming soon" page says it); line 33 cut to "Done. It only reads, and all of Theo's
checks still pass. Shall I add it?". All four verbs, every approval and the café proof stay.

## Captions
Every spoken line, large, bottom third, inside a phone-safe area. Two typefaces: people in the plain sans, Barnaby in
his serif with the brass bell. Timed to the words (`words.json`), one or two lines, never over a card's text.

## Production
**Phase A (parallel):**
| Agent | Owns | Delivers |
|---|---|---|
| F1 ad clock + sound | `video/ad/audio/*`, `video/ad/cues.json`, `video/ad/barnaby_ad.en.srt` | The ad's clock from this beat sheet (reusing `video/v2/audio/layout.py`'s helpers, the talk beats, `words.json` cuts of existing takes); the two new Barnaby lines via ElevenLabs (the existing `video/v2/audio/eleven.py` pipeline and George's voice; 2 takes each, choose); Martin's ad line as a placeholder (Kokoro, re-takeable from `video/ad/takes/ad_Martin.wav`); the captions file; then the mix: the film's score re-cut to the ad's sections, foley, -16 LUFS. |
| F2 ad look | `video/ad/look/*` | The caption comp, the title card, the "Any system" type card, the ad's end card; phone-legible; the film's identity; one type scale. |
| F3 café insert | `video/ad/world/*` | A short Blender shot in the diorama's look: a phone on a café table lights up with the shortcut's text (from the canonical run), ~3 s, rendered to frames. |
**Phase B:** F4 captures on the ad's clock (an ad fixture with Barnaby's new lines; `capture_app.js --cues=`), then the
ad's scenes (`video/ad/scenes/*.js`; `render.js --cues=video/ad/cues.json --scenes=...`, plus an `--audio=` flag
for the ad's soundtrack), then the render (`barnaby_ad`), the lead's review, a rough cut to the director.
Rules for everyone: no middle dots; commit by explicit path only (never `-a`/`add -A`); trailer
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never read `.env`; one browser at a time; no full renders
except the lead's.
