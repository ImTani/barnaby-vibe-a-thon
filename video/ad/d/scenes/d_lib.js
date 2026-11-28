/* Concept D's scenes: what both lanes share (window.DS). Loaded first by manifest.js, on the film's engine
 * (video/v2/film: shots.js, lib/screen.js, lib/lint.js, main.js) and concept D's clock:
 *   node video/v2/film/render.js <mode> --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js
 * Everything stays a pure function of t (the engine's rule), and every time comes from a mark (cues.json -> marks,
 * overlays, voice, talk, grid): nothing here or in a scene file is a typed time.
 *
 * UNITS. Every picture source has its own CSS px (css [w, h]) and a camera {x, y, z, r} in them: (x, y) the source point
 * at the frame's centre, z the output px per CSS px on the 1920x1080 stage (the captures' own zoom language: their
 * manifests' zoom.max is the z at which they are 1:1), r the roll in degrees (+ is clockwise). The app's whole frame
 * is z 1.5 (1280 CSS px on 1920); Theo's pages and the live look pages are z 1 whole.
 *
 * A ROW, in short (d2.js and d3.js are worked examples; d1.js has the live pages and the README):
 *   DS.scene('ep4', {
 *     build(root) {
 *       const S = DS.track('build'), P = DS.pointer({ rest: [this.start, 1096, 524] });
 *       DS.hold(P, S, 15);                                            // a held line: hover, then the clock's talk beat
 *       DS.press(P, S, 'primary', DS.M('ep4_add_click'));             // a click on the capture's own hover
 *       const cam = DS.cam(DS.whole(S), [{ at: DS.talk(15).listening + .06, to: { x: 640, y: 512, z: 2.4 }, ease: 'move' },
 *         { at: DS.M('ep4_swell'), to: { x: 700, y: 300, z: 2.6, r: -3 }, ease: 'crash' }]);
 *       this.run = DS.run(root, [DS.shot(S, { at: this.start, cam, pointer: P, meme: true })], this.end, { scene: this.id });
 *       this.title = DS.slam(root, 'ep4_title', { lite: true, anchor: 'tl', x: 70, y: 34 });
 *     },
 *     render(t) { this.run.render(t); this.title.render(t); },
 *   });
 * Two speeds: meme beats crash (ease 'crash', about 0.15 s, a 2-4 degree roll, cut on the hit); proof beats are level,
 * centred and held (o.proof spans, at least 2.5 s). Overlays are screen space: a comp that follows the picture gets its
 * rect per frame through DS.rectToFrame(S, DS.fit(S, cam(t)), box). An overlay that outlives a cut (the System window
 * across rows 2 and 3) is the same state function drawn in each row's root.
 * The engine's v4 screen checks (establish, pan, short, speed, moves, hold) fire on a crash zoom over a live page
 * (the cold open, every QUEST CLEARED): that is D's second speed, on purpose. D's own kinds (below) are its grammar.
 *
 * ---- the clock ----------------------------------------------------------------------------------------------------
 *   DS.M(k)              a mark (throws on a missing one)            DS.has(k)
 *   DS.row(p)            the clock's row by prefix ('ep1'), id or row number: {id, row, prefix, start, end}
 *   DS.ov(id)            cues.json -> overlays entry {id, kind, text, brass, in, out, read}
 *   DS.line(k)           a voice entry by D's line number or key ('ep2_ahead')     DS.talk(n) the held talk (engine)
 *   DS.n(key)            the line number of a voice key ('ep3_sofia' -> 9; throws on a missing key): key talk beats
 *                        by line key, so a re-timed clock that renumbers its lines moves nothing (DS.talk(DS.n(k)))
 *   DS.beat, DS.bar      the grid (E minor, 168 BPM); DS.beatAt(t, k) the k-th grid beat at or after t
 *   DS.tick(hms, at)     t -> {time, secs}: a page's running clock that reads hms at film time `at`
 *   DS.warp(pairs)       t -> tau through [[t, tau], ...] (piecewise linear, slope 1 outside): drive a comp's own
 *                        timeline so its beats land on marks (the title's words, the System's rows)
 * ---- picture sources (the zoom ceiling is enforced: a camera past it is clamped, and the lint says so) --------------
 *   DS.track(set)        a D capture (video/ad/d/assets/realapp/track/<set>): {css, dpr, ceil (zoom.max), ground, tr
 *                        (the engine's appTrack), at(t) frame, key(t), box(name, t), state(t)}
 *   DS.page(name)        one of Theo's 2009 pages (assets/realapp/pages/pages.json: reports_soon, po, reports): ceil 2
 *   DS.live(name, o)     a live page as a picture: 'shop' (the shop PC look page, its state contract), or a D comp
 *                        by name ('readme', 'end', ...) or {url}; o.ceil (default 2), o.ground
 *   DS.retime(S, f)      the capture S on another clock: f maps film time to the capture's (its frame, key, url, boxes
 *                        and state go through f; its frames list and the rest are S's): a held frame (the pressed
 *                        button through a held beat), the capture running late after it
 *   DS.whole(S)          the camera that shows the whole source, level
 * ---- the camera --------------------------------------------------------------------------------------------------
 *   DS.cam(first, moves) t -> {x, y, z, r}: holds `first`, then each move in turn: {at, to: {x?, y?, z?, r?}, d, ease}
 *                        ease 'crash' (a meme beat: about 0.15 s, front-loaded, an after-image on captures), 'move'
 *                        (a dialogue move: eased in and out, at least 0.6 s), 'cut' (a jump: only on a cut). z eases
 *                        geometrically. f.moves, f.first are kept for the lint.
 *   DS.on(S, name, t, o) a camera centred on a box of a capture at t (o.z, o.dx, o.dy, o.r): proof beats
 *   DS.fit(S, c)         the camera as drawn: z <= the ceiling, the centre clamped so the rolled frame stays inside the
 *                        source (when it can; else the source's ground shows at the corners). c.hang (or DS.cam's first
 *                        with hang: true, carried by every camera it yields): no clamp, the frame may leave the source
 *                        and the shot's ground fills the rest (the app's own ground beside its column: the d8 frame);
 *                        z still at most the ceiling, and d-cover is not reported
 *   DS.toFrame(S, c, p)  a source point [x, y] -> frame px under camera c (for overlays that follow the picture)
 *   DS.rectToFrame(S, c, b)  a source rect {x, y, w, h} -> its frame-px bounding box
 * ---- shots (engine seq items) and runs ------------------------------------------------------------------------------
 *   DS.shot(S, o)        a seq item showing source S: o.at, o.cam (a DS.cam or a static {x, y, z, r}), o.pointer (P,
 *                        drawn in the source's px), o.state (t -> state, live sources), o.proof [[a, b], ...] (spans
 *                        that must be level, still and at least 2.5 s: the lint checks), o.meme (a meme shot: its
 *                        rolls are 2-4 degrees), o.ghost (default true on captures: the crash zoom's after-image)
 *   DS.run(root, items, end, o)   G.seq with the D items linked for the lint; o.scene (the row id). -> the seq
 *   DS.camAt(item, t)    the camera an item draws at t (fitted)
 * ---- overlays in screen space (D's comps, driven through COMP.render) ----------------------------------------------
 *   DS.COMPS             name -> URL for video/ad/d/look/<name>.html (title, system, readme, scouter, gbabox, fusion,
 *                        card, evolution, tbc, end); DS.BRAND rough cut 1's title lockup (video/ad/look/title.html)
 *   DS.overlay(root, comp, o)   a transparent 1920x1080 comp over the shots (o.z, default 40): {el, win(), COMP(),
 *                        render(state | null, transform?)}; laid out while hidden (its fonts load, it measures)
 *   DS.slam(root, id, o) the light-novel title (title.html) for an overlay (cold_title, ep1_title ... next): its
 *                        preset, in at its mark, the brass block landing on a grid beat (o.beats to choose), out at
 *                        its out mark (o.hold: to the cut); o.words [marks] + o.hit: each word on its mark, the block
 *                        landing on o.hit (the cold open; the comp's own per-token times); o.lite, o.anchor, o.x, o.y,
 *                        o.tilt. -> {ov, state(t), render(t), hit()}
 *   DS.systemStatus(p, o)  t -> system.html status state for row prefix p: opens at <p>_system_in, the 'into' row on
 *                        <p>_summoned, the figures on <p>_stat1..5 (the comp's rowTimes); o.geo {x, y, w}
 *   DS.systemQuests(p, o)  t -> the quests window: <p>_window_in, rows on <p>_row1..4 (rowTimes); o.geo, o.done
 *   DS.strikes(t)        the README lines struck by t: one state everywhere (qc1_strike line 2 ... qc4_strike line 5)
 *   DS.readme(t0, o)     t -> readme.html state (its comp clock from t0, the strikes so far, o.ground, o.caret)
 *   DS.qcScene(k, o)     a whole QUEST CLEARED row (qc<k>): README line k + 1 struck in brass under a crash zoom and
 *                        roll, the System's banner (o.all: ALL QUESTS CLEARED). DS.scene('qc3', DS.qcScene(3)) is a row.
 * ---- captions ----------------------------------------------------------------------------------------------------
 *   DS.subs(root, keys, o)   off-app lines only (lines said to Barnaby arrive in the app's composer; his own words are
 *                        in its thread): D's small subtitle (the caption face's white and black outline, no plate) for
 *                        the voice keys given, paged as cues.json -> captions has them. o.place(cap) -> {cx, bottom,
 *                        maxW}. -> {render(t)}
 *   DS.meme(root, o)     the caption face with a brass phrase (title.html size 'c'): o.lines (brackets = the brass),
 *                        o.at / o.out (frame times), o.x, o.y, o.anchor, o.lite, o.tilt; o.words (a frame time per
 *                        plain word) + o.hit (the brass block lands): a set-up and a punchline on their own marks.
 *                        -> {render(t)}
 * ---- the pointer -------------------------------------------------------------------------------------------------
 *   DS.pointer(o)        the engine's pointer in an app capture's CSS px (machine 'app', o.rest [t, x, y]); a D shot
 *                        with o.pointer draws its arrow in the capture's px (it scales with the camera)
 *   DS.boxAt(S, name, o) t -> the centre of a capture's box at t (a pointer target; o.dx, o.dy)
 *   DS.hoverT(S, name, press)   the capture's own first hover of `name` in the second before `press`
 *   DS.press(P, S, name, at, o) hover the box from the capture's hover, click at `at` (o.hold: until o.hold)
 *   DS.hold(P, S, n)     line n held through "Hold to talk": hovered from the capture's hover, P.talk(n) on the beat
 *   DS.arrow(layer, x, y, scale)  a resting 2009 arrow (a desktop with no hand moving)
 * ---- cuts and the meme layer ---------------------------------------------------------------------------------------
 *   DS.scene(p, def)     a Scene on the clock's row (or rows: ['summon', 'quest']): hard cuts (fadeIn 0), its start
 *                        and end from the clock
 *   DS.ring(root)        the summoning ring (brass, the bell): render(t, {at, x, y, size}) (d1)
 *   DS.fall(root)        the d1 fall-off under a title (a gradient): render(on)
 *   DS.flash(root)       an impact flash on a cut: render(t, at, {d, color, k})
 * ---- the lint ----------------------------------------------------------------------------------------------------
 *   window.lint is wrapped: the engine's entries, then D's for every DS.shot: d-ceiling (a camera asked past the
 *   capture's 1:1), d-proof (a proof span that rolls, moves or is under 2.5 s), d-crash (a crash outside 0.1-0.25 s),
 *   d-tilt (a meme roll outside 2-4 degrees), d-cover (the rolled frame leaves the source: its ground shows),
 *   d-stepped (a capture changing in steps while it moves), d-moves (more than one dialogue move in a shot).
 */
