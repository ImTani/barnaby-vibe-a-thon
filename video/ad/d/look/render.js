/* Concept D's comps -> review contact sheets. Run from anywhere:
 *   node video/ad/d/look/render.js [substring ...]   each sheet (SHEETS below): its comp drawn at six moments over a
 *                                                    review background (review/bg/*.jpg: clean plates of the real app
 *                                                    and Theo's pages, as the style frames shot them), tiled 3x2 at
 *                                                    640x360 (the phone size) into review/<name>.jpg
 *   FULL=<dir> node ...                              also writes every moment at 1920x1080 into <dir> (for a close look;
 *                                                    keep it out of the repo)
 *   node video/ad/d/look/render.js list
 * One static server (127.0.0.1, read-only, the repo root), one headless Chrome (video/node_modules/puppeteer-core and
 * the installed Chrome), ffmpeg for the tiling. A comp is loaded once and driven through COMP.render(state). */
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { execFileSync } = require('child_process');
const HERE = __dirname, ROOT = path.resolve(HERE, '../../../..'), VIDEO = path.join(ROOT, 'video');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.join(HERE, 'review');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

// the six moments of each comp; bg = a plate in review/bg (none = black); a state's label is drawn on its tile
const S = (t, o = {}) => Object.assign({ t }, o);
const SHEETS = [
  { name: 'title_open', comp: 'title', bg: 'jobs2009', states: [S(.18), S(.42), S(.75), S(1.08), S(1.2), S(2.4)] },
  { name: 'title_eps', comp: 'title', bg: 'receipt', states: [S(2.2, { preset: 'ep1', ground: 'dark', anchor: 'center', x: 960, y: 540 }), S(2.2, { preset: 'ep2', ground: 'dark', anchor: 'center', x: 960, y: 540 }), S(1.5, { preset: 'ep3', ground: 'dark', anchor: 'center', x: 960, y: 540 }), S(2.2, { preset: 'ep4', ground: 'dark', anchor: 'center', x: 960, y: 540 }), S(2.2, { preset: 'next', ground: 'dark', anchor: 'center', x: 960, y: 540 }), S(2.2, { preset: 'ep2', lite: true, anchor: 'tl', x: 70, y: 24, tilt: -1.5 })] },
  // the titles on the app's ivory (lite), as the scenes set them; the caption face at size c, lite, as DS.meme does
  { name: 'title_light', comp: 'title', bg: 'receipt', states: [S(2.6, { preset: 'ep1', lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 }), S(2.6, { preset: 'ep2', lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 }), S(2.6, { preset: 'ep3', lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 }), S(2.6, { preset: 'ep4', lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 }), S(.9, { preset: 'ep2', lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2, times: [.1, .2, .3, .4, .5, .6, .7, .8, .85, .9, .95] }), S(1.4, { lines: ['Dev: [31 hours.] His week: 20.'], size: 'c', lite: true, anchor: 'tl', x: 262, y: 106, tilt: -2, out: null })] },
  { name: 'system_status', comp: 'system', bg: 'connect', states: [S(.08), S(.22), S(.45), S(.8), S(1.4), S(3)] },
  { name: 'system_quests_cleared', comp: 'system', bg: 'readme', states: [S(.3, { mode: 'quests' }), S(.9, { mode: 'quests' }), S(2.4, { mode: 'quests', done: 1 }), S(.12, { mode: 'cleared', line: 2 }), S(.5, { mode: 'cleared', line: 3 }), S(.6, { mode: 'cleared', all: true })] },
  { name: 'readme', comp: 'readme', bg: null, states: [S(.2), S(1.2), S(1.4, { strike: [{ line: 2, at: 1.2 }] }), S(2, { strike: [{ line: 2, at: .1 }, { line: 3, at: 1.6 }] }), S(2, { strike: [{ line: 2, at: 0 }, { line: 3, at: 0 }, { line: 4, at: 0 }, { line: 5, at: 1.4 }] }), S(3, { strike: [{ line: 2, at: 0 }, { line: 3, at: 0 }, { line: 4, at: 0 }, { line: 5, at: 1 }], cam: { scale: 1.6, x: 860, y: 520 } })] },
  { name: 'scouter', comp: 'scouter', bg: 'jobsdue', states: [S(.15), S(.5), S(1.0), S(1.3), S(2.4), S(4.8)] },
  { name: 'gbabox', comp: 'gbabox', bg: 'receipt', states: [S(.1), S(.45), S(.9), S(1.3), S(1.45), S(2.9, { pages: [{ lines: ['BARNABY learned ORDER PARTS!'], at: .15 }, { lines: ['Each time, he will still', 'ask you first.'], at: 1.9 }] })] },
  { name: 'fusion', comp: 'fusion', bg: 'fused', states: [S(.3), S(.75), S(1.3), S(1.86), S(2.0), S(3.2)] },
  { name: 'card', comp: 'card', bg: 'build', states: [S(.2), S(.45), S(.8), S(1.6), S(2.45), S(3.4)] },
  { name: 'evolution', comp: 'evolution', bg: null, states: [S(.6), S(2.2), S(4.6), S(6.15), S(6.5), S(9.2)] },
  { name: 'tbc', comp: 'tbc', bg: 'guilty', states: [S(0, { bg: 'review/bg/guilty.jpg' }), S(.12, { bg: 'review/bg/guilty.jpg' }), S(.45, { bg: 'review/bg/guilty.jpg' }), S(.6, { bg: 'review/bg/guilty.jpg' }), S(1.6, { bg: 'review/bg/guilty.jpg' }), S(1.6)] },
  { name: 'end', comp: 'end', bg: null, states: [S(.4), S(1.2), S(2.2), S(3.4), S(4.6), S(7)] },
];

