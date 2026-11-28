/* Where the title lockup's mark sits in the frame (bell.py frames its camera on it). Opens rough cut 1's lockup
 * (video/ad/look/title.html, read only) at 1920x1080 in the state d1.js's title scene settles on (tone dark, veil 1,
 * the lockup risen: t 2, the mark at rest) and prints the mark's box in frame px as JSON.
 *     node video/ad/d/world/measure_mark.js        -> {"x":..,"y":..,"w":80,"h":80}  (also out/mark_rect.json)
 * The title scene draws that page as a picture at z 1, level (DS.whole), so page px are frame px. */
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const VIDEO = path.resolve(HERE, '../../..');
const PAGE = path.resolve(VIDEO, 'ad/look/title.html');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  const st = encodeURIComponent(JSON.stringify({ t: 2, dur: 60, tone: 'dark', veil: 1, ring: null }));
  await page.goto('file:///' + PAGE.replace(/\\/g, '/') + '?state=' + st, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="1"]', { timeout: 10000 });
  await new Promise(r => setTimeout(r, 150));
  const r = await page.evaluate(() => {
    const m = document.getElementById('mark').getBoundingClientRect();
    const w = document.querySelector('#lock .w').getBoundingClientRect();
    return { x: m.left, y: m.top, w: m.width, h: m.height, word: { x: w.left, y: w.top, w: w.width, h: w.height } };
  });
  fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
  fs.writeFileSync(path.join(HERE, 'out', 'mark_rect.json'), JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