(function (G) {
'use strict';
const D_ROOT = '../../ad/d/';                              // video/ad/d, from video/v2/film/index.html
const DS = G.DS = G.DS || {};
DS.ROOT = D_ROOT;
const W = 1920, H = 1080;
const err = m => { (G.__errors = G.__errors || []).push('[d] ' + m); console.error('[d] ' + m); };
const note = m => G.lintNote('d: ' + m);
const xhr = url => { try { const x = new XMLHttpRequest(); x.open('GET', url, false); x.send(); if (x.status === 0 || x.status === 200) return JSON.parse(x.responseText); } catch (e) { } return null; };
DS.xhr = xhr; DS.err = err; DS.note = note;
const f2 = x => (+x).toFixed(2), f4 = x => (+x).toFixed(4);

/* ================================================================================================ the clock ======== */
DS.M = k => { const v = CUES.marks[k]; if (v == null) throw new Error('concept D clock: no mark ' + k); return v; };
DS.has = k => CUES.marks[k] != null;
DS.row = p => {
  const s = CUES.scenes.find(x => x.prefix === p || String(x.id) === String(p));
  if (!s) throw new Error('concept D clock: no row ' + p);
  return s;
};
DS.ov = id => { const o = (CUES.overlays || []).find(x => x.id === id); if (!o) throw new Error('concept D clock: no overlay ' + id); return o; };
DS.line = k => (CUES.voice || []).find(v => v.key === k || +v.line === +k) || null;
DS.talk = n => G.talkBeat(n);
DS.n = k => { const v = (CUES.voice || []).find(x => x.key === k); if (!v) throw new Error('concept D clock: no voice key ' + k); return +v.line; };
const GRID = CUES.grid || { beat: 60 / 168, bar: 240 / 168, t0: 0 };
DS.beat = GRID.beat; DS.bar = GRID.bar; DS.grid0 = GRID.t0;
DS.beatAt = (t, k = 0) => GRID.t0 + (Math.ceil((t - GRID.t0) / GRID.beat - 1e-6) + k) * GRID.beat;
/** A running clock for a page (the shop PC's taskbar and gadgets): it reads hms at film time `at`. -> t -> {time, secs} */
DS.tick = (hms, at) => t => G.tick(hms, t - at);
/** t -> tau through pairs [[t, tau], ...] (t ascending), linear between them, slope 1 outside. */
DS.warp = pairs => {
  const P = pairs.slice().sort((a, b) => a[0] - b[0]);
  const f = t => {
    if (t <= P[0][0]) return P[0][1] + (t - P[0][0]);
    for (let i = 1; i < P.length; i++) if (t <= P[i][0]) {
      const [a, fa] = P[i - 1], [b, fb] = P[i];
      return b > a ? fa + (fb - fa) * (t - a) / (b - a) : fb;
    }
    const [l, fl] = P[P.length - 1]; return fl + (t - l);
  };
  f.pairs = P;
  return f;
};

/* ======================================================================================= the picture sources ======= */
const SOURCES = {};
G.SRC.dtrk = D_ROOT + 'assets/realapp/track/';             // shots.js path(): 'dtrk/<set>/<file>' -> the capture
G.SRC.dpg = D_ROOT + 'assets/realapp/pages/';
const GROUND = { dark: '#1F1E1C', light: '#F6F4EE' };      // the app's --ground (the captures' corners, measured)
/** A D capture: the engine's appTrack (its frame times, boxes and states), its keys in D's own folder. */
DS.track = set => {
  if (SOURCES['trk:' + set]) return SOURCES['trk:' + set];
  const man = xhr(`${G.SRC.dtrk}${set}/manifest.json`);
  if (!man) { err(`no capture '${set}' at ${G.SRC.dtrk}${set}/manifest.json`); }
  const tr = G.appTrack(set, { root: G.SRC.dtrk.replace(/\/$/, '') });
  const css = (man && man.css) || tr.css || [1280, 720], dpr = (man && man.scale) || tr.scale || 3;
  const px = (man && man.px) || [css[0] * dpr, css[1] * dpr];
  const ceil = man && man.zoom && man.zoom.max ? +man.zoom.max : dpr;
  const S = { kind: 'track', name: set, set, tr, man, css, dpr, px, ceil, ground: GROUND[(man && man.theme) || 'light'] || GROUND.light, frames: tr.frames };
  const keyOf = f => `dtrk/${set}/${f.file}`;
  for (const f of tr.frames) { f.dkey = keyOf(f); G.SIZE[f.dkey] = px; }
  S.key0 = tr.frames.length ? tr.frames[0].dkey : `dtrk/${set}/missing.png`;
  G.SIZE[S.key0] = px;
  S.at = t => tr.at(t);
  S.key = t => { const f = tr.at(t); return f ? f.dkey : S.key0; };
  S.url = t => G.imgPath(S.key(t));
  S.box = (name, t) => tr.box(name, t);
  S.state = t => { const f = tr.at(t); return (f && f.state) || {}; };
  S.t0 = tr.t0; S.t1 = tr.t1;
  return (SOURCES['trk:' + set] = S);
};
let PAGES;
/** One of Theo's 2009 pages (pages.json): a still at 2x of the 1920x1080 page. */
DS.page = name => {
  if (SOURCES['pg:' + name]) return SOURCES['pg:' + name];
  if (PAGES === undefined) PAGES = xhr(G.SRC.dpg + 'pages.json');
  const p = PAGES && PAGES.pages.find(x => x.name === name);
  if (!p) throw new Error(`no page '${name}' in ${G.SRC.dpg}pages.json`);
  const key = 'dpg/' + p.file; G.SIZE[key] = p.px;
  return (SOURCES['pg:' + name] = { kind: 'page', name, css: p.css, dpr: p.scale, px: p.px, ceil: p.scale, ground: '#0d1a2e', key0: key, key: () => key, about: p.about });
};
DS.COMPS = {};
for (const n of ['title', 'system', 'readme', 'scouter', 'gbabox', 'fusion', 'card', 'evolution', 'tbc', 'end']) DS.COMPS[n] = D_ROOT + 'look/' + n + '.html';
DS.BRAND = '../../ad/look/title.html';                     // rough cut 1's lockup (read only): Barnaby. A butler for...
/** A live page as a picture: 'shop' (look/shop-pc through its state contract), a D comp by name, or {url}. */
DS.live = (name, o = {}) => {
  if (SOURCES['live:' + name]) return SOURCES['live:' + name];
  let key;
  if (name === 'shop') key = 'live/shop';
  else {
    key = 'live/d-' + name;
    const url = o.url || DS.COMPS[name];
    if (!url) throw new Error('DS.live: no page ' + name);
    if (!G.LIVE['d-' + name]) G.LIVE['d-' + name] = { url, apply: (w, s) => w.COMP.render(s) };
  }
  return (SOURCES['live:' + name] = { kind: 'live', name, css: [W, H], dpr: 1, px: [W, H], ceil: o.ceil || 2, ground: o.ground || '#0d1a2e', key0: key, key: () => key });
};
DS.retime = (S, f) => Object.assign(Object.create(S), { at: t => S.at(f(t)), key: t => S.key(f(t)), url: t => S.url(f(t)),
  box: (n, t) => S.box(n, f(t)), state: t => S.state(f(t)), retimed: f });
DS.whole = S => ({ x: S.css[0] / 2, y: S.css[1] / 2, z: Math.max(W / S.css[0], H / S.css[1]), r: 0 });

/* ================================================================================================ the camera ======= */
const crashEase = u => 1 - Math.pow(1 - clamp(u), 4);
const mixCam = (a, b, e) => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), z: a.z * Math.pow(b.z / a.z, e), r: lerp(a.r || 0, b.r || 0, e) });
DS.cam = (first, moves = []) => {
  const F = Object.assign({ r: 0 }, first);
  const M = moves.map((m, i) => Object.assign({ i, ease: 'move' }, m, { d: m.d != null ? m.d : m.ease === 'crash' ? .15 : m.ease === 'cut' ? 0 : 1 })).sort((a, b) => a.at - b.at);
  const f = t => {
    let c = F;
    for (const m of M) {
      if (t < m.at) break;
      const to = Object.assign({}, c, m.to);
      const u = m.d <= 0 ? 1 : clamp((t - m.at) / m.d);
      if (u >= 1) { c = to; continue; }
      c = mixCam(c, to, m.ease === 'crash' ? crashEase(u) : easeInOutSine(u));
      break;
    }
    return c;
  };
  f.first = F; f.moves = M; f.isCam = true;
  if (F.hang) { const g = t => Object.assign({}, f(t), { hang: true }); Object.assign(g, { first: F, moves: M, isCam: true }); return g; }
  return f;
};
const camFn = c => (typeof c === 'function' ? c : (() => c));
/** The camera as drawn: z at most the ceiling; the centre inside the source so the rolled frame stays on it. */
DS.fit = (S, c) => {
  let z = c.z;
  const over = z > S.ceil + 1e-6 ? z : 0;
  if (over) z = S.ceil;
  if (c.hang) return { x: c.x, y: c.y, z, r: c.r || 0, over, bare: false, hang: true };   // the frame may leave it
  const a = (c.r || 0) * Math.PI / 180, cs = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
  const hx = (W / 2 * cs + H / 2 * sn) / z, hy = (W / 2 * sn + H / 2 * cs) / z, [w, h] = S.css;
  const x = w >= 2 * hx ? clamp(c.x, hx, w - hx) : w / 2, y = h >= 2 * hy ? clamp(c.y, hy, h - hy) : h / 2;
  return { x, y, z, r: c.r || 0, over, bare: w < 2 * hx - .5 || h < 2 * hy - .5 };
};
DS.toFrame = (S, c, p) => {
  const a = (c.r || 0) * Math.PI / 180, dx = (p[0] - c.x) * c.z, dy = (p[1] - c.y) * c.z;
  return [W / 2 + dx * Math.cos(a) - dy * Math.sin(a), H / 2 + dx * Math.sin(a) + dy * Math.cos(a)];
};
DS.rectToFrame = (S, c, b) => {
  const P = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(p => DS.toFrame(S, c, p));
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
};
/** A camera on a capture's box at t (proof beats: level and centred): o.z (default: as big as fits with o.pad CSS px
 * around it, at most the ceiling), o.dx, o.dy, o.r. */
