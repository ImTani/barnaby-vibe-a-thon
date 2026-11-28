# Concept D's DubMate pack

The director voices Martin. This pack is how he records Martin's new line and his vocal parts for the song
(`video/ad/d/audio/VOCALS.md`) in DubMate. Takes come back with `import_takes_d.py`.

## Build the pack

```
runtime/voice/.venv/Scripts/python video/ad/d/dubmate/make_pack_d.py
```

It reads the rough cut's silent copy (`video/v2/film/out/barnaby_d_r2-silent.mp4`, revision 2), D's clock (`video/ad/d/cues.json`),
D's stems (`video/ad/d/audio/`), and the vocal guide and the parts' places (`score_d.py --guide`). It writes
`.demo/dubmate/Barnaby_D/`, and `Barnaby_D.zip` beside it for DubMate's Import .ZIP. It also copies the folder to
`X:/DevProjects/Dubmate/Packs/Barnaby_D`. The script's docstring describes each file. The pack's `_TIMESTAMPS.txt`
lists every clip with its film time and the file its take goes to.

If the clock moves, run `score_d.py --guide`, then rebuild the pack before the next session.

## Record

In DubMate, click Rescan and open "Barnaby: the ad's new line and vocals". On another machine, use Import .ZIP with
the zip. Take the Martin and Vocals roles. The pack's `README.txt` has the recording notes. When you're done, export
the room's Project files (.zip).

## Bring the takes in

Run these from the repo root, in this order:

```
runtime/voice/.venv/Scripts/python video/ad/d/dubmate/import_takes_d.py <the export .zip>
runtime/voice/.venv/Scripts/python video/ad/d/audio/layout_d.py --brief
PYTHONDONTWRITEBYTECODE=1 "X:/Tools/DubMate Studio/resources/python-runtime/python.exe" video/ad/d/dubmate/import_takes_d.py --words
runtime/audio/.venv/Scripts/python video/ad/d/audio/score_d.py --guide
node video/v2/film/capture_app.js --track=proof --cues=video/ad/d/cues.json
node video/v2/film/render.js --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js --name=barnaby_d_r2 --audio=video/ad/d/audio/soundtrack.wav
```

1. **The import** writes `video/ad/d/takes/<key>_Martin.wav` (`proof_ask`) and
   `vox_<hey|chant|whoa>_<k>.wav`, routed by each clip's caption. It undoes DubMate's stretch and ignores its offset.
   Add `--dry-run` to see the routing without writing anything. A take with the same name is replaced. To keep an
   earlier session's vocal takes, rename them to higher numbers first: `score_d.py` stacks every
   `vox_<part>_*.wav`.
2. **`layout_d.py`** picks up Martin's take. Its speech starts at the slot's onset. The slot keeps its fixed
   length (`SLOTS` in `layout_d.py`: proof_ask 2.1 s), so nothing after it moves. If the take runs past its slot,
   a note says by how much. In that case, widen the slot in `SLOTS` and run `layout_d.py` again; this moves
   everything after it.
3. **`--words`** adds word times for Martin's take to `video/ad/d/audio/voice/words.json`. It uses Whisper
   from DubMate Studio's runtime with its cached model, so nothing is downloaded. `layout_d.py` gives new takes no
   word times and rewrites `words.json` without them. Run `--words` again after every `layout_d.py`.
4. **`score_d.py --guide`** writes the soundtrack and stems with his lines and the vocal stack. It finds where each
   vocal take's sound starts and puts it on the beat.
5. **The captures** re-capture the app set that shows his held line (the proof), so the words heard grow on his voice.
6. **The render** renders the picture and the soundtrack together.

If the import brought only vocal takes, the clock doesn't change. In that case, run only `score_d.py`, then
remux the sound:

```
node video/v2/film/render.js mux --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js --name=barnaby_d_r2 --audio=video/ad/d/audio/soundtrack.wav
```
