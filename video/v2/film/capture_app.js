/* v5 (FIX_PLAN rule 12, V5_PLAN): `--track` captures the real app as 24 fps tracks on the clock (cues.json: marks,
 * voice, talk, keys), for the engine's appTrack(set): assets/realapp_v4/track/<set>/manifest.json. The sets, their
 * stretches and states are in trackPlan() below (r0, r0slot, s3, s4, s5, r9, r10, r11, r12, r13; every compact one
 * with the app's top bar); every time comes from the clock, so a re-lay needs only a re-run. No backend: a static server in this
 * process. The v3 notes follow; `--stills` keeps that mode, writing to assets/realapp_v4/stills (never realapp_v3).
 * The ad (video/ad/AD_PLAN.md): `--track[=hook,...] --cues=video/ad/cues.json` captures the ad's sets (adPlan: hook,
 * greet, ask, unlock, compose, build, build2) on the ad's clock, from the ad's fixture (video/ad/assets/ad-run.json,
 * video/ad/ad_fixture.js; --fixture=<file> another) into video/ad/assets/realapp/track/<set>/ (--out=<dir> another);
 * the engine plays them with appTrack(set, {root: '../../ad/assets/realapp/track'}). `--track --dry[=<file>]` computes
 * every frame's state without a browser and hashes each set (with a file: writes it, or compares with it), the proof
 * that a change here leaves the captures as they were.
 * Concept D (video/ad/d/SCRIPT.md): `--track[=summon,...,pages] --cues=video/ad/d/cues.json` captures D's sets (dPlan:
 * summon, ask, unlock, compose, build, proof, tue, post; and pages, Theo's 2009 pages as stills) on D's clock, from D's
 * fixture (video/ad/d/assets/d-run.json, video/ad/d/d_fixture.js), the app full-frame (?present, 1280x720 CSS) at each
 * set's own scale (its manifest's zoom), into video/ad/d/assets/realapp/track/<set>/ (pages: video/ad/d/assets/realapp/pages/).
 *
 * The REAL Barnaby app for film v3: the key beats R1-R13 of .demo/review/film_v3/PLAN.md section 4, as stills and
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
const OUT = path.join(HERE, 'assets', 'realapp_v4', 'stills');   // v3's frames (realapp_v3) are never written
const PORT = 8730, APP = `http://127.0.0.1:${PORT}/`;
const RUN = '/ui/fixtures/demo-run.json';          // the canonical real run (R1)
const FIXTURE = '/capture/film-run.json';          // served by this script from assets/film-run.json: the same run with
                                                   // the film's words in the thread (film_fixture.js); R2-R12
const FILM_RUN = path.join(HERE, 'assets', 'film-run.json');
const EMPTY = '/capture/empty-run.json';          // served by this script: a run with no system (Theo's new Barnaby)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const arg = k => { const a = process.argv.find(x => x.startsWith(`--${k}`)); return a ? (a.split('=')[1] || true) : null; };

const SIZES = {
  compact: { query: 'present=compact', vp: { width: 460, height: 578, deviceScaleFactor: 3 } },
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
  const vis = n => { if (!n || !n.getClientRects().length || n.closest('.col-leaving')) return false; if (n.checkVisibility && !n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; const r = n.getBoundingClientRect(); if (pinB != null && r.bottom <= pinB + .5 && !n.closest('.pin') && n.closest('main.grid') && !n.closest('#map')) return false; if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) return false; for (let e = n; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return false; } return true; };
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

async function stills() {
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
}

// ════════════════════════════════════ v5: the real app as 24 fps tracks (FIX_PLAN rule 12, V5_PLAN) ═══════════════════
// node video/v2/film/capture_app.js --track[=r0,s3,...] [--sheet-only]
// Each set is the app as the film shows it over stretches of the clock (video/v2/cues.json: marks, voice, talk, keys).
// Every frame's state is a function of film time t and nothing else, so a re-laid clock needs only a re-run:
//   the moment of the run (seek), the live timers (elapsed), his working mark, the level bars and the plan's spinner
//   (phase = t), each held line (cues.talk: Hold to talk pressed with the mouse, hovered 0.3 s before, or Space held;
//   "Listening..." from the press; the words heard growing in the composer on the voice's word times, words.json; at
//   the release the words settle; at bubble<n> the bubble lands, the words leave), each letter typed at its own time
//   (cues.keys through lib/keys.js: typedFields, the same schedule the sounds and the engine's lint use; the focus
//   moves on Tab), hover and a 0.12 s press at each click mark, a new bubble's or card's rise and the column's glide
//   (arrive), eased scrolls and the sheet's fade (the app's film API), New conversation and its split.
// A frame is written whenever anything moves (barnabyFilm.moving()) or anything changes; otherwise the engine holds the
// frame before (appTrack in shots.js shows the last frame at or before a film time).
// v5 polish: Hold to talk shows hovered wherever the scene's hand rests on it between lines (each set's `rest`, from the
// same marks as the pointer's path); the words keep their times through the release, so the composer's growth runs on;
// a frame's `scroll` is the app's exact one (the column's items carry the sub-pixel rest); a new moment of the run while
// the column still glides to the same place carries the glide on; what an arrival replaced is placed by the frame
// before's own scroll (arrive's `last`) and never gives a box.
// Writes assets/realapp_v4/track/<set>/{f<frame>.png, manifest.json, _sheet.jpg}. One static server (127.0.0.1, this
// process, stopped after), one headless Chrome; no backend (the replay is the app's own mock mode).
let TRACK_OUT = path.join(HERE, 'assets', 'realapp_v4', 'track');   // the plan's own (the ad's: video/ad/assets/realapp/track), or --out=
const FPS = 24;
const SETTLED = 10;                                 // seconds: an arrival this old is long done (set.settle)
const TSIZE = { compact: { width: 460, height: 578, deviceScaleFactor: 3 }, max: { width: 1280, height: 657, deviceScaleFactor: 2 } };
// every compact set has the app's top bar (the lead, 27 Nov: the window doesn't change overnight)
const COMPACT_Q = theme => `present=compact&top=1&theme=${theme}`;
const LISBON = '/capture/lisbon-run.json';          // Lisbon: Theo's new Barnaby and his Quorum (composed: see lisbonRun)
const AD_FIXTURE = '/capture/ad-run.json';         // the ad: video/ad/assets/ad-run.json (video/ad/ad_fixture.js), or --fixture=
// the boxes every frame names where they exist (the scenes aim the pointer at them): the last visible match, CSS px
const TBOXES = {
  talk: '#talk', bell: '.act.live .act-line .bmark.work, .msg.pending .act-line .bmark.work, .plan.live .plan-head > .bmark',
  live: '.act.live .act-line, .msg.pending .act-line, .plan.live .plan-head', plan: '.plan', plan_mark: '.plan .plan-head > .bmark',
  card: '.card.choice', primary: '.card.choice .actions .primary', secondary: '.card.choice .actions .secondary',
  receipt: '.receipt, .msg.decision.kept', bubble: '.msg.user', say: '.msg.barnaby:not(.pending):not(.intro)', sticker: '.sticker',
  theme: '.icon-btn.theme', whatcan: '#toggle-map', newconv: '.icon-btn.newconv', whatcan_panel: '.imore', panel: '#inspector',
  changes: '#inspector .irow.change', connect: '.connect-first', connect_panel: '.iconnect', connect_submit: '#connect-form button[type="submit"]',
  field_name: '#connect-form [name="name"]', field_repo: '#connect-form [name="repo"]', field_url: '#connect-form [name="base_url"]',
  progress: '#connect-form .cprog', heard: '.input .heard', sheet: '#map', close_sheet: '#close-map', chip: '.sys-chip',
  welcome: '.msg.intro > .bmark', column: 'main.grid',
};
const PRESS_SEL = { talk: '#talk', connect: '.connect-first', connect_submit: '#connect-form button[type="submit"]', theme: '.icon-btn.theme',
  whatcan: '#toggle-map', newconv: '.icon-btn.newconv' };
// the canon times printed on receipts and kept lines (by card) and on Changes (CONTINUITY.md, D6)
const STAMPS = { a1: '08:55', a2: '08:56', a3: '14:20', a4: '14:20', a5: '14:20', a6: '14:20', a7: '14:20', a8: '14:20', a9: '14:20', a10: '14:20',
  a11: '14:20', a12: '14:20', a13: '16:16', a14: '16:21', a15: '16:21', a16: '16:21' };
const CHANGES_TUE = { 'connect:shop': 'Thu 21:47', a1: 'Mon 08:55', a3: 'Mon 14:20', a11: 'Mon 14:20', a13: 'Mon 16:16', a14: 'Mon 16:21' };

// Lisbon (r13): there is no recorded run of Theo connecting Quorum, so the replay is composed, and only from what the
// film already shows: the real Synapse scan of Quorum (look/lisbon-pc/endpoints.js: 13 endpoints, their methods), his
// terminal's own log of this connection beside the app (look/lisbon-pc/content.js: 6 of the 7 read-only exposed, the two
// builds 0.51 s and 0.38 s), and the film's words (lines 45 to 49: Theo's two held lines as his bubbles). The server's
// start (1.81 s) is assumed, so the card is still at work when his world opens out of it (the connect + 2.5 s). No tool
// calls, no cards, no other figures.
function lisbonRun(cues) {
  const src = fs.readFileSync(path.join(VIDEO, 'v2', 'look', 'lisbon-pc', 'endpoints.js'), 'utf8');
  const scans = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1)), q = scans.quorum;
  if (!q || q.count !== 13) throw new Error('endpoints.js has no 13-endpoint Quorum scan');
  const eps = q.endpoints.map(e => ({ key: `${e.m} ${e.p}`, tool: e.tool, method: e.m, path: e.p, description: '', read_only: e.m === 'GET' }));
  const exposed = eps.filter(e => e.read_only).slice(0, 6).map(e => e.key);           // as the terminal's starterOf
  const sys = { name: 'quorum', title: 'quorum', repo: '/home/theo/crew/quorum', base_url: 'http://localhost:8001', currency: '', running: true,
    exposed, denied: [], skills: [], endpoints: eps.map(e => ({ ...e, exposed: exposed.includes(e.key), denied: false })) };
  const line = n => cues.voice[n - 1].text, t0 = 1795770000, ev = (type, dt, data) => ({ type, ts: +(t0 + dt).toFixed(3), data });
  const events = [
    ev('system.connecting', 0, { system: 'quorum', title: 'quorum', repo: sys.repo }),
    ev('system.started', 1.81, { system: 'quorum', base_url: sys.base_url, pid: 0 }),
    ev('synapse.run', 1.81, { system: 'quorum', args: ['build', '--auto', '--local', '--all-endpoints'] }),
    ev('synapse.built', 2.32, { system: 'quorum', seconds: 0.51, exposed: 13, discovered: 13 }),
    ev('synapse.run', 2.32, { system: 'quorum', args: ['build', '--auto', '--local', '--endpoints', exposed.join(',')] }),
    ev('synapse.built', 2.70, { system: 'quorum', seconds: 0.38, exposed: 6, discovered: 13 }),
    ev('system.connected', 2.70, { system: 'quorum', title: 'quorum', discovered: 13, exposed, read_only: eps.filter(e => e.read_only).length, seconds: 0.38 }),
    ev('say', 9.0, { turn: 1, text: line(45), final: true, film_line: 45 }), ev('turn.end', 13.6, { turn: 1 }),
    ev('turn.start', 15.0, { turn: 2, text: line(46), via: 'voice', film_line: 46 }), ev('say', 17.0, { turn: 2, text: line(47), final: true, film_line: 47 }), ev('turn.end', 17.6, { turn: 2 }),
    ev('turn.start', 20.0, { turn: 3, text: line(48), via: 'voice', film_line: 48 }), ev('say', 23.3, { turn: 3, text: line(49), final: true, film_line: 49 }), ev('turn.end', 27.7, { turn: 3 }),
  ].map((e, i) => ({ id: i + 1, ...e }));
  return { state_before: { systems: [sys] }, events, film: { composed: 'capture_app.js lisbonRun(): the real Quorum scan (look/lisbon-pc/endpoints.js), the terminal log beside it (content.js), the film\'s lines 45-49; the server start 1.81 s assumed' } };
}

// the helpers every set plan is made of (the film's and the ad's): the clock's marks and lines, each held line's talk
// beat, the run's moments found by their words (finder(events)), hovers and presses at the clock's clicks.
// o.adLines: a line number is the ad's (cues.voice[].ad_line), not its place in cues.voice.
function planKit(cues, WORDS, o = {}) {
  const K = require(path.join(HERE, 'lib', 'keys.js')).load(cues);
  const M = k => { const v = cues.marks[k]; if (v == null) throw new Error('no mark ' + k); return v; };
  const VO = n => { const v = o.adLines ? cues.voice.find(x => x.ad_line === n) : cues.voice[n - 1]; if (!v) throw new Error('no line ' + n); return v; };
  const on = n => VO(n).speech[0], off = n => VO(n).speech[1];
  const scene = n => cues.scenes.find(x => x.id === n);
  const norm = x => String(x || '').replace(/[—–]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').trim().toLowerCase();
  // a run (the film's film-run.json, Lisbon's, the ad's ad-run.json): each line's event found by its words (a
  // re-numbered SRT changes nothing)
  const finder = E => {
    const at = (type, n, from = 0) => {
      const want = norm(VO(n).text);
      const i = E.findIndex((e, k) => k >= from && e.type === type && e.data && e.data.text && (norm(e.data.text) === want || (type === 'turn.start' && want.endsWith(' ' + norm(e.data.text)))));
      if (i < 0) throw new Error(`the fixture has no ${type} for line ${n}`); return i;
    };
    const after = (i, type) => { for (let k = i + 1; k < E.length; k++) if (E[k].type === type) return k; throw new Error(`no ${type} after ${i}`); };
    const first = type => { const i = E.findIndex(e => e.type === type); if (i < 0) throw new Error('no ' + type); return i; };
    const asked = id => { const i = E.findIndex(e => e.type === 'approval.requested' && e.data.id === id); if (i < 0) throw new Error(id); return i; };
    return { E, ts: n => at('turn.start', n), say: n => at('say', n), after, first, asked, runT: (i, i0) => E[i].ts - E[i0].ts };
  };
  // the last event of a stretch the run had reached `run0 + (t - filmT0)` seconds in (its own clock, at 1x)
  const byRun = (R, i0, i1, filmT0, run0 = 0) => t => { let k = i0; for (let i = i0; i <= i1; i++) if (R.runT(i, i0) <= run0 + (t - filmT0) + 1e-6) k = i; return { index: k }; };
  // a held line (cues.talk): its text as its bubble (the fixture's turn.start, else the line), its word times
  const TALK = new Map(cues.talk.map(x => [x.line, x]));
  const talkOf = (R, n) => {
    const x = TALK.get(n); if (!x) throw new Error('no talk beat for line ' + n);
    let text = VO(n).text; try { text = R.E[R.ts(n)].data.text; } catch (_) { /* a spoken yes: no bubble of its own */ }
    return { ...x, text, words: WORDS[String(n).padStart(2, '0')] || null, vt: VO(n).t };
  };
  // the talk overlay: hovered (the mouse) 0.3 s before the press; held from the press to the release (Listening, the
  // words growing, the composer growing a line as they wrap); released to the bubble (the words settled); the bubble's
  // own seek is in the set's moments. rest: the stretches where the hand rests on the button between its lines (the
  // scene's pointer path, from the same marks: it arrives, holds, and stays until it sets off for the next thing),
  // shown hovered (the app's film-hover, no press)
  const tk = { box: 'talk', sel: '#talk' };
  const talkAt = (t, beats, rest = []) => {
    let o = {};
    for (const b of beats) {
      if (b.how === 'mouse' && t >= b.press - .3 && t < b.press) { o = { hover: tk }; break; }
      if (t >= b.press && t < b.release) { o = { listen: true, interim: { text: b.text, words: b.words, t: +(t - b.vt).toFixed(4) }, ...(b.how === 'mouse' ? { hover: tk, press: tk } : {}) }; break; }
      if (t >= b.release && t < b.bubble) { o = { listen: false, interim: { text: b.text, words: b.words, t: +(t - b.vt).toFixed(4), final: true } }; break; }
    }
    if (!o.hover && rest.some(([a, z]) => t >= a - 1e-9 && t < z - 1e-9)) o.hover = tk;
    return o;
  };
  // a hand's trip (the pointer's travelFor: 0.6 s plus the distance, at most 1.0 s): it sets off this long before it
  // arrives (a click arrives 0.15 s before its press); a far one (across the desk) and a near one (the card above)
  const FAR = 1.0, NEAR = .7;
  // hover then press on a button at a click mark (rule 10): [click - .3, click) hovered, [click, click + .12) down
  const click = (t, c, box, sel = PRESS_SEL[box]) => (t >= c - .3 && t < c ? { hover: { box, sel } } : t >= c && t < c + .12 ? { press: { box, sel } } : null);
  const first = (...xs) => xs.find(Boolean) || {};
  // the moment of the run: the last of the set's moments at or before t (each {at, seek | run, elapsed, ...})
  const momentAt = (list, t) => { let m = list[0]; for (const x of list) if (x.at <= t + 1e-9) m = x; return m; };
  const resolve = (m, t) => ({ seek: typeof m.seek === 'function' ? m.seek(t) : m.seek, open: m.open, split: m.split, arriveTo: m.arriveTo, cut: m.cut,
    elapsed: typeof m.elapsed === 'function' ? m.elapsed(t) : m.elapsed, scrollTo: m.scrollTo });
  // the connect form, typed from the clock's keystroke schedule (cues.keys); the focus is on a field from the Tab
  // that brought it (the first from the form's opening) to its own Tab
  const fieldsOf = kb => K.list.filter(s => s.kb === kb && s.field && !s.shortcuts);
  const focusAt = (t, kb) => {
    const fs0 = fieldsOf(kb), tabOf = s => { const k = s.keys.find(x => x.kind === 'tab'); return k ? k.t : Infinity; };
    for (let i = 0; i < fs0.length; i++) { const a = i ? tabOf(fs0[i - 1]) : -Infinity, b = tabOf(fs0[i]); if (t >= a - 1e-6 && t < b - 1e-6) return `#connect-form [name="${fs0[i].field}"]`; }
    return null;
  };
  const form = (t, kb, open, submit) => (t >= open && t < submit ? { type: K.typedFields(t, { kb }), focus: focusAt(t, kb) } : {});
  return { K, M, VO, on, off, scene, norm, finder, byRun, talkOf, talkAt, FAR, NEAR, click, first, momentAt, resolve, form };
}