DS.on = (S, name, t, o = {}) => {
  const b = typeof name === 'object' ? name : S.box(name, t);
  if (!b) throw new Error(`DS.on: no box ${name} in ${S.name} at ${t}`);
  const pad = o.pad != null ? o.pad : 24, z = o.z || Math.min(S.ceil, W / (b.w + 2 * pad), H / (b.h + 2 * pad));
  return { x: b.x + b.w / 2 + (o.dx || 0), y: b.y + b.h / 2 + (o.dy || 0), z, r: o.r || 0 };
};
const xform = (S, c) => {
  const ps = S.px[0] / S.css[0], k = c.z / ps;
  return `translate(${W / 2}px,${H / 2}px) rotate(${f4(c.r || 0)}deg) scale(${(k).toFixed(6)}) translate(${f2(-c.x * ps)}px,${f2(-c.y * ps)}px)`;
};

/* ================================================================================================ shots ============= */
const SHOTS = [];
DS.SHOTS = SHOTS;
/** A seq item showing source S under a D camera. */
DS.shot = (S, o = {}) => {
  const cam = camFn(o.cam || DS.whole(S));
  const ps = S.px[0] / S.css[0];
  const coverZ = Math.max(W / S.css[0], H / S.css[1]);
  const rec = { S, cam, P: o.pointer || null, proof: o.proof || [], meme: !!o.meme, label: o.label || S.name, it: null, scene: null };
  const ghostOn = o.ghost !== false && S.kind !== 'live';
  const crashes = (cam.moves || []).filter(m => m.ease === 'crash');
  let cur = null, ghost = null, gsrc = null, arrow = null;
  const item = {
    src: S.key0, at: o.at, z: o.z, keepGrade: true, clean: true, tripod: true,
    // the engine's own camera (no roll): what its lint and pointIn see
    cam: t => { const c = DS.fit(S, cam(t)); return [c.x * ps, c.y * ps, c.z / coverZ]; },
    state: o.state,
    build(layer, s) {
      s.box.style.background = o.ground || S.ground;
      if (ghostOn && crashes.length) {
        ghost = el('img', { attrs: { src: G.imgPath(S.key0), width: S.px[0], height: S.px[1], decoding: 'sync' } });
        css(ghost, { position: 'absolute', left: '0', top: '0', width: S.px[0] + 'px', height: S.px[1] + 'px', transformOrigin: '0 0', display: 'none', pointerEvents: 'none', filter: 'blur(2px)' });
        s.box.appendChild(ghost);
      }
      if (rec.P) arrow = G.cursor(layer, ps);
      if (o.build) o.build(layer, s);
    },
    over(t, layer, lt, s) {
      // the capture's frame at t (the engine's sequence rule: the last at or before t)
      if (S.kind === 'track') {
        const url = S.url(t);
        if (url !== cur) { cur = url; s.img.src = url; G.__pending.push(s.img.decode().catch(() => err(`capture frame missing: ${url}`))); }
      }
      const c = DS.fit(S, cam(t)), X = xform(S, c);
      s.img.style.transform = X; s.layer.style.transform = X;
      // the crash zoom's after-image: the frame a beat behind, a little bigger, soft, gone in about 0.3 s
      if (ghost) {
        const m = crashes.find(q => t >= q.at && t < q.at + q.d + .2);
        if (m) {
          const u = (t - m.at) / (m.d + .2), g = Object.assign({}, DS.fit(S, cam(Math.max(m.at, t - .07))));
          g.z *= 1.05;
          ghost.style.display = 'block'; ghost.style.opacity = f4(.34 * Math.pow(1 - u, 1.5)); ghost.style.transform = xform(S, g);
          const src = S.kind === 'track' ? S.url(t) : G.imgPath(S.key0);
          if (src !== gsrc) { gsrc = src; ghost.src = src; G.__pending.push(ghost.decode().catch(() => {})); }
        } else if (ghost.style.display !== 'none') ghost.style.display = 'none';
      }
      if (arrow) { const p = rec.P(t); arrow.at(p.x * ps, p.y * ps, !p.hidden); }
      if (o.over) o.over(t, layer, lt, s, c);
    },
  };
  item.__d = rec;
  return item;
};
DS.camAt = (item, t) => DS.fit(item.__d.S, item.__d.cam(t));
/** G.seq with D's items linked for the lint. */
DS.run = (root, items, end, o = {}) => {
  const sq = G.seq(root, items, end, o);
  items.forEach((it, i) => { if (it.__d) { it.__d.it = sq.list[i]; it.__d.scene = o.scene; SHOTS.push(it.__d); } });
  return sq;
};

