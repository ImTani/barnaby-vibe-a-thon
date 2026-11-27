/* The ad's scenes: what they share (video/ad/AD_PLAN.md; .demo/review/ad/AD_PHASE_B.md). Loaded first by
 * manifest.js, on the film's engine (video/v2/film: shots.js, lib/screen.js, lib/lint.js, main.js) and the ad's clock:
 *   node video/v2/film/render.js <mode> --cues=video/ad/cues.json --scenes=../../ad/scenes/manifest.js
 * Everything stays a pure function of t (the engine's rule). window.ADS:
 *
 *   ADS.scene(id)            the clock's scene by its id (cues.json -> scenes: 1 2 3 4 5 6 7 8 11)
 *   ADS.track(set, o)        the app's track `set` captured on the ad's clock (video/ad/assets/realapp/track/<set>/,
 *                            F4's capture_app.js --cues=), else, until it lands, o.scaffold: the film's track o.film
 *                            played on the ad's clock through o.map ([[ad t, film t], ...], piecewise linear; a cut is
 *                            two pairs at the same ad time). A scaffold is reported by the lint (engine note).
 *   ADS.retime(tr, pairs)    a track played through such a map (the same API as appTrack's)
 *   ADS.clock(hms, at)       the desk's clock: at film time `at` it reads hms, running at film speed both ways
 *   ADS.captions(a, b, place)  the ad's captions (look/caption.html, one transparent overlay over every scene, in
 *                            screen space) for the lines whose first word falls in [a, b), from cues.json -> captions
 *                            and the takes' words (audio/voice/words.json). place(line, t) -> the caption's state keys
 *                            for that line ({zone | y | top, cx, maxW}); it is asked once per line (a caption never
 *                            moves while it is up). Each half of the ad registers its own range.
 *   ADS.capRect(t)           the plate's rect at t (frame px), after a render: for the checks
 *   ADS.overlay(url, z)      a transparent 1920x1080 overlay page (a look comp driven through COMP.render), in the
 *                            stage above every scene; -> {el, win(), render(state | null)}
 *   ADS.freeLeft(D, it, t)   the frame px left of his window at t on a desk item (the room the captions have) */