// --cues=<file>: the clock to capture on (default the film's, video/v2/cues.json); an ad clock (its version "ad ...")
// takes the ad's sets (adPlan)
function trackPlan() {
  const cuesFile = arg('cues') ? path.resolve(String(arg('cues'))) : path.join(HERE, '..', 'cues.json');   // video/v2/cues.json
  const cues = JSON.parse(fs.readFileSync(cuesFile, 'utf8'));
  if (/^ad\b/.test(String(cues.version))) return adPlan(cues, cuesFile);
  if (/^d\b/.test(String(cues.version)) || arg('plan') === 'd') return dPlan(cues, cuesFile);   // concept D (video/ad/d)
  if (!/^5\./.test(String(cues.version))) throw new Error('cues.json is not the v5 clock: ' + String(cues.version).slice(0, 40));
  const WORDS = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'audio', 'voice', 'words.json'), 'utf8'));
  // the film's run (film-run.json) and Lisbon's
  const RUNS = { [FIXTURE]: JSON.parse(fs.readFileSync(FILM_RUN, 'utf8')).events, [LISBON]: lisbonRun(cues).events };
  const { K, M, on, off, scene, finder, byRun, talkOf, talkAt, FAR, NEAR, click, first, momentAt, resolve, form } = planKit(cues, WORDS);
  const F1 = finder(RUNS[FIXTURE]);
  const T = {};
  const S3 = scene(3).start, S4 = scene(4).start, S5 = scene(5).start, S7 = scene(7).start;

  // ── r0, Thursday 21:47, Theo's first run: the maximized window, dark ──
  {
    const R = F1, E = R.E, cc = M('connect_click'), cp = M('connect_press'), conn = R.first('system.connecting'), connd = R.first('system.connected');
    const beats = [talkOf(R, 5), talkOf(R, 7)], sun = M('sun_click');
    const moments = [{ at: -Infinity, seek: { index: -1 } },
      { at: cp + .12, seek: byRun(R, conn, connd - 1, cp + .12), elapsed: t => t - (cp + .12) },
      { at: M('bubble5'), seek: { index: R.ts(5) }, elapsed: t => t - M('bubble5') },
      { at: on(6), seek: { index: R.say(6) } }, { at: off(6), seek: { index: R.after(R.say(6), 'turn.end') } },
      { at: M('bubble7'), seek: { index: R.ts(7) }, elapsed: t => t - M('bubble7') },
      { at: on(8), seek: { index: R.say(8) } }, { at: off(8), seek: { index: R.after(R.say(8), 'turn.end') } }];
    T.r0 = { size: 'max', theme: 'dark', query: 'theme=dark', fixture: FIXTURE, kb: 'shop', clock: ['21:47', STAMPS], changes: { 'connect:shop': '21:47' },
      about: 'Thursday 21:47, Theo\'s first run, maximized, dark: the empty page, Connect a system, the form typed letter by letter (cues.keys, Tab between fields), Connect, the connecting card at work, his Space held for line 5 (Listening, the words); then, after his world, connected with the side panel, Space held for "It\'s Theo...", his bubble, "Noted.", the sun hovered and pressed, the light page',
      ranges: [[M('bell_arrive') - .05, M('reading') + .62], [M('holo_close') - .05, M('restore_click') + .3]],
      state: t => ({ ...resolve(momentAt(moments, t), t), panel: 'auto', sheet: t >= cc + .12 && t < M('holo_close') - .2, ...form(t, 'shop', cc + .12, cp),
        theme: t >= sun + .12 ? 'light' : 'dark', ...talkAt(t, beats), ...first(click(t, cc, 'connect'), click(t, cp, 'connect_submit'), click(t, sun, 'theme')) }) };
    // the slot (after the restore, until he closes it): the window Martin opens on Monday
    const thuEnd = R.after(R.say(8), 'turn.end');
    T.r0slot = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['21:47', STAMPS], changes: { 'connect:shop': '21:47' },
      about: 'Thursday, restored into the slot (460x578), light: the connected thread, until he closes it', ranges: [[M('restore_click') - .05, M('app_close') + .35]],
      state: () => ({ seek: { index: thuEnd } }) };
    T.r0._thuEnd = thuEnd;
  }
  const thuEnd = T.r0._thuEnd; delete T.r0._thuEnd;
  // ── s3, Monday 08:52: Thursday's thread; "Barnaby, is it?" held, the greeting, his question held, the live line ──
  {
    const R = F1, due = R.ts(11), call = R.after(due, 'tool.call'), dueEnd = R.after(due, 'turn.end');
    const moments = [{ at: -Infinity, seek: { index: thuEnd } },
      { at: M('bubble9'), seek: { index: R.ts(9) }, elapsed: t => t - M('bubble9') },
      { at: on(10), seek: { index: R.say(10) } }, { at: off(10), seek: { index: R.after(R.say(10), 'turn.end') } },
      { at: M('bubble11'), seek: { index: due }, elapsed: t => t - M('bubble11') },
      { at: M('ask_live'), seek: byRun(R, call, dueEnd - 1, M('ask_live')), elapsed: t => t - M('ask_live') }];
    const beats = [talkOf(R, 9), talkOf(R, 11)], rest = [[M('talk9') - .3, Infinity]];
    T.s3 = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['08:52', STAMPS],
      about: 'Monday 08:52: Thursday\'s thread, Hold to talk hovered and held for "Barnaby, is it?" (Listening, the words growing), his bubble, "Good morning, Martin.", his question held, his bubble, Thinking, the live line until his world opens',
      ranges: [[M('open_paint') - .05, M('walk') + .8]], state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, beats, rest) }) };
  }
  // ── s4, 08:55-08:56: his order held, the key card, "Give him the key", Fitting the new key; then the receipt ──
  {
    const R = F1, ord = R.ts(13), a1r = R.after(R.asked('a1'), 'approval.resolved'), a2 = R.asked('a2'), ck = M('click_unlock');
    const moments = [{ at: -Infinity, seek: { index: R.after(R.ts(11), 'turn.end') } },
      { at: M('bubble13'), seek: { index: ord }, elapsed: t => t - M('bubble13') },
      { at: on(14), seek: { index: R.say(14) } }, { at: M('unlock_card'), seek: 'a1', open: ['a1'] },
      { at: ck + .12, seek: byRun(R, a1r, a2 - 1, ck + .12), elapsed: t => R.runT(a1r, ord) + (t - (ck + .12)) },
      { at: M('close_po') - .2, seek: { index: R.after(ord, 'turn.end') } }];
    const beats = [talkOf(R, 13)], rest = [[S4 - 1, M('unlock_hover')], [M('talk17'), M('click_po') - .15 - FAR]];
    T.s4 = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['08:56', STAMPS],
      about: 'Monday 08:55: the answer, his order held, his bubble, the offer, the key card (rise and glide), "Give him the key" hovered and pressed, the key given and "Fitting the new key" until his world opens; 08:56: his world closes into the order receipt (his spoken yes)',
      ranges: [[S4 - .05, M('unlock_plan') + .8], [M('close_po') - .05, S5 + .05]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, beats, rest), ...first(click(t, ck, 'primary', '#card-a1 .actions .primary')) }) };
  }
  // ── s5, 14:20: the morning's thread; "Barnaby, Sofia's bike's done." held; his first words as his world opens ──
  {
    const R = F1, moments = [{ at: -Infinity, seek: { index: R.after(R.ts(13), 'turn.end') } },
      { at: M('bubble18'), seek: { index: R.ts(18) }, elapsed: t => t - M('bubble18') }, { at: on(19), seek: { index: R.say(19) } }];
    const beats = [talkOf(R, 18)], rest = [[M('talk18') - .3, Infinity]];
    T.s5 = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['14:20', STAMPS],
      about: 'Monday 14:20: the morning\'s thread, "Barnaby, Sofia\'s bike\'s done." held, his bubble, "I\'ll need to text her..." as his world opens',
      ranges: [[S5 - .05, M('compose_world') + .8]], state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, beats, rest) }) };
  }
  // ── r9, 14:31 to 16:14: the 14:20 thread (the lull, the lamp), his question held, the offer, "You can do that?", the plan ──
  const B0 = F1.first('growth.build.started'), Tested = F1.first('growth.build.tested');
  {
    const R = F1, t9 = M('tick1');                       // the plan rises with "Make a copy" ticked; the run's clock from there
    const moments = [{ at: -Infinity, seek: { index: R.ts(28) - 1 } },
      { at: M('bubble28'), seek: { index: R.ts(28) }, elapsed: t => t - M('bubble28') },
      { at: on(29), seek: { index: R.say(29) } }, { at: on(30), seek: { index: R.say(30) } }, { at: off(30), seek: { index: R.after(R.say(30), 'turn.end') } },
      { at: M('bubble31'), seek: { index: R.ts(31) }, elapsed: t => t - M('bubble31') }, { at: on(32), seek: { index: R.say(32) } },
      { at: t9, seek: byRun(R, B0, Tested - 1, t9), elapsed: t => t - t9 }];
    const beats = [talkOf(R, 28), talkOf(R, 31)], rest = [[M('lull') - 1, M('soon_tap') - .15 - FAR], [M('talk31') - .3, Infinity]];
    T.r9 = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['16:14', STAMPS],
      about: 'Monday 14:31 to 16:14: the 14:20 thread through the lull and the lamp, "Okay, who\'s got too much on this week?" held, his two lines, "You can do that?" held, "With your say-so...", the plan on a copy, its timer, spinner and steps on the run\'s clock (19 of 19 at tick2) until his world opens',
      ranges: [[M('lull') - .05, M('build_world') + .8]], state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, beats, rest) }) };
  }
  // ── r10, 16:15-16:16: back from his world: every check, 23 of 23, the card, the scroll, "Mm-hmm. Add it." held, the click ──
  {
    const R = F1, E6 = t => R.runT(Tested, B0) + (t - M('tick6')), ck = M('click_build'), card = '#card-a13 .actions .primary';
    const moments = [{ at: -Infinity, seek: t => ({ index: Math.min(Tested, byRun(R, B0, Tested, M('tick6'), R.runT(Tested, B0))(t).index) }), elapsed: E6 },
      { at: M('build_card'), seek: 'a13', open: ['a13'], elapsed: E6, scrollTo: { to: 'foot:#card-a13', at: M('build_shall'), dur: .9 } },
      { at: M('bubble34'), seek: { index: R.ts(34) }, open: ['a13'], elapsed: E6, arriveTo: 'bottom' },
      { at: on(35), seek: { index: R.say(35) }, open: ['a13'], elapsed: E6, arriveTo: 'bottom' },
      { at: ck + .12, seek: 'a13+', elapsed: E6 },
      // on the cut at reload (the scene 6 agent): the head of the receipt in view, "Added to the shop's back office"
      { at: M('reload'), seek: { index: R.first('growth.build.done') }, arriveTo: { anchor: '.receipt.cat-build', keep: '.receipt.cat-build .head' }, cut: true }];
    const beats = [talkOf(R, 34)], rest = [[-Infinity, M('build_cursor') + 1.0 - NEAR]];
    T.r10 = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['16:16', STAMPS],
      about: 'Monday 16:15: his world closes back into the plan (Running every check, at 1x, every frame), 23 of 23 at tick6, the card and his explanation at build_card, the eased scroll down to its buttons (build_shall, 0.9 s), "Mm-hmm. Add it." held, the reminder, "Yes, add it" hovered and pressed on "fussy", Adding it, then on the cut at reload the head of the receipt in view',
      ranges: [[M('build_close') - .05, M('new_room') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, beats, rest), ...first(t >= M('build_cursor') + .9 && t < ck ? { hover: { box: 'primary', sel: card } } : null, click(t, ck, 'primary', card)) }) };
  }
  // ── r11, 16:21: the Jobs desk with his window: the reassign done ──
  const moveEnd = F1.after(F1.ts(38), 'turn.end');
  T.r11 = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['16:21', STAMPS],
    about: 'Monday 16:21: both records answered and his summary, beside Theo\'s Jobs page', ranges: [[M('build_jobsflip') - .05, M('s6_chair') + .05]],
    state: () => ({ seek: { index: moveEnd } }) };
  // ── r12, Tuesday 08:34: Priya: New conversation, her question held with the mouse, "Guilty.", her second line held,
  //    What he can do clicked after it, the sheet's fade; his answer under the sheet ──
  {
    const R = F1, nc = M('new_conv'), pc = M('priya_click'), split = [{ at: { index: R.ts(39) - 1 }, when: 'Yesterday, 16:21' }];
    const moments = [{ at: -Infinity, seek: { index: moveEnd } },
      { at: nc + .12, seek: { index: R.ts(39) - 1 }, split },
      { at: M('bubble39'), seek: { index: R.ts(39) }, split, elapsed: t => t - M('bubble39') },
      { at: on(40), seek: { index: R.say(40) }, split }, { at: off(40), seek: { index: R.after(R.say(40), 'turn.end') }, split },
      { at: M('bubble41'), seek: { index: R.ts(41) }, split, elapsed: t => t - M('bubble41') },
      { at: on(42), seek: { index: R.say(42) }, split }];
    const beats = [talkOf(R, 39), talkOf(R, 41)], rest = [[M('talk39') - .3, pc - .3 - FAR]];
    T.r12 = { size: 'compact', theme: 'light', query: COMPACT_Q('light'), fixture: FIXTURE, clock: ['16:21', STAMPS], today: 'yesterday', changes: CHANGES_TUE,
      about: 'Tuesday 08:34: Monday\'s thread, New conversation hovered and pressed (the thread to Earlier conversations, the welcome rising), "So you\'re why..." held with the mouse (Listening, the words), her bubble, "Guilty...", "Fair. What else can this thing do?" held, her bubble, What he can do hovered and pressed, the sheet and the column\'s fade behind it; his answer lands under the sheet',
      ranges: [[S7 - .05, M('priya_world') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t), sheet: t >= pc + .12, sheetT: t - (pc + .12), ...talkAt(t, beats, rest),
        ...first(click(t, nc, 'newconv'), click(t, pc, 'whatcan')) }) };
  }
  // ── r13, Lisbon Tue 09:39, dark: the welcome, Connect a system, every field typed, Connect, the card at work; after
  //    his world, his screen: Quorum connected, his two held lines as bubbles, Barnaby's three ──
  {
    const R = finder(RUNS[LISBON]), E = R.E, cc = M('lis_connect_click'), cp = M('connect'), connd = R.first('system.connected');
    const moments = [{ at: -Infinity, seek: { index: -1 } },
      { at: cp + .12, seek: byRun(R, 0, connd, cp + .12), elapsed: t => t - (cp + .12) },
      // his screen after his world: the thread at its end, his last line whole above the composer, no line cut at the top
      { at: M('lis_close') - .2, seek: { index: E.length - 1 }, arriveTo: { keep: '.msg.barnaby:not(.pending):not(.intro)' } }];
    T.r13 = { size: 'compact', theme: 'dark', query: COMPACT_Q('dark'), fixture: LISBON, kb: 'lisbon', clock: ['09:40', {}], changes: { 'connect:quorum': '09:40' },
      about: 'Lisbon, Tuesday 09:39, dark: the welcome, Connect a system hovered and pressed, the form (name, folder and address, each typed letter by letter on cues.keys, Tab between), Connect hovered and pressed, the connecting card at work until his world opens; then his screen after it: Quorum connected, "Still Theo." and "And the render box?" as his bubbles, Barnaby\'s three lines (a composed replay: see lisbonRun)',
      ranges: [[M('realapp') - .05, M('theo_world') + .8], [M('lis_close') - .05, M('lis_room') + .05]],
      // after Connect the sheet eases down 0.35 s to its progress row ("Reading quorum..."), which sat below the fold
      state: t => ({ ...resolve(momentAt(moments, t), t), sheet: t >= cc + .12 && t < M('lis_close') - .2, sheetT: t - (cc + .12), ...form(t, 'lisbon', cc + .12, cp),
        sheetScroll: t >= cp + .12 ? { to: '#connect-form .cprog', t: t - (cp + .12), dur: .35 } : null,
        ...first(click(t, cc, 'connect'), t >= M('connect_hover') && t < cp ? { hover: { box: 'connect_submit', sel: PRESS_SEL.connect_submit } } : null, click(t, cp, 'connect_submit')) }) };
  }
  return { T, K, cues, serve: { [FIXTURE]: () => fs.readFileSync(FILM_RUN), [LISBON]: () => JSON.stringify(lisbonRun(cues)) },
    out: path.join(HERE, 'assets', 'realapp_v4', 'track'), check: path.join(HERE, 'film_fixture.js') };
}