/* ================================================================================================ overlays ========== */
DS.overlay = (root, comp, o = {}) => {
  const url = DS.COMPS[comp] || comp;
  const f = el('iframe', { cls: 'ov', attrs: { src: url, scrolling: 'no', tabindex: '-1', allowtransparency: 'true' } }, root);
  css(f, { position: 'absolute', left: '0', top: '0', width: W + 'px', height: H + 'px', border: '0', background: 'transparent', zIndex: o.z != null ? o.z : 40,
    pointerEvents: 'none', visibility: 'hidden', transformOrigin: '0 0' });
  G.LIVE_FRAMES.push(f);
  let last = null, lastX = '';
  return {
    el: f, win: () => f.contentWindow, COMP: () => f.contentWindow.COMP,
    render(st, X) {
      if (!st) { if (f.style.visibility !== 'hidden') f.style.visibility = 'hidden'; return; }
      f.style.visibility = 'visible';
      const x = X || '';
      if (x !== lastX) { f.style.transform = x; lastX = x; }
      const j = JSON.stringify(st);
      if (j !== last) { f.contentWindow.COMP.render(st); last = j; }
    },
  };
};
const PRESET = { cold_title: 'open', ep1_title: 'ep1', ep2_title: 'ep2', ep3_title: 'ep3', ep4_title: 'ep4', next: 'next' };
/** The light-novel title slam (title.html) for overlay `id`, in screen space: in at its mark; the words at the comp's
 * own pace with the brass block landing on a grid beat after the in (o.beats: how many; default the nearest to the
 * comp's natural pace), or (o.words: a mark per plain word, o.hit: the block's) each word on its mark; gone at its
 * out mark (the comp's 0.28 s push and fade; o.hold: it stays to the cut). -> {ov, state(t), render(t), hit} */
