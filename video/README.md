# How the demo video is made

[*That Time I Got Summoned Into a Bike Shop's 2009 Back Office*](https://youtu.be/nhG8BF6nd-A) (3:14) is rendered
from code. Nothing in it is screen-recorded or hand-animated in an editor.

## The pieces

| Piece | What it is | Where |
|---|---|---|
| The clock | Every line, beat, click and musical hit on one timeline, laid out from the real voice takes (talk beats, reading times, a 168 BPM grid) | [`ad/d/audio/layout_d.py`](ad/d/audio/layout_d.py) writes [`ad/d/cues.json`](ad/d/cues.json) |
| The real app | The app's film mode replays the recorded run ([`ui/fixtures/demo-run.json`](../ui/fixtures/demo-run.json)) with the story's words, and is captured frame by frame at each mark on the clock | [`ad/d/d_fixture.js`](ad/d/d_fixture.js), [`v2/film/capture_app.js`](v2/film/capture_app.js) |
| The film engine | An HTML page in which every frame is a pure function of time: scenes place the captures, Theo's 2009 pages and the overlays, with a camera, on the clock's marks; headless Chrome renders it, ffmpeg encodes it, and `verify` checks that renders are identical | [`v2/film/`](v2/film/) (`render.js`, `shots.js`, `lib/`) |
| The scenes | One file per stretch of the ad, on a shared library | [`ad/d/scenes/`](ad/d/scenes/) (`d_lib.js` documents the API) |
| The parody overlays | Time-driven HTML comps: the isekai title, the System window, the README quest log, the scouter, the GBA text box and evolution, Fusion, the trading card, To Be Continued, the end card | [`ad/d/look/`](ad/d/look/) |
| The VFX layer | Impact frames, focus lines, shake, zoom blur, an RGB split, rays and bloom, particles, shockwaves, character cards, cut-ins, all keyed to the clock's hits | [`ad/d/scenes/d_vfx.js`](ad/d/scenes/d_vfx.js), [`ad/d/vfx_cues.js`](ad/d/vfx_cues.js) |
| 3D | The summoning circle on the shop's desk and the brass bell, in Blender (the desk from the story film's diorama) | [`ad/d/world/`](ad/d/world/), [`v2/world/desk.py`](v2/world/desk.py) |
| The score | An original J-rock theme whose motifs are the sound effects, played by instrument plugins (SSD5, Ample Metal Eclipse and Ample Guitar M Lite II, MODO BASS 2, Soundtoys, Valhalla) plus a synthesised GBA-style chip; the voices go through one processing chain; mastered to -16 LUFS and checked (intelligibility, every hit on time, no dead air) | [`ad/d/audio/`](ad/d/audio/) (`score_d.py`, `bed_d.py`, `band_d.py`, `vox_d.py`, `check_d.py`) |
| Voices | Martin, Theo and Priya are real people, recorded in DubMate against the picture; Barnaby is ElevenLabs | [`ad/d/dubmate/`](ad/d/dubmate/), [`ad/d/audio/eleven_d.py`](ad/d/audio/eleven_d.py) |

## Rebuilding it

The generated inputs are not in git (they're large): `video/node_modules` (`npm ci` in `video/`), the app captures,
the Blender frames, the voice takes and the soundtrack. The scripts above regenerate them; they assume the instrument
plugins, Blender 5.2 and ffmpeg are installed. Then:

```bash
node video/v2/film/render.js --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js \
  --audio=video/ad/d/audio/soundtrack.wav --name=barnaby_d
```

`video/ad/d/audio/README.md` explains the clock's marks, and `video/ad/d/audio/VOCALS.md` the crowd vocals.

A few pieces are shared with earlier work: the film engine, the audio tooling and Theo's 2009 pages come from a longer
story film (`v2/`, parked), and the title lockup and the voice processing from an earlier cut of the ad (`ad/`).