// ════════════════════════════════════ the ad: its sets on its own clock (video/ad/cues.json) ════════════════════════
// node video/v2/film/capture_app.js --track[=hook,greet,...] --cues=video/ad/cues.json [--fixture=<file>] [--out=<dir>] [--dry]
// The same machinery as the film's sets, on the ad's marks (AD_PLAN's beat sheet, the director's cut set), from the ad's
// fixture (video/ad/assets/ad-run.json, video/ad/ad_fixture.js: the real run with the ad's words) and the ad's word
// times (video/ad/audio/voice/words.json, by the ad's line number). Writes video/ad/assets/realapp/track/<set>/.
// Every set has `settle`: its ranges start on cuts across which time passed, so what is on screen there has already
// arrived (no rise, no glide on the first frame). Hovers and presses: [click - 0.3, click) hovered, [click, click +
// 0.12) pressed, as the film's; where the clock has the hand hesitate on a button, hovered for the whole hesitation.
function adPlan(cues, cuesFile) {
  const AD = path.dirname(cuesFile), pad = n => String(n).padStart(2, '0');
  const fxArg = arg('fixture'), fxFile = fxArg ? path.resolve(String(fxArg)) : path.join(AD, 'assets', 'ad-run.json');
  // the held lines' word times: the ad's words file, else the film's for a take it reuses whole
  const wAd = path.join(AD, 'audio', 'voice', 'words.json'), wFilm = path.join(HERE, '..', 'audio', 'voice', 'words.json');
  const adW = fs.existsSync(wAd) ? JSON.parse(fs.readFileSync(wAd, 'utf8')) : {}, filmW = JSON.parse(fs.readFileSync(wFilm, 'utf8')), WORDS = {};
  for (const x of cues.talk) {
    const v = cues.voice.find(y => y.ad_line === x.line);
    WORDS[pad(x.line)] = adW[pad(x.line)] || (v && v.film_line && !v.segments ? filmW[pad(v.film_line)] : null);
    if (!WORDS[pad(x.line)]) throw new Error(`no word times for the ad's held line ${x.line}`);
  }
  const RUN = JSON.parse(fs.readFileSync(fxFile, 'utf8'));
  const { K, M, on, off, finder, byRun, talkOf, talkAt, NEAR, click, first, momentAt, resolve } = planKit(cues, WORDS, { adLines: true });
  const R = finder(RUN.events), E = R.E, T = {};
  const base = { fixture: AD_FIXTURE, settle: true }, compact = theme => ({ size: 'compact', theme, query: COMPACT_Q(theme) });
  // Theo's form as he filled it (the film's keystroke schedule's words; in the ad he fills it off screen, across the cut)
  const filmCues = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'cues.json'), 'utf8'));
  const FILLED = Object.fromEntries((Array.isArray(filmCues.keys) ? filmCues.keys : Object.values(filmCues.keys || {})).filter(k => k.kb === 'shop' && k.field).map(k => [k.field, k.text]));
  if (!FILLED.name || !FILLED.repo || !FILLED.base_url) throw new Error('the film\'s clock has no shop form (keys, kb shop)');

  // ── hook, Thursday 21:47, Theo's first run: maximized, dark: the empty page, Connect a system hovered and pressed, the
  //    form opening; CUT (time passes: he filled it and pressed Connect off screen) to the connecting card at work on the
  //    run's clock; Space held for his line (Listening, then his words); his world opens out of the card's mark ──
  {
    const cc = M('hook_connect_click'), cut = M('hook_connecting');
    const conn = R.first('system.connecting'), started = R.first('system.started'), connd = R.first('system.connected');
    // the run's clock after the cut: set so that "Reading its code" (the server up, Synapse reading) comes up on
    // hook_reading; Connect was pressed this long before it, off screen
    const cp = M('hook_reading') - R.runT(started, conn) - .12;
    const moments = [{ at: -Infinity, seek: { index: -1 } },
      { at: cut, seek: byRun(R, conn, connd - 1, cp + .12), elapsed: t => t - (cp + .12) }];
    T.hook = { ...base, size: 'max', theme: 'dark', query: 'theme=dark', clock: ['21:47', STAMPS], changes: { 'connect:shop': '21:47' },
      about: 'Thursday 21:47, Theo\'s first run, maximized, dark: the empty page, Connect a system hovered and pressed, the form opening (its first field focused); the cut (hook_connecting: time passes, the form filled and Connect pressed off screen): the form filled, the connecting card at work on the run\'s clock ("Reading its code" at hook_reading), Space held for "I wrote it when I was fourteen..." (Listening, then the words) as his world opens',
      ranges: [[M('hook_open') - .05, cut - .5 / FPS], [cut, M('hook_holo_open') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t), panel: 'auto', sheet: t >= cc + .12, sheetT: t - (cc + .12),
        ...(t >= cut ? { type: FILLED } : t >= cc + .12 ? { focus: '#connect-form [name="name"]' } : {}),
        ...talkAt(t, [talkOf(R, 1)]), ...first(click(t, cc, 'connect')) }) };
  }
  const thuEnd = R.after(R.ts(1), 'turn.end'), greetEnd = R.after(R.say(4), 'turn.end');
  // ── greet, Monday 08:52: Thursday's thread (his bubble); Hold to talk hovered and held for "Barnaby, is it?" (Listening,
  //    the words from "Barnaby"), his bubble, Barnaby's beat, "Good morning, Martin. Leave the computer to me." whole at
  //    greet_reply, until his world opens out of it (title_world) ──
  {
    const moments = [{ at: -Infinity, seek: { index: thuEnd } },
      { at: M('bubble3'), seek: { index: R.ts(3) }, elapsed: t => t - M('bubble3') },
      { at: M('greet_reply'), seek: { index: R.say(4) } }, { at: off(4), seek: { index: greetEnd } }];
    T.greet = { ...base, ...compact('light'), clock: ['08:52', STAMPS],
      about: 'Monday 08:52, the window in its slot: Thursday\'s thread, Hold to talk hovered (the hand rests on it from talk3 - 0.3) and held for "Barnaby, is it?" (Listening, the words growing), his bubble at bubble3, Thinking, "Good morning, Martin. Leave the computer to me." at greet_reply, until his world opens out of it',
      ranges: [[M('greet_paint') - .05, M('title_world') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [talkOf(R, 3)], [[M('talk3') - .3, Infinity]]) }) };
  }
  // ── ask, 08:52: back from the title; his question held, his bubble, Barnaby's beat, the live line counting until his
  //    world opens out of its working bell (ask_walk); the answer lands in his world ──
  {
    const due = R.ts(5), call = R.after(due, 'tool.call'), dueEnd = R.after(due, 'turn.end');
    const moments = [{ at: -Infinity, seek: { index: greetEnd } },
      { at: M('bubble5'), seek: { index: due }, elapsed: t => t - M('bubble5') },
      { at: M('ask_live'), seek: byRun(R, call, dueEnd - 1, M('ask_live')), elapsed: t => t - M('ask_live') }];
    T.ask = { ...base, ...compact('light'), clock: ['08:52', STAMPS],
      about: 'Monday, back in the window after the title: the greeting\'s thread, Hold to talk hovered (the hand rests on it) and held for "Can you tell me what\'s due tomorrow..." (Listening, the words), his bubble at bubble5, Thinking, the live line on the run\'s clock from ask_live, until his world opens out of its bell (ask_walk)',
      ranges: [[M('ask_window') - .05, M('ask_walk') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [talkOf(R, 5)], [[-Infinity, Infinity]]) }) };
  }
  // ── unlock, 08:55-08:56: the answer; his order held, his bubble, the offer (line 8) whole at its onset; the key card
  //    rises on "need the key" (unlock_card); "Give him the key" hovered through the hesitation and pressed on "Go right
  //    ahead." (unlock_click); Fitting the new key until his world opens. CUT back (unlock_close): the order card arrived
  //    while he was in his world (the run's clock at 1x from the key's click) and waits, whole; "Order them" hovered
  //    and pressed (unlock_order_click), the receipt, order no. 3; the run's clock on until the cut to the afternoon ──
  {
    const ord = R.ts(7), a1 = R.asked('a1'), a1r = R.after(a1, 'approval.resolved'), a2 = R.asked('a2'), a2r = R.after(a2, 'approval.resolved');
    const ordEnd = R.after(ord, 'turn.end'), ck = M('unlock_click'), oc = M('unlock_order_click');
    const el = t => R.runT(a1r, ord) + (t - (ck + .12));   // the turn's timer at 1x from the key's click (the wait for his click
    //                                                        on the order is his own time, so the run resumes from it)
    const moments = [{ at: -Infinity, seek: { index: R.after(R.ts(5), 'turn.end') } },
      { at: M('bubble7'), seek: { index: ord }, elapsed: t => t - M('bubble7') },
      { at: on(8), seek: { index: R.say(8) } }, { at: M('unlock_card'), seek: 'a1', open: ['a1'] },
      { at: ck + .12, seek: byRun(R, a1r, a2, ck + .12), elapsed: el },
      // back from his world: the order card where the app shows a new card (its head whole under the pinned request,
      // its buttons docked); the card is taller than the window's column (423 of 414 px, 368 under the pin), so on
      // unlock_order his wheel takes it down to its foot (0.7 s, eased): the slip whole (Item, From, Cost) and the buttons
      { at: M('unlock_close') - .1, seek: byRun(R, a1r, a2, ck + .12), elapsed: el, arriveTo: { anchor: '#card-a2', keep: '#card-a2 .head' },
        scrollTo: { foot: '#card-a2', keep: ['#card-a2 .slip', '#card-a2 .actions'], at: M('unlock_order'), dur: .7 } },
      // his click: the receipt and the call's result (0.02 s apart in the run) arrive together, so the receipt rises whole
      { at: oc + .12, seek: byRun(R, R.after(a2r, 'tool.result'), ordEnd, oc + .12), elapsed: el }];
    const k1 = '#card-a1 .actions .primary', k2 = '#card-a2 .actions .primary', hes = M('unlock_hover') + NEAR;
    T.unlock = { ...base, ...compact('light'), clock: ['08:56', STAMPS],
      about: 'Monday 08:55: the answer; Hold to talk hovered (the hand rests on it until unlock_hover) and held for "Alright, order ten from Madison, then.", his bubble, the offer at its onset, the key card (only the key) rising at unlock_card, "Give him the key" hovered from unlock_hover + 0.7 (the hesitation) and pressed at unlock_click, Fitting the new key until his world opens; then, from unlock_close, the order card (its own approval: Order 10 x Brake pads, From Madison, 65.00, 6.50 each) waiting, its head under the pinned request; at unlock_order his wheel takes it down to its foot (0.7 s): Item, From, Cost and the buttons whole; "Order them" hovered at unlock_order_hover and pressed at unlock_order_click, the receipt (order no. 3, with your click), the run on until the cut',
      ranges: [[M('unlock_window') - .05, M('unlock_world') + .8], [M('unlock_close') - .05, M('compose_plan') + .05]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [talkOf(R, 7)], [[M('unlock_window') - 1, M('unlock_hover')]]),
        ...first(t >= hes && t < ck ? { hover: { box: 'primary', sel: k1 } } : null, click(t, ck, 'primary', k1), click(t, oc, 'primary', k2)) }) };
  }
  // ── compose, 14:20 (if the scene shows his window for the first hand-back): the morning's thread, "Barnaby - Sofia's
  //    bike's done." held, his bubble, Thinking on the run's clock (the hand-backs themselves are on his plan) ──
  {
    const so = R.ts(12), a3 = R.asked('a3');
    const moments = [{ at: -Infinity, seek: { index: R.after(R.ts(7), 'turn.end') } },
      { at: M('bubble12'), seek: byRun(R, so, a3 - 1, M('bubble12')), elapsed: t => t - M('bubble12') }];
    T.compose = { ...base, ...compact('light'), clock: ['14:20', STAMPS],
      about: 'Monday 14:20: the morning\'s thread (the order\'s receipt), Hold to talk hovered and held for "Barnaby - Sofia\'s bike\'s done." (Listening, the words), his bubble at bubble12, Thinking on the run\'s clock (the hand-backs are on his plan)',
      ranges: [[M('compose_plan') - .05, M('compose_walk1') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [talkOf(R, 12)], [[M('talk12') - .3, Infinity]]) }) };
  }
  // ── build, 16:14: the 14:20 thread; his question held, his bubble; "I could write it, if you like." and "With your
  //    say-so..." at their onsets; the plan on a copy rising at build_offer (on "copy"), its timer, spinner and steps on
  //    the run's clock (19 of 19 three seconds on) until his world opens (build_world) ──
  const B0 = R.first('growth.build.started'), Tested = R.first('growth.build.tested');
  {
    const t9 = M('build_offer');
    const moments = [{ at: -Infinity, seek: { index: R.ts(20) - 1 } },
      { at: M('bubble20'), seek: { index: R.ts(20) }, elapsed: t => t - M('bubble20') },
      { at: on(22), seek: { index: R.say(22) } }, { at: on(23), seek: { index: R.say(23) } },
      { at: t9, seek: byRun(R, B0, Tested - 1, t9), elapsed: t => t - t9 }];
    T.build = { ...base, ...compact('light'), clock: ['16:14', STAMPS],
      about: 'Monday 16:14: the 14:20 thread, Hold to talk hovered (the hand rests on it from build_screen) and held for "Okay, who\'s got too much on this week?", his bubble, "I could write it, if you like.", "With your say-so...", the plan on a copy rising at build_offer, its timer, spinner and steps on the run\'s clock (19 of 19 at build_offer + 3.03 s) until his world opens',
      ranges: [[M('build_screen') - .05, M('build_world') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [talkOf(R, 20)], [[M('build_screen') - 1, M('talk20')]]) }) };
  }
  // ── build2, 16:15-16:16: back from his world: Running every check, 23 of 23 on build_23; the card and "Done..." at
  //    build_card, the eased scroll to its buttons (build_shall, 0.9 s), "Mm-hmm. Add it." held, the reminder, "Yes, add
  //    it" hovered with the arrow and pressed on "fussy"; then Adding it: the run from his yes to "Added to the shop's
  //    back office" (4.2 s) runs fast, eased, into the 1.4 s to Theo's new tab (tab_change), the timer with it; then
  //    the run at 1x through the dusk (to end_card), the receipt's head in view ──
  {
    const a13 = R.asked('a13'), a13r = R.after(a13, 'approval.resolved'), done = R.first('growth.build.done');
    const ck = M('click_build'), card = '#card-a13 .actions .primary', c0 = ck + .12, tab = M('tab_change');
    const E6 = t => R.runT(Tested, B0) + (t - M('build_23'));
    const D = R.runT(done, a13r), TL = tab - c0, kL = (D - TL) * Math.PI / (2 * TL);
    // run seconds since his yes at film time t: 1x at both ends, fast in between, D at the tab change; then 1x
    const lapse = t => (t <= c0 ? 0 : t >= tab ? D + (t - tab) : (t - c0) + kL * TL / Math.PI * (1 - Math.cos(Math.PI * (t - c0) / TL)));
    const RECEIPT = { anchor: '.receipt.cat-build', keep: '.receipt.cat-build .head' };
    const moments = [{ at: -Infinity, seek: t => ({ index: Math.min(Tested, byRun(R, B0, Tested, M('build_23'), R.runT(Tested, B0))(t).index) }), elapsed: E6 },
      { at: M('build_card'), seek: 'a13', open: ['a13'], elapsed: E6, scrollTo: { to: 'foot:#card-a13', at: M('build_shall'), dur: .9 } },
      { at: M('bubble25'), seek: { index: R.ts(25) }, open: ['a13'], elapsed: E6, arriveTo: 'bottom' },
      { at: on(26), seek: { index: R.say(26) }, open: ['a13'], elapsed: E6, arriveTo: 'bottom' },
      { at: c0, seek: t => byRun(R, a13r, E.length - 1, 0)(lapse(t)), elapsed: t => E6(t) + lapse(t) - (t - c0), arriveTo: RECEIPT }];
    T.build2 = { ...base, ...compact('light'), clock: ['16:16', STAMPS],
      about: 'Monday 16:15-16:16: back from his world into the plan (Running every check), 23 of 23 at build_23, the card and "Done. It only reads..." at build_card, the eased scroll to its buttons (build_shall, 0.9 s), Hold to talk hovered (the hand rests on it until it sets off for the card) and held for "Mm-hmm. Add it.", the reminder at its onset, "Yes, add it" hovered from build_cursor + 0.9 and pressed at click_build ("fussy"), Adding it (the run\'s 4.2 s to "Added" eased into the 1.4 s to tab_change, its timer running fast), the receipt\'s head in view, the run at 1x through the dusk to end_card',
      ranges: [[M('build_close') - .05, M('end_card') + .05]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [talkOf(R, 25)], [[-Infinity, M('build_cursor') + 1.0 - NEAR]]),
        ...first(t >= M('build_cursor') + .9 && t < ck ? { hover: { box: 'primary', sel: card } } : null, click(t, ck, 'primary', card)) }) };
  }
  return { T, K, cues, serve: { [AD_FIXTURE]: () => fs.readFileSync(fxFile) }, out: path.join(AD, 'assets', 'realapp', 'track'),
    check: fxArg ? null : path.join(AD, 'ad_fixture.js') };
}

