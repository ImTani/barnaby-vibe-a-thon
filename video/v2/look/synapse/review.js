/* Martin's drawing sheet (v4): the review stills. Run from anywhere:
 *   node video/v2/look/synapse/review.js [substring ...]
 *   node video/v2/look/synapse/review.js determinism     the same state draws the same pixels after any other state
 * For each still below: frames/v4/<name>.png (1920x1080, the film's camera applied to the page as shots.js frames it)
 * and frames/v4/<name>-640.png (that picture 640 px wide, as on a phone), plus frames/v4/problems.json (the sheet's own
 * overlap check per still: a cloud over a label, a dot row or the walk; a note or an ask over anything). The comp is
 * ../worlds2/comps/martin-sheet.html; its presets are a starting point for the scenes' own states.
 * Same renderer as render.js: video/node_modules/puppeteer-core and the installed Chrome; one browser; nothing downloaded. */
const fs = require('fs');
const path = require('path');
const url = require('url');
const HERE = __dirname, VIDEO = path.resolve(HERE, '../../..');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const COMP = path.resolve(HERE, '../worlds2/comps/martin-sheet.html'), OUT = path.join(HERE, 'frames/v4');

// [name, preset, camera (a COMP.cams name or "x,y,s"), state overrides]
const STILLS = [
  ['01_monday_wide', 'monday', 'wide'],
  ['02_pads_walk', 'pads', 'wide'],
  ['02b_pads_push', 'pads', 'backOffice'],
  ['03_key_turn_note', 'keyTurn', 'backHalf'],
  ['03b_key_turn_wide', 'keyTurn', 'wide'],
  ['04_order_pinned', 'orderPinned', 'backDoorCard'],
  ['05a_keys_asked', 'keysAsked', 'counter'],
  ['05a2_shortcut_asked', 'shortcutAsked', 'wing'],
  ['05b_three_laps', 'laps', 'wing'],
  ['05c_four_steps', 'lapsStations', 'wing'],
  ['05d_passage_midway', 'tautMid', 'passage'],
  ['05e_passage_done', 'tautDone', 'passage'],
  ['05f_tom_step', 'tomStep', 'tom'],
  ['05g_tom_step_wide', 'tomStep', 'wide'],
  ['06a_tracing_mid', 'tracingMid', 'tracing'],
  ['06b_tracing_wide', 'tracingMid', 'wide'],
  ['06c_inked_note', 'inked', 'newRoom'],
  ['06d_hours', 'hours', 'workshop'],
  ['06e_assign_pinned', 'assignPinned', 'workshop'],
  ['07_final_band', 'final', 'wide'],
  // rule 19 in steps, and the other landings
  ['08a_landing_pen', 'landingPen', 'wide'],
  ['08b_landing_cloud', 'landingCloud', 'backHalf'],
  ['08c_landing_writing', 'landingWrite', 'backHalf'],
  ['08d_landing_filing', 'landingFile', 'wide'],
  ['08e_key_turning', 'keyTurning', 'backHalf'],
  ['08f_two_keys_note', 'keysNote', 'counter'],
  ['08g_reassign_note', 'assignNote', 'counter'],
  // the band-only landing (row 6, Reassigning jobs): pen out, signing, filing
  ['09a_band_pen', 'assignBandPen', 'wide'],
  ['09b_band_sign', 'assignBandSign', 'wide'],
  ['09c_band_file', 'assignBandFile', 'wide'],
];

/* node review.js determinism: the same state must draw the same pixels whatever was rendered before it. Each target
   is drawn on a fresh page, then on a page that first drew each prior state; the screenshots are compared pixel by pixel. */
