/* Checks for the app's round-5 changes (story film v4, FIX_PLAN section 4), in a headless browser, with no backend:
 * the repo is served statically on a free port (127.0.0.1 only) and stopped afterwards; the replay (?mock=1, ?film)
 * stands in for the server, and the live app is fed the canonical run over an intercepted /api/events.
 *   1. a record card's facts: only money takes the currency ("Job 4481", never "Job £4481"); a cost still does
 *   2. first run: the side panel stays closed (no second "Connect a system") until a system exists, then opens
 *   3. Changes in the side panel: one history (connection, keys, shortcut, new piece) with when and whose yes, the same
 *      in the replay and the live app; a "not now" adds nothing; on a narrow window it is in "What he can do"
 *   4. film mode: ?present=compact&top=1 keeps the top bar; arrive(sec) draws a card's rise and the column's glide
 *   and on every page: no script errors, no middle dots in visible text.
 *
 *   node tests/ui/check_app.js            (puppeteer-core from video/node_modules, the installed Chrome)
 *   node tests/ui/check_app.js --serve    only serve the repo (for video/v2/look/app3/check.js: BARNABY_URL=...) */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const RUN = '/ui/fixtures/demo-run.json';
const EMPTY = '/check/empty-run.json';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

function serve() {                                   // the repo, read-only; "/" is the app; /api/* answers nothing
  const srv = http.createServer((rq, rs) => {
    let u = decodeURIComponent(new URL(rq.url, 'http://x').pathname);
    if (u === '/') u = '/ui/index.html';
    if (u === EMPTY) { rs.writeHead(200, { 'Content-Type': 'application/json' }); return rs.end(JSON.stringify({ state_before: { systems: [] }, events: [] })); }
    if (u.startsWith('/api/')) { rs.writeHead(404, { 'Content-Type': 'application/json' }); return rs.end('{}'); }
    const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); return rs.end(); }
    rs.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(rs);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = await serve();
  const BASE = `http://127.0.0.1:${srv.address().port}`;
  if (process.argv.includes('--serve')) { console.log(`serving ${ROOT} at ${BASE} (Ctrl+C stops it)`); return; }
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] });
  let fails = 0;
  const ok = (what, cond, extra = '') => { if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${extra ? '  (' + extra + ')' : ''}`); };
  const pages = [];
  const page = async (w = 1280, h = 720) => {
    const p = await b.newPage(); p.errors = []; pages.push(p);
    p.on('pageerror', e => p.errors.push(e.message));
    await p.setViewport({ width: w, height: h });
    await p.evaluateOnNewDocument(() => { try { localStorage.removeItem('barnaby-theme'); } catch (_) {} });
    return p;
  };
  const film = async (p, q) => {
    await p.goto(`${BASE}/?mock=1&film&${q}`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.barnabyFilm && window.barnabyFilm.ready, { timeout: 15000 });
    await p.evaluate(() => window.barnabyFilm.ready);
  };
  const F = (p, fn, ...a) => p.evaluate((fn, a) => window.barnabyFilm[fn](...a), fn, a);
  const dots = p => p.evaluate(() => {               // middle dots in visible text
    const out = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t; (t = tw.nextNode());) if (/[\u00b7\u2022\u22c5]/.test(t.nodeValue) && t.parentElement && t.parentElement.getClientRects().length && !t.parentElement.closest('.sr-only')) out.push(t.nodeValue.trim().slice(0, 60));
    return out;
  });
  const shown = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(n => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden').length, sel);

  // 1. money only on money
  let p = await page();
  await film(p, `fixture=${RUN}`);
  const iA12 = await p.evaluate(() => window.barnabyFilm.events().findIndex(e => e.type === 'approval.requested' && e.data.id === 'a12'));
  await F(p, 'seek', 'a12', { open: ['a12'] });
  const a12 = await p.evaluate(() => [...document.querySelectorAll('#card-a12 .fact')].map(f => [f.querySelector('dt').textContent, f.querySelector('dd').textContent]));
  ok('a record card prints its job as a number: "Job 4481", not "Job £4481"', iA12 > 0 && a12.some(([k, v]) => k === 'Job' && v === '4481'), JSON.stringify(a12));
  const synth = await p.evaluate(() => {
    window.Barnaby.showCard({ id: 'chk1', tier: 'write', kind: 'call', category: 'record', title: 'Change a job: 4481', ask: 'Change job 4481?',
      facts: [['Job', '4481'], ['Cost', '12.50'], ['Total', '65.00'], ['Status', 'booked → ready'], ['Hours', '3.5']] });
    return Object.fromEntries([...document.querySelectorAll('#card-chk1 .fact')].map(f => [f.querySelector('dt').textContent, f.querySelector('dd').textContent]));
  });
  ok('…a cost and a total still take the currency; job, status and hours do not', synth.Cost === '£12.50' && synth.Total === '£65.00' && synth.Job === '4481' && synth.Hours === '3.5' && synth.Status === 'booked → ready', JSON.stringify(synth));
  // the order's receipt names the item by the order's own record (the card's arguments said "10 × part 1")
  const iPo = await p.evaluate(() => { const E = window.barnabyFilm.events(), c = E.findIndex(e => e.type === 'tool.call' && e.data.tool === 'create_purchase_order');
    return E.findIndex((e, k) => k > c && e.type === 'tool.result' && e.data.id === E[c].data.id); });
  await F(p, 'seek', { index: iPo });
  const po = await p.evaluate(() => { const r = document.querySelector('.receipt.cat-order'); return r && { title: r.querySelector('.title').textContent, item: r.querySelector('.fact.item dd').textContent }; });
  ok('the order\'s receipt: "Order no. 3 placed", "10 × Brake pads (Shimano resin, pair)"', po && po.title === 'Order no. 3 placed' && po.item === '10 × Brake pads (Shimano resin, pair)', JSON.stringify(po));

  // 2. first run: one way in, the side panel closed until a system exists
  p = await page(1280, 657);
  await film(p, `fixture=${EMPTY}&theme=dark`);
  await F(p, 'seek', { index: -1 }); await F(p, 'done');
  const first = await p.evaluate(() => ({ closed: document.body.classList.contains('insp-closed'), insp: getComputedStyle(document.getElementById('inspector')).display,
    btn: getComputedStyle(document.querySelector('.icon-btn.panel')).display, connects: [...document.querySelectorAll('.connect-first, .iconnect')].filter(n => n.getClientRects().length).length }));
  ok('first run: the side panel is closed and its switch hidden', first.closed && first.insp === 'none' && first.btn === 'none', JSON.stringify(first));
  ok('first run: one "Connect a system" on the page, not two', first.connects === 1, String(first.connects));
  await film(p, `fixture=${RUN}&theme=dark`);
  await F(p, 'seek', { index: -1 });
  ok('the replay of a run that connects its system starts with none', await p.evaluate(() => document.body.classList.contains('no-system') && document.body.classList.contains('insp-closed')));
  const iConn = await p.evaluate(() => window.barnabyFilm.events().findIndex(e => e.type === 'system.connected'));
  await F(p, 'seek', { index: iConn - 1 });
  ok('…still closed while it connects', await p.evaluate(() => document.body.classList.contains('insp-closed')));
  await F(p, 'seek', { index: iConn });
  const opened = await p.evaluate(() => ({ closed: document.body.classList.contains('insp-closed'), w: document.getElementById('inspector').getBoundingClientRect().width, text: document.getElementById('inspector').innerText }));
  ok('…and opens with the system once it is connected', !opened.closed && opened.w > 250 && /He can use\s+6 of 23/.test(opened.text), `${opened.w}px`);
  await F(p, 'panel', false); await F(p, 'seek', { index: iConn });
  ok('film: panel(false) keeps it closed through a seek; panel(\'auto\') hands it back to the app', await p.evaluate(() => document.body.classList.contains('insp-closed')) && await F(p, 'panel', 'auto') === true);

  // 3. Changes: the replay
  await F(p, 'seek', { index: 1e6 });
  const ch = await F(p, 'changes');
  const want = [['connect', "Connected the shop's back office"], ['key', 'Key given: ordering parts from your suppliers'],
    ['key', "Keys given: texting or emailing customers and changing a job's status"], ['shortcut', 'A shortcut: hand back a bike in one step'],
    ['build', 'A new piece: a weekly workload report'], ['key', 'Key given: giving jobs to a different mechanic']];
  ok('Changes: six, in order, in the record\'s words', ch.length === 6 && want.every(([k, w], i) => ch[i].kind === k && ch[i].what === w), ch.map(c => c.what).join(' | '));
  ok('…each says whose yes', ch[0].who === 'You connected it' && ch.slice(1).every(c => /^Your clicks?$/.test(c.who)) && ch[2].who === 'Your clicks', ch.map(c => c.who).join(', '));
  ok('…each has its time', ch.every(c => /^\d\d:\d\d$|^\w{3} \d\d:\d\d$|^\d+ \w{3}$/.test(c.when)), ch.map(c => c.when).join(', '));
  const insp = await p.evaluate(() => document.getElementById('inspector').innerText);
  ok('the side panel shows Changes in place of the two old lists', /Changes/.test(insp) && /A shortcut: hand back a bike in one step/.test(insp) && !/Keys you gave him|Made with your say-so/.test(insp));
  const canon = { 'connect:shop': 'Thu 21:47', a1: 'Mon 08:55', a3: 'Mon 14:20', a11: 'Mon 14:20', a13: 'Mon 16:16', a14: 'Mon 16:21' };
  const timed = await F(p, 'changes', canon);
  ok('film: changes({key: time}) prints the canon times', timed.map(c => c.when).join(',') === 'Thu 21:47,Mon 08:55,Mon 14:20,Mon 14:20,Mon 16:16,Mon 16:21' && /Mon 16:21/.test(await p.evaluate(() => document.getElementById('inspector').innerText)), timed.map(c => `${c.key}=${c.when}`).join(' '));
  await F(p, 'seek', 'a1', { open: ['a1'] }); await F(p, 'answer', 'a1', false);
  ok('a "not now" adds no change', (await F(p, 'changes')).map(c => c.kind).join() === 'connect');
  ok('no middle dots, no script errors (1280 wide, dark)', !(await dots(p)).length && !p.errors.length, p.errors.join(' / '));

  // 3b. Changes in the live app: the run over /api/events, its final state at /api/state
  const finalState = await (async () => { await F(p, 'seek', { index: 1e6 }); return p.evaluate(async () => (await fetch('/api/state')).json()); })();
  const runJson = JSON.parse(fs.readFileSync(path.join(ROOT, RUN), 'utf8'));
  const sse = runJson.events.map((e, i) => `data: ${JSON.stringify({ id: i + 1, type: e.type, data: e.data, ts: e.ts })}\n\n`).join('');
  const live = await page(1440, 900);
  await live.setRequestInterception(true);
  let served = 0;
  live.on('request', r => {
    const u = r.url();
    if (u.includes('/api/state')) return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(finalState) });
    if (u.includes('/api/events')) return served++ ? r.respond({ status: 204, body: '' }) : r.respond({ status: 200, contentType: 'text/event-stream', body: sse });
    r.continue();
  });
  await live.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await live.waitForFunction(() => /A new piece/.test(document.getElementById('inspector').innerText), { timeout: 15000 }).catch(() => {});
  const liveText = await live.evaluate(() => [...document.querySelectorAll('#inspector .irow.change .ilabel')].map(n => n.firstChild.textContent));
  ok('live: the same six changes from the server\'s events', liveText.length === 6 && want.every(([, w], i) => liveText[i] === w), liveText.join(' | '));
  ok('live: the side panel is open (a system exists)', await live.evaluate(() => !document.body.classList.contains('insp-closed')));
  ok('live: no script errors', !live.errors.length, live.errors.join(' / '));

  // 3c. on a narrow window there is no side panel: Changes is in "What he can do"
  const narrow = await page(460, 760);
  await film(narrow, `fixture=${RUN}&present=compact`);
  await F(narrow, 'seek', { index: 1e6 }); await F(narrow, 'sheet', true); await F(narrow, 'done');
  const inSheet = await narrow.evaluate(() => { const c = document.querySelector('#map .changes'); return c && getComputedStyle(c).display !== 'none' ? [...c.querySelectorAll('.ab.change .what')].map(n => n.textContent) : null; });
  ok('narrow: Changes is in "What he can do", the same six', inSheet && inSheet.length === 6 && inSheet[3] === want[3][1], inSheet && inSheet.join(' | '));
  const wide = await page(1440, 900);
  await film(wide, `fixture=${RUN}`);
  await F(wide, 'seek', { index: 1e6 }); await F(wide, 'panel', true); await F(wide, 'sheet', true);
  ok('wide, with the side panel: not repeated in "What he can do"', await wide.evaluate(() => getComputedStyle(document.querySelector('#map .changes')).display === 'none'));

  // 4. film mode: the top bar on request; arrivals frame by frame
  const top = await page(460, 578);
  await film(top, `fixture=${RUN}&present=compact&top=1&theme=light`);
  await F(top, 'seek', { index: 1e6 });
  const bar = await top.evaluate(() => { const t = document.querySelector('.top').getBoundingClientRect(), m = document.getElementById('toggle-map').getBoundingClientRect();
    return { vis: getComputedStyle(document.querySelector('.top')).visibility, h: Math.round(t.height), btn: m.width > 20 && m.top >= 0 && m.bottom <= 48 && m.right <= 460 }; });
  ok('?present=compact&top=1 keeps the top bar and "What he can do" in it', bar.vis === 'visible' && bar.h === 48 && bar.btn, JSON.stringify(bar));
  await F(top, 'sheet', true);
  ok('…and the sheet opens under it', await top.evaluate(() => Math.round(document.getElementById('map').getBoundingClientRect().top) === 48));
  const noTop = await page(460, 578);
  await film(noTop, `fixture=${RUN}&present=compact`);
  ok('without top=1 the compact window has no top bar', await noTop.evaluate(() => getComputedStyle(document.querySelector('.top')).visibility === 'hidden'));
  await noTop.goto(`${BASE}/?present=compact&top=1&static=1`, { waitUntil: 'domcontentloaded' });
  ok('top=1 is film mode only', await noTop.evaluate(() => !document.body.classList.contains('present-top')));

  const ar = await page(460, 578);
  await film(ar, `fixture=${RUN}&present=compact&theme=light`);
  await F(ar, 'seek', 'a1', { open: ['a1'] });
  const at = async s => { const r = await F(ar, 'arrive', s); r.op = await ar.evaluate(() => +getComputedStyle(document.getElementById('card-a1')).opacity); r.y = await ar.evaluate(() => getComputedStyle(document.getElementById('card-a1')).transform); return r; };
  const a0 = await at(0), aMid = await at(0.08), aEnd = await at(1);
  ok('arrive(0): the card at the start of its rise, the column where it was', a0.nodes >= 1 && a0.op < 0.05 && Math.abs(a0.scroll - Math.round(a0.from)) <= 1, JSON.stringify({ nodes: a0.nodes, op: a0.op, scroll: a0.scroll, from: a0.from }));
  ok('arrive(0.08): part-way (rising, gliding)', aMid.op > 0.05 && aMid.op < 0.99 && (a0.from === a0.to || (aMid.scroll !== a0.scroll && aMid.scroll !== aEnd.scroll)), JSON.stringify({ op: aMid.op, scroll: aMid.scroll, from: a0.from, to: a0.to }));
  ok('arrive(1): risen and settled', aEnd.op === 1 && /none|matrix\(1, 0, 0, 1, 0, 0\)/.test(aEnd.y) && Math.abs(aEnd.scroll - a0.to) <= 1, JSON.stringify({ op: aEnd.op, t: aEnd.y, scroll: aEnd.scroll, to: a0.to }));
  ok('film: theme() switches light and dark', await F(ar, 'theme', 'dark') === 'dark' && await F(ar, 'theme', 'light') === 'light');
  const talk = async () => ar.evaluate(() => { const t = document.getElementById('talk'), cs = getComputedStyle(t); return { label: t.querySelector('.label').textContent, tr: cs.transform, sh: cs.boxShadow, f: cs.filter }; });
  await F(ar, 'hover', '#talk'); const tHover = await talk();
  await F(ar, 'listen', true); const tHeld = await talk();
  ok('Hold to talk, held: pressed in, a halo, "Listening…" (hovered first: not pressed)', tHover.tr === 'none' && tHeld.tr !== 'none' && tHeld.sh !== 'none' && tHeld.label === 'Listening…' && tHeld.f !== tHover.f, JSON.stringify({ tHover, tHeld }));
  await F(ar, 'listen', false); await F(ar, 'release');

  for (const q of pages) if (q.errors.length) ok(`no script errors on ${q.url().replace(BASE, '')}`, false, q.errors.join(' / '));
  for (const q of [top, narrow]) { const d = await dots(q); ok(`no middle dots (${q.url().replace(BASE, '').slice(0, 60)})`, !d.length, d.join(' | ')); }
  await b.close(); srv.close();
  console.log(fails ? `${fails} FAILED` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