DS.slam = (root, id, o = {}) => {
  const ovc = DS.ov(id), preset = o.preset || PRESET[id] || 'open', a = ovc.in, b = ovc.out;
  const ov = DS.overlay(root, 'title', { z: o.z != null ? o.z : 50 });
  let warp = null, step = null, at = .1, ready = false, hitT = null, times = null;
  const base = { preset, lite: !!o.lite, anchor: o.anchor || 'bl', size: o.size || 't' };
  if (o.x != null) base.x = o.x; if (o.y != null) base.y = o.y; if (o.tilt != null) base.tilt = o.tilt; if (o.lines) base.lines = o.lines;
  const setup = () => {
    const win = ov.win(), DLw = win.DL, C = win.COMP, lines = o.lines || C.presets[preset];
    const plain = lines.reduce((n, l) => n + DLw.tokens(l).filter(w => !w.hl).length, 0);
    const SL = DLw.SLAM, HIT = SL.PRE + SL.HIT_D * .55;
    if (o.words) {                       // each plain word on its mark, the block landing on o.hit: the comp's own
      if (o.words.length < plain) err(`DS.slam ${id}: ${plain} words, ${o.words.length} marks`);   // per-token times
      hitT = DS.M(o.hit); let wi = 0;
      times = [];
      for (const l of lines) for (const w of DLw.tokens(l)) times.push(+((w.hl ? hitT - SL.HIT_D * .55 : DS.M(o.words[Math.min(wi++, o.words.length - 1)])) - a).toFixed(4));
      at = times[0]; step = SL.STEP; warp = t => t - a;
    } else {
      const nat = plain * SL.STEP + HIT, nb = o.beats || Math.max(1, Math.round(nat / GRID.beat));
      hitT = DS.beatAt(a, nb); at = 0; step = Math.max(.03, (hitT - a - HIT) / Math.max(1, plain));
      warp = t => t - a;
    }
    ready = true;
  };
  const state = t => {
    if (t < a - 1e-6 || t >= b - 1e-6) return null;
    if (!ready) setup();
    const st = Object.assign({ t: +warp(t).toFixed(4), at, step: +step.toFixed(4) }, base);
    if (times) st.times = times;
    st.out = o.hold ? null : +(warp(b) - .28).toFixed(4);
    return st;
  };
  return { ov, ovc, state, render(t) { ov.render(state(t)); }, hit: () => { if (!ready) setup(); return hitT; } };
};
/** The System status window for row prefix p: it opens at <p>_system_in, the 'into' row lands on <p>_summoned and the
 * figures on <p>_stat1..5 (the comp's own per-row times; its open, header and count-ups at their own pace). */
DS.systemStatus = (p, o = {}) => {
  const a = DS.M(p + '_system_in'), out = DS.M(p + '_system_out');
  const rows = [DS.M(p + '_summoned')];
  for (let k = 1; k <= 5; k++) if (DS.has(`${p}_stat${k}`)) rows.push(DS.M(`${p}_stat${k}`));
  const rowTimes = rows.map(v => +(v - a).toFixed(4));
  const f = t => (t < a - 1e-6 || t >= out - 1e-6 ? null : Object.assign({ t: +(t - a).toFixed(4), mode: 'status', at: 0, rowTimes }, o.geo || {}));
  f.in = a; f.out = out; f.rowTimes = rowTimes;
  return f;
};
/** The quests window: opens at <p>_window_in, 'from README.txt' just before the first quest, the quests on
 * <p>_row1..4 (the comp's own per-row times). */
