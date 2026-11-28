/* Concept D's summoning (summon.py): the shop PC's screen for the 3D monitor at its own 16:10 shape (1920x1200, the
 * look-dev page's lw=1280&lh=800 layout), the same moment as the cold open's 2D page (d1.js, scene 'cold'): Theo's
 * Jobs page on Thu 19 Nov at 21:47:31, his marquee at its first offset, the bell not pinned yet, his arrow resting on the
 * jobs table. Rendered from video/v2/look/shop-pc/index.html with video/node_modules/puppeteer-core and the installed
 * Chrome; nothing is downloaded.
 *     node video/ad/d/world/render_screen.js
 * Writes video/ad/d/world/out/screen/shop-jobs-thu-16x10.png (gitignored; summon.py reads it). */
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const VIDEO = path.resolve(HERE, '../../..');
const PAGE = path.resolve(VIDEO, 'v2/look/shop-pc/index.html');
const OUT = path.join(HERE, 'out', 'screen');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// d1.js's cold open state at its first frame: preset shop-jobs, 2026-11-19, bellPinned false, marquee 40, the cursor
// at (902, 556), the clock 21:47:31
const QS = 'state=shop-jobs&date=2026-11-19&time=21:47&secs=31&bellPinned=false&marquee=40&cursor=902,556';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1200, deviceScaleFactor: 1 });
  let errors = 0;
  page.on('pageerror', e => { errors++; console.error('page error:', e.message); });
  const url = 'file:///' + PAGE.replace(/\\/g, '/');
  await page.goto(`${url}?${QS}&lw=1280&lh=800&blur=0`, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="1"]', { timeout: 10000 });
  await new Promise(r => setTimeout(r, 150));
  const out = path.join(OUT, 'shop-jobs-thu-16x10.png');
  await page.screenshot({ path: out });
  console.log(out);
  await browser.close();
  process.exit(errors ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
