/* The REAL Barnaby app for film v3: the key beats R1-R13 of .demo/review/film_v3/PLAN.md section 4, as stills and
 * image sequences, from the app's film mode (DESIGN.md, "Presentation and film modes"): `?mock=1&film` replays a run
 * and freezes at any event; window.barnabyFilm sets the clock, the live timers, hover and pressed, the side panel and
 * "What he can do". Nothing in ui/ is changed. The run: the canonical real run (ui/fixtures/demo-run.json, 26 Nov,
 * 16/16) for R1; for R2-R12 the same run with the film's words in the thread (assets/film-run.json, written by
 * film_fixture.js: "the app screens and cards are the real app's; the words are the film's"); for R13 no system.
 * Live timers are the run's own: R9's plan shows the run's elapsed time at each tick, so it agrees with the finished
 * plan's total (1m 13s).
 *
 *   node video/v2/film/capture_app.js [--only=R3,R10] [--size=full|compact] [--sheet]
 *     --only   capture just those screens (the manifest then keeps the other screens' entries from the last run)
 *     --size   one of the two sizes
 *     --sheet  only rebuild the contact sheet from the manifest
 *
 * One server, one browser: `.venv/Scripts/python.exe -m barnaby serve` on BARNABY_PORT=8730 with a fresh temp
 * BARNABY_STATE (stopped and deleted afterwards), one headless Chrome via video/node_modules/puppeteer-core.
 * Nothing is downloaded or submitted.
 *
 * Writes video/v2/film/assets/realapp_v3/ (gitignored, regenerable):
 *   full/R03_02_hover.png ...  ?present, 1280x720 CSS at 2x = 2560x1440, light, so the film can push in
 *   compact/R03_02_hover.png   ?present=compact, the window on the 2009 desktop (#barnaby-client), 460x578 CSS at 2x
 *   manifest.json              every frame: its screen, state, canon day and clock, the film API calls that made it,
 *                              the scroll, the hovered or pressed button's box (the film draws its own cursor) and the
 *                              boxes of what a push-in wants (card, buttons, plan, live line, fields); boxes are CSS px
 *                              of the viewport, multiply by `scale` for image px
 *   _sheet.jpg                 a contact sheet of every frame, for review
 *
 * Every frame's column scroll is cleaned: no line of text, icon, field or bar is cut by the pinned request, the card's
 * docked buttons or the window's edges, and where it can be, no boxed thing either (searched near where the app put
 * it, keeping what the frame is about in view). `clean` in the manifest says which: 'strict' (nothing cut), 'text'
 * (every line whole, a box runs off an edge), 'covered' (the sheet covers the column); the sheet itself stays at its
 * top and is only checked (`sheetClean`). R9's plan is held at one height through its ticks (`anchorY`).
 * The summary lists any middle dots in visible text; the manifest lists every visible timer and stamp.
 * Beyond the film API, the script only: serves an empty run for R13 (Theo's new Barnaby, no system yet), focuses the
 * field being typed into (as Tab would), and scrolls the sheet for R12's second frame. */
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const HERE = __dirname, VIDEO = path.resolve(HERE, '../..'), ROOT = path.resolve(VIDEO, '..');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.join(HERE, 'assets', 'realapp_v3');
const PORT = 8730, APP = `http://127.0.0.1:${PORT}/`;
const RUN = '/ui/fixtures/demo-run.json';          // the canonical real run (R1)
const FIXTURE = '/capture/film-run.json';          // served by this script from assets/film-run.json: the same run with
                                                   // the film's words in the thread (film_fixture.js); R2-R12
const FILM_RUN = path.join(HERE, 'assets', 'film-run.json');
const EMPTY = '/capture/empty-run.json';          // served by this script: a run with no system (Theo's new Barnaby)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const arg = k => { const a = process.argv.find(x => x.startsWith(`--${k}`)); return a ? (a.split('=')[1] || true) : null; };

const SIZES = {
  compact: { query: 'present=compact', vp: { width: 460, height: 578, deviceScaleFactor: 2 } },
  full: { query: 'present', vp: { width: 1280, height: 720, deviceScaleFactor: 2 } },
};
// the film's canon for each screen (PLAN.md section 4; scene headers in film/scenes/s*.js)
const CANON = {
  R1: { film: '0:52', day: 'Thu 19 Nov', clock: '21:47', today: 'today' },
  R2: { film: '1:14', day: 'Mon 23 Nov', clock: '08:52', today: 'today' },
  R3: { film: '1:35', day: 'Mon 23 Nov', clock: '08:55', today: 'today' },
  R9: { film: '2:43, 2:52', day: 'Mon 23 Nov', time: '16:09', clock: '14:20', today: 'today' },   // its visible stamps are Tom's hand-back (scene 5, 14:20)
  R10: { film: '2:58', day: 'Mon 23 Nov', clock: '16:16', today: 'today' },
  R11: { film: '3:28.8', day: 'Mon 23 Nov', clock: '16:21', today: 'today' },
  R12: { film: '3:49', day: 'Tue 24 Nov', time: '08:35', clock: '16:21', today: 'yesterday' },
  R13: { film: '4:08', day: 'Tue 24 Nov', clock: '09:40', today: 'today' },
};
const ANCHOR_SEL = '.plan-build';                 // what an anchored sequence (R9) holds still: the build plan
// R13: what Theo types (as capture.js and scenes/s8.js)
const FIELDS = [['name', 'quorum'], ['repo', '/home/theo/crew/quorum'], ['base_url', 'http://localhost:8001']];
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;   // as the app's stopwatch