// ════════════════════════════════════ concept D: its sets on its own clock (video/ad/d/cues.json) ═════════════════════
// node video/v2/film/capture_app.js --track[=summon,ask,unlock,compose,build,proof,tue,post,pages] --cues=video/ad/d/cues.json
//   [--fixture=<file>] [--out=<dir>] [--dry]      (a clock whose version starts "d" takes these sets; --plan=d forces it)
// The same machinery as the film's and rough cut 1's sets, on D's marks (video/ad/d/SCRIPT.md, the firm edit; the marks:
// video/ad/d/audio/README.md), from D's fixture (video/ad/d/assets/d-run.json, video/ad/d/d_fixture.js) and D's word
// times (video/ad/d/audio/voice/words.json, by D's line number; a held line with none there, so no take yet or a take
// without its words, has its words spread over its speech by their letters: the manifest's words_spread names them).
// D's app is the full-frame capture layout (?present: no top bar, the side panel shut, 1280x720 CSS: the style frames'
// app, .demo/review/ad/concepts/d-mix/frames) at a scale per set: D's cameras push the app in to about 2x (cards) and
// further on single lines, and the engine never upscales a capture, so each set is captured at the scale (DSF) its
// biggest planned zoom needs; the manifest's zoom says it (zoom.max: the camera scale, output px per CSS px on the
// 1920x1080 stage, at which the capture is 1:1). Writes video/ad/d/assets/realapp/track/<set>/; `pages` writes Theo's
// 2009 pages as stills (the shop PC look page, video/v2/look/shop-pc, the states rough cut 1 and the style frames use)
// into video/ad/d/assets/realapp/pages/. Every time is a mark, a line's onset or a talk beat of D's clock, so a re-laid
// clock needs only a re-run.
// The run's own clock gives every live timer: a moment holds an event of the run (or runs the run at 1x from one), and
// the timer is the run's seconds since what is live began (dLive: the app's work line, plan or Thinking). Where D's
// clock is shorter than the run (a card read, then the next), the cut is a jump to the run's next moment, and what was
// live there has gone (a card closes the work line), so no timer jumps on screen.
const D_FIXTURE = '/capture/d-run.json';
// the canon times printed on receipts and kept lines (by card): Monday 08:55-08:56, the hand-backs at 10:41 (Sofia),
// 11:58 (Kwame) and 13:30 (Jana, and the shortcut offered after hers), Tom at 14:20, the Build at 16:16 (asked 16:14),
// the reassign at 16:21, the post-credits order a little after, 16:23
const D_STAMPS = { a1: '08:55', a2: '08:56', a3: '10:41', a4: '10:41', a5: '10:41', a6: '10:41', a7: '11:58', a8: '11:58', a9: '13:30',
  a10: '13:30', a11: '13:30', a12: '14:20', a13: '16:16', a14: '16:21', a15: '16:21', a16: '16:21', a17: '16:23' };
