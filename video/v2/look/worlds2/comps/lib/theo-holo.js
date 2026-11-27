/* THEO'S HOLOGRAM, v5 (the director's v4 review: "make it look like a proper hologram ... constructed out of code that
   has been written and Barnaby's arranging it in a palatable manner"). Two parts, both pure functions of their inputs
   (time comes in as `t`, film seconds since the world opened; nothing reads the clock):

   THE LOOK (HOLO_FX)  calm and premium, amber on black. A projection base under each system (a puck with its lens rings
     and slow ticks, a pool of light, a soft cone of light up to the model's floor, a few rays and motes); the model
     itself through one filter (a tight glow, a wide bloom, a faint red/cyan fringe), two masks (depth: the far side at
     about half the near side's light; fine scanlines that crawl down, with a slow brighter refresh band), a subtle
     flicker and, every few seconds, one interference line with its slice of the model shifted for a frame or four.
     Text stays crisp (a soft glow only): everything read is at least 24 px at 1080.
   THE BUILD (HOLO_BUILD)  a system built from its own code. THEO_CODE (theo-code.js, generated from the real files)
     gives each file's lines; schedule() lays the reading out in time (a file's header, its lines as the scan reaches
     them, a beat on every route); pane() draws the listing hanging off the CLI (the lines stream in from the left, the
     reading head is the moment's one accent); flights() lifts each route out of its decorator line and flies it into
     place as a brick; the rooms (or a system's bays) rise as their routes land.
   Used by theo-scenes.js handover() and lisbon(). */
