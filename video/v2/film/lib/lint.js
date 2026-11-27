/* The film's screen-grammar lint (FIX_PLAN.md section 1): checks every shot of every scene against the rules without
 * rendering, by evaluating the same pure functions the frames use (cameras, page states, the pointer, the tracks) at
 * 24 fps. render.js prints it after test, at, sheet and verify, and on its own with `render.js lint [t0 t1]`.
 *   window.lint(a, b, {at: [t...]})  -> [{kind, scene, i, src, t0, t1, n, msg}]   items overlapping [a, b) (or visible
 *                                       at one of the times in `at`), one entry per item and kind
 * Kinds: cap (over a framing cap), upscale (a capture shown bigger than its pixels), detail (a cut straight into a
 * tight framing), still (a still where a track exists), bare (the app outside its window), speed / short / moves /
 * drift / hold / establish (rule 8 and 6), ladder / pin / open / world-hold (rule 15), glass / continuity (rule 4),
 * cursor / hand / foley / press (rule 10), engine (a note from the engine: a fallback it took). */
(function (G) {
'use strict';
const DT = 1 / 24;
const kindOf = src => G.isRoom(src) ? 'room' : (src.startsWith('live/') || /^rapp\d?\//.test(src) || src.startsWith('realapp/')) ? 'screen'
  : (src.startsWith('comp/') || src.startsWith('syn/') || src.startsWith('film/')) ? 'world' : 'other';
const isCapture = src => /^rapp\d?\//.test(src) || src.startsWith('realapp/');
const VOLATILE = ['cursor', 'secs', 'marquee', 'ram', 'cpu', 'loading', 'hover', 'press', 'pressed', 'busy'];
// the desktop's keys whose change inside a shot needs a click within CAUSE s before it (rule 1): his window, the
// browser, Theo's page, the theme, the restore-down (look/shop-pc/os.js STATE CONTRACT)
G.WINDOW_KEYS = G.WINDOW_KEYS || ['barnaby', 'browser', 'page', 'theme', 'reports'];
const CAUSE = 2.0;
const CLICKY = /click|^tab|press|release/i;
const f2 = x => (+x).toFixed(2);
const sceneOf = t => { const s = CUES.scenes.find(c => t >= c.start && t < c.end); return s ? s.id : '?'; };

function lint(a = 0, b = G.DURATION || CUES.duration, o = {}) {
  const out = new Map();
  const add = (it, kind, t, msg, worst) => {
    const k = `${it.__seqId}|${it.__idx}|${kind}`;
    const e = out.get(k);
    if (!e) out.set(k, { kind, scene: it.__scene, i: it.__idx, src: it.src, at: it.at, t0: t, t1: t, n: 1, msg, worst: worst == null ? 0 : worst });
    else { e.t1 = Math.max(e.t1, t); e.t0 = Math.min(e.t0, t); e.n++; if (worst != null && worst > e.worst) { e.worst = worst; e.msg = msg; } }
  };
  const sets = (G.APP_TRACK_SETS || []).map(s => G.appTrack(s)).concat(Object.values(G.APP_TRACKS || {})).filter((x, i, A) => x.ok && A.indexOf(x) === i);
  const trackAt = t => sets.find(tr => tr.covers(t)) || null;
  // a click's foley: any click-like cue (mouse_click, tab_close, tab, dblclick, ...; not the lamp's); a double-click cue
  // covers both of its presses
  const CLICKS = (CUES.sfx || []).filter(e => CLICKY.test(e.type) && !/lamp/i.test(e.type));
  const hasClickSfx = CLICKS.length > 0;
  const heard = p => CLICKS.some(e => (/dbl|double/i.test(e.type) ? p >= e.t - .08 && p <= e.t + .32 : Math.abs(e.t - p) < .08));

  (G.SEQS || []).forEach((sq, si) => {
    sq.list.forEach((it, i) => {
      it.__seqId = si; it.__idx = i; it.__scene = sq.scene != null ? sq.scene : sceneOf(it.at);
      const start = it.showAt != null ? it.showAt : it.at, end = it.end;
      if (!(end > start)) return;
      const wanted = o.at ? o.at.some(t => t >= start - 1e-6 && t < end) : end > a && start < b;
      if (!wanted) return;
      const kind = kindOf(it.src), prev = it.prev, next = it.next;
      const ts = []; for (let t = start; t < end - 1e-6; t += DT) ts.push(t);
      if (!ts.length) return;
      const camAt = t => (it.bl ? null : G.camOf(it, t));
      const c0 = camAt(start);
      // rule 6: back on the framing we left. The nearest earlier shot of this screen within three shots (only inserts
      // or a world between) and 8 s ended on this framing; or the shot this one continues across a scene boundary
      const back = (() => {
        if (!c0 || it.bl) return null;
        for (let j = i - 1; j >= 0 && j >= i - 3; j--) {
          const q = sq.list[j];
          if (q.src !== it.src) continue;
          return j < i - 1 && it.at - q.end <= 8 && sameCam(G.camOf(q, q.end - DT), c0) ? 'return' : null;
        }
        if (prev) return null;
        // the first shot of a scene: the latest shot of this screen in the scenes before, ending within 8 s
        let best = null;
        for (const q2 of G.SEQS || []) if (q2 !== sq) for (const x of q2.list) if (x.src === it.src && !x.bl && x.end <= start + DT && x.end >= start - 8 && (!best || x.end > best.end)) best = x;
        if (!best || !sameCam(G.camOf(best, best.end - DT), c0)) return null;
        return Math.abs(best.end - start) <= DT + 1e-6 ? 'continues' : 'return';
      })();

      // ---- caps and upscaling
      if (kind === 'screen' || kind === 'world') {
        const cap = kind === 'screen' ? G.SCREEN_CAP : G.PLAN_CAP;
        for (const t of ts) { const c = camAt(t); if (c && c[2] > cap + .005) add(it, 'cap', t, `s=${f2(c[2])} over the ${kind === 'screen' ? 'screen' : 'plan'} cap ${cap}`, c[2]); }
      }
      if (kind === 'screen' && isCapture(it.src) && !it.src.includes('/track/')) {
        add(it, 'bare', start, 'the real app full frame, outside its window (rule 9: always inside its window or browser)');
        for (const t of ts) { const p = G.placeAt(it, t); if (p.k > 1.02) add(it, 'upscale', t, `upscales the capture ${f2(p.k)}x (s=${f2(p.c[2])})`, p.k); }
      }
      // the app in a desktop window: client px x camera vs the capture's px
      const stateAt = t => (it.state && it.s.live ? full(it.s, it.state(t, t - it.at)) : null);
      if (kind === 'screen' && it.src === 'live/shop' && it.state) {
        for (const t of ts) {
          const st = stateAt(t); if (!st) continue;
          const da = it.desk ? it.desk.appAt(t) : null, key = da ? da.key : st.app || null;    // v4 desks: appSrc from a key
          if (!key) continue;
          const info = G.captureInfo(key); if (!info) continue;
          const cl = it.desk && it.desk.rect(t, 'client'), cw = cl ? cl.w : 690, p = G.placeAt(it, t), shown = cw * p.k, r = shown / info.px[0];
          if (r > 1.02) add(it, 'upscale', t, `upscales the capture ${f2(r)}x in his window (client ${cw.toFixed(0)} px at s=${f2(p.c[2])} = ${shown.toFixed(0)} px from ${info.px[0]} px)`, r);
          if (!key.includes('/track/')) { const tr = trackAt(t); if (tr) add(it, 'still', t, `a still (${key.split('/').pop()}) where the track '${tr.set}' exists`); }
        }
      }
      if (kind === 'screen' && isCapture(it.src) && !it.src.includes('/track/')) for (const t of ts) { const tr = trackAt(t); if (tr) { add(it, 'still', t, `a still capture where the track '${tr.set}' exists`); break; } }

      // ---- the camera: moves, speed, drift, holds (screens and worlds; rooms have their operator)
      if ((kind === 'screen' || kind === 'world') && !it.bl) {
        const moves = []; let cur = null;
        for (let j = 1; j < ts.length; j++) {
          const c = camAt(ts[j]), p = camAt(ts[j - 1]);
          const k = G.placeAt(it, ts[j]).k, moving = Math.abs(c[2] - p[2]) > 2e-5 || Math.hypot(c[0] - p[0], c[1] - p[1]) * k > .25;
          if (moving) { if (!cur) cur = { a: ts[j - 1], b: ts[j], c0: p, c1: c, peak: 0 }; cur.b = ts[j]; cur.c1 = c; cur.peak = Math.max(cur.peak, Math.abs(c[2] - p[2]) / DT); }
          else if (cur && ts[j] - cur.b > 1.5 * DT) { moves.push(cur); cur = null; }
        }
        if (cur) moves.push(cur);
        const real = moves.filter(m => { const ds = Math.abs(m.c1[2] - m.c0[2]), pan = Math.hypot(m.c1[0] - m.c0[0], m.c1[1] - m.c0[1]) * G.placeAt(it, m.b).k, dur = m.b - m.a;
          if (dur > 1 && ds < .02 && pan < 14) { if (kind === 'screen') add(it, 'drift', m.a, `a slow drift (${f2(dur)} s, ds ${ds.toFixed(3)}, ${pan.toFixed(0)} px): screens hold still (rule 8)`); return false; }
          return true; });
        if (real.length > 1) add(it, 'moves', real[1].a, `${real.length} camera moves in one shot (rule 8: one per shot)`, real.length);
        for (const m of real) {
          const dur = m.b - m.a + DT, ds = Math.abs(m.c1[2] - m.c0[2]);
          if (dur < .6 - DT) add(it, 'short', m.a, `a ${f2(dur)} s move (at least 0.6 s)`);
          if (kind === 'screen' && ds / dur > G.CAM_RATE.screen + .012) add(it, 'speed', m.a, `a push at ${(ds / dur).toFixed(2)} scale/s (${f2(m.c0[2])} -> ${f2(m.c1[2])} in ${f2(dur)} s; at most 0.25/s on screens)`, ds / dur);
          const pan = Math.hypot(m.c1[0] - m.c0[0], m.c1[1] - m.c0[1]) * G.placeAt(it, m.b).k;
          if (kind === 'screen' && pan / dur > G.PAN_RATE * 1.05) add(it, 'pan', m.a, `a pan at ${(pan / dur).toFixed(0)} px/s (a third of the frame a second at most)`, pan / dur);
        }
        const last = real[real.length - 1];
        const continues = next && next.src === it.src && next.at <= end + 1e-6 && !next.open && sameCam(G.camOf(next, next.at), camAt(end - DT));
        if (last && !continues && end - (last.b + DT) < 1.0 - DT) add(it, 'hold', last.b, `holds ${f2(end - last.b - DT)} s after its move before the cut (at least 1.0 s)`);
        // establish first: an arrival on a screen lands on the whole screen and holds 1.5 s
        if (kind === 'screen' && it.src.startsWith('live/') && (!prev || kindOf(prev.src) !== 'screen') && !(prev && prev.close) && !back) {
          if (c0 && c0[2] > 1.02) add(it, 'establish', start, `an arrival on the screen at s=${f2(c0[2])} (rule 6: land on the whole screen, s=1)`);
          else if (real[0] && real[0].a - start < 1.5 - DT) add(it, 'establish', real[0].a, `the first move ${f2(real[0].a - start)} s after the arrival (hold the whole screen 1.5 s)`);
        }
      }

      // ---- cutting into a detail
      if ((kind === 'screen' || kind === 'world') && c0 && c0[2] > 1.05 && !it.pushFrom && !it.bl) {
        const returning = sq.list.slice(0, i).some(q => q.src === it.src && sameCam(G.camOf(q, q.end - DT), c0));
        const contin = (prev && prev.src === it.src && sameCam(G.camOf(prev, it.at - DT), c0)) || !!back;
        if (!returning && !contin) add(it, 'detail', start, `${it.open ? 'opens' : 'cuts'} straight into s=${f2(c0[2])} (rule 7: reach a tight framing by a move from one that shows where it is)`);
      }

      // ---- the ladder (rule 15)
      const pk = prev ? kindOf(prev.src) : null;
      if (kind === 'screen' && pk === 'room' && !it.pushFrom && back !== 'return') add(it, it.pin ? 'pin' : 'ladder', start, it.pin ? 'the push through the glass falls back to a cut (the room shot before it has no glass on this frame)' : 'room -> screen by a cut (rule 15: only by the push through the glass)');
      if (kind === 'world' && pk === 'screen' && !it.open) add(it, 'ladder', start, 'screen -> world by a cut (rule 15: the circle opens out of the element that causes it)');
      if (kind === 'world' && it.open && it.open.from == null && pk === 'screen') add(it, 'open', start, 'the circle opens at a fixed frame point, not out of an element (open.from)');
      if (kind === 'screen' && pk === 'world' && !prev.close) add(it, 'ladder', start, 'world -> screen by a cut (rule 15: the circle closes back into the same element)');
      if (kind === 'screen' && pk === 'world' && prev.close && prev.close.into == null) add(it, 'open', start, 'the circle closes into a fixed frame point, not an element of the window (close.into)');
      if (kind === 'world' && it.open && pk === 'screen' && end - it.at < 2.5 - DT) add(it, 'world-hold', start, `the world holds ${f2(end - it.at)} s (each switch at least 2.5 s)`);

      // ---- the glass (rule 4)
      if (kind === 'room' && it.gq) {
        const sampled = ts.filter((t, j) => j % 6 === 0 || j === ts.length - 1);
        if (!it.scrSrc && sampled.some(t => it.gq(t))) add(it, 'glass', start, 'the monitor is in frame but shows its baked texture (give the room a screen, or the seq a desk)');
      }
      if (kind === 'room' && it.bl && !it.gq && G.glassOf({ src: it.src, at: it.at, glassFromStill: true, bl: null }))
        add(it, 'glass', start, `its Blender shot ${it.bl.id} has no glass quad, so the monitor shows its baked texture: pass glassFromStill: true (locked off on ${it.src}'s camera) or glass: '<still>'`);
      // continuity at the cuts between a room's glass and a 2D screen of the same page
      const glassState = (q, t) => (q.scrSrc && q.scrSrc.state ? full(q.scr, q.scrSrc.state(t, t - q.at)) : null);
      if (kind === 'screen' && it.state && pk === 'room' && prev.scrSrc && prev.scrSrc.src === it.src) {
        const d = diff(glassState(prev, start), stateAt(start));          // the same moment on both
        if (d) add(it, 'continuity', start, `the 2D screen and the glass before it disagree: ${d}`);
      }
      if (kind === 'room' && it.scrSrc && prev && kindOf(prev.src) === 'screen' && prev.state && prev.src === it.scrSrc.src) {
        const d = diff(full(prev.s, prev.state(start, start - prev.at)), glassState(it, start));
        if (d) add(it, 'continuity', start, `the glass and the 2D screen before it disagree: ${d}`);
      }

      // ---- a window that appears across a cut between two shots of the same desktop, with no click (rule 1)
      if (kind === 'screen' && it.state && prev && prev.src === it.src && prev.state && it.src.startsWith('live/')) {
        const A = full(prev.s, prev.state(start - DT, start - DT - prev.at)), B = stateAt(start);   // (across the cut: the frame before)
        const clicks = (G.POINTERS || []).reduce((X, P) => X.concat(P.plan().clicks.map(c => c.t)), []);
        for (const k of G.WINDOW_KEYS || []) if (A && B && JSON.stringify(A[k] == null ? null : A[k]) !== JSON.stringify(B[k] == null ? null : B[k]) && !clicks.some(x => x <= start + 1e-6 && x > start - CAUSE))
          add(it, 'cut-cause', start, `${k} ${JSON.stringify(A[k])} -> ${JSON.stringify(B[k])} across the cut with no click (rule 1: nothing appears without a cause)`);
      }

      // ---- the cursor (rule 10) and causes (rule 1) on the desktop pages
      if (kind === 'screen' && it.src.startsWith('live/') && it.state) {
        let pc = undefined, ps = null;
        const clicks = (G.POINTERS || []).reduce((A, P) => A.concat(P.plan().clicks.map(c => c.t)), []);
        // a jump is a discontinuity: one frame's step far bigger than its neighbours' (a fast, smooth hand is not one)
        const pos = ts.map(t => { const st = stateAt(t); return st && st.cursor ? st.cursor : null; });
        const step = j => (j > 0 && j < pos.length && pos[j] && pos[j - 1] ? Math.hypot(pos[j].x - pos[j - 1].x, pos[j].y - pos[j - 1].y) : 0);
        for (let j = 1; j < pos.length; j++) {
          const d = step(j);
          if (d > 40 && d > 2.5 * Math.max(step(j - 1), step(j + 1), 4)) add(it, 'cursor', ts[j], `the cursor moves ${d.toFixed(0)} px in one frame, far more than the frames around it (a jump or a flick: a hand takes 0.6-1.0 s a trip)`, d);
        }
        for (const t of ts) {
          const st = stateAt(t), c = st ? st.cursor || null : null;
          if (pc !== undefined) {
            if (!!pc !== !!c) add(it, 'cursor', t, `the cursor ${c ? 'appears' : 'vanishes'} inside the shot (it enters or leaves only by a cut or a frame edge)`);
          }
          if (ps && st) for (const k of G.WINDOW_KEYS || []) {
            if (JSON.stringify(ps[k]) === JSON.stringify(st[k])) continue;
            const caused = clicks.some(x => x <= t + 1e-6 && x > t - CAUSE);
            if (!caused) add(it, 'cause', t, `${k} ${JSON.stringify(ps[k])} -> ${JSON.stringify(st[k])} inside the shot with no click (rule 1: nothing appears without a cause)`);
          }
          pc = c; ps = st;
        }
      }
    });
  });

  // ---- the pointers: human hands, foley, the track's presses
  for (const P of G.POINTERS || []) {
    const pl = P.plan();
    const fake = { __seqId: 'P' + (G.POINTERS || []).indexOf(P), __idx: P.machine, __scene: P.scene ? P.scene.id : sceneOf(P.rest[0]), src: `pointer ${P.machine}`, at: P.rest[0] };
    let nk = 0;
    const inRange = t => (o.at ? o.at.some(x => Math.abs(x - t) < 30) : t >= a && t < b);
    for (const n of P.notes) { const t = +((/at ([0-9.]+)/.exec(n) || [])[1] || P.rest[0]); if (inRange(t)) add(Object.assign({}, fake, { __seqId: fake.__seqId + 'n' + (nk++) }), 'hand', t, n); }
    for (const c of pl.clicks) {
      if (!inRange(c.t)) continue;
      if (hasClickSfx && !c.presses.every(heard)) add(Object.assign({}, fake, { __seqId: fake.__seqId + 'f' + c.t }), 'foley', c.t, `a ${c.hold ? 'press' : 'click'} at ${f2(c.t)}${c.name ? ' (' + c.name + ')' : ''} with no click-like cue on the cue sheet within 0.08 s`);
      if (c.target && c.target.startsWith('app:') && P.desk) {
        const a2 = P.desk.appAt(c.t), tr = a2 && a2.track, pr = tr ? tr.presses() : [];
        if (tr && pr.length && !pr.some(p => Math.abs(p.t - c.t) < .1)) add(Object.assign({}, fake, { __seqId: fake.__seqId + 'p' + c.t }), 'press', c.t, `the hand presses ${c.target} at ${f2(c.t)} but the track '${tr.set}' shows no press within 0.1 s`);
      }
    }
  }
  const res = [...out.values()].sort((x, y) => x.t0 - y.t0 || String(x.kind).localeCompare(y.kind));
  for (const n of G.__lintNotes || []) res.push({ kind: 'engine', scene: '', i: '', src: '', t0: -1, t1: -1, n: 1, msg: n });
  return res;
}
/** A desktop page's state as the page sees it: merged over its preset and defaults (look/shop-pc: pc.preset), so a key
 * left out and the same key at its default agree; 'frame' is the v3 name of 'slot'. */
function full(stillObj, st) {
  if (!st || !stillObj || !stillObj.live) return st;
  let w = null; try { w = stillObj.win(); } catch (e) { }
  let m = st;
  if (w && w.pc && w.pc.preset) { try { m = w.pc.preset(st.preset || 'desktop', st); } catch (e) { } }
  if (m.barnaby === 'frame') m = Object.assign({}, m, { barnaby: 'slot' });
  return m;
}
/** Two app frames that are the same track one frame apart (f01445 and f01446) are one continuous picture. */
let FRAMES = null;
function sameTrackRun(a, b) {
  if (!a || !b) return false;
  if (!FRAMES) {
    FRAMES = new Map();
    for (const tr of Object.values(G.APP_TRACKS || {})) if (tr.ok) tr.frames.forEach((f, i) => {
      const at = { set: tr.set, i }; FRAMES.set(f.key, at); try { FRAMES.set(new URL(G.appURL(f.key), document.baseURI).href, at); } catch (e) { }
    });
  }
  const A = FRAMES.get(a), B = FRAMES.get(b);
  return !!(A && B && A.set === B.set && Math.abs(A.i - B.i) <= 1);
}
function sameCam(p, q) { return p && q && Math.abs(p[2] - q[2]) < .02 * Math.max(p[2], q[2]) && Math.hypot(p[0] - q[0], p[1] - q[1]) < 40; }
/** The difference between two page states that a viewer could see (not the cursor, the second hand or the meters). */
function diff(A, B) {
  if (!A || !B) return null;
  const keys = [...new Set(Object.keys(A).concat(Object.keys(B)))].filter(k => !VOLATILE.includes(k));
  const d = keys.filter(k => JSON.stringify(A[k]) !== JSON.stringify(B[k]) && !((k === 'appSrc' || k === 'app') && sameTrackRun(A[k], B[k])));
  return d.length ? d.slice(0, 5).map(k => `${k} ${JSON.stringify(A[k])} vs ${JSON.stringify(B[k])}`).join('; ') : null;
}
/** The report as text lines (render.js prints them). */
function lintText(res) {
  if (!res.length) return ['lint: clean'];
  const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
  return res.map(r => r.kind === 'engine' ? `  engine     ${r.msg}` :
    `  ${r.kind.padEnd(10)} s${r.scene} #${r.i} ${String(r.src).padEnd(34).slice(0, 34)} ${fmt(r.t0)}${r.t1 > r.t0 + .05 ? '-' + fmt(r.t1) : ''}  ${r.msg}`);
}
Object.assign(G, { lint, lintText });
})(window);