// ── the shot list, found in the fixture by meaning (not by index), so a re-recorded run still lines up ──
function shotList(E) {
  const at = (pred, from = 0) => { for (let i = Math.max(0, from); i < E.length; i++) if (pred(E[i])) return i; return -1; };
  const atBack = (pred, from) => { for (let i = from; i >= 0; i--) if (pred(E[i])) return i; return -1; };
  const asked = (cat, from = 0) => at(e => e.type === 'approval.requested' && e.data.category === cat, from);
  const type = (t, from = 0) => at(e => e.type === t, from);
  const need = (i, what) => { if (i < 0) throw new Error(`the fixture has no ${what}`); return i; };
  const fl = n => E.findIndex(e => e.data && e.data.film_line === n);   // the event carrying the film's caption n
  // a card: whole if it fits; else its question (and, for a build, its checks line) with the docked buttons
  const card = (id, mid = []) => ({ keepAlt: [[`#card-${id}`], ...mid, [`#card-${id} .head`, `#card-${id} .actions`]], boxes: { card: `#card-${id}`, actions: `#card-${id} .actions`, primary: `#card-${id} .actions .primary`, secondary: `#card-${id} .actions .secondary` } });
  const btn = (id) => ({ target: '.actions .primary', card: id });
  const S = [];
  const add = (R, name, o) => S.push({ R, name, ...o });

  // R1, Thu 21:47: the Connected note; the side panel (6 of 23, one kept shut, no keys); his intro under it
  const iConn = need(type('system.connected'), 'connection');
  const iT1End = need(type('turn.end', iConn), 'first turn');
  add('R1', 'connected', { fixture: RUN, seek: { index: iConn }, keep: ['.plan-connect'], boxes: { plan: '.plan-connect' } });
  add('R1', 'connected_panel', { fixture: RUN, sizes: ['full'], seek: { index: iConn }, panel: true, keep: ['.plan-connect'], boxes: { plan: '.plan-connect', panel: '#inspector' } });
  add('R1', 'intro', { fixture: RUN, seek: { index: iT1End }, boxes: { plan: '.plan-connect' } });
  add('R1', 'intro_panel', { fixture: RUN, sizes: ['full'], seek: { index: iT1End }, panel: true, boxes: { plan: '.plan-connect', panel: '#inspector' } });
  add('R1', 'sheet', { fixture: RUN, sizes: ['compact'], seek: { index: iT1End }, sheet: true, note: 'compact has no side panel: "What he can do" carries 6 of 23 and the one kept shut', boxes: { sheet: '#map' } });

  // R2, Mon 08:52: "Right. Barnaby, is it?", "Good morning, Martin.", his question, the live line, the answer
  const iHi = fl(10);
  if (iHi >= 0) {
    add('R2', 'hello', { seek: { index: iHi }, elapsed: 1, boxes: { bubble: '.msg.user' } });
    add('R2', 'greeting', { seek: { index: need(type('turn.end', iHi), 'end of the greeting') }, boxes: { bubble: '.msg.user' } });
  } else add('R2', 'greeting', { seek: { index: iT1End }, note: 'the canonical run has no greeting: his first words are this intro' });
  const iT2 = need(type('turn.start', iHi >= 0 ? iHi + 1 : iT1End), 'the question turn');
  const iT2call = need(type('tool.call', iT2), 'call in the second turn');
  const iT2end = need(type('turn.end', iT2), 'end of the second turn');
  const iT2last = atBack(e => e.type === 'tool.call', iT2end);
  add('R2', 'bubble', { seek: { index: iT2 }, elapsed: 1, boxes: { bubble: '.msg.user', live: '.act.live, .msg.pending' } });
  add('R2', 'live', { seek: { index: iT2call }, elapsed: 2, boxes: { live: '.act.live' } });
  if (iT2last > iT2call) add('R2', 'live_late', { seek: { index: iT2last }, elapsed: Math.max(4, Math.round(E[iT2last].ts - E[iT2].ts)), boxes: { live: '.act.live' } });
  add('R2', 'answer', { seek: { index: iT2end }, boxes: { sticker: '.sticker' } });

  // R3, Mon 08:55: the key card open, hovered, pressed, then given, and the new key in the side panel
  const iK1 = need(asked('key'), 'key card'), k1 = E[iK1].data.id;
  const iK1done = need(at(e => e.type === 'growth.unlock.done', iK1), 'key given');
  const iK1say = need(type('say', iK1done), 'say after the key');
  add('R3', 'open', { seek: k1, ...card(k1) });
  add('R3', 'hover', { same: true, hover: btn(k1), ...card(k1) });
  add('R3', 'pressed', { same: true, press: btn(k1), ...card(k1) });
  add('R3', 'resolved', { seek: k1 + '+', elapsed: 1, keepAlt: [['.msg.decision', '.act.live, .msg.pending'], ['.msg.decision']] });
  add('R3', 'key_given', { seek: { index: iK1say } });
  add('R3', 'key_given_panel', { sizes: ['full'], seek: { index: iK1say }, panel: true, boxes: { panel: '#inspector' } });
  add('R3', 'key_given_sheet', { seek: { index: iK1say }, sheet: true, boxes: { sheet: '#map' } });

  // R9, Mon 16:1x: his question and words, "You can do that?", "With your say-so...", the plan on a copy, then one
  // frame per tick (the steps' states), each at the run's own elapsed time
  const iB0 = need(type('growth.build.started'), 'build');
  const iAsk = fl(29) >= 0 ? fl(29) : need(atBack(e => e.type === 'turn.start', iB0), 'build turn');
  const iTested = need(type('growth.build.tested', iB0), 'build tested');
  const iBask = need(asked('build', iB0), 'build card'), b = E[iBask].data.id;
  const PLAN = { keep: ['.plan-build .plan-head'], boxes: { plan: '.plan-build', head: '.plan-build .plan-head', timer: '.plan-build .plan-time' } };
  add('R9', 'ask', { seek: { index: iAsk }, elapsed: 2, boxes: { bubble: '.msg.user' } });
  if (fl(31) >= 0) {
    add('R9', 'words', { seek: { index: need(type('turn.end', fl(31)), 'end of the question') } });
    add('R9', 'can_you', { seek: { index: fl(32) }, elapsed: 1, boxes: { bubble: '.msg.user' } });
    add('R9', 'say_so', { seek: { index: fl(33) } });
  } else {
    const iSay = at(e => e.type === 'say', iAsk);
    if (iSay > 0 && iSay < iB0) add('R9', 'words', { seek: { index: iSay }, elapsed: Math.round(E[iSay].ts - E[iAsk].ts) + 1 });
  }
  add('R9', 'copy', { seek: { index: iB0 }, elapsed: 2, anchor: 'r9', ...PLAN });
  // the plan's state after each event up to the tested checks: frames where the steps' states change (the last event
  // of each state, so its notes are complete); found at capture time (frameExtras, planState)
  add('R9', 'ticks', { ticks: { from: iB0 + 1, to: iTested, t0: E[iB0].ts }, anchor: 'r9', ...PLAN });

  // R10, Mon 16:16: the Build card arriving (the moment before; then open), hovered, pressed, resolved, added
  const iBdone = need(type('growth.build.done', iBask), 'build done');
  const iBready = at(e => e.type === 'say', iBdone);
  // the plan's timer is the run's own throughout (the card came at 1:08; the finished plan says 1m 13s)
  const bc = card(b, [[`#card-${b} .head .title`, `#card-${b} .tally`, `#card-${b} .actions`]]);
  add('R10', 'before', { seek: { index: iBask - 1 }, note: 'the moment before the card arrives', boxes: { plan: '.plan-build' } });
  add('R10', 'open', { seek: b, ...bc, boxes: { ...bc.boxes, checks: `#card-${b} .tally` } });
  // "That one needs your click, Martin." (the server's answer to a spoken yes on a click-only card), then the click
  const iClick = fl(36) > iBask ? fl(36) : -1;
  add('R10', 'hover', { same: true, hover: btn(b), ...bc });
  add('R10', 'pressed', { same: true, press: btn(b), ...bc });
  // his line lands below the card (the card keeps its place in the thread), so this view is the card's checks line,
  // its buttons and his line under them; hovered and pressed again, for the click on "fussy"
  const said = '.msg.barnaby:not(.pending)';
  const bcSay = { keepAlt: [[`#card-${b} .tally`, `#card-${b} .actions`, said], [`#card-${b} .actions`, said]], boxes: { ...bc.boxes, checks: `#card-${b} .tally`, say: said } };
  if (iClick > 0) {
    add('R10', 'needs_click', { seek: { index: iClick }, ...bcSay });
    add('R10', 'needs_click_hover', { same: true, hover: btn(b), ...bcSay });
    add('R10', 'needs_click_pressed', { same: true, press: btn(b), ...bcSay });
  }
  add('R10', 'resolved', { seek: b + '+', keepAlt: [['.receipt'], ['.receipt .head']], boxes: { receipt: '.receipt' } });
  if (iBready > 0) add('R10', 'added', { seek: { index: iBready }, hide: ['.plan-build .plan-time'], keepAlt: [['.receipt', '.msg.barnaby:not(.pending)'], ['.receipt .head', '.msg.barnaby:not(.pending)'], ['.receipt .head']], boxes: { receipt: '.receipt' } });

  // R11, Mon 16:21: the key for reassigning jobs, then the two records cards answered
  const iK2 = need(asked('key', iBask), 'second key card'), k2 = E[iK2].data.id;
  add('R11', 'open', { seek: k2, ...card(k2) });
  add('R11', 'hover', { same: true, hover: btn(k2), ...card(k2) });
  add('R11', 'pressed', { same: true, press: btn(k2), ...card(k2) });
  add('R11', 'resolved', { seek: k2 + '+', elapsed: 1, keepAlt: [['.msg.decision', '.act.live, .msg.pending'], ['.msg.decision']] });
  let from = iK2, n = 0;
  for (let i; (i = asked('record', from)) > 0 && n < 2; from = i + 1, n++) {
    const id = E[i].data.id;
    add('R11', `record${n + 1}_open`, { seek: id, ...card(id) });
    add('R11', `record${n + 1}_answered`, { seek: id + '+', elapsed: 1, keepAlt: [['.msg.decision', '.act.live, .msg.pending'], ['.msg.decision']] });
  }
  const iK2end = at(e => e.type === 'turn.end', iK2);
  if (iK2end > 0) add('R11', 'done', { seek: { index: iK2end }, boxes: { sticker: '.sticker' } });

  // R12, Tue 08:35: "What he can do" at its top (the floor plan), the keys given yesterday
  add('R12', 'sheet_top', { seek: { index: E.length - 1 }, sheet: true, boxes: { sheet: '#map', plan: '#map .fp, #map svg' } });
  add('R12', 'sheet_shortcut', { seek: { index: E.length - 1 }, sheet: true, sheetTo: '#map h4[id$="-skills"]', note: 'the sheet scrolled to his shortcut (no film API scrolls the sheet: the script sets its scrollTop)', boxes: { sheet: '#map', shortcut: '#map h4[id$="-skills"]' } });

  // R13, Tue 09:40, Lisbon: Theo's new Barnaby (no system), the connect form a keystroke at a time, Connect pressed
  const FORM = { form: '#connect-form', connect: '#connect-form button[type="submit"]' };
  add('R13', 'welcome', { fixture: EMPTY, seek: null, boxes: { connect_first: '.connect-first' } });
  add('R13', 'welcome_hover', { fixture: EMPTY, same: true, hover: { target: '.connect-first' } });
  add('R13', 'welcome_pressed', { fixture: EMPTY, same: true, press: { target: '.connect-first' } });
  add('R13', 'form_empty', { fixture: EMPTY, same: true, sheet: true, boxes: FORM });
  for (const [name, text] of FIELDS) {
    const sel = `#connect-form [name="${name}"]`;
    add('R13', `focus_${name}`, { fixture: EMPTY, same: true, sheet: true, focus: sel, boxes: { ...FORM, field: sel } });
    for (let k = 1; k <= text.length; k++) add('R13', `${name}_${String(k).padStart(2, '0')}`, { fixture: EMPTY, same: true, sheet: true, type: [sel, text.slice(0, k)], boxes: { ...FORM, field: sel } });
  }
  add('R13', 'connect_hover', { fixture: EMPTY, same: true, sheet: true, hover: { target: FORM.connect }, boxes: FORM });
  add('R13', 'connect_pressed', { fixture: EMPTY, same: true, sheet: true, press: { target: FORM.connect }, boxes: FORM });
  return S;
}

