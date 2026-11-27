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

      // ---- v5: stepped motion (the director: "a bunch of animations that aren't rendered at 30"): a source on screen
      // that changes only every N >= 2 film frames while it moves
      // (on the film's own frames, f / 24, as render.js draws them: a frame up a hair late shows only on the grid)
      const tf = []; for (let f = Math.ceil(start * 24 - 1e-6); f / 24 < end - 1e-6; f++) tf.push(f / 24);
      if (o.stepped !== false) stepped(it, tf, kind, (t, msg, worst, t1) => {
        const x = Object.assign({}, it, { __seqId: it.__seqId + 's' + t.toFixed(2) + msg.slice(0, 12) });
        add(x, 'stepped', t, msg, worst); if (t1 != null) add(x, 'stepped', t1, msg, worst);
      });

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
  // ---- v5: the keystrokes (lib/keys.js, cues.json typing): each letter on screen on its key, each key heard
  if (G.KEYS && o.keys !== false) {
    const inR = t => (o.at ? o.at.some(x => Math.abs(x - t) < 30) : t >= a && t < b);
    const fk = (s, n) => ({ __seqId: 'K' + s.id + n, __idx: s.field, __scene: s.scene != null ? s.scene : sceneOf(s.t0 || 0), src: `typing ${s.id}`, at: s.t0 || 0 });
    for (const p of G.keyProblems()) { const s = G.KEYS[p.split(':')[0]]; if (s && inR(s.t0 || 0)) add(fk(s, 'p' + p.length), 'keys', s.t0 || 0, p); }
    const fx = CUES.sfx || [], per = fx.filter(e => /^(key|keystroke|keypress|key_down)$/i.test(e.type) && !(e.dur > .3));
    for (const s of Object.values(G.KEYS)) {
      if (s.t0 == null || !inR(s.t0)) continue;
      // the capture that shows the field types it on the same keys: s.set's track, else every track over the keys
      // whose frames carry state.typed[field]
      if (s.field && !s.shortcuts) {
        let trs = [];
        try { trs = s.set ? [(G.APP_TRACKS || {})[s.set] || ((G.APP_TRACK_SETS || []).includes(s.set) ? G.appTrack(s.set) : null)]
          : (G.APP_TRACK_SETS || []).map(x => G.appTrack(x)).concat(Object.values(G.APP_TRACKS || {}))
            .filter((tr, i, A) => tr.ok && A.indexOf(tr) === i && tr.t0 <= s.t1 + .1 && tr.t1 >= s.t0 - .1); } catch (e) { }
        for (const tr of trs.filter(x => x && x.ok)) for (let f = Math.floor(s.t0 * 24) - 2; f <= Math.ceil(s.t1 * 24) + 2; f++) {
          const t = f / 24; if (!tr.covers(t)) continue;
          const fr = tr.at(t), ty = fr && fr.state && fr.state.typed; if (!ty || !(s.field in ty)) continue;
          const want = G.typedAt(s.id, t), got = String(ty[s.field] == null ? '' : ty[s.field]);
          if (want !== got) add(fk(s, 'cap' + tr.set), 'keys', t, `track '${tr.set}' shows ${s.field} ${JSON.stringify(got.slice(-12))} at ${f2(t)}, the keys have typed ${JSON.stringify(want.slice(-12))} by then (capture it on the schedule)`);
        }
      }
      // the sound: a cue built from this schedule (layout.py's typing cue {keys: id}, or {schedule: id}), else a per-key
      // cue within 30 ms of every key
      const ref = e => [e.keys, e.schedule].some(v => v === s.id || (Array.isArray(v) && v.includes(s.id)));
      const built = fx.some(ref);
      if (!built) {
        const miss = s.keys.filter(k => k.kind !== 'mod' && !per.some(e => Math.abs(e.t - k.t) < .03));
        if (miss.length) add(fk(s, 'fx'), 'keys', miss[0].t, `${miss.length} of ${s.keys.length} keys of ${s.id} have no sound on them (a typing cue with keys: '${s.id}', as layout.py writes them, or one key cue within 30 ms of each)`);
      }
    }
  }
  const res = [...out.values()].sort((x, y) => x.t0 - y.t0 || String(x.kind).localeCompare(y.kind));
  for (const n of G.__lintNotes || []) res.push({ kind: 'engine', scene: '', i: '', src: '', t0: -1, t1: -1, n: 1, msg: n });
  return res;
}
/** v5: runs of stepped change in a per-film-frame sequence of values (compared with ===): the rule of lib/steps.js
 * (the rendered-frame scan) on the engine's own numbers. A hold is a frame with no change between two changes at
 * most 4 frames apart; a run is a stretch of changes with no gap over 8 frames, at least 3 changes and 2 holds, and
 * a quarter of its frames held.
 * -> [{j0, j1 (indices of its first and last change), changes, holds, period (the median gap in frames)}] */
