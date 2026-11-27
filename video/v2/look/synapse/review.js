/* Martin's drawing sheet (v5): the review stills. Run from anywhere:
 *   node video/v2/look/synapse/review.js [substring ...]
 *   node video/v2/look/synapse/review.js determinism     the same state draws the same pixels after any other state
 *   node video/v2/look/synapse/review.js motion          the landings at their natural (hand-drawn) pace: pen trails, writing strips
 * For each still below: frames/v5/<name>.png (1920x1080, the film's camera applied to the page as shots.js frames it)
 * and frames/v5/<name>-640.png (that picture 640 px wide, as on a phone), plus frames/v5/problems.json (the sheet's own
 * overlap check per still: a cloud over a label, a dot row or the walk; a note or an ask over anything). The comp is
 * ../worlds2/comps/martin-sheet.html; its presets are a starting point for the scenes' own states.
 * Same renderer as render.js: video/node_modules/puppeteer-core and the installed Chrome; one browser; nothing downloaded. */
const fs = require('fs');
const path = require('path');
const url = require('url');
const HERE = __dirname, VIDEO = path.resolve(HERE, '../../..');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const COMP = path.resolve(HERE, '../worlds2/comps/martin-sheet.html'), OUT = path.join(HERE, 'frames/v5');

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

const CROPS = [
  ['band_after', '07_final_band', 30, 16, 1860, 270],          // the band, v5 (v4's is frames/v4/band_after.png)
  ['band_record_header', '07_final_band', 800, 22, 1090, 70],    // DRAWN IN and YES FROM clear of their rules
  ['band_left_cells', '07_final_band', 30, 16, 790, 270],        // the five rows of who drew it, CAN USE last
  ['dotkey', '07_final_band', 120, 1028, 760, 52],               // the dot key under the plan
  ['band_sign_mid', '09b_band_sign', 1350, 220, 540, 70],        // row 6 signing: the signature half written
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

/* node review.js motion: the hand-drawn pace (v5). Each landing played at its natural durations (COMP.natural(), also
   written to frames/v5/natural.json) at 30 fps; the pen's tip on every frame is a dot over the wide, coloured by part
   (dot spacing is its speed: bunched where it slows into a mark, spread mid-flight), with the frame count of each part;
   and a strip of the note being written, one frame every 0.4 s. frames/v5/motion_<row>.png, motion_<row>_strip.png */
const MOTION = [   // [row key in natural(), base preset, the landing's kind]
  ['1', 'landingPen', 'plan'], ['2', 'keysNote', 'plan'], ['4', 'inked', 'plan'], ['5band', 'assignBandPen', 'band'],
];
function landingAt(segs, f, kind, row) {          // the landing's keys at frame f (30 fps), and the part it's in
  let t = f / 30, part = null;
  const L = kind === 'band' ? { row, band: true, pen: 0, sign: 0, file: 0 } : { row, pen: 0, cloud: 0, note: 0, file: 0 };
  for (const [k, d] of segs) {
    if (k === 'hold') { if (t > d) { t -= d; continue; } part = 'hold'; break; }
    if (t >= d) { L[k] = 1; t -= d; continue; }
    L[k] = +(t / d).toFixed(4); part = k; break;
  }
  return { L, part: part || 'end' };
}
async function motion(page) {
  const open = async () => { await page.goto(url.pathToFileURL(COMP).href + '?preset=final&cam=wide', { waitUntil: 'load' }); await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 }); };
  await open();
  const nat = await page.evaluate(() => COMP.natural());
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'natural.json'), JSON.stringify(nat, null, 1) + '\n');
  for (const [key, preset, kind] of MOTION) {
    const n = nat[key], row = kind === 'band' ? 5 : +key;
    const segs = kind === 'band' ? [['pen', n.pen], ['sign', n.sign], ['hold', .6], ['file', n.file]] : [['pen', n.pen], ['cloud', n.cloud], ['note', n.note], ['hold', .6], ['file', n.file]];
    const T = segs.reduce((a, s) => a + s[1], 0), frames = Math.ceil(T * 30) + 1;
    const draw = (preset, L) => page.evaluate((preset, L) => {
      const base = Object.assign({}, COMP.presets[preset]); delete base.landing; delete base.pending;
      COMP.render(Object.assign({}, base, { landing: L }));
      const g = document.querySelector('#pen > g:last-of-type'), m = g && /translate\(([-\d.]+),([-\d.]+)\)/.exec(g.getAttribute('transform'));
      return m ? [+m[1], +m[2]] : null;
    }, preset, L);
    const pts = [], writing = [];
    for (let f = 0; f < frames; f++) {
      const { L, part } = landingAt(segs, f, kind, row), p = await draw(preset, L);
      if (p) pts.push([p[0], p[1], part]);
      if (part === 'note' || part === 'sign') writing.push(f);
    }
    // the trail over the sheet as it ends (written, held)
    await draw(preset, kind === 'band' ? { row, band: true, pen: 1, sign: 1 } : { row, pen: 1, cloud: 1, note: 1 });
    await page.evaluate(pts => {
      const col = { pen: '#D0342C', cloud: '#2A7DE1', note: '#1F9D55', sign: '#1F9D55', file: '#8E44AD', hold: '#999', end: '#999' };
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', 1920); svg.setAttribute('height', 1080);
      svg.setAttribute('style', 'position:absolute;left:0;top:0;z-index:50'); svg.id = 'trail';
      const parts = [...new Set(pts.map(p => p[2]))];
      svg.innerHTML = pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.4" fill="${col[p[2]]}" opacity=".9"/>`).join('')
        + `<rect x="170" y="830" width="300" height="${parts.length * 30 + 14}" fill="#fff" opacity=".9"/><g font-family="Segoe UI" font-size="22" font-weight="700">${parts.map((k, i) => `<text x="182" y="${856 + i * 30}" fill="${col[k]}">${k}: ${pts.filter(p => p[2] === k).length} frames</text>`).join('')}</g>`;
      document.getElementById('stage').appendChild(svg);
    }, pts);
    const tr = path.join(OUT, `motion_${key}.png`);
    await page.screenshot({ path: tr, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
    await page.evaluate(() => document.getElementById('trail').remove());
    // the strip: what's written, every 12th frame of the writing
    const pick = writing.filter((f, i) => i % 12 === 0).slice(0, 16), shots = [];
    for (const f of pick) {
      await draw(preset, landingAt(segs, f, kind, row).L);
      const box = await page.evaluate((kind, row) => {
        if (kind === 'band') { const r = COMP.rects()['band.row' + (row + 1)]; return { x: 1300, y: Math.max(0, r.y - 60), w: 600, h: 120 }; }
        const n = COMP.rects().note || { x: 900, y: 300, w: 600, h: 160 }; return { x: Math.max(0, n.x - 30), y: Math.max(0, n.y - 40), w: Math.min(n.w + 120, 1920 - Math.max(0, n.x - 30)), h: n.h + 80 };
      }, kind, row);
      shots.push([f, box, await page.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h }, encoding: 'base64' })]);
    }
    if (shots.length) {
      const w = Math.ceil(Math.max(...shots.map(s => s[1].w))), h = Math.ceil(Math.max(...shots.map(s => s[1].h)));
      await page.setViewport({ width: w * 2 + 30, height: Math.ceil(shots.length / 2) * (h + 28) + 12, deviceScaleFactor: 1 });
      await page.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(2,${w}px);gap:4px 10px;padding:5px;font:600 15px Segoe UI;color:#ddd">${shots.map(([f, , b]) => `<div><img style="display:block" src="data:image/png;base64,${b}"><span>frame ${f} (${(f / 30).toFixed(2)} s)</span></div>`).join('')}</body>`, { waitUntil: 'load' });
      await page.screenshot({ path: path.join(OUT, `motion_${key}_strip.png`), fullPage: true });
      await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
      await open();
    }
    console.log(tr, `${frames} frames at 30 fps (${segs.map(s => s[0] + ' ' + s[1].toFixed(2) + ' s').join(', ')})`);
  }
}

(async () => {
  const only = process.argv.slice(2);
  if (only[0] === 'motion') {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
    const page = await browser.newPage(); await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await motion(page); await browser.close(); return;
  }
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
  // close crops at 2x of the band and the dot key (decision 6): [name, still, x, y, w, h]
  for (const [name, from, x, y, w, h] of CROPS) {
    const f = path.join(OUT, from + '.png'); if (!fs.existsSync(f) || !list.some(l => l[0] === from)) continue;
    await page.setViewport({ width: w * 2, height: h * 2, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:#000;overflow:hidden"><img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="display:block;position:absolute;left:${-x * 2}px;top:${-y * 2}px;width:3840px;height:2160px"></body></html>`, { waitUntil: 'load' });
    await page.screenshot({ path: path.join(OUT, name + '.png'), clip: { x: 0, y: 0, width: w * 2, height: h * 2 } });
    console.log(path.join(OUT, name + '.png'));
  }
  const pj = path.join(OUT, 'problems.json'), prev = fs.existsSync(pj) ? JSON.parse(fs.readFileSync(pj, 'utf8')) : {};
  fs.writeFileSync(pj, JSON.stringify(Object.assign(prev, problems), null, 1) + '\n');
  await browser.close();
  process.exit(errors ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