// ── in the page: make the column's scroll clean (runs inside page.evaluate) ──
// spec: {scroller, keep: [sel] | keepAlt: [[sel], [sel]], anchor: {sel, y}, span}. Returns the scroll it chose and how
// clean it is: 'strict' (nothing cut), 'text' (every line, icon and field whole; a box runs off an edge), 'no'.
function cleanScroll(spec) {
  const sc = document.querySelector(spec.scroller || 'main.grid');
  const film = window.barnabyFilm;
  const isMain = sc.matches('main.grid');
  const set = s => { if (isMain) film.scroll(s); else sc.scrollTop = s; return sc.scrollTop; };
  const scR = sc.getBoundingClientRect(), H = sc.clientHeight, top0 = scR.top + sc.clientTop;
  const maxS = Math.max(0, sc.scrollHeight - H);
  const pinIn = isMain ? document.querySelector('.pin-in') : null;
  const mapEl = isMain ? document.querySelector('#map') : null;            // the sheet sits in <main> but not in the column
  const sticky = [...sc.querySelectorAll('*')].filter(n => !(mapEl && mapEl.contains(n)) && getComputedStyle(n).position === 'sticky' && !n.classList.contains('pin'));
  const occEls = sticky.concat(pinIn ? [pinIn] : []);
  const out = n => occEls.some(o => o.contains(n)) || (mapEl && mapEl.contains(n));
  const inOcc = n => occEls.some(o => o.contains(n));
  // shown: rendered and visible (checkVisibility also skips a closed <details>' content, which still reports rects)
  const shown = n => {
    if (n.checkVisibility && !n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true })) return false;
    for (let e = n; e && e !== sc.parentElement; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; }
    return true;
  };
  const S0 = sc.scrollTop;
  // what an element's ancestors (inside the scroller) let show of it: a collapsed fold, a clamped line, an inner scroll
  const clipCache = new Map();
  const clipOf = el => {
    if (!el || el === sc) return { top: -1e9, bottom: 1e9, left: -1e9, right: 1e9 };
    if (clipCache.has(el)) return clipCache.get(el);
    let c = clipOf(el.parentElement);
    const cs = getComputedStyle(el);
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || cs.contain.includes('paint')) {
      const r = el.getBoundingClientRect();
      c = { top: Math.max(c.top, r.top), bottom: Math.min(c.bottom, r.bottom), left: Math.max(c.left, r.left), right: Math.min(c.right, r.right) };
    }
    clipCache.set(el, c); return c;
  };
  const C = (r, clipEl, el) => {
    const c = clipOf(clipEl);
    const t = Math.max(r.top, c.top), b = Math.min(r.bottom, c.bottom), l = Math.max(r.left, c.left), rt = Math.min(r.right, c.right);
    if (b - t < .5 || rt - l < .5) return null;
    return { t: t - top0 + S0, b: b - top0 + S0, l, r: rt, el };
  };
  const hard = [], soft = [];
  const range = document.createRange(), tw = document.createTreeWalker(sc, NodeFilter.SHOW_TEXT);
  const shownCache = new Map(), isShown = el => { if (!shownCache.has(el)) shownCache.set(el, shown(el)); return shownCache.get(el); };
  for (let t; (t = tw.nextNode());) {
    if (!t.nodeValue.trim()) continue;
    const p = t.parentElement; if (!p || out(p) || !isShown(p)) continue;
    range.selectNodeContents(t);
    for (const r of range.getClientRects()) { if (r.width < .5 || r.height < .5) continue; const o = C(r, p, p); if (o) hard.push({ ...o, what: t.nodeValue.trim().slice(0, 32) }); }
  }
  for (const e of sc.querySelectorAll('svg, img, input, textarea, select, canvas')) {
    if (e.parentElement && e.parentElement.closest('svg')) continue;
    if (out(e) || !isShown(e)) continue;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const o = C(r, e.parentElement, e); if (o) hard.push({ ...o, what: '<' + e.tagName.toLowerCase() + '>' });
  }
  const ground = getComputedStyle(document.body).backgroundColor;
  const alpha = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return 0; const p = m[1].split(',').map(Number); return p.length > 3 ? p[3] : 1; };
  for (const e of sc.querySelectorAll('*')) {
    if (out(e) || e.closest('svg')) continue;
    const cs = getComputedStyle(e);
    const bg = alpha(cs.backgroundColor) > .02 && cs.backgroundColor !== ground;
    const bd = ['Top', 'Right', 'Bottom', 'Left'].some(s => parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none' && alpha(cs['border' + s + 'Color']) > .02);
    const sh = cs.boxShadow && cs.boxShadow !== 'none';
    if (!(bg || bd || sh) || !isShown(e)) continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const o = C(r, e.parentElement, e); if (!o) continue;
    if (bg && r.height <= 16 && !e.textContent.trim()) { hard.push({ ...o, what: 'bar ' + String(e.className || e.tagName).slice(0, 24) }); continue; }   // a progress bar or dot is ink
    soft.push({ ...o, dock: sticky.some(s => e.contains(s)), what: e.className && String(e.className).slice(0, 32) || e.tagName });
  }
  const last = s => { try { return [...document.querySelectorAll(s)].filter(n => n.getClientRects().length && sc.contains(n) && !(mapEl && mapEl.contains(n))).pop(); } catch (_) { return null; } };
  let alts = spec.keepAlt || (spec.keep ? [spec.keep] : null);
  alts = alts ? alts.map(list => list.map(last)).filter(list => list.every(Boolean)) : [];
  if (!spec.keepAlt && !spec.keep && isMain) {              // by default the newest thing in the column stays whole
    const blocks = [...sc.querySelectorAll('.msg, .act, .plan, .card, .receipt, .sticker, .tr.step')].filter(n => n.getClientRects().length && isShown(n) && !out(n));
    const vis = blocks.map(n => [n, n.getBoundingClientRect()]).filter(([, r]) => r.bottom > top0 && r.top < top0 + H && r.height < H / 2);
    vis.sort((a, b) => b[1].bottom - a[1].bottom);
    if (vis.length) alts = [[vis[0][0]]];
  }
  if (!alts.length) alts = [[]];
  const edges = s => {
    const s1 = set(s);
    let tp = s1, bt = s1 + H;
    if (pinIn && document.body.classList.contains('pinned')) tp = Math.max(tp, pinIn.getBoundingClientRect().bottom - top0 + s1);
    const occ = [];
    for (const st of sticky) { const r = st.getBoundingClientRect(); if (r.height > 0 && r.bottom > top0 && r.top < top0 + H) occ.push({ t: r.top - top0 + s1, b: r.bottom - top0 + s1, l: r.left, r: r.right, el: st }); }
    return { s: s1, tp, bt, occ };
  };
  const visLen = (o, E) => {                                   // how much of o shows: inside the edges, not under a docked bar
    let seg = [[Math.max(o.t, E.tp), Math.min(o.b, E.bt)]].filter(([a, z]) => z > a);
    for (const c of E.occ) {
      if (c.r <= o.l || c.l >= o.r || (o.el && o.el.contains(c.el))) continue;
      seg = seg.flatMap(([a, z]) => [[a, Math.min(z, c.t)], [Math.max(a, c.b), z]].filter(([x, y]) => y > x));
    }
    return seg.reduce((n, [a, z]) => n + z - a, 0);
  };
  // a line of text, an icon, a field or a bar is never cut (PAD px clear of any edge); a boxed thing (card, bubble, sticker,
  // plan) is either hidden, or whole with CLEAR px to spare, or (a card whose buttons dock at the foot) clearly runs on
  const PAD = { strict: 3, text: 1 }, CLEAR = 6, RUNS_ON = 40;
  const cutHard = (o, E, pass = 'strict') => { const x = { ...o, t: o.t - PAD[pass], b: o.b + PAD[pass] }, v = visLen(x, E); return v > .5 && v < x.b - x.t - .5; };
  const cutSoft = (o, E) => {
    const v = visLen(o, E); if (v <= 1) return false;
    const x = { ...o, t: o.t - CLEAR, b: o.b + CLEAR };
    if (visLen(x, E) >= x.b - x.t - .5) return false;                        // whole, with room around it
    if (o.dock && o.b > E.bt + RUNS_ON) { const y = { ...o, t: o.t - CLEAR, b: o.t + 1 + CLEAR }; return visLen(y, E) < y.b - y.t - .5; }   // docked: its top whole
    return true;
  };
  const keepOk = (E, keepEls) => keepEls.every(k => {
    const r = k.getBoundingClientRect();
    if (inOcc(k)) return r.top - top0 + E.s >= E.tp - .5 && r.bottom - top0 + E.s <= E.bt + .5;
    const o = { t: r.top - top0 + E.s, b: r.bottom - top0 + E.s, l: r.left, r: r.right, el: k };
    return visLen(o, E) >= o.b - o.t - 1;
  });
  // where to start: where the app put it, or an anchor (an element's top at a given y)
  let s0 = S0;
  if (spec.anchor && spec.anchor.sel && spec.anchor.y != null) {
    const a = last(spec.anchor.sel);
    if (a) s0 = Math.round(a.getBoundingClientRect().top - top0 + S0 - spec.anchor.y);
  }
  s0 = Math.min(maxS, Math.max(0, Math.round(s0)));
  const span = spec.span != null ? spec.span : 700, order = [s0];
  for (let d = 1; d <= span; d++) order.push(s0 + d, s0 - d);
  const cands = order.filter(s => s >= 0 && s <= maxS);
  const why = E => ({ hard: hard.filter(o => cutHard(o, E, 'text')).map(o => o.what).slice(0, 4), soft: soft.filter(o => cutSoft(o, E)).map(o => o.what).slice(0, 4) });
  if (spec.scan) {                                       // every scroll that shows the anchor: its height and how clean
    const a = spec.anchor && last(spec.anchor.sel); if (!a) return { scan: [], appY: null };
    const at = a.getBoundingClientRect().top - top0 + S0, res = [];
    for (let s = Math.max(0, Math.floor(at - H)); s <= Math.min(maxS, Math.ceil(at + 60)); s++) {
      const E = edges(s); let v = 0;
      if (keepOk(E, alts[0]) && !hard.some(o => cutHard(o, E, 'text'))) v = !hard.some(o => cutHard(o, E, 'strict')) && !soft.some(o => cutSoft(o, E)) ? 2 : 1;
      res.push([Math.round(at - E.s), v]);
    }
    set(S0);
    return { scan: res, appY: Math.round(at - S0) };
  }
  const hideEls = (spec.hide || []).map(last).filter(Boolean);
  const hidden = E => hideEls.every(h => { const r = h.getBoundingClientRect(); return visLen({ t: r.top - top0 + E.s, b: r.bottom - top0 + E.s, l: r.left, r: r.right, el: h }, E) < .5; });
  let found = null;
  search: for (const hiding of hideEls.length ? [true, false] : [false]) for (let k = 0; k < alts.length; k++) {
    for (const pass of ['strict', 'text']) {
      for (const s of cands) {
        const E = edges(s);
        if (!keepOk(E, alts[k]) || hard.some(o => cutHard(o, E, pass)) || (hiding && !hidden(E))) continue;
        if (pass === 'strict' && soft.some(o => cutSoft(o, E))) continue;
        found = { s: E.s, clean: pass, keep: k, hid: hiding || undefined }; break search;
      }
    }
  }
  if (!found) {                                                   // nothing keeps the frame's subject whole: say why
    const E = edges(s0);
    found = { s: E.s, clean: 'no', cut: why(E), keepOk: keepOk(E, alts[0]) };
  }
  const E = edges(found.s);
  let ay = null;
  if (spec.anchor && spec.anchor.sel) { const a = last(spec.anchor.sel); if (a) ay = Math.round(a.getBoundingClientRect().top - top0); }
  return { ...found, from: s0, appScroll: S0, max: maxS, pinned: document.body.classList.contains('pinned'), edges: { top: Math.round(E.tp - E.s), bottom: Math.round(E.bt - E.s) }, anchorY: ay, residual: found.clean === 'strict' ? null : why(E) };
}