DS.systemQuests = (p, o = {}) => {
  const a = DS.M(p + '_window_in'), out = DS.M(p + '_window_out');
  const q = []; for (let k = 1; k <= 4; k++) if (DS.has(`${p}_row${k}`)) q.push(+(DS.M(`${p}_row${k}`) - a).toFixed(4));
  const rowTimes = [q.length ? +Math.max(.2, q[0] - .1).toFixed(4) : .42].concat(q);
  const f = t => (t < a - 1e-6 || t >= out - 1e-6 ? null : Object.assign({ t: +(t - a).toFixed(4), mode: 'quests', at: 0, rowTimes, done: o.done || 0 }, o.geo || {}));
  f.in = a; f.out = out; f.rowTimes = rowTimes;
  return f;
};
/** The README's struck lines by t (one state across every view): QUEST CLEARED k strikes line k + 1 at qc<k>_strike. */
DS.strikes = t => {
  const s = [];
  for (let k = 1; k <= 4; k++) { const m = 'qc' + k + '_strike'; if (DS.has(m) && DS.M(m) <= t + 1e-6) s.push({ line: k + 1, at: DS.M(m) }); }
  return s;
};
/** readme.html state: its clock from t0 (the caret blinks on it), the strikes so far (relative to t0). */
DS.readme = (t0, o = {}) => t => ({ t: +(t - t0).toFixed(4), strike: DS.strikes(t).map(s => ({ line: s.line, at: +(s.at - t0).toFixed(4) })),
  ground: o.ground || 'desk', night: o.night != null ? o.night : .55, caret: o.caret !== false });

/* ================================================================================================ captions ========== */
if (!document.getElementById('d-subs-css')) {
  const st = document.createElement('style'); st.id = 'd-subs-css';
  // the caption layer's face (Segoe UI, white, a black outline), small and without a plate
  st.textContent = `.d-sub{position:absolute;left:0;top:0;transform:translate(-50%,-100%);text-align:center;white-space:pre-line;
    font:700 46px/1.18 "Segoe UI Bold","Segoe UI",sans-serif;color:#fff;letter-spacing:.005em;
    -webkit-text-stroke:9px #0b0a09;paint-order:stroke fill;text-shadow:0 3px 10px rgba(0,0,0,.45);pointer-events:none;z-index:70}`;
  document.head.appendChild(st);
}
/** Off-app lines (voice keys), each as cues.json -> captions pages it: in at a - .12, out at the next page or end. */
DS.subs = (root, keys, o = {}) => {
  const caps = (CUES.captions || []).filter(c => keys.includes(c.key)).sort((p, q) => p.a - q.a);
  if (caps.length < keys.length) err(`DS.subs: no captions for ${keys.filter(k => !caps.some(c => c.key === k)).join(', ')}`);
  const sp = caps.map((c, i) => { const nx = caps[i + 1], inn = c.a - .12; let out = Math.max(c.end || c.b + .35, inn + .9); if (nx) out = Math.min(out, nx.a - .12 - .02); return { c, inn, out }; });
  const e = el('div', { cls: 'd-sub' }, root);
  e.style.display = 'none';
  let lastK = null;
  return {
    el: e, spans: sp,
    render(t) {
      const s = sp.find(x => t >= x.inn - 1e-6 && t < x.out + .15);
      if (!s) { if (e.style.display !== 'none') e.style.display = 'none'; lastK = null; return; }
      if (lastK !== s) { e.textContent = (s.c.lines || [s.c.text]).join('\n'); lastK = s; }
      const pl = (o.place && o.place(s.c)) || {}, cx = pl.cx != null ? pl.cx : 960, bottom = pl.bottom != null ? pl.bottom : 1020;
      e.style.maxWidth = (pl.maxW || 1400) + 'px';
      const k = Math.min(easeOutCubic(P(t, s.inn, .14)), 1 - easeInOutSine(P(t, s.out, .15)));
      e.style.display = 'block'; e.style.opacity = f4(k);
      e.style.left = f2(cx) + 'px'; e.style.top = f2(bottom + 10 * (1 - k)) + 'px';
    },
  };
};
/** The caption face with a brass phrase (title.html at size 'c'), in screen space, from o.at to o.out. */
DS.meme = (root, o) => {
  const ov = DS.overlay(root, 'title', { z: o.z != null ? o.z : 60 });
  const base = { lines: o.lines, size: 'c', lite: o.lite !== false, anchor: o.anchor || 'bl', step: o.step || .07 };
  if (o.x != null) base.x = o.x; if (o.y != null) base.y = o.y; if (o.tilt != null) base.tilt = o.tilt;
  // o.words (frame times, one per plain word in reading order) and o.hit (when the brass block lands): the comp's own
  // per-token times, set once its window is up (the block starts its own hit time before o.hit)
  let times = null;
  const setup = () => {
    if (times || !o.words) return;
    const win = ov.win(), DLw = win.DL, HIT = DLw.SLAM.HIT_D * .55; let wi = 0;
    times = [];
    for (const l of o.lines) for (const w of DLw.tokens(l)) times.push(+((w.hl ? o.hit - HIT : o.words[Math.min(wi++, o.words.length - 1)]) - o.at).toFixed(4));
    base.times = times;
  };
  return { ov, render(t) {
    const on = t >= o.at - 1e-6 && t < o.out;
    if (on) setup();
    ov.render(on ? Object.assign({ t: +(t - o.at).toFixed(4), at: 0, out: null }, base) : null);
  } };
};

/* ================================================================================================ the pointer ======= */
DS.pointer = (o = {}) => G.pointer(o.machine || 'app', { space: 'layer', unit: o.unit || 1.5, rest: o.rest });
DS.boxAt = (S, name, o = {}) => t => { const b = S.box(name, t); return b ? [b.x + b.w * (o.u != null ? o.u : .5) + (o.dx || 0), b.y + b.h * (o.v != null ? o.v : .5) + (o.dy || 0)] : null; };
DS.hoverT = (S, name, press) => {
  const f = S.frames.find(g => g.t > press - 1 && g.t <= press && g.state && g.state.hover === name);
  return f ? f.t - .01 : press - .3;
};
/** Hover `name` from the capture's own hover, then press at `at` (o.hold: hold until o.hold; o.d: the trip). */
DS.press = (P, S, name, at, o = {}) => {
  const tgt = DS.boxAt(S, name, o), hv = DS.hoverT(S, name, at);
  P.to(hv, tgt, o.d ? { d: o.d } : undefined);
  if (o.hold != null) P.hold(at, o.hold, tgt, { name: o.name || name, line: o.line });
  else P.click(at, tgt, { name: o.name || name });
  return P;
};
/** A held line said through the app (D's line n): hover "Hold to talk" from the capture's own hover, then the
 * engine's P.talk on the clock's talk beat (talk<n> to talk<n>_up). */
DS.hold = (P, S, n, name = 'talk') => {
  const b = G.talkBeat(n); if (!b) throw new Error('DS.hold: no talk beat for line ' + n);
  const tgt = DS.boxAt(S, name);
  P.to(DS.hoverT(S, name, b.press), tgt);
  P.talk(n, tgt);
  return P;
};
DS.arrow = (layer, x, y, scale = 1.5) => { const c = G.cursor(layer, scale); c.at(x, y, true); return c; };

