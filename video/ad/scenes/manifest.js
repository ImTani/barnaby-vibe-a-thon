/* The ad's scene files, for the film's engine on the ad's clock (video/ad/AD_PLAN.md, .demo/review/ad/AD_PHASE_B.md):
 *   node video/v2/film/render.js lint 0 73.53 --cues=video/ad/cues.json --scenes=../../ad/scenes/manifest.js
 *   node video/v2/film/render.js sheet 0 17.6 24 --cues=video/ad/cues.json --scenes=../../ad/scenes/manifest.js
 *   node video/v2/film/render.js --cues=video/ad/cues.json --scenes=../../ad/scenes/manifest.js --name=barnaby_ad
 *        --audio=video/ad/audio/soundtrack.wav          (the full render: the lead's)
 * (--scenes= paths are relative to video/v2/film/index.html: this file is ../../ad/scenes/manifest.js.)
 * It loads, in order: ad.js (shared: the tracks, the captions, the clock), then each half's scene files; a file not
 * there yet is skipped (so either half renders on its own).
 *   F5a, scenes 1-6 (0 to the end of Unlock, 73.53): a1.js (the hook, Thu 21:47), a2.js (Monday 08:52-08:56: Martin's
 *        world, the greeting, the title, Ask, Unlock: one desk, one hand, one sequence, since every world in it opens out
 *        of and closes back into the same window)
 *   F5b, scenes 7, 8, 11 (Compose, the Build, the end card): b_lib.js (their shared helpers, window.ADB), a7.js, a8.js,
 *        a11.js. Each half draws its own captions over its own range (ad.js ADS.captions for 0-73.53; ADB.captions for
 *        theirs), so no line is ever drawn twice. */
(function () {
  'use strict';
  const HERE = '../../ad/scenes/';
  const FILES = ['ad.js', 'a1.js', 'a2.js',
    // F5b's (Compose, the Build, the end card): b_lib.js (window.ADB) first, then the scenes
    'b_lib.js', 'a7.js', 'a8.js', 'a11.js'];
  const there = f => { try { const x = new XMLHttpRequest(); x.open('GET', HERE + f, false); x.send(); return (x.status === 0 || x.status === 200) && x.responseText.length > 0; } catch (e) { return false; } };
  window.AD_SCENE_FILES = FILES.filter(there);
  document.write(window.AD_SCENE_FILES.map(f => `<script src="${HERE + f}"><\/script>`).join(''));
})();