// ── in the page: what's on screen (boxes, timers, stamps, middle dots, loading) ──
function inspect(spec) {
  const vw = innerWidth, vh = innerHeight;
  const pinEl = document.body.classList.contains('pinned') && document.querySelector('.pin-in'), pinB = pinEl ? pinEl.getBoundingClientRect().bottom : null;   // under the pinned request: not seen
  const box = n => { const r = n.getBoundingClientRect(); return { x: +(r.left + r.width / 2).toFixed(1), y: +(r.top + r.height / 2).toFixed(1), left: +r.left.toFixed(1), top: +r.top.toFixed(1), width: +r.width.toFixed(1), height: +r.height.toFixed(1) }; };
  const vis = n => { if (!n || !n.getClientRects().length) return false; if (n.checkVisibility && !n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; const r = n.getBoundingClientRect(); if (pinB != null && r.bottom <= pinB + .5 && !n.closest('.pin') && n.closest('main.grid') && !n.closest('#map')) return false; if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return false; for (let e = n; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return false; } return true; };
  const boxes = {};
  for (const [k, sel] of Object.entries(spec.boxes || {})) { let n = null; try { n = [...document.querySelectorAll(sel)].filter(vis).pop(); } catch (_) {} if (n) boxes[k] = box(n); }
  const texts = sel => [...document.querySelectorAll(sel)].filter(vis).map(n => n.textContent.trim()).filter(Boolean);
  const dots = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = tw.nextNode());) if (/[\u00b7\u2022\u22c5]/.test(t.nodeValue) && t.parentElement && vis(t.parentElement) && !t.parentElement.closest('.sr-only')) dots.push(t.nodeValue.trim().slice(0, 80));
  const imgs = [...document.images].filter(i => !i.complete).length;
  return {
    boxes, timers: texts('.act-time, .plan-time, .ps-time'), planTime: texts('.plan-build .plan-time').pop() || null, stamps: texts('.stamp'), dots,
    loading: imgs + (document.fonts && document.fonts.status !== 'loaded' ? 1 : 0),
    pinned: document.body.classList.contains('pinned'), sheet: !document.querySelector('#map').hidden,
    panel: !document.body.classList.contains('insp-closed'),
  };
}

