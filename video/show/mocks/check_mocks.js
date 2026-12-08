/* Checks the pitch's mocks in headless Chrome and screenshots each at its settled end.
 *   node video/show/mocks/check_mocks.js [name ...] [--frames]
 * video/show/ is served read-only on a free 127.0.0.1 port, as the show's server serves it. For each mock: no console
 * errors or page errors, it plays and settles, R and postMessage({type: 'replay'}) replay it, ?at=end draws the same
 * settled frame at once, and the visible text has no middle dots, emoji or placeholder words. The settled frames go
 * to .demo/pitch/mock_shots/<name>.png (--frames also writes a frame each second, <name>_t<n>.png). */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '../../..'), SHOW = path.resolve(__dirname, '..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.join(ROOT, '.demo/pitch/mock_shots');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const ALL = ['fabric', 'people', 'apispec', 'slack'];

function serve() {
  const srv = http.createServer((rq, rs) => {
    const u = decodeURIComponent(new URL(rq.url, 'http://x').pathname), f = path.join(SHOW, u);
    if (!f.startsWith(SHOW + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); return rs.end(); }
    rs.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(rs);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const names = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const frames = process.argv.includes('--frames');
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(), BASE = `http://127.0.0.1:${srv.address().port}/mocks`;
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--font-render-hinting=none'] });
  let fails = 0;
  const ok = (what, cond, extra = '') => { if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${extra ? '  (' + extra + ')' : ''}`); };
  for (const name of names.length ? names : ALL) {
    const p = await b.newPage();
    await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    const errors = [];
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
    p.on('pageerror', e => errors.push('pageerror: ' + e.message));
    p.on('requestfailed', r => errors.push('requestfailed: ' + r.url()));
    const t0 = Date.now();
    await p.goto(`${BASE}/${name}.html`, { waitUntil: 'load' });
    if (frames) for (let s = 1; s <= 11; s++) { await wait(s * 1000 - (Date.now() - t0)); await p.screenshot({ path: path.join(OUT, `${name}_t${String(s).padStart(2, '0')}.png`) }); }
    await p.waitForFunction(() => document.documentElement.dataset.mock === 'settled', { timeout: 25000 }).catch(() => {});
    const took = (Date.now() - t0) / 1000;
    ok(`${name}: plays and settles`, await p.evaluate(() => document.documentElement.dataset.mock === 'settled'), `${took.toFixed(1)} s`);
    await wait(400);
    await p.screenshot({ path: path.join(OUT, `${name}.png`) });
    const played = await p.evaluate(() => document.body.innerText);
    // the words a person reads: no middle dot, no emoji, no placeholder text
    ok(`${name}: no middle dots`, !/·/.test(played));
    ok(`${name}: no emoji`, !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(played));
    ok(`${name}: no placeholder words`, !/lorem|ipsum|placeholder|john doe|jane doe|acme|concept|mockup/i.test(played));
    // replay by postMessage, then by R
    await p.evaluate(() => window.postMessage({ type: 'replay' }, '*'));
    await wait(300);
    ok(`${name}: postMessage replay restarts it`, await p.evaluate(() => document.documentElement.dataset.mock === 'playing'));
    await p.keyboard.press('KeyR');
    await wait(300);
    ok(`${name}: R restarts it`, await p.evaluate(() => document.documentElement.dataset.mock === 'playing'));
    await p.waitForFunction(() => document.documentElement.dataset.mock === 'settled', { timeout: 25000 }).catch(() => {});
    const replayed = await p.evaluate(() => document.body.innerText);
    ok(`${name}: a replay settles on the same words`, replayed === played);
    // the settled frame at once
    await p.goto(`${BASE}/${name}.html?at=end`, { waitUntil: 'load' });
    await p.waitForFunction(() => document.documentElement.dataset.mock === 'settled', { timeout: 5000 }).catch(() => {});
    await wait(300);
    const atEnd = await p.evaluate(() => document.body.innerText);
    ok(`${name}: ?at=end is the same settled frame`, atEnd === played);
    await p.screenshot({ path: path.join(OUT, `${name}_at_end.png`) });
    ok(`${name}: no console errors`, !errors.length, errors.slice(0, 4).join(' | '));
    await p.close();
  }
  await b.close(); srv.close();
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