// the start (run seconds) of what the app shows live after each event, as ui/app.js (APP3) keeps it: a work line (a
// step opens one: a call to the system, Barnaby's capabilities or connect, a key or a shortcut proposed, Synapse joining
// steps, a restart outside a build; words, a card, a plan and the turn's end close it), else a live plan (the
// connection's, the build's), else Thinking since the turn began
function dLive(E) {
  const out = []; let turnAt = null, batch = null, plan = null;
  const opens = e => (e.type === 'tool.call' && ((e.data.system && e.data.system !== 'barnaby') || /^(capabilities|connect)$/.test(e.data.tool)))
    || /^growth\.(unlock|compose)\.proposed$/.test(e.type) || (e.type === 'synapse.run' && plan == null && (e.data.args || []).includes('--custom'))
    || (e.type === 'system.restarted' && plan == null);
  for (const e of E) {
    if (e.type === 'turn.start') { turnAt = e.ts; batch = null; }
    else if (e.type === 'turn.end') { turnAt = null; batch = null; }
    else if (e.type === 'say' || e.type === 'approval.requested') batch = null;
    else if (e.type === 'growth.build.started' || e.type === 'system.connecting') { batch = null; plan = e.ts; }
    else if (e.type === 'growth.build.done' || e.type === 'system.connected') plan = null;
    else if (opens(e) && batch == null) batch = e.ts;
    out.push(batch != null ? batch : plan != null ? plan : turnAt);
  }
  return out;
}
function dPlan(cues, cuesFile) {
  const D = path.dirname(cuesFile), pad = n => String(n).padStart(2, '0');
  const fxArg = arg('fixture'), fxFile = fxArg ? path.resolve(String(fxArg)) : path.join(D, 'assets', 'd-run.json');
  const wD = path.join(D, 'audio', 'voice', 'words.json'), dW = fs.existsSync(wD) ? JSON.parse(fs.readFileSync(wD, 'utf8')) : {};
  const WORDS = {}, spread = [];
  for (const x of cues.talk) {
    const v = cues.voice[x.line - 1];
    if (!v || v.line !== x.line) throw new Error(`D's line ${x.line} is not in its place in cues.voice`);
    if (dW[pad(x.line)]) { WORDS[pad(x.line)] = dW[pad(x.line)]; continue; }
    const toks = v.text.split(/\s+/).map(w => w.toLowerCase().replace(/[^a-z0-9']/g, '')).filter(Boolean);
    const a = v.speech[0] - v.t, b = v.speech[1] - v.t, n = toks.reduce((s, w) => s + w.length + 1, 0);
    let s = a;
    WORDS[pad(x.line)] = toks.map(w => { const d = (b - a) * (w.length + 1) / n, o = [w, +s.toFixed(3), +(s + d).toFixed(3)]; s += d; return o; });
    spread.push(x.line);
  }
  const RUN = JSON.parse(fs.readFileSync(fxFile, 'utf8'));
  const { K, M, on, off, finder, byRun, talkOf, talkAt, FAR, NEAR, click, first, momentAt, resolve } = planKit(cues, WORDS);
  const R = finder(RUN.events), E = R.E, LIVE = dLive(E), T = {}, FR = .5 / FPS;
  const L = k => { const v = cues.voice.find(x => x.key === k); if (!v) throw new Error('no line ' + k + ' in D\'s clock'); return v.line; };   // a line by its key
  const TK = k => talkOf(R, L(k));
  const answered = id => { const i = E.findIndex(e => e.type === 'approval.resolved' && e.data.id === id); if (i < 0) throw new Error('the fixture has no answer to ' + id); return i; };
  const idx = target => (typeof target === 'number' ? target : /\+$/.test(target) ? answered(target.slice(0, -1)) : R.asked(target));
  const el = (k, now) => (LIVE[k] == null ? null : +Math.max(0, now - LIVE[k]).toFixed(4));
  // a moment that holds one event of the run (an index, 'a5' its card asked, 'a5+' answered), the run's clock going on
  // at 1x from `from` (its run seconds past the event: run0)
  const hold = (at, target, o = {}) => {
    const k = idx(target), from = o.from != null ? o.from : at, run0 = o.run0 || 0;
    const { from: _f, run0: _r, ...rest } = o;
    return { at, seek: typeof target === 'number' ? { index: k } : target, ...rest, elapsed: t => el(k, E[k].ts + run0 + (t - from)) };
  };
  // the run at 1x from event i0 (at film time `from`) up to i1
  const go = (at, i0, i1, o = {}) => {
    const from = o.from != null ? o.from : at, run0 = o.run0 || 0, f = byRun(R, i0, i1, from, run0);
    const { from: _f, run0: _r, ...rest } = o;
    return { at, seek: f, ...rest, elapsed: t => el(f(t).index, E[i0].ts + run0 + (t - from)) };
  };
  const after = (i, type) => R.after(i, type);
  const present = (theme, dpr) => ({ size: 'present', theme, query: `present&theme=${theme}`, vp: { width: 1280, height: 720, deviceScaleFactor: dpr } });
  // what the scene builder needs beside the frames: the canon, the zoom ceiling and why, the stand-in word times
  const info = (day, time, dpr, planned, lines) => ({ manifest: {
    canon: { day, time, stamps: D_STAMPS }, fixture: path.relative(ROOT, fxFile).replace(/\\/g, '/'),
    zoom: { max: dpr, planned, rule: 'the camera scale (output px per CSS px on the 1920x1080 stage) at which this capture is 1:1; the engine never upscales a capture, so no shot of this set may push in further' },
    ...(lines.some(n => spread.includes(n)) ? { words_spread: lines.filter(n => spread.includes(n)), words_note: 'no word times for these held lines (no take yet, or none in words.json): the words heard are spread over the line\'s speech by their letters until a take with its words exists; re-run then' } : {}) } });
  const base = { fixture: D_FIXTURE, settle: true, arriveSpan: 40, cutCheck: true };
  const sel = (id, b = 'primary') => `#card-${id} .actions .${b}`;
  const KEPT = { kept: '.msg.decision.kept', kept_no: '.msg.decision.kept.no', tally: '.card.choice .tally', pin_q: 'body.pinned .pin-in .pin-q' };

  // ── summon, Thursday 21:47, dark: the connecting card at work on the run's clock (connected as his bubble lands, so the
  //    System window opens beside the finished plan), Space held for "Barnaby - this is the shop's system. I wrote it when I was fourteen, so be kind." (Listening,
  //    the words), his bubble, Thinking and his first look on the run's clock (Barnaby says nothing aloud); Space held
  //    again for "Look after them for me." (off screen in D: the README), his second bubble ──
  const conn = R.first('system.connecting'), connd = R.first('system.connected'), t1 = R.ts(L('summon_wrote')), t1end = after(t1, 'turn.end');
  const t2 = R.ts(L('quest_look')), thuEnd = after(t2, 'turn.end');
  {
    const c0 = M('bubble1') - R.runT(connd, conn);
    T.summon = { ...base, ...present('dark', 3), clock: ['21:47', D_STAMPS],
      ...info('Thu 19 Nov', '21:47', 3, 'd2_the_system: the connect plan at 1.98, tilted, the System window beside it; a crash zoom with its after-image to about 2.1', [L('summon_wrote'), L('quest_look')]),
      about: 'Thursday 21:47, dark, the full-frame app: the connecting card at work on the run\'s clock (Reading its code, the scan), Space held for "Barnaby - this is the shop\'s system. I wrote it when I was fourteen, so be kind." (Listening, the words heard), connected as his bubble lands at bubble1 (the plan finished: Connected the shop\'s back office, 23 things, the 6 that only look), Thinking and his first look on the run\'s clock; Space held for "Look after them for me.", his second bubble at bubble2',
      ranges: [[M('summon_in') - .05, M('bubble2') + .8]],
      state: (() => {
        const moments = [go(-Infinity, conn, connd - 1, { from: c0 }), go(M('bubble1'), t1, t1end), go(M('bubble2'), t2, thuEnd)];
        return t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [TK('summon_wrote'), TK('quest_look')]) });
      })() };
  }
  // ── ask, Monday 08:52 (EP. 1): Thursday's thread; Hold to talk hovered and held for "I fix bikes. I don't do computers."
  //    (his bubble, no reply), held again for his question, his bubble, Thinking, the live line from ep1_live on the
  //    run's clock; the answer with the jobs due (Anika's row flagged) at ep1_jobs, his turn's end; held for the scouter ──
  const t3 = R.ts(L('ep1_fix')), t3end = after(t3, 'turn.end'), due = R.ts(L('ep1_ask')), call = after(due, 'tool.call'), ans = R.say(L('ep1_answer')), dueEnd = after(ans, 'turn.end');
  T.ask = { ...base, ...present('light', 4), clock: ['08:52', D_STAMPS],
    ...info('Mon 23 Nov', '08:52', 4, 'd6_scouter: the jobs due at 1.86, the scouter locked on Anika\'s row (about 2.5 on the row); "I fix bikes. I don\'t do computers." as a single line, up to about 4', [L('ep1_fix'), L('ep1_ask')]),
    about: 'Monday 08:52: Thursday\'s thread (the plan, Theo\'s two bubbles), Hold to talk hovered (talk3 - 0.3) and held for "I fix bikes. I don\'t do computers." (Listening, the words), his bubble at bubble3 (a turn with no reply), held for "Can you tell me what\'s due tomorrow..." , his bubble at bubble4, Thinking, the live line on the run\'s clock from ep1_live, the answer (the jobs due, Anika\'s row flagged, his words whole) at ep1_jobs, the turn\'s end at the line\'s end, held through the scouter',
    ranges: [[M('ep1_desk') - .05, M('ep1_scouter_out') + .05]],
    state: (() => {
      const moments = [hold(-Infinity, thuEnd), go(M('bubble3'), t3, t3end), hold(M('bubble4'), due), go(M('ep1_live'), call, ans - 1),
        hold(M('ep1_jobs'), ans), hold(off(L('ep1_answer')), dueEnd)];
      return t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [TK('ep1_fix'), TK('ep1_ask')], [[M('talk3') - .3, Infinity]]) });
    })() };
  // ── unlock, 08:55-08:56 (EP. 2): the answer; his order held, his bubble, "Theo built the system a way to order..." whole at
  //    its onset; the key card rising at ep2_key_card; "Give him the key" hovered once the hand is there and pressed at
  //    ep2_key_click ("Go right ahead."); Fitting the new key on the run's clock; the order card (its own approval: 10 x
  //    Brake pads from Madison, 65.00) at ep2_order_card; "Order them" hovered and pressed at ep2_order_click (silent);
  //    the receipt, order no. 3, with the call's result; the run on under the text box ──
  const ord = R.ts(L('ep2_order')), a2 = R.asked('a2'), ordEnd = after(ord, 'turn.end');
  {
    const ck = M('ep2_key_click'), oc = M('ep2_order_click'), k1 = sel('a1'), k2 = sel('a2'), hes = M('ep2_hover') + NEAR;
    const moments = [hold(-Infinity, dueEnd), hold(M('bubble6'), ord), hold(on(L('ep2_key')), R.say(L('ep2_key'))), hold(M('ep2_key_card'), 'a1', { open: ['a1'] }),
      go(ck + .12, answered('a1'), a2 - 1), hold(M('ep2_order_card'), 'a2', { open: ['a2'] }),
      go(oc + .12, after(answered('a2'), 'tool.result'), ordEnd)];
    T.unlock = { ...base, ...present('light', 3), clock: ['08:56', D_STAMPS],
      ...info('Mon 23 Nov', '08:55-08:56', 3, 'd3_learned_order_parts: the key given and the receipt at 2.0, the text box under them', [L('ep2_order')]),
      about: 'Monday 08:55: the answer; Hold to talk hovered and held for "Alright, order ten from Madison, then.", his bubble, "Theo built the system a way to order. I\'d need the key. Shall I?" whole at its onset, the key card rising at ep2_key_card, "Give him the key" hovered from ep2_hover + 0.7 and pressed at ep2_key_click, Fitting the new key on the run\'s clock; the order card (Order 10 x Brake pads, From Madison, 65.00, 6.50 each) at ep2_order_card, "Order them" hovered from ep2_order_hover and pressed at ep2_order_click, the receipt (order no. 3, with your click) and the run on to the box\'s end',
      ranges: [[M('ep2_desk') - .05, M('ep2_box_out') + .05]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [TK('ep2_order')], [[M('talk6') - .3, M('ep2_hover')]]),
        ...first(t >= hes && t < ck ? { hover: { box: 'primary', sel: k1 } } : null, click(t, ck, 'primary', k1),
          t >= M('ep2_order_hover') && t < oc ? { hover: { box: 'primary', sel: k2 } } : null, click(t, oc, 'primary', k2)) }) };
  }
  // ── compose, 10:41 / 11:58 / 13:30 / 14:20 (EP. 3): three hand-backs, each its text card clicked (Sofia's held in full;
  //    Kwame's and Jana's cut in at their words, time passing across each cut, so each range opens settled); the record
  //    answered on the montage's last stop, READY the turn's end; the offer whole at its onset; the shortcut card (its
  //    three steps) at ep3_offer_card, open through FU and SION; his hand reaches for its yes as he says "Can you?"
  //    (ep3_reach) and rests there; the click on HA! (ep3_fuse_click): the card becomes its kept line, Joining the steps
  //    into one on the run's clock under the aura; as it fades (ep3_fusion_out) the join is done (the run's 45 s);
  //    "Tom's Brompton." held, his bubble, his card (the new shortcut, for job 4481), its yes at ep3_tom_click, the run on
  //    to the cut to the cafe ──
  const so = R.ts(L('ep3_sofia')), kw = R.ts(L('ep3_kwame')), ja = R.ts(L('ep3_jana')), tom = R.ts(L('ep3_tom'));
  const soEnd = after(so, 'turn.end'), kwEnd = after(kw, 'turn.end'), offer = R.say(L('ep3_offer')), a11 = R.asked('a11');
  const cdone = R.first('growth.compose.done'), tomEnd = after(tom, 'turn.end');
  {
    const hb = (k, msg, rec, end) => {           // one hand-back: its text card, the click, the record on the last stop, READY
      const c = M(`ep3_hb${k}_click`);
      return [hold(M(`ep3_hb${k}_card`), msg, { open: [msg] }), go(c + .12, answered(msg), R.asked(rec) - 1),
        go(M(`ep3_hb${k}_stop4`), answered(rec), end), hold(M(`ep3_hb${k}_ready`), end)];
    };
    const moments = [hold(-Infinity, ordEnd), hold(M('bubble9'), so), ...hb(1, 'a5', 'a6', soEnd),
      hold(M('ep3_cut2'), soEnd), hold(M('bubble10'), kw), ...hb(2, 'a7', 'a8', kwEnd),
      hold(M('ep3_cut3'), kwEnd), hold(M('bubble11'), ja), ...hb(3, 'a9', 'a10', offer - 1),
      hold(on(L('ep3_offer')), offer), hold(M('ep3_offer_card'), 'a11', { open: ['a11'] }),
      go(M('ep3_fuse_click') + .12, answered('a11'), cdone - 1), go(M('ep3_fusion_out'), cdone, tom - 1),
      hold(M('bubble14'), tom), hold(M('ep3_tom_card'), 'a12', { open: ['a12'] }), go(M('ep3_tom_click') + .12, answered('a12'), tomEnd)];
    const cks = [[M('ep3_hb1_click'), sel('a5')], [M('ep3_hb2_click'), sel('a7')], [M('ep3_hb3_click'), sel('a9')], [M('ep3_fuse_click'), sel('a11')], [M('ep3_tom_click'), sel('a12')]];
    const cutOf = { [L('ep3_kwame')]: M('ep3_cut2'), [L('ep3_jana')]: M('ep3_cut3') };   // a press off screen: the button shows held from the cut in
    const fuseHover = M('ep3_reach') + NEAR;            // "Can you?": his hand reaches for the card as he says it, and rests on the yes
    const leave = c => c - .15 - NEAR;                  // the hand leaves Hold to talk for a card above it
    T.compose = { ...base, ...present('light', 3), clock: ['14:20', D_STAMPS],
      boxes: { ...KEPT, chip1: '.card.choice .chain .node:nth-child(1)', chip2: '.card.choice .chain .node:nth-child(2)', chip3: '.card.choice .chain .node:nth-child(3)', chain: '.card.choice .chain' },
      ...info('Mon 23 Nov', '10:41, 11:58, 13:30, 14:20', 3, 'd7_fusion: the shortcut card at 1.72 with its three steps (chip1-chip3); a card read at about 2', [L('ep3_sofia'), L('ep3_kwame'), L('ep3_jana'), L('ep3_tom')]),
      about: 'Monday, three hand-backs as a montage: 10:41, Hold to talk hovered and held for "Barnaby - Sofia\'s bike\'s done.", his bubble, Thinking; her text card (the keys given above it) at ep3_hb1_card, "Yes, send it" pressed at ep3_hb1_click, the text sent, the record answered at the last stop, the turn\'s end at READY; CUT to 11:58 (in at "Kwame\'s.", held): the same for Kwame; CUT to 13:30 (in at "And Jana\'s."): the same for Jana; "That\'s three bikes handed back..." whole at its onset; the shortcut card ("Hand back a bike in one step", its three steps) at ep3_offer_card, open with its three steps through FU and SION, its yes hovered from ep3_reach + 0.7 (as he says "Can you?") and pressed on HA! (ep3_fuse_click): the card becomes its kept line, Joining the steps into one on the run\'s clock; as the aura fades (ep3_fusion_out) the join done (the run\'s 45 s); "Tom\'s Brompton." held, his bubble, his card (job 4481, the three steps) at ep3_tom_card, pressed at ep3_tom_click, the run on to the cut to the cafe',
      ranges: [[M('ep3_desk') - .05, M('ep3_cut2') - FR], [M('ep3_cut2'), M('ep3_cut3') - FR], [M('ep3_cut3'), M('ep3_cafe') + .05]],
      state: t => ({ ...resolve(momentAt(moments, t), t),
        ...talkAt(t, [TK('ep3_sofia'), TK('ep3_kwame'), TK('ep3_jana'), TK('ep3_tom')].filter(b => !(b.press_offscreen && t < cutOf[b.line])),
          [[M('talk9') - .3, leave(cks[0][0])], [M('talk10_up'), leave(cks[1][0])], [M('talk11_up'), leave(cks[2][0])], [M('talk14') - .3, leave(cks[4][0])]]),
        ...first(t >= fuseHover && t < cks[3][0] ? { hover: { box: 'primary', sel: cks[3][1] } } : null, ...cks.map(([c, s]) => click(t, c, 'primary', s))) }) };
  }
  // ── build, 16:14-16:16 (EP. 4): the 14:20 thread; his question held, his bubble; "I could write it, if you like." whole at
  //    its onset, his turn's end; "You can do that?" held, his bubble, Thinking; the plan on a copy at ep4_offer; six jump
  //    cuts on ep4_tick1-6, each a state of the plan's steps (the last event of each, its timer the run's own, on at 1x);
  //    the Build card and "Done..." at ep4_card, the eased scroll to its buttons on "Shall I add it?"; "Mm-hmm. Add it."
  //    held: a spoken answer to the card, no bubble, no new request (barnaby/policy.py refuses a spoken yes on a
  //    click-only card aloud); his words stay settled in the composer until the app's quiet (4 s after he lets go,
  //    ui/app.js hear.stop), through the reply at its onset; "Yes, add it" hovered from ep4_cursor + 0.9 and pressed at
  //    ep4_add_click; Adding it on the run's clock, the receipt's head in view, into the evolution ──
  const q = R.ts(L('ep4_who')), could = R.say(L('ep4_could')), qEnd = after(could, 'turn.end'), cd = R.ts(L('ep4_can_do')), B0 = R.first('growth.build.started');
  const a13 = R.asked('a13'), needs = R.say(L('ep4_needs'));
  const QUIET = 4;                                      // ui/app.js hear.stop: heard words with nothing to land on go 4 s after the release
  const answer = k => { const b = TK(k); return { ...b, bubble: b.release + QUIET }; };   // a card answer the app refuses: no landing
  // the plan's states, as the app ticks them (planBuildStep): 0 the copy made; 1 Theo's checks pass (reading); 2 writing;
  // 3 writing checks; 4 written (running every check); 5 every check passes; 6 the piece named and explained
  const phaseOf = e => {
    const d = e.data || {}, t = String(d.target || '');
    if (d.phase) return d.phase;
    if (/\bpytest\b(?!\.)|npm (run )?test|go test|cargo test|unittest/.test(t)) return 'check';
    if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(d.tool)) return /(^|[\\/])tests?[\\/]|(^|[\\/])test_[^\\/]*$|_test\.\w+$|\.test\.\w+$/.test(t) ? 'test' : 'write';
    return 'read';
  };
  const rank = [];
  { let r = 0, ph = 0; for (let i = B0; i < a13; i++) {
    const e = E[i];
    if (e.type === 'growth.build.baseline') r = Math.max(r, 1);
    else if (e.type === 'growth.build.step') { const p = { read: 1, write: 2, test: 3 }[phaseOf(e)] || 0; if (p > ph) { ph = p; r = Math.max(r, p); } }
    else if (e.type === 'growth.build.written') r = Math.max(r, 4);
    else if (e.type === 'growth.build.tested') r = Math.max(r, 5);
    else if (e.type === 'growth.build.explained') r = Math.max(r, 6);
    rank.push([i, r]);
  } }
  const TICK = [1, 2, 3, 4, 5, 6].map(r => { const hits = rank.filter(x => x[1] === r); if (!hits.length) throw new Error(`the build has no plan state ${r}`); return hits[hits.length - 1][0]; });
  {
    const ck = M('ep4_add_click'), c0 = ck + .12, card = sel('a13');
    const ticks = TICK.map((i, k) => {                  // each at the run's own elapsed time (a second on where it stayed)
      const tm = M(`ep4_tick${k + 1}`), s = E[i].ts - E[B0].ts, nx = E[i + 1] ? E[i + 1].ts - E[B0].ts : s, at = nx - s > 1.2 ? s + Math.min(1.5, (nx - s) / 2) : s;
      return hold(tm, i, { run0: at - s });
    });
    const RECEIPT = { anchor: '.receipt.cat-build', keep: '.receipt.cat-build .head' };
    const moments = [hold(-Infinity, tomEnd), hold(M('bubble' + L('ep4_who')), q), hold(on(L('ep4_could')), could), hold(off(L('ep4_could')), qEnd), hold(M('bubble' + L('ep4_can_do')), cd),
      hold(M('ep4_offer'), B0), ...ticks,
      hold(M('ep4_card'), 'a13', { open: ['a13'], scrollTo: { to: 'foot:#card-a13', at: M('ep4_shall'), dur: .9 } }),
      hold(on(L('ep4_needs')), needs, { open: ['a13'], arriveTo: { near: 'bottom', keep: '.msg.barnaby:not(.pending):not(.intro)' } }),
      go(c0, answered('a13'), R.first('growth.build.done'), { arriveTo: RECEIPT })];
    T.build = { ...base, ...present('light', 3), clock: ['16:14', D_STAMPS], boxes: { ...KEPT, plan_doing: '.plan-build .ps.doing', plan_steps: '.plan-build .plan-steps' },
      ...info('Mon 23 Nov', '16:14-16:16', 3, 'd8_activate: the Build card at 1.74 beside the spell card; the plan\'s ticks in jump cuts at about 2 to 2.5', [L('ep4_who'), L('ep4_can_do'), L('ep4_add')]),
      about: 'Monday 16:14: the 14:20 thread, Hold to talk hovered and held for "Okay, who\'s got too much on this week?", his bubble, "I could write it, if you like." whole at its onset, "You can do that?" held, his bubble, Thinking; the plan on a copy at ep4_offer; ticks 1-6 (ep4_tick1-6) each a state of its steps (Theo\'s checks pass, writing, writing checks, running every check, 23 of 23, named), its timer the run\'s; the Build card and "Done. It only reads..." at ep4_card, the eased scroll to its buttons on "Shall I add it?" (0.9 s), "Mm-hmm. Add it." held as a spoken answer to the card (no bubble, the request unchanged; his words settled in the composer until 4 s after he lets go), "That one needs your click, Martin..." at its onset, "Yes, add it" hovered from ep4_cursor + 0.9 and pressed at ep4_add_click ("fussy"), Adding it on the run\'s clock, the receipt\'s head in view',
      ranges: [[M('ep4_desk') - .05, M('evo_in') + .8]],
      state: t => ({ ...resolve(momentAt(moments, t), t),
        ...talkAt(t, [TK('ep4_who'), TK('ep4_can_do'), answer('ep4_add')], [[M('talk' + L('ep4_who')) - .3, M('ep4_soon_click') - .15 - FAR], [M('talk' + L('ep4_can_do')) - .3, M('ep4_offer')], [M('talk' + L('ep4_add')) - .3, M('ep4_cursor') + .9 - NEAR]]),
        ...first(t >= M('ep4_cursor') + .9 && t < ck ? { hover: { box: 'primary', sel: card } } : null, click(t, ck, 'primary', card)) }) };
  }
  // ── proof, 16:21: after the evolution (a cut), the window short (1280x440 CSS) as A's proof frame has it, so that once
  //    the bars are in his request has scrolled under the pin: the receipt; "Go on, then. Who's got too much this week?" held,
  //    his bubble at proof_pin (a new turn, the request pinned over the hour bars), the work line on the run's clock;
  //    the hour bars and "Dev's carrying thirty-one hours..." at its onset (the app shows the result as his work line
  //    closes, with his words), the request pinned above them; at the line's end the reassign's first change card (the
  //    key given by click before it, as the run had it: the cut skips its card); "Good idea." held as a spoken answer
  //    to that card: no bubble, his words land on it (approval.resolved by voice) at bubble24; the run on at 1x (the
  //    second change by click, as the run had it) ──
  const bdone = R.first('growth.build.done'), wl = after(bdone, 'tool.call'), ask2 = R.ts(L('proof_ask')), dev = R.say(L('proof_dev'));
  const moveEnd = after(dev, 'turn.end');
  if (ask2 > wl) throw new Error('the fixture asks again after the workload');
  {
    const moments = [hold(-Infinity, ask2 - 1, { from: M('proof_in') }), go(M('bubble' + L('proof_ask')), ask2, dev - 1), hold(on(L('proof_dev')), dev),
      hold(off(L('proof_dev')), 'a15', { open: ['a15'] }), go(M('bubble' + L('proof_idea')), answered('a15'), moveEnd)];
    const H = 440;
    T.proof = { ...base, ...present('light', 3), vp: { width: 1280, height: H, deviceScaleFactor: 3 }, clock: ['16:21', D_STAMPS], boxes: { ...KEPT, bars: '.sticker' },
      ...info('Mon 23 Nov', '16:21', 3, `d4_proof: the hour bars and his words at 2.03 (A's frame, 1280x532); this window is ${H} high so the request is pinned over the bars, so the shot fills the 1920x1080 stage from ${(1080 / H).toFixed(2)} up`, [L('proof_ask'), L('proof_idea')]),
      about: `Monday 16:21, after the evolution, in a window ${H} CSS high (so the request pins over the bars, as A's proof frame has it): the build's receipt, Hold to talk hovered and held for "Go on, then. Who's got too much this week?", his bubble at proof_pin (a new turn), the work line on the run's clock, the hour bars (Booked this week: Dev 31 h of 20, Ravi, Priya) and "Dev's carrying thirty-one hours..." at its onset, the request pinned above them ("You asked: So. Who's got too much on this week?"); at the line's end the reassign's first change card (give job 4471 to Priya; the key given above it by click, as the run had it), "Good idea." held as a spoken answer to it (no bubble), his words landing on it at bubble24: You said yes (by voice); the second change by click, as the run had it, the run on`,
      ranges: [[M('proof_in') - .05, M('proof_out') + .05]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [TK('proof_ask'), TK('proof_idea')], [[M('talk' + L('proof_ask')) - .3, Infinity]]) }) };
    T.proof.manifest.zoom.fill = +(1080 / H).toFixed(3);   // the camera scale at which this capture fills the stage's height
  }
  // ── tue, Tuesday 08:35: a new conversation (Monday's under Earlier conversations, "Yesterday, 16:23": the conversation
  //    was last used for the post-credits order), Priya's press, Listening, her words, her bubble, "Guilty." whole at its
  //    onset, the turn's end; held through the freeze ──
  {
    const pr = R.ts(L('tue_priya')), split = [{ at: { index: pr - 1 }, when: 'Yesterday, 16:23' }], gu = R.say(L('tue_guilty'));
    const moments = [hold(-Infinity, pr - 1, { split }), hold(M('bubble' + L('tue_priya')), pr, { split }), hold(on(L('tue_guilty')), gu, { split }), hold(off(L('tue_guilty')), after(gu, 'turn.end'), { split })];
    T.tue = { ...base, ...present('light', 4), clock: ['08:35', D_STAMPS],
      ...info('Tue 24 Nov', '08:35', 4, 'd5_to_be_continued: her line and "Guilty." filling the frame (about 2.4 across both; her bubble alone about 3.5 to 4)', [L('tue_priya')]),
      about: 'Tuesday 08:35: a new conversation (the welcome, Monday\'s thread under Earlier conversations, Yesterday, 16:23), Hold to talk hovered and held for "So you\'re why I\'ve got two wheel builds on my first day?" (Listening, the words), her bubble at bubble25, "Guilty." whole at its onset, the turn\'s end; held through the freeze (tue_freeze)',
      ranges: [[M('tue_in') - .05, M('tue_freeze_out') + .05]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...(t >= on(L('tue_guilty')) ? { noLeave: true } : {}), ...talkAt(t, [TK('tue_priya')], [[M('talk' + L('tue_priya')) - .3, Infinity]]) }) };
  }
  // ── post, later that Monday (16:23): the reassign's thread; "Barnaby. Order four hundred brake pads." held, his bubble;
  //    "Four hundred, Martin?" whole at its onset; the order card for 400 x Brake pads (2,600.00) at post_card; his hand
  //    drifts to Not now (post_pointer), hovers it, presses it at post_click; the card becomes its kept line ("Not now:
  //    ..."), the call's result is the refusal, Thinking on the run's clock (his reply is not in D) ──
  {
    const po = R.ts(L('post_order')), ns = sel('a17', 'secondary'), pc = M('post_click');
    const moments = [hold(-Infinity, moveEnd), hold(M('bubble' + L('post_order')), po), hold(on(L('post_four')), R.say(L('post_four'))), hold(M('post_card'), 'a17', { open: ['a17'] }),
      go(pc + .12, answered('a17'), after(answered('a17'), 'turn.end') - 1)];
    T.post = { ...base, ...present('light', 3), clock: ['16:23', D_STAMPS], boxes: { ...KEPT },
      ...info('Mon 23 Nov', '16:23 (a little after the reassign, 16:21)', 3, 'the order card and Not now at about 2 (as d3, d7); "Four hundred, Martin?" larger', [L('post_order')]),
      about: 'Monday, later (16:23): the reassign\'s thread, Hold to talk hovered and held for "Barnaby. Order four hundred brake pads." (the words: spread until the take exists), his bubble at bubble27, "Four hundred, Martin?" whole at its onset, the order card (Order 400 x Brake pads (Shimano resin, pair)? From Madison, 2,600.00, 6.50 each) at post_card, Not now hovered from post_pointer + 0.7 and pressed at post_click; the card becomes its kept line (Not now: 400 x Brake pads... from Madison, 16:23), the call\'s result (the person declined), Thinking on the run\'s clock',
      ranges: [[M('post_in') - .05, Math.min(M('post_out') + .05, cues.duration)]],
      state: t => ({ ...resolve(momentAt(moments, t), t), ...talkAt(t, [TK('post_order')], [[M('talk' + L('post_order')) - .3, M('post_pointer')]]),
        ...first(t >= M('post_pointer') + NEAR && t < pc ? { hover: { box: 'secondary', sel: ns } } : null, click(t, pc, 'secondary', ns)) }) };
  }
  // Theo's 2009 pages, where D shows them: the shop PC look page (the states rough cut 1's desk and the style frames
  // use), 1920x1080 CSS (the 1280x720 desktop at 1.5) at 2x, so a push-in to 2x on the 1920 stage stays 1:1
  const pages = { out: path.join(D, 'assets', 'realapp', 'pages'), css: [1920, 1080], scale: 2, list: [
    { name: 'reports_soon', state: 'shop-reports-soon', about: 'EP. 4: Theo\'s "Reports (coming soon!!)" page, Mon 16:14 (the crash zoom)' },
    { name: 'po', state: 'shop-po', about: 'EP. 2: Purchase Orders with order no. 3 (the run\'s order, highlighted), Mon 08:56' },
    { name: 'reports', state: 'shop-reports', about: 'EP. 4 and the proof: the built Reports page with the Workload tab, Mon 16:16' }] };
  return { T, K, cues, pages, serve: { [D_FIXTURE]: () => fs.readFileSync(fxFile) }, out: path.join(D, 'assets', 'realapp', 'track'),
    check: fxArg ? null : path.join(D, 'd_fixture.js') };
}

