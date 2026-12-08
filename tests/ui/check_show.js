/* Checks for the stage show (video/show/), in a headless Chrome. It starts its own show server on 127.0.0.1:9000 (the
 * port the recorded replay accepts its play message from; a free port if 9000 is taken, and that one check is then
 * skipped) and stops it afterwards. Barnaby must already be running at http://127.0.0.1:8700 (the show never starts or
 * stops him, and nor does this).
 *   1. the show page loads with no console errors, holding step 1's first frame (his mark and name), every live view
 *      already loading hidden: the app, the replay (fixture by name, held) and the four mocks
 *   2. Next and Back from the show page's keys (ArrowRight, PageDown, Enter; ArrowLeft, PageUp); Space is not bound;
 *      the first key arms the page's sound and the server knows; Next from a POST to the server
 *   3. film steps play their segment and hold; the next film step continues on the same frame
 *   4. a hidden live view can't keep the keys; a live step shows Barnaby and his page renders; the next step on the
 *      same view keeps the page; with it focused, keys go to Barnaby; the bottom strip gives them back
 *   5. the replay plays by itself as its step comes up (framed, from :9000), and not on a page of its own
 *   6. a film step after a live one plays at once under it (no fade through); F5's live card has span#issue-no, the
 *      issue's screenshot (video/show/assets/issue69.png) beside it
 *   7. each mock is sent {type: 'replay'} as its step comes up, {type: 'end'} when come back to; one not written yet
 *      is blank paper, quietly
 *   8. B blanks; the stage fits other windows; the strip is 12 screen pixels at any scale
 *   9. the presenter view: its texts, keys and buttons, the pre-flight (live views, mocks, sound)
 *  10. every film step's held frame, screenshotted to .demo/pitch/show_shots/ (and a live step's)
 *   and on the show page, at every stage: no text outside the film (no badges or stamps), no middle dots anywhere.
 *
 *   node tests/ui/check_show.js        (puppeteer-core from video/node_modules, the installed Chrome) */