// ── in the page: the build plan's state, for R9's ticks ──
function planState() {
  const p = [...document.querySelectorAll('.plan-build')].pop(); if (!p) return null;
  return [...p.querySelectorAll('.ps')].map(r => r.className.replace('ps ', '') + ':' + r.querySelector('.ps-label').textContent).join('|');
}

function get(url) { return new Promise(res => { const rq = http.get(url, r => { r.resume(); res(r.statusCode); }); rq.on('error', () => res(0)); rq.setTimeout(1000, () => { rq.destroy(); res(0); }); }); }
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return ''; } };

async function capture(browser, size, onlyR, frames) {
  const page = await browser.newPage();
  await page.setViewport(SIZES[size].vp);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setRequestInterception(true);
  page.on('request', rq => {
    const u = new URL(rq.url());
    if (u.pathname === FIXTURE) return rq.respond({ status: 200, contentType: 'application/json', body: fs.readFileSync(FILM_RUN) });
    if (u.pathname === EMPTY) return rq.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ state_before: { systems: [] }, events: [] }) });
    rq.continue();
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const F = (fn, ...a) => page.evaluate((fn, a) => window.barnabyFilm[fn](...a), fn, a);
  let loaded = null;
  const load = async fixture => {
    if (loaded === fixture) return;
    await page.goto(`${APP}?mock=1&film&${SIZES[size].query}&theme=light${fixture === RUN ? '' : '&fixture=' + fixture}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.barnabyFilm && window.barnabyFilm.ready, { timeout: 15000 });
    if (!(await page.evaluate(() => window.barnabyFilm.ready))) throw new Error('the fixture did not load: ' + fixture);
    loaded = fixture;
  };
  await load(RUN);                                  // R1 from the canonical run; the rest from the film's words
  const shots0 = shotList(await F('events')).filter(st => st.R === 'R1');
  await load(FIXTURE);
  const E = await F('events');
  const shots = shots0.concat(shotList(E).filter(st => st.R !== 'R1'));
  const anchors = {};
  const dir = path.join(OUT, size); fs.mkdirSync(dir, { recursive: true });
  let count = {}, last = null;

  // put the page in a shot's state: the canon clock, the seek, the live timers, the panel and the sheet
  const applyState = async (st, extra, rec) => {
    const c = CANON[st.R];
    if (!st.same || extra.seek) {
      await F('release');
      await F('clock', c.clock); await F('today', c.today); await F('timer', ''); await F('panel', false); await F('sheet', false);
      const target = extra.seek !== undefined ? extra.seek : st.seek;
      if (target !== null) await F('seek', target, st.open ? { open: st.open } : {});
      rec.seek = target;
      await F('clock', c.clock); await F('today', c.today);
    } else rec.seek = last && last.seek;
    const el = extra.elapsed != null ? extra.elapsed : st.elapsed;
    if (el != null) { await F('elapsed', el); rec.elapsed = el; rec.calls.push(`elapsed(${el})`); }
    const tm = extra.timer != null ? extra.timer : st.timer;
    await F('timer', tm || ''); if (tm) { rec.timer = tm; rec.calls.push(`timer('${tm}')`); }
    await F('phase', 0);
    if (!st.same || st.panel != null || st.sheet != null) {
      await F('panel', !!st.panel); if (st.panel) rec.calls.push('panel(true)');
      if (!!st.sheet !== (await page.evaluate(() => !document.querySelector('#map').hidden))) await F('sheet', !!st.sheet);
      if (st.sheet) rec.calls.push('sheet(true)');
    }
  };

  const shoot = async (st, extra = {}) => {
    const c = CANON[st.R];
    const rec = { R: st.R, size, fixture: (st.fixture || FIXTURE) === FIXTURE ? 'video/v2/film/assets/film-run.json' : st.fixture === RUN ? RUN.slice(1) : 'empty run (no system)', state: st.name + (extra.suffix || ''), film: c.film, day: c.day, time: c.time || c.clock, clock: c.clock, today: c.today, ...extra.rec, calls: [] };
    await applyState(st, extra, rec);
    if (st.sheetTo) {                                   // scroll the sheet (not in the film API) to a section, cleanly
      const at = await page.evaluate(sel => {
        const m = document.querySelector('#map'), hit = [...m.querySelectorAll(sel)].pop();
        if (!hit) return null;
        const head = m.querySelector('.panel-head'), hh = head ? head.getBoundingClientRect().height : 0;
        m.scrollTop = Math.max(0, hit.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - hh - 16);
        return m.scrollTop;
      }, st.sheetTo);
      if (at == null) rec.note = `${st.sheetTo} not found in the sheet`;
      else { rec.sheetScroll = await page.evaluate(cleanScroll, { scroller: '#map', keep: [st.sheetTo], span: 120 }); rec.calls.push(`#map.scrollTop = ${rec.sheetScroll.s}`); }
    }
    // the column's scroll: cleaned on a new state; hover, press, focus and typing keep the frame's scroll
    const covered = st.sheet && await page.evaluate(() => { const m = document.querySelector('#map').getBoundingClientRect(), c = document.querySelector('main.grid').getBoundingClientRect(); return m.left <= c.left + 1 && m.right >= c.right - 1; });
    if (covered) { rec.scroll = { clean: 'covered', note: 'the sheet covers the column' }; rec.clean = 'covered'; }
    else if (!st.same) {
      // an anchored sequence (R9's plan) holds its anchor at the one height that is clean in all its frames
      const ay = st.anchor ? anchorAt[st.anchor + '/' + rec.state] : undefined;
      const anchor = st.anchor ? { sel: ANCHOR_SEL, y: ay != null ? ay : null } : null;
      rec.scroll = await page.evaluate(cleanScroll, { keep: st.keep, keepAlt: st.keepAlt, hide: st.hide, anchor, span: anchor && anchor.y != null ? 0 : undefined });
      if (st.anchor) { rec.anchorY = rec.scroll.anchorY; rec.anchorTarget = anchors[st.anchor]; }
      rec.clean = rec.scroll.clean;
    } else { rec.scroll = last && last.scroll; rec.clean = last && last.clean; }
    if (st.sheet) {                                     // the sheet stays where it is (its top, or the section): checked only
      rec.sheetCheck = await page.evaluate(cleanScroll, { scroller: '#map', span: 0 });
      rec.sheetClean = rec.sheetCheck.clean;
    }
    if (st.focus) { await page.focus(st.focus); rec.calls.push(`focus ${st.focus}`); }
    if (st.type) { await F('type', st.type[0], st.type[1]); rec.calls.push(`type('${st.type[0]}', '${st.type[1]}')`); rec.typed = st.type[1]; }
    const hb = st.hover || st.press;
    if (hb) {
      const fn = st.hover ? 'hover' : 'press';
      rec.button = await (hb.card ? F(fn, hb.target, { card: hb.card }) : F(fn, hb.target));
      rec.calls.push(`${fn}('${hb.target}'${hb.card ? `, {card: '${hb.card}'}` : ''})`);
      rec.buttonName = await page.evaluate((t, c) => { const s = c ? document.getElementById('card-' + c) : document; const n = s && s.querySelector(t); return n ? n.textContent.trim() : null; }, hb.target, hb.card || null);
      if (!rec.button) rec.note = (rec.note ? rec.note + '; ' : '') + `button not found: ${hb.target}`;
    }
    await F('done'); await sleep(40);
    Object.assign(rec, await page.evaluate(inspect, { boxes: { ...(st.boxes || {}), pin: 'body.pinned .pin-in' } }));
    if (rec.boxes && !rec.pinned) delete rec.boxes.pin;
    if (st.note && !rec.note) rec.note = st.note;
    count[st.R] = (count[st.R] || 0) + 1;
    const file = `${st.R.replace(/^R(\d)$/, 'R0$1')}_${String(count[st.R]).padStart(2, '0')}_${rec.state}.png`;
    await page.screenshot({ path: path.join(dir, file) });
    rec.file = `${size}/${file}`;
    if (rec.button) rec.buttonPx = scaleBox(rec.button, SIZES[size].vp.deviceScaleFactor);
    frames.push(rec); last = rec;
    const flag = [rec.clean !== 'strict' ? `clean=${rec.clean}` : '', rec.sheetClean && rec.sheetClean !== 'strict' ? `sheet=${rec.sheetClean}` : '', rec.dots.length ? `dots=${rec.dots.length}` : '', rec.loading ? 'LOADING' : ''].filter(Boolean).join(' ');
    console.log(`  ${rec.file}${flag ? '   ' + flag : ''}`);
  };

  // R9's ticks: one frame per state of the plan's steps (the last event of each state, so its notes are complete);
  // each at the run's own elapsed time: the moment of the state's last event, a second or so on where the run stayed in
  // that state longer (so a step that has just begun doesn't read 0:00), never past the next state
  const tickCache = new Map();
  const frameExtras = async st => {
    if (!st.ticks) return [{}];
    if (tickCache.has(st)) return tickCache.get(st);
    const groups = [];
    for (let i = st.ticks.from; i <= st.ticks.to; i++) {
      await F('seek', { index: i });
      const sig = await page.evaluate(planState);
      if (groups.length && groups[groups.length - 1].sig === sig) groups[groups.length - 1].i = i; else groups.push({ sig, i });
    }
    const out = groups.map((g, k) => {
      const t = E[g.i].ts - st.ticks.t0, next = E[g.i + 1] ? E[g.i + 1].ts - st.ticks.t0 : t;
      const at = next - t > 1.2 ? t + Math.min(1.5, (next - t) / 2) : t;   // seconds since the build started, as the run had them
      return { suffix: '_' + (k + 1), seek: { index: g.i }, elapsed: +at.toFixed(2),
        rec: { tick: k + 1, ticks: groups.length, runSeconds: +at.toFixed(1), planTimer: mmss(at), event: E[g.i].type } };
    });
    tickCache.set(st, out);
    return out;
  };
  // an anchored group (R9's plan): hold the plan's top still. Every frame of the group is scanned for the heights of
  // the plan's top that leave it clean; the target is the height that is clean in every frame (or, where frames differ
  // below the fold, the one each frame can come nearest), as high as possible so the most steps show. Each frame then
  // sits at its clean height nearest the target; the manifest's `anchorY` says where the plan's top is.
  const anchorAt = {};
  const scanAnchor = async (name, group) => {
    const maps = [];
    for (const st of group) for (const ex of await frameExtras(st)) {
      await applyState(st, ex, { calls: [] });
      const r = await page.evaluate(cleanScroll, { keep: st.keep, keepAlt: st.keepAlt, anchor: { sel: ANCHOR_SEL, y: null }, scan: true });
      const m = new Map(); for (const [y, v] of r.scan) if (!m.has(y) || m.get(y) < v) m.set(y, v);
      maps.push({ key: st.name + (ex.suffix || ''), m });
    }
    if (process.env.ANCHOR_DEBUG) for (const f of maps) {     // the clean heights of each frame, as ranges
      const ys = [...f.m].filter(([, v]) => v >= 1).map(([y]) => y).sort((a, b) => a - b), rs = [];
      for (const y of ys) { const r = rs[rs.length - 1]; if (r && y === r[1] + 1) r[1] = y; else rs.push([y, y]); }
      console.log(`    ${f.key}: ${rs.map(([a, b]) => a === b ? a : `${a}-${b}`).join(' ')}`);
    }
    const near = (m, y) => { let best = null; for (const [y2, v] of m) if (v >= 1 && (!best || Math.abs(y2 - y) < Math.abs(best[0] - y) || (Math.abs(y2 - y) === Math.abs(best[0] - y) && v > best[1]))) best = [y2, v]; return best; };
    let target = null;
    for (const y of (maps[0] ? maps[0].m.keys() : [])) {
      if (y < 0) continue;
      const hits = maps.map(f => near(f.m, y)); if (hits.some(h => !h)) continue;
      const J = Math.max(...hits.map(h => Math.abs(h[0] - y)));
      const cost = y + 12 * J - (hits.every(h => h[1] === 2) ? 20 : 0);
      if (!target || cost < target.cost) target = { y, J, cost, hits };
    }
    if (!target) { console.log(`  anchor ${name}: no height is clean in every frame; each frame is cleaned on its own`); return; }
    maps.forEach((f, k) => { anchorAt[name + '/' + f.key] = target.hits[k][0]; });
    anchors[name] = target.y;
    console.log(`  anchor ${name}: the plan's top at ${target.y} px${target.J ? `, each frame within ${target.J} px of it` : ' in every frame'} (${target.hits.every(h => h[1] === 2) ? 'strict' : 'text'})`);
  };

  for (const st of shots) {
    if (onlyR && !onlyR.includes(st.R)) continue;
    if (st.sizes && !st.sizes.includes(size)) continue;
    await load(st.fixture || FIXTURE);
    if (st.anchor && !(st.anchor in anchors)) await scanAnchor(st.anchor, shots.filter(x => x.anchor === st.anchor && (!x.sizes || x.sizes.includes(size))));
    for (const ex of await frameExtras(st)) await shoot(st, ex);
  }
  await F('release');
  await page.close();
  if (errors.length) console.log('  page errors:', [...new Set(errors)].join(' | '));
  return E;
}
const notClean = f => !['strict', 'covered'].includes(f.clean) || (f.sheetClean && f.sheetClean !== 'strict');
const scaleBox = (b, k) => Object.fromEntries(Object.entries(b).map(([n, v]) => [n, +(v * k).toFixed(1)]));