(function (G) {
'use strict';
const AD = '../../ad/';                                   // video/ad, from video/v2/film/index.html
const ADS = G.ADS = G.ADS || {};
ADS.ROOT = AD;
ADS.scene = id => { const s = CUES.scenes.find(x => String(x.id) === String(id)); if (!s) throw new Error('the ad clock has no scene ' + id); return s; };

function xhr(url, json = true) {
  try { const x = new XMLHttpRequest(); x.open('GET', url, false); x.send(); if (x.status === 0 || x.status === 200) return json ? JSON.parse(x.responseText) : x.responseText; }
  catch (e) { }
  return null;
}
ADS.xhr = xhr;

/* ---- the app's tracks ------------------------------------------------------------------------------------------- */
ADS.TRACK_ROOT = AD + 'assets/realapp/track';
/** A piecewise-linear map from pairs [[a, b], ...] (a ascending; two pairs at the same a make a jump), slope 1
 * outside. -> {f(a) -> b, inv(b) -> a (the first a that maps to b)} */
function pwl(pairs) {
  const P = pairs.slice().sort((p, q) => p[0] - q[0]);
  const f = t => {
    if (t <= P[0][0]) return P[0][1] + (t - P[0][0]);
    for (let i = 1; i < P.length; i++) {
      const [a0, b0] = P[i - 1], [a1, b1] = P[i];
      if (t < a1 || (t === a1 && i === P.length - 1)) return a1 > a0 ? b0 + (b1 - b0) * (t - a0) / (a1 - a0) : b1;
    }
    const l = P[P.length - 1]; return l[1] + (t - l[0]);
  };
  const inv = b => {
    if (b <= P[0][1]) return P[0][0] + (b - P[0][1]);
    for (let i = 1; i < P.length; i++) {
      const [a0, b0] = P[i - 1], [a1, b1] = P[i];
      if (a1 > a0 && b >= Math.min(b0, b1) && b <= Math.max(b0, b1) && b1 !== b0) return a0 + (a1 - a0) * (b - b0) / (b1 - b0);
    }
    const l = P[P.length - 1]; return l[0] + (b - l[1]);
  };
  return { f, inv, pairs: P };
}
ADS.pwl = pwl;
/** A track played through a time map (film time = map.f(ad time)): the appTrack API on the ad's clock. */
ADS.retime = function (tr, pairs, name) {
  const m = pwl(pairs), F = m.f;
  const w = Object.create(null);
  Object.assign(w, {
    isTrack: true, ok: tr.ok, set: name || tr.set + '@ad', film: tr, map: m, css: tr.css, scale: tr.scale, px: tr.px, theme: tr.theme, size: tr.size,
    fps: tr.fps, prefix: tr.prefix, dir: tr.dir, frames: tr.frames,
    t0: tr.ok ? m.inv(tr.t0) : Infinity, t1: tr.ok ? m.inv(tr.t1) : -Infinity,
    at: t => tr.at(F(t)), key: t => tr.key(F(t)), box: (n, t) => tr.box(n, F(t)), covers: t => tr.covers(F(t)),
    presses: () => tr.presses().map(p => ({ t: m.inv(p.t), name: p.name })),
  });
  return w;
};
/** The track's own hover before a press (the hand should be there by then): the first frame hovering `name` in the
 * second before `press` (ad time), else press - 0.3 (the capture's hover lead). Works on a scaffold too. */
ADS.hoverT = function (tr, name, press) {
  const film = tr.film || null, F = film ? film.frames : tr.frames || [], p = film ? tr.map.f(press) : press;
  const f = F.find(g => g.t > p - 1 && g.t <= p && g.state && g.state.hover === name);
  return f ? (film ? tr.map.inv(f.t) : f.t) - .01 : press - .3;
};
const ADTRACKS = {};
ADS.track = function (set, o = {}) {
  if (ADTRACKS[set]) return ADTRACKS[set];
  const man = xhr(`${ADS.TRACK_ROOT}/${set}/manifest.json`);
  let tr;
  if (man && Array.isArray(man.frames) && man.frames.length) tr = G.appTrack(set, { root: ADS.TRACK_ROOT });
  else if (o.film) {
    const f = G.appTrack(o.film);
    tr = ADS.retime(f, o.map || [[0, 0]], `${set} (scaffold: the film's ${o.film})`);
    tr.scaffold = true;
    G.lintNote(`ad track '${set}' is not captured yet (video/ad/assets/realapp/track/${set}/): scaffolded with the film's track '${o.film}' on the ad's clock`);
  } else tr = G.appTrack(set, { root: ADS.TRACK_ROOT });
  return (ADTRACKS[set] = tr);
};
ADS.tracks = ADTRACKS;

/* ---- the desk's clock ------------------------------------------------------------------------------------------- */
ADS.clock = function (hms, at) {
  const [h, m, s] = hms.split(':').map(Number), base = h * 3600 + m * 60 + (s || 0);
  return t => { const T = Math.floor(base + (t - at) + 1e-6), d = ((T % 86400) + 86400) % 86400;
    return { time: `${String(Math.floor(d / 3600)).padStart(2, '0')}:${String(Math.floor(d / 60) % 60).padStart(2, '0')}`, secs: d % 60 }; };
};

/* ---- overlays in screen space (the captions, the title) ---------------------------------------------------------- */
const OVERLAYS = [];
ADS.overlay = function (url, z = 50, parent) {
  const host = parent || document.getElementById('stage');
  const f = el('iframe', { cls: 'live', attrs: { src: url, scrolling: 'no', tabindex: '-1', allowtransparency: 'true' } }, host);
  // laid out even while unused (visibility, not display: its fonts load and it measures), so main.js's wait holds
  css(f, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', border: '0', background: 'transparent', zIndex: z, pointerEvents: 'none', visibility: 'hidden' });
  G.LIVE_FRAMES.push(f);
  let last;
  const o = {
    el: f, win: () => f.contentWindow,
    render(st) {
      if (!st) { if (f.style.visibility !== 'hidden') f.style.visibility = 'hidden'; return; }
      f.style.visibility = 'visible';
      const j = JSON.stringify(st);
      if (j !== last) { f.contentWindow.COMP.render(st); last = j; }
    },
  };
  OVERLAYS.push(o);
  return o;
};

/* ---- the captions ------------------------------------------------------------------------------------------------ */
let WORDS;
const wordsOf = n => {
  if (WORDS === undefined) WORDS = xhr(AD + 'audio/voice/words.json') || null;
  const w = WORDS && WORDS[String(n).padStart(2, '0')];
  return Array.isArray(w) ? w.filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0][0] !== '_') : null;
};
const RANGES = [];
let CAP = null, CAPLINES = null, lastCapRect = null;
/** The caption lines (cues.json -> captions; a line the clock splits into two pages stays two entries) with their
 * take's words: the comp's {who, text, a, b, at, words}. */
function capLines() {
  if (CAPLINES) return CAPLINES;
  CAPLINES = (CUES.captions || []).map(c => {
    const v = (CUES.voice || []).find(x => +x.ad_line === +c.line) || null;
    return { cue: c, line: { who: String(c.who || '').toLowerCase(), text: c.text, a: c.a, b: c.b, at: v ? v.t : c.a, words: wordsOf(c.line) } };
  });
  return CAPLINES;
}
ADS.captions = function (a, b, place) {
  RANGES.push({ a, b, place, cache: new Map() }); SCHED = null;
  if (!CAP) CAP = ADS.overlay(AD + 'look/caption.html', 60);
};
/** When each registered line is up, as the comp schedules them (caption.html: lead .12, hold .45, min .9, out .18; a
 * line gives way to the next): [{L, R, inn, out}] in order. */
const LEAD = .12, HOLD = .45, MIN = .9, OUT = .18;
let SCHED = null;
function capSchedule() {
  if (SCHED) return SCHED;
  const L = capLines().map(x => ({ L: x, R: RANGES.find(r => x.line.a >= r.a && x.line.a < r.b) })).filter(x => x.R).sort((p, q) => p.L.line.a - q.L.line.a);
  SCHED = L.map((x, i) => {
    const inn = x.L.line.a - LEAD, nx = L[i + 1];
    let out = Math.max(x.L.line.b + HOLD, inn + MIN);
    if (nx) out = Math.min(out, nx.L.line.a - LEAD - OUT);
    return Object.assign(x, { inn, out: Math.max(out, inn + .05) });
  });
  return SCHED;
}
ADS.capSchedule = () => capSchedule().map(x => ({ line: x.L.cue.line, who: x.L.line.who, text: x.L.line.text, inn: x.inn, out: x.out + OUT }));
/** The caption state at t: the line up at t with its own placement (asked once per line: a caption never moves while
 * it is up), or null (no caption). */
function capState(t) {
  const S = capSchedule(), cur = S.find(x => t >= x.inn - 1e-6 && t <= x.out + OUT + 1e-6);
  if (!cur) return null;
  if (!cur.R.cache.has(cur.L)) cur.R.cache.set(cur.L, cur.R.place ? cur.R.place(cur.L.cue, cur.L.line) || {} : {});
  // every registered line goes to the comp (it times the pages and the in and out itself); the place is this line's
  return Object.assign({ t: +t.toFixed(4), lines: S.map(x => x.L.line) }, cur.R.cache.get(cur.L));
}
ADS.capState = capState;
ADS.capRect = () => lastCapRect;
function renderOverlays(t) {
  if (CAP) {
    const st = capState(t);
    CAP.render(st);
    try { lastCapRect = st ? CAP.win().COMP.rect() : null; } catch (e) { lastCapRect = null; }
  }
}
// the overlays draw after the scenes on every frame: main.js's window.render, wrapped once the page has it
document.addEventListener('DOMContentLoaded', () => {
  const r0 = G.render;
  if (typeof r0 !== 'function' || r0.__ad) return;
  const r = function (t) { const n = r0(t); try { renderOverlays(+t); } catch (e) { G.__errors.push('[ad overlays] ' + (e && e.message)); } return G.__errors.length; };
  r.__ad = true; G.render = r;
});

/* ---- where the captions go on a desk shot -------------------------------------------------------------------------- */
/** The frame px left of his window on desk item `it` at t (null if the window isn't up or the item has no desk). */
ADS.freeLeft = function (D, it, t) {
  const win = D.rect(t, 'window'); if (!win) return null;
  const p = G.placeAt(it, t);
  return p.L + p.k * win.x;
};
/** A caption's placement for a line shown over desk items: the plate in the frame left of his window (phone-safe: x
 * >= 150), its text as wide as that room allows (at most 1200), at the usual low zone; centred low when the window
 * leaves no room (or isn't up). itemsAt(t) -> the desk item on screen at t (or null: a world, a room). */
ADS.placeLeft = function (D, itemsAt, cue, line, o = {}) {
  const a = line.a - .2, b = Math.max(cue.end || line.b, line.b + .45) + .2;
  let x = Infinity;
  for (let t = a; t <= b; t += 1 / 24) {
    const it = itemsAt(t); if (!it) continue;
    const xl = ADS.freeLeft(D, it, t); if (xl != null) x = Math.min(x, xl);
  }
  if (!isFinite(x) || x >= 1700) return { zone: 'low' };
  // the plate is its text + 68 px of padding (his bell's 72 px come out of the text's width): at most R - L wide
  const L = 150, R = x - (o.gap || 36);
  if (R - L < 520) return { zone: 'low' };                // no room beside it: centred (the checks report it)
  return { zone: 'low', cx: +((L + R) / 2).toFixed(1), maxW: Math.round(Math.min(1200, R - L - 68)) };
};
})(window);
