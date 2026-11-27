/* The ad's second half (scenes 7, 8 and 11: Compose, the Build, the end), shared helpers: window.ADB.
 * Loaded before a7.js, a8.js and a11.js (render.js --cues=video/ad/cues.json --scenes=../../ad/scenes/b_lib.js,
 * ../../ad/scenes/a7.js, ...; paths relative to video/v2/film). Everything stays a pure function of t, as the engine's.
 *
 *   ADB.scene(id)               the ad clock's scene entry (cues.json -> scenes) by its id (7, 8, 11)
 *   ADB.track(name, o)          the ad's app track `name` (F4: video/ad/assets/realapp/track/<name>/manifest.json:
 *                               compose, build, build2); if it is missing, the film's track o.film played on the ad's
 *                               clock through o.map, [ad, film] anchors (linear between them): a scaffold only
 *   ADB.captions(root, o)       the ad's captions (video/ad/look/caption.html) over a scene, in screen space: every line
 *                               of cues.json -> captions inside [o.a, o.b), with its take's words (audio/voice/words.json);
 *                               each line placed once, clear of what o.avoid(t) returns (frame px rects), from
 *                               o.places(ts, line) (candidate placements, best first; keys named _x are the scene's
 *                               own, for o.avoid(t, cand)); .render(t) every frame
 *   ADB.appRect(D, it, t, name) a box of the app in the desk's window (its track's boxes), in the item's frame px
 *   ADB.frameRect(it, r, t)     a rect in an item's source px -> frame px under its camera at t
 *   ADB.cafe                    the cafe insert (video/ad/world/out/cafe_phone, F3) registered as a Blender shot */