// ── the contact sheet: every frame, grouped by screen and size, labelled ──
async function sheet(browser, manifest) {
  const page = await browser.newPage();
  await page.setViewport({ width: 2400, height: 1000, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const groups = {};
  for (const f of manifest.frames) (groups[`${f.R} ${f.size}`] = groups[`${f.R} ${f.size}`] || []).push(f);
  const keyOrder = k => { const [r, s] = k.split(' '); return +r.slice(1) * 2 + (s === 'full' ? 1 : 0); };
  let html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:18px 20px;background:#26231f;color:#eee;font:14px/1.3 Segoe UI,sans-serif}
    h1{font-size:22px;margin:0 0 6px}p.sub{margin:0 0 14px;color:#bbb}h2{font-size:17px;margin:16px 0 6px;color:#f0cf8f}.g{display:flex;flex-wrap:wrap;gap:8px}
    figure{margin:0;background:#111;padding:4px;border-radius:4px}figure img{display:block;height:200px}figcaption{width:0;min-width:100%;font-size:12px;color:#ccc;padding-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    figure.warn{outline:2px solid #e06c4c}</style>
    <h1>Barnaby, the real app for film v3: ${manifest.frames.length} frames</h1><p class="sub">${esc(manifest.generated)}, ui ${esc(manifest.ui.commit)}${manifest.ui.dirty ? ' (ui/ has local changes)' : ''}, fixtures ${esc(manifest.fixtures ? manifest.fixtures.film.path + ' (R2-R12), ' + manifest.fixtures.run.path + ' (R1)' : '')}, red outline: a scroll that is not fully clean, a middle dot, or something loading</p>`;
  for (const k of Object.keys(groups).sort((a, b) => keyOrder(a) - keyOrder(b))) {
    const fs0 = groups[k], c = CANON[k.split(' ')[0]];
    html += `<h2>${esc(k)}, film ${esc(c.film)}, ${esc(c.day)} ${esc(c.time || c.clock)}, ${fs0.length} frames</h2><div class="g">`;
    for (const f of fs0) {
      const warn = notClean(f) || f.dots.length || f.loading;
      html += `<figure class="${warn ? 'warn' : ''}"><img src="/capture/img/${esc(f.file)}"><figcaption>${esc(path.basename(f.file, '.png'))}${f.timer ? ' ' + esc(f.timer) : ''}</figcaption></figure>`;
    }
    html += '</div>';
  }
  page.on('request', rq => {
    const u = new URL(rq.url());
    if (u.pathname === '/capture/sheet.html') return rq.respond({ status: 200, contentType: 'text/html', body: html });
    if (u.pathname.startsWith('/capture/img/')) {
      const p = path.join(OUT, decodeURIComponent(u.pathname.slice('/capture/img/'.length)));
      return rq.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(p) });
    }
    rq.continue();
  });
  await page.goto(APP + 'capture/sheet.html', { waitUntil: 'networkidle0' });
  await page.evaluate(async () => { await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
  await page.screenshot({ path: path.join(OUT, '_sheet.jpg'), type: 'jpeg', quality: 86, fullPage: true });
  await page.close();
}

(async () => {
  const onlyR = arg('only') ? String(arg('only')).split(',').map(s => s.trim().toUpperCase()) : null;
  const sizes = arg('size') ? [String(arg('size'))] : Object.keys(SIZES);
  const sheetOnly = !!arg('sheet');
  if (await get(APP)) throw new Error(`something is already on :${PORT}; not starting another server`);
  if (!sheetOnly) execFileSync(process.execPath, [path.join(HERE, 'film_fixture.js'), '--check'], { stdio: 'inherit' });   // film-run.json is current
  fs.mkdirSync(OUT, { recursive: true });
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'barnaby-film-'));
  const srv = spawn(path.join(ROOT, '.venv/Scripts/python.exe'), ['-m', 'barnaby', 'serve'], { cwd: ROOT, env: { ...process.env, BARNABY_STATE: state, BARNABY_PORT: String(PORT) }, stdio: 'ignore', windowsHide: true });
  console.log('barnaby serve: pid', srv.pid, 'on', PORT, 'state', state);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--deny-permission-prompts'] });
  try {
    let up = 0;
    for (let i = 0; i < 120 && !up; i++) { up = await get(APP); if (!up) await sleep(300); }
    if (!up) throw new Error('barnaby serve did not come up');
    const mpath = path.join(OUT, 'manifest.json');
    const prev = fs.existsSync(mpath) ? JSON.parse(fs.readFileSync(mpath, 'utf8')) : null;
    let manifest;
    if (sheetOnly) {
      if (!prev) throw new Error('no manifest yet');
      manifest = prev;
    } else {
      const frames = [];
      for (const size of sizes) { console.log(`${size}: ?mock=1&film&${SIZES[size].query}&theme=light`); await capture(browser, size, onlyR, frames); }
      // a partial run (--only, --size) keeps the last run's frames for what it didn't capture; stale files go
      const redone = f => (!onlyR || onlyR.includes(f.R)) && sizes.includes(f.size);
      const kept = prev && (onlyR || sizes.length < Object.keys(SIZES).length) ? prev.frames.filter(f => !redone(f)) : [];
      for (const s of sizes) for (const f of fs.readdirSync(path.join(OUT, s))) {
        const R = 'R' + (+(/^R(\d+)_/.exec(f) || [0, 0])[1]);
        if ((!onlyR || onlyR.includes(R)) && !frames.some(g => g.file === `${s}/${f}`)) fs.rmSync(path.join(OUT, s, f));
      }
      kept.forEach(f => { if (!f.fixture) f.fixture = f.R === 'R13' ? 'empty run (no system)' : RUN.slice(1); });
      const all = kept.concat(frames).sort((a, b) => (+a.R.slice(1) - +b.R.slice(1)) || a.size.localeCompare(b.size) || a.file.localeCompare(b.file));
      const fx = fs.readFileSync(path.join(ROOT, RUN)), ff = fs.readFileSync(FILM_RUN);
      const sum = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 12);
      manifest = {
        about: 'The real Barnaby app for film v3 (PLAN.md section 4), from its film mode. Boxes are CSS px of the viewport (x, y = centre); image px = CSS px x scale (buttonPx is given). No cursor is drawn in the frames: draw it at `button`.',
        generated: new Date().toISOString(), script: 'video/v2/film/capture_app.js',
        ui: { commit: git('rev-parse', '--short', 'HEAD'), dirty: !!git('status', '--porcelain', '--', 'ui') },
        fixtures: {
          run: { path: RUN.slice(1), sha1: sum(fx), events: JSON.parse(fx).events.length, used: 'R1' },
          film: { path: 'video/v2/film/assets/film-run.json', sha1: sum(ff), events: JSON.parse(ff).events.length, used: 'R2-R12', made_by: 'video/v2/film/film_fixture.js',
            note: 'the run with the film\'s words in the thread; cards, facts, figures, plan steps, receipts, stickers and timestamps are the run\'s' },
          empty: { used: 'R13', note: 'no system: Theo\'s new Barnaby' },
        },
        timers: 'live timers are the run\'s own: elapsed() puts the frame at a moment of the run (ticks: runSeconds, planTimer); no timer() overrides',
        sizes: Object.fromEntries(Object.entries(SIZES).map(([k, v]) => [k, { query: `?mock=1&film&${v.query}&theme=light`, css: [v.vp.width, v.vp.height], scale: v.vp.deviceScaleFactor, px: [v.vp.width * v.vp.deviceScaleFactor, v.vp.height * v.vp.deviceScaleFactor] }])),
        canon: CANON,
        frames: all,
      };
      fs.writeFileSync(mpath, JSON.stringify(manifest, null, 1));
    }
    await sheet(browser, manifest);
    // the summary
    const by = {};
    for (const f of manifest.frames) { const k = `${f.R}`; by[k] = by[k] || { compact: 0, full: 0 }; by[k][f.size]++; }
    console.log('\nframes:', manifest.frames.length, JSON.stringify(by));
    const bad = manifest.frames.filter(notClean);
    if (bad.length) { console.log('not fully clean (strict = nothing cut; text = every line whole, a box runs off an edge):'); for (const f of bad) console.log(`  ${f.file}: column ${f.clean} ${JSON.stringify(f.scroll && (f.scroll.residual || f.scroll.cut) || '')}${f.sheetClean ? ` sheet ${f.sheetClean} ${JSON.stringify(f.sheetCheck.residual || f.sheetCheck.cut || '')}` : ''}`); }
    const dots = manifest.frames.filter(f => f.dots.length);
    if (dots.length) { console.log('middle dots in visible text:'); for (const f of dots) console.log(`  ${f.file}: ${f.dots.join(' | ')}`); }
    const loading = manifest.frames.filter(f => f.loading);
    if (loading.length) console.log('still loading:', loading.map(f => f.file).join(', '));
    console.log('sheet:', path.join(OUT, '_sheet.jpg'));
  } finally {
    await browser.close();
    try { execFileSync('taskkill', ['/PID', String(srv.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (e) { srv.kill(); }
    await sleep(800);
    console.log('stopped barnaby serve;', (await get(APP)) ? 'STILL ANSWERING' : `:${PORT} closed`);
    fs.rmSync(state, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
