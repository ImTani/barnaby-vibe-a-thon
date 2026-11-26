/* Synapse on the plan: comps -> PNG. Run from anywhere:
 *   node video/v2/look/synapse/render.js [substring ...]        for each comps/<name>.html:
 *       frames/<name>.png            the 1920x1080 frame
 *       frames/<name>-close.png      the push-in, framed by the comp's own camera (COMP.cams.close, film convention
 *                                    [x, y, s]: source point at the frame centre, zoom s, clamped to the frame edges)
 *       frames/<name>-close-640.png  that push-in shown 640 px wide (the 1080p picture scaled down, as on a phone)
 *   node video/v2/look/synapse/render.js zoom <name> x,y,w,h     2x crop of one comp -> _check/zoom-<name>.png
 * Same renderer as ../worlds2/render.js: video/node_modules/puppeteer-core and the installed Chrome; nothing is
 * downloaded; one browser. A comp signals it is ready by setting document.body.dataset.ready = '1'. */
const fs = require('fs');
const path = require('path');
const HERE = __dirname;
const VIDEO = path.resolve(HERE, '../../..');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1920, H = 1080;

/* the film's camera (video/v2/film/shots.js frameImg) applied to the page itself */
function camTransform([x, y, s]) {
  const vw = W * s, vh = H * s;
  const L = Math.min(0, Math.max(W - vw, W / 2 - x * s)), T = Math.min(0, Math.max(H - vh, H / 2 - y * s));
  return `translate(${L.toFixed(2)}px,${T.toFixed(2)}px) scale(${s})`;
}

(async () => {
  const args = process.argv.slice(2);
  const zoom = args[0] === 'zoom' ? { name: args[1], clip: args[2].split(',').map(Number) } : null;
  const COMPS = path.join(HERE, 'comps'), OUT = path.join(HERE, zoom ? '_check' : 'frames');
  const names = fs.readdirSync(COMPS).filter(f => f.endsWith('.html') && !f.startsWith('_')).map(f => f.slice(0, -5))
    .filter(n => zoom ? n === zoom.name : (!args.length || args.some(a => n.includes(a))));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  let errors = 0;
  page.on('pageerror', e => { errors++; console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors++; console.error('console:', m.text()); } });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: zoom ? 2 : 1 });
  const cams = {};
  for (const n of names) {
    await page.goto(require('url').pathToFileURL(path.join(COMPS, n + '.html')).href, { waitUntil: 'load' });
    await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 });
    await new Promise(r => setTimeout(r, 150));
    if (zoom) {
      const [x, y, width, height] = zoom.clip, out = path.join(OUT, `zoom-${n}.png`);
      await page.screenshot({ path: out, clip: { x, y, width, height } }); console.log(out); continue;
    }
    const wide = path.join(OUT, n + '.png');
    await page.screenshot({ path: wide, clip: { x: 0, y: 0, width: W, height: H } }); console.log(wide);
    cams[n] = await page.evaluate(() => window.COMP.cams);
    const close = path.join(OUT, n + '-close.png');
    await page.evaluate(t => { document.body.style.transformOrigin = '0 0'; document.body.style.transform = t; }, camTransform(cams[n].close));
    await new Promise(r => setTimeout(r, 120));
    await page.screenshot({ path: close, clip: { x: 0, y: 0, width: W, height: H } }); console.log(close, JSON.stringify(cams[n].close));
  }
  // the phone check: each push-in, the 1080p picture scaled to 640 px wide (one page, after the comps)
  if (!zoom) {
    await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
    for (const n of names) {
      const b64 = fs.readFileSync(path.join(OUT, n + '-close.png')).toString('base64'), small = path.join(OUT, n + '-close-640.png');
      await page.setContent(`<html><body style="margin:0;background:#000"><img src="data:image/png;base64,${b64}" style="display:block;width:640px;height:360px"></body></html>`, { waitUntil: 'load' });
      await page.screenshot({ path: small, clip: { x: 0, y: 0, width: 640, height: 360 } }); console.log(small);
    }
  }
  if (!zoom) fs.writeFileSync(path.join(OUT, 'cams.json'), JSON.stringify(cams, null, 1) + '\n');
  await browser.close();
  process.exit(errors ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