function steppedRuns(ids) {
  const cs = [];
  for (let j = 1; j < ids.length; j++) if (ids[j] !== ids[j - 1]) cs.push(j);
  return runsOfChanges(cs, () => true);
}
/** The changes (frame indices, ascending) -> stepped runs. A gap over 8 frames ends a run, and so does smooth motion
 * (4 changes on consecutive frames): a stepped stretch next to a smooth one is judged on its own. holdOk(a, b): the
 * frames strictly between changes a and b show no change (always, for exact values). lib/steps.js has the same rule
 * (keep the two alike). */
function runsOfChanges(cs, holdOk) {
  const runs = [];
  let cur = [];
  const flush = () => {
    if (cur.length >= 3) {
      let holds = 0; const gaps = [];
      for (let i = 1; i < cur.length; i++) { const g = cur[i] - cur[i - 1]; gaps.push(g); if (g > 1 && g <= 5 && holdOk(cur[i - 1], cur[i])) holds += g - 1; }
      const span = cur[cur.length - 1] - cur[0] + 1;
      if (holds >= 2 && holds / span >= .25) { gaps.sort((a, b) => a - b); runs.push({ j0: cur[0], j1: cur[cur.length - 1], changes: cur.length, holds, period: gaps[gaps.length >> 1] }); }
    }
    cur = [];
  };
  for (const c of cs) {
    if (cur.length && c - cur[cur.length - 1] > 8) flush();
    cur.push(c);
    const L = cur.length;
    if (L >= 4 && cur[L - 1] - cur[L - 4] === 3) { const tail = cur.slice(L - 3); cur = cur.slice(0, L - 3); flush(); cur = tail; }
  }
  flush();
  return runs;
}
/** A state's numbers by path ({a: {b: 1}, c: [2]} -> {'a.b': 1, 'c.0': 2}); strings and booleans are left out. */
function flatNums(s, pre = '', out = {}) {
  if (s == null || typeof s !== 'object') return out;
  for (const k in s) {
    const v = s[k], p = pre ? pre + '.' + k : k;
    if (typeof v === 'number') out[p] = v;
    else if (v && typeof v === 'object' && pre.split('.').length < 4) flatNums(v, p, out);
  }
  return out;
}
const STEP_SKIP = ['cursor', 'secs', 'marquee', 'ram', 'cpu', 'phase', 'elapsed', 'seed'];
/** The stepped-motion checks of one item over its film frames ts (see lint kind 'stepped'). report(t0, msg, worst, t1). */
function stepped(it, ts, kind, report) {
  const every = r => `every ${r.period} film frames (about ${Math.round(24 * r.changes / (r.j1 - r.j0 + r.period))} fps)`;
  // a Blender sequence: its frame number on every film frame (a blended frame counts as moving)
  if (it.bl && it.blF && G.blendAt) {
    const ids = ts.map(t => { const b = G.blendAt(it, t); return b.u > 0 ? 'f' + it.blF(t).toFixed(4) : b.n; });
    for (const r of steppedRuns(ids)) {
      const t0 = ts[r.j0], t1 = ts[r.j1], n0 = it.blFrame(t0) - 1, n1 = it.blFrame(t1), rate = G.blRate(it, (t0 + t1) / 2), locked = G.blLocked(it.bl)(n0);
      const why = it.blBlend === false ? 'blBlend: false' : locked ? 'not blended' : 'its camera moves, so no blend';
      report(t0, `Blender ${it.bl.id} frames ${n0}-${n1} at ${rate.toFixed(2)}x: each frame held ${every(r)} (${why}): ${locked ? 'let it blend' : 're-time it to 1x, have it rendered at this length, or blBlend: true (a soft cross-fade)'}`, r.period, t1);
    }
  }
  // the app in his window (a desk's track, on a 2D screen or on a room's glass): its frames, and inside the capture
  // its scroll and glides (frame state); a change of the typed text is a keystroke (discrete by nature), not motion
  const D = it.desk || (it.scrSrc && it.scrSrc.desk);
  if (D && D.appAt && (kind === 'screen' || (kind === 'room' && it.scr))) {
    const fr = ts.map(t => { try { return D.appAt(t); } catch (e) { return null; } });
    const keys = fr.map(a => (a ? a.key : null));
    const typed = j => { const f = fr[j] && fr[j].frame; return f && f.state ? JSON.stringify(f.state.typed == null ? null : f.state.typed) : null; };
    // a frame the capture wrote with nothing moving (state.moving.any false): a discrete change (a letter typed, a
    // timer's tick, a hover), not a step of motion
    const still = a => { const m = a && a.frame && a.frame.state && a.frame.state.moving; return !!(m && typeof m === 'object' && m.any === false); };
    for (const r of steppedRuns(keys)) {
      let discrete = 0, tot = 0;
      for (let j = r.j0; j <= r.j1; j++) if (keys[j] !== keys[j - 1]) { tot++; if (typed(j) !== typed(j - 1) || still(fr[j])) discrete++; }
      if (discrete * 2 >= tot) continue;
      const tr = fr[r.j1] && fr[r.j1].track;
      report(ts[r.j0], `the app${kind === 'room' ? ' on the glass' : ''}: track '${tr ? tr.set : (keys[r.j1] || '').split('/').slice(-2).join('/')}' changes ${every(r)}: re-capture it on every film frame`, r.period, ts[r.j1]);
    }
    // `arrive` (seconds since the run's last moment) is new on every frame written; on a frame where nothing moves
    // (state.moving.any false: a letter typed, a timer's tick) it is not motion, so only the stretches where something
    // moves count (a rise, a glide or a scroll written every few frames inside one is still reported)
    for (const k of ['scroll', 'arrive']) {
      const ids = fr.map(a => (a && a.frame && a.frame.state && typeof a.frame.state[k] === 'number' ? a.frame.state[k] : null));
      // arrive: each stretch where something moves is judged on its own (coming to rest, or setting off, is not a step)
      const spans = [];
      if (k === 'arrive') { let j0 = null; for (let j = 0; j <= fr.length; j++) { const on = j < fr.length && ids[j] != null && !still(fr[j]); if (on && j0 == null) j0 = j; if (!on && j0 != null) { spans.push([j0, j]); j0 = null; } } }
      else spans.push([0, fr.length]);
      for (const [a0, a1] of spans) for (const r0 of steppedRuns(ids.slice(a0, a1))) {
        const r = Object.assign({}, r0, { j0: r0.j0 + a0, j1: r0.j1 + a0 });
        report(ts[r.j0], `the app's ${k} (track '${fr[r.j1] && fr[r.j1].track ? fr[r.j1].track.set : '?'}', ${ids[r.j0 - 1]} -> ${ids[r.j1]}) moves ${every(r)} inside the capture`, r.period, ts[r.j1]);
      }
    }
  }
  // a live page or comp driven by state(t): a number of its state that moves in steps (a counter, every change +-1 on
  // an integer, is discrete by nature: a letter, a line, a tick)
  if (it.state && it.s && it.s.live) {
    const V = ts.map(t => { try { return flatNums(it.state(t, t - it.at)); } catch (e) { return {}; } });
    const paths = new Set(); for (const v of V) for (const p in v) paths.add(p);
    for (const p of paths) {
      if (STEP_SKIP.some(k => p === k || p.startsWith(k + '.') || p.endsWith('.' + k))) continue;
      const ids = V.map(v => (p in v ? v[p] : null));
      for (const r of steppedRuns(ids)) {
        let counter = true;
        for (let j = r.j0; j <= r.j1; j++) if (ids[j] !== ids[j - 1]) { const a = ids[j - 1], b = ids[j]; if (!(Number.isInteger(a) && Number.isInteger(b) && Math.abs(b - a) === 1)) counter = false; }
        if (!counter) report(ts[r.j0], `${it.src} state.${p} moves ${every(r)} (${ids[r.j0 - 1]} -> ${ids[r.j1]})`, r.period, ts[r.j1]);
      }
    }
  }
}
/** The items on screen at t (for render.js steps): [{scene, i, src, kind, bl, track, at, end}]. */
function visibleAt(t) {
  const out = [];
  (G.SEQS || []).forEach(sq => sq.list.forEach((it, i) => {
    const start = it.showAt != null ? it.showAt : it.at;
    if (!(t >= start - 1e-6 && t < it.end)) return;
    const D = it.desk || (it.scrSrc && it.scrSrc.desk); let track = null;
    try { const a = D && D.appAt ? D.appAt(t) : null; track = a && a.track ? a.track.set : a ? a.key : null; } catch (e) { }
    out.push({ scene: sq.scene != null ? sq.scene : sceneOf(t), i, src: it.src, kind: kindOf(it.src), bl: it.bl ? it.bl.id : null,
      blend: it.bl && G.blendAt ? G.blendAt(it, t).u > 0 : undefined, track, at: +it.at.toFixed(2), end: +it.end.toFixed(2) });
  }));
  return out;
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
Object.assign(G, { lint, lintText, steppedRuns, runsOfChanges, visibleAt });
})(window);
