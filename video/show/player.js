/* Barnaby stage show player, ported from Quorum's (code_cubicle_6/video/v4/show/player.js).
 * One step per press of Next. A film step plays a time segment of the pitch film live and holds; the film engine
 * stays a pure function of t (window.render, video/main.js), and this file only chooses t over wall time. A live step
 * shows one of the live views (steps.js, SHOW_LIVE): iframes loaded hidden at the start, crossfaded between.
 * The position lives on the show server (server.py), so this page and the presenter view can't drift: keys here post
 * to it, and the page follows its event stream like the presenter view does. Opened without the server (file://), the
 * page runs on its own keys alone.
 * Nothing on this page names a step or its kind: it is what the audience sees (shared in Meet). */
(function () {
'use strict';
// Barnaby's guard refuses requests marked cross-site, and localhost:9000 -> 127.0.0.1:8700 is cross-site (127.0.0.1
// on another port is not): serve the show page from 127.0.0.1.
if (location.hostname === 'localhost') { location.replace(location.href.replace('//localhost', '//127.0.0.1')); return; }

const q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const body = document.body, fadeEl = $('jumpfade'), blankEl = $('blank'), livesEl = $('lives'), strip = $('keystrip');

/* ---------------------------------------------------------------- fit to any screen */
function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  body.style.setProperty('--s', s.toFixed(5));
  body.style.setProperty('--ox', ((innerWidth - 1920 * s) / 2).toFixed(1) + 'px');
  body.style.setProperty('--oy', ((innerHeight - 1080 * s) / 2).toFixed(1) + 'px');
}
// Scaling starts only once the scenes are built (boot() below): a scene may measure its DOM in build(), at 1:1.
addEventListener('resize', () => { if (window.__ready) fit(); });

/* ---------------------------------------------------------------- steps and live views */
const LIVE_URLS = { ...(window.SHOW_LIVE || {}) };
for (const k of Object.keys(LIVE_URLS)) if (q.get(k)) LIVE_URLS[k] = q.get(k);     // ?app=<url>, ?replay=<url>
const kindOf = s => (s.live === true ? 'app' : typeof s.live === 'string' && s.live ? s.live : null);
const STEPS = (window.SHOW_STEPS || []).filter((s, i) => {
  const k = s && kindOf(s);
  const ok = !!s && (k ? !!LIVE_URLS[k] : Array.isArray(s.film) && s.film.length === 2 && s.film[1] >= s.film[0]);
  if (!ok) console.error(`[show] step ${i + 1} needs film: [a, b] (b >= a) or live: one of ${Object.keys(LIVE_URLS).join(', ')}`, s);
  return ok;
}).map(s => ({ ...s, live: kindOf(s) }));

/** one hidden, inert iframe per live view a step uses, loaded now so each is connected long before it's shown */
const LIVES = {};
for (const kind of new Set(STEPS.map(s => s.live).filter(Boolean))) {
  const el = document.createElement('div'), frame = document.createElement('iframe');
  el.className = 'liveview'; el.inert = true;
  frame.title = kind.startsWith('mock:') ? kind.slice(5) : 'Barnaby';
  frame.setAttribute('allow', 'microphone; autoplay; clipboard-write');
  el.append(frame); livesEl.append(el);
  LIVES[kind] = { el, frame, url: LIVE_URLS[kind], kind };
}
/** this server's mock pages (mocks/<name>.html) by name, from the URL; null for any other page */
function mockName(url) {
  const u = new URL(url, location.href), m = /\/video\/show\/mocks\/([\w-]+)\.html$/.exec(u.pathname);
  return m && u.origin === location.origin ? m[1] : null;
}
/** load (or reload) every view. A mock page not written yet stays blank paper: the server says which exist, so a
 *  missing one is never fetched (no error page, nothing in the console). */
function loadLives() {
  const ask = /^https?:$/.test(location.protocol) ? fetch('/api/mocks').then(r => r.json()).then(j => new Set(j.mocks), () => null) : Promise.resolve(null);
  return ask.then(written => {
    for (const V of Object.values(LIVES)) {
      const name = mockName(V.url);
      V.missing = !!(name && written && !written.has(name));
      V.el.classList.toggle('missing', V.missing);
      if (V.missing) { if (V.frame.getAttribute('src')) V.frame.src = 'about:blank'; }
      else V.frame.src = V.url;
    }
  });
}
loadLives();
/** cue a view as its step comes up: a mock plays again from its start, or, come back to (Back, or a jump to an earlier
 *  step), shows its settled last frame at once; the recorded run plays by itself (ui/mock.js starts it when framed).
 *  The messages carry nothing but their type, so any origin may read them. */
function cue(kind, ahead) {
  const V = LIVES[kind], w = V && !V.missing && V.frame.contentWindow;
  if (!w) return;
  if (kind === 'replay') w.postMessage({ type: 'mock-play' }, '*');
  else if (kind.startsWith('mock:')) w.postMessage({ type: ahead ? 'replay' : 'end' }, '*');
}

/** Next/Back pass over backup steps (skip: true), as the server does */
function stepFrom(i, d) {
  let j = i + d;
  while (j >= 0 && j < STEPS.length && STEPS[j].skip) j += d;
  return j >= 0 && j < STEPS.length ? j : i;
}

/* ---------------------------------------------------------------- playback */
const P = { cur: -1, t: 0, play: null, tick: null, live: null, started: null };

function draw(t) { P.t = t; window.render(t); }

// a frame on screen ticks by requestAnimationFrame; a hidden tab gets none, so it ticks by timer (t is wall-clock time,
// so playback lands where it should either way)
function later(fn) { return document.hidden ? { to: setTimeout(() => fn(performance.now()), 40) } : { raf: requestAnimationFrame(fn) }; }
function unlater(h) { if (h) { clearTimeout(h.to); cancelAnimationFrame(h.raf); } }

function stopPlay(snap) {
  if (!P.play) return;
  unlater(P.tick);
  const end = P.play.b; P.play = null;
  if (snap) draw(end);
}

function play(a, b) {
  stopPlay(false);
  draw(a);
  if (b <= a) return;
  const t0 = performance.now();
  const tick = now => {
    if (!P.play) return;
    const t = a + (now - t0) / 1000;
    if (t >= b) { draw(b); P.play = null; return; }
    draw(t);
    P.tick = later(tick);
  };
  P.play = { a, b, tick };
  P.tick = later(tick);
}
document.addEventListener('visibilitychange', () => { if (P.play) { unlater(P.tick); P.tick = later(P.play.tick); } });

/** show a live view (kind), or none (null). A view replacing another fades in over it; the old one stays under it,
 *  whole, until the new one is in, so the film never shows through between the two. */
function setLive(kind) {
  const prev = P.live;
  P.live = kind || null;
  for (const [k, L] of Object.entries(LIVES)) {
    const on = k === P.live;
    L.el.inert = !on;
    L.el.classList.toggle('on', on);
    L.el.classList.toggle('under', !on && k === prev && !!P.live);
  }
  reclaimKeys(false);
}

/** keys back to this page if a live view has them: always (force), or when that view is not the one on screen */
function reclaimKeys(force) {
  const a = document.activeElement;
  if (!a || a.tagName !== 'IFRAME') return;
  const shown = P.live && LIVES[P.live] && LIVES[P.live].frame;
  if (force || a !== shown) { a.blur(); window.focus(); }
}
// While hidden, a live view can still take focus (inert doesn't stop it): Barnaby opens Settings as a modal dialog
// when his brain is down, and the modal pulls focus into his iframe, so this page's keys would go to him. While he is
// off screen, take them straight back. On screen, focus in him is wanted (Space is his hold-to-talk).
addEventListener('blur', () => setTimeout(() => reclaimKeys(false), 0));
// the invisible strip along the bottom edge: a click there gives the keys back to the show without clicking the app
strip.addEventListener('pointerdown', () => reclaimKeys(true));

let fadeTimer = 0;
/** fade through the background, run fn at full cover, fade back. A newer step cancels a pending one. */
function through(fn) {
  clearTimeout(fadeTimer);
  fadeEl.classList.add('on');
  fadeTimer = setTimeout(() => { fadeTimer = 0; fn(); requestAnimationFrame(() => fadeEl.classList.remove('on')); }, 290);
}
function cancelThrough() {
  if (!fadeTimer) return;
  clearTimeout(fadeTimer); fadeTimer = 0;
  fadeEl.classList.remove('on');
}

/** go to step i. Forward by one plays it; anything else lands on its held end, at once. */
function show(i) {
  i = Math.max(0, Math.min(STEPS.length - 1, i));
  const from = P.cur, s = STEPS[i];
  if (!s || i === from) return;
  const forward = i === from + 1 || i === stepFrom(from, 1);
  cancelThrough();
  stopPlay(true);
  P.cur = i;
  if (s.live) { if (P.live !== s.live) { setLive(s.live); cue(s.live, i > from); } return; }
  const [a, b] = s.film;
  // from a live view, the film is out of sight under it: set it at once, and the view fades out over it
  const wasLive = !!P.live;
  if (P.live) setLive(null);
  if (!forward) { if (Math.abs(P.t - b) > 1e-3) { if (wasLive) draw(b); else through(() => draw(b)); } return; }
  const continues = Math.abs(P.t - a) < .05;
  if (continues || s.cut || wasLive) play(a, b);
  else through(() => play(a, b));
}

/** before the start: step 1's first frame, held (for the title scene, the empty background) */
function preShow() {
  P.started = false;
  cancelThrough(); stopPlay(false);
  setLive(null);
  P.cur = -1;
  const s0 = STEPS[0];
  draw(s0 && s0.film ? s0.film[0] : 0);
}

/* ---------------------------------------------------------------- the shared position */
const Net = { ok: false, es: null, liveRev: null };
const L = { step: 0, started: false, blank: false, live_rev: 0 };      // the local copy (all there is without a server)
function post(path, data) {
  return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
}
function cmd(c, extra = {}) {
  if (Net.ok) post('/api/cmd', { cmd: c, ...extra }).then(r => { if (!r.ok) throw new Error(r.status); }).catch(() => local(c, extra));
  else local(c, extra);
}
function local(c, extra) {
  if (c === 'next') { if (!L.started) L.started = true; else L.step = stepFrom(L.step, 1); }
  else if (c === 'back') { if (L.started) L.step = stepFrom(L.step, -1); }
  else if (c === 'goto') { L.started = true; L.step = Math.max(0, Math.min(STEPS.length - 1, extra.step | 0)); }
  else if (c === 'blank') L.blank = !L.blank;
  apply(L);
}
/** follow a state (the server's, or the local one) */
function apply(st) {
  Object.assign(L, { step: st.step, started: st.started, blank: st.blank, live_rev: st.live_rev });
  blankEl.classList.toggle('on', !!st.blank);
  if (Net.liveRev != null && st.live_rev !== Net.liveRev) loadLives();
  Net.liveRev = st.live_rev;
  if (!st.started) { if (P.started !== false) preShow(); return; }
  P.started = true;
  if (st.step !== P.cur) show(st.step);
}

function connect() {
  if (!/^https?:$/.test(location.protocol)) { apply(L); return; }
  const meta = STEPS.map(s => ({ title: s.title || '', say: s.say || '', do: s.do || '', live: s.live || '', skip: !!s.skip, at: s.at || '' }));
  const lives = Object.fromEntries(Object.entries(LIVES).map(([k, V]) => [k, new URL(V.url, location.href).href]));
  post('/api/steps', { steps: meta, timer: window.SHOW_TIMER || null, lives }).then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const es = new EventSource('/api/events?who=show'); Net.es = es;
    es.onopen = () => { Net.ok = true; if (armed) post('/api/cmd', { cmd: 'armed' }).catch(() => {}); };
    es.onerror = () => { Net.ok = false; };
    es.onmessage = ev => apply(JSON.parse(ev.data));
  }).catch(e => { Net.ok = false; console.warn('[show] no show server: this page\'s keys only', e); apply(L); });
}