const fs = require('fs'), path = require('path'), net = require('net'), zlib = require('zlib'), { spawn, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PYTHON = path.join(ROOT, '.venv/Scripts/python.exe');
const LIVE = 'http://127.0.0.1:8700';
const SHOTS = path.join(ROOT, '.demo/pitch/show_shots');
const MOCKS = path.join(ROOT, 'video/show/mocks');

const wait = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const portFree = p => new Promise(r => { const s = net.createServer(); s.once('error', () => r(false)); s.listen(p, '127.0.0.1', () => s.close(() => r(true))); });
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
// a capture with nothing drawn: a PNG whose every pixel byte is zero (fully transparent). Six full-screen views kept
// drawn at opacity 0 did that to the show page; once faded out, a view is visibility: hidden (show.css).
function blankPNG(buf) {
  const w = buf.readUInt32BE(16), bpp = buf[25] === 6 ? 4 : 3, idat = [];
  for (let o = 8; o < buf.length;) { const n = buf.readUInt32BE(o), t = buf.toString('ascii', o + 4, o + 8); if (t === 'IDAT') idat.push(buf.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), row = 1 + w * bpp;
  for (let i = 0; i < raw.length; i++) if (i % row && raw[i]) return false;
  return true;
}

(async () => {
  try { await fetch(`${LIVE}/api/state`); } catch (e) { console.log(`FAIL  Barnaby isn't answering at ${LIVE}: start him first`); process.exit(1); }
  const on9000 = await portFree(9000), port = on9000 ? 9000 : await freePort(), BASE = `http://127.0.0.1:${port}`;
  const srv = spawn(PYTHON, ['-u', 'video/show/server.py', String(port)], { cwd: ROOT, stdio: 'ignore' });
  const stopServer = () => { try { execFileSync('taskkill', ['/PID', String(srv.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { /* already gone */ } };
  for (let i = 0; i < 40; i++) { try { await fetch(`${BASE}/api/now`); break; } catch (e) { await wait(250); } }

  // two windows on two monitors are both on screen: keep a page in the background from being throttled
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  let fails = 0;
  const ok = (what, cond, extra = '') => { if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${extra ? '  (' + extra + ')' : ''}`); };
  const info = (what, extra = '') => console.log(`INFO  ${what}${extra ? '  (' + extra + ')' : ''}`);
  const S = async () => (await fetch(`${BASE}/api/steps`)).json();
  const POST = async (c, extra = {}) => (await fetch(`${BASE}/api/cmd`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cmd: c, ...extra }) })).json();
  const watch = p => {
    p.errs = []; p.liveErrs = []; p.liveBad = []; p.mockErrs = [];
    p.on('pageerror', e => p.errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() !== 'error') return; const u = (m.location() || {}).url || '';
      (u.startsWith(LIVE) ? p.liveErrs : u.includes('/video/show/mocks/') ? p.mockErrs : p.errs).push(m.text() + (u ? ' @ ' + u : '')); });
    p.on('requestfailed', r => { if (r.url().startsWith(BASE) && !r.url().includes('/api/events')) p.errs.push('request failed: ' + r.url()); });
    p.on('response', r => { if (r.url().startsWith(LIVE) && r.status() >= 400) p.liveBad.push(`${r.status()} ${r.url()}`); });
  };
  const dots = p => p.evaluate(() => { const out = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t; (t = tw.nextNode());) if (/[\u00b7\u2022\u22c5]/.test(t.nodeValue) && t.parentElement.getClientRects().length && getComputedStyle(t.parentElement).visibility !== 'hidden') out.push(t.nodeValue.trim().slice(0, 50));
    return out; });
  const written = new Set(fs.readdirSync(MOCKS).filter(f => f.endsWith('.html')).map(f => f.slice(0, -5)));

  try {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const f of fs.readdirSync(SHOTS)) if (/^(step\d\d_.*|film_step|live_step)\.png$/.test(f)) fs.unlinkSync(path.join(SHOTS, f));
    const pj = await b.newPage(); watch(pj);
    await pj.setViewport({ width: 1920, height: 1080 });
    const T = () => pj.evaluate(() => {
      const a = document.activeElement, kinds = Object.entries(SHOW.LIVES);
      return { cur: SHOW.P.cur, t: +SHOW.P.t.toFixed(3), playing: !!SHOW.P.play, live: SHOW.P.live, started: SHOW.P.started,
        blank: document.getElementById('blank').classList.contains('on'), fade: document.getElementById('jumpfade').classList.contains('on'),
        focus: a && a.tagName === 'IFRAME' ? (kinds.find(([, V]) => V.frame === a) || ['?'])[0] : 'show',
        views: Object.fromEntries(kinds.map(([k, V]) => [k, { on: V.el.classList.contains('on'), inert: V.el.inert, op: +(+getComputedStyle(V.el).opacity).toFixed(2), shown: getComputedStyle(V.el).visibility === 'visible' }])) };
    });
    const until = (fn, arg, ms = 4000) => pj.waitForFunction(fn, { timeout: ms, polling: 50 }, arg).then(() => true, () => false);
    // the show page's own text outside the film: none, ever (no badges, no stamps)
    const stamps = [];
    const noStamps = async when => { const t = await pj.evaluate(() => { const out = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode());) { const e = n.parentElement; if (!n.nodeValue.trim() || e.closest('#stage, #fontwarm, script, style')) continue;
        if (e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') out.push(n.nodeValue.trim().slice(0, 40)); } return out; });
      if (t.length) stamps.push(`${when}: ${t.join(' | ')}`); };
    const frameOf = kind => pj.frames().find(f => kind.startsWith('mock:') ? f.url().startsWith(`${BASE}/video/show/mocks/${kind.slice(5)}.html`)
      : f.url().startsWith(LIVE) && (kind === 'replay' ? f.url().includes('mock=1') : !f.url().includes('mock=1')));
    const blanks = [];
    const shot = async (name, when) => { const buf = await pj.screenshot(); if (blankPNG(buf)) blanks.push(when || name); if (name) fs.writeFileSync(path.join(SHOTS, name), buf); };
    const goto = async i => { await POST('goto', { step: i }); return until(i => SHOW.P.cur === i, i); };
    const idx = await (async () => { await pj.goto(`${BASE}/`, { waitUntil: 'load' }); await until(() => window.SHOW);
      return pj.evaluate(() => Object.fromEntries(SHOW.STEPS.map((s, i) => [s.title, i]))); })();
    const at = title => { if (!(title in idx)) throw new Error(`no step titled "${title}"`); return idx[title]; };

    // 1. load
    ok('/ opens the show page', pj.url() === `${BASE}/video/show/show.html`, pj.url());
    ok('…and it connects to the show server', await until(() => window.SHOW && SHOW.online()));
    const steps = await pj.evaluate(() => SHOW.STEPS.map(s => ({ title: s.title, film: s.film || null, live: s.live || null })));
    ok('the running order: 25 steps (the plan\'s 20; F3\'s "connected" its own step, F1 in four, F5 in two), film and live where the plan says',
      steps.length === 25 && steps.map(s => s.film ? 'F' : s.live === 'app' ? 'A' : s.live === 'replay' ? 'R' : 'M').join('') === 'FFFFFFFFFFAAARAFAAFFMMMMF',
      steps.map(s => s.title).join(' | '));
    ok('every film step has its segment from the scenes (no step left without one)', steps.filter(s => !s.live).every(s => s.film && s.film[1] > s.film[0]));
    let s = await T();
    ok('before the start: step 1\'s first frame, held, no live view', s.started === false && s.cur === -1 && s.t === 0 && !s.playing && !s.live, JSON.stringify(s));
    ok('…his mark and name on the paper, waiting', await pj.evaluate(() => { const e = [...document.querySelectorAll('#scene-f0-intro .hero')].find(x => x.textContent === 'Barnaby');
      return !!e && getComputedStyle(e.parentElement).opacity === '1' && getComputedStyle(document.body).backgroundColor === 'rgb(246, 244, 238)'; }));
    ok('the stage is 1920x1080 at scale 1 in a 1920x1080 window', await pj.evaluate(() => getComputedStyle(document.body).getPropertyValue('--s').trim() === '1.00000'));
    ok('every live view a step uses is loading already, hidden and inert: the app, the replay, four mocks',
      Object.keys(s.views).join() === 'app,replay,mock:fabric,mock:people,mock:apispec,mock:slack' && Object.values(s.views).every(v => !v.on && v.inert && v.op === 0 && !v.shown), JSON.stringify(s.views));
    const srcs = await pj.evaluate(() => Object.fromEntries(Object.entries(SHOW.LIVES).map(([k, V]) => [k, { src: V.frame.getAttribute('src'), missing: !!V.missing }])));
    ok('…the app at http://127.0.0.1:8700/; the replay by fixture name, held until its step, cards approving themselves, paced to be read (pace=talk)',
      srcs.app.src === `${LIVE}/` && /^http:\/\/127\.0\.0\.1:8700\/\?mock=1&fixture=[\w-]+(&turn=\d+)?&paused=1&auto=1(&speed=[\d.]+)?&pace=talk$/.test(srcs.replay.src), JSON.stringify(srcs));
    ok('…each mock written so far loading from mocks/, none taken for missing', ['fabric', 'people', 'apispec', 'slack'].every(n => {
      const V = srcs['mock:' + n]; return written.has(n) ? V.src === `mocks/${n}.html` || V.src === `${BASE}/video/show/mocks/${n}.html` || V.src.endsWith(`mocks/${n}.html`) : V.missing && !V.src; }), JSON.stringify(srcs));
    ok('GET /api/mocks lists the mock pages written', JSON.stringify((await (await fetch(`${BASE}/api/mocks`)).json()).mocks) === JSON.stringify([...written].sort()));
    ok('…each view allowed the microphone, autoplay and clipboard-write', await pj.evaluate(() => Object.values(SHOW.LIVES).every(V => ['microphone', 'autoplay', 'clipboard-write'].every(w => V.frame.getAttribute('allow').includes(w)))));
    ok('sound not armed yet (no click or key on the page), nor on the server', !(await pj.evaluate(() => SHOW.armed())) && (await S()).armed === false);
    await noStamps('before the start');
    await shot('step00_before_the_start.png', 'before the start');

    // 2 and 3. keys, the server, film steps
    const F = i => steps[i].film;
    await pj.keyboard.press('ArrowRight');
    ok('ArrowRight starts the show: step 1 plays', await until(() => SHOW.P.started && SHOW.P.cur === 0 && !!SHOW.P.play) && (await S()).started === true, JSON.stringify(await T()));
    ok('…and that first key armed the page\'s sound, and told the server', await pj.evaluate(() => SHOW.armed()) && await wait(300).then(S).then(j => j.armed === true));
    ok(`…step 1 holds at its end (${F(0)[1]} s)`, await until(b => SHOW.P.t === b && !SHOW.P.play, F(0)[1], 6000), JSON.stringify(await T()));
    await pj.keyboard.press('PageDown');
    ok('PageDown: next (step 2, Track 1), on the server too, playing on from the same frame (no fade through)',
      await until(() => SHOW.P.cur === 1 && !!SHOW.P.play) && !(await T()).fade && (await S()).step === 1, JSON.stringify(await T()));
    ok(`…plays to ${F(1)[1]} and holds`, await until(b => SHOW.P.t === b && !SHOW.P.play, F(1)[1], 6000), JSON.stringify(await T()));
    ok('…Track 1 lit, its Auto mode chip in, the other tracks quiet', await pj.evaluate(() => {
      const cards = [...document.querySelectorAll('#scene-f3-tracks .pg > div')].filter(e => /^Track \d/.test((e.querySelector('.caps') || {}).textContent || ''));
      const op = cards.map(c => +getComputedStyle(c).opacity);
      return cards.length === 4 && op[0] === 1 && op.slice(1).every(o => o < .5) && cards[0].textContent.includes('Auto mode');
    }));
    await pj.keyboard.press('ArrowLeft');
    ok('ArrowLeft: back (step 1), landing on its held end', await until(b => SHOW.P.cur === 0 && SHOW.P.t === b && !SHOW.P.play, F(0)[1]) && (await S()).step === 0, JSON.stringify(await T()));
    await pj.keyboard.press('Enter');
    ok('Enter: next (step 2), playing on', await until(() => SHOW.P.cur === 1 && !!SHOW.P.play));
    await pj.keyboard.press('PageUp');
    ok('PageUp: back (step 1)', await until(() => SHOW.P.cur === 0) && (await S()).step === 0);
    await pj.keyboard.press('Space');
    await wait(400);
    ok('Space is not bound: still step 1', (await T()).cur === 0 && (await S()).step === 0);
    await POST('next');
    ok('POST next (the presenter view\'s way): the show follows to step 2', await until(() => SHOW.P.cur === 1));

    // 4. live views
    const app = frameOf('app'), replay = frameOf('replay');
    ok('the app\'s and the replay\'s pages are there before any live step', !!app && !!replay, pj.frames().map(f => f.url()).join(', '));
    // a modal opening in a hidden live view (as Barnaby's Settings opens itself when his brain is down) pulls focus into
    // its iframe, inert or not; the show must take the keys straight back while the view is off screen
    for (const [name, f] of [['app', app], ['replay', replay]]) {
      await f.evaluate(() => { const d = document.createElement('dialog'); d.id = '__showcheck'; d.innerHTML = '<button>x</button>'; document.body.append(d); d.showModal(); });
      await wait(200);
      ok(`a modal opening in the hidden ${name} view doesn't keep the keys`, (await T()).focus === 'show', JSON.stringify(await T()));
      await f.evaluate(() => { const d = document.getElementById('__showcheck'); d.close(); d.remove(); });
    }
    await pj.keyboard.press('ArrowLeft'); await pj.keyboard.press('ArrowRight');
    ok('…and the keys still drive the show (back, then next to step 2)', await until(() => SHOW.P.cur === 1 && !!SHOW.P.play), JSON.stringify(await T()));

    // F3's last two beats: all four lit with no line yet; then, on its own step, the four connected and the line
    const claimOn = () => pj.evaluate(() => { const e = [...document.querySelectorAll('#scene-f3-tracks .read')].find(x => x.textContent === 'Barnaby does all four, connected.');
      return !!e && getComputedStyle(e).visibility === 'visible' && +getComputedStyle(e).opacity > .99; });
    const T4 = at('Track 4, all four'), CONN = at('All four, connected');
    ok('"All four, connected" is its own step, right after "Track 4, all four", continuing its segment', CONN === T4 + 1 && F(CONN)[0] === F(T4)[1], JSON.stringify([F(T4), F(CONN)]));
    await goto(T4);
    ok('…on "Track 4, all four", all four cards lit and the line not in yet', await until(b => SHOW.P.t === b && !SHOW.P.play, F(T4)[1], 6000) && !(await claimOn()) && await pj.evaluate(() => {
      const cards = [...document.querySelectorAll('#scene-f3-tracks .pg > div')].filter(e => /^Track \d/.test((e.querySelector('.caps') || {}).textContent || ''));
      return cards.length === 4 && cards.every(c => +getComputedStyle(c).opacity === 1) && cards[3].textContent.includes('Open innovation'); }));
    await pj.keyboard.press('ArrowRight');
    ok('…Next plays on to "All four, connected" (no fade through) and holds with the line in',
      await until(i => SHOW.P.cur === i && !!SHOW.P.play, CONN) && !(await T()).fade && await until(b => SHOW.P.t === b && !SHOW.P.play, F(CONN)[1], 6000) && await claimOn(), JSON.stringify(await T()));

    const PROB = at('The problem: old code');
    await goto(PROB - 1);
    await until(b => SHOW.P.t === b, F(PROB - 1)[1]);
    await pj.keyboard.press('ArrowRight');
    ok('"The problem: old code" plays on from the four tracks\' held frame (no fade through)', await until(i => SHOW.P.cur === i && !!SHOW.P.play, PROB) && !(await T()).fade);
    await wait(1800);
    s = await T();
    const typed = await pj.evaluate(() => document.querySelector('#scene-f1-problem .code').textContent.trim().length);
    ok('…the old code typing in', s.playing && s.t > F(PROB)[0] + 1.4 && s.t < F(PROB)[0] + 3 && typed > 20, JSON.stringify({ t: s.t, typed }));
    // the problem, a step per beat, each held while it's said: Next plays on from the held frame (no fade through)
    const f1 = q => pj.evaluate(q => [...document.querySelectorAll('#scene-f1-problem ' + q)].map(e => +(+getComputedStyle(e).opacity).toFixed(2)).join(), q);
    ok('…then holds on the old code, with "Software outlives the people who wrote it."', await until(b => SHOW.P.t === b && !SHOW.P.play, F(PROB)[1], 6000) && await pj.evaluate(() => {
      const c = [...document.querySelectorAll('#scene-f1-problem .read')].find(e => e.textContent === 'Software outlives the people who wrote it.'); return !!c && getComputedStyle(c).opacity === '1'; }), JSON.stringify(await T()));
    for (const [k, title, held, what] of [
      [1, 'The problem: three systems', async () => await f1('.read.b') === '1,1,1', 'the three panels in'],
      [2, 'The problem: Synapse', async () => await f1('.abs.code') === '1,1,1,1,1,1' && await f1('.read.i2') === '0', 'Synapse and its six tools in, its line not yet'],
      [3, 'The problem: Barnaby', async () => await f1('.read.i2') === '1' && await pj.evaluate(() => getComputedStyle(document.querySelector('#scene-f1-problem .hero').parentElement).opacity === '1'),
        '"Synapse makes your systems agent-ready." and "Barnaby is the agent." in'],
    ]) {
      await pj.keyboard.press('ArrowRight');
      ok(`Next to "${title}": plays on from the last beat's held frame (no fade through), then holds: ${what}`, at(title) === PROB + k
        && await until(i => SHOW.P.cur === i && !!SHOW.P.play, PROB + k) && !(await T()).fade && await until(b => SHOW.P.t === b && !SHOW.P.play, F(PROB + k)[1], 6000) && await held(),
        JSON.stringify({ ...(await T()), views: undefined }));
    }
    await pj.keyboard.press('ArrowLeft');
    await until(i => SHOW.P.cur === i, PROB + 2);
    await pj.keyboard.press('ArrowRight');                         // Barnaby again, playing this time when Next comes
    await until(i => SHOW.P.cur === i && !!SHOW.P.play, PROB + 3);
    const replayBefore = await replay.evaluate(() => document.querySelectorAll('#messages > *').length);
    const CONNECT = at('Connect'), PROB_END = CONNECT - 1;          // the problem's last step, playing when Next comes
    await POST('next');
    ok('POST next to Connect (app): its view fades in, no longer inert; the film under it snapped to its held end', await until(i => SHOW.P.cur === i && SHOW.P.live === 'app', CONNECT)
      && await wait(500).then(T).then(x => x.views.app.on && !x.views.app.inert && x.views.app.op === 1 && !x.views.replay.on && x.t === F(PROB_END)[1]), JSON.stringify(await T()));
    const rendered = await app.waitForFunction(() => { const m = document.querySelector('main.grid'), t = document.querySelector('header.top');
      return document.readyState === 'complete' && m && t && m.getBoundingClientRect().height > 300 && document.body.innerText.trim().length > 20; }, { timeout: 8000, polling: 100 }).then(() => true, () => false);
    const ainfo = await app.evaluate(() => ({ w: innerWidth, h: innerHeight, title: document.title }));
    ok('…Barnaby\'s page renders in it, at 1920x1080', rendered && ainfo.w === 1920 && ainfo.h === 1080, JSON.stringify(ainfo));
    await wait(1000);
    const page = await pj.evaluate(() => { const c = getComputedStyle(document.body), e = document.elementFromPoint(960, 540); return { op: c.opacity, pe: c.pointerEvents, at: e && e.tagName }; });
    ok('…the page itself stays whole: opaque, clickable, the app\'s iframe on top mid-screen', page.op === '1' && page.pe === 'auto' && page.at === 'IFRAME', JSON.stringify(page));
    await noStamps('a live step (app)');
    await shot('live_step.png', 'a live step (app)');
    await app.evaluate(() => { window.__showMark = 42; window.__downs = 0; document.addEventListener('pointerdown', () => window.__downs++, true); });
    const mark = f => f.evaluate(() => window.__showMark === 42).catch(e => 'detached: ' + e.message);
    await pj.keyboard.press('ArrowRight');
    ok('next to "Ask, across both" (app again): the same page stays on screen, not reloaded', await until(i => SHOW.P.cur === i && SHOW.P.live === 'app', CONNECT + 1) && await mark(app) === true, JSON.stringify(await T()));
    await pj.evaluate(() => SHOW.LIVES.app.frame.focus());
    ok('with the app focused…', (await T()).focus === 'app');
    await pj.keyboard.press('ArrowLeft');
    await wait(400);
    ok('…keys go to Barnaby, not the show', (await T()).cur === CONNECT + 1 && (await S()).step === CONNECT + 1, JSON.stringify(await T()));
    await pj.mouse.click(960, 1074);
    await wait(150);
    s = await T();
    const downs = await app.evaluate(() => window.__downs);
    ok('a click on the bottom edge (the strip) gives the keys back to the show, and Barnaby gets no click', s.focus === 'show' && downs === 0, JSON.stringify({ focus: s.focus, downs }));
    await pj.keyboard.press('ArrowRight');
    ok('…so ArrowRight on the show goes on, to Unlock (app)', await until(i => SHOW.P.cur === i, at('Unlock')));

    // 5. the replay plays by itself
    ok('the replay held still while hidden (paused until its step)', await replay.evaluate(() => document.querySelectorAll('#messages > *').length) === replayBefore, `${replayBefore}`);
    await pj.keyboard.press('ArrowRight');
    ok('next to Compose (replay)', await until(i => SHOW.P.cur === i && SHOW.P.live === 'replay', at('Compose')));
    await wait(180);
    const mid = await T();
    ok('app -> replay crossfades: mid-way the replay is fading in over the app, which is still whole', mid.views.replay.on && mid.views.replay.op > 0 && mid.views.replay.op < 1 && mid.views.app.op === 1, JSON.stringify(mid.views));
    await wait(900);
    const end = await T();
    ok('…then the replay is on screen and the app hidden (inert, not drawn), still connected', end.views.replay.op === 1 && end.views.replay.shown && end.views.app.op === 0 && !end.views.app.shown && end.views.app.inert && await mark(app) === true, JSON.stringify(end.views));
    await shot(null, 'the replay');
    const rtext = await replay.evaluate(() => document.body.innerText);
    ok('…its fixture, given by name, loaded (no "No recorded run found")', !/No recorded run found/.test(rtext));
    if (on9000) {
      const played = await replay.waitForFunction(n => document.querySelectorAll('#messages > *').length > n, { timeout: 10000, polling: 100 }, replayBefore).then(() => true, () => false);
      ok('…and it plays by itself, no click: the show sent it {type: "mock-play"} as its step came up', played, `${await replay.evaluate(() => document.querySelectorAll('#messages > *').length)} messages`);
      // the same page on its own (not framed): the message changes nothing
      const solo = await new Promise(async res => {
        b.once('targetcreated', async tg => { const p = await tg.page(); await p.waitForFunction(() => document.readyState === 'complete' && document.getElementById('messages'), { timeout: 8000 }).catch(() => {}); res(p); });
        await pj.evaluate(u => { window.__solo = window.open(u, '_blank'); }, srcs.replay.src);
      });
      await wait(1500);
      const n0 = await solo.evaluate(() => document.querySelectorAll('#messages > *').length);
      await pj.evaluate(() => window.__solo.postMessage({ type: 'mock-play' }, '*'));
      await wait(3000);
      const n = await solo.evaluate(() => document.querySelectorAll('#messages > *').length);
      ok('…while the same replay on a page of its own ignores the message (only a framed replay listens)', n === n0, `${n0} -> ${n} messages`);
      await solo.close();
    } else info('port 9000 is taken (a show running?): the replay\'s play message (accepted from :9000 only) was not checked');
    await noStamps('a live step (replay)');

    // 6. film after live, F5
    await pj.keyboard.press('ArrowRight');
    ok('next to "Build, the ask" (app)', await until(i => SHOW.P.cur === i && SHOW.P.live === 'app', at('Build, the ask')));
    await pj.keyboard.press('ArrowRight');
    const F4 = at('Build explainer');
    ok('next to the Build explainer (film, after a live step): it plays at once under the app, which fades out (no fade through)',
      await until(i => SHOW.P.cur === i && !SHOW.P.live && !!SHOW.P.play, F4) && !(await T()).fade, JSON.stringify(await T()));
    await wait(1200);
    s = await T();
    ok('…playing on from its start', s.playing && s.t > F(F4)[0] + .8 && s.t < F(F4)[0] + 2.5, JSON.stringify(s));
    await pj.keyboard.press('ArrowRight');
    ok('next to "A real app" (app, Settings while the build runs): the explainer snaps to its held end under it', await until(i => SHOW.P.cur === i && SHOW.P.live === 'app', at('A real app')) && (await T()).t === F(F4)[1]);
    await pj.keyboard.press('ArrowRight');
    ok('next to "Build, the card": still the app', await until(i => SHOW.P.cur === i && SHOW.P.live === 'app', at('Build, the card')));
    await pj.keyboard.press('ArrowRight');
    const F5 = at('Synapse at the centre');
    ok('next to "Synapse at the centre" (film): plays at once, then holds', await until(i => SHOW.P.cur === i && !!SHOW.P.play && !SHOW.P.live, F5) && !(await T()).fade
      && await until(b => SHOW.P.t === b && !SHOW.P.play, F(F5)[1], 6000), JSON.stringify(await T()));
    await pj.keyboard.press('ArrowRight');
    ok('next to "What we learned on 0.1.9": plays on, then holds', await until(i => SHOW.P.cur === i && !!SHOW.P.play, F5 + 1) && await until(b => SHOW.P.t === b && !SHOW.P.play, F(F5 + 1)[1], 6000));
    const filed = await pj.evaluate(() => { const n = document.getElementById('issue-no'), i = document.querySelector('#stage img[src="assets/issue69.png"]');
      return { span: !!n, text: n && n.textContent, row: n && n.parentElement.textContent.trim(),
        shot: !!i && i.complete && i.naturalWidth > 0 && getComputedStyle(i.parentElement).visibility === 'visible' }; });
    ok('…its live card: "Filed today" and a span#issue-no with the issue\'s number; beside it the issue\'s screenshot, loaded and on screen',
      filed.span && /^Filed today\b/.test(filed.row) && /^Issue #\d+$/.test(filed.text) && filed.shot, JSON.stringify(filed));

    // 7. the mocks
    const cues = f => f.evaluate(() => window.__cues.join());
    for (const n of ['fabric', 'people', 'apispec', 'slack']) {
      const f = frameOf('mock:' + n);
      if (f) await f.evaluate(() => { window.__cues = []; addEventListener('message', e => { if (e.data && e.data.type) window.__cues.push(e.data.type); }); });
      await pj.keyboard.press('ArrowRight');
      const on = await until(k => SHOW.P.live === k, 'mock:' + n) && await wait(600).then(T).then(x => x.views['mock:' + n].op === 1 && !x.views['mock:' + n].inert);
      if (f) ok(`next to the ${n} mock: its view on screen, sent {type: "replay"} once (it plays from its start)`, on && await cues(f) === 'replay', await cues(f));
      else ok(`next to the ${n} mock (not written yet): blank paper, no error`, on && await pj.evaluate(k => { const V = SHOW.LIVES[k]; return V.missing && getComputedStyle(V.el).backgroundColor === 'rgb(246, 244, 238)'; }, 'mock:' + n));
      await shot(null, `the ${n} mock`);
      await noStamps(`the ${n} mock`);
    }
    const slack = frameOf('mock:slack');
    await pj.keyboard.press('ArrowLeft');
    ok('back to the apispec mock: sent {type: "end"} (its settled last frame, nothing replaying)', await until(k => SHOW.P.live === k, 'mock:apispec') && await wait(300).then(() => cues(frameOf('mock:apispec'))) === 'replay,end', await cues(frameOf('mock:apispec')));
    await pj.keyboard.press('ArrowRight');
    ok('…and on to the slack mock again: it plays from its start again', await until(k => SHOW.P.live === k, 'mock:slack') && await wait(300).then(() => cues(slack)) === 'replay,replay', await cues(slack));
    await pj.keyboard.press('ArrowRight');
    const CLOSE = at('Close');
    ok('next to the close (film, after a mock): plays at once as the mock fades out', await until(i => SHOW.P.cur === i && !SHOW.P.live && !!SHOW.P.play, CLOSE) && !(await T()).fade);
    ok('the film\'s scenes drew without an error', (await pj.evaluate(() => window.__errors)).length === 0, (await pj.evaluate(() => window.__errors)).join(' / '));

    // 8. blank and fit
    await pj.keyboard.press('b');
    ok('B blanks (here and on the server)', await until(() => document.getElementById('blank').classList.contains('on')) && (await S()).blank === true);
    await pj.keyboard.press('B');
    ok('B again unblanks', await until(() => !document.getElementById('blank').classList.contains('on')) && (await S()).blank === false);
    const geom = () => pj.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(), k = document.getElementById('keystrip').getBoundingClientRect();
      return { s: getComputedStyle(document.body).getPropertyValue('--s').trim(), stage: [r.left, r.top, r.width, r.height].map(Math.round), strip: [Math.round(k.top), Math.round(k.height), Math.round(k.width)] }; });
    let g = await geom();
    ok('the strip: 12 pixels along the bottom edge at scale 1', g.strip.join() === '1068,12,1920', JSON.stringify(g));
    await pj.setViewport({ width: 1280, height: 720 }); await wait(600); g = await geom();
    ok('a 1280x720 window: the stage scales to fit (0.66667), the strip still 12 pixels', g.s === '0.66667' && g.stage.join() === '0,0,1280,720' && g.strip.join() === '708,12,1280', JSON.stringify(g));
    await pj.setViewport({ width: 1200, height: 900 }); await wait(600); g = await geom();
    ok('a 4:3 window: letterboxed and centred', g.stage.join() === '0,113,1200,675', JSON.stringify(g));
    await pj.setViewport({ width: 1920, height: 1080 });

    // 9. the presenter view
    const COMPOSE = at('Compose');
    await goto(COMPOSE);
    const pv = await b.newPage(); watch(pv);
    await pv.setViewport({ width: 1280, height: 860 });
    pv.on('dialog', d => d.accept());
    await pv.goto(`${BASE}/presenter`, { waitUntil: 'load' });
    const V = () => pv.evaluate(() => ({ dot: document.getElementById('dot').classList.contains('ok'), pos: document.getElementById('pos').textContent,
      kind: document.getElementById('kind').textContent, title: document.getElementById('title').textContent, do: document.getElementById('do').textContent,
      say: document.getElementById('say').textContent, next: document.getElementById('next-up').textContent, timer: document.getElementById('timer').textContent, by: document.getElementById('by').textContent,
      list: [...document.querySelectorAll('#list button')].map(x => x.className.includes('cur') ? '*' + x.textContent : x.textContent), nextBtn: document.getElementById('next').firstChild.textContent }));
    const pvUntil = (fn, arg, ms = 4000) => pv.waitForFunction(fn, { timeout: ms, polling: 50 }, arg).then(() => true, () => false);
    await pvUntil(n => document.getElementById('dot').classList.contains('ok') && document.getElementById('pos').textContent === `Step ${n} of 25`, COMPOSE + 1);
    let v = await V();
    ok('presenter view: connected, on Compose: its position, kind, cue and notes', v.dot && v.pos === `Step ${COMPOSE + 1} of 25` && v.title === 'Compose' && v.kind === 'REPLAY' && v.do.includes('make it one step') && /replay of a real run/.test(v.say) && /^Be here by 3:10$/.test(v.by), JSON.stringify(v));
    ok('…the next step\'s title and the first line of its notes', /Next \(live app\): Build, the ask/.test(v.next) && /Nothing in its code can\.$/.test(v.next), v.next);
    ok('…all 25 steps to jump to, this one marked, the mocks named MOCK', v.list.length === 25 && v.list[COMPOSE].startsWith(`*${COMPOSE + 1}Compose`) && v.list.filter(x => /MOCK$/.test(x)).length === 4, JSON.stringify(v.list));
    ok('…the timer against 7:00', /^\d+:\d\d \/ 7:00$/.test(v.timer), v.timer);
    const tc = await pv.evaluate(() => [0, 359, 360, 404, 405, 500].map(x => PRESENTER.timerClass(x)));
    ok('…amber from 6:00, red from 6:45', tc.join() === ',,warn,warn,over,over', tc.join());
    await pv.keyboard.press('ArrowRight');
    ok('presenter ArrowRight: the show goes on to "Build, the ask"', await until(i => SHOW.P.cur === i, COMPOSE + 1) && await pvUntil(() => document.getElementById('title').textContent === 'Build, the ask'));
    await pv.keyboard.press('ArrowLeft');
    ok('presenter ArrowLeft: back to Compose', await until(i => SHOW.P.cur === i, COMPOSE));
    await pv.keyboard.press('PageDown');
    ok('presenter PageDown: next', await until(i => SHOW.P.cur === i, COMPOSE + 1));
    await pv.keyboard.press('PageUp');
    ok('presenter PageUp: back', await until(i => SHOW.P.cur === i, COMPOSE));
    await pv.click('#back');
    ok('presenter Back button: Unlock (app), the app crossfading back in', await until(i => SHOW.P.cur === i && SHOW.P.live === 'app', COMPOSE - 1));
    await pv.click('#next');
    ok('presenter Next button: Compose', await until(i => SHOW.P.cur === i, COMPOSE));
    await pv.keyboard.press('Enter');
    ok('presenter Enter after a button click: one step only (the button kept no focus)', await until(i => SHOW.P.cur === i, COMPOSE + 1) && await wait(300).then(() => S()).then(j => j.step === COMPOSE + 1));
    await pv.keyboard.press('b');
    ok('presenter B: the show blanks, the presenter view says so', await until(() => document.getElementById('blank').classList.contains('on')) && await pvUntil(() => document.getElementById('blankchip').classList.contains('on')));
    await pv.keyboard.press('B');
    ok('…and unblanks', await until(() => !document.getElementById('blank').classList.contains('on')));
    const t0 = (await S()).timer_start;
    await wait(1100);
    await pv.keyboard.press('r');
    await wait(200);
    const t1 = (await S()).timer_start;
    ok('presenter R: the timer starts again from now', t1 > t0 + 1 && Math.abs(t1 - Date.now() / 1000) < 2, `${t0} -> ${t1}`);
    const FABRIC = at('One front door');
    await pv.click(`#list button[data-i="${FABRIC}"]`);
    ok('presenter step list: a click jumps to "One front door" (a mock)', await until(i => SHOW.P.cur === i && SHOW.P.live === 'mock:fabric', FABRIC));
    const pre = (await (await fetch(`${BASE}/api/preflight`)).json()).checks, chk = n => pre.find(c => c.name === n) || {};
    ok('pre-flight: the show page open, its sound armed, the app and the replay (its fixture too) answering',
      chk('Show page').ok === true && chk('Show sound').ok === true && chk('Live view: app').ok === true && chk('Live view: replay').ok === true, JSON.stringify(pre));
    ok('…each mock: ready if written, else a warning that blank paper shows', ['fabric', 'people', 'apispec', 'slack'].every(n => chk('Mock: ' + n).ok === (written.has(n) ? true : 'warn')), JSON.stringify(pre.filter(c => c.name.startsWith('Mock'))));
    await pv.click('#reset');
    ok('presenter "Back to the start": the show holds step 1\'s first frame again, no live view, timer cleared',
      await until(() => !SHOW.P.started && SHOW.P.cur === -1 && SHOW.P.t === 0 && !SHOW.P.live) && (await S()).timer_start === null && await mark(app) === true);
    ok('…and the presenter view offers Start', await pvUntil(() => document.getElementById('next').firstChild.textContent === 'Start'));
    await pv.keyboard.press('ArrowRight');
    ok('presenter ArrowRight: the show starts, step 1 plays', await until(() => SHOW.P.started && SHOW.P.cur === 0), JSON.stringify(await T()));
    await noStamps('after the start, from the presenter view');

    // 10. every film step's held frame, for review (a step after the one before it plays its segment; a jump lands on it).
    // The show page in front again: a page in the background gets no animation frames, so a fade through would hold.
    await pj.bringToFront();
    const shots = [];
    for (const [i, st] of steps.entries()) {
      if (st.live) continue;
      await goto(i);
      const held = await until(([i, b]) => SHOW.P.cur === i && SHOW.P.t === b && !SHOW.P.play && !SHOW.P.live && !document.getElementById('jumpfade').classList.contains('on'), [i, st.film[1]], (st.film[1] - st.film[0]) * 1000 + 3000);
      await wait(450);                                  // the fade's own .28 s, and the live view's
      const name = `step${String(i + 1).padStart(2, '0')}_${slug(st.title)}.png`;
      await shot(name, `film step ${i + 1}`);
      await noStamps(`film step ${i + 1}`);
      if (!held) ok(`film step ${i + 1} (${st.title}) lands on its held end`, false, JSON.stringify(await T()));
      shots.push(name);
    }
    ok(`every film step's held frame screenshotted (${shots.length})`, shots.length === 14, shots.join(', '));

    // a mock not written yet: a show page whose slack mock points at a page that isn't there
    const pm = await b.newPage(); watch(pm);
    await pm.setViewport({ width: 1920, height: 1080 });
    await pm.goto(`${BASE}/video/show/show.html?mock:slack=/video/show/mocks/not-written-yet.html`, { waitUntil: 'load' });
    await pm.waitForFunction(() => window.SHOW && SHOW.online(), { timeout: 4000, polling: 50 }).catch(() => {});
    await wait(500);
    await POST('goto', { step: at('Where teams talk') });
    const blankMock = await pm.waitForFunction(() => SHOW.P.live === 'mock:slack', { timeout: 4000, polling: 50 }).then(() => wait(600)).then(() => pm.evaluate(() => {
      const V = SHOW.LIVES['mock:slack']; return { missing: V.missing, src: V.frame.getAttribute('src'), on: V.el.classList.contains('on'), bg: getComputedStyle(V.el).backgroundColor, shown: getComputedStyle(V.frame).visibility }; }), () => null);
    ok('a mock page not written yet: its step shows blank paper (nothing fetched, nothing in the console)',
      !!blankMock && blankMock.missing && !blankMock.src && blankMock.on && blankMock.bg === 'rgb(246, 244, 238)' && blankMock.shown === 'hidden' && !pm.errs.length, JSON.stringify(blankMock) + ' ' + pm.errs.join(' / '));
    await pm.close();

    ok('show page: no console errors', !pj.errs.length, pj.errs.join(' / '));
    ok('presenter view: no console errors', !pv.errs.length, pv.errs.join(' / '));
    ok('Barnaby in the iframes: no refused requests (his cross-site guard lets the same-site frames through)', !pj.liveBad.length, pj.liveBad.join(' / '));
    if (pj.liveErrs.length) info(`Barnaby's own console errors in the iframes: ${pj.liveErrs.join(' / ')}`);
    if (pj.mockErrs.length) info(`the mock pages' own console errors: ${pj.mockErrs.join(' / ')}`);
    ok('the show page has no text outside the film, at any stage: no badges or stamps', !stamps.length, stamps.join(' // '));
    ok('every capture of the show page drew something (no blank frame)', !blanks.length, blanks.join(', '));
    ok('no middle dots in visible text (show page, presenter view)', !(await dots(pj)).length && !(await dots(pv)).length);
    console.log(`\nScreenshots in ${SHOTS}: step00_before_the_start.png, ${shots.join(', ')}, live_step.png`);
  } catch (e) {
    fails++; console.log('FAIL  ' + (e && e.stack || e));
  } finally {
    await b.close();
    stopServer();
  }
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