/* ================================================================================================ cuts, the meme layer */
DS.scene = (p, def) => {
  const rows = (Array.isArray(p) ? p : [p]).map(DS.row);
  return G.Scene(Object.assign({ id: rows.map(r => r.id).join('-'), start: rows[0].start, end: rows[rows.length - 1].end, fadeIn: 0, fadeOut: 0, drift: 0 }, def,
    { rows }));
};
/** The summoning ring (d1): brass circles, ticks, a hexagram and the bell, glowing. render(t, {at, x, y, size}). */
DS.ring = root => {
  const box = el('div', {}, root);
  css(box, { position: 'absolute', left: '0', top: '0', width: '236px', height: '236px', zIndex: 45, pointerEvents: 'none', display: 'none', transformOrigin: '50% 50%' });
  let rs = '<circle cx="118" cy="118" r="113" fill="rgba(31,30,28,.86)" stroke="#D3A14A" stroke-width="5"/><circle cx="118" cy="118" r="90" fill="none" stroke="#D3A14A" stroke-width="2.5"/><circle cx="118" cy="118" r="66" fill="none" stroke="#D3A14A" stroke-width="2" opacity=".7"/>';
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r0 = i % 4 ? 95 : 93, r1 = i % 4 ? 102 : 107; rs += `<line x1="${f2(118 + Math.cos(a) * r0)}" y1="${f2(118 + Math.sin(a) * r0)}" x2="${f2(118 + Math.cos(a) * r1)}" y2="${f2(118 + Math.sin(a) * r1)}" stroke="#D3A14A" stroke-width="${i % 4 ? 2 : 4}"/>`; }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2, b = (i + 2) / 6 * Math.PI * 2 - Math.PI / 2; rs += `<line x1="${f2(118 + Math.cos(a) * 90)}" y1="${f2(118 + Math.sin(a) * 90)}" x2="${f2(118 + Math.cos(b) * 90)}" y2="${f2(118 + Math.sin(b) * 90)}" stroke="#D3A14A" stroke-width="1.6" opacity=".55"/>`; }
  box.innerHTML = `<div style="position:absolute;inset:-60px;border-radius:50%;background:radial-gradient(circle,rgba(255,214,130,.55) 0%,rgba(211,161,74,.28) 38%,rgba(211,161,74,0) 68%)" class="g"></div>
    <svg viewBox="0 0 236 236" style="position:absolute;inset:0" class="r">${rs}</svg>
    <div style="position:absolute;left:50%;top:50%;width:80px;height:80px;transform:translate(-50%,-54%);filter:drop-shadow(0 3px 0 #000) drop-shadow(0 0 6px rgba(0,0,0,.5))">${G.markSVG('#D3A14A')}</div>`;
  const glow = box.querySelector('.g'), ring = box.querySelector('.r');
  return {
    el: box,
    render(t, o) {
      if (!o || t < o.at) { box.style.display = 'none'; return; }
      const u = t - o.at, k = easeOutCubic(P(u, 0, .22)), s = (o.size || 208) / 236 * lerp(1.7, 1, k);
      box.style.display = 'block'; box.style.opacity = f4(clamp(u / .08));
      box.style.transform = `translate(${f2(o.x - 118)}px,${f2(o.y - 118)}px) scale(${f4(s)}) rotate(${f2(-3 + (1 - k) * -40)}deg)`;
      ring.style.transform = `rotate(${f2(u * 14)}deg)`; ring.style.transformOrigin = '50% 50%';
      const pulse = (o.pulses || []).reduce((m, p) => Math.max(m, t >= p ? Math.exp(-(t - p) * 7) : 0), 0);
      glow.style.opacity = f4(.75 + .25 * Math.sin(u * 3.1) * .5 + .6 * pulse);
      glow.style.transform = `scale(${f4(1 + .25 * pulse)})`;
    },
  };
};
/** The d1 fall-off: the page keeps true; a darkening low so the title sits on it. */
DS.fall = root => {
  const e = el('div', {}, root);
  css(e, { position: 'absolute', left: '0', top: '0', width: W + 'px', height: H + 'px', zIndex: 35, pointerEvents: 'none', display: 'none',
    background: 'linear-gradient(180deg, rgba(5,10,20,0) 40%, rgba(5,10,20,.22) 64%, rgba(5,10,20,.46) 100%), radial-gradient(130% 110% at 40% 30%, rgba(0,0,0,0) 55%, rgba(0,0,0,.30) 100%)' });
  return { el: e, render(on) { e.style.display = on ? 'block' : 'none'; } };
};
/** An impact flash on a cut (a frame or two of light): render(t, at, {d = .1, color, k = .55}). */
DS.flash = root => {
  const e = el('div', {}, root);
  css(e, { position: 'absolute', left: '0', top: '0', width: W + 'px', height: H + 'px', zIndex: 80, pointerEvents: 'none', display: 'none', mixBlendMode: 'screen' });
  return { el: e, render(t, at, o = {}) {
    const d = o.d || .1, u = at == null ? 1 : (t - at) / d;
    if (!(u >= 0 && u < 1)) { if (e.style.display !== 'none') e.style.display = 'none'; return; }
    e.style.display = 'block'; e.style.background = o.color || '#fff'; e.style.opacity = f4((o.k || .55) * (1 - u));
  } };
};

/* ================================================================================ QUEST CLEARED (a whole row) ====== */
/** QUEST CLEARED, a whole row (rows 6, 8, 10, 14), filling its clock (about 2.1 s; ALL QUESTS CLEARED 2.4) in turn:
 * the cut on the chime to Theo's README, whole, and a crash zoom onto the line it clears (README line k + 1), rolled;
 * the System's banner from <p>_in (the VFX layer spins it in over its first 0.46 s); the README's brass stroke on
 * <p>_strike and the banner's own struck line just after it; then the shot holds firm, the banner up, so the struck
 * line reads, until the VFX star wipe irises onto the banner into the cut (the last 0.3 s: the banner never folds
 * itself away first). o.all: ALL QUESTS CLEARED (row 14); o.z (the push, default 1.32); o.r (the roll, default
 * -2.5); o.bannerY. */