function serve() {
  const srv = http.createServer((rq, rs) => {
    const u = decodeURIComponent(new URL(rq.url, 'http://x').pathname), f = path.join(ROOT, u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); return rs.end(); }
    rs.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    rs.end(fs.readFileSync(f));
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

(async () => {
  const args = process.argv.slice(2);
  if (args[0] === 'list') { for (const s of SHEETS) console.log(s.name.padEnd(24), s.comp, s.bg || ''); return; }
  const sheets = SHEETS.filter(s => !args.length || args.some(a => s.name.includes(a)));
  const FULL = process.env.FULL ? path.resolve(process.env.FULL) : null;
  if (FULL) fs.mkdirSync(FULL, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlook-'));
  const srv = await serve(), BASE = `http://127.0.0.1:${srv.address().port}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none'] });
  let errors = 0;
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => { errors++; console.error('page error:', e.message); });
    // ad-look.css names Segoe Print by a file URL as a fallback (not loadable over http; local() has it): not an error
    const BENIGN = /segoepr\.ttf|favicon|status of 404/;
    page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text() + (m.location() && m.location().url || ''))) { errors++; console.error('console:', m.text()); } });
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    for (const sh of sheets) {
      await page.goto(`${BASE}/video/ad/d/look/${sh.comp}.html`, { waitUntil: 'load' });
      await page.waitForSelector('body[data-ready="1"]', { timeout: 20000 });
      const bg = sh.bg ? `${BASE}/video/ad/d/look/review/bg/${sh.bg}.jpg` : null;
      if (bg) await page.evaluate(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; }), bg);
      const tiles = [];
      for (let i = 0; i < sh.states.length; i++) {
        const st = sh.states[i];
        await page.evaluate((st, bg, label) => {
          document.documentElement.style.background = bg ? `#000 url("${bg}") 0 0 / 1920px 1080px no-repeat` : '#000';
          COMP.render(st);
          let l = document.getElementById('__label');
          if (!l) { l = document.createElement('div'); l.id = '__label'; l.style.cssText = 'position:fixed;right:14px;bottom:10px;z-index:99999;font:600 34px/1 Consolas,monospace;color:#fff;background:rgba(0,0,0,.72);padding:6px 12px;border-radius:6px'; document.body.appendChild(l); }
          l.textContent = label;
        }, st, bg, `t ${(+st.t).toFixed(2)}`);
        await new Promise(r => setTimeout(r, 60));
        const f = path.join(tmp, `${sh.name}_${i}.png`);
        // the full frame for a close look is taken without its label
        if (FULL) {
          await page.evaluate(() => { document.getElementById('__label').style.display = 'none'; });
          await page.screenshot({ path: path.join(FULL, `${sh.name}_${i}.png`) });
          await page.evaluate(() => { document.getElementById('__label').style.display = ''; });
        }
        await page.screenshot({ path: f });
        tiles.push(f);
      }
      const out = path.join(OUT, sh.name + '.jpg');
      const ins = tiles.flatMap(f => ['-i', f]);
      const filt = tiles.map((_, i) => `[${i}:v]scale=640:360:flags=lanczos[s${i}]`).join(';') + ';' + tiles.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${tiles.length}:layout=0_0|640_0|1280_0|0_360|640_360|1280_360[v]`;
      execFileSync('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', filt, '-map', '[v]', '-q:v', '4', out]);
      console.log(sh.name.padEnd(24), (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
    }
  } finally { await browser.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  process.exit(errors ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