(function (G) {
  'use strict';
  const AD = '../../ad/';                                  // video/ad, from video/v2/film/index.html
  const xhr = url => { try { const x = new XMLHttpRequest(); x.open('GET', url, false); x.send(); if (x.status === 0 || x.status === 200) return JSON.parse(x.responseText); } catch (e) { } return null; };
  const err = m => { (G.__errors = G.__errors || []).push('[ad b] ' + m); console.error('[ad b] ' + m); };
  const scene = id => CUES.scenes.find(s => +s.id === +id);
  let WORDS = null, FILM = null;
  const words = () => WORDS || (WORDS = xhr(AD + 'audio/voice/words.json') || {});
  const film = () => FILM || (FILM = xhr('../cues.json'));
  /** a time on a clock: a number, a mark, or 'v:<n>' / 've:<n>' (line n's speech onset / end: the ad's ad_line n, the
   * film's voice line n) */
  const mk = (C, k, ad) => {
    if (typeof k === 'number') return k;
    const v = /^(v|ve):(\d+)$/.exec(k);
    if (v) { const e = ad ? C.voice.find(x => +x.ad_line === +v[2]) : C.voice[+v[2] - 1]; return e ? e.speech[v[1] === 'v' ? 0 : 1] : NaN; }
    return C.marks[k] != null ? C.marks[k] : NaN;
  };

  /* ---- the app tracks: the ad's own, or the film's on the ad's clock (a scaffold) ---- */
  const ROOT = AD + 'assets/realapp/track/';
  /* the scaffolds: the film's tracks on the ad's clock, each through [ad, film] anchors (marks, or 'v:<n>' onsets) */
  const SCAFFOLD = {
    compose: { film: 's5', map: [['compose_clunk1', 'clunk1'], ['talk12', 'talk18'], ['talk12_up', 'talk18_up'], ['bubble12', 'bubble18'], [CUES.marks.bubble12 + .95, 'compose_world']] },
    build: { film: 'r9', map: [['talk20', 'talk28'], ['talk20_up', 'talk28_up'], ['bubble20', 'bubble28'], ['build_soon', 'soon_tap'], ['v:22', 'v:30'], ['ve:22', 've:30'],
      ['v:23', 'v:32'], ['build_offer', 'build_copy'], ['build_tick1', 'tick1'], ['build_19', 'tick2'], ['build_world', 'build_world']] },
    build2: { film: 'r10', map: [['build_close', 'build_close'], ['build_waiting', 'tick6'], ['build_card', 'build_card'], ['build_reads', 'build_reads'], ['build_shall', 'build_shall'],
      ['talk25', 'talk34'], ['bubble25', 'bubble34'], ['build_cursor', 'build_cursor'], ['click_build', 'click_build'], ['build_reload', 'reload'], ['tab_change', 'tab_change']] },
  };
  const TRK = {};
  function track(name, o) {
    if (TRK[name]) return TRK[name];
    return (TRK[name] = track1(name, o || SCAFFOLD[name] || {}));
  }
  function track1(name, o) {
    const m = xhr(`${ROOT}${name}/manifest.json`);
    if (m) return appTrack(name, { root: ROOT });
    if (!o.film) return appTrack(name, { root: ROOT });    // (a missing track: the engine's own note)
    const F = film(), tr = appTrack(o.film);
    if (!F || !tr.ok) return tr;
    const pts = o.map.map(([a, b]) => [mk(CUES, a, true), mk(F, b, false)]).filter(p => isFinite(p[0]) && isFinite(p[1])).sort((p, q) => p[0] - q[0]);
    const lin = (P, t) => {                                  // linear through the anchors, 1:1 outside them
      if (t <= P[0][0]) return P[0][1] + (t - P[0][0]);
      for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const [a, fa] = P[i - 1], [b, fb] = P[i]; return b > a ? fa + (fb - fa) * (t - a) / (b - a) : fb; }
      const [l, fl] = P[P.length - 1]; return fl + (t - l);
    };
    const inv = pts.map(p => [p[1], p[0]]), map = t => lin(pts, t), back = t => lin(inv, t);
    G.lintNote(`ADB.track('${name}'): not captured yet: the film's '${o.film}' on the ad's clock stands in (a scaffold)`);
    const sc = Object.create(tr);
    return Object.assign(sc, { scaffold: o.film, at: t => tr.at(map(t)), key: t => tr.key(map(t)), box: (n, t) => tr.box(n, map(t)),
      covers: t => tr.covers(map(t)), t0: back(tr.t0), t1: back(tr.t1), presses: () => tr.presses().map(p => Object.assign({}, p, { t: back(p.t) })) });
  }

  /* ---- geometry ---- */
  function frameRect(it, r, t) {
    if (!r) return null;
    const p = placeAt(it, t);
    return { x: p.L + p.k * r.x, y: p.T + p.k * r.y, w: p.k * r.w, h: p.k * r.h };
  }
  /** a box of the real app in the desk's window at t (the capture's CSS px), in the item's frame px; clipped to the
   * client (a card scrolled half out of the column is only its visible part) */
  function appRect(D, it, t, name) {
    const a = D.appAt(t), cl = D.rect(t, 'client'); if (!a || !cl) return null;
    const b = a.track ? a.track.box(name, t) : null; if (!b) return null;
    const css = (a.track && a.track.css) || [460, 578], kx = cl.w / css[0], ky = cl.h / css[1];
    const x0 = Math.max(cl.x, cl.x + b.x * kx), y0 = Math.max(cl.y, cl.y + b.y * ky);
    const x1 = Math.min(cl.x + cl.w, cl.x + (b.x + b.w) * kx), y1 = Math.min(cl.y + cl.h, cl.y + (b.y + b.h) * ky);
    if (x1 - x0 < 2 || y1 - y0 < 2) return null;
    return frameRect(it, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, t);
  }
  const meets = (a, b, pad = 10) => a && b && a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

  /* ---- the captions ---- */
  function captionLines(a, b) {
    const W = words();
    return (CUES.captions || []).filter(c => c.a >= a - 1e-6 && c.a < b).map(c => {
      const v = CUES.voice.find(x => +x.ad_line === +c.line);
      const w = v ? W[String(c.line).padStart(2, '0')] || null : null;
      return { who: String(c.who).toLowerCase(), text: c.text, a: c.a, b: c.b, at: v ? v.t : c.a, words: w, hold: c.end != null ? +(c.end - c.b).toFixed(3) : null };
    });
  }
  const DEF_PLACE = { zone: 'low', cx: 960, maxW: 1200 };
  // a candidate may carry its own keys for the scene's avoid(t, cand) (named with a leading _): not the comp's
  const strip = c => { const o = {}; for (const k in c) if (k[0] !== '_') o[k] = c[k]; return o; };
  function captions(root, o = {}) {
    const lines = captionLines(o.a, o.b);
    const hold = lines.length && lines[0].hold != null ? lines[0].hold : .45;
    const f = el('iframe', { cls: 'ov', attrs: { src: AD + 'look/caption.html', scrolling: 'no', tabindex: '-1', allowtransparency: 'true' } }, root);
    css(f, { border: '0', background: 'transparent', zIndex: 90, pointerEvents: 'none' });   // always laid out (the comp measures its words)
    LIVE_FRAMES.push(f);
    let last = null;
    const draw = st => { const j = JSON.stringify(st); if (j !== last) { f.contentWindow.COMP.render(st); last = j; } };
    const base = t => ({ t: +t.toFixed(4), lines: lines.map(l => ({ who: l.who, text: l.text, a: l.a, b: l.b, at: l.at, words: l.words })), hold });
    // which line is up at t (the comp's own schedule: in at a - lead, out by the next line's in), and its span
    const LEAD = .12, OUT = .18, MIN = .9;
    const spans = lines.map((l, i) => {
      const inn = l.a - LEAD, nx = lines[i + 1];
      let out = Math.max(l.b + hold, inn + MIN); if (nx) out = Math.min(out, nx.a - LEAD - OUT);
      return { i, inn, out: out + OUT };
    });
    const placed = new Map();                               // line -> its placement, chosen once (a pure function)
    function choose(sp) {
      if (placed.has(sp.i)) return placed.get(sp.i);
      const ts = []; for (let t = sp.inn + .25; t < sp.out - .05; t += .2) ts.push(t); if (!ts.length) ts.push((sp.inn + sp.out) / 2);
      let best = null, bestHits = Infinity;
      const cands = (o.places ? o.places(ts, lines[sp.i]) : null) || [DEF_PLACE];
      for (const c of cands) {
        let hits = 0;
        for (const t of ts) {
          draw(Object.assign(base(t), strip(c)));
          const r = f.contentWindow.COMP.rect(); if (!r) continue;
          if (r.x < 140 || r.x + r.w > 1780) hits += 1;
          for (const a of (o.avoid ? o.avoid(t, c) : [])) if (meets(r, a)) hits += 1;
        }
        if (hits < bestHits) { best = c; bestHits = hits; }
        if (!hits) break;
      }
      const res = { place: strip(best || DEF_PLACE), cand: best, hits: bestHits };
      if (bestHits > 0 && bestHits < Infinity) G.lintNote(`captions: line ${lines[sp.i].text.slice(0, 32)}... meets what it should avoid at ${bestHits} of ${ts.length} sampled times`);
      placed.set(sp.i, res);
      last = null;
      return res;
    }
    return {
      el: f, lines, placed,
      /** the placement chosen for the line up at t (for checks) */
      placeAt: t => { const sp = spans.find(s => t >= s.inn && t < s.out); return sp ? choose(sp) : null; },
      render(t) {
        const sp = spans.find(s => t >= s.inn - .02 && t < s.out + .02);
        draw(Object.assign(base(t), sp ? choose(sp).place : DEF_PLACE));
      },
    };
  }

  /* ---- the cafe insert (F3: 96 frames at 24 fps, 1920x1080; events.json) as a Blender shot the engine can play:
   *      bl: {id: ADB.cafe.id} on a 'world/...' item (the engine reads ../world/out/anim/<id>/NNNN.jpg) ---- */
  const CAFE = { id: '../../../../ad/world/out/cafe_phone', still: 'world/../../../ad/world/out/cafe_phone_still_33.png', frames: 96, wakes: 25, readable: 31 };
  (function register() {
    const m = blenderManifest(); if (!m) { err('no Blender manifest: the cafe insert cannot be registered'); return; }
    m.shots = m.shots || [];
    if (!m.shots.some(s => s.id === CAFE.id)) m.shots.push({ id: CAFE.id, kind: 'seq', status: 'done', frames: CAFE.frames, camera: 'moving',
      notes: 'the ad\'s cafe insert (video/ad/world/out/cafe_phone, F3): Tom\'s phone lights up on a cafe table; a slow camera settle to frame 84' });
  })();

  G.ADB = { scene, track, captions, captionLines, frameRect, appRect, meets, mk, cafe: CAFE, words, film, err };
})(window);
