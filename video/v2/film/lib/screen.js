/* The v4 screen engine (FIX_PLAN.md section 1, rules 3-15): the real app's 24 fps tracks, the persistent cursor (one per
 * machine, human-speed hands), the desk (one state function per machine for every 2D shot and every 3D glass), and
 * the screen cameras (three framings, eased single moves under the speed limit, the desktop clamp). The API is
 * documented at the top of shots.js; this file only implements it. Everything stays a pure function of t: plans are
 * computed once (after the live pages are ready) and cached.
 * Depends on ../../lib.js (clamp, lerp, easing, el, css), ../animatic/cues.js (CUES) and shots.js (SRC, LIVE, ...). */
(function (G) {
'use strict';
const SCREEN_CAP = 1.5, PLAN_CAP = 1.6, RATE = { screen: .25, plan: .35, world: .35 }, PAN_RATE = 640;

function xhrJSON(url) {
  try { const x = new XMLHttpRequest(); x.open('GET', url, false); x.send(); if (x.status === 0 || x.status === 200) return JSON.parse(x.responseText); }
  catch (e) { }
  return null;
}
const note = m => G.lintNote(m);

/* ================================================================================================ app tracks ====== */
let V4;                                                     // assets/realapp_v4/manifest.json (A2's stills), if any
const v4Manifest = () => (V4 !== undefined ? V4 : (V4 = G.APP_V4_MANIFEST === false ? null : xhrJSON(SRC.rapp4 + 'manifest.json')));
const TRACKS = {};
const DEF_SIZE = { compact: { css: [460, 578], scale: 3 }, max: { css: [1280, 657], scale: 2 }, full: { css: [1280, 720], scale: 2 } };
/** A frame's film time: t (seconds), or mark (+ dt), or at: 'mark+0.5', or by index from the track's t0 / mark.
 * v5: a frame that also names its film frame (`frame`, an integer, within half a frame of t) plays at exactly
 * frame / fps. capture_app.js writes t rounded to 4 decimals (186.9167 for 186.91666...), and a third of every track's
 * frames used to come up one film frame late (a held frame, then a skipped one: a 16 fps judder in every scroll and
 * glide of v4). window.TRACK_TIMING = 'v4' brings the old timing back (to compare). */
function frameTime(f, i, m) {
  if (typeof f.t === 'number') {
    const fps = m.fps || FILM_FPS;
    if (G.TRACK_TIMING !== 'v4' && Number.isInteger(f.frame) && Math.abs(f.frame / fps - f.t) < .5 / fps) return f.frame / fps;
    return f.t;
  }
  const mk = k => { const v = CUES.marks[k]; if (v == null) throw new Error(`track ${m.set}: no mark ${k}`); return v; };
  if (f.mark) return mk(f.mark) + (+f.dt || 0);
  if (typeof f.at === 'string') { const r = /^([A-Za-z0-9_]+)\s*([+-]\s*[0-9.]+)?$/.exec(f.at); if (r) return mk(r[1]) + (r[2] ? +r[2].replace(/\s/g, '') : 0); }
  const t0 = typeof m.t0 === 'number' ? m.t0 : m.mark ? mk(m.mark) + (+m.dt || 0) : null;
  if (t0 == null) throw new Error(`track ${m.set}: frame ${i} has no time (t, mark or at) and the track no t0`);
  return t0 + (f.f != null ? f.f : i) / (m.fps || FILM_FPS);
}
const normBox = b => {
  if (!b) return null;
  const x = b.left != null ? b.left : b.x, y = b.top != null ? b.top : b.y, w = b.width != null ? b.width : b.w, h = b.height != null ? b.height : b.h;
  if ([x, y, w, h].some(v => typeof v !== 'number')) return null;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
};
/** appTrack(set, o): the real app's live track `set`, captured at 24 fps from film mode (capture_app.js -> assets/
 * realapp_v4/track/<set>/manifest.json + frames), played by film time like the Blender sequences. See shots.js. */
function appTrack(set, o = {}) {
  if (TRACKS[set] && !o.reload) return TRACKS[set];
  // o.root: another folder of tracks (a URL relative to film/index.html, e.g. a scratch test track); keys are then paths
  const root = o.root ? o.root.replace(/\/?$/, '/') : null;
  let m = xhrJSON(root ? `${root}${set}/manifest.json` : `${SRC.rapp4}track/${set}/manifest.json`), dir = `track/${set}/`;
  if (!m && !root) {
    const g = v4Manifest();
    if (g && g.tracks && g.tracks[set]) { m = g.tracks[set]; dir = m.dir || dir; }
    else if (g && g.frames && g.frames.some(f => f.track === set)) { m = { frames: g.frames.filter(f => f.track === set) }; dir = ''; }
  }
  const tr = { set, ok: false, frames: [], t0: Infinity, t1: -Infinity, dir, prefix: root ? `${root}${set}/` : 'rapp4/' + dir };
  TRACKS[set] = tr;
  if (!m || !Array.isArray(m.frames) || !m.frames.length) {
    note(`appTrack('${set}'): no track at assets/realapp_v4/track/${set}/ yet: the client stays ${o.fallback ? 'on its fallback' : 'blank'}`);
  } else {
    m.set = set;
    const g = v4Manifest(), sz = (m.size && ((g && g.sizes && g.sizes[m.size]) || DEF_SIZE[m.size])) || DEF_SIZE.compact;
    tr.css = m.css || sz.css; tr.scale = m.scale || sz.scale || 3;
    tr.px = m.px || sz.px || [Math.round(tr.css[0] * tr.scale), Math.round(tr.css[1] * tr.scale)];
    tr.theme = m.theme || null; tr.size = m.size || 'compact'; tr.fps = m.fps || FILM_FPS;
    tr.frames = m.frames.map((f, i) => {
      const key = root ? tr.prefix + f.file : 'rapp4/' + (f.file.startsWith('track/') || !dir ? f.file : dir + f.file);
      const boxes = {}; for (const k in f.boxes || {}) { const b = normBox(f.boxes[k]); if (b) boxes[k] = b; }
      return Object.assign({}, f, { t: frameTime(f, i, m), key, boxes });
    }).sort((a, b) => a.t - b.t);
    tr.t0 = tr.frames[0].t; tr.t1 = tr.frames[tr.frames.length - 1].t + 1 / tr.fps;
    tr.ok = true;
  }
  /** The frame up at film time t (the last one at or before t; before the first, the first: a hold). */
  tr.at = t => {
    const F = tr.frames; if (!F.length) return null;
    let lo = 0, hi = F.length - 1;
    if (t < F[0].t) return F[0];
    const eps = G.TRACK_TIMING === 'v4' ? 1e-6 : 2e-4;       // v5: a frame time rounded to 4 decimals still lands on its frame
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (F[mid].t <= t + eps) lo = mid; else hi = mid - 1; }
    return F[lo];
  };
  tr.key = t => { const f = tr.at(t); return f ? f.key : (o.fallback || null); };
  tr.covers = t => tr.ok && t >= tr.t0 - 1e-6 && t < tr.t1;
  /** A box the capture recorded (the app's CSS px), at t: from the frame up, else the nearest earlier frame with it. */
  tr.box = (name, t) => {
    const F = tr.frames; if (!F.length) return null;
    const f = tr.at(t); let i = F.indexOf(f);
    for (; i >= 0; i--) if (F[i].boxes[name]) return F[i].boxes[name];
    for (const g of F) if (g.boxes[name]) return g.boxes[name];
    return null;
  };
  /** The film times where the capture shows a button pressed (manifest `press`), for the pointer's checks. */
  tr.presses = () => tr.frames.filter((f, i) => f.press && !(i && tr.frames[i - 1].press === f.press)).map(f => ({ t: f.t, name: f.press }));
  tr.isTrack = true;
  return tr;
}
/** The pixel size of a capture by key (sizeOf for 'rapp4/...'): from its track, or A2's v4 still manifest. */
G.capturePx = key => {
  for (const s in TRACKS) { const tr = TRACKS[s]; if (tr.ok && key.startsWith(tr.prefix)) return tr.px; }
  const m = v4Manifest(); if (!m || !m.frames) return null;
  const f = m.frames.find(x => 'rapp4/' + x.file === key); if (!f) return null;
  const sz = m.sizes && m.sizes[f.size]; return sz ? sz.px : null;
};
/** What a capture is, by key or v3 file: {px: [w, h], css: [w, h], track?} (for the upscale check). */
function captureInfo(key) {
  if (!key) return null;
  for (const s in TRACKS) { const tr = TRACKS[s]; if (tr.ok && key.startsWith(tr.prefix)) return { px: tr.px, css: tr.css, track: tr }; }
  if (key.startsWith('rapp4/')) { const px = G.capturePx(key); return px ? { px, css: null } : null; }
  const f = key.replace(/^rapp3\//, '');
  const m = appManifest(); if (!m) return null;
  const size = f.startsWith('compact/') ? 'compact' : f.startsWith('full/') ? 'full' : null, sz = size && m.sizes && m.sizes[size];
  return sz ? { px: sz.px, css: sz.css, v3: true } : null;
}

/* ================================================================================================ the pointer ===== */
const POINTERS = [];
/** v5: the clock's talk beat for held line n: marks talk<n> (the press), talk<n>_up (the release), bubble<n>, else
 * the cues.json talk entry ({line, who, how: 'mouse' | 'space', press, listening, heard, speech, release, bubble});
 * null when the clock has neither (v4). */
function talkBeat(n) {
  const m = CUES.marks || {}, tk = (CUES.talk || []).find(x => +x.line === +n) || null;
  const press = m['talk' + n] != null ? m['talk' + n] : tk && tk.press, release = m['talk' + n + '_up'] != null ? m['talk' + n + '_up'] : tk && tk.release;
  if (press == null || release == null) return null;
  return { line: n, press, release, bubble: m['bubble' + n] != null ? m['bubble' + n] : tk ? tk.bubble : null,
    listening: tk ? tk.listening : null, heard: tk ? tk.heard : null, how: tk ? tk.how : null, who: tk ? tk.who : null };
}
/** pointer(machine, o): the one cursor of a machine (see shots.js). o.rest [t, x, y] where it is when the scene starts
 * (desk: the desktop's logical px; layer: the comp's px); o.space 'desk' | 'layer'; o.unit frame px per unit at s=1. */
function pointer(machine, o = {}) {
  const space = o.space || (machine === 'shop' || machine === 'lisbon' ? 'desk' : 'layer');
  const unit = o.unit || (space === 'desk' ? 1.5 : 1);
  if (!o.rest || o.rest.length < 3) throw new Error(`pointer('${machine}'): needs rest: [t, x, y]`);
  const building = G.Q && G.Q.building;
  const same = POINTERS.find(p => p.machine === machine && p.scene === building && building);
  if (same) note(`scene ${building && building.id}: a second pointer for '${machine}' (one per machine: reuse the first)`);
  const acts = [];
  let plan = null;
  const P = t => P.at(t);
  Object.assign(P, { machine, space, unit, rest: o.rest.slice(), desk: null, scene: building || null, notes: [], isPointer: true });
  const add = (kind, t, target, x = {}) => { acts.push(Object.assign({ kind, t, target, i: acts.length }, x)); plan = null; return P; };
  /** Move to `target`, arriving at t (trip 0.6-1.0 s by distance unless o.d). */
  P.to = (t, target, x) => add('to', t, target, x);
  /** Move to `target` and press at t (arrives >= 0.15 s before; button down 0.12 s). x: {d, dx, dy, name}. */
  P.click = (t, target, x) => add('click', t, target, x);
  P.dblclick = (t, target, x) => add('click', t, target, Object.assign({ double: true }, x));
  /** Press at a and hold the button down until b (rule 11: Martin and Priya hold "Hold to talk" for the whole line;
   * the release lands the bubble). Arrives >= 0.15 s before a; the hand may rest there afterwards. */
  P.hold = (a, b, target, x) => add('click', a, target, Object.assign({ down: Math.max(.12, b - a), hold: true }, x));
  /** Voice line n said through the app: hold `target` (default 'app:talk', the capture's box for "Hold to talk").
   * v5: on the clock's own talk beat when it has one (marks talk<n> and talk<n>_up, or cues.json talk: the press
   * ~0.72 s before the first word, the release 0.12 s after the last); else (v4) from the line's onset to its end.
   * x.lead / x.tail shift the press earlier and the release later on top of either. */
  P.talk = (n, target = 'app:talk', x = {}) => {
    const b = talkBeat(n);
    const a = (b ? b.press : V(n)) - (x.lead || 0), z = (b ? b.release : VE(n)) + (x.tail || 0);
    return P.hold(a, z, target, Object.assign({ name: x.name || 'talk', line: n, beat: b ? 'clock' : 'speech', bubble: b ? b.bubble : null, space: !!(b && b.how === 'space') }, x));
  };
  /** The busy ring (arrow with a spinning ring) from a to b. */
  P.busy = (a, b) => add('busy', a, null, { b });
  /** Leave by a cut: hidden from t (lint warns unless t is a cut in every shot showing this machine). */
  P.hide = t => add('hide', t, null);
  /** Come back at a cut, at target. */
  P.show = (t, target) => add('show', t, target);
  /** A teleport (only on a cut: lint warns otherwise). */
  P.jump = (t, target) => add('jump', t, target);

  function resolve(target, t, x = {}) {
    let p = null;
    if (typeof target === 'function') { const q = target(t); p = q ? [q[0], q[1]] : null; }       // e.g. a plan element at t (layer px)
    else if (Array.isArray(target)) p = [target[0], target[1]];
    else if (target && typeof target === 'object' && target.x != null) p = [target.x, target.y];
    else if (typeof target === 'string') {
      if (!P.desk) throw new Error(`pointer('${machine}'): target '${target}' needs a desk (desk({pointer}))`);
      const q = P.desk.point(t, target, x.pick);
      if (q) p = [q[0] / P.desk.scale(), q[1] / P.desk.scale()];
      else { P.notes.push(`${target} at ${t.toFixed(2)}: not on the desktop (the pointer stays put)`); return null; }
    }
    if (p && (x.dx || x.dy)) p = [p[0] + (x.dx || 0), p[1] + (x.dy || 0)];
    return p;
  }
  const travelFor = dist => clamp(.6 + dist * unit / 1800, .6, 1.0);
  function build() {
    const A = acts.slice().sort((a, b) => a.t - b.t || a.i - b.i);
    const segs = [], downs = [], busy = [], hides = [], jumps = [], clicks = [], hovers = [], notes = [];
    let cur = [o.rest[1], o.rest[2]], free = o.rest[0], hidden = null;
    for (const a of A) {
      if (a.kind === 'busy') { busy.push([a.t, a.b]); continue; }
      if (a.kind === 'hide') { hidden = a.t; hides.push({ a: a.t, b: Infinity }); continue; }
      const settle = a.kind === 'click' ? .15 : 0, arrive = a.t - settle;
      const p = a.target == null ? cur : resolve(a.target, arrive, a);
      if (!p) continue;
      if (a.kind === 'show' || a.kind === 'jump') {
        if (a.kind === 'show' && hidden != null) { hides[hides.length - 1].b = a.t; hidden = null; }
        jumps.push({ t: a.t, from: cur.slice(), to: p.slice(), kind: a.kind });
        segs.push({ a: a.t, b: a.t, from: p, to: p, jump: true });
        cur = p; free = a.t; continue;
      }
      const dist = Math.hypot(p[0] - cur[0], p[1] - cur[1]);
      if (dist > .5) {
        const travel = a.d || travelFor(dist);
        let leave = Math.max(free, arrive - travel), end = arrive;
        if (end - leave < .6 - 1e-3 && dist * unit > 6) {
          notes.push(`${a.kind} at ${a.t.toFixed(2)}${typeof a.target === 'string' ? ' (' + a.target + ')' : ''}: a ${(end - leave).toFixed(2)} s trip of ${(dist * unit).toFixed(0)} px (a hand takes 0.6-1.0 s): start it earlier or free the hand sooner`);
          if (end - leave < .08) end = leave + .08;
        }
        if (a.d && a.d > 1.0 + 1e-3) notes.push(`${a.kind} at ${a.t.toFixed(2)}: a ${a.d.toFixed(2)} s trip (slower than a hand, 0.6-1.0 s)`);
        if (leave < free - 1e-6) leave = free;
        segs.push({ a: leave, b: end, from: cur.slice(), to: p.slice(), arc: (rand(a.i + 1, 71) < .5 ? -1 : 1) * Math.min(.07 * dist, 26 / unit) });
        cur = p;
      }
      if (a.kind === 'click') {
        if (a.space) notes.push(`talk at ${a.t.toFixed(2)}: line ${a.line} is held with Space on the clock (cues.json talk: how space), not by the pointer`);
        const presses = a.double ? [[a.t, a.t + .08], [a.t + .16, a.t + .24]] : [[a.t, a.t + (a.down || .12)]];
        presses.forEach(d => downs.push(d));
        clicks.push({ t: a.t, x: cur[0], y: cur[1], target: typeof a.target === 'string' ? a.target : null, name: a.name || (typeof a.target === 'string' ? a.target : null), double: !!a.double,
          hold: !!a.hold, presses: presses.map(d => d[0]), releases: presses.map(d => d[1]),
          line: a.line != null ? a.line : null, beat: a.beat || null, bubble: a.bubble != null ? a.bubble : null });
        hovers.push({ a: arrive, b: Infinity, target: a.target, name: a.name || a.target });     // until the hand leaves
        free = presses[presses.length - 1][1] + .12;
      } else {
        if (typeof a.target === 'string') hovers.push({ a: arrive, b: Infinity, target: a.target, name: a.name || a.target, to: true });
        free = arrive;
      }
    }
    // a hover ends when the hand leaves
    for (const h of hovers) if (h.b === Infinity) { const s = segs.find(g => g.a >= h.a - 1e-6 && !g.jump && g.b > g.a); h.b = s ? s.a : Infinity; }
    P.notes = notes;
    return { segs, downs, busy, hides, jumps, clicks, hovers, end: cur };
  }
  P.plan = () => {
    if (plan) return plan;
    const p = build();
    if (G.ENGINE_READY) plan = p;               // targets on the desk resolve only once its page is ready
    return p;
  };
  /** {x, y, busy (angle | false), down (0/1), hidden, hover, pressed} at t. */
  P.at = t => {
    const pl = P.plan();
    let x = o.rest[1], y = o.rest[2];
    for (const s of pl.segs) {
      if (t < s.a) break;
      if (s.jump || t >= s.b) { x = s.to[0]; y = s.to[1]; continue; }
      // the minimum-jerk curve (a human reach: bell-shaped speed, peak 1.875x the average)
      const u = (t - s.a) / (s.b - s.a), e = u * u * u * (10 - 15 * u + 6 * u * u), dx = s.to[0] - s.from[0], dy = s.to[1] - s.from[1], L = Math.hypot(dx, dy) || 1;
      const off = s.arc * Math.sin(Math.PI * e);
      x = s.from[0] + dx * e - dy / L * off; y = s.from[1] + dy * e + dx / L * off;
      break;
    }
    const b = pl.busy.find(s => t >= s[0] && t < s[1]);
    const down = pl.downs.some(d => t >= d[0] && t < d[1]) ? 1 : 0;
    const hidden = pl.hides.some(h => t >= h.a && t < h.b);
    const hv = pl.hovers.find(h => t >= h.a && t < h.b);
    return { x, y, busy: b ? +(((t - b[0]) * 360) % 360).toFixed(1) : false, down, hidden, hover: hv ? hv.name : null, pressed: hv && down ? hv.name : null };
  };
  /** The cursor key for the shop PC page: {x, y[, busy]} in logical px, or null while hidden. */
  P.cursor = t => { const s = P.at(t); if (s.hidden) return null; const c = { x: +s.x.toFixed(2), y: +s.y.toFixed(2) }; if (s.busy !== false) c.busy = s.busy; return c; };
  Object.defineProperty(P, 'clicks', { get: () => P.plan().clicks });
  /** For a comp or plan layer (space 'layer'): the same 2009 arrow, drawn in the layer's px; call from the item's over. */
  P.draw = (layer, scale = 1.5) => { const c = cursor(layer, scale); return t => { const s = P.at(t); c.at(s.x, s.y, !s.hidden); }; };
  POINTERS.push(P);
  return P;
}

/* ================================================================================================ the desk ======== */
const DESKS = [];
/** desk(o): one machine's screen as ONE state function of film time (see shots.js). */
function desk(o = {}) {
  const src = o.src || 'live/shop', live = G.LIVE[src.slice(5)];
  if (!live) throw new Error('desk: no live page ' + src);
  const P = o.pointer || null;
  const sched = Array.isArray(o.app) ? o.app.map(k => [k[0], k[1]]) : null;        // [[t, app], ...]: the last at or before t
  /** What's in Barnaby's client at t: {key, track, frame} or null (blank). */
  function appAt(t) {
    let a = o.app;
    if (sched) { a = null; for (const k of sched) if (t >= k[0] - 1e-6) a = k[1]; }
    if (typeof a === 'function' && !a.isTrack) a = a(t);
    if (!a) return null;
    if (a.isTrack) { const f = a.at(t); return f ? { key: f.key, track: a, frame: f } : (a.ok ? null : null); }
    if (typeof a === 'string') return { key: a, track: null, frame: null };
    if (a.file) return { key: a.__v4 ? 'rapp4/' + a.file : a.file, track: null, frame: a };       // a manifest frame (appFrame)
    return null;
  }
  // the app frame for the page: appSrc (the page's contract: an absolute URL, drawn in the client; null = blank)
  const urlOf = key => new URL(G.appURL(key), document.baseURI).href;
  const baseOf = t => {
    const s = Object.assign({}, typeof o.state === 'function' ? o.state(t) : (o.state || {}));
    if (o.app != null) { const a = appAt(t); s.appSrc = a ? urlOf(a.key) : null; }
    return s;
  };
  const pageTarget = n => n && typeof n === 'string' && !n.startsWith('app:') ? n.replace(/^desk:/, '') : null;
  const D = (t, lt) => {
    const s = baseOf(t);
    if (P) {
      if ('cursor' in s && s.cursor !== undefined && !D.__cursorWarned) { D.__cursorWarned = true; note(`desk ${src}: the scene sets cursor directly while a pointer drives it (the pointer wins)`); }
      s.cursor = P.cursor(t);
      if (o.hover !== false) {                    // the page's hover and press (its target ids: tb:bell, icon:barnaby, nav:po ...)
        const p = P.at(t), hv = pageTarget(p.hover), pr = pageTarget(p.pressed);
        if (hv && !('hover' in s)) s.hover = TARGETS[hv] && !/^[.#\[]/.test(TARGETS[hv]) ? TARGETS[hv] : hv;
        if (pr && !('press' in s)) s.press = TARGETS[pr] && !/^[.#\[]/.test(TARGETS[pr]) ? TARGETS[pr] : pr;
      }
    }
    return o.map ? o.map(s, t) : s;
  };
  Object.assign(D, { isDesk: true, src, pointer: P, machine: o.machine || (P && P.machine) || src.slice(5), appAt, base: baseOf, opts: o });
  if (P) P.desk = D;

  // the probe: a hidden copy of the page, for measuring where things are in any state (never shown)
  let host = document.getElementById('desk-probes');
  if (!host) { host = el('div', { attrs: { id: 'desk-probes' } }, document.body); css(host, { position: 'absolute', left: '-30000px', top: '0', width: '1920px', height: '1080px', visibility: 'hidden', pointerEvents: 'none' }); }
  const [pw, ph] = sizeOf(src);
  const probe = el('iframe', { attrs: { src: live.url, scrolling: 'no', tabindex: '-1' } }, host);
  css(probe, { width: pw + 'px', height: ph + 'px', border: '0', position: 'absolute', left: '0', top: '0' });
  LIVE_FRAMES.push(probe);
  const VOLATILE = ['cursor', 'secs', 'marquee', 'ram', 'cpu', 'loading', 'app', 'appSrc', 'hover', 'press', 'pressed', 'barnabyK'];
  const cache = new Map();
  let lastKey = null;
  /** Rects of named elements (source px of the page) in the state at t: 'client', 'window', a CSS selector, or a name
   * from o.targets {name: selector}. */
  const pageOf = t => (o.map ? o.map(baseOf(t), t) : baseOf(t));      // the page state without the pointer (no cycle)
  function measure(t) {
    const s = pageOf(t); const k = JSON.stringify(Object.keys(s).filter(x => !VOLATILE.includes(x)).sort().map(x => [x, s[x]]));
    if (cache.has(k)) return cache.get(k);
    const w = probe.contentWindow;
    if (!w || !probe.contentDocument || !probe.contentDocument.body || probe.contentDocument.body.dataset.ready !== '1') return null;
    if (k !== lastKey) { live.apply(w, Object.assign({}, s, { appSrc: null, app: null, cursor: null })); lastKey = k; }   // geometry only: no image to decode
    const doc = probe.contentDocument, R = { __doc: doc, __rects: {} };
    const sc = w.pc && w.pc.el ? w.pc.el.getBoundingClientRect().width / (w.pc.LW || 1280) : 1.5;
    R.scale = sc;
    // the page's own boxes (the contract: pc.boxes(), logical px), else the DOM by selector (the v3 page)
    let boxes = null; try { boxes = w.pc && w.pc.boxes ? w.pc.boxes() : null; } catch (er) { }
    R.get = id => {
      if (id in R.__rects) return R.__rects[id];
      let r = null;
      const b = boxes && boxes[id];
      if (b && b.w > 0 && b.h > 0) r = { x: b.x * sc, y: b.y * sc, w: b.w * sc, h: b.h * sc };
      else {
        const sel = FALLBACK[id] || (/^[.#\[]/.test(id) ? id : null);
        let e = null; try { e = sel ? doc.querySelector(sel) : null; } catch (er) { }
        if (e) { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && w.getComputedStyle(e).visibility !== 'hidden' && w.getComputedStyle(e).display !== 'none') r = { x: q.left, y: q.top, w: q.width, h: q.height }; }
      }
      R.__rects[id] = r; return r;
    };
    cache.set(k, R);
    return R;
  }
  // short names for the page's box ids (look/shop-pc/os.js BOXES), and the v3 page's selectors for the same things
  const TARGETS = Object.assign({ client: 'win:barnaby:client', window: 'win:barnaby', bell: 'tb:bell', tray: 'tray:bell', title: 'win:barnaby:title',
    browser: 'win:browser', page: 'win:browser:page' }, (G.DESK_TARGETS || {})[src] || {}, o.targets || {});
  const FALLBACK = { 'win:barnaby:client': '#barnaby-client', 'win:barnaby': '.barnaby-slot', 'tb:bell': '.barnaby-tb', 'tray:bell': '.barnaby-tray',
    'win:barnaby:title': '.barnaby-slot .titlebar', 'win:browser': '.win.browser', taskbar: '.taskbar' };
  const selOf = name => TARGETS[name] || name;
  /** A named element's rect (source px) at t, or null. */
  D.rect = (t, name) => { const R = measure(t); return R ? R.get(selOf(name)) : null; };
  /** Source px per logical px of the page (1.5 for the 2009 desktop at 1920x1080). */
  let SC = null;
  D.scale = () => {
    if (SC) return SC;
    const w = probe.contentWindow;
    if (w && w.pc && w.pc.el && probe.contentDocument.body.dataset.ready === '1') SC = w.pc.el.getBoundingClientRect().width / (w.pc.LW || 1280);
    return SC || 1.5;
  };
  /** An element's point in the page's source px at t: [x, y, r]. spec 'app:<box>' (the real app's box in the window
   * at t), 'desk:<name>' or a name or selector (a desktop element), or [x, y] (logical px). pick: [u, v] where in the
   * element (0..1, default its centre). */
  D.point = (t, spec, pick) => {
    if (Array.isArray(spec)) { const k = D.scale(); return [spec[0] * k, spec[1] * k, 14]; }
    if (typeof spec !== 'string') return null;
    const [u, v] = pick || [.5, .5];
    if (spec.startsWith('app:')) {
      const a = appAt(t), box = a && a.track ? a.track.box(spec.slice(4), t) : a && a.frame && a.frame.boxes ? normBox(a.frame.boxes[spec.slice(4)]) : null;
      const cl = D.rect(t, 'client');
      if (!box || !cl) return null;
      const info = a.track || captureInfo(a.key) || {}, cw = (info.css || [460, 578])[0], ch = (info.css || [460, 578])[1];
      const kx = cl.w / cw, ky = cl.h / ch;
      return [cl.x + (box.x + box.w * u) * kx, cl.y + (box.y + box.h * v) * ky, Math.min(box.w * kx, box.h * ky) / 2];
    }
    const r = D.rect(t, spec.replace(/^desk:/, ''));
    return r ? [r.x + r.w * u, r.y + r.h * v, Math.min(r.w, r.h) / 2] : null;
  };
  /** The three screen framings (rule 7) at t: 'whole' (s=1), 'work' (s=1.25: his window whole in width with its left
   * edge, Theo's columns and the taskbar), 'card' (o.s <= 1.5, centred on o.on: an element spec or [x, y] source px,
   * his window's edge and Theo's page kept in frame). */
  D.frame = (name, t, x = {}) => {
    if (name === 'whole') return [W / 2, H / 2, 1];
    const win = D.rect(t, 'window') || D.rect(t, 'client');
    if (name === 'work') {
      const s = x.s || 1.25, vw = W / s, vh = H / s;
      let cx = win ? Math.min(W, win.x + win.w + (x.margin == null ? 12 : x.margin)) - vw / 2 : W / 2;
      if (win && win.x - (x.keep == null ? 0 : x.keep) < cx - vw / 2) cx = win.x - (x.keep || 0) + vw / 2;    // its left edge in frame
      return D.clamp([cx, H - vh / 2, s], t, x);
    }
    if (name === 'card') {
      const s = Math.min(x.s || SCREEN_CAP, SCREEN_CAP);
      let c = Array.isArray(x.on) ? x.on : typeof x.on === 'string' ? D.point(t, x.on) : null;
      if (!c && x.on && x.on.x != null) c = [x.on.x + x.on.w / 2, x.on.y + x.on.h / 2];
      if (!c) { note(`desk.frame('card') at ${t.toFixed(2)}: ${JSON.stringify(x.on)} isn't on the desktop: the working frame instead`); return D.frame('work', t, x); }
      return D.clamp([c[0] + (x.dx || 0), c[1] + (x.dy || 0), s], t, x);
    }
    throw new Error('desk.frame: whole | work | card');
  };
  /** The desktop clamp: a camera [x, y, s] kept inside the desktop and, while his window sits in its slot, with at least
   * `keep` px (default 160) of Theo's page left of the window in frame; s capped at 1.5. */
  D.clamp = (cam, t, x = {}) => {
    const s = Math.min(cam[2], x.cap || SCREEN_CAP), vw = W / s, vh = H / s;
    let L = cam[0] - vw / 2, T = cam[1] - vh / 2;
    const win = D.rect(t, 'window'), keep = x.keep == null ? 160 : x.keep;
    if (win && win.x > keep + 40 && win.x + win.w <= W + 1 && win.w < W * .8) L = Math.min(L, win.x - keep);
    L = clamp(L, 0, W - vw); T = clamp(T, 0, H - vh);
    return [+(L + vw / 2).toFixed(2), +(T + vh / 2).toFixed(2), +s.toFixed(4)];
  };
  /** A held framing as an item's cam: D.cam('work') / D.cam('card', {on: 'app:card'}) (resolved at the item's start,
   * once the page is measurable). */
  D.cam = (name, x = {}) => {
    let c = null;
    const f = (t, it) => { if (c) return c; const v = D.frame(name, x.at != null ? x.at : it ? it.at : t, x); if (G.ENGINE_READY) c = v; return v; };
    f.moves = []; return f;
  };
  /** One eased move between two framings (names or [x, y, s]) starting at a: camMove's rules. o.from / o.to: the
   * framings' options (e.g. {on: 'app:card'}); o.d a length. */
  D.move = (a, from, to, x = {}) => {
    let mv = null;
    return (t, it) => {
      if (mv) return mv(t);
      const F = typeof from === 'string' ? D.frame(from, a, x.from || {}) : from, T = typeof to === 'string' ? D.frame(to, a, x.to || {}) : to;
      const m = camMove(a, F, T, x); if (G.ENGINE_READY) mv = m; return m(t);
    };
  };
  /** Every click of this desk's pointer: [{t, x, y, target, double, presses}] (the foley's times). */
  Object.defineProperty(D, 'clicks', { get: () => (P ? P.clicks : []) });
  D.probe = probe;
  DESKS.push(D);
  return D;
}

/* ================================================================================================ cameras ========= */
/** One eased move (rule 8): holds `from` until a, eases to `to` (easeInOutSine), holds `to`. Its length is the longest
 * of 0.6 s, the speed limit (|ds| / 0.25 per second on screens, 0.35 on plans and worlds) and a third of the frame a
 * second for the pan; o.d asks for a length (the lint warns if it breaks a limit). o.on 'screen' | 'plan' | 'world'. */
function camMove(a, from, to, o = {}) {
  const kind = o.on || 'screen', rate = RATE[kind] || .25;
  const kAvg = (from[2] + to[2]) / 2, pan = Math.hypot(to[0] - from[0], to[1] - from[1]) * kAvg;
  const need = Math.max(.6, Math.abs(to[2] - from[2]) / rate, pan / PAN_RATE);
  const d = o.d || need;
  const f = (t) => { if (t <= a) return from.slice(); if (t >= a + d) return to.slice(); const e = easeInOutSine((t - a) / d); return [lerp(from[0], to[0], e), lerp(from[1], to[1], e), lerp(from[2], to[2], e)]; };
  f.moves = [{ a, d, from, to, kind, need }];
  f.d = d;
  return f;
}
/** A held framing as a camera function (no drift): the same as [x, y, s], with its kind for the lint. */
const camHold = (x, y, s = 1) => { const f = () => [x, y, s]; f.moves = []; return f; };
/** A plan framing: s capped at 1.6 (rule 7; keep a neighbouring wall or label in frame). */
const planCam = (x, y, s = 1) => { if (s > PLAN_CAP + 1e-6) note(`planCam(${x}, ${y}, ${s}): over the plan cap, held at ${PLAN_CAP}`); return [x, y, Math.min(s, PLAN_CAP)]; };
/** A screen framing: s capped at 1.5. */
const screenCam = (x, y, s = 1) => { if (s > SCREEN_CAP + 1e-6) note(`screenCam(${x}, ${y}, ${s}): over the screen cap, held at ${SCREEN_CAP}`); return [x, y, Math.min(s, SCREEN_CAP)]; };

/* ================================================================================================ the 2009 window == */
/** The Windows 7 open (rule 3) on a click at `c` (the press; a double-click's first press): the busy ring ~0.5 s, the
 * window growing 92% -> 100% and fading in over 0.25 s from c + lag (0.1), the client blank ~0.3 s, then the app paints.
 *   const op = winOpen(M('open_click'), {mode: 'slot'});
 *   op.k(t)        barnabyK, LINEAR 0..1 (the page eases it: look/shop-pc/os.js)
 *   op.state(t)    {barnaby: 'off' | mode, barnabyK} for the desk's state (off before the click)
 *   op.painted(t)  true once the app paints (until then the desk's app is null: the blank client)
 *   op.busy        [a, b] for the pointer: P.busy(...op.busy)
 * winClose(c) is the reverse ({barnaby: mode, barnabyK 1 -> 0}, then 'off'). */
function winOpen(c, o = {}) {
  const g0 = c + (o.lag == null ? .1 : o.lag), g = o.grow || .25, paint = g0 + g + (o.blank == null ? .3 : o.blank), mode = o.mode || 'slot';
  const k = t => clamp((t - g0) / g);
  return { click: c, busy: [c, c + (o.busy || .5)], grow: [g0, g0 + g], paint, k, mode,
    state: t => (t < c ? { barnaby: 'off' } : { barnaby: mode, barnabyK: +k(t).toFixed(4) }), painted: t => t >= paint - 1e-6 };
}
function winClose(c, o = {}) {
  const g0 = c + (o.lag == null ? .05 : o.lag), g = o.grow || .25, mode = o.mode || 'slot';
  const k = t => 1 - clamp((t - g0) / g);
  return { click: c, shut: g0 + g, k, state: t => (t >= g0 + g ? { barnaby: 'off' } : { barnaby: mode, barnabyK: +k(t).toFixed(4) }) };
}
/** A running clock (as the page's PC.tick): base 'HH:MM[:SS]' + dt film seconds -> {time: 'HH:MM', secs}. */
function tick(base, dt = 0) {
  const [h, m, sec] = base.split(':').map(Number), T = Math.floor(h * 3600 + m * 60 + (sec || 0) + Math.max(0, dt) + 1e-6);
  const hh = Math.floor(T / 3600) % 24, mm = Math.floor(T / 60) % 60;
  return { time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, secs: T % 60 };
}

Object.assign(G, { appTrack, APP_TRACKS: TRACKS, captureInfo, pointer, POINTERS, talkBeat, desk, DESKS, camMove, camHold, planCam, screenCam, winOpen, winClose, tick,
  SCREEN_CAP, PLAN_CAP, CAM_RATE: RATE, PAN_RATE });
})(window);
