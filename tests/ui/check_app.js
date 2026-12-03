/* Checks for the app's round-5 changes (story film v4, FIX_PLAN section 4), in a headless browser, with no backend:
 * the repo is served statically on a free port (127.0.0.1 only) and stopped afterwards; the replay (?mock=1, ?film)
 * stands in for the server, and the live app is fed the canonical run over an intercepted /api/events.
 *   1. a record card's facts: only money takes the currency ("Job 4481", never "Job £4481"); a cost still does
 *   2. first run: the side panel stays closed (no second "Connect a system") until a system exists, then opens
 *   3. Changes in the side panel: one history (connection, keys, shortcut, new piece) with when and whose yes, the same
 *      in the replay and the live app; a "not now" adds nothing; on a narrow window it is in "What he can do"
 *   4. film mode: ?present=compact&top=1 keeps the top bar; arrive(sec) draws a card's rise and the column's glide
 * and v5 (story film v5, V5_PLAN, C1):
 *   5. nothing moves when the title changes (Barnaby, Listening, Looking into it, Answering, Barnaby) or when What he
 *      can do opens or a room on its plan is clicked: the bar's buttons stay put, earlier replies don't reflow
 *   6. live words in the composer: film mode (listen, interim on word times, the settle, the words leaving as the bubble
 *      rises, a long line); the live path (Pipecat's RTVI messages into voice.js's own handler, the hold, a pause that
 *      sends the first part, the bubble from turn.start); ?voicesim from a hold on the real button
 *   7. New conversation: the thread to Earlier conversations, the welcome, Changes untouched; the film's split and
 *      reopen; the side panel's list; waiting while a card is open; the live app splitting its replay after a reload
 *   8. steppable animation: scroll(to, {t, dur}) eased to a fraction of a pixel, the plan's spinner on phase(), moving()
 * and v5 polish (V5 review of the v4 captures):
 *   9. the composer grows to fit what he hears: the words wrap at word boundaries, the field grows a line at a time
 *      (eased, film frame by frame), up to three lines (then the newest three, the start fading off the top), the
 *      column's foot staying on it; it closes back to one line as the bubble lands; live, the same by CSS
 *  10. what an arrival replaces stays until it is replaced: the welcome fades out under the connecting plan as it rises
 *      (never an empty column for a frame); Hold to talk hovered with no press (the hand resting on it)
 *  11. a wait for the model provider (a per-minute limit) is a labelled wait: the bar and the live line say whom he
 *      waits for, the step why ("trying again in 17 seconds"); once it answers it is kept as "Waited for …"
 *   and on every page: no script errors, no middle dots in visible text.
 * (The live words end to end, with the real voice bot and WebRTC: tests/voice/e2e_live_words.js.)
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
  // The hidden pinned request must not create sideways scrolling on the welcome screen.
  for (const width of [1400, 960, 768, 390, 320]) {
    await p.setViewport({ width, height: 800 });
    const bounds = await p.evaluate(() => {
      const column = document.querySelector('main.grid');
      const intro = document.querySelector('.msg.intro');
      column.scrollLeft = 100;
      return { client: column.clientWidth, scroll: column.scrollWidth, left: column.scrollLeft,
        introFits: [...intro.children].filter(n => n.getClientRects().length).every(n => {
          const r = n.getBoundingClientRect(), box = column.getBoundingClientRect();
          return r.left >= box.left && r.right <= box.right;
        }) };
    });
    ok(`welcome at ${width}px has no horizontal overflow or sideways scroll`,
      bounds.scroll <= bounds.client + 1 && bounds.left === 0 && bounds.introFits, JSON.stringify(bounds));
  }
  await p.setViewport({ width: 1280, height: 657 });
  await film(p, `fixture=${RUN}&theme=dark`);
  await F(p, 'seek', { index: -1 });
  ok('the replay of a run that connects its system starts with none', await p.evaluate(() => document.body.classList.contains('no-system') && document.body.classList.contains('insp-closed')));
  const iConn = await p.evaluate(() => window.barnabyFilm.events().findIndex(e => e.type === 'system.connected'));
  // 10. the welcome stays until the connecting plan replaces it: it fades out under the plan as the plan rises
  const iConnecting = await p.evaluate(() => window.barnabyFilm.events().findIndex(e => e.type === 'system.connecting'));
  if (iConnecting >= 0) {
    await F(p, 'seek', { index: iConnecting - 1 }); await F(p, 'arrive', 1);
    const welcomeY = await p.evaluate(() => document.querySelector('#messages .msg.intro').getBoundingClientRect().top);
    await F(p, 'seek', { index: iConnecting });
    const swap = async t => { await F(p, 'arrive', t); return p.evaluate(() => { const L = document.querySelector('.col-leaving'), w = L.querySelector('.msg.intro'), pl = document.querySelector('#trace .plan');
      return { copy: !!w, op: L.style.opacity === '' ? 1 : +L.style.opacity, y: w ? w.getBoundingClientRect().top : null, plan: pl ? +getComputedStyle(pl).opacity : null, intro: document.querySelectorAll('#messages .msg.intro').length, moving: window.barnabyFilm.moving().any }; }); };
    const s0 = await swap(0), s1 = await swap(0.05), s2 = await swap(1);
    ok('the welcome stays until the connecting plan replaces it: where it was, whole, at the plan\'s first frame', s0.copy && s0.op === 1 && s0.plan < .01 && s0.intro === 0 && Math.abs(s0.y - welcomeY) < 1, JSON.stringify({ s0, welcomeY }));
    ok('…fading out as the plan rises (together never less than the whole), then gone', s1.copy && s1.op > 0 && s1.op < 1 && Math.abs(s1.op + s1.plan - 1) < .02 && s1.moving && !s2.copy && s2.plan === 1, JSON.stringify({ s1, s2 }));
  }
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


  // ── v5 ──
  // 5. nothing moves when the title changes (Barnaby, Looking into it, Barnaby) or when What he can do opens
  const FILMRUN = '/video/v2/film/assets/film-run.json';
  const fixture = fs.existsSync(path.join(ROOT, FILMRUN)) ? FILMRUN : RUN;
  const lay = await page(460, 578);
  await film(lay, `fixture=${fixture}&present=compact&top=1&theme=light`);
  const E = await lay.evaluate(() => window.barnabyFilm.events());
  const ownTurns = E.map((e, k) => (e.type === 'turn.start' && !/^\[Barnaby system\]/.test(e.data.text || '') ? k : -1)).filter(k => k > 0);
  const iTurn = ownTurns[Math.min(4, ownTurns.length - 1)];       // a request with several replies above it
  const iSay = E.findIndex((e, k) => k > iTurn && e.type === 'say'), iEnd = E.findIndex((e, k) => k > iSay && e.type === 'turn.end');
  const barAt = () => lay.evaluate(() => Object.fromEntries(['#toggle-map', '.icon-btn.newconv', '.icon-btn.theme', '.brand'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [s, [Math.round(r.left), Math.round(r.width)]]; })));
  await F(lay, 'seek', { index: iTurn - 1 });
  const bars = { idle: await barAt() };
  const earlier = await lay.evaluate(() => [...document.querySelectorAll('.msg.barnaby:not(.intro) .text, .msg.user .text')].map(n => Math.round(n.getBoundingClientRect().height)));
  await F(lay, 'listen', true); bars.listening = await barAt(); await F(lay, 'listen', false);
  await F(lay, 'seek', { index: iTurn }); bars.thinking = await barAt();
  const earlierAfter = await lay.evaluate(n => [...document.querySelectorAll('.msg.barnaby:not(.intro) .text, .msg.user .text')].slice(0, n).map(m => Math.round(m.getBoundingClientRect().height)), earlier.length);
  await F(lay, 'seek', { index: iSay }); bars.answering = await barAt();
  await F(lay, 'seek', { index: iEnd }); bars.idleAgain = await barAt();
  const same = Object.values(bars).every(b => JSON.stringify(b) === JSON.stringify(bars.idle));
  ok('compact top bar: What he can do, New conversation, the theme and the name stay put through Listening, Looking into it, Answering and back', same, JSON.stringify(bars.thinking));
  ok('a new request leaves the earlier replies as they were (no reflow)', earlier.length > 2 && JSON.stringify(earlier) === JSON.stringify(earlierAfter), `${earlier.length} replies`);
  await F(lay, 'seek', { index: iEnd });
  const beforeSheet = await barAt(), scrollBefore = await lay.evaluate(() => document.querySelector('main.grid').scrollTop);
  await F(lay, 'sheet', true);
  const room = await lay.$('.fp-room');
  ok('…and opening What he can do moves nothing in the bar', JSON.stringify(await barAt()) === JSON.stringify(beforeSheet));
  if (room) {
    await room.click(); await wait(400);
    const after = await lay.evaluate(() => ({ doc: document.scrollingElement.scrollTop, body: document.body.scrollTop, main: document.querySelector('main.grid').scrollTop }));
    ok('clicking a room on the floor plan scrolls only the sheet (the page and the column stay)', after.doc === 0 && after.body === 0 && after.main === scrollBefore && JSON.stringify(await barAt()) === JSON.stringify(beforeSheet), JSON.stringify(after));
  }
  await F(lay, 'sheet', false);
  const wideLay = await page(1280, 720);
  await film(wideLay, `fixture=${fixture}&theme=light`);
  const wideAt = () => wideLay.evaluate(() => ['#toggle-map', '.icon-btn.newconv', '.icon-btn.theme'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().left)).join(','));
  await F(wideLay, 'seek', { index: iTurn - 1 }); const w0 = await wideAt();
  await F(wideLay, 'seek', { index: iTurn }); const w1 = await wideAt();
  ok('full width: the bar\'s buttons stay put while the status changes', w0 === w1, `${w0} / ${w1}`);

  // 6. live words in the composer: film mode
  const lw = await page(460, 578);
  await film(lw, `fixture=${fixture}&present=compact&top=1&theme=light`);
  const userTurns = E.map((e, k) => [e, k]).filter(([e]) => e.type === 'turn.start' && !/^\[Barnaby system\]/.test(e.data.text || ''));
  const [uTurn, iU] = userTurns[Math.min(3, userTurns.length - 1)];
  const lineText = uTurn.data.text;
  const wordTimes = lineText.split(/\s+/).map((w, k) => [w.toLowerCase().replace(/[^a-z']/g, ''), 0.3 * k, 0.3 * k + 0.25]);
  await F(lw, 'seek', { index: iU - 1 });
  const comp = () => lw.evaluate(() => { const h = document.querySelector('.heard'), i = document.getElementById('ask-input');
    return { words: document.querySelector('.heard-in').textContent, n: document.querySelectorAll('.heard .w').length, hearing: document.querySelector('.input').classList.contains('hearing'),
      settled: h.classList.contains('settled'), ph: getComputedStyle(i, '::placeholder').color, status: document.getElementById('status-text').textContent,
      label: document.querySelector('#talk .label').textContent, op: [...document.querySelectorAll('.heard .w')].map(w => w.style.opacity), color: getComputedStyle(h).color, ghost: h.style.opacity }; });
  await F(lw, 'listen', true);
  const c0 = await comp();
  ok('film listen(true): "Listening…", the bar says Listening, the composer empty (no placeholder), no words yet', c0.label === 'Listening…' && c0.status === 'Listening' && c0.hearing && !c0.words && /, 0\)$|transparent/.test(c0.ph), JSON.stringify(c0));
  const r1 = await F(lw, 'interim', { text: lineText, words: wordTimes, t: 0.3 * 2 + 0.06 + 0.06 });
  const c1 = await comp();
  ok('interim({text, words, t}): the words heard so far, the newest still fading in, in grey', r1.shown === 3 && c1.n === 3 && +c1.op[2] > 0 && +c1.op[2] < 1 && c1.op[0] === '1' && !c1.settled && c1.color === 'rgb(106, 101, 91)', JSON.stringify({ r1, op: c1.op, color: c1.color }));
  const rAll = await F(lw, 'interim', { text: lineText, words: wordTimes, t: 99 });
  ok('…and the whole line once it is said', rAll.shown === rAll.of && (await comp()).words === lineText, (await comp()).words);
  await F(lw, 'listen', false);
  const cRel = await comp();
  ok('let go: the words stay, the button says Hold to talk, the bar still Listening (until the bubble lands)', cRel.words === lineText && cRel.label === 'Hold to talk' && cRel.status === 'Listening', JSON.stringify({ label: cRel.label, status: cRel.status }));
  await F(lw, 'interim', { text: lineText, final: true });
  const cFin = await comp();
  ok('…final: true settles them (ink)', cFin.settled && cFin.color === 'rgb(36, 33, 28)', cFin.color);
  await F(lw, 'seek', { index: iU });
  const g0 = await F(lw, 'arrive', 0); const cg0 = await comp();
  const g1 = await F(lw, 'arrive', 0.09); const cg1 = await comp();
  const g2 = await F(lw, 'arrive', 1); const cg2 = await comp();
  const bub = await lw.evaluate(() => [...document.querySelectorAll('.msg.user .text')].pop().textContent);
  ok('the bubble lands with the same words; they leave the composer as it rises (0.18 s)', bub === lineText && cg0.words === lineText && +cg0.ghost === 1 && +cg1.ghost > 0 && +cg1.ghost < 1 && !cg2.words && !cg2.hearing,
    JSON.stringify({ ghost: [cg0.ghost, cg1.ghost, cg2.ghost], words2: cg2.words }));
  ok('…and the bar says Looking into it', (await comp()).status === 'Looking into it');
  // 9. the composer grows to fit what he hears
  const field = () => lw.evaluate(() => { const h = document.querySelector('.heard'), ws = [...document.querySelectorAll('.heard .w')], box = h.getBoundingClientRect(), r = n => n.getBoundingClientRect();
    const tops = [...new Set(ws.map(w => Math.round(r(w).top)))];
    return { h: +box.height.toFixed(2), comp: +document.querySelector('.input').getBoundingClientRect().height.toFixed(2), lines: tops.length, clipped: h.classList.contains('clipped'),
      lastIn: ws.length ? r(ws[ws.length - 1]).bottom <= box.bottom + .5 && r(ws[ws.length - 1]).top >= box.top - .5 : null, firstOut: ws.length ? r(ws[0]).bottom <= box.top + 2 : null,
      broken: ws.some(w => w.getClientRects().length > 1) }; });
  await F(lw, 'interim', 'Can you tell me what is due tomorrow, and are we short on anything?');
  const two = await field();
  ok('a sentence too long for a line wraps at a word boundary, and the composer grows a line to fit it (32 -> 57 px)', two.lines === 2 && Math.abs(two.h - 57) < .5 && !two.broken && !two.clipped, JSON.stringify(two));
  await F(lw, 'interim', 'Can you tell me what is due tomorrow, and are we short on anything at all, today or this week, or the week after that, and who is in on Friday, and what we still owe on the pads order?');
  const many = await field();
  ok('…up to three lines (82 px); past that the newest three stay in view, the start fading off the top', Math.abs(many.h - 82) < .5 && many.clipped && many.lastIn && many.firstOut && !many.broken, JSON.stringify(many));
  await F(lw, 'interim', null);
  ok('interim(null) clears the composer, back to one line', !(await comp()).hearing && Math.abs((await field()).h - 32) < .5);
  // film: the growth eased frame by frame from the first word of the new line, the column's foot kept on the composer
  const [longTurn, iLong] = userTurns.find(([e]) => (e.data.text || '').length > 60 && e.data.text.length < 90) || userTurns[0];   // two lines in the small window
  const longText = longTurn.data.text;
  const longTimes = longText.split(/\s+/).map((w, k) => [w.toLowerCase().replace(/[^a-z']/g, ''), 0.25 * k, 0.25 * k + 0.2]);
  await F(lw, 'seek', { index: iLong - 1 });
  const glide = await lw.evaluate(() => { const sc = document.querySelector('main.grid'); return Math.max(0, sc.scrollHeight - sc.clientHeight); });
  await F(lw, 'arrive', 1, { from: glide, to: glide });
  await F(lw, 'listen', true);
  const fr = [];
  for (let f = 0; f <= 4 * 24; f++) {
    const r = await F(lw, 'interim', { text: longText, words: longTimes, t: f / 24 });
    const a = await F(lw, 'arrive', 1, { from: glide, to: glide }), mv = await F(lw, 'moving');
    fr.push({ f, field: r.field, lines: r.lines, scroll: a.scroll, growing: mv.growing, top: await lw.evaluate(() => +document.querySelector('.input').getBoundingClientRect().top.toFixed(2)) });
  }
  const grow = fr.filter(x => x.field > 32.01 && x.field < 56.99), done2 = fr[fr.length - 1];
  ok('film: the field grows over several frames (0.22 s, eased), each a step, moving() says so', grow.length >= 3 && grow.every(x => x.growing) && grow.every((x, k) => k === 0 || x.field > grow[k - 1].field) && Math.abs(done2.field - 57) < .01 && done2.lines === 2,
    grow.map(x => x.field.toFixed(1)).join(' '));
  const maxS = await lw.evaluate(() => { const sc = document.querySelector('main.grid'); return Math.max(0, sc.scrollHeight - sc.clientHeight); });
  ok('…and the column eases up with it, its foot on the composer (the thread scrolls by as much as the composer grows)', fr.every(x => Math.abs(x.scroll - Math.min(glide + (x.field - 32), maxS)) < .6),   // (at the very foot, within the browser's whole-pixel max scroll)
    fr.filter(x => x.field > 32.01).slice(0, 5).map(x => `${x.field.toFixed(1)}/${(x.scroll - glide).toFixed(1)}`).join(' '));
  await F(lw, 'listen', false); await F(lw, 'interim', { text: longText, words: longTimes, t: 99, final: true });
  const before = (await field()).h;
  // the bubble lands: the words leave and the field closes back to one line over the glide, the column moving one way
  const bubbleAt = E.findIndex((e, k) => k >= iLong && e.type === 'turn.start');
  const lastY = (await F(lw, 'arrive', 1, { from: glide, to: glide })).scroll;
  await F(lw, 'seek', { index: bubbleAt });
  const landTo = await lw.evaluate(() => { const sc = document.querySelector('main.grid'); return Math.max(0, sc.scrollHeight - sc.clientHeight); });
  const land = [];
  for (let f = 0; f <= 12; f++) { const a = await F(lw, 'arrive', f / 24, { from: lastY, to: landTo }); land.push({ field: a.field, scroll: a.scroll }); }
  ok('the bubble lands: the field closes back to one line over the glide (0.35 s), the column moving one way only', Math.abs(before - 57) < .01 && Math.abs(land[0].field - 57) < .01 && Math.abs(land[0].scroll - lastY) < .05
    && land.slice(1, 6).every(x => x.field < 57 && x.field > 32) && Math.abs(land[12].field - 32) < .01 && land.every((x, k) => k === 0 || x.scroll >= land[k - 1].scroll - .01) && Math.abs(land[12].scroll - landTo) < .05,
    land.map(x => `${x.field.toFixed(1)}@${x.scroll.toFixed(1)}`).join(' '));
  // 10b. Hold to talk hovered with no press: the hand resting on it between lines
  await F(lw, 'hover', '#talk');
  const rest = await lw.evaluate(() => { const t = document.getElementById('talk'), cs = getComputedStyle(t); return { filter: cs.filter, transform: cs.transform, on: t.classList.contains('on') }; });
  await F(lw, 'release');
  ok('film: Hold to talk hovered with no press (the hand resting on it): brighter, not pressed in', /brightness\(1\.08\)/.test(rest.filter) && rest.transform === 'none' && !rest.on, JSON.stringify(rest));

  // 6b. live words, the live path: Pipecat's RTVI messages (as sent over the voice connection's data channel) into the
  // page's own handler, the hold from the button; then the core's turn.start lands the bubble
  const lv = await page(460, 640);
  await lv.goto(`${BASE}/?mock=1&present=compact&paused=1&fixture=${RUN}`, { waitUntil: 'domcontentloaded' });
  await lv.waitForFunction(() => window.Barnaby && window.BarnabyVoice && window.Barnaby.hear);
  const say = (text, final, ts) => lv.evaluate((text, final, ts) => {     // both forms Pipecat 1.17 sends for one transcription
    const data = { text, user_id: 'martin', timestamp: ts, final };
    window.BarnabyVoice.onMessage(JSON.stringify({ label: 'rtvi-ai', type: 'user-input', data: { ...data, input_type: 'transcription' } }));
    window.BarnabyVoice.onMessage(JSON.stringify({ label: 'rtvi-ai', type: 'user-transcription', data }));
    window.BarnabyVoice.onMessage(JSON.stringify({ label: 'rtvi-ai', type: 'bot-output', data: { text: 'not his words' } }));
  }, text, final, ts);
  const lvc = () => lv.evaluate(() => ({ words: document.querySelector('.heard-in').textContent, n: document.querySelectorAll('.heard .w').length, settled: document.querySelector('.heard').classList.contains('settled'), status: document.getElementById('status-text').textContent, hearing: document.querySelector('.input').classList.contains('hearing') }));
  await lv.evaluate(() => window.Barnaby.hear.start());
  const steps = ['Barnaby,', 'Barnaby, Sofia’s', 'Barnaby, Sofia’s bike’s', 'Barnaby, Sofia’s bike’s done.'];
  const seenLv = [];
  for (const [k, s] of steps.entries()) { await say(s, false, `2026-11-27T10:00:0${k}Z`); seenLv.push(await lvc()); }
  ok('live: each partial (the segment so far) shows in the composer, once, word by word', seenLv.map(c => c.n).join() === '1,2,3,4' && seenLv.every(c => !c.settled && c.status === 'Listening'), seenLv.map(c => c.words).join(' | '));
  await say('Barnaby, Sofia’s bike’s done, and can you tell me what is due tomorrow?', false, '2026-11-27T10:00:04Z');
  await wait(320);
  const lvGrow = await lv.evaluate(() => ({ h: document.querySelector('.heard').getBoundingClientRect().height, style: document.querySelector('.heard').style.height }));
  ok('live: a partial too long for a line grows the composer a line (the height eases by CSS)', Math.abs(lvGrow.h - 57) < .5 && lvGrow.style === '57px', JSON.stringify(lvGrow));
  await lv.evaluate(() => window.Barnaby.hear.stop());
  await say('Barnaby, Sofia’s bike’s done.', true, '2026-11-27T10:00:05Z');
  const fin = await lvc();
  ok('live: let go, then the final settles them', fin.settled && fin.words === 'Barnaby, Sofia’s bike’s done.' && fin.status === 'Listening', JSON.stringify(fin));
  await lv.evaluate(() => window.Barnaby.onEvent({ type: 'turn.start', ts: Date.now() / 1000, data: { turn: 99, text: 'Barnaby, Sofia’s bike’s done.' } }));
  const landed = await lvc();
  await wait(320);
  const lvBack = await lv.evaluate(() => ({ h: document.querySelector('.heard').getBoundingClientRect().height, ghosts: document.querySelectorAll('.input .heard.leaving').length }));
  ok('live: …and closes back to one line once the bubble lands; the words that left are gone', Math.abs(lvBack.h - 32) < .5 && lvBack.ghosts === 0, JSON.stringify(lvBack));
  ok('live: turn.start lands the bubble and empties the composer; the bar says Looking into it', !landed.hearing && !landed.words && landed.status === 'Looking into it'
    && await lv.evaluate(() => [...document.querySelectorAll('.msg.user .text')].pop().textContent === 'Barnaby, Sofia’s bike’s done.'), JSON.stringify(landed));
  await lv.evaluate(() => window.Barnaby.hear.start());
  await say('Barnaby, what’s', false, 't1'); await lv.evaluate(() => window.Barnaby.onEvent({ type: 'turn.start', ts: Date.now() / 1000, data: { turn: 100, text: 'Barnaby, what’s' } }));
  const still = await lvc();
  ok('live: a pause sends the first part while you still hold; the composer empties and keeps listening', still.hearing && !still.words && still.status === 'Listening', JSON.stringify(still));
  await lv.evaluate(() => window.Barnaby.hear.stop());
  ok('live: let go with nothing heard since: the composer closes, the bar shows what he is doing', !(await lvc()).hearing && (await lvc()).status === 'Looking into it', (await lvc()).status);
  // the voicesim stand-in (?voicesim): the same messages, from a hold on the real button
  const vs = await page(460, 640);
  await vs.goto(`${BASE}/?present=compact&static=1&voicesim=Order%20ten%20from%20Madison,%20then.`, { waitUntil: 'domcontentloaded' });
  await vs.waitForFunction(() => window.BarnabyVoice);
  const tb = await (await vs.$('#talk')).boundingBox();
  await vs.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2); await vs.mouse.down();
  const early = await vs.evaluate(() => document.querySelector('.heard-in').textContent);
  await wait(2600);
  const mid = await vs.evaluate(() => ({ words: document.querySelector('.heard-in').textContent, label: document.querySelector('#talk .label').textContent }));
  await vs.mouse.up(); await wait(700);
  const end = await vs.evaluate(() => ({ words: document.querySelector('.heard-in').textContent, settled: document.querySelector('.heard').classList.contains('settled') }));
  ok('?voicesim: holding the button, a beat of Listening… with no words, then the words come; let go, the final', early === '' && mid.label === 'Listening…' && mid.words === 'Order ten from Madison, then.' && end.settled, JSON.stringify({ early, mid, end }));

  // 7. New conversation: the film's replay (seek's split, newConversation()), the side panel, reopening, the live app
  const nc = await page(460, 578);
  await film(nc, `fixture=${fixture}&present=compact&top=1&theme=light`);
  const iLast = E.length - 1, iSplit = userTurns[userTurns.length - 1][1] - 1;
  await F(nc, 'clock', '16:21', {}); await F(nc, 'today', 'yesterday');
  await F(nc, 'seek', { index: iSplit });
  const changes0 = JSON.stringify(await F(nc, 'changes'));
  const btn = () => nc.evaluate(() => { const b = document.querySelector('.icon-btn.newconv'); return { label: b.getAttribute('aria-label'), disabled: b.disabled }; });
  ok('the top bar has New conversation', (await btn()).label === 'New conversation' && !(await btn()).disabled);
  const r = await F(nc, 'newConversation');
  const welcome = await nc.evaluate(() => ({ items: [...document.querySelectorAll('#messages > *, #trace > *, #cards > *')].length, fresh: !!document.querySelector('.msg.intro.fresh'),
    earlier: [...document.querySelectorAll('.msg.intro .conv')].map(b => b.querySelector('.ct').textContent + ' / ' + b.querySelector('.cw').textContent), scroll: document.querySelector('main.grid').scrollTop }));
  ok('New conversation: the thread moves to Earlier conversations; the welcome alone, from the top', r.ok && welcome.items === 1 && welcome.fresh && welcome.earlier.length === 1 && welcome.scroll === 0, JSON.stringify(welcome));
  ok('…labelled with when it was last used ("Yesterday, 16:21")', /Yesterday, 16:21$/.test(welcome.earlier[0]), welcome.earlier[0]);
  ok('…what he knows about the system is as it was (Changes)', JSON.stringify(await F(nc, 'changes')) === changes0);
  await F(nc, 'seek', { index: iLast }, { split: [{ at: { index: iSplit }, when: 'Yesterday, 16:21' }] });
  const split = await nc.evaluate(() => ({ users: [...document.querySelectorAll('.msg.user .text')].map(n => n.textContent), convs: window.barnabyFilm.conversations().length }));
  ok('film seek(…, {split}): the replay splits there; the new conversation holds only what came after', split.users.length >= 1 && split.users[0] === userTurns[userTurns.length - 1][0].data.text && split.convs === 1, split.users.join(' | '));
  const conv = (await F(nc, 'conversations'))[0];
  ok('reopen: the earlier conversation comes back; the new one takes its place among the earlier ones', await F(nc, 'reopen', conv.id) &&
    await nc.evaluate(n => document.querySelectorAll('.msg.user').length > n, split.users.length) && (await F(nc, 'conversations')).length === 1);
  const ncw = await page(1280, 720);
  await film(ncw, `fixture=${fixture}&theme=light`);
  await F(ncw, 'seek', { index: iSplit }); await F(ncw, 'panel', true); await F(ncw, 'newConversation');
  ok('wide: the side panel lists Earlier conversations', await ncw.evaluate(() => /Earlier conversations/.test(document.getElementById('inspector').innerText) && document.querySelectorAll('#inspector .conv').length === 1));
  const iCard = E.findIndex(e => e.type === 'approval.requested');
  await F(ncw, 'seek', E[iCard].data.id, { open: [E[iCard].data.id] });
  ok('while a card waits for an answer, New conversation waits too', await ncw.evaluate(() => document.querySelector('.icon-btn.newconv').disabled) && !(await F(ncw, 'newConversation')).ok);
  // the live app: the run over /api/events; New conversation; a reload replays the run and splits it the same way
  const lc = await page(1280, 720);
  await lc.setRequestInterception(true);
  lc.on('request', q => {
    const u = q.url();
    if (u.includes('/api/state')) return q.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(finalState) });
    if (u.includes('/api/events')) return q.respond({ status: 200, contentType: 'text/event-stream', body: sse });
    q.continue();
  });
  await lc.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await lc.waitForFunction(() => document.querySelectorAll('.msg.user').length > 3, { timeout: 15000 }).catch(() => {});
  await wait(600);
  await lc.click('.icon-btn.newconv'); await wait(200);
  const live1 = await lc.evaluate(() => ({ users: document.querySelectorAll('#messages .msg.user').length, earlier: document.querySelectorAll('#messages .msg.intro .conv').length, leaving: document.querySelector('.col-leaving-in').children.length }));
  await wait(200);
  const live1b = await lc.evaluate(() => document.querySelector('.col-leaving-in').children.length);
  ok('live: New conversation: the thread stays until the welcome replaces it, fading out under it (0.22 s), then gone', live1.leaving > 0 && live1b === 0, `${live1.leaving} -> ${live1b}`);
  await lc.reload({ waitUntil: 'domcontentloaded' });
  await lc.waitForFunction(() => document.querySelector('.msg.intro.fresh'), { timeout: 8000 }).catch(() => {});
  const live2 = await lc.evaluate(() => ({ users: document.querySelectorAll('.msg.user').length, earlier: document.querySelectorAll('.msg.intro .conv').length, changes: document.querySelectorAll('#inspector .irow.change').length }));
  ok('live: New conversation, then a reload: the replayed history splits where it was pressed', live1.users === 0 && live1.earlier === 1 && live2.users === 0 && live2.earlier === 1 && live2.changes === 6, JSON.stringify({ live1, live2 }));
  await lc.evaluate(() => localStorage.removeItem('barnaby-conversations'));

  // 8. animations a capture can step, one film frame at a time
  const an = await page(460, 578);
  await film(an, `fixture=${fixture}&present=compact&top=1&theme=light`);
  await F(an, 'seek', { index: iEnd });
  const top0 = await an.evaluate(() => document.querySelector('main.grid').scrollTop);
  const ys = []; for (let f = 0; f <= 24; f++) ys.push((await F(an, 'scroll', 'top', { t: f / 24, dur: 0.9 })).scroll);
  const dv = ys.slice(1).map((y, k) => y - ys[k]);
  ok('scroll(to, {t, dur}): an eased scroll, every frame a step, soft at both ends, landing exactly', Math.abs(ys[0] - top0) < 1 && ys[24] === 0 && dv.every(d => d <= 0) && Math.abs(dv[0]) < Math.abs(dv[12]) && Math.abs(dv[23]) < Math.abs(dv[12]),
    ys.slice(0, 6).map(y => y.toFixed(1)).join(' ') + ' … ' + ys.slice(-3).map(y => y.toFixed(1)).join(' '));
  await F(an, 'seek', { index: iEnd });
  await F(an, 'scroll', 'top', { t: 0, dur: 0.9 }); const wantY = (await F(an, 'scroll', 'top', { t: 0.31, dur: 0.9 })).scroll;
  const frac = await an.evaluate(() => { const g = document.querySelector('main.grid'), it = g.querySelector('.messages > .msg'); return { top: g.scrollTop, sub: +g.style.getPropertyValue('--film-sub'), tr: getComputedStyle(it).translate }; });
  ok('…to a fraction of a pixel (the browser scrolls whole pixels; the column’s items carry the rest)', wantY % 1 !== 0 && Math.abs(frac.top - frac.sub - wantY) < .01 && frac.sub < 0 && frac.sub > -1 && /px/.test(frac.tr), JSON.stringify({ want: wantY, ...frac }));
  const iBuild = E.findIndex(e => e.type === 'growth.build.started');
  if (iBuild > 0) {
    await F(an, 'seek', { index: iBuild + 1 });
    const spin = async ph => { await F(an, 'phase', ph); return an.evaluate(() => { const i = document.querySelector('.ps.doing .ps-mark .ico'); return i ? getComputedStyle(i).transform : null; }); };
    const s0 = await spin(0), s1 = await spin(0.2), s2 = await spin(0.2);
    ok('the plan\'s step under way spins, set by phase() (frame-exact)', s0 && s1 && s0 !== s1 && s1 === s2, `${s0} / ${s1}`);
    const mv = await F(an, 'moving');
    ok('moving(): the plan is live (his mark and the spinner), so every frame is written', mv.any && mv.loops.includes('spinner') && mv.loops.includes('his mark'), JSON.stringify(mv));
  }
  // the pinned request comes in with the scroll that takes the request out of view, a few pixels at a time
  if (iBuild > 0) {
    await F(an, 'seek', { index: iBuild + 2 });
    const pinAt = async past => {
      const y = await an.evaluate(past => { const g = document.querySelector('main.grid'), u = [...document.querySelectorAll('.msg.user')].pop();
        return g.scrollTop + u.getBoundingClientRect().bottom - g.getBoundingClientRect().top - 12 + past; }, past);
      await F(an, 'scroll', Math.round(y));
      return an.evaluate(() => ({ pinned: document.body.classList.contains('pinned'), op: document.querySelector('.pin-in').style.opacity }));
    };
    const pa = await pinAt(-4), pb = await pinAt(8), pc = await pinAt(40);
    ok('the pinned request fades in with the scroll (none, part-way, whole), not at once', !pa.pinned && pb.pinned && +pb.op > 0 && +pb.op < 1 && pc.op === '1', JSON.stringify([pa, pb, pc]));
  }
  const sc = an;                                       // the same compact window (a page behind another gets no frames)
  await F(sc, 'seek', { index: iEnd });
  const dim = async t => { await F(sc, 'sheet', true, t == null ? undefined : { t }); return sc.evaluate(() => +getComputedStyle(document.querySelector('.messages > .msg')).opacity); };
  const d0 = await dim(0), d1 = await dim(0.1), d2 = await dim(0.2), d3 = await dim();
  ok('narrow: the column steps back behind What he can do over 0.2 s, frame by frame (sheet(true, {t}))', Math.abs(d0 - 1) < .01 && d1 > .35 && d1 < .95 && Math.abs(d2 - .3) < .01 && Math.abs(d3 - .3) < .01, [d0, d1, d2, d3].map(x => x.toFixed(2)).join(' '));
  await F(sc, 'sheet', false);
  ok('…and comes back whole when it closes', Math.abs(await sc.evaluate(() => +getComputedStyle(document.querySelector('.messages > .msg')).opacity) - 1) < .01);
  await F(an, 'seek', { index: iEnd });
  ok('moving(): nothing moving on a settled frame', !(await F(an, 'moving')).any, JSON.stringify(await F(an, 'moving')));
  for (const q of [lay, lw, nc]) { const d = await dots(q); ok(`no middle dots (${q.url().replace(BASE, '').slice(0, 50)})`, !d.length, d.join(' | ')); }
  await F(lw, 'theme', 'dark'); await F(lw, 'listen', true); await F(lw, 'interim', { text: lineText, words: wordTimes, t: 0.9 });
  const darkGrey = await lw.evaluate(() => getComputedStyle(document.querySelector('.heard')).color);
  ok('dark: the words heard in its muted grey', darkGrey === 'rgb(154, 148, 136)', darkGrey);
  await F(lw, 'listen', false); await F(lw, 'interim', null);

  // 11. a wait for the model provider (barnaby/ratelimit.py: a per-minute limit, or a busy provider) is a labelled
  // wait: the bar and the live line say whom he waits for, the step why; once it answers the step is kept as done
  {
    const waitSse = evs => evs.map(([type, data], i) => `data: ${JSON.stringify({ id: i + 1, type, data, ts: 1764790000 + i })}\n\n`).join('');
    const livePage = async evs => {
      const q = await page(1280, 800);
      await q.setRequestInterception(true);
      let n = 0;
      q.on('request', r => {
        const u = r.url();
        if (u.includes('/api/state')) return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(finalState) });
        if (u.includes('/api/events')) return n++ ? r.respond({ status: 204, body: '' }) : r.respond({ status: 200, contentType: 'text/event-stream', body: waitSse(evs) });
        r.continue();
      });
      await q.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
      return q;
    };
    const asked = ['turn.start', { turn: 1, text: 'Which repairs are due tomorrow?' }];
    const waits = ['brain.waiting', { provider: 'google', who: 'Google Gemini', why: 'limit', seconds: 17, retry: 1, retries: 3,
      text: 'Waiting for Google Gemini', detail: 'It limits how often I may ask, so I’m trying again in 17 seconds',
      technical: 'ModelRateLimitError 429 from google: retry 1 of 3 after 17.0s' }];
    const w1 = await livePage([asked, waits]);
    await w1.waitForFunction(() => /Waiting for Google Gemini/.test(document.getElementById('status-text').textContent), { timeout: 10000 }).catch(() => {});
    const s1 = await w1.evaluate(() => ({ status: document.getElementById('status-text').textContent,
      live: (document.querySelector('.act.live .act-text') || {}).textContent || '',
      why: [...document.querySelectorAll('.tr.step.doing .sub')].map(n => n.textContent).join(' | ') }));
    ok('a provider’s wait: the bar and the live line say whom he waits for, the step why', s1.status === 'Waiting for Google Gemini' && s1.live === 'Waiting for Google Gemini' && /trying again in 17 seconds/.test(s1.why), JSON.stringify(s1));
    const w2 = await livePage([asked, waits, ['brain.waited', { provider: 'google', who: 'Google Gemini', seconds: 17 }],
      ['say', { turn: 1, text: 'Two repairs are due tomorrow.', final: true }], ['turn.end', { turn: 1 }]]);
    await w2.waitForFunction(() => /Two repairs/.test(document.getElementById('messages').innerText), { timeout: 10000 }).catch(() => {});
    const s2 = await w2.evaluate(() => [...document.querySelectorAll('.tr.step')].map(n => `${n.className}: ${(n.querySelector('.say') || {}).textContent}`));
    ok('…once it answers, the step is kept as done: “Waited for Google Gemini”', s2.some(t => /\bdone\b/.test(t) && /: Waited for Google Gemini$/.test(t)), s2.join(' | '));
    for (const q of [w1, w2]) { const d = await dots(q); ok('a provider’s wait: no middle dots', !d.length, d.join(' | ')); }
  }

  for (const q of pages) if (q.errors.length) ok(`no script errors on ${q.url().replace(BASE, '')}`, false, q.errors.join(' / '));
  for (const q of [top, narrow]) { const d = await dots(q); ok(`no middle dots (${q.url().replace(BASE, '').slice(0, 60)})`, !d.length, d.join(' | ')); }
  await b.close(); srv.close();
  console.log(fails ? `${fails} FAILED` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