DS.qcScene = (k, o = {}) => {
  const p = 'qc' + k, line = k + 1;
  return {
    build(root) {
      const S = DS.live('readme'), A = this.start, at = DS.M(p + '_in'), strike = DS.M(p + '_strike'), out = DS.M(p + '_out');
      // the README's line in the comp's frame (the default window: [170, 150, 1580]; 35 px Lucida at 1.34)
      const ly = 255 + (2 + line) * 46.9 + 23, lx = 820;
      const from = { x: 960, y: 540, z: 1, r: 0 }, to = { x: lx, y: ly - 60, z: o.z || 1.32, r: o.r != null ? o.r : -2.5 };
      const cam = DS.cam(from, [{ at, to, ease: 'crash' }]);
      const shot = DS.shot(S, { at: A, cam, meme: true, state: DS.readme(A), label: 'README.txt ' + p,
        build: layer => DS.arrow(layer, 1490, 860) });
      this.run = DS.run(root, [shot], this.end, { scene: this.id });
      this.banner = DS.overlay(root, 'system', { z: 50 });
      const by = o.bannerY != null ? o.bannerY : 96;
      // up to the cut (close past it: the comp's own default would fold it at 0.78 s)
      this.bannerAt = t => (t < at || t >= out ? null : { t: +(t - at).toFixed(4), mode: 'cleared', at: 0, line, all: !!o.all, y: by,
        close: o.close != null ? o.close : +(out - at + 1).toFixed(4) });
      this.k = { at, strike, out };
    },
    render(t) { this.run.render(t); this.banner.render(this.bannerAt(t)); },
  };
};

/* ================================================================================================ the lint ========== */
function dLint(a, b, o = {}) {
  const out = [], DT = 1 / 24;
  const add = (r, kind, t0, t1, msg) => out.push({ kind, scene: r.scene != null ? r.scene : '', i: r.it ? r.it.__idx != null ? r.it.__idx : '' : '', src: r.label, t0, t1, n: 1, msg });
  for (const r of SHOTS) {
    const it = r.it; if (!it) continue;
    const s0 = it.at, s1 = it.end; if (!(s1 > s0)) continue;
    const wanted = o.at ? o.at.some(t => t >= s0 - 1e-6 && t < s1) : s1 > a && s0 < b;
    if (!wanted) continue;
    const ts = []; for (let f = Math.ceil(s0 * 24 - 1e-6); f / 24 < s1 - 1e-6; f++) ts.push(f / 24);
    if (!ts.length) continue;
    // the ceiling (asked past 1:1) and the cover (the rolled frame off the source)
    let ov = null, bare = null;
    for (const t of ts) {
      const c = r.cam(t), F = DS.fit(r.S, c);
      if (F.over) ov = ov ? [ov[0], t, Math.max(ov[2], c.z)] : [t, t, c.z];
      if (F.bare) bare = bare ? [bare[0], t] : [t, t];
    }
    if (ov) add(r, 'd-ceiling', ov[0], ov[1], `the camera asks z ${f2(ov[2])} on '${r.S.name}', past its 1:1 (${r.S.ceil}): drawn at ${r.S.ceil}`);
    if (bare) add(r, 'd-cover', bare[0], bare[1], `the rolled frame is bigger than '${r.S.name}': its ground (${r.S.ground}) shows at the corners`);
    // crash zooms and rolls
    for (const m of r.cam.moves || []) {
      if (m.at < s0 - 1e-6 || m.at >= s1) continue;
      if (m.ease === 'crash' && (m.d < .1 - 1e-6 || m.d > .25 + 1e-6)) add(r, 'd-crash', m.at, m.at + m.d, `a crash zoom of ${f2(m.d)} s (a meme beat's is 0.1-0.25 s)`);
      const rr = m.to && m.to.r; if (rr && r.meme && (Math.abs(rr) < 2 - 1e-6 || Math.abs(rr) > 4 + 1e-6)) add(r, 'd-tilt', m.at, m.at, `a roll of ${f2(rr)} degrees (a meme beat's is 2-4)`);
    }
    const dm = (r.cam.moves || []).filter(m => m.ease === 'move' && m.at >= s0 && m.at < s1);
    if (dm.length > 1) add(r, 'd-moves', dm[1].at, dm[1].at, `${dm.length} dialogue moves in one shot (establish, then one move)`);
    // proof beats: level, still, held 2.5 s
    for (const [p0, p1] of r.proof) {
      if (p1 - p0 < 2.5 - 1e-6) add(r, 'd-proof', p0, p1, `a proof span of ${f2(p1 - p0)} s (held at least 2.5 s)`);
      let rolled = 0, moved = 0; const c0 = DS.fit(r.S, r.cam(p0));
      for (let t = p0; t < p1 - 1e-6; t += DT) { const c = DS.fit(r.S, r.cam(t)); if (Math.abs(c.r) > .01) rolled++; if (Math.abs(c.z - c0.z) > 1e-4 || Math.hypot(c.x - c0.x, c.y - c0.y) * c.z > .25) moved++; }
      if (rolled) add(r, 'd-proof', p0, p1, `the proof span rolls on ${rolled} frames (proof beats are level)`);
      if (moved) add(r, 'd-proof', p0, p1, `the camera moves on ${moved} frames of the proof span (held still)`);
    }
    // a capture changing in steps while it moves (its frames on the film's frames; a frame written with nothing
    // moving is a discrete change: a word, a tick)
    if (r.S.kind === 'track' && G.steppedRuns) {
      const fr = ts.map(t => r.S.at(t)), keys = fr.map(f => (f ? f.file : null));
      for (const run of G.steppedRuns(keys)) {
        let disc = 0, tot = 0;
        for (let j = run.j0; j <= run.j1; j++) if (keys[j] !== keys[j - 1]) { tot++; const m = fr[j] && fr[j].state && fr[j].state.moving; if (m && m.any === false) disc++; }
        if (disc * 2 >= tot) continue;
        add(r, 'd-stepped', ts[run.j0], ts[run.j1], `the capture '${r.S.name}' changes every ${run.period} film frames while it moves`);
      }
    }
  }
  return out;
}
DS.lint = dLint;
const L0 = G.lint;
if (typeof L0 === 'function' && !L0.__d) {
  const L = function (a, b, o) {
    const res = L0(a, b, o), eng = res.filter(r => r.kind === 'engine'), rest = res.filter(r => r.kind !== 'engine');
    let d = [];
    try { d = dLint(a == null ? 0 : a, b == null ? (G.DURATION || CUES.duration) : b, o || {}); } catch (e) { err('lint: ' + e.message); }
    return rest.concat(d).sort((x, y) => x.t0 - y.t0 || String(x.kind).localeCompare(y.kind)).concat(eng);
  };
  L.__d = true; G.lint = L;
}
})(window);
