/* Shop PC stills. Run from anywhere:  node video/v2/look/shop-pc/render.js [name ...]
 *   node render.js v4       the v4 review stills (one per desktop moment, placeholder app frames), sheet, details
 *   node render.js v5       the same stills as shop-pc-v5-*.png (v5: the taskbar's bell at its neighbours' size)
 *   node render.js verify   every preset is a pure function of its state
 * Screenshots each preset at 1920x1080 into video/v2/look/frames/shop-pc-<nn>-<name>.png using
 * video/node_modules/puppeteer-core and the installed Chrome. Nothing is downloaded. */
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const VIDEO = path.resolve(HERE, '../../..');
const OUT = path.resolve(HERE, '../frames');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const STILLS = [
  ['01-desktop', 'state=desktop'],
  ['02-start', 'state=start'],
  ['03-tabs', 'state=tabs'],
  ['03b-tabs-parts', 'state=tabs-parts'],
  ['03c-tabs-busy', 'state=tabs-busy'],
  ['04-shop-jobs', 'state=shop-jobs'],
  ['05-shop-po', 'state=shop-po'],
  ['06-shop-reports-soon', 'state=shop-reports-soon'],
  ['07-shop-reports', 'state=shop-reports'],
  ['08-shop-jobs-after', 'state=shop-jobs-after'],
  ['09-barnaby-slot', 'state=barnaby'],
  ['10-tabs-opening', 'state=tabs&tabs=shop,supplier,sms,xls&tabIn=.55&ram=.58&cpu=.34&time=21:46&cursor=700,300'],
  ['12-desktop-16x10', 'state=shop-jobs&lw=1280&lh=800', 1200],   // the 3D monitor is 16:10: same desktop, 80 more lines
];

/* v4 review stills:  node render.js v4   -> frames/shop-pc-v4-<nn>-<moment>.png + shop-pc-v4-sheet.jpg + -details.png
 * One per desktop moment the film uses (FIX_PLAN D1, D2, D6), with PLACEHOLDER app frames in Barnaby's window: the v3
 * compact captures (film/assets/realapp_v3/compact) and the handover proposal's first-run shots (.demo/review/v3_fix/
 * handover/shots, 1280x658 CSS at 1.5). A2's v4 captures replace them in the film. A missing frame leaves the client
 * blank (the app's ground). */