/* ---------------------------------------------------------------- keys and the pointer */
// Space is not bound: it is Barnaby's hold-to-talk inside his iframe. While a live view has focus, keys go to Barnaby,
// not here; click the bottom edge (the strip) to give them back, or drive from the presenter view.
const NEXT = ['ArrowRight', 'PageDown', 'Enter'], BACK = ['ArrowLeft', 'PageUp'];
addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.key;
  if (NEXT.includes(k) || BACK.includes(k)) {
    e.preventDefault();
    if (!e.repeat) cmd(NEXT.includes(k) ? 'next' : 'back');         // a held key moves one step, not ten
  }
  else if (k === 'b' || k === 'B') cmd('blank');
  else if (k === 'f' || k === 'F') { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
});
// Sound. In an everyday Chrome (show.ps1 -Default) a page may not play sound before its first click, and Barnaby's
// views inherit this page's (allow="autoplay"). The first click or key anywhere on this page arms it, silently: an
// inaudible sample through a fresh audio context. The presenter view's pre-flight says whether it has happened.
let armed = false;
function arm() {
  if (armed) return;
  armed = true;
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = ac.createBufferSource();
    src.buffer = ac.createBuffer(1, 1, 22050); src.connect(ac.destination); src.start(0);
    ac.resume().finally(() => setTimeout(() => ac.close(), 1000));
  } catch (e) { /* no audio here: nothing to arm */ }
  if (Net.ok) post('/api/cmd', { cmd: 'armed' }).catch(() => {});
}
addEventListener('pointerdown', arm, true);
addEventListener('keydown', arm, true);

// the pointer hides after a moment still (over the film; a live view draws its own)
let idle = 0;
function awake() { body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => body.classList.add('idle'), 2500); }
addEventListener('mousemove', awake); awake();

/* ---------------------------------------------------------------- start */
// main.js builds the scenes and sets window.__ready; start once window.render exists
(function boot() {
  if (!window.__ready) { setTimeout(boot, 50); return; }
  fit();
  preShow();
  connect();
  window.SHOW = { STEPS, P, show, LIVES, state: () => ({ ...L }), online: () => Net.ok, armed: () => armed };   // for checks
})();
})();