// D's pages: Theo's 2009 pages as stills (no backend; the look page in this process's static server), the middle dots
// in their text made commas as D's comps make them (video/ad/d/look: the ad's copy rule), counted in the manifest
async function capturePages(browser, BASE, P) {
  fs.mkdirSync(P.out, { recursive: true });
  const page = await browser.newPage(), rows = [], flags = new Set();
  await page.setViewport({ width: P.css[0], height: P.css[1], deviceScaleFactor: P.scale });
  for (const p of P.list) {
    const url = `/video/v2/look/shop-pc/index.html?state=${p.state}&blur=0`;
    await page.goto(BASE + url, { waitUntil: 'load' });
    await page.waitForFunction(() => document.body.dataset.ready === '1', { timeout: 15000 });
    const dots = await page.evaluate(() => {
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), dot = String.fromCharCode(0xb7), found = [];
      for (let n; (n = tw.nextNode());) if (n.nodeValue.includes(dot)) { found.push(n.nodeValue.trim().slice(0, 60)); n.nodeValue = n.nodeValue.split(new RegExp('\\s*' + dot + '\\s*')).join(', '); }
      return found;
    });
    await sleep(150);
    const file = `${p.name}.png`;
    await page.screenshot({ path: path.join(P.out, file) });
    const left = await page.evaluate(() => { const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; for (let n; (n = tw.nextNode());) if (/[·•⋅]/.test(n.nodeValue) && n.parentElement && n.parentElement.getClientRects().length) out.push(n.nodeValue.trim().slice(0, 60)); return out; });
    if (left.length) flags.add(`${p.name}: middle dots left: ${left[0]}`);
    rows.push({ ...p, file, url, css: P.css, scale: P.scale, px: [P.css[0] * P.scale, P.css[1] * P.scale], dots_made_commas: dots.length, dots_left: left });
    console.log(`pages: ${file}  ${p.state}${dots.length ? `  (${dots.length} middle dots made commas)` : ''}`);
  }
  fs.writeFileSync(path.join(P.out, 'pages.json'), JSON.stringify({ about: 'Theo\'s 2009 pages as concept D shows them: the shop PC look page (video/v2/look/shop-pc) in the states rough cut 1 and the style frames use; zoom ceiling 2 on the 1920x1080 stage (1920x1080 CSS at 2x)', generated: new Date().toISOString(), pages: rows }, null, 1));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#26231f;color:#eee;font:13px/1.3 Segoe UI,sans-serif}h1{font-size:19px;margin:0 0 10px}.g{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;background:#111;padding:3px}img{display:block;height:300px}figcaption{font-size:12px;color:#ccc;padding-top:3px}</style><h1>D's pages: Theo's 2009 pages, ${P.css.join('x')} CSS at ${P.scale}x</h1><div class="g">` +
    rows.map(r => `<figure><img src="/capture/pages/${esc(r.file)}"><figcaption>${esc(r.name)}: ${esc(r.about)}</figcaption></figure>`).join('') + '</div>';
  const sh = await browser.newPage();
  await sh.setViewport({ width: 1700, height: 400, deviceScaleFactor: 1 });
  await sh.setRequestInterception(true);
  sh.on('request', rq => { const u = new URL(rq.url()).pathname; if (u === '/capture/pages.html') return rq.respond({ status: 200, contentType: 'text/html', body: html }); if (u.startsWith('/capture/pages/')) return rq.respond({ status: 200, contentType: 'image/png', body: fs.readFileSync(path.join(P.out, decodeURIComponent(u.slice(15)))) }); rq.continue(); });
  await sh.goto(BASE + '/capture/pages.html', { waitUntil: 'networkidle0' });
  await sh.screenshot({ path: path.join(P.out, '_sheet.jpg'), type: 'jpeg', quality: 82, fullPage: true });
  await sh.close(); await page.close();
  return { set: 'pages', frames: rows.length, unique: rows.length, moving: 0, px: [P.css[0] * P.scale, P.css[1] * P.scale], from: 0, to: 0, flags: [...flags].join('; ') };
}

