/* THEO: the workshop hologram, calm. The shop as a low model of tungsten light, and one thing in focus at a time:
   first the system being read (one scan plane, one label), then what matters (the six endpoints he took, each named
   once, in place). Everything else is quiet: 17 faint outlines and a single count line. Two lights only (amber = Theo
   built it; white = Barnaby may use it), and one accent reserved for the moment's single event (the scan plane, the
   new endpoint). fidelity: 'modest' (the 2009 PC: flat light, no bloom) | 'full' (Lisbon: bloom, depth).
   Reuses ../../worlds/comps/lib/theo-shared.js (projection, walls with openings cut) and the building's 24 abilities.
   v4 (the world BUILDS, it doesn't appear): every drawing takes a build position bx (metres along x, where Synapse's scan
   plane is): the floor exists only behind the plane, walls rise from nothing to full height over RISE_M behind it, and
   each brick pops 0.6 -> 1 as the plane passes its anchor (over popM metres: 0.1 s at the sweep's speed). bx omitted =
   built. Also: the origin mark (the app's bell, with its working ring), the CLI block, lines revealed word by word
   (word rects returned, so a scene can strike one), and rects() for the film engine. */
(function () {
  const { el, text, bell, FONT } = window.W2;
  const T0 = window.THEO, W = window.WORLDS, B = W.building;
  const C = {
    amber: '#F0A458', amberLine: 'rgba(240,164,88,.62)', amberDim: 'rgba(240,164,88,.30)', amberFaint: 'rgba(240,164,88,.07)',
    white: '#F6F4EE', whiteDim: 'rgba(246,244,238,.66)', accent: '#FF5A3C', ground: '#0A0908', mute: '#8F8576',
  };
  const WALL_H = 1.05, BR = 0.58, BZ = 0.22;

  let uid = 0;
  function defs(svg) {
    const d = svg.querySelector('defs') || el('defs', {}, svg), id = 'h' + (++uid);
    const bloom = el('filter', { id: id + 'bloom', x: '-80%', y: '-80%', width: '260%', height: '260%' }, d);
    el('feGaussianBlur', { stdDeviation: 7 }, bloom);
    const pool = el('radialGradient', { id: id + 'pool' }, d);
    el('stop', { offset: 0, 'stop-color': C.amber, 'stop-opacity': .13 }, pool); el('stop', { offset: 1, 'stop-color': C.amber, 'stop-opacity': 0 }, pool);
    const lamp = el('radialGradient', { id: id + 'lamp', cx: 0, cy: 1, r: 1 }, d);
    el('stop', { offset: 0, 'stop-color': '#E09A4E', 'stop-opacity': .20 }, lamp); el('stop', { offset: .55, 'stop-color': '#A86A2C', 'stop-opacity': .05 }, lamp); el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0 }, lamp);
    return { bloom: `url(#${id}bloom)`, pool: `url(#${id}pool)`, lamp: `url(#${id}lamp)` };
  }

  function cubeFaces(P, x0, y0, z0, s) {
    const x1 = x0 + s, y1 = y0 + s, z1 = z0 + s;
    const v = { a: [x0, y0, z0], b: [x1, y0, z0], c: [x1, y1, z0], d: [x0, y1, z0], e: [x0, y0, z1], f: [x1, y0, z1], g: [x1, y1, z1], h: [x0, y1, z1] };
    const faces = [{ n: [0, 0, 1], p: 'efgh' }, { n: [0, -1, 0], p: 'abfe' }, { n: [1, 0, 0], p: 'bcgf' }, { n: [0, 1, 0], p: 'cdhg' }, { n: [-1, 0, 0], p: 'daeh' }];
    const edges = ['ab', 'bc', 'cd', 'da', 'ef', 'fg', 'gh', 'he', 'ae', 'bf', 'cg', 'dh'];
    const pt = k => P(...v[k]);
    return { faces: faces.filter(f => P.faceVisible(...f.n)), edges, pt, top: P(x0 + s / 2, y0 + s / 2, z1) };
  }
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const lerp = (a, b, k) => a + (b - a) * k;
  const mixA = (k, a = .55) => `rgba(${Math.round(lerp(240, 255, k))},${Math.round(lerp(164, 228, k))},${Math.round(lerp(88, 196, k))},${lerp(a, 1, k).toFixed(3)})`;

  /* one brick. o (all optional; none = the approved look): size (m), scale (0.6..1, the pop), z0 (m), opacity,
     fillK (a lit one turning white, 0..1), glow (an outline brightening, 0..1), shutK (the shut one's cross, 0..1) */
  function brick(g, P, a, o) {
    const s0 = o.size || BR, s = s0 * (o.scale == null ? 1 : o.scale), z0 = (o.z0 == null ? BZ : o.z0) + (s0 - s) / 2;
    const cb = cubeFaces(P, a.anchor[0] - s / 2, a.anchor[1] - s / 2, z0, s);
    const poly = f => f.p.split('').map(k => cb.pt(k).map(n => n.toFixed(1)).join(',')).join(' ');
    const bg = el('g', o.opacity != null && o.opacity < 1 ? { opacity: Math.max(0, o.opacity).toFixed(3) } : {}, g), st = a.state;
    const lit = st === 'lit' || st === 'new', fk = lit ? (o.fillK == null ? 1 : clamp01(o.fillK)) : 0;
    if (fk < 1) {                                        // the outline: found, waiting for a key, shut, or a lit one turning
      const gw = clamp01(o.glow || 0), base = o.dimAll ? C.amberDim : C.amberLine, ko = o.keyOpacity || .55;
      const col = gw > 0 ? mixA(gw, .62) : base, op = ko + (1 - ko) * gw;
      const eg = el('g', { opacity: (op * (1 - fk)).toFixed(3) }, bg);
      cb.edges.forEach(e => { const A = cb.pt(e[0]), Bq = cb.pt(e[1]); el('line', { x1: A[0], y1: A[1], x2: Bq[0], y2: Bq[1], stroke: col, 'stroke-width': 1.1 + .8 * gw }, eg); });
      const sk = o.shutK == null ? 1 : clamp01(o.shutK);
      if (st === 'shut' && sk > 0) cb.faces.filter(f => f.n[2]).forEach(f => { const q = f.p.split('').map(cb.pt), xg = el('g', { opacity: sk.toFixed(3) }, bg);
        el('line', { x1: q[0][0], y1: q[0][1], x2: q[2][0], y2: q[2][1], stroke: C.amber, 'stroke-width': 1.4 }, xg);
        el('line', { x1: q[1][0], y1: q[1][1], x2: q[3][0], y2: q[3][1], stroke: C.amber, 'stroke-width': 1.4 }, xg); });
    }
    if (fk > 0) {
      const fg = el('g', fk < 1 ? { opacity: fk.toFixed(3) } : {}, bg);
      if (o.bloom) el('circle', { cx: cb.top[0], cy: cb.top[1] + s * o.px * .35, r: s * o.px * .9, fill: st === 'new' ? C.accent : C.white, opacity: st === 'new' ? .55 : .32, filter: o.bloom }, fg);
      cb.faces.forEach(f => el('polygon', { points: poly(f), fill: C.white, 'fill-opacity': f.n[2] ? 1 : (f.n[0] ? .74 : .55), stroke: st === 'new' ? C.accent : C.amber, 'stroke-width': st === 'new' ? 2 : 1.2, 'stroke-linejoin': 'round' }, fg));
    }
    return cb;
  }

  /* how far the build has got at x: walls (and rims) rise over RISE_M behind the plane, bricks pop over popM */
  const RISE_M = 0.8;
  const riseAt = (bx, x) => bx == null ? 1 : clamp01((bx - x) / RISE_M);
  const popAt = (bx, x, popM = 1) => bx == null ? 1 : clamp01((bx - x) / popM);
  const popScale = k => 0.6 + 0.4 * (1 - Math.pow(1 - k, 2));

  /* a wall (or a rim) from a to b at height hgt, built up to bx: the part behind the plane, its top sloping up over
     RISE_M. Draws the face and its bottom and top lines; nothing where the plane hasn't been. */
  function wallBuilt(g, P, a, b, hgt, bx, st) {
    const f2 = q => q.map(n => n.toFixed(1)).join(',');
    if (a[0] === b[0]) {                                 // across the sweep: one height
      if (bx != null && a[0] >= bx) return;
      const z = hgt * riseAt(bx, a[0]), a0 = P(a[0], a[1], 0), b0 = P(b[0], b[1], 0), a1 = P(a[0], a[1], z), b1 = P(b[0], b[1], z);
      if (st.fill) el('polygon', { points: [a0, b0, b1, a1].map(f2).join(' '), fill: st.fill }, g);
      el('line', { x1: a0[0], y1: a0[1], x2: b0[0], y2: b0[1], stroke: st.col, 'stroke-width': st.sw, 'stroke-dasharray': st.dash }, g);
      if (z > 0.01) el('line', { x1: a1[0], y1: a1[1], x2: b1[0], y2: b1[1], stroke: st.col, 'stroke-width': st.sw, 'stroke-dasharray': st.dash }, g);
      return;
    }
    const y = a[1], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]);
    if (bx != null && x0 >= bx) return;
    const xe = bx == null ? x1 : Math.min(x1, bx), xs = [x0];
    if (bx != null && bx - RISE_M > x0 && bx - RISE_M < xe) xs.push(bx - RISE_M);
    xs.push(xe);
    const top = xs.map(x => P(x, y, hgt * riseAt(bx, x))), b0 = P(x0, y, 0), e0 = P(xe, y, 0);
    if (st.fill) el('polygon', { points: [b0, e0, ...top.slice().reverse()].map(f2).join(' '), fill: st.fill }, g);
    el('line', { x1: b0[0], y1: b0[1], x2: e0[0], y2: e0[1], stroke: st.col, 'stroke-width': st.sw, 'stroke-dasharray': st.dash }, g);
    el('polyline', { points: top.map(f2).join(' '), fill: 'none', stroke: st.col, 'stroke-width': st.sw, 'stroke-dasharray': st.dash }, g);
  }

  /* the building: floor plate, low walls with the doors cut, the planned room dashed until it's built. o.bx: built up
     to there (the floor only behind the plane; the walls rising behind it) */
  function building(g, P, o) {
    const built = !!o.built, px = o.px, bx = o.bx, fx = bx == null ? 20 : Math.min(20, bx);
    if (fx <= 0) return;
    el('polygon', { points: P.pts([[0, 0], [fx, 0], [fx, 9], [0, 9]]), fill: C.amberFaint }, g);
    if (o.pool) { const c = P(10, 4.5, 0); el('ellipse', { cx: c[0], cy: c[1] + px * .6, rx: px * 12.5, ry: px * 4.2, fill: o.pool, opacity: (fx / 20).toFixed(3) }, g); }
    const { walls } = T0.wallPieces(built);
    const wg = el('g', {}, g);
    for (const p of walls) {
      const planned = p.planned && !built, newWall = p.planned && built;
      const col = newWall ? (o.newWallCol || C.accent) : planned ? C.amberDim : (p.ext ? C.amberLine : 'rgba(240,164,88,.45)');
      wallBuilt(wg, P, p.a, p.b, WALL_H, bx, { col, sw: p.ext ? 1.5 : 1.1, dash: planned ? '5 5' : null,
        fill: planned ? null : newWall ? 'rgba(255,90,60,.10)' : 'rgba(240,164,88,.05)' });
    }
  }

  /* draw the hologram. o: { P (projection), px (px per metre), moment, scanX (reading beat: bricks past it unread),
     fidelity, built, defs, litOnly (film: only these lit ones lit yet) } -> { pos: {tool: [x,y] top of brick} }
     v4, all optional: bx + popM (the build: see the header), allFound (every brick a quiet outline; the shut one's
     cross waits for shutK), litK {tool: 0..1} (the lit ones turning white, one by one), wave (m: where a brightening
     wave is, all of them counted in one sweep; behind it they stay a little brighter), shutK (the shut one's cross) */
  function model(svg, o) {
    const P = o.P, g = el('g', {}, svg), full = o.fidelity === 'full';
    building(g, P, { built: o.built, px: o.px, pool: o.defs.pool, newWallCol: o.newWallCol, bx: o.bx });
    const st = W.state(o.moment).filter(a => a.state !== 'planned')
      .map(a => o.allFound && a.state !== 'shut' ? Object.assign({}, a, { state: 'key' }) : a)
      .map(a => o.litOnly && a.state === 'lit' && !o.litOnly.includes(a.tool) ? Object.assign({}, a, { state: 'key' }) : a)
      .map(a => o.litK && o.litK[a.tool] != null ? Object.assign({}, a, { state: 'lit' }) : a)
      .filter(a => o.scanX == null || a.anchor[0] < o.scanX)
      .sort((a, b) => P.depth(a.anchor[0], a.anchor[1]) - P.depth(b.anchor[0], b.anchor[1]));
    const pos = {};
    const bg = el('g', {}, svg);
    for (const a of st) {
      const pk = popAt(o.bx, a.anchor[0], o.popM);
      if (pk <= 0) continue;
      const d = o.wave == null ? 9 : o.wave - a.anchor[0];
      const glow = o.wave == null ? 0 : Math.max(Math.exp(-(d * d) / 1.6), d > 0 ? .3 : 0);
      const cb = brick(bg, P, a, { px: o.px, bloom: full ? o.defs.bloom : null, dimAll: o.dimKeys, keyOpacity: o.keyOpacity,
        scale: pk < 1 ? popScale(pk) : 1, opacity: pk < 1 ? Math.min(1, pk * 2.5) : 1, glow,
        fillK: o.litK && o.litK[a.tool] != null ? o.litK[a.tool] : null, shutK: o.allFound ? (o.shutK || 0) : o.shutK });
      pos[a.tool] = cb.top;
    }
    return { pos, g };
  }

  /* the scan plane, the reading beat's one event: a vertical sheet at x = xs, in the accent. o (optional): y0, y1, z1
     (its extent, m), opacity, label (small text at its top) -> the top corner [x, y] (group data-rect "plane") */
  function scan(svg, P, xs, o = {}) {
    const y0 = o.y0 == null ? -0.6 : o.y0, y1 = o.y1 == null ? 9.6 : o.y1, z1 = o.z1 || 2.2, m = o.y0 == null ? .6 : 0;
    const g = el('g', o.opacity != null && o.opacity < 1 ? { opacity: Math.max(0, o.opacity).toFixed(3) } : {}, svg);
    el('polygon', { points: P.pts([[xs, y0, 0], [xs, y1, 0], [xs, y1, z1], [xs, y0, z1]]), fill: C.accent, 'fill-opacity': .08, stroke: C.accent, 'stroke-width': 1.2, 'stroke-opacity': .7 }, g);
    const a = P(xs, y0 + m, 0), b = P(xs, y1 - m, 0); el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: C.accent, 'stroke-width': 2.4 }, g);
    const tp = P(xs, y0, z1);
    if (o.label) text(g, tp[0] + 12, tp[1] - 8, o.label, { fill: C.accent, 'font-family': FONT.mono, 'font-size': o.labelFs || 15, 'font-weight': 600 });
    g.dataset.rect = o.rect || 'plane';
    return tp;
  }

  /* one callout: a leader from the brick to its label; method dim, path bright */
  function callout(svg, from, to, method, path, o = {}) {
    const g = el('g', {}, svg), fs = o.fs || 17, right = o.align === 'right';
    el('circle', { cx: from[0], cy: from[1], r: 3, fill: o.accent || C.white }, g);
    const elbowX = right ? to[0] + 10 : to[0] - 10;
    el('polyline', { points: `${from[0]},${from[1]} ${elbowX},${to[1] - fs * .35}`, fill: 'none', stroke: o.accent || C.whiteDim, 'stroke-width': 1.1 }, g);
    const anchor = right ? 'end' : 'start';
    const tx = right ? to[0] : to[0];
    if (right) {
      const t2 = text(g, tx, to[1], path, { 'font-family': FONT.mono, 'font-size': fs, fill: o.accent || C.white, 'text-anchor': 'end', 'font-weight': 600 });
      text(g, tx - t2.getComputedTextLength() - 10, to[1], method, { 'font-family': FONT.mono, 'font-size': fs * .8, fill: C.mute, 'text-anchor': 'end' });
    } else {
      const t1 = text(g, tx, to[1], method, { 'font-family': FONT.mono, 'font-size': fs * .8, fill: C.mute });
      text(g, tx + t1.getComputedTextLength() + 10, to[1], path, { 'font-family': FONT.mono, 'font-size': fs, fill: o.accent || C.white, 'font-weight': 600 });
    }
    if (o.note) text(g, right ? tx : tx, to[1] + fs * 1.35, o.note, { 'font-family': FONT.mono, 'font-size': fs * .8, fill: o.noteFill || C.amber, 'text-anchor': anchor, 'font-style': 'italic' });
    return g;
  }

  /* the count line: the three states as marks, once. o: fs, gap, align ('left' | 'right': x is then the right edge),
     maxW (wider than this, the items stack one per row) -> the group (data-rect "counts") */
  function counts(svg, x, y, items, o = {}) {
    const fs = o.fs || 16, g = el('g', { 'font-family': FONT.mono, 'font-size': fs }, svg), sz = fs * .72, gap = o.gap || 30;
    const parts = items.map(([state, label]) => {
      const ig = el('g', {}, g), r = el('rect', { x: 0, y: -sz + 1, width: sz, height: sz, fill: state === 'lit' ? C.white : 'none', stroke: state === 'lit' ? C.white : C.amberLine, 'stroke-width': 1.3 }, ig);
      if (state === 'shut') { el('line', { x1: 0, y1: -sz + 1, x2: sz, y2: 1, stroke: C.amber, 'stroke-width': 1.3 }, ig); el('line', { x1: sz, y1: -sz + 1, x2: 0, y2: 1, stroke: C.amber, 'stroke-width': 1.3 }, ig); }
      if (state === 'new') { r.setAttribute('fill', C.white); r.setAttribute('stroke', C.accent); r.setAttribute('stroke-width', 2); }
      const t = text(ig, sz + 9, 0, label, { fill: state === 'lit' || state === 'new' ? C.white : C.amberLine });
      return { ig, w: sz + 9 + t.getComputedTextLength() };
    });
    const total = parts.reduce((a, p) => a + p.w, 0) + gap * (parts.length - 1), stack = o.maxW && total > o.maxW;
    const widest = Math.max(...parts.map(p => p.w));
    let cx = o.align === 'right' ? x - (stack ? widest : total) : x, cy = y;
    for (const p of parts) {
      p.ig.setAttribute('transform', `translate(${cx.toFixed(1)},${cy.toFixed(1)})`);
      if (stack) cy += fs * 1.6; else cx += p.w + gap;
    }
    g.dataset.rect = o.rect || 'counts';
    return g;
  }

  /* his words, with his bell; light weight, large */
  function says(svg, x, y, lines, o = {}) {
    const g = el('g', {}, svg), fs = o.fs || 44, lh = o.lh || fs * 1.18;
    bell(g, x + fs * .36, y - fs * .36, fs * .72, o.bellFill || C.white);
    lines.forEach((l, i) => text(g, x + fs * 1.0, y + i * lh, l, { 'font-family': FONT.theo, 'font-size': fs, 'font-weight': 300, fill: C.white }));
    return g;
  }
  function heard(svg, x, y, who, line, o = {}) {
    const g = el('g', {}, svg), fs = o.fs || 19;
    const t = text(g, x, y, who, { 'font-family': FONT.theo, 'font-size': fs * .82, 'font-weight': 700, fill: C.amber, 'letter-spacing': '0.14em' });
    (Array.isArray(line) ? line : [line]).forEach((l, i) => text(g, x + (o.indent != null ? o.indent : t.getComputedTextLength() + 16), y + i * fs * 1.35, l, { 'font-family': FONT.theo, 'font-size': fs, fill: 'rgba(240,164,88,.86)' }));
    return g;
  }

  /* ---- v4 ---- */
  /* the origin mark: the app's bell (one mark everywhere), where the world opens from and closes back into. o: size,
     ring (0..1, the working ring's opacity), spin (turns), fill -> the group (data-rect "origin": its box, not the ring) */
  function origin(svg, cx, cy, o = {}) {
    const g = el('g', {}, svg), sz = o.size || 30, ring = clamp01(o.ring || 0);
    const box = el('g', {}, g);
    el('rect', { x: cx - sz * .5, y: cy - sz * .5, width: sz, height: sz, fill: 'none' }, box);
    bell(box, cx, cy, sz, o.fill || C.amber);
    box.dataset.rect = o.rect || 'origin';
    if (ring > 0) {
      const r = sz * .8, c = 2 * Math.PI * r;
      el('circle', { cx, cy, r, fill: 'none', stroke: C.amberDim, 'stroke-width': 1.4, opacity: ring.toFixed(3) }, g);
      el('circle', { cx, cy, r, fill: 'none', stroke: o.fill || C.amber, 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-dasharray': `${(c * .26).toFixed(1)} ${(c * .74).toFixed(1)}`,
        transform: `rotate(${((((o.spin || 0) % 1) + 1) % 1 * 360 - 90).toFixed(1)} ${cx} ${cy})`, opacity: ring.toFixed(3) }, g);
    }
    return g;
  }

  /* the CLI block: rows [{ t: text, kind: 'cmd' | 'out' | 'ok' | 'dim' | 'note', k: 0..1 (a terminal line lands whole:
     it fades in, it isn't typed), dim: 0..1, tail: text after it in the mute }] from (x, y), one row every lh px */
  function cli(svg, x, y, rows, o = {}) {
    const g = el('g', { 'font-family': FONT.mono }, svg), lh = o.lh || 30;
    let yy = y;
    for (const r of rows) {
      const k = r.k == null ? 1 : clamp01(r.k);
      if (k <= 0) { yy += lh; continue; }
      const op = k * (1 - .55 * clamp01(r.dim || 0));
      const rg = el('g', op < 1 ? { opacity: op.toFixed(3) } : {}, g);
      const cmd = r.kind === 'cmd', fs = cmd ? (o.fsCmd || 20) : (o.fs || 17);
      const fill = cmd ? C.white : r.kind === 'ok' ? C.amber : r.kind === 'dim' ? C.mute : r.kind === 'note' ? C.whiteDim : C.amberLine;
      const t = text(rg, x, yy, r.t, { fill, 'font-size': fs, 'font-weight': cmd ? 600 : 400, style: 'white-space:pre' });
      if (r.tail) text(rg, x + t.getComputedTextLength() + 16, yy, r.tail, { fill: C.mute, 'font-size': o.fsTail || fs * .85, style: 'white-space:pre' });
      yy += lh;
    }
    g.dataset.rect = o.rect || 'cli';
    return g;
  }

  /* a line revealed word by word as it's said (k 0..1 of the words; the word being said fades in), wrapped at maxW.
     -> { g, words: [{ w, x, y, width, fs }] } in svg px (baseline y), so a scene can strike or annotate one */
  function words(parent, x, y, str, o = {}) {
    const fs = o.fs || 44, lh = o.lh || fs * 1.25, maxW = o.maxW || 1e9, attrs = Object.assign({ 'font-size': fs }, o.attrs || {});
    const g = el('g', {}, parent), list = str.split(' '), probe = text(g, -9999, -9999, '', attrs);
    const wOf = s => { probe.textContent = s; return probe.getComputedTextLength(); };
    const sp = wOf('a a') - wOf('aa');
    // o.breakAfter: phrases to end a line on (the line breaks where the sense does); otherwise balanced: as many lines
    // as maxW needs, each about the same length, so no word is left on its own
    let lim = maxW;
    const brk = (o.breakAfter || []).filter(p => str.includes(p + ' '));
    if (!brk.length && o.balance !== false && maxW < 1e8) { const tot = wOf(str), nl = Math.ceil(tot / maxW); if (nl > 1) lim = Math.min(maxW, tot / nl + fs * 1.2); }
    const out = []; let cx = x, cy = y, sofar = '', force = false;
    list.forEach(wd => { const ww = wOf(wd); if (cx > x && (force || cx + ww > x + lim)) { cx = x; cy += lh; } out.push({ w: wd, x: cx, y: cy, width: ww, fs }); cx += ww + sp;
      sofar += (sofar ? ' ' : '') + wd; force = brk.some(p => sofar.endsWith(p)); });
    probe.remove();
    const n = (o.k == null ? 1 : clamp01(o.k)) * out.length;
    out.forEach((r, i) => { const a = clamp01(n - i); if (a <= 0) return; const t = text(g, r.x, r.y, r.w, attrs); if (a < 1) t.setAttribute('opacity', a.toFixed(3)); });
    return { g, words: out };
  }
  /* his words, with his bell, word by word -> { g, words } (group data-rect o.rect || "say") */
  function saysW(svg, x, y, str, o = {}) {
    const fs = o.fs || 44, g = el('g', {}, svg), k = o.k == null ? 1 : o.k;
    if (k <= 0) return { g, words: [] };
    bell(g, x + fs * .36, y - fs * .36, fs * .72, o.bellFill || C.white);
    const r = words(g, x + fs * 1.0, y, str, { fs, lh: o.lh, maxW: o.maxW, k, breakAfter: o.breakAfter, attrs: { 'font-family': FONT.theo, 'font-weight': 300, fill: C.white } });
    g.dataset.rect = o.rect || 'say';
    return { g, words: r.words };
  }
  /* what he heard, word by word: the speaker's name in caps, then the words (group data-rect o.rect || "heard") */
  function heardW(svg, x, y, who, str, o = {}) {
    const fs = o.fs || 27, g = el('g', {}, svg), k = o.k == null ? 1 : o.k;
    if (k <= 0) return { g, words: [] };
    const t = text(g, x, y, who, { 'font-family': FONT.theo, 'font-size': fs * .82, 'font-weight': 700, fill: C.amber, 'letter-spacing': '0.14em' });
    const ix = o.indent != null ? o.indent : t.getComputedTextLength() + 16;
    const r = words(g, x + ix, y, str, { fs, lh: o.lh || fs * 1.35, maxW: o.maxW, k, breakAfter: o.breakAfter, attrs: { 'font-family': FONT.theo, fill: 'rgba(240,164,88,.86)' } });
    g.dataset.rect = o.rect || 'heard';
    return { g, words: r.words };
  }

  /* the comp's element rects for the film engine: every element tagged data-rect, in svg px {x, y, w, h, cx, cy}
     (the svg's viewBox is its pixel size, so these are the comp's 1920x1080 px) */
  function rects(svg) {
    const out = {}, inv = svg.getScreenCTM().inverse();
    svg.querySelectorAll('[data-rect]').forEach(n => {
      const b = n.getBBox(); if (!b.width && !b.height) return;
      const m = inv.multiply(n.getScreenCTM()), pt = (x, y) => new DOMPoint(x, y).matrixTransform(m);
      const p = [pt(b.x, b.y), pt(b.x + b.width, b.y), pt(b.x, b.y + b.height), pt(b.x + b.width, b.y + b.height)];
      const x0 = Math.min(...p.map(q => q.x)), y0 = Math.min(...p.map(q => q.y)), x1 = Math.max(...p.map(q => q.x)), y1 = Math.max(...p.map(q => q.y));
      const r = { x: +x0.toFixed(1), y: +y0.toFixed(1), w: +(x1 - x0).toFixed(1), h: +(y1 - y0).toFixed(1) };
      r.cx = +((x0 + x1) / 2).toFixed(1); r.cy = +((y0 + y1) / 2).toFixed(1);
      out[n.dataset.rect] = r;
    });
    return out;
  }

  window.HOLO2 = { C, defs, model, scan, callout, counts, says, heard, brick, WALL_H,
    RISE_M, riseAt, popAt, popScale, wallBuilt, origin, cli, words, saysW, heardW, rects, clamp01, lerp };
})();
