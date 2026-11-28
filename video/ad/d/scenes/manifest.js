/* Concept D's scene files, for the film's engine on concept D's clock (video/ad/d/SCRIPT.md; video/ad/d/cues.json):
 *   node video/v2/film/render.js lint 0 68.87 --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js
 *   node video/v2/film/render.js sheet 0 19.94 24 --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js
 *   node video/v2/film/render.js at <list.json> --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js
 *   node video/v2/film/render.js --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js --name=barnaby_ad_d
 *        --audio=video/ad/d/audio/soundtrack.wav          (the full render: the lead's)
 * (--scenes= paths are relative to video/v2/film/index.html: this file is ../../ad/d/scenes/manifest.js.)
 * It loads d_lib.js (window.DS: the clock, the sources and their zoom ceilings, the camera, shots, overlays, captions,
 * the pointer, cuts, QUEST CLEARED, D's lint), then each lane's scene files in order; a file not there yet is skipped,
 * so either lane renders on its own.
 *   Lane 1, rows 1-8 (0 to 68.87): d1.js (the cold open, the summoning, the quest log, the title), d2.js (EP. 1 Ask and
 *        its QUEST CLEARED), d3.js (EP. 2 Unlock and its QUEST CLEARED).
 *   Lane 2, rows 9-17: d4.js ... d8.js (their own split; add a name here if it is another). Row 18, the post-credits,
 *        is cut (SCRIPT.md, Revision 2): the ad ends on the end card.
 * The lint prints the engine's checks and D's own (d-ceiling, d-proof, d-crash, d-tilt, d-cover, d-stepped, d-moves:
 * d_lib.js). The engine's establish / pan / short / speed / moves / hold entries on the cold open's and the QUEST
 * CLEAREDs' live pages are their crash zooms (D's meme speed), on purpose. */
(function () {
  'use strict';
  const HERE = '../../ad/d/scenes/';
  const FILES = ['d_lib.js',
    // lane 1 (rows 1-8)
    'd1.js', 'd2.js', 'd3.js',
    // lane 2 (rows 9-17)
    'd4.js', 'd5.js', 'd6.js', 'd7.js', 'd8.js',
    // the VFX layer (over every row; video/ad/d/vfx.json)
    'd_vfx.js'];
  const there = f => { try { const x = new XMLHttpRequest(); x.open('GET', HERE + f, false); x.send(); return (x.status === 0 || x.status === 200) && x.responseText.length > 0; } catch (e) { return false; } };
  window.D_SCENE_FILES = FILES.filter(there);
  document.write(window.D_SCENE_FILES.map(f => `<script src="${HERE + f}"><\/script>`).join(''));
})();