// ── in the page: an element's top in the column's own coordinates (whatever the scroll; the app's sub-pixel rest in) ──
function anchorTop(sel) {
  const sc = document.querySelector('main.grid'), a = [...document.querySelectorAll(sel)].pop();
  if (!a) return null;
  return a.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - (parseFloat(sc.style.getPropertyValue('--film-sub')) || 0);
}

// ── in the page: the lines of text in the column that its top or bottom edge, or the pinned request, cuts (a read-only
//    check: it moves nothing) ──
function cutLines() {
  const sc = document.querySelector('main.grid'), r = sc.getBoundingClientRect();
  let top = r.top + sc.clientTop; const bot = top + sc.clientHeight;
  const pin = document.body.classList.contains('pinned') && document.querySelector('.pin-in');
  if (pin) top = Math.max(top, pin.getBoundingClientRect().bottom);
  const shown = n => { if (n.checkVisibility && !n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; for (let e = n; e && e !== sc; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) return false; } return true; };
  const tw = document.createTreeWalker(sc, NodeFilter.SHOW_TEXT), range = document.createRange(), cut = [];
  for (let t; (t = tw.nextNode());) {
    if (!t.nodeValue.trim()) continue;
    const p = t.parentElement; if (!p || p.closest('#map') || (pin && pin.contains(p)) || !shown(p)) continue;
    range.selectNodeContents(t);
    for (const q of range.getClientRects()) if (q.height > .5 && ((q.top < top - .5 && q.bottom > top + .5) || (q.top < bot - .5 && q.bottom > bot + .5))) { cut.push(t.nodeValue.trim().slice(0, 40)); break; }
  }
  return cut;
}

// ── in the page: apply a frame's state (everything but the seek); what it shows, for the manifest and the dedupe ──
function applyFrame(o) {
  const F = window.barnabyFilm, sc = document.querySelector('main.grid');
  if (o.theme) F.theme(o.theme);
  F.panel(o.panel == null ? false : o.panel);
  F.sheet(!!o.sheet, o.sheet && o.sheetT != null ? { t: o.sheetT } : undefined);
  if (o.sheet && o.sheetScroll) {                     // the sheet eased to show an element whole (the app's ease)
    const m = document.getElementById('map'), n = document.querySelector(o.sheetScroll.to);
    if (n) {
      const to = Math.max(0, Math.min(m.scrollHeight - m.clientHeight, n.getBoundingClientRect().bottom - m.getBoundingClientRect().bottom + m.scrollTop + 12));
      if (m.dataset.filmTo == null || o.sheetScroll.t <= 0) { m.dataset.filmFrom = String(m.scrollTop); m.dataset.filmTo = String(to); }
      const k = Math.min(1, Math.max(0, o.sheetScroll.t / o.sheetScroll.dur)), e = 1 - Math.pow(1 - k, 3);
      m.scrollTop = +m.dataset.filmFrom + (+m.dataset.filmTo - +m.dataset.filmFrom) * e;
    }
  } else { const m = document.getElementById('map'); delete m.dataset.filmTo; delete m.dataset.filmFrom; }
  if (o.type) for (const [k, v] of Object.entries(o.type)) { const n = document.querySelector(`#connect-form [name="${k}"]`); if (n && n.value !== v) F.type(`#connect-form [name="${k}"]`, v); }
  const want = o.focus ? document.querySelector(o.focus) : null;
  if (want && document.activeElement !== want) want.focus({ preventScroll: true });
  if (!want && document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (o.elapsed != null) F.elapsed(o.elapsed);
  F.phase(o.phase);
  // a held line: Listening, then the words heard; let go: the words settle (a seek, the bubble's, clears them)
  if (o.listen) F.listen(true); else if (document.getElementById('talk').classList.contains('on')) F.listen(false);
  if (o.interim) F.interim(o.interim);
  document.querySelectorAll('.film-hover, .film-press').forEach(n => n.classList.remove('film-hover', 'film-press'));
  const h = o.press || o.hover;
  if (h) { const n = document.querySelector(h.sel); if (n) { n.classList.add('film-hover'); if (o.press) n.classList.add('film-press'); } }
  const r = F.arrive(o.arriveSec, { from: o.from, to: o.to, last: o.last, delay: o.delay || 0 });   // the newest arrival's rise, the column's glide
  // D: a seek replays the run from its start, so in a new conversation every arrival "replaces" the welcome again (the
  // replay rebuilds it and the first message takes it away); where the frame before no longer showed it, its fading
  // copy is the replay's, not the app's, and is not drawn
  if (o.noLeave) { const lv = document.querySelector('.col-leaving'); if (lv) lv.style.opacity = '0'; }
  let sc2 = null;
  if (o.scrollTo && o.scrollT != null && o.scrollT >= 0) sc2 = F.scroll(o.scrollTo.to, { t: o.scrollT, dur: o.scrollTo.dur });   // an eased scroll
  const mv = F.moving(); if (o.sheet && o.sheetScroll && o.sheetScroll.t >= 0 && o.sheetScroll.t <= o.sheetScroll.dur) { mv.any = true; mv.scrolling = true; }
  const exact = sc.scrollTop - (parseFloat(sc.style.getPropertyValue('--film-sub')) || 0);   // the app's sub-pixel scroll
  return F.done().then(() => ({ scroll: exact, arrive: r, eased: sc2, moving: mv, sheetScroll: document.getElementById('map').scrollTop,
    sig: JSON.stringify([sc.innerText.length, [...document.querySelectorAll('.act-time, .plan-time, .ps-time')].map(n => n.textContent).join('|'),
      [...document.querySelectorAll('#connect-form input')].map(i => i.value).join('|'), document.activeElement && document.activeElement.name,
      document.documentElement.dataset.theme, document.body.className, document.getElementById('map').hidden, Math.round(sc.scrollTop * 4) / 4,
      document.getElementById('status-text').textContent, document.querySelector('.input .heard') && document.querySelector('.input .heard').textContent,
      document.querySelector('#connect-form .cprog') && document.querySelector('#connect-form .cprog').textContent, document.getElementById('map').scrollTop]) }));
}

// --dry: every frame's state (each set's state function on its ranges, at 24 fps) and the set's own settings, hashed
// per set; no server, no browser, nothing written. --dry=<file>: write the hashes there, or, if it exists, compare
// with them (exit 1 on any difference): the proof that a change to this script leaves the captures as they were.
function dryRun(T, want) {
  const out = {};
  for (const name of want) {
    const set = T[name], h = crypto.createHash('sha1');
    h.update(JSON.stringify(set, (k, v) => (typeof v === 'function' ? undefined : v)));
    let n = 0, was = null;
    const show = (process.env.DRY_SHOW || '').split(',').includes(name);   // DRY_SHOW=set,...: print each change of moment
    for (const [a, b] of set.ranges) for (let f = Math.ceil(a * FPS - 1e-6); f <= Math.floor(b * FPS + 1e-6); f++) {
      const st = set.state(f / FPS); h.update(f + ':' + JSON.stringify(st) + '\n'); n++;
      const k = JSON.stringify([st.seek, st.open, st.listen, st.hover && st.hover.box, st.press && st.press.box, !!st.interim, st.sheet]);
      if (show && k !== was) console.log(`  ${(f / FPS).toFixed(3)} ${k}${st.elapsed != null ? ' el ' + st.elapsed.toFixed(2) : ''}`);
      was = k;
    }
    out[name] = { frames: n, sha1: h.digest('hex').slice(0, 16) };
    console.log(`${name.padEnd(8)} ${String(n).padStart(5)} film frames  ${out[name].sha1}`);
  }
  const file = typeof arg('dry') === 'string' ? path.resolve(String(arg('dry'))) : null;
  if (!file) return;
  if (!fs.existsSync(file)) { fs.writeFileSync(file, JSON.stringify(out, null, 1)); console.log('wrote', file); return; }
  const was = JSON.parse(fs.readFileSync(file, 'utf8')), diff = Object.keys({ ...was, ...out }).filter(k => JSON.stringify(was[k]) !== JSON.stringify(out[k]));
  if (diff.length) { console.log('CHANGED:', diff.join(', ')); process.exitCode = 1; } else console.log(`every set as in ${file}`);
}

async function tracks() {
  const plan = trackPlan(), { T, K, cues } = plan;
  TRACK_OUT = arg('out') ? path.resolve(String(arg('out'))) : plan.out;
  const all = Object.keys(T).concat(plan.pages ? ['pages'] : []);   // a plan's stills of Theo's pages (D's), if it has them
  const want = typeof arg('track') === 'string' ? String(arg('track')).split(',').map(x => x.trim().toLowerCase()) : all;
  for (const k of want) if (!T[k] && !(k === 'pages' && plan.pages)) throw new Error(`no set ${k} (sets: ${all.join(', ')})`);
  if (arg('dry')) return dryRun(T, want.filter(k => T[k]));
  if (plan.check) execFileSync(process.execPath, [plan.check, '--check'], { stdio: 'inherit' });   // the fixture is current
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const srv = http.createServer((rq, rs) => {
    let u = decodeURIComponent(new URL(rq.url, 'http://x').pathname);
    const send = (body, type) => { rs.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); rs.end(body); };
    if (u === '/') u = '/ui/index.html';
    if (plan.serve[u]) return send(plan.serve[u](), 'application/json');   // the fixtures (film-run.json, Lisbon's, the ad's)
    if (u.startsWith('/capture/sheet/')) { const f = path.join(TRACK_OUT, u.slice('/capture/sheet/'.length)); if (fs.existsSync(f)) return send(fs.readFileSync(f), MIME[path.extname(f)]); rs.writeHead(404); return rs.end(); }
    if (u.startsWith('/api/')) { rs.writeHead(503); return rs.end(); }
    const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); return rs.end(); }
    send(fs.readFileSync(f), MIME[path.extname(f)] || 'application/octet-stream');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${srv.address().port}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--deny-permission-prompts'] });
  const summary = [];
  try {
    for (const name of want) {
      if (name === 'pages') { if (!arg('sheet-only')) summary.push(await capturePages(browser, BASE, plan.pages)); continue; }
      if (!arg('sheet-only')) summary.push(await captureTrack(browser, BASE, name, T[name], cues, K));
      await trackSheet(browser, BASE, name);
    }
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + summary.map(s => `${s.set.padEnd(8)} ${String(s.frames).padStart(4)} film frames, ${String(s.unique).padStart(4)} written (${s.moving} moving), ${s.px.join('x')}, ${s.from.toFixed(2)}-${s.to.toFixed(2)} s${s.flags ? '  ' + s.flags : ''}`).join('\n'));
  console.log('server stopped; tracks in', TRACK_OUT);
}