const ROOT = path.resolve(VIDEO, '..');
const CAP = f => path.join(VIDEO, 'v2/film/assets/realapp_v3/compact', f);
const HO = f => path.join(ROOT, '.demo/review/v3_fix/handover/shots', f);
const V4 = [
  // Thursday 21:47 (scene 2, D1): the icon, the open, maximised and dark, the handover into the slot in light, closed
  ['01-thu-desktop', 'thu-desktop'],
  ['02-thu-icon-selected', 'thu-desktop', null, { sel: 'barnaby', press: 'icon:barnaby' }],
  ['03-thu-open', 'thu-open'],
  ['04-thu-open-blank', 'thu-open', null, { barnabyK: 1, cursor: { x: 120, y: 125, busy: 260 } }],
  ['05-thu-empty-max-dark', 'thu-empty', HO('10_dark_empty_panel_closed.png')],
  ['06-thu-connected', 'thu-connected', HO('14_dark_connected_panel_speaking.png')],
  ['07-thu-flip-light', 'thu-flip', HO('15_light_connected_panel.png')],
  ['08-thu-restore-press', 'thu-flip', HO('15_light_connected_panel.png'), { hover: 'caps:max', press: 'caps:max', cursor: { x: 1219, y: 10 } }],
  ['09-thu-restore-morph', 'thu-restore', HO('15_light_connected_panel.png')],
  ['10-thu-slot-handover', 'thu-slot', CAP('R01_01_connected.png')],
  ['11-thu-close-press', 'thu-close', CAP('R01_01_connected.png')],
  ['12-thu-closed-pinned', 'thu-closed'],
  // Monday 08:52-08:56 (scenes 3-4, D2): the pinned bell, one click, the slot, side by side, the order beside the receipt
  ['13-mon-desktop-pinned', 'mon-desktop'],
  ['14-mon-bell-hover', 'mon-bell-hover'],
  ['15-mon-bell-press', 'mon-bell-hover', null, { press: 'tb:bell' }],
  ['16-mon-open', 'mon-open'],
  ['17-mon-open-blank', 'mon-open', null, { barnabyK: 1, cursor: { x: 337, y: 699, busy: 300 } }],
  ['18-mon-side-by-side', 'mon-side', CAP('R02_02_greeting.png')],
  ['19-mon-po-hover', 'mon-po-press', CAP('R03_05_key_given.png'), { press: null, focus: null }],
  ['20-mon-po-press', 'mon-po-press', CAP('R03_05_key_given.png')],
  ['21-mon-po-loading', 'mon-po-press', CAP('R03_05_key_given.png'), { press: null, loading: .45 }],
  ['22-mon-po-beside-receipt', 'mon-po', CAP('R03_05_key_given.png')],
  // Monday afternoon and dusk (scenes 5-6, D6)
  ['23-mon-afternoon-1431', 'mon-afternoon-empty', CAP('R09_01_ask.png')],
  ['24-dusk-jobs-1614', 'dusk-jobs', CAP('R09_01_ask.png')],
  ['25-dusk-soon-press', 'dusk-soon-press', CAP('R09_03_can_you.png')],
  ['26-dusk-reports-coming-soon', 'dusk-soon', CAP('R09_03_can_you.png')],
  ['27-dusk-workload-1616', 'dusk-workload', CAP('R10_09_added.png')],
  ['28-dusk-jobs-after-1621', 'dusk-jobs-after', CAP('R11_09_done.png')],
  // Tuesday 08:34 (scene 7)
  ['29-tue-morning', 'tue-morning', CAP('R12_01_sheet_top.png')],
];
/** 2x crops of the new pieces: [name, still, x, y, w, h] in 1920x1080 px. */
const DETAILS = [
  ['icon hover', '01-thu-desktop', 96, 110, 170, 170], ['icon selected', '02-thu-icon-selected', 96, 110, 170, 170],
  ['icon, window open', '12-thu-closed-pinned', 96, 110, 170, 170],
  // the whole superbar strip (web, files, media, sheet, bell), so the bell is read against its neighbours (v5: one size)
  ['bell pinned', '13-mon-desktop-pinned', 84, 1010, 490, 70], ['bell hover', '14-mon-bell-hover', 84, 1010, 490, 70],
  ['bell pressed', '15-mon-bell-press', 84, 1010, 490, 70], ['bell running (browser active)', '22-mon-po-beside-receipt', 84, 1010, 490, 70],
  ['bell active', '18-mon-side-by-side', 84, 1010, 490, 70], ['bell starting (busy)', '17-mon-open-blank', 84, 1010, 490, 70],
  ['title bar, max', '06-thu-connected', 0, 0, 480, 60], ['restore pressed', '08-thu-restore-press', 1640, 0, 280, 60],
  ['title bar, slot', '18-mon-side-by-side', 1170, 30, 460, 80], ['close pressed', '11-thu-close-press', 1640, 30, 280, 80],
  ['nav hover', '19-mon-po-hover', 120, 340, 600, 80], ['nav pressed', '20-mon-po-press', 120, 340, 600, 80],
  ['Reports tab pressed', '25-dusk-soon-press', 700, 340, 520, 80], ['tray and clock', '18-mon-side-by-side', 1640, 1010, 280, 70],
];