(function () {
  const { el, text, FONT } = window.W2;
  const H = window.HOLO2, C = H.C;
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => (k = clamp01(k), k * k * (3 - 2 * k));
  const easeOut = k => (k = clamp01(k), 1 - Math.pow(1 - k, 3));
  const easeIn = k => (k = clamp01(k), k * k);
  const f1 = n => (+n).toFixed(1), f3 = n => (+n).toFixed(3);

  /* deterministic noise: hash of an integer -> [0, 1); value noise, smooth */
  function hash(n) { let x = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
  function vnoise(x, seed = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i * 31 + seed * 977), hash((i + 1) * 31 + seed * 977), u); }

  /* ================================================================ THE LOOK ======================================= */
  let uid = 0;
  /* the defs for one render: o.depth = [[x0, y0], [x1, y1]] (far point, near point, comp px); o.t; o.fx (0..1) */
  function defs(svg, o = {}) {
    const d = svg.querySelector('defs') || el('defs', {}, svg), id = 'x' + (++uid), fx = o.fx == null ? 1 : o.fx, t = o.t || 0;
    // the model's filter: glow + bloom + a faint chromatic fringe, all added (screen)
    const f = el('filter', { id: id + 'holo', x: '-8%', y: '-12%', width: '116%', height: '124%', 'color-interpolation-filters': 'sRGB' }, d);
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 2.4, result: 'b1' }, f);
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 11, result: 'b2' }, f);
    const g1 = el('feComponentTransfer', { in: 'b1', result: 'b1k' }, f); el('feFuncA', { type: 'linear', slope: f3(1.5 * fx) }, g1);
    const g2 = el('feComponentTransfer', { in: 'b2', result: 'b2k' }, f); el('feFuncA', { type: 'linear', slope: f3(1.25 * fx) }, g2);
    const fr = 1.7 * fx;
    el('feColorMatrix', { in: 'SourceGraphic', type: 'matrix', values: '1 0 0 0 0  0 .12 0 0 0  0 0 0 0 0  0 0 0 .42 0', result: 'r' }, f);
    el('feOffset', { in: 'r', dx: f1(-fr), dy: 0, result: 'ro' }, f);
    el('feColorMatrix', { in: 'SourceGraphic', type: 'matrix', values: '0 0 0 0 0  0 .55 0 0 0  0 .35 .9 0 0  0 0 0 .36 0', result: 'c' }, f);
    el('feOffset', { in: 'c', dx: f1(fr), dy: 0, result: 'co' }, f);
    el('feBlend', { in: 'ro', in2: 'co', mode: 'screen', result: 'fringe' }, f);
    el('feBlend', { in: 'b2k', in2: 'b1k', mode: 'screen', result: 'glow' }, f);
    el('feBlend', { in: 'fringe', in2: 'glow', mode: 'screen', result: 'halo' }, f);
    el('feBlend', { in: 'SourceGraphic', in2: 'halo', mode: 'screen' }, f);
    // text: a soft glow under crisp type
    const tf = el('filter', { id: id + 'txt', x: '-4%', y: '-30%', width: '108%', height: '160%', 'color-interpolation-filters': 'sRGB' }, d);
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 3.2, result: 'b' }, tf);
    const tg = el('feComponentTransfer', { in: 'b', result: 'bk' }, tf); el('feFuncA', { type: 'linear', slope: f3(.55 * fx) }, tg);
    const tm = el('feMerge', {}, tf); el('feMergeNode', { in: 'bk' }, tm); el('feMergeNode', { in: 'SourceGraphic' }, tm);
    // a soft blur for light (the cone's rays, the motes)
    const sf = el('filter', { id: id + 'soft', x: '-20%', y: '-20%', width: '140%', height: '140%' }, d);
    el('feGaussianBlur', { stdDeviation: 3 }, sf);
    const bf = el('filter', { id: id + 'bloom', x: '-80%', y: '-80%', width: '260%', height: '260%' }, d);
    el('feGaussianBlur', { stdDeviation: 7 }, bf);

    // scanlines: 4 px, a darker 1.5 px line, crawling down; a slow brighter refresh band over them
    const sp = el('pattern', { id: id + 'lines', width: 8, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: `translate(0 ${f3((t * 9) % 4)})` }, d);
    el('rect', { x: 0, y: 0, width: 8, height: 1.6, fill: '#000', 'fill-opacity': f3(.34 * fx) }, sp);
    const bandY = ((t / 3.6) % 1) * 1500 - 260;
    const bg = el('linearGradient', { id: id + 'band', gradientUnits: 'userSpaceOnUse', x1: 0, y1: f1(bandY), x2: 0, y2: f1(bandY + 240) }, d);
    [[0, 0], [.5, .16 * fx], [1, 0]].forEach(([of, a]) => el('stop', { offset: of, 'stop-color': '#fff', 'stop-opacity': f3(a) }, bg));
    const sm = el('mask', { id: id + 'scan', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1920, height: 1080 }, d);
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: '#fff', 'fill-opacity': f3(1 - .14 * fx) }, sm);
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: `url(#${id}band)` }, sm);
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: `url(#${id}lines)` }, sm);
    // depth: the far side fades
    const [fa, nr] = o.depth || [[1400, 200], [400, 800]];
    const dg = el('linearGradient', { id: id + 'dg', gradientUnits: 'userSpaceOnUse', x1: f1(fa[0]), y1: f1(fa[1]), x2: f1(nr[0]), y2: f1(nr[1]) }, d);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': f3(1 - .5 * fx) }, dg); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 1 }, dg);
    const dm = el('mask', { id: id + 'depth', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1920, height: 1080 }, d);
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: `url(#${id}dg)` }, dm);
    // light: the pool under a base, the lens, the cone
    const pool = el('radialGradient', { id: id + 'pool' }, d);
    el('stop', { offset: 0, 'stop-color': C.amber, 'stop-opacity': .2 }, pool); el('stop', { offset: .55, 'stop-color': C.amber, 'stop-opacity': .06 }, pool); el('stop', { offset: 1, 'stop-color': C.amber, 'stop-opacity': 0 }, pool);
    const lens = el('radialGradient', { id: id + 'lens' }, d);
    el('stop', { offset: 0, 'stop-color': '#FFD9A8', 'stop-opacity': .55 }, lens); el('stop', { offset: .25, 'stop-color': C.amber, 'stop-opacity': .2 }, lens);
    el('stop', { offset: .8, 'stop-color': C.amber, 'stop-opacity': .06 }, lens); el('stop', { offset: 1, 'stop-color': C.amber, 'stop-opacity': .14 }, lens);
    const lamp = el('radialGradient', { id: id + 'lamp', cx: 0, cy: 1, r: 1 }, d);
    el('stop', { offset: 0, 'stop-color': '#E09A4E', 'stop-opacity': .16 }, lamp); el('stop', { offset: .55, 'stop-color': '#A86A2C', 'stop-opacity': .04 }, lamp); el('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': 0 }, lamp);
    return { id, holo: `url(#${id}holo)`, txt: `url(#${id}txt)`, soft: `url(#${id}soft)`, bloom: `url(#${id}bloom)`, scan: `url(#${id}scan)`, depth: `url(#${id}depth)`,
      pool: `url(#${id}pool)`, lens: `url(#${id}lens)`, lamp: `url(#${id}lamp)`, defs: d, t, fx };
  }

  /* the flicker: a slow shimmer and, at each interference, a short dip (0..1 multiplier of the model's light) */
  function events(t) {      // the interference schedule: one every 2.4..4.3 s from 1.1 s; -> the one active at t, or null
    let s = 1.1;
    for (let k = 0; k < 400 && s < t + 1; k++) {
      const dur = .1 + .1 * hash(k * 7 + 3);
      if (t >= s && t < s + dur) return { k, s, dur, u: (t - s) / dur, y: hash(k * 7 + 1), dx: (hash(k * 7 + 2) < .5 ? -1 : 1) * (5 + 6 * hash(k * 7 + 4)), h: 10 + 16 * hash(k * 7 + 5) };
      s += 2.4 + 1.9 * hash(k * 7 + 6);
    }
    return null;
  }
  function flicker(t, fx = 1) {
    const ev = events(t), dip = ev ? .1 * Math.sin(Math.PI * ev.u) : 0;
    return 1 - fx * (.035 * vnoise(t * 7.3, 3) + .02 * vnoise(t * 23, 5) + dip);
  }

  /* the layers of one hologram: base (light under it, screen-blended), the model (filtered, masked, flickering), the
     flights over it, the UI on top. -> { base, model, fly, ui, done() } done() adds the interference slice (it copies
     the model, so call it after the model is drawn). o: bbox (the model's extent, comp px, for the interference) */
  function layers(svg, d, o = {}) {
    const fx = d.fx, t = d.t;
    const base = el('g', { style: 'mix-blend-mode:screen' }, svg);
    const wrap = el('g', { filter: fx > 0 ? d.holo : null, opacity: f3(flicker(t, fx)) }, svg);
    const dep = el('g', { mask: fx > 0 ? d.depth : null }, wrap);
    const model = el('g', { mask: fx > 0 ? d.scan : null, id: d.id + 'm' }, dep);
    const fly = el('g', { filter: d.txt }, svg);
    const ui = el('g', {}, svg);
    function done() {
      const ev = fx > 0 ? events(t) : null, bb = o.bbox;
      if (!ev || !bb) return;
      const y = bb.y + bb.h * (.12 + .76 * ev.y) + 40 * ev.u, hh = ev.h, cid = d.id + 'cl' + ev.k;
      const cp = el('clipPath', { id: cid }, d.defs); el('rect', { x: 0, y: f1(y - hh / 2), width: 1920, height: f1(hh) }, cp);
      const sl = el('g', { 'clip-path': `url(#${cid})`, opacity: f3(.85 * Math.sin(Math.PI * ev.u)) }, wrap);
      el('use', { href: '#' + d.id + 'm', transform: `translate(${f1(ev.dx)} 0)` }, sl);
      const lw = el('g', { opacity: f3(.7 * Math.sin(Math.PI * ev.u)) }, wrap);
      const lg = el('linearGradient', { id: cid + 'g', gradientUnits: 'userSpaceOnUse', x1: f1(bb.x - 30), y1: 0, x2: f1(bb.x + bb.w + 30), y2: 0 }, d.defs);
      [[0, 0], [.18, 1], [.82, 1], [1, 0]].forEach(([of, a]) => el('stop', { offset: of, 'stop-color': '#FFE2BC', 'stop-opacity': a }, lg));
      el('rect', { x: f1(bb.x - 30), y: f1(y - .6), width: f1(bb.w + 60), height: 1.2, fill: `url(#${cid}g)` }, lw);
      el('rect', { x: f1(bb.x - 30), y: f1(y - 7), width: f1(bb.w + 60), height: 14, fill: `url(#${cid}g)`, opacity: .1 }, lw);
    }
    return { base, model, fly, ui, wrap, done };
  }

  /* the projection base: a low plinth under the system, a little wider than its footprint (X x Y, by `margin` m), its
     top at z. Its emitter is a slot of light round the footprint; the light rises from the slot to the model's floor as
     a soft curtain on every side (widening a touch as it rises: the cone), with motes drifting up in it. The plinth's
     rim catches the light, its near edges brightest. Nothing is drawn under the model itself, so nothing shows through
     the floor. o: { X: [x0, x1], Y: [y0, y1], margin, z, power (0..1), t, seed } */
  function emitter(g, P, d, o) {
    const pw = clamp01(o.power == null ? 1 : o.power); if (pw <= 0) return;
    const t = o.t || 0, seed = o.seed || 0, z = o.z, zb = z - .3, mg0 = o.margin == null ? .9 : o.margin, ins = .25;
    const X = o.X, Y = o.Y, mx = Array.isArray(mg0) ? mg0[0] : mg0, my = Array.isArray(mg0) ? mg0[1] : mg0, T = [X[0] - mx, X[1] + mx], U = [Y[0] - my, Y[1] + my];
    const eg = el('g', { opacity: f3(pw) }, g), pts = q => q.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
    const corners = (x0, x1, y0, y1, zz) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => P(q[0], q[1], zz));
    const sides = [[0, 1, [0, -1, 0]], [1, 2, [1, 0, 0]], [2, 3, [0, 1, 0]], [3, 0, [-1, 0, 0]]];
    const vis = n => P.faceVisible(...n);
    const top = corners(T[0], T[1], U[0], U[1], z), bot = corners(T[0], T[1], U[0], U[1], zb);
    const slot = corners(T[0] + ins, T[1] - ins, U[0] + ins, U[1] - ins, z), floor = corners(X[0], X[1], Y[0], Y[1], 0);
    // the pool the plinth's light makes round it
    const c0 = P((X[0] + X[1]) / 2, (Y[0] + Y[1]) / 2, zb), span = Math.hypot(top[0][0] - top[2][0], top[0][1] - top[2][1]);
    el('ellipse', { cx: f1(c0[0]), cy: f1(c0[1] + 10), rx: f1(span * .62), ry: f1(span * .62 * .4), fill: d.pool, opacity: .8 }, eg);
    // the plinth: its near sides (dark, a bright top edge), its top (dark glass), its rim
    sides.forEach(([i, j, n]) => { if (!vis(n)) return;
      el('polygon', { points: pts([top[i], top[j], bot[j], bot[i]]), fill: 'rgba(30,20,12,.95)' }, eg);
      el('line', { x1: f1(bot[i][0]), y1: f1(bot[i][1]), x2: f1(bot[j][0]), y2: f1(bot[j][1]), stroke: C.amber, 'stroke-opacity': .18, 'stroke-width': 1 }, eg); });
    el('polygon', { points: pts(top), fill: 'rgba(22,15,10,.55)' }, eg);
    const rid = d.id + 'rim' + seed, fa = P(T[1], U[0], z), nr = P(T[0], U[1], z);
    const rg = el('linearGradient', { id: rid, gradientUnits: 'userSpaceOnUse', x1: f1(fa[0]), y1: f1(fa[1]), x2: f1(nr[0]), y2: f1(nr[1]) }, d.defs);
    el('stop', { offset: 0, 'stop-color': C.amber, 'stop-opacity': .28 }, rg); el('stop', { offset: 1, 'stop-color': '#FFC98A', 'stop-opacity': .9 }, rg);
    sides.forEach(([i, j, n]) => { if (!vis(n)) return; el('line', { x1: f1(top[i][0]), y1: f1(top[i][1]), x2: f1(top[j][0]), y2: f1(top[j][1]), stroke: `url(#${rid})`, 'stroke-width': 1.6 }, eg); });
    // the slot: a line of light round the footprint, with its bloom, breathing a little
    const hum = .82 + .18 * vnoise(t * 1.3, seed + 40);
    sides.forEach(([i, j, n]) => { const k = vis(n) ? 1 : 0, a = slot[i], b = slot[j]; if (!k) return;
      if (vis(n)) el('line', { x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]), stroke: C.amber, 'stroke-width': 7, 'stroke-opacity': f3(.5 * hum), filter: d.bloom, 'stroke-linecap': 'round' }, eg);
      el('line', { x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]), stroke: '#FFE3C0', 'stroke-width': 1.6, 'stroke-opacity': f3(.9 * hum * k), 'stroke-linecap': 'round' }, eg); });
    // the light rising from the slot to the floor, each side lit at the slot and fading as it rises
    sides.forEach(([i, j, n], si) => {
      const near = vis(n), gid = d.id + 'cone' + seed + si, a = slot[i], b = slot[j], c = floor[j], e = floor[i];
      const gr = el('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: 0, y1: f1((a[1] + b[1]) / 2), x2: 0, y2: f1((c[1] + e[1]) / 2) }, d.defs);
      [[0, near ? .34 : .05], [.4, near ? .12 : .015], [1, 0]].forEach(([of, al]) => el('stop', { offset: of, 'stop-color': C.amber, 'stop-opacity': f3(al * hum) }, gr));
      el('polygon', { points: pts([a, b, c, e]), fill: `url(#${gid})` }, eg);
      if (!near) return;
      // shafts in the light: fine lines from the slot up to the floor's edge, each breathing on its own
      const sg = el('g', { 'stroke-linecap': 'round' }, eg), nS = Math.max(6, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 26));
      for (let q = 0; q < nS; q++) {
        const u = (q + .5 + .35 * (hash(seed * 7 + si * 101 + q) - .5)) / nS, A = [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], Bq = [lerp(e[0], c[0], u), lerp(e[1], c[1], u)];
        const al = .05 + .16 * Math.pow(vnoise(t * .7 + q * 1.37, seed * 3 + si), 2);
        const sgid = gid + 's';
        if (!q) { const sgr = el('linearGradient', { id: sgid, gradientUnits: 'objectBoundingBox', x1: 0, y1: 1, x2: 0, y2: 0 }, d.defs);
          [[0, 1], [.6, .35], [1, 0]].forEach(([of, al2]) => el('stop', { offset: of, 'stop-color': '#FFD9A8', 'stop-opacity': al2 }, sgr)); }
        el('line', { x1: f1(A[0]), y1: f1(A[1]), x2: f1(Bq[0]), y2: f1(Bq[1]), stroke: '#FFD9A8', 'stroke-width': 1.4, 'stroke-opacity': f3(al * hum) }, sg);
      }
    });
    // motes drifting up the curtain, from the slot to the floor's edge
    const mgp = el('g', {}, eg), per = 2 * ((X[1] - X[0]) + (Y[1] - Y[0]));
    for (let i = 0; i < 30; i++) {
      const life = 2.6 + 1.4 * hash(seed * 31 + i), ph = ((t + hash(seed * 17 + i) * life) % life) / life;
      let u = hash(seed * 19 + i) * per, q0, q1;
      const L1 = X[1] - X[0], L2 = Y[1] - Y[0];
      if (u < L1) { q0 = [X[0] + u, Y[0] + ins]; q1 = [X[0] + u, Y[0]]; }
      else if ((u -= L1) < L2) { q0 = [X[1] - ins, Y[0] + u]; q1 = [X[1], Y[0] + u]; }
      else if ((u -= L2) < L1) { q0 = [X[1] - u, Y[1] - ins]; q1 = [X[1] - u, Y[1]]; }
      else { u -= L1; q0 = [X[0] + ins, Y[1] - u]; q1 = [X[0], Y[1] - u]; }
      const q = P(lerp(q0[0], q1[0], ph), lerp(q0[1], q1[1], ph), lerp(z, -.05, ph));
      el('circle', { cx: f1(q[0]), cy: f1(q[1]), r: 1.5, fill: '#FFD9A8', opacity: f3(.7 * Math.sin(Math.PI * ph)) }, mgp);
    }
  }
  /* where a ray from c along dir leaves a convex plan polygon */
  function edgeHit(poly, c, dir) {
    let best = null;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1];
      const den = dir[0] * ey - dir[1] * ex; if (Math.abs(den) < 1e-9) continue;
      const tt = ((a[0] - c[0]) * ey - (a[1] - c[1]) * ex) / den, u = ((a[0] - c[0]) * dir[1] - (a[1] - c[1]) * dir[0]) / den;
      if (tt > 0 && u >= 0 && u <= 1 && (!best || tt < best)) best = tt;
    }
    return best ? [c[0] + dir[0] * best, c[1] + dir[1] * best] : null;
  }
  function hull(points) {            // monotone chain, screen px
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }

  /* the projected floor before anything is built: the outline dotted, a 1 m grid, very faint (k 0..1) */
  function ghost(g, P, X, Y, k) {
    if (k <= 0) return;
    const gg = el('g', { opacity: f3(k) }, g);
    el('polygon', { points: P.pts([[X[0], Y[0]], [X[1], Y[0]], [X[1], Y[1]], [X[0], Y[1]]]), fill: 'rgba(240,164,88,.025)', stroke: C.amberDim, 'stroke-width': 1.1, 'stroke-dasharray': '2 7' }, gg);
    const lg = el('g', { stroke: C.amber, 'stroke-opacity': .07, 'stroke-width': 1 }, gg);
    for (let x = Math.ceil(X[0] + .01); x < X[1]; x++) { const a = P(x, Y[0]), b = P(x, Y[1]); el('line', { x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]) }, lg); }
    for (let y = Math.ceil(Y[0] + .01); y < Y[1]; y++) { const a = P(X[0], y), b = P(X[1], y); el('line', { x1: f1(a[0]), y1: f1(a[1]), x2: f1(b[0]), y2: f1(b[1]) }, lg); }
  }

  /* a landing: a ring spreading on the floor where a brick lands (k 0..1 over its life) */
  function landRing(g, P, at, k, size = 1) {
    if (k <= 0 || k >= 1) return;
    const r = (.25 + .85 * easeOut(k)) * size, pts = [...Array(33)].map((_, i) => { const a = i / 32 * Math.PI * 2; return P(at[0] + r * Math.cos(a), at[1] + r * Math.sin(a), .02); });
    el('polygon', { points: pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' '), fill: 'none', stroke: '#FFE2BC', 'stroke-width': 1.6, opacity: f3(.75 * (1 - k)) }, g);
  }

  /* ================================================================ THE BUILD ====================================== */
  /* a system's code: { key, files: [{ name, total, rows: [{ n, s, m?, p?, sec? }] }], routes: [{ i, m, p, file, row, tool }] }
     toolOf(m, p) -> the tool name (the scene's own list: building.js for the shop, the real scans for Lisbon) */
  const SYSC = {};
  function system(key, toolOf) {
    if (SYSC[key]) return SYSC[key];
    const src = (window.THEO_CODE || {})[key]; if (!src) throw new Error('theo-holo: no code for ' + key + ' (load lib/theo-code.js)');
    const routes = [];
    src.files.forEach((f, fi) => f.rows.forEach((r, ri) => { if (r.p) routes.push({ i: routes.length, m: r.m, p: r.p, file: fi, row: ri, tool: toolOf(r.m, r.p) }); }));
    routes.forEach(r => { if (!r.tool) console.warn('theo-holo: no tool for', key, r.m, r.p); });
    return (SYSC[key] = { key, files: src.files, routes, real: src.real });
  }

  /* the reading laid out in time (seconds of the build). o: { t0, t1 (the reading's start and end), dwell (a route
     line's extra beat, in rows), skim (a row of a file without routes, in rows), head (a file's header, in rows),
     fly (s, a route's flight), lift (0..1 of its beat: when it lifts) }
     -> { items: [{ f, r (-1 = the file's header), t, d }], files: [{ t, t1 }], routes: [{ lift, land }], last } */
  function schedule(sys, o) {
    const items = [];
    sys.files.forEach((f, fi) => {
      const skim = !f.rows.some(r => r.p);
      items.push({ f: fi, r: -1, cost: o.head });
      f.rows.forEach((r, ri) => items.push({ f: fi, r: ri, cost: skim ? o.skim : (r.p ? 1 + o.dwell : r.sec ? 1.2 : 1) }));
    });
    const tot = items.reduce((a, x) => a + x.cost, 0), k = (o.t1 - o.t0) / tot;
    let t = o.t0; for (const x of items) { x.t = t; x.d = x.cost * k; t += x.d; }
    const files = sys.files.map((_, fi) => { const xs = items.filter(x => x.f === fi); return { t: xs[0].t, t1: xs[xs.length - 1].t + xs[xs.length - 1].d }; });
    const routes = sys.routes.map(r => { const x = items.find(q => q.f === r.file && q.r === r.row); const lift = x.t + (o.lift == null ? .45 : o.lift) * x.d; return { lift, land: lift + o.fly, at: x.t }; });
    return { items, files, routes, last: Math.max(...routes.map(r => r.land)), end: o.t1 };
  }
  /* how far each route has got at time tt: 0 not lifted, (0, 1) flying, 1 landed */
  const flightK = (sch, i, tt) => { const r = sch.routes[i]; return clamp01((tt - r.lift) / (r.land - r.lift)); };
  const landedN = (sch, tt) => sch.routes.filter(r => tt >= r.land).length;
  const liftedN = (sch, tt) => sch.routes.filter(r => tt >= r.lift).length;
  const fileAtT = (sch, tt) => { let f = 0; sch.files.forEach((x, i) => { if (tt >= x.t) f = i; }); return f; };

  /* the listing: hangs off the CLI at (x = the code's left edge, y = its first baseline), w wide (the code is cut there,
     fading), `rows` tall. o: { sys, sch, tt (s into the build), lh, fs, k (0..1 its presence: it draws in), fold (0..1:
     folding up into the CLI), name } -> { g, rowAt(i) -> [x, y] of route i's path in its line as it lifts, charW }.
     One listing, file after file (each opens with its name and length): the lines appear as the scan reaches them, each
     sliding in from the left; the head (a thin accent bar and a faint band: the moment's one accent) is on the line
     being read; once the head is two thirds of the way down, the listing scrolls (smoothly: the head's own pace,
     averaged over a quarter second) to keep it there. A route's line lights its path in white, underlined in the
     accent; as the route lifts the path is left behind as a dim ghost of itself. */
  function pane(svg, d, o) {
    const { sys, sch } = o, tt = o.tt, lh = o.lh || 36, fs = o.fs || 24, x = o.x, y = o.y, w = o.w, rows = o.rows || 14;
    const k = clamp01(o.k == null ? 1 : o.k), fold = clamp01(o.fold || 0), items = sch.items;
    const g = el('g', { 'font-family': FONT.mono, 'font-size': fs }, svg);
    const probe = text(g, -9999, -9999, 'M'.repeat(20), {}), cw = probe.getComputedTextLength() / 20; probe.remove();
    const ph = rows * lh, gx = x - 20;
    // each item's place in the listing (a file's name gets half a line of air above it)
    if (!sch._yOf) { let yy = 0; sch._yOf = items.map((q, i) => { if (q.r < 0 && i) yy += lh * .5; const v = yy; yy += lh; return v; }); sch._yOf.push(yy); }
    const yOf = sch._yOf;
    const headAt = t2 => { let i = -1; for (let j = 0; j < items.length; j++) if (t2 >= items[j].t) i = j; else break;
      if (i < 0) return 0; return yOf[i] + (yOf[i + 1] - yOf[i]) * clamp01((t2 - items[i].t) / items[i].d); };
    const scrollAt = t2 => { let s2 = 0; for (const o2 of [-.12, -.08, -.04, 0, .04, .08, .12]) s2 += headAt(t2 + o2); return Math.max(0, s2 / 7 - ph * .64); };
    // where route i's path sits in its line (a flight leaves from here: it rides the listing for its first moment,
    // then goes its own way, so a fast scroll never drags a label up out of the pane)
    const rowAt = i => { const r = sys.routes[i], j = items.findIndex(q => q.f === r.file && q.r === r.row), row = sys.files[r.file].rows[r.row], sr = sch.routes[i];
      return [x + cw * row.s.indexOf(row.p), y + yOf[j] - scrollAt(clamp01((tt - sr.lift) / (.15 * (sr.land - sr.lift))) * .15 * (sr.land - sr.lift) + sr.lift)]; };
    if (k <= 0) return { g, rowAt, charW: cw };
    // the pane's own lines: a hairline down from the bell and along the top, drawing in
    const fr = el('g', { opacity: f3(k * (1 - fold)) }, g);
    const vh = (ph + 10) * easeOut(k) * (1 - easeIn(fold));
    el('line', { x1: x - 78, y1: y - 30, x2: x - 78, y2: f1(y - 30 + vh), stroke: C.amber, 'stroke-opacity': .28, 'stroke-width': 1.2 }, fr);
    el('line', { x1: x - 78, y1: y - 30, x2: f1(x - 78 + (w + 120) * easeOut(k)), y2: y - 30, stroke: C.amber, 'stroke-opacity': .16, 'stroke-width': 1 }, fr);
    if (fold >= 1) return { g, rowAt, charW: cw };
    // the clip and the fades: the right edge, the top and the bottom
    const cid = d.id + 'pc' + (o.name || ''), mid = d.id + 'pm' + (o.name || '');
    const cp = el('clipPath', { id: cid }, d.defs); el('rect', { x: x - 90, y: y - 26, width: w + 92, height: f1(Math.max(0, (ph + 14) * (1 - easeIn(fold)))) }, cp);
    const lgid = mid + 'g', lg = el('linearGradient', { id: lgid, gradientUnits: 'userSpaceOnUse', x1: f1(x + w - 90), y1: 0, x2: f1(x + w), y2: 0 }, d.defs);
    el('stop', { offset: 0, 'stop-color': '#fff' }, lg); el('stop', { offset: 1, 'stop-color': '#000' }, lg);
    const vgid = mid + 'v', vg = el('linearGradient', { id: vgid, gradientUnits: 'userSpaceOnUse', x1: 0, y1: y - 26, x2: 0, y2: f1(y + ph + 14) }, d.defs);
    [[0, '#000'], [.09, '#fff'], [.88, '#fff'], [1, '#000']].forEach(([of, c]) => el('stop', { offset: of, 'stop-color': c }, vg));
    const mk = el('mask', { id: mid, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1920, height: 1080 }, d.defs);
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: `url(#${lgid})` }, mk);
    const mk2 = el('mask', { id: mid + '2', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1920, height: 1080 }, d.defs);
    el('rect', { x: 0, y: 0, width: 1920, height: 1080, fill: `url(#${vgid})` }, mk2);
    const body = el('g', { 'clip-path': `url(#${cid})`, mask: `url(#${mid}2)`, opacity: f3(k * (1 - fold)) }, g);
    const scroll = scrollAt(tt), inner = el('g', { transform: `translate(0,${f1(-scroll)})` }, el('g', { mask: `url(#${mid})`, filter: d.txt }, body));
    items.forEach((q, i) => {
      if (tt < q.t) return;
      const ry = y + yOf[i]; if (ry - scroll < y - lh * 1.5 || ry - scroll > y + ph + lh) return;
      const a = clamp01((tt - q.t) / .08), sx = -16 * (1 - easeOut((tt - q.t) / .16)), file = sys.files[q.f];
      const rg = el('g', { transform: `translate(${f1(sx)},0)`, opacity: f3(a) }, inner);
      if (q.r < 0) {                                     // a file's name and its length, a rule after them
        const nt = text(rg, x, ry, file.name, { fill: C.white, 'font-weight': 600 }), nw = nt.getComputedTextLength();
        const lt = text(rg, x + nw + 18, ry, `${file.total} lines`, { fill: C.mute }), lw = lt.getComputedTextLength();
        el('line', { x1: f1(x + nw + lw + 36), y1: ry - fs * .32, x2: x + w, y2: ry - fs * .32, stroke: C.amber, 'stroke-opacity': .22, 'stroke-width': 1 }, rg);
        return;
      }
      const row = file.rows[q.r], head = tt < q.t + q.d;
      text(rg, gx, ry, String(row.n), { fill: C.mute, 'text-anchor': 'end', opacity: head ? 1 : .7 });
      const comment = /^\s*(#|""")/.test(row.s) || row.sec, route = row.p ? sys.routes.find(r => r.file === q.f && r.row === q.r) : null;
      const fill = head ? C.amber : comment ? 'rgba(143,133,118,.95)' : C.amberLine;
      if (!route) { text(rg, x, ry, row.s, { fill, style: 'white-space:pre' }); return; }
      // the decorator: its path lights, then is left behind as a ghost
      const sr = sch.routes[route.i], gone = tt >= sr.lift, pk = gone ? clamp01((tt - sr.lift) / .06) : 0;
      const pi = row.s.indexOf(row.p), pre = row.s.slice(0, pi), post = row.s.slice(pi + row.p.length), dim = head ? C.amber : C.amberLine;
      text(rg, x, ry, pre, { fill: dim, style: 'white-space:pre' });
      text(rg, x + cw * pre.length, ry, row.p, { fill: C.white, 'font-weight': 600, opacity: f3(1 - .74 * pk), style: 'white-space:pre' });
      text(rg, x + cw * (pre.length + row.p.length), ry, post, { fill: dim, style: 'white-space:pre' });
      if (!gone) el('line', { x1: f1(x + cw * pre.length), y1: ry + 7, x2: f1(x + cw * (pre.length + row.p.length)), y2: ry + 7, stroke: C.accent, 'stroke-width': 2 }, rg);
    });
    // the reading head: an accent bar in the gutter and a faint band across the line
    if (tt >= items[0].t && tt < sch.end + .05) {
      const hy = y + headAt(tt) - scroll - lh * .78, ha = clamp01((sch.end + .05 - tt) / .2) * k * (1 - fold);
      const hg = el('g', { opacity: f3(ha) }, g);
      el('rect', { x: x - 90, y: f1(hy - 4), width: f1(w + 80), height: lh - 2, fill: C.accent, opacity: .07 }, hg);
      el('rect', { x: x - 90, y: f1(hy - 4), width: 4, height: lh - 2, fill: C.accent }, hg);
    }
    return { g, rowAt, charW: cw };
  }

  /* the flights: each route lifted out of its line flies to its brick (to(i, tt) -> [x, y], the brick's top now). The
     label (method dim, path white) leaves the line as it is, shrinks and fades as a bright mote carries on into the
     brick; a short trail behind the mote. o: { sys, sch, tt, from(i) -> [x, y], to(i) -> [x, y], fs, labels (0..1: how
     long the label stays, as a share of the flight) } */
  function flights(g, d, o) {
    const { sys, sch, tt } = o, fs = o.fs || 24, lab = o.labels == null ? .62 : o.labels;
    sys.routes.forEach(r => {
      const k = flightK(sch, r.i, tt); if (k <= 0 || k >= 1) return;
      const a = o.from(r.i), b = o.to(r.i); if (!a || !b) return;
      // out along its own line to the right (clear of the listing), then over and down onto its brick
      const dx = Math.abs(b[0] - a[0]), fan = (r.i % 3) * 22, c1 = [a[0] + Math.max(260, dx * .45), a[1] - 6 - fan], c2 = [b[0] - dx * .12, Math.max(o.ceil || 120, Math.min(a[1], b[1]) - 90 - .1 * dx)];
      const at = u => { const v = 1 - u; return [0, 1].map(j => v * v * v * a[j] + 3 * v * v * u * c1[j] + 3 * v * u * u * c2[j] + u * u * u * b[j]); };
      const u = ease(k), p = at(u);
      // the label
      // it leaves as the line's own path (same size, same place), the method joining it as it goes
      const lk = 1 - clamp01((k - lab * .55) / (lab * .45)), sc = lerp(1, .6, ease(clamp01((k - .15) / Math.max(.2, lab))));
      if (lk > 0) {
        const lg = el('g', { transform: `translate(${f1(p[0])},${f1(p[1])}) scale(${f3(sc)})`, opacity: f3(lk) }, g);
        text(lg, 0, 0, r.p, { 'font-family': FONT.mono, 'font-size': fs, 'font-weight': 600, fill: C.white });
        text(lg, -12, 0, r.m, { 'font-family': FONT.mono, 'font-size': fs, fill: C.mute, 'text-anchor': 'end', opacity: f3(clamp01((k - .2) / .14)) });
      }
      // the mote and its trail
      const mk = clamp01((k - .2) / .2);
      if (mk > 0) {
        const tr = [...Array(9)].map((_, i) => at(ease(Math.max(0, k - .1 * (i / 8)))));
        el('polyline', { points: tr.map(q => f1(q[0]) + ',' + f1(q[1])).join(' '), fill: 'none', stroke: C.amber, 'stroke-width': 2, 'stroke-opacity': f3(.45 * mk), 'stroke-linecap': 'round' }, g);
        el('circle', { cx: f1(p[0]), cy: f1(p[1]), r: 9, fill: C.amber, opacity: f3(.35 * mk), filter: d.bloom }, g);
        el('rect', { x: f1(p[0] - 3.5), y: f1(p[1] - 3.5), width: 7, height: 7, fill: '#FFF1DC', opacity: f3(mk), transform: `rotate(45 ${f1(p[0])} ${f1(p[1])})` }, g);
      }
    });
  }

  /* a room's (or a bay's) rise at time tt: each of its routes adds its share as it lands (eased over .45 s) */
  function rises(sch, routes, groupOf, tt, dur = .45) {
    const n = {}, k = {};
    routes.forEach(r => { const gid = groupOf(r); if (!gid) return; n[gid] = (n[gid] || 0) + 1; k[gid] = (k[gid] || 0) + ease((tt - sch.routes[r.i].land) / dur); });
    const out = {}; Object.keys(n).forEach(g2 => { out[g2] = k[g2] / n[g2]; });
    return out;
  }
  /* each landed brick: its pop (0..1) and its flash (1 -> 0 after landing) */
  function pops(sch, tt, popS = .3, flashS = .6) {
    return sch.routes.map(r => ({ pop: clamp01((tt - r.land) / popS), flash: tt >= r.land ? 1 - clamp01((tt - r.land) / flashS) : 0, ring: (tt - r.land) / .55 }));
  }

  window.HOLO_FX = { defs, layers, emitter, ghost, landRing, flicker, events, hash, vnoise, hull, edgeHit };
  window.HOLO_BUILD = { system, schedule, pane, flights, rises, pops, flightK, landedN, liftedN, fileAtT, clamp01, lerp, ease, easeOut, easeIn };
})();