async function captureTrack(browser, BASE, name, set, cues, K) {
  const vp = set.vp || TSIZE[set.size], dir = path.join(TRACK_OUT, name), BOX = set.boxes ? { ...TBOXES, ...set.boxes } : TBOXES;   // a set's own size and boxes (D's)
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage();
  await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: set.theme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}/?mock=1&film&${set.query}&fixture=${set.fixture}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.barnabyFilm && window.barnabyFilm.ready, { timeout: 15000 });
  if (!(await page.evaluate(() => window.barnabyFilm.ready))) throw new Error('the fixture did not load: ' + set.fixture);
  const F = (fn, ...a) => page.evaluate((fn, a) => window.barnabyFilm[fn](...a), fn, a);
  await F('clock', set.clock[0], set.clock[1]); await F('today', set.today || 'today'); if (set.changes) await F('changes', set.changes);
  const frames = [], flags = new Set(), events = await F('events');
  let seekKey = null, seekAt = 0, from0 = null, to0 = null, last0 = null, prevScroll = null, lastSig = null, n = 0, moving = 0;
  let glide = null, delay0 = 0, scrollNum = null;                          // the column's glide under way: {at, from, to, p} (film s, scroll px)
  for (const [a, b] of set.ranges) {
    prevScroll = null; glide = null;                     // a range starts on a cut: no glide into it
    let opening = true;                                  // the range's first frame (set.settle: re-seek, already arrived)
    for (let f = Math.ceil(a * FPS - 1e-6); f <= Math.floor(b * FPS + 1e-6); f++) {
      const t = f / FPS, st = set.state(t), key = JSON.stringify([st.seek, st.open || [], st.split || []]);
      const settle = set.settle && opening; opening = false;
      if (key !== seekKey || settle) {                   // a new moment of the run: seek, then where the column goes
        // an anchored arrival (arriveTo.anchor) that is no cut: where its anchor sits in the column before and after the
        // seek, so the column starts from where it was relative to it (a change above it, like a receipt growing, then
        // moves nothing on screen; the glide takes it on from there). The film's one anchored moment is a cut.
        const anchorSel = set.settle && !st.cut && prevScroll != null && st.arriveTo && typeof st.arriveTo === 'object' && st.arriveTo.anchor ? st.arriveTo.anchor : null;
        const yb = anchorSel ? await page.evaluate(anchorTop, anchorSel) : null;
        await F('seek', st.seek, { ...(st.open ? { open: st.open } : {}), ...(st.split ? { split: st.split } : {}) });
        await F('clock', set.clock[0], set.clock[1]);
        seekKey = key; seekAt = settle ? t - SETTLED : t;   // set.settle: a cut across which time passed, so what the app
        //                                                     shows there has already risen and glided into place
        const bottom = await page.evaluate(() => { const sc = document.querySelector('main.grid'); return Math.max(0, sc.scrollHeight - sc.clientHeight); });
        // where the app settles (the bottom, or a new card's head), nudged to the nearest scroll that cuts no line
        if (st.arriveTo && typeof st.arriveTo === 'object' && st.arriveTo.near === 'bottom') {   // D: the nearest clean scroll to the
          // column's foot that shows it whole (an open card above keeps the app's own scroll on the card)
          await page.evaluate(() => window.barnabyFilm.scroll('bottom'));
          to0 = (await page.evaluate(cleanScroll, { keep: [st.arriveTo.keep], span: 200 })).s;
        } else if (st.arriveTo && typeof st.arriveTo === 'object' && !st.arriveTo.anchor) {   // the nearest clean scroll to the app's own that shows it whole
          to0 = (await page.evaluate(cleanScroll, { keep: [st.arriveTo.keep], span: 200 })).s;
        } else if (st.arriveTo && typeof st.arriveTo === 'object') {   // an element's head just under the pinned request (or the top), whole
          const y = await page.evaluate(() => { const p = document.body.classList.contains('pinned') && document.querySelector('.pin-in'); return p ? Math.round(p.getBoundingClientRect().height) + 10 : 12; });
          to0 = (await page.evaluate(cleanScroll, { keep: [st.arriveTo.keep || st.arriveTo.anchor], anchor: { sel: st.arriveTo.anchor, y }, span: 200 })).s;
        } else if (st.arriveTo !== 'bottom' && set.arriveSpan) {   // a set that wants its arrival near the app's own scroll (D's
          // full frame: a clean scroll within arriveSpan px, strict or text, before a strict one further off, which can
          // leave the newest lines under the composer), else as below
          const near = await page.evaluate(cleanScroll, { keepAlt: [[]], span: set.arriveSpan });
          to0 = near.clean !== 'no' ? near.s : (await page.evaluate(cleanScroll, { keepAlt: [[]], span: 160 })).s;
        } else to0 = st.arriveTo === 'bottom' ? bottom : (await page.evaluate(cleanScroll, { keepAlt: [[]], span: 160 })).s;
        const ya = yb != null ? await page.evaluate(anchorTop, anchorSel) : null;
        from0 = st.cut || prevScroll == null ? to0 : Math.min(prevScroll + (ya != null ? ya - yb : 0), bottom);   // a cut: no glide
        last0 = st.cut ? null : prevScroll;               // the frame before's own scroll: what the arrival replaced was there
        // a new moment while the column is still gliding to the same place (the run's events a frame or two apart: a
        // tool call, its result): the glide carries on where it was rather than starting again (a held frame, then a
        // fresh ease, every time)
        delay0 = 0;
        if (!st.cut && glide && glide.p < 1 && Math.abs(to0 - glide.to) < .75) { from0 = glide.from; to0 = glide.to; delay0 = -(t - glide.at); }
        else glide = { at: t, from: from0, to: to0, p: from0 === to0 ? 1 : 0 };
        // an eased scroll to a clean foot (scrollTo {foot, keep}): the element's foot 16 px above the column's, nudged to
        // the nearest scroll that keeps `keep` whole and cuts no line (the app's 'foot:' takes no account of the pinned
        // request over a card's head)
        scrollNum = null;
        if (st.scrollTo && st.scrollTo.foot) {
          const y = await page.evaluate(sel => { const sc = document.querySelector('main.grid'), n = [...document.querySelectorAll(sel)].pop(); return n ? sc.clientHeight - 16 - n.getBoundingClientRect().height : null; }, st.scrollTo.foot);
          if (y != null) scrollNum = (await page.evaluate(cleanScroll, { keep: st.scrollTo.keep || [st.scrollTo.foot], anchor: { sel: st.scrollTo.foot, y }, span: 60 })).s;
        }
      }
      const typed = set.kb ? K.typedFields(t, { kb: set.kb }) : null;
      const o = { ...st, phase: +t.toFixed(4), arriveSec: t - seekAt, from: from0, to: to0, last: last0, delay: delay0, scrollT: st.scrollTo ? t - st.scrollTo.at : null };
      if (st.scrollTo && st.scrollTo.foot) o.scrollTo = scrollNum != null ? { ...st.scrollTo, to: scrollNum } : null;
      const res = await page.evaluate(applyFrame, o);
      prevScroll = res.scroll; if (glide && res.arrive) glide.p = res.arrive.glide;
      const press = st.press ? st.press.box : null, hover = st.hover ? st.hover.box : null, mv = !!(res.moving && res.moving.any);
      const sig = JSON.stringify([res.sig, press, hover, !!st.listen, st.interim || null]);
      n++;
      if (!mv && sig === lastSig) continue;               // nothing moved, nothing changed: the engine holds the frame before
      lastSig = sig; if (mv) moving++;
      const ins = await page.evaluate(inspect, { boxes: BOX });
      const cover = await page.evaluate(() => { const m = document.getElementById('map'); if (m.hidden) return null; const r = m.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
      if (cover) for (const k of Object.keys(ins.boxes)) {           // under the sheet, unless it is in the sheet
        const b = ins.boxes[k], inSheet = await page.evaluate(sel => [...document.querySelectorAll(sel)].some(n => n.closest('#map')), BOX[k]);
        if (!inSheet && k !== 'sheet' && b.x >= cover.l && b.x <= cover.r && b.y >= cover.t && b.y <= cover.b) delete ins.boxes[k];
      }
      const file = `f${String(f).padStart(5, '0')}.png`;
      await page.screenshot({ path: path.join(dir, file) });
      if (ins.dots.length) flags.add('middle dots: ' + ins.dots[0]);
      if (ins.loading) flags.add('loading');
      const ev = st.seek && typeof st.seek === 'object' ? events[st.seek.index] : null;
      const rec = { file, t: +t.toFixed(5), frame: f, boxes: Object.fromEntries(Object.entries(ins.boxes).map(([k, v]) => [k, { left: v.left, top: v.top, width: v.width, height: v.height }])) };
      if (press) rec.press = press;
      rec.state = { seek: st.seek, event: ev ? ev.type + (ev.data.film_line ? ' ' + ev.data.film_line : '') : st.seek && st.seek.index === -1 ? 'none (first run)' : String(st.seek),
        elapsed: st.elapsed != null ? +st.elapsed.toFixed(3) : null, phase: o.phase, listen: !!st.listen, heard: st.interim ? (st.interim.final ? 'settled' : 'growing') : null,
        hover, press, scroll: +res.scroll.toFixed(3), arrive: +(t - seekAt).toFixed(3), moving: res.moving, sheet: !!st.sheet, panel: ins.panel, theme: st.theme || set.theme,
        timers: ins.timers, stamps: ins.stamps, split: !!st.split, ...(res.sheetScroll ? { sheetScroll: +res.sheetScroll.toFixed(1) } : {}) };
      if (typed) rec.state.typed = typed;
      if (set.cutCheck) {                                // D: the lines of text the column's edges or the pinned request cut
        rec.cut = await page.evaluate(cutLines);
        if (rec.cut.length && !mv) flags.add(`cut at rest: ${rec.cut[0]} (${file})`);
      }
      frames.push(rec);
    }
  }
  if (errors.length) flags.add('page errors: ' + [...new Set(errors)].join(' / ').slice(0, 200));
  const manifest = { set: name, about: set.about, size: set.size, css: [vp.width, vp.height], scale: vp.deviceScaleFactor, px: [vp.width * vp.deviceScaleFactor, vp.height * vp.deviceScaleFactor],
    theme: set.theme, fps: FPS, query: `?mock=1&film&${set.query}&fixture=${set.fixture}`, clock: String(cues.version).slice(0, 60), ranges: set.ranges.map(r => r.map(x => +x.toFixed(3))),
    generated: new Date().toISOString(), ui: { commit: git('rev-parse', '--short', 'HEAD'), dirty: !!git('status', '--porcelain', '--', 'ui') },
    note: 'A frame per film frame while anything moves (barnabyFilm.moving()), else one per change: the engine shows the last frame at or before a film time. Boxes are CSS px of the client (x scale for image px). press names the box shown pressed (a pointer press; Space holds have none). state.typed is lib/keys.js typedFields(t) at the frame. No cursor is drawn: the desk draws it.',
    ...(set.manifest || {}), frames };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1));
  await page.close();
  console.log(`${name}: ${frames.length} frames written for ${n} film frames (${moving} moving)${flags.size ? '  [' + [...flags].join('; ') + ']' : ''}`);
  return { set: name, frames: n, unique: frames.length, moving, px: manifest.px, from: set.ranges[0][0], to: set.ranges[set.ranges.length - 1][1], flags: [...flags].join('; ') };
}

// a contact sheet per set: where a press, a hover, a hold, the sheet or the moment changes, and a sample between
async function trackSheet(browser, BASE, name) {
  const dir = path.join(TRACK_OUT, name), mf = path.join(dir, 'manifest.json');
  if (!fs.existsSync(mf)) return;
  const m = JSON.parse(fs.readFileSync(mf, 'utf8')), fr = m.frames;
  const keep = new Set(fr.filter((x, i) => i === 0 || x.press !== fr[i - 1].press || x.state.hover !== fr[i - 1].state.hover || JSON.stringify(x.state.seek) !== JSON.stringify(fr[i - 1].state.seek) || x.state.listen !== fr[i - 1].state.listen || x.state.heard !== fr[i - 1].state.heard || x.state.sheet !== fr[i - 1].state.sheet).map(x => x.file));
  const step = Math.max(1, Math.ceil(fr.length / 40)); fr.forEach((x, i) => { if (i % step === 0) keep.add(x.file); });
  const pick = fr.filter(x => keep.has(x.file)).slice(0, 120);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h = m.size === 'max' ? 170 : m.size === 'present' ? 200 : 250;
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#26231f;color:#eee;font:13px/1.3 Segoe UI,sans-serif}h1{font-size:19px;margin:0 0 4px}p{margin:0 0 12px;color:#bbb;max-width:1900px}.g{display:flex;flex-wrap:wrap;gap:7px}figure{margin:0;background:#111;padding:3px;border-radius:3px}figure.p{outline:3px solid #d9a852}img{display:block;height:${h}px}figcaption{width:0;min-width:100%;font-size:11.5px;color:#ccc;padding-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}</style>
    <h1>${esc(name)}: ${fr.length} frames written, ${m.px.join('x')} (${m.css.join('x')} CSS at ${m.scale}x), ${esc(m.theme)}</h1><p>${esc(m.about)}. Shown: ${pick.length} (where a press, a hover, a hold, the words, the sheet or the moment of the run changes, and a sample). Brass outline: pressed.</p><div class="g">` +
    pick.map(x => `<figure class="${x.press ? 'p' : ''}"><img src="/capture/sheet/${esc(name)}/${esc(x.file)}"><figcaption>${x.t.toFixed(2)}s ${esc(x.state.event || '')}${x.press ? ', PRESS ' + esc(x.press) : x.state.hover ? ', hover ' + esc(x.state.hover) : ''}${x.state.listen ? ', held' : ''}${x.state.heard ? ', words ' + esc(x.state.heard) : ''}${x.state.timers.length ? ', ' + esc(x.state.timers.join(' ')) : ''}</figcaption></figure>`).join('') + '</div>';
  const page = await browser.newPage();
  await page.setViewport({ width: 2200, height: 900, deviceScaleFactor: 1 });
  await page.setRequestInterception(true);
  page.on('request', rq => (new URL(rq.url()).pathname === '/capture/sheet.html' ? rq.respond({ status: 200, contentType: 'text/html', body: html }) : rq.continue()));
  await page.goto(BASE + '/capture/sheet.html', { waitUntil: 'networkidle0' });
  await page.evaluate(async () => { await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
  await page.screenshot({ path: path.join(dir, '_sheet.jpg'), type: 'jpeg', quality: 82, fullPage: true });
  await page.close();
}

if (arg('track')) tracks().catch(e => { console.error(e); process.exitCode = 1; });
else if (arg('stills') || arg('sheet')) stills().catch(e => { console.error(e); process.exitCode = 1; });
else console.log(['node video/v2/film/capture_app.js --track[=r0,s3,...] [--sheet-only]   (v4: the 24 fps tracks)',
  '                                  --stills [--only=R3] [--size=compact|full]          (v3-style stills, to realapp_v4/stills)',
  '  --track[=hook,...] --cues=video/ad/cues.json [--fixture=<file>] [--out=<dir>]   (the ad\'s sets, to video/ad/assets/realapp/track)',
  '  --track[=summon,...,pages] --cues=video/ad/d/cues.json                          (concept D\'s sets, to video/ad/d/assets/realapp)',
  '  --track --dry[=<file>]                                                          (every frame\'s state hashed per set; no browser)'].join('\n'));