const TARGETS = ['landingWrite', 'landingFile', 'keysNote', 'tautMid', 'tautDone', 'assignBandSign', 'assignBandFile', 'final', 'monday'];
const PRIORS = ['keysAsked', 'landingWrite', 'tracingMid', 'assignNote', 'landingFile'];
async function determinism(page) {
  const go = async st => { await page.goto(url.pathToFileURL(COMP).href + `?preset=${st}&cam=wide`, { waitUntil: 'load' }); await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 }); };
  const shot = async () => page.screenshot({ clip: { x: 0, y: 0, width: 1920, height: 1080 }, encoding: 'base64' });
  const diff = async (a, b) => page.evaluate(async (a, b) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
    const [A, B] = await Promise.all([load(a), load(b)]), px = im => { const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, 1920, 1080).data; };
    const p = px(A), q = px(B); let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, mx = 0;
    for (let i = 0; i < p.length; i += 4) { const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (d) { n++; mx = Math.max(mx, d); const k = i / 4, x = k % 1920, y = (k / 1920) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    return n ? `${n} (max ${mx}/255 in ${x0},${y0}-${x1},${y1})` : 0;
  }, a, b);
  let bad = 0;
  for (const t of TARGETS) {
    await go(t); const ref = await shot();
    const res = [];
    for (const pr of PRIORS) {
      await go(pr);
      await page.evaluate(t => window.COMP.render(window.COMP.presets[t]), t);
      await new Promise(r => setTimeout(r, 60));
      const n = ref === await shot() ? 0 : await diff(ref, await shot());
      // as render.js verify: a handful of pixels off by a level or two is Chrome's raster noise, a leak is far more
      const leak = n && +/max (\d+)/.exec(n)[1] > 4;
      if (leak) bad++; res.push(`${pr}: ${n ? n + (leak ? ' LEAK' : ' noise') : 'identical'}`);
    }
    console.log(`${t.padEnd(16)} after ${res.join('; ')}`);
  }
  console.log(bad ? `NOT deterministic (${bad} pairs differ)` : 'deterministic: every target draws the same after every prior (any difference is raster noise, <= 4/255)');
  return bad;
}

(async () => {
  const only = process.argv.slice(2);
  if (only[0] === 'determinism') {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
    const page = await browser.newPage(); await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    const bad = await determinism(page); await browser.close(); process.exit(bad ? 3 : 0);
  }
  const list = STILLS.filter(s => !only.length || only.some(a => s[0].includes(a)));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  let errors = 0; const problems = {};
  page.on('pageerror', e => { errors++; console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error' && !/\[martin-sheet\]/.test(m.text())) { errors++; console.error('console:', m.text()); } });
  for (const [name, preset, cam, over] of list) {
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    const q = `?preset=${preset}&cam=${cam}` + (over ? '&state=' + encodeURIComponent(JSON.stringify(over)) : '');
    await page.goto(url.pathToFileURL(COMP).href + q, { waitUntil: 'load' });
    await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 });
    await new Promise(r => setTimeout(r, 120));
    const big = path.join(OUT, name + '.png');
    await page.screenshot({ path: big, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
    problems[name] = await page.evaluate(c => window.COMP.problems.concat(window.COMP.checkCam(window.COMP.cams[c] || c.split(',').map(Number)).problems.map(p => 'camera: ' + p)), cam);
    console.log(big, problems[name].length ? 'PROBLEMS: ' + problems[name].join('; ') : '');
  }
  await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
  for (const [name] of list) {
    const b64 = fs.readFileSync(path.join(OUT, name + '.png')).toString('base64'), small = path.join(OUT, name + '-640.png');
    await page.setContent(`<html><body style="margin:0;background:#000"><img src="data:image/png;base64,${b64}" style="display:block;width:640px;height:360px"></body></html>`, { waitUntil: 'load' });
    await page.screenshot({ path: small, clip: { x: 0, y: 0, width: 640, height: 360 } });
  }
  const pj = path.join(OUT, 'problems.json'), prev = fs.existsSync(pj) ? JSON.parse(fs.readFileSync(pj, 'utf8')) : {};
  fs.writeFileSync(pj, JSON.stringify(Object.assign(prev, problems), null, 1) + '\n');
  await browser.close();
  process.exit(errors ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