async function v4(page, tag = 'v4') {
  const url = 'file:///' + path.join(HERE, 'index.html').replace(/\\/g, '/');
  const fileUrl = f => 'file:///' + f.replace(/\\/g, '/');
  const outs = [], shots = {};
  let missing = 0;
  await page.goto(`${url}?state=desktop&blur=0`, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="1"]', { timeout: 10000 });
  for (const [name, preset, frame, extra = {}] of V4) {
    const src = frame && fs.existsSync(frame) ? fileUrl(frame) : null;
    if (frame && !src) { missing++; console.error('placeholder frame missing (blank client):', frame); }
    await page.evaluate(async (preset, extra, src) => {
      const s = pc.preset(preset, { ...extra, ...(src ? { appSrc: src } : {}) });
      pc.render(s); await pc.pending(); pc.render(s);
    }, preset, extra, src);
    await new Promise(r => setTimeout(r, 60));
    const out = path.join(OUT, `shop-pc-${tag}-${name}.png`);
    const buf = await page.screenshot({ path: out });
    shots[name] = buf.toString('base64'); outs.push([name, out]);
    console.log(out);
  }
  // contact sheet: 4 across at 480x270
  const names = outs.map(o => o[0]), rows = Math.ceil(names.length / 4);
  await page.setViewport({ width: 1920, height: rows * 300, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(4,480px);grid-auto-rows:300px">${names.map(n => `<div style="position:relative"><img style="width:480px;height:270px;display:block" src="data:image/png;base64,${shots[n]}"><span style="position:absolute;left:4px;top:272px;font:600 15px Segoe UI;color:#ddd">${n}</span></div>`).join('')}</body>`);
  const sheet = path.join(OUT, `shop-pc-${tag}-sheet.jpg`);
  await page.screenshot({ path: sheet, type: 'jpeg', quality: 86 });
  console.log(sheet);
  // details: 2x crops
  const crops = DETAILS.map(([label, n, x, y, w, h]) => ({ label, n, x, y, w, h }));
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;background:#1a1a1a;padding:10px;display:flex;flex-wrap:wrap;gap:14px;width:1900px;font:600 14px Segoe UI;color:#ddd">${crops.map(c => `<div><div style="width:${c.w * 2}px;height:${c.h * 2}px;overflow:hidden;position:relative;outline:1px solid #444"><img style="position:absolute;left:${-c.x * 2}px;top:${-c.y * 2}px;width:3840px;height:2160px;image-rendering:pixelated" src="data:image/png;base64,${shots[c.n]}"></div><div style="padding-top:3px">${c.label}</div></div>`).join('')}</body>`);
  const dims = await page.evaluate(() => ({ h: document.body.scrollHeight }));
  await page.setViewport({ width: 1920, height: dims.h + 20, deviceScaleFactor: 1 });
  const det = path.join(OUT, `shop-pc-${tag}-details.png`);
  await page.screenshot({ path: det });
  console.log(det);
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  if (missing) console.error(`${missing} placeholder frame(s) missing`);
}

/** A review sheet: the eight non-shop tabs, each as it looks when active, tiled 4x2 at 1920x1080. */
async function sheet(page, out) {
  const ids = ['supplier', 'sms', 'xls', 'invoices', 'parts', 'email', 'bank', 'cal'];
  const url = 'file:///' + path.join(HERE, 'index.html').replace(/\\/g, '/');
  const shots = [];
  for (const id of ids) {
    await page.goto(`${url}?state=tabs&active=${id}&cursor=`, { waitUntil: 'load' });
    await page.waitForSelector('body[data-ready="1"]', { timeout: 10000 });
    shots.push((await page.screenshot({ encoding: 'base64', clip: { x: 0, y: 0, width: 1920, height: 1080 } })));
  }
  await page.setViewport({ width: 1920, height: 2160, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(2,960px);grid-template-rows:repeat(4,540px)">${shots.map((b, i) => `<div style="position:relative"><img style="width:960px;height:540px;display:block" src="data:image/png;base64,${b}"><span style="position:absolute;left:8px;bottom:6px;font:bold 18px Segoe UI;color:#fff;background:#000b;padding:2px 8px">${ids[i]}</span></div>`).join('')}</body>`);
  await page.screenshot({ path: out });
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  console.log(out);
}

/** The film's rule: render() is a pure function of state. For each preset A: re-render A (reference), then render B
 * (with every animatable value pushed off its default), then A again, in the same page. A leak is any pixel more than
 * 32/255 off; below that it's text antialiasing / glass-compositing noise (use ?blur=0 for bit-exact frames). */
async function verify(page, browser) {
  const url = 'file:///' + path.join(HERE, 'index.html').replace(/\\/g, '/');
  await page.goto(`${url}?state=desktop`, { waitUntil: 'load' });
  const names = await page.evaluate(() => Object.keys(PC.STATES));   // every preset, v3 and v4
  let bad = 0;
  for (let i = 0; i < names.length; i++) {
    const a = names[i], b = names[(i + 5) % names.length];
    await page.goto(`${url}?state=${a}${process.env.NOBLUR ? '&blur=0' : ''}`, { waitUntil: 'load' });
    await page.waitForSelector('body[data-ready="1"]', { timeout: 10000 });
    await page.evaluate(a => pc.render(pc.preset(a)), a);
    const first = await page.screenshot({ encoding: 'base64' });
    await page.evaluate((a, b) => { pc.render(pc.preset(b, { po: .3, poHl: .5, reassign: .9, handedBack: 2, scroll: 120, marquee: 333, start: .6, tabIn: .2, dim: .4, secs: 17,
      barnaby: 'max', barnabyK: .4, barnabyMax: .6, theme: 'dark', hover: 'nav:po', press: 'tb:bell', focus: 'desktop', sel: 'barnaby', bellPinned: true, glass: true, barnabyTray: true, loading: .3, cursor: { x: 100, y: 100, busy: 30 } })); pc.render(pc.preset(a)); }, a, b);
    const again = await page.screenshot({ encoding: 'base64' });
    const r = await page.evaluate(async (x, y) => {   // decode + compare off-DOM, in the same tab
      const load = s => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = 'data:image/png;base64,' + s; });
      const [ia, ib] = await Promise.all([load(x), load(y)]);
      const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const g = c.getContext('2d');
      g.drawImage(ia, 0, 0); const A = g.getImageData(0, 0, c.width, c.height).data; g.drawImage(ib, 0, 0); const B = g.getImageData(0, 0, c.width, c.height).data;
      let n = 0, big = 0, mx = 0;
      for (let k = 0; k < A.length; k += 4) { const d = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2])); if (d) { n++; if (d > 32) big++; if (d > mx) mx = d; } }
      return { n, big, mx };
    }, first, again);
    if (r.big) { bad++; fs.writeFileSync(path.join(OUT, `_verify_${a}_a.png`), Buffer.from(first, 'base64')); fs.writeFileSync(path.join(OUT, `_verify_${a}_b.png`), Buffer.from(again, 'base64')); }
    console.log(`${r.big ? 'LEAK' : r.n ? 'ok~ ' : 'ok  '} ${a} (via ${b})  ${r.n} px differ, max ${r.mx}/255, ${r.big} over 32`);
  }
  console.log(bad ? `${bad} state(s) leaked` : 'no leaks: every preset is a function of its state');
}

(async () => {
  let want = process.argv.slice(2);
  // detail check:  node render.js zoom "<query>" x,y,w,h out.png   (2x crop of the 1920x1080 frame)
  const zoom = want[0] === 'zoom' ? { qs: want[1], clip: want[2].split(',').map(Number), out: want[3] } : null;
  if (zoom) want = [];
  const list = want.length ? STILLS.filter(([n]) => want.some(w => n.includes(w))) : STILLS;
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: zoom ? 2 : 1 });
  if (want[0] === 'verify') { await verify(page, browser); await browser.close(); return; }
  if (want[0] === 'v4' || want[0] === 'v5') { await v4(page, want[0]); await browser.close(); return; }
  if (!zoom && (!want.length || want.some(w => 'sheet'.includes(w) || w === 'sheet'))) await sheet(page, path.join(OUT, 'shop-pc-11-tab-pages-sheet.png'));
  if (zoom) {
    const [x, y, width, height] = zoom.clip;
    await page.goto('file:///' + path.join(HERE, 'index.html').replace(/\\/g, '/') + '?' + zoom.qs, { waitUntil: 'load' });
    await page.waitForSelector('body[data-ready="1"]', { timeout: 10000 });
    await page.screenshot({ path: path.resolve(zoom.out), clip: { x, y, width, height } });
    console.log(path.resolve(zoom.out));
    await browser.close();
    return;
  }
  let errors = 0;
  page.on('pageerror', e => { errors++; console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error('console:', m.text()); });
  const url = 'file:///' + path.join(HERE, 'index.html').replace(/\\/g, '/');
  for (const [name, qs, h = 1080] of list) {
    await page.setViewport({ width: 1920, height: h, deviceScaleFactor: 1 });
    await page.goto(`${url}?${qs}`, { waitUntil: 'load' });
    await page.waitForSelector('body[data-ready="1"]', { timeout: 10000 });
    await new Promise(r => setTimeout(r, 120));
    const out = path.join(OUT, `shop-pc-${name}.png`);
    await page.screenshot({ path: out });
    console.log(out);
  }
  await browser.close();
  process.exit(errors ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
