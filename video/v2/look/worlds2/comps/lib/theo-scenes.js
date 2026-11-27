/* Theo's frames, built from HOLO2 (theo.js) and, from v5, HOLO_FX and HOLO_BUILD (theo-holo.js: the hologram's look,
   and a system built out of its own code, theo-code.js). Each scene is a pure function of its inputs.
   v5 (the director's v4 review: a proper hologram, constructed out of the code and arranged by Barnaby):
   handover(svg, st)        Thursday 19 Nov 21:47, the whole visit to his world: the shop built out of Theo's code
                            across his line (the listing, each route lifted out of its line and flown into its brick,
                            each room rising with its routes, the glide into the survey's framing), the 23 counted in
                            one sweep, the six lit with their GET rows, the MCP line, the count line, his line and
                            Barnaby's. comps/theo-handover.html documents st. handoverTimeline(buildSecs): its times.
   lisbon(svg, st)          Tue 24 Nov 09:41, Lisbon: the crew's memory (Quorum, 13) built the same way out of
                            edge/api.py (its rooms its own code's sections), the two disputed deadlines splitting,
                            "sir" struck and "Theo" written in, then the render box (ComfyUI, 28) built out of server.py
                            beside it, the big card, the queue. comps/theo-lisbon-holo.html. lisbonTimeline(): times.
   older frames (kept working for the pages that still load them):
   handoverWide(svg, beat)  v3's two cut-ins, now drawn by handover() ('reading' | 'taken')
   handoverTall(svg, w, h)  the 'taken' beat for the window on the 2009 PC (v3; the v4 film shows the real app there)
   buildTall(svg, w, h)     the Build moment, Mon 23 Nov 16:16, in Theo's world (portrait panel), full
   quorumTall(...)          v3's staged Lisbon slot (theo-lisbon.html) */
(function () {
  const { el, text, FONT } = window.W2;
  const H = window.HOLO2, C = H.C, T0 = window.THEO, W = window.WORLDS, S = W.story;

  const PATHS = {};
  W.building.abilities.forEach(a => { const i = a.key.indexOf(' '); PATHS[a.tool] = [a.key.slice(0, i), a.key.slice(i + 1)]; });

  // film state: the first k (0..1) of the characters of a run of lines
  function upto(lines, k) {
    if (k == null || k >= 1) return lines;
    let n = Math.round(lines.join('').length * Math.max(0, k));
    return lines.map(l => { const s = l.slice(0, Math.max(0, n)); n -= l.length; return s; });
  }

  function ground(svg, w, h, d, o = {}) {
    el('rect', { x: 0, y: 0, width: w, height: h, fill: C.ground }, svg);
    if (o.lamp !== false) el('rect', { x: 0, y: 0, width: w * .6, height: h, fill: d.lamp }, svg);
  }

  /* v3's two cut-ins, kept for the pages that load them, now drawn by handover(): 'reading' (fs.scan: v3 swept the plane
     over the reading line; here it is the build's plane, -0.6..20.6 m; fs.heardK) | 'taken' (fs.lit, fs.sayK, fs.counts) */
  function handoverWide(svg, beat, fs = {}) {
    if (beat === 'reading') return handover(svg, { build: fs.scan == null ? 1 : clamp01((fs.scan + .6) / 21.2), heardK: fs.heardK == null ? 1 : fs.heardK });
    return handover(svg, { build: 1, sweep: 1, ready: 1, lit: fs.lit == null ? 6 : fs.lit, counts: fs.counts == null ? 1 : fs.counts, sayK: fs.sayK == null ? 1 : fs.sayK });
  }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  const secs = s => s < 1 ? s.toFixed(2) + ' s' : s < 10 ? s.toFixed(1) + ' s' : Math.round(s) + ' s';

  /* portrait: the window on the shop PC (logical px; the page scales it 1.5x) */
  function handoverTall(svg, w, h, fs = {}) {      // film state: lit (0..6 listed so far), sayK (0..1 of his line)
    const d = H.defs(svg), sy = S.handover.synapse;
    ground(svg, w, h, d, { lamp: false });
    const px = 19.5, P = T0.projection({ cx: w / 2 + 6, cy: 142, s: px, yaw: -0.36, pitch: 0.6 });
    const top = el('g', { 'font-family': FONT.mono }, svg);
    text(top, 16, 26, `$ ${sy.cmd}`, { fill: C.white, 'font-size': 11.5, 'font-weight': 600 });
    text(top, 16, 44, `${sy.found} found, ${sy.exposed} taken, ${sy.denied} kept shut, ${secs(sy.seconds)}`, { fill: C.amber, 'font-size': 10.5 });
    const lit = W.state('handover').filter(a => a.state === 'lit'), nLit = fs.lit == null ? 6 : fs.lit;
    const order = [['counter'], ['workshop'], ['stockroom']].flatMap(([g]) => lit.filter(x => x.group === g).map(x => x.tool));
    H.model(svg, { P, px, moment: 'handover', fidelity: 'modest', built: false, defs: d, keyOpacity: .5, litOnly: order.slice(0, Math.ceil(nLit)) });
    // the six, listed once, by room (the model shows where; the list says what)
    const rooms = [['counter', 'COUNTER'], ['workshop', 'WORKSHOP'], ['stockroom', 'STOCKROOM']];
    let y = 240;
    text(svg, 16, y, 'The six I’ve taken (read-only)', { 'font-family': FONT.theo, 'font-size': 14, 'font-weight': 700, fill: C.white });
    y += 26;
    for (const [gid, name] of rooms) {
      text(svg, 16, y, name, { 'font-family': FONT.theo, 'font-size': 10, 'font-weight': 700, fill: C.amber, 'letter-spacing': '0.16em' });
      y += 17;
      for (const a of lit.filter(x => x.group === gid)) {
        const [mth, path] = PATHS[a.tool], k = clamp01(nLit - order.indexOf(a.tool));
        const row = el('g', k < 1 ? { opacity: k.toFixed(3) } : {}, svg);
        el('rect', { x: 18, y: y - 8.5, width: 8.5, height: 8.5, fill: C.white }, row);
        text(row, 36, y, mth, { 'font-family': FONT.mono, 'font-size': 10, fill: C.mute });
        text(row, 64, y, path, { 'font-family': FONT.mono, 'font-size': 12, 'font-weight': 600, fill: C.white });
        y += 16;
      }
      y += 7;
    }
    H.counts(svg, 16, y + 6, [['key', `${sy.found - sy.exposed - sy.denied} need a key`], ['shut', `${sy.denied} kept shut (${sy.keptShut})`]], { fs: 11, gap: 16 });
    H.says(svg, 14, h - 80, upto(['Twenty-three endpoints, sir.', 'I’ve taken the six that only read;', 'nobody’s given me any keys yet.'], fs.sayK), { fs: 19, lh: 25 });
  }

  /* the Build moment in Theo's world: the room built where Reports was planned, one new endpoint, the checks */
  /* film state (optional; none = the approved frame): files 0..3 (the change being written: each file's count climbs
     while its code line types), tests 0..22 (the checks running, one mark each, then the tick), added 0|1 (the
     endpoint's "added 16:16, Martin clicked" note), rediscover 0..1 */
  function buildTall(svg, w, h, fs = {}) {
    const d = H.defs(svg), b = S.build.technical;
    const NT = b.checks.total, nf = fs.files == null ? 3 : fs.files, nt = fs.tests == null ? NT : fs.tests;
    ground(svg, w, h, d);
    // his desk's bar: Lisbon, his first day, the same minute
    const bar = el('g', { 'font-family': FONT.mono }, svg);
    el('rect', { x: 14, y: 14, width: w - 28, height: 34, rx: 7, fill: 'rgba(21,18,15,.95)', stroke: '#3a3128' }, bar);
    el('rect', { x: 22, y: 21, width: 28, height: 20, rx: 4, fill: '#f2c14e' }, bar);
    text(bar, 36, 36, '1', { 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#1b1713' });
    text(bar, 62, 36, 'barnaby: spokes-and-sprockets', { 'font-size': 13, fill: '#b9ab96' });
    text(bar, w - 26, 36, 'Mon 23 Nov  16:16', { 'font-size': 13, fill: '#f2c14e', 'text-anchor': 'end', 'font-weight': 700 });

    const px = 24.5, P = T0.projection({ cx: w / 2 + 4, cy: 236, s: px, yaw: -0.36, pitch: 0.6 });
    const m = H.model(svg, { P, px, moment: 'build', fidelity: 'full', built: true, defs: d, keyOpacity: .45 });
    const p = m.pos.workload;
    H.callout(svg, p, [40, 452], 'GET', '/api/reports/workload/{day}', { fs: 17, accent: C.accent, note: fs.added === 0 ? 'written today, on a copy' : 'written today, added 16:16, Martin clicked', noteFill: C.white });

    // the change, as numbers he trusts
    let y = 560;
    text(svg, 40, y, 'the change', { 'font-family': FONT.theo, 'font-size': 15, 'font-weight': 700, fill: C.amber, 'letter-spacing': '0.14em' });
    y += 36;
    const CODE = [b.route, b.fn, 'def test_workload_counts_booked_hours():'];
    b.files.forEach(([f, n], i) => {
      const k = Math.max(0, Math.min(1, nf - i)); if (k <= 0) return;
      text(svg, 40, y, f, { 'font-family': FONT.mono, 'font-size': 20, fill: C.white });
      text(svg, w - 40, y, k < 1 ? '+' + Math.round(+n.slice(1) * k) : n, { 'font-family': FONT.mono, 'font-size': 20, fill: '#9BD08A', 'text-anchor': 'end' });
      y += 33;
    });
    y += 33 * (b.files.length - Math.min(b.files.length, Math.ceil(nf)));
    if (nf >= 3) text(svg, 40, y + 2, `+${b.added} −${b.removed}, on a git worktree, fast-forward after approval`, { 'font-family': FONT.mono, 'font-size': 14, fill: C.mute });
    else if (nf > 0) {                     // the line being written, in the file being written
      const i = Math.floor(nf), k = nf - i, ln = CODE[i];
      text(svg, 40, y + 2, ln.slice(0, Math.round(ln.length * Math.min(1, k * 1.25))) + (Math.floor(k * 14) % 2 ? '▍' : ' '), { 'font-family': FONT.mono, 'font-size': 14, fill: C.amber });
    }
    y += 84;
    // the checks: the moment's single result
    if (nt >= NT) {
      W2.tick(svg, 60, y - 13, 42, '#9BD08A', 3);
      text(svg, 96, y, `${NT} passed`, { 'font-family': FONT.mono, 'font-size': 38, 'font-weight': 700, fill: C.white });
      text(svg, 96, y + 30, `${b.tested.split(', ')[1]}, your ${b.checks.theirs}, and ${b.checks.new} new ones`, { 'font-family': FONT.mono, 'font-size': 15, fill: C.whiteDim });
    } else if (fs.tests != null && nt >= 0) {   // the checks running: one mark per test, green as each passes
      const n = Math.floor(nt);
      text(svg, 96, y, `${n} passed`, { 'font-family': FONT.mono, 'font-size': 38, 'font-weight': 700, fill: n ? C.white : C.mute });
      for (let i = 0; i < NT; i++) el('rect', { x: 96 + i * 19, y: y + 18, width: 13, height: 13, rx: 2, fill: i < n ? '#9BD08A' : 'none', stroke: i < n ? '#9BD08A' : C.amberDim, 'stroke-width': 1.3 }, svg);
    }
    y += 94;
    if (!(fs.rediscover <= 0)) {
      text(svg, 40, y, `$ ${b.found.cmd}`, { 'font-family': FONT.mono, 'font-size': 15, fill: C.white });
      if (!(fs.rediscover < 1)) text(svg, 40, y + 24, `Extracted ${b.found.things} endpoints in ${b.found.time}`, { 'font-family': FONT.mono, 'font-size': 15, fill: C.amber });
    }
    H.counts(svg, 40, h - 44, [['lit', '9 his'], ['new', '1 new'], ['key', '13 need a key'], ['shut', `${S.handover.synapse.denied} kept shut`]], { fs: 15, gap: 20 });
  }


  /* Lisbon, Tue 24 Nov 09:41 (scene 8, staged): Quorum read at 09:39:58; what matters now is the two disputes.
     The form is Quorum's own: 13 endpoints on one plate (it has no rooms), the six he took lit. Full fidelity. */
  function quorumTall(svg, w, h, E, Q, say) {
    const d = H.defs(svg);
    el('rect', { x: 0, y: 0, width: w, height: h, fill: '#14110E' }, svg);
    // head: his name and what he's doing, as the desk's own slot does
    text(svg, 18, 30, 'Barnaby', { 'font-family': FONT.theo, 'font-size': 15, 'font-weight': 700, fill: '#ece3d4' });
    const pill = el('g', {}, svg);
    el('rect', { x: w - 86, y: 15, width: 70, height: 21, rx: 10.5, fill: 'none', stroke: '#f2c14e', 'stroke-width': 1.2 }, pill);
    text(pill, w - 51, 30, 'speaking', { 'text-anchor': 'middle', 'font-family': FONT.mono, 'font-size': 11, fill: '#f2c14e' });

    // the form: one plate, five by three, reads in front
    const order = [['resolve', 'draft', 'receive'], ['stage', 'get_index', 'ingest_route', 'ask', 'net'], ['state', 'events', 'inbox', 'look', 'phone']];
    const exposed = new Set(['state', 'events', 'inbox', 'look', 'phone', 'stage']);
    const px = 30, P = T0.projection({ cx: w / 2 + 4, cy: 132, s: px, yaw: -0.36, pitch: 0.6, ox: 3.6, oy: 2.1 });
    const pg = el('g', {}, svg);
    const plate = [[0, 0], [7.2, 0], [7.2, 4.2], [0, 4.2]];
    el('ellipse', { cx: P(3.6, 2.1)[0], cy: P(3.6, 2.1)[1] + 14, rx: 170, ry: 48, fill: d.pool }, pg);
    el('polygon', { points: P.pts(plate), fill: 'rgba(240,164,88,.07)', stroke: C.amberLine, 'stroke-width': 1.3 }, pg);
    el('polygon', { points: P.pts(plate.map(q => [q[0], q[1], -0.25])), fill: 'none', stroke: C.amberDim, 'stroke-width': 1 }, pg);
    const items = [];
    order.forEach((row, j) => row.forEach((tool, i) => items.push({ tool, anchor: [0.85 + i * 1.38 + (row.length === 3 ? 1.38 : 0), 0.75 + j * 1.35], state: exposed.has(tool) ? 'lit' : 'key' })));
    items.sort((a, b) => P.depth(a.anchor[0], a.anchor[1]) - P.depth(b.anchor[0], b.anchor[1]));
    const pos = {};
    for (const a of items) pos[a.tool] = H.brick(svg, P, a, { px, bloom: d.bloom, size: .62, keyOpacity: .6 }).top;
    const e = E.endpoints.find(x => x.tool === 'state');
    H.callout(svg, pos.state, [18, 254], e.m, e.p, { fs: 12.5, note: 'read at 09:41:04' , noteFill: C.amber });
    text(svg, w - 18, 254, `${E.count} endpoints, 6 taken`, { 'font-family': FONT.mono, 'font-size': 11, fill: C.mute, 'text-anchor': 'end' });

    // what matters: the two disputes, the moment's one accent
    let y = 312;
    el('circle', { cx: 24, cy: y - 5, r: 5, fill: C.accent }, svg);
    text(svg, 36, y, '2 deadlines in dispute', { 'font-family': FONT.theo, 'font-size': 16, 'font-weight': 700, fill: C.white });
    y += 14;
    for (const c of Q.conflicts) {
      const ch = 82, cg = el('g', {}, svg);
      el('rect', { x: 14, y, width: w - 28, height: ch, rx: 8, fill: 'rgba(255,90,60,.07)', stroke: 'rgba(255,90,60,.55)', 'stroke-width': 1.2 }, cg);
      text(cg, 26, y + 21, c.what, { 'font-family': FONT.theo, 'font-size': 12.5, 'font-weight': 600, fill: '#ece3d4' });
      const colW = (w - 28 - 24 - 26) / 2;
      [[c.a, 26], [c.b, 26 + colW + 26]].forEach(([[src, date], x]) => {
        text(cg, x, y + 48, date, { 'font-family': FONT.theo, 'font-size': 17, 'font-weight': 700, fill: C.white });
        text(cg, x, y + 68, src, { 'font-family': FONT.theo, 'font-size': 11, fill: '#b9ab96' });
      });
      text(cg, 26 + colW + 6, y + 49, '≠', { 'font-family': FONT.theo, 'font-size': 18, 'font-weight': 700, fill: C.accent });
      y += ch + 10;
    }
    // his line
    const words = el('g', {}, svg);
    W2.bell(words, 28, h - 112, 17, '#f2c14e');
    W2.wrap(words, 44, h - 104, '“' + say + '”', w - 62, 25, { 'font-family': FONT.theo, 'font-size': 19.5, 'font-weight': 300, fill: C.white });
  }

  /* ================================================================ v4 ================================================ */
  const ease = k => (k = clamp01(k), k * k * (3 - 2 * k));
  const lerp = (a, b, k) => a + (b - a) * k;
  const R = () => window.FILM_RUN || null;
  /* a state object: undefined or {} = the approved (finished) frame, every key at its top; otherwise every key not given is 0 */
  const keyer = st => { const full = !st || !Object.keys(st).length; return (k, d = 0, top = 1) => st && st[k] != null ? st[k] : full ? top : d; };
  const ORIGIN = [84, 70];                               // the origin bell's default centre (comp px); the CLI hangs off it
  /* the film's type floor: anything the viewer reads is at least 24 px at 1080 (it has to survive a phone) */
  const TYPE = { cmd: 28, line: 24, lh: 38, path: 26, method: 24, count: 24, label: 26, note: 24 };

  /* the CLI block hanging off the origin bell; o.shift scrolls it (px, negative = up) */
  function head(svg, st, rows, o = {}) {
    const at = Array.isArray(st.origin) ? st.origin : ORIGIN;
    const ring = st.working != null ? st.working : o.working;
    H.origin(svg, at[0], at[1], { size: 38, ring, spin: (st.t || 0) * .8 });
    const g = H.cli(svg, at[0] + 50, at[1] + 10, rows, { lh: TYPE.lh, fsCmd: TYPE.cmd, fs: TYPE.line, fsTail: TYPE.line });
    if (o.shift) g.setAttribute('transform', `translate(0,${o.shift.toFixed(1)})`);
    return g;
  }
  /* the date and time, top right: context only, so it stays small */
  function clock(svg, w, str) {
    const t = text(svg, w - 64, 76, str, { fill: C.mute, 'font-family': FONT.mono, 'font-size': 18, 'text-anchor': 'end' });
    t.dataset.rect = 'clock';
  }
  /* an invisible outline of where something will be, for rects() (the engine frames on it before it's built) */
  function extent(svg, P, poly, z, name) {
    const pts = [...poly.map(p => P(p[0], p[1], 0)), ...poly.map(p => P(p[0], p[1], z))];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    el('rect', { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys), fill: 'none', 'data-rect': name }, svg);
  }
  /* a state mark (filled = taken, outline = needs a key, crossed = kept shut), its baseline at y */
  function markAt(g, x, y, state, fs) {
    const sz = fs * .72, y0 = y - sz + 1;
    el('rect', { x, y: y0, width: sz, height: sz, fill: state === 'lit' ? C.white : 'none', stroke: state === 'lit' ? C.white : C.amberLine, 'stroke-width': 1.6 }, g);
    if (state === 'shut') { el('line', { x1: x, y1: y0, x2: x + sz, y2: y0 + sz, stroke: C.amber, 'stroke-width': 1.6 }, g); el('line', { x1: x + sz, y1: y0, x2: x, y2: y0 + sz, stroke: C.amber, 'stroke-width': 1.6 }, g); }
  }
  /* one film-size callout: a short leader from `from` to the label at `to`; method dim, path bright; optional notes
     (lines under it, white). align 'left' (text starts at to.x) | 'right' (text ends at to.x) */
  function callout2(svg, from, to, method, path, o = {}) {
    const g = el('g', { 'font-family': FONT.mono }, svg), right = o.align === 'right', anchor = right ? 'end' : 'start';
    el('circle', { cx: from[0], cy: from[1], r: 3.5, fill: C.white }, g);
    el('polyline', { points: `${from[0]},${from[1]} ${right ? to[0] + 12 : to[0] - 12},${to[1] - 9}`, fill: 'none', stroke: C.whiteDim, 'stroke-width': 1.3 }, g);
    if (right) { const t2 = text(g, to[0], to[1], path, { fill: C.white, 'font-size': TYPE.path, 'font-weight': 600, 'text-anchor': 'end' });
      text(g, to[0] - t2.getComputedTextLength() - 12, to[1], method, { fill: C.mute, 'font-size': TYPE.method, 'text-anchor': 'end' }); }
    else { const t1 = text(g, to[0], to[1], method, { fill: C.mute, 'font-size': TYPE.method });
      text(g, to[0] + t1.getComputedTextLength() + 12, to[1], path, { fill: C.white, 'font-size': TYPE.path, 'font-weight': 600 }); }
    (o.notes || []).forEach((nt, i) => text(g, to[0], to[1] + (i + 1) * 36, nt, { fill: C.white, 'font-size': TYPE.note, 'text-anchor': anchor }));
    return g;
  }

  /* ---------------------------------------------------------------- Thursday ------------------------------------- */
  /* the six he took (building.js: the ones open from the start), in the order they light: front to back */
  const SIX = W.state('handover').filter(a => a.state === 'lit').sort((a, b) => a.anchor[0] - b.anchor[0] || a.anchor[1] - b.anchor[1]).map(a => a.tool);
  const VIEW = { cx: 888, cy: 518, s: 64 };             // the shop fills about three quarters of the width (the survey)
  const COL = { x: 1290, y: 652, lh: 40 };              // the survey column: bottom right, under the model's front edge
  const FLY = 1.2;                                      // a row's slide into the column, in units of `lit`
  const litAt = i => i * (SIX.length - FLY) / (SIX.length - 1);   // where on lit 0..6 brick i starts to light
  /* v5: the build from Theo's code. Seconds at the build's own length of 9.1 s (Synapse's real time for this build, and
     about Theo's line); another buildSecs scales them all. The reading runs t0..t1; each route lifts on its line's beat
     and flies `fly`; the listing folds up into the CLI fold0..fold1 while the shop glides into the survey's framing
     glide0..glide1. */
  const TH = { T: 9.1, t0: .55, t1: 6.95, fly: 1.05, fold0: 7.85, fold1: 8.4, glide0: 8.05, glide1: 9.1, dwell: 1.6, skim: .55, head: 1.6 };
  const PANE = { dx: 120, w: 600, lh: 36, below: 62, bottom: 862 };   // the listing: its code's x from the bell, its width
  const ROOM_OF = { counter: 'shop', till: 'shop', workshop: 'workshop', stockroom: 'stockroom', backdoor: 'goodsin', office: 'office' };
  const ABIL = {}; W.building.abilities.forEach(a => { ABIL[a.key] = a; });
  /* the walls cut at every room corner along them, each piece knowing the rooms it bounds (so each room's walls rise
     with its own routes; a wall between two rooms stands at the taller) */
  let WALLS = null;
  function shopWalls() {
    if (WALLS) return WALLS;
    const rooms = W.building.rooms, out = [], eps = 1e-6;
    const onEdge = (poly, q) => poly.some((a, i) => { const b = poly[(i + 1) % poly.length];
      if (Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) > eps) return false;
      return q[0] >= Math.min(a[0], b[0]) - eps && q[0] <= Math.max(a[0], b[0]) + eps && q[1] >= Math.min(a[1], b[1]) - eps && q[1] <= Math.max(a[1], b[1]) + eps; });
    for (const p of T0.wallPieces(false).walls) {
      const vert = p.a[0] === p.b[0], ax = vert ? 1 : 0, c = vert ? p.a[0] : p.a[1];
      const lo = Math.min(p.a[ax], p.b[ax]), hi = Math.max(p.a[ax], p.b[ax]), cuts = new Set([lo, hi]);
      for (const r of Object.values(rooms)) for (const v of r.poly) if (Math.abs(v[1 - ax] - c) < eps && v[ax] > lo + eps && v[ax] < hi - eps) cuts.add(v[ax]);
      const cs = [...cuts].sort((a, b) => a - b);
      for (let i = 0; i + 1 < cs.length; i++) {
        const m = (cs[i] + cs[i + 1]) / 2, q = vert ? [c, m] : [m, c];
        out.push({ a: vert ? [c, cs[i]] : [cs[i], c], b: vert ? [c, cs[i + 1]] : [cs[i + 1], c], ext: p.ext, planned: p.planned,
          rooms: Object.keys(rooms).filter(id => onEdge(rooms[id].poly, q)) });
      }
    }
    return (WALLS = out);
  }
  /* the shop as built so far: o.rise {room: 0..1}, o.pop {tool: {pop, flash, ring}}, o.litK, o.wave, o.shutK, o.ghost */
  function shopModel(g, P, o) {
    const rooms = W.building.rooms, rise = o.rise || {};
    HOLO_FX.ghost(g, P, [0, 20], [0, 9], o.ghost || 0);
    // floors: each room's lights as its routes land; the room Theo planned in 2011 stays a dashed outline
    for (const [id, rm] of Object.entries(rooms)) {
      if (rm.planned) { const k = rise.workshop || 0; if (k > 0) el('polygon', { points: P.pts(rm.poly), fill: 'none', stroke: C.amberDim, 'stroke-width': 1.1, 'stroke-dasharray': '5 5', opacity: H.clamp01(k * 2).toFixed(3) }, g); continue; }
      const k = rise[id] || 0; if (k <= 0) continue;
      el('polygon', { points: P.pts(rm.poly), fill: `rgba(240,164,88,${(.085 * ease(k)).toFixed(3)})`, stroke: C.amber, 'stroke-opacity': (.22 * ease(k)).toFixed(3), 'stroke-width': 1 }, g);
    }
    const wg = el('g', {}, g);
    for (const p of shopWalls()) {
      const k = Math.max(0, ...p.rooms.filter(id => !rooms[id].planned).map(id => rise[id] || 0)); if (k <= 0) continue;
      const col = p.planned ? C.amberDim : p.ext ? C.amberLine : 'rgba(240,164,88,.45)';
      const pg = el('g', k < .3 ? { opacity: (k / .3).toFixed(3) } : {}, wg);
      H.wallBuilt(pg, P, p.a, p.b, H.WALL_H * ease(k), null, { col, sw: p.ext ? 1.5 : 1.1, dash: p.planned ? '5 5' : null, fill: p.planned ? null : 'rgba(240,164,88,.05)' });
    }
    // the bricks: each one where its work happens, popping in as its route lands
    const st = W.state('handover').filter(a => a.state !== 'planned').map(a => a.state !== 'shut' ? Object.assign({}, a, { state: 'key' }) : a)
      .map(a => o.litK && o.litK[a.tool] != null ? Object.assign({}, a, { state: 'lit' }) : a)
      .sort((a, b) => P.depth(a.anchor[0], a.anchor[1]) - P.depth(b.anchor[0], b.anchor[1]));
    const pos = {}, bg = el('g', {}, g);
    for (const a of st) {
      const pp = o.pop ? o.pop[a.tool] : null, pk = pp ? pp.pop : 1;
      if (pp && pp.ring > 0 && pp.ring < 1) HOLO_FX.landRing(bg, P, a.anchor, pp.ring, .9);
      if (pk <= 0) continue;
      const dd = o.wave == null ? 9 : o.wave - a.anchor[0], wv = o.wave == null ? 0 : Math.max(Math.exp(-(dd * dd) / 1.6), dd > 0 ? .3 : 0);
      const cb = H.brick(bg, P, a, { px: P.s, keyOpacity: .66, scale: pk < 1 ? H.popScale(pk) : 1, opacity: pk < 1 ? Math.min(1, pk * 2.5) : 1,
        glow: Math.max(wv, pp ? pp.flash : 0), fillK: o.litK && o.litK[a.tool] != null ? o.litK[a.tool] : null, shutK: o.shutK || 0 });
      pos[a.tool] = cb.top;
    }
    return { pos };
  }
  /* the shop's framing while it builds: to the right of the listing, as big as the room there allows */
  function buildView(at) {
    const left = at[0] + PANE.dx + PANE.w + 44, avail = 1880 - left, s = Math.min(52, avail / 22.6);
    return { cx: left + avail / 2 + 12, cy: 600, s };
  }
  const projAt = v => { const P = T0.projection({ cx: v.cx, cy: v.cy, s: v.s, yaw: -0.36, pitch: 0.6, ox: v.ox, oy: v.oy }); P.s = v.s; return P; };

  /* st (comps/theo-handover.html has the full list): build, buildSecs, power, heardK, sweep, lit, ready, counts, sayK,
     working, fx, t, clock, origin */
  function handover(svg, st) {
    const w = 1920, h = 1080, Sh = S.handover, sy = Sh.synapse, run = R(), K = keyer(st);
    st = st || {};
    const b = clamp01(K('build', 1)), building = b < 1, T = st.buildSecs || TH.T, sc = T / TH.T, tau = b * T;
    const found = run ? run.survey.discovered : sy.found, exposed = run ? run.survey.exposed : sy.exposed;
    const shut = run ? run.survey.keptShut : sy.denied, shutWhat = run ? run.survey.keptShutWhat : sy.keptShut;
    const needKey = run ? run.survey.needKey : found - exposed - shut, took = run ? run.survey.time : secs(sy.seconds);
    const at = Array.isArray(st.origin) ? st.origin : ORIGIN, tt = st.t || 0;
    const sys = HOLO_BUILD.system('shop', (m, p) => (ABIL[`${m} ${p}`] || {}).tool);
    if (sys.routes.length !== found) console.warn('theo-scenes: Theo\'s code has', sys.routes.length, 'routes; the run found', found);
    if (SIX.length !== exposed) console.warn('theo-scenes: building.js has', SIX.length, 'open from the start; the run took', exposed);
    const sch = HOLO_BUILD.schedule(sys, { t0: TH.t0 * sc, t1: TH.t1 * sc, fly: TH.fly * sc, dwell: TH.dwell, skim: TH.skim, head: TH.head });

    // the framing: beside the listing while it builds, gliding into the survey's as the listing folds away
    const gk = building ? ease((tau - TH.glide0 * sc) / ((TH.glide1 - TH.glide0) * sc)) : 1, bv = buildView(at);
    const v = { cx: lerp(bv.cx, VIEW.cx, gk), cy: lerp(bv.cy, VIEW.cy, gk), s: lerp(bv.s, VIEW.s, gk) }, P = projAt(v);
    const power = st.power != null ? clamp01(st.power) : building ? Math.max(clamp01(tau / (.5 * sc)), st.t != null && b <= 0 ? clamp01(tt / .6) : 0) : 1;
    const d = HOLO_FX.defs(svg, { t: tt, fx: st.fx == null ? 1 : st.fx, depth: [P(20, 0, 0), P(0, 9, 0)] });

    el('rect', { x: 0, y: 0, width: w, height: h, fill: C.ground }, svg);
    el('rect', { x: 0, y: 0, width: w * .6, height: h, fill: d.lamp, opacity: ease(power).toFixed(3) }, svg);
    extent(svg, P, [[0, 0], [20, 0], [20, 9], [0, 9]], H.WALL_H, 'model');
    const mb = (() => { const q = [[0, 0], [20, 0], [20, 9], [0, 9]].flatMap(p => [P(p[0], p[1], 0), P(p[0], p[1], H.WALL_H)]);
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; })();
    const L = HOLO_FX.layers(svg, d, { bbox: mb });
    HOLO_FX.emitter(L.base, P, d, { X: [0, 20], Y: [0, 9], margin: [-3, -2], z: -2.6, power, t: tt, seed: 1 });
    extent(svg, P, [[3, 2], [17, 2], [17, 7], [3, 7]], -2.9, 'base');

    // what has turned up so far: each room rising with its routes, each brick popping in as its route lands
    const groupOf = r => ROOM_OF[(ABIL[`${r.m} ${r.p}`] || {}).group];
    const rise = building ? HOLO_BUILD.rises(sch, sys.routes, groupOf, tau) : { shop: 1, office: 1, workshop: 1, stockroom: 1, goodsin: 1 };
    const pop = {}; if (building) HOLO_BUILD.pops(sch, tau).forEach((p, i) => { pop[sys.routes[i].tool] = p; });
    const nLit = K('lit', 0, SIX.length), litK = {};
    SIX.forEach((tool, i) => { const k = clamp01((nLit - litAt(i)) / .5); if (k > 0) litK[tool] = k; });
    const sw = K('sweep'), wave = sw <= 0 ? null : sw >= 1 ? 99 : lerp(-1.5, 21.5, sw);
    const m = shopModel(L.model, P, { rise, pop: building ? pop : null, litK, wave, shutK: K('counts'), ghost: power * (building ? lerp(.9, .4, gk) : .4) });

    // the listing, hanging off the CLI; each route flying from its line to its brick
    const n = HOLO_BUILD.liftedN(sch, tau), landed = HOLO_BUILD.landedN(sch, tau), done = !building || landed >= sys.routes.length;
    const py = at[1] + 10 + 2 * TYPE.lh + PANE.below, rows = Math.max(6, Math.floor((PANE.bottom - py) / PANE.lh));
    if (building) {
      const pn = HOLO_BUILD.pane(L.ui, d, { sys, sch, tt: tau, x: at[0] + PANE.dx, y: py, w: PANE.w, rows, lh: PANE.lh, fs: TYPE.line,
        k: clamp01((tau - .1 * sc) / (.45 * sc)), fold: clamp01((tau - TH.fold0 * sc) / ((TH.fold1 - TH.fold0) * sc)), name: 'shop' });
      pn.g.dataset.rect = 'code';
      HOLO_BUILD.flights(L.fly, d, { sys, sch, tt: tau, from: i => pn.rowAt(i), to: i => { const a = ABIL[`${sys.routes[i].m} ${sys.routes[i].p}`]; return P(a.anchor[0], a.anchor[1], .22 + .58); }, fs: TYPE.line });
    }

    // what Synapse says, hanging off the bell (the one mark): the command, its progress, then what it made
    const rows3 = [{ t: `$ ${sy.cmd}`, kind: 'cmd' }];
    const fname = sys.files[HOLO_BUILD.fileAtT(sch, Math.min(tau, sch.end - 1e-3))].name;
    if (!done) rows3.push({ t: `reading ${sy.repo}\\${fname}, ${n} endpoint${n === 1 ? '' : 's'} so far`, kind: 'out' });
    else rows3.push({ t: `Extracted ${found} endpoints in ${took}`, kind: 'ok', k: building ? clamp01((tau - sch.last) / .25) : 1 });
    rows3.push({ t: `MCP server ready: ${exposed} tools, all read-only`, kind: 'ok', k: building ? 0 : K('ready') });
    const cg = el('g', { filter: d.txt }, L.ui);
    head(cg, st, rows3, { working: building ? 1 : 0 });
    clock(L.ui, w, `${Sh.when}  ${st.clock || Sh.time}`);

    // the survey, a tidy column: "6 taken, read-only", each of the six sliding into its row as its brick lights (no
    // leaders across the model), then what needs a key and what stays shut
    const col = el('g', { 'font-family': FONT.mono, filter: d.txt }, L.ui);
    const hk = clamp01(nLit / .4);
    if (hk > 0) { const hg = el('g', { opacity: hk.toFixed(3) }, col); markAt(hg, COL.x, COL.y, 'lit', TYPE.count);
      text(hg, COL.x + 30, COL.y, `${exposed} taken, read-only`, { fill: C.white, 'font-size': TYPE.count, 'font-weight': 600 }); hg.dataset.rect = 'taken'; }
    SIX.forEach((tool, i) => {
      const k = clamp01((nLit - litAt(i)) / FLY); if (k <= 0 || !m.pos[tool]) return;
      const e = ease(k), x = COL.x + 30 - 70 * (1 - e), y = COL.y + (i + 1) * COL.lh + 6;
      const rg = el('g', { transform: `translate(${x.toFixed(1)},${y.toFixed(1)})`, opacity: e.toFixed(3) }, col);
      const [mth, path] = PATHS[tool];
      const t1 = text(rg, 0, 0, mth, { fill: C.mute, 'font-size': TYPE.method });
      text(rg, t1.getComputedTextLength() + 12, 0, path, { fill: C.white, 'font-size': TYPE.path, 'font-weight': 600 });
      rg.dataset.rect = 'six_' + tool;
    });
    const kc = clamp01(K('counts'));
    if (kc > 0) {
      const cg2 = el('g', { opacity: kc.toFixed(3) }, col), y0 = COL.y + (SIX.length + 1) * COL.lh + 18;
      markAt(cg2, COL.x, y0, 'key', TYPE.count); text(cg2, COL.x + 30, y0, `${needKey} need a key`, { fill: C.amber, 'font-size': TYPE.count });
      markAt(cg2, COL.x, y0 + COL.lh, 'shut', TYPE.count); text(cg2, COL.x + 30, y0 + COL.lh, `${shut} kept shut (${shutWhat})`, { fill: C.amber, 'font-size': TYPE.count });
      cg2.dataset.rect = 'counts';
    }
    col.dataset.rect = 'survey';

    // the words: his as he says them, then Barnaby's in their place
    const sayK = K('sayK'), wg = el('g', { filter: d.txt }, L.ui);
    if (sayK > 0) H.saysW(wg, 120, 900, Sh.barnaby, { fs: 46, lh: 60, maxW: 1100, k: sayK, breakAfter: ['the six'] });
    else H.heardW(wg, 120, 908, 'THEO', Sh.theo, { fs: 28, indent: 100, maxW: 1100, k: K('heardK'), breakAfter: ['system.'] });
    L.done();
  }
  /* the build's own timeline at a given length (s): when each file is read, each route lifts and lands (with its tool
     and room), each room is whole, and the shop is done; for the sound (a tick per landing) and the clock */
  function handoverTimeline(buildSecs) {
    const T = buildSecs || TH.T, sc = T / TH.T, sys = HOLO_BUILD.system('shop', (m, p) => (ABIL[`${m} ${p}`] || {}).tool);
    const sch = HOLO_BUILD.schedule(sys, { t0: TH.t0 * sc, t1: TH.t1 * sc, fly: TH.fly * sc, dwell: TH.dwell, skim: TH.skim, head: TH.head });
    const r3 = x => +x.toFixed(3), out = { secs: T, files: sys.files.map((f, i) => ({ file: f.name, at: r3(sch.files[i].t) })),
      routes: sys.routes.map((r, i) => ({ tool: r.tool, route: `${r.m} ${r.p}`, room: ROOM_OF[(ABIL[`${r.m} ${r.p}`] || {}).group], lift: r3(sch.routes[i].lift), land: r3(sch.routes[i].land) })) };
    const rooms = {}; out.routes.forEach(r => { rooms[r.room] = Math.max(rooms[r.room] || 0, r.land + .45); });
    out.rooms = Object.entries(rooms).map(([room, t]) => ({ room, whole: r3(t) })).sort((a, b) => a.whole - b.whole);
    out.extracted = r3(sch.last); out.fold = [r3(TH.fold0 * sc), r3(TH.fold1 * sc)]; out.glide = [r3(TH.glide0 * sc), r3(T)];
    return out;
  }

  /* ---------------------------------------------------------------- Lisbon --------------------------------------- */
  /* the figures, read from the Lisbon desk's own sources (look/lisbon-pc): endpoints.js (the real scans), content.js
     (Barnaby's log, as his Connect writes it: the Synapse lines and their times; the disputes; his lines), desk.js
     (the render box at 09:43: the running job and how many wait) */
  function lisbonData() {
    const E = window.LX_ENDPOINTS, X = window.LX_CONTENT, LX = window.LX;
    const strip = hh => String(hh || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const sys = {}; let cur = null;
    for (const l of X.barnabyLog().lines) {
      const t = strip(l.html);
      let mm = t.match(/connect\s+(\S+)\s+(\/\S+)/); if (mm) { cur = sys[mm[1]] = { name: mm[1], repo: mm[2].replace(/^\/home\/theo/, '~') }; continue; }
      mm = t.match(/Extracted (\d+) endpoint\(s\)\D*?([\d.]+) s/); if (mm && cur) { cur.found = +mm[1]; cur.time = mm[2] + ' s'; }
    }
    const mk = (key, starter) => {
      const r = E[key], s0 = X.starterOf(key, starter), byKey = {};
      r.endpoints.forEach(e => { byKey[`${e.m} ${e.p}`] = e.tool; });
      return Object.assign({ eps: r.endpoints, byKey, lit: s0.keys.map(k => byKey[k]), readOnly: s0.keys.every(k => k.startsWith('GET ')) }, sys[key] || {}, { found: r.count });
    };
    const q = mk('quorum'), c = mk('comfyui', X.COMFY_STARTER);
    const gpuNote = (X.PLAN.comfy.note.find(nn => /gpu/i.test(nn[1])) || ['', ''])[1], gm = gpuNote.match(/(gpu\d+)\D+?(\d+\s*GB)/);
    const at = LX && LX.preset ? LX.preset('comfy') : { job: 3, queued: 3 };
    const queued = X.JOBS.slice(at.job + 1, at.job + 1 + Math.round(at.queued)).map(j => j.name);
    return { q, c, gpu: gm ? `${gm[1]}, ${gm[2]}` : '', queued, disputes: X.QUORUM.conflicts, say: X.SAY };
  }
  let LXD = null;

  /* v5: both systems built from their code, like Thursday's shop. The crew's memory (Quorum: edge/api.py, then
     edge/store.py) arranged into the rooms its own code names (api.py's section comments); the render box (ComfyUI:
     server.py) arranged by what its routes touch. Each stands on its own projection base. */
  const QX = [0, 7.2], QY = [0, 4.2], RX0 = 9.8, RX = [RX0, RX0 + 8.8], RY = [0, 4.6], RIM = .32, QB = .52, CB = .44;
  const QBAYS = {                                       // the sections of edge/api.py, as rooms on Quorum's plate
    'state + live stream': [4.9, 7.2, 2.1, 4.2], 'capture + ask': [2.6, 4.9, 2.1, 4.2], 'sync + conflicts': [0, 2.6, 2.1, 4.2],
    'demo inbox': [4.0, 7.2, 0, 2.1], 'static UI': [0, 4.0, 0, 2.1] };
  const CGROUP = { websocket_handler: 'machine', get_root: 'machine', system_stats: 'machine', post_free: 'machine',
    upload_image: 'files', upload_mask: 'files', view_image: 'files', view_metadata: 'files',
    get_embeddings: 'has', list_model_types: 'has', get_models: 'has', get_extensions: 'has', get_features: 'has', get_default_workflow: 'has', get_object_info: 'has', get_object_info_node: 'has',
    get_jobs: 'jobs', get_job_by_id: 'jobs', cancel_job_by_id: 'jobs', cancel_jobs_batch: 'jobs',
    get_prompt: 'queue', post_prompt: 'queue', get_queue: 'queue', post_queue: 'queue', get_history: 'queue', get_history_prompt_id: 'queue', post_history: 'queue', post_interrupt: 'queue' };
  const CBAYS = { has: [RX0, RX0 + 4.4, 0, 2.3], queue: [RX0 + 4.4, RX0 + 8.8, 0, 2.3],     // what it has; the queue
    machine: [RX0, RX0 + 2.6, 2.3, 4.6], files: [RX0 + 2.6, RX0 + 5.2, 2.3, 4.6], jobs: [RX0 + 5.2, RX0 + 8.8, 2.3, 4.6] };
  const SLAB = { x: [RX0 + .3, RX[1] - .3], y: [RY[1] + .55, RY[1] + 1.3], z: [0, 0.3] };   // the big card, in front of the box
  /* the framings: Quorum beside the listing while it builds; the crew's memory alone (big, the disputes beside it);
     both systems (pull = 1) */
  const LV = { c: { cx: 1372, cy: 566, s: 108, ox: 3.6, oy: 2.1 }, a: { cx: 610, cy: 530, s: 120, ox: 3.6, oy: 2.1 }, b: { cx: 962, cy: 548, s: 84, ox: 9.3, oy: 2.95 } };
  const DISP = { x: 1170, y: 300, w: 690 };             // the disputes, beside the crew's memory (framing a)
  const GPU_AT = [1500, 790], QUEUE_AT = [1430, 196];   // callout labels (comp px, framing b)
  /* Quorum's build at its own length of 3.6 s; the render box's at 3.0 s (another buildSecs / boxSecs scales them) */
  const QT = { T: 3.6, t0: .25, t1: 2.15, fly: .8, fold0: 2.5, fold1: 2.95, glide0: 2.65, glide1: 3.6, dwell: 1.2, skim: .55, head: 1.6 };
  const CT = { T: 3.0, t0: .5, t1: 2.05, fly: .7, fold0: 2.45, fold1: 2.85, dwell: .8, skim: .55, head: 1.4 };

  /* each bay's bricks, laid out in rows inside it (in the code's order) -> { tool: [x, y] } */
  function bayAnchors(bays, groupOfTool, tools, cols) {
    const out = {}, by = {};
    tools.forEach(t => { const g = groupOfTool(t); if (g) (by[g] = by[g] || []).push(t); });
    for (const [g, list] of Object.entries(by)) {
      const [x0, x1, y0, y1] = bays[g], n = list.length, nc = Math.min(n, (cols && cols[g]) || (n <= 4 && (x1 - x0) / n >= .95 ? n : Math.ceil(n / 2))), nr = Math.ceil(n / nc);
      list.forEach((t, i) => { const cI = i % nc, rI = Math.floor(i / nc); out[t] = [x0 + (x1 - x0) * (cI + .5) / nc, y0 + (y1 - y0) * (rI + .5) / nr]; });
    }
    return out;
  }
  /* a system on its plate, as built so far: the ghost of the plate, each bay's floor and low rim rising with its routes,
     the bricks popping in. o: { X, Y, bays, rise, pop, anchor, items: [{ tool, state }], size, litK, ghost } -> tops */
  function plateModel(g, P, o) {
    HOLO_FX.ghost(g, P, o.X, o.Y, o.ghost || 0);
    const rim = { col: C.amberLine, sw: 1.3, fill: 'rgba(240,164,88,.05)' };
    for (const [id, [x0, x1, y0, y1]] of Object.entries(o.bays)) {
      const k = (o.rise || {})[id] || 0; if (k <= 0) continue;
      const ix = .07, b = [x0 + ix, x1 - ix, y0 + ix, y1 - ix], bg = el('g', k < .3 ? { opacity: (k / .3).toFixed(3) } : {}, g);
      el('polygon', { points: P.pts([[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]]), fill: `rgba(240,164,88,${(.085 * ease(k)).toFixed(3)})`, stroke: C.amber, 'stroke-opacity': (.22 * ease(k)).toFixed(3), 'stroke-width': 1 }, bg);
      [[[b[0], b[2]], [b[1], b[2]]], [[b[1], b[2]], [b[1], b[3]]], [[b[0], b[3]], [b[1], b[3]]], [[b[0], b[2]], [b[0], b[3]]]]
        .forEach(([a, c]) => H.wallBuilt(bg, P, a, c, RIM * ease(k), null, rim));
    }
    const tops = {}, its = o.items.slice().sort((a, c) => P.depth(o.anchor[a.tool][0], o.anchor[a.tool][1]) - P.depth(o.anchor[c.tool][0], o.anchor[c.tool][1]));
    const bg = el('g', {}, g);
    for (const a of its) {
      const pp = o.pop ? o.pop[a.tool] : null, pk = pp ? pp.pop : 1, an = o.anchor[a.tool];
      if (pp && pp.ring > 0 && pp.ring < 1) HOLO_FX.landRing(bg, P, an, pp.ring, o.size * 1.1);
      if (pk <= 0) continue;
      tops[a.tool] = H.brick(bg, P, { tool: a.tool, anchor: an, state: a.state }, { px: P.s, size: o.size, keyOpacity: .66, scale: pk < 1 ? H.popScale(pk) : 1,
        opacity: pk < 1 ? Math.min(1, pk * 2.5) : 1, glow: pp ? pp.flash : 0, fillK: o.litK ? o.litK[a.tool] : null }).top;
    }
    return tops;
  }
  /* the big card: a slab in front of the render box, built behind (bx) or whole; lit = white faces -> a point on its front */
  function slab(g, P, k, lit) {
    if (k <= 0) return null;
    const [x0, x1] = SLAB.x, [y0, y1] = SLAB.y, [z0, z1] = SLAB.z, sg = el('g', { 'data-rect': 'card', opacity: H.clamp01(k).toFixed(3) }, g);
    const v = { a: [x0, y0, z0], b: [x1, y0, z0], c: [x1, y1, z0], d: [x0, y1, z0], e: [x0, y0, z1], f: [x1, y0, z1], g: [x1, y1, z1], h: [x0, y1, z1] };
    const pt = q => P(...v[q]), faces = [{ n: [0, 0, 1], p: 'efgh' }, { n: [1, 0, 0], p: 'bcgf' }, { n: [0, 1, 0], p: 'cdhg' }, { n: [0, -1, 0], p: 'abfe' }, { n: [-1, 0, 0], p: 'daeh' }].filter(f => P.faceVisible(...f.n));
    if (lit > 0) faces.forEach(f => el('polygon', { points: f.p.split('').map(q => pt(q).map(nn => nn.toFixed(1)).join(',')).join(' '), fill: C.white, 'fill-opacity': ((f.n[2] ? .5 : f.n[0] ? .8 : .62) * lit).toFixed(3), stroke: 'none' }, sg));
    ['ab', 'bc', 'cd', 'da', 'ef', 'fg', 'gh', 'he', 'ae', 'bf', 'cg', 'dh'].forEach(e => { const A = pt(e[0]), Bq = pt(e[1]);
      el('line', { x1: A[0], y1: A[1], x2: Bq[0], y2: Bq[1], stroke: lit > 0 ? C.amber : C.amberLine, 'stroke-width': 1.2 + .6 * lit, opacity: lit > 0 ? 1 : .7 }, sg); });
    return { frontMid: P(x0 + (x1 - x0) * .72, y1, z0) };
  }
  /* one disputed deadline: k 0..1 (it lands whole, the first source's date; then it cracks and the other source's date
     splits off beside it round a "≠"). Film-size type; a source too long for its half wraps. -> its height */
  function dispute(svg, x, y, wdt, c, k, name) {
    if (k <= 0) return 0;
    const g = el('g', { opacity: clamp01(k / .3).toFixed(3) }, svg), e = ease((k - .3) / .7), gap = 40 * e, hw = (wdt - gap) / 2;
    text(g, x, y, c.what, { 'font-family': FONT.theo, 'font-size': 24, 'font-weight': 600, fill: C.whiteDim });
    // lay both halves out once at their final width, so the card's height never changes as it splits
    const fw = (wdt - 40) / 2 - 40, probe = el('g', { opacity: 0 }, g);
    const lines = [c.a[0], c.b[0]].map(src => W2.wrap(probe, -9999, -9999, src, fw, 30, { 'font-family': FONT.theo, 'font-size': 24 }));
    probe.remove();
    const hh = 66 + 30 * Math.max(...lines) + 8;
    if (e <= 0) el('rect', { x, y: y + 16, width: wdt, height: hh, rx: 5, fill: 'rgba(255,90,60,.07)', stroke: 'rgba(255,90,60,.62)', 'stroke-width': 1.5 }, g);
    [[c.a, x], [c.b, x + hw + gap]].forEach(([[src, date], hx], i) => {
      if (e <= 0 && i) return;
      const dx = (i ? 1 : -1) * 10 * e;
      const hg = el('g', { transform: `translate(${dx.toFixed(1)},0)` }, g);
      if (e > 0) el('rect', { x: hx, y: y + 16, width: hw, height: hh, rx: 5, fill: 'rgba(255,90,60,.07)', stroke: 'rgba(255,90,60,.62)', 'stroke-width': 1.5 }, hg);
      const tg = el('g', i ? { opacity: e.toFixed(3) } : {}, hg);
      text(tg, hx + 20, y + 62, date, { 'font-family': FONT.theo, 'font-size': 36, 'font-weight': 700, fill: C.white });
      W2.wrap(tg, hx + 20, y + 96, src, fw, 30, { 'font-family': FONT.theo, 'font-size': 24, fill: '#C4B7A3' });
    });
    if (e > 0) text(g, x + wdt / 2, y + 16 + hh / 2 + 12, '≠', { 'font-family': FONT.theo, 'font-size': 34, 'font-weight': 700, fill: C.accent, 'text-anchor': 'middle', opacity: e.toFixed(3) });
    g.dataset.rect = name;
    return 16 + hh;
  }
  /* a plate's name, like a sign over its back-left corner (x, y): the name in white, what it is in the mute */
  function label(svg, P, x, y, name, what, k, rect) {
    if (k <= 0) return;
    const p = P(x, y, RIM), g = el('g', { opacity: k.toFixed(3), 'font-family': FONT.mono }, svg);
    text(g, p[0], p[1] - 112, name, { 'font-size': TYPE.label, 'font-weight': 600, fill: C.white });
    text(g, p[0], p[1] - 82, what, { 'font-size': TYPE.note, fill: C.mute });
    g.dataset.rect = rect;
  }

  /* st (comps/theo-lisbon-holo.html has the full list): build, buildSecs, power, lit, ready, sayK, dispute, strike, theo,
     pull, box, boxSecs, boxLit, boxReady, say2K, gpu, queue, working, fx, t, clock, origin */
  function lisbon(svg, st) {
    const w = 1920, h = 1080, K = keyer(st), D = LXD || (LXD = lisbonData());
    st = st || {};
    const at = Array.isArray(st.origin) ? st.origin : ORIGIN, tt = st.t || 0;
    const b = clamp01(K('build', 1)), building = b < 1, T = st.buildSecs || QT.T, sc = T / QT.T, tau = b * T;
    const box = clamp01(K('box')), boxing = box > 0 && box < 1, TB = st.boxSecs || CT.T, sb = TB / CT.T, taub = box * TB;
    const qs = HOLO_BUILD.system('quorum', (m, p) => D.q.byKey[`${m} ${p}`]), cs = HOLO_BUILD.system('comfyui', (m, p) => D.c.byKey[`${m} ${p}`]);
    if (qs.routes.length !== D.q.found || cs.routes.length !== D.c.found) console.warn('theo-scenes: the code\'s routes', qs.routes.length, cs.routes.length, 'vs the scans', D.q.found, D.c.found);
    const qsch = HOLO_BUILD.schedule(qs, { t0: QT.t0 * sc, t1: QT.t1 * sc, fly: QT.fly * sc, dwell: QT.dwell, skim: QT.skim, head: QT.head });
    const csch = HOLO_BUILD.schedule(cs, { t0: CT.t0 * sb, t1: CT.t1 * sb, fly: CT.fly * sb, dwell: CT.dwell, skim: CT.skim, head: CT.head });
    // which room each route is in: Quorum's the section above it in api.py; the render box's by what it touches
    const secOf = {}; { let cur = null; qs.files[0].rows.forEach(r => { if (r.sec) cur = r.sec; if (r.p) secOf[`${r.m} ${r.p}`] = cur; }); }
    const qAnchor = bayAnchors(QBAYS, tool => secOf[(qs.routes.find(r => r.tool === tool) || {}).m + ' ' + (qs.routes.find(r => r.tool === tool) || {}).p], qs.routes.map(r => r.tool));
    const cAnchor = bayAnchors(CBAYS, tool => CGROUP[tool], cs.routes.map(r => r.tool), { has: 4, queue: 4, machine: 2, files: 2, jobs: 2 });

    // the framing: beside the listing while Quorum builds, gliding to the crew's memory alone; then (pull) both systems
    const gk = building ? ease((tau - QT.glide0 * sc) / ((QT.glide1 - QT.glide0) * sc)) : 1, pk = ease(K('pull'));
    const mixV = (u, v, k) => ({ cx: lerp(u.cx, v.cx, k), cy: lerp(u.cy, v.cy, k), s: lerp(u.s, v.s, k), ox: lerp(u.ox, v.ox, k), oy: lerp(u.oy, v.oy, k) });
    const view = mixV(mixV(LV.c, LV.a, gk), LV.b, pk), P = projAt(view);
    const power = st.power != null ? clamp01(st.power) : building ? Math.max(clamp01(tau / (.35 * sc)), st.t != null && b <= 0 ? clamp01(tt / .6) : 0) : 1;
    const d = HOLO_FX.defs(svg, { t: tt, fx: st.fx == null ? 1 : st.fx, depth: [P(box > 0 ? RX[1] : QX[1], 0, 0), P(0, box > 0 ? SLAB.y[1] : QY[1], 0)] });
    el('rect', { x: 0, y: 0, width: w, height: h, fill: C.ground }, svg);
    el('rect', { x: 0, y: 0, width: w * .6, height: h, fill: d.lamp, opacity: ease(power).toFixed(3) }, svg);
    extent(svg, P, [[QX[0], QY[0]], [QX[1], QY[0]], [QX[1], QY[1]], [QX[0], QY[1]]], 1, 'quorum');
    extent(svg, P, [[RX[0], RY[0]], [RX[1], RY[0]], [RX[1], SLAB.y[1]], [RX[0], SLAB.y[1]]], 1, 'renderbox');
    const bb = (() => { const q = [[QX[0], QY[0]], [box > 0 ? RX[1] : QX[1], QY[0]], [box > 0 ? RX[1] : QX[1], box > 0 ? SLAB.y[1] : QY[1]], [QX[0], box > 0 ? SLAB.y[1] : QY[1]]].flatMap(p => [P(p[0], p[1], 0), P(p[0], p[1], 1)]);
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; })();
    const L = HOLO_FX.layers(svg, d, { bbox: bb });
    HOLO_FX.emitter(L.base, P, d, { X: QX, Y: QY, margin: [-1.4, -1.1], z: -1.5, power, t: tt, seed: 2 });
    if (box > 0) HOLO_FX.emitter(L.base, P, d, { X: RX, Y: [RY[0], SLAB.y[1]], margin: [-1.6, -1.4], z: -1.5, power: clamp01(taub / (.25 * sb)), t: tt, seed: 3 });

    // Quorum: its rooms rising as their routes land; the six he took lit
    const qRise = building ? HOLO_BUILD.rises(qsch, qs.routes, r => secOf[`${r.m} ${r.p}`], tau) : Object.fromEntries(Object.keys(QBAYS).map(k2 => [k2, 1]));
    const qPop = {}; if (building) HOLO_BUILD.pops(qsch, tau).forEach((p, i) => { qPop[qs.routes[i].tool] = p; });
    const litQ = K('lit', 0, 6), qLitK = {}; D.q.lit.forEach((tool, i) => { const k = clamp01(litQ - i); if (k > 0) qLitK[tool] = k; });
    const qTop = plateModel(L.model, P, { X: QX, Y: QY, bays: QBAYS, rise: qRise, pop: building ? qPop : null, anchor: qAnchor, size: QB, litK: qLitK,
      items: qs.routes.map(r => ({ tool: r.tool, state: qLitK[r.tool] ? 'lit' : 'key' })), ghost: power * (building ? lerp(.9, .4, gk) : .4) });
    label(L.ui, P, QX[0], QY[0], D.q.name, 'the crew’s memory', clamp01(building ? (tau - QT.glide0 * sc) / (.5 * sc) : 1), 'quorum_label');

    // the render box: built from server.py beside it; in front of it, the big card; the queue
    const gk2 = clamp01(K('gpu'));
    let cTop = {}, slabAt = null, stackTop = null;
    if (box > 0) {
      const cRise = boxing ? HOLO_BUILD.rises(csch, cs.routes, r => CGROUP[r.tool], taub, .3 * sb) : Object.fromEntries(Object.keys(CBAYS).map(k2 => [k2, 1]));
      const cPop = {}; if (boxing) HOLO_BUILD.pops(csch, taub, .22 * sb, .45 * sb).forEach((p, i) => { cPop[cs.routes[i].tool] = p; });
      const litC = K('boxLit', 0, 6), cLitK = {}; D.c.lit.forEach((tool, i) => { const k = clamp01(litC - i); if (k > 0) cLitK[tool] = k; });
      cTop = plateModel(L.model, P, { X: RX, Y: RY, bays: CBAYS, rise: cRise, pop: boxing ? cPop : null, anchor: cAnchor, size: CB, litK: cLitK,
        items: cs.routes.map(r => ({ tool: r.tool, state: cLitK[r.tool] ? 'lit' : 'key' })), ghost: clamp01(taub / (.25 * sb)) * .4 });
      // the queue: three jobs dropping onto GET /queue, one after another
      const qn = K('queue', 0, D.queued.length), qa = cAnchor.get_queue, qsz = .36;
      for (let i = 0; i < D.queued.length; i++) {
        const k = clamp01(qn - i); if (k <= 0) continue;
        const z0 = .22 + CB + .06 + i * (qsz + .05) + (1 - ease(k)) * 1.3;
        stackTop = H.brick(L.model, P, { tool: 'q' + i, anchor: qa, state: 'key' }, { px: P.s, size: qsz, z0, keyOpacity: .9, glow: .75, opacity: Math.min(1, k * 3) }).top;
      }
      slabAt = slab(L.model, P, boxing ? clamp01((taub - CT.t1 * sb) / (.4 * sb)) : 1, gk2);
      label(L.ui, P, RX[0], RY[0], D.c.name, 'the render box', boxing ? clamp01((taub - CT.fold0 * sb) / (.3 * sb)) : 1, 'renderbox_label');
      const ss = D.c.eps.find(e => e.tool === 'system_stats'), gq = D.c.eps.find(e => e.tool === 'get_queue');
      if (gk2 > 0 && slabAt) { const cg = callout2(L.ui, slabAt.frontMid, GPU_AT, ss.m, ss.p, { align: 'left', notes: [D.gpu] }); cg.setAttribute('opacity', gk2.toFixed(3)); cg.dataset.rect = 'gpu'; }
      if (qn > 0 && stackTop) { const cg = callout2(L.ui, stackTop, QUEUE_AT, gq.m, gq.p, { align: 'right', notes: [`${D.queued.length} queued`] }); cg.setAttribute('opacity', clamp01(qn).toFixed(3)); cg.dataset.rect = 'queue'; }
    }

    // what he read the disputes from, and the two deadlines splitting (gone once the frame opens out)
    const dk = K('dispute', 0, D.disputes.length), fade = 1 - clamp01(pk * 2.2);
    if (dk > 0 && fade > 0 && qTop.state) {
      const sv = D.q.eps.find(e => e.tool === 'state'), dg = el('g', { opacity: fade.toFixed(3), filter: d.txt }, L.ui);
      const cg = callout2(dg, qTop.state, [DISP.x + 12, DISP.y], sv.m, sv.p, { align: 'left' }); cg.setAttribute('opacity', clamp01(dk / .3).toFixed(3)); cg.dataset.rect = 'state';
      let y = DISP.y + 66;
      D.disputes.forEach((c, i) => { y += dispute(dg, DISP.x, y, DISP.w, c, clamp01(dk - i), 'dispute' + i) + 44; });
    }

    // the listings, hanging off the CLI, and the flights out of them
    const py = at[1] + 10 + 2 * TYPE.lh + PANE.below, rowsQ = Math.max(6, Math.floor((PANE.bottom - py) / PANE.lh));
    const toQ = i => { const a = qAnchor[qs.routes[i].tool]; return P(a[0], a[1], .22 + QB); }, toC = i => { const a = cAnchor[cs.routes[i].tool]; return P(a[0], a[1], .22 + CB); };
    if (building) {
      const pn = HOLO_BUILD.pane(L.ui, d, { sys: qs, sch: qsch, tt: tau, x: at[0] + PANE.dx, y: py, w: PANE.w, rows: rowsQ, lh: PANE.lh, fs: TYPE.line,
        k: clamp01((tau - .05 * sc) / (.3 * sc)), fold: clamp01((tau - QT.fold0 * sc) / ((QT.fold1 - QT.fold0) * sc)), name: 'q' });
      pn.g.dataset.rect = 'code';
      HOLO_BUILD.flights(L.fly, d, { sys: qs, sch: qsch, tt: tau, from: i => pn.rowAt(i), to: toQ, fs: TYPE.line });
    }
    if (boxing) {
      const pyb = at[1] + 10 + 3 * TYPE.lh + 30, pn = HOLO_BUILD.pane(L.ui, d, { sys: cs, sch: csch, tt: taub, x: at[0] + PANE.dx, y: pyb, w: PANE.w, rows: 5, lh: PANE.lh, fs: TYPE.line,
        k: clamp01((taub - .3 * sb) / (.25 * sb)), fold: clamp01((taub - CT.fold0 * sb) / ((CT.fold1 - CT.fold0) * sb)), name: 'c' });
      pn.g.dataset.rect = 'code';
      HOLO_BUILD.flights(L.fly, d, { sys: cs, sch: csch, tt: taub, from: i => pn.rowAt(i), to: toC, fs: TYPE.line, labels: .32, ceil: 200 });
    }

    // Synapse, hanging off the bell; for the render box the terminal scrolls on: Quorum's three lines go up and out
    const scroll = ease(box * 5), qDone = !building || HOLO_BUILD.landedN(qsch, tau) >= qs.routes.length;
    const nq = HOLO_BUILD.liftedN(qsch, tau), qf = qs.files[HOLO_BUILD.fileAtT(qsch, Math.min(tau, qsch.end - 1e-3))].name;
    const rows = [{ t: `$ synapse build --auto --local`, kind: 'cmd', tail: D.q.repo, k: 1 - scroll },
      !qDone ? { t: `reading ${D.q.repo}/${qf}, ${nq} endpoint${nq === 1 ? '' : 's'} so far`, kind: 'out', k: 1 - scroll }
        : { t: `Extracted ${D.q.found} endpoints in ${D.q.time}`, kind: 'ok', k: (building ? clamp01((tau - qsch.last) / .2) : 1) * (1 - scroll) },
      { t: `MCP server ready: ${D.q.lit.length} tools${D.q.readOnly ? ', all read-only' : ''}`, kind: 'ok', k: (building ? 0 : K('ready')) * (1 - scroll) }];
    if (box > 0) {
      const cDone = !boxing || HOLO_BUILD.landedN(csch, taub) >= cs.routes.length, nc = HOLO_BUILD.liftedN(csch, taub);
      rows.push({ t: `$ synapse build --auto --local`, kind: 'cmd', tail: D.c.repo, k: scroll });
      rows.push(!cDone ? { t: `reading ${D.c.repo}/${cs.files[0].name}, ${nc} endpoint${nc === 1 ? '' : 's'} so far`, kind: 'out', k: scroll }
        : { t: `Extracted ${D.c.found} endpoints in ${D.c.time}`, kind: 'ok', k: boxing ? clamp01((taub - csch.last) / .15) : 1 });
      rows.push({ t: `MCP server ready: ${D.c.lit.length} tools${D.c.readOnly ? ', all read-only' : ''}`, kind: 'ok', k: boxing ? 0 : K('boxReady') });
    }
    const cg0 = el('g', { filter: d.txt }, L.ui);
    head(cg0, st, rows, { working: building || boxing ? 1 : 0, shift: -3 * TYPE.lh * scroll });
    clock(L.ui, w, `${S.lisbon.when}  ${st.clock || S.lisbon.time}`);

    // his words: the first line (and "sir" struck, "Theo" written in), then the render box's in its place
    const wg = el('g', { filter: d.txt }, L.ui);
    const s2 = K('say2K'), s1 = K('sayK') * (1 - clamp01(s2 * 16));
    if (s1 > 0) {
      const r = H.saysW(wg, 120, 920, D.say.quorum, { fs: 44, lh: 58, maxW: 1240, k: K('sayK'), breakAfter: ['in dispute.'] });
      if (s1 < 1) r.g.setAttribute('opacity', s1.toFixed(3));
      const sir = r.words.find(x2 => /^sir\b/.test(x2.w)), sk = clamp01(K('strike')), tk = clamp01(K('theo'));
      if (sir && sk > 0) {
        const sw = sir.w.replace(/[^a-z]/gi, '') === sir.w ? sir.width : sir.width * 3 / sir.w.length;
        el('line', { x1: sir.x - 3, y1: sir.y - sir.fs * .3, x2: sir.x - 3 + (sw + 6) * ease(sk), y2: sir.y - sir.fs * .3, stroke: C.amber, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, r.g);
        el('rect', { x: sir.x - 4, y: sir.y - sir.fs * .8, width: sw + 8, height: sir.fs, fill: 'none', 'data-rect': 'sir' }, r.g);
        if (tk > 0) {
          const word = D.say.theo.replace(/[^A-Za-z]/g, ''), nch = tk * word.length, whole = Math.floor(nch);
          const tg = el('g', { 'data-rect': 'theo' }, r.g), tx = sir.x + sw / 2, ty = sir.y - sir.fs * 1.02, fa = { 'font-family': FONT.theo, 'font-size': 36, 'font-weight': 400, fill: C.amber };
          const t1 = text(tg, tx, ty, word, Object.assign({ opacity: 0 }, fa)), wFull = t1.getComputedTextLength(); t1.remove();
          const shown = word.slice(0, Math.ceil(nch)), t2 = text(tg, tx - wFull / 2, ty, shown.slice(0, whole), fa);
          if (whole < shown.length) text(tg, tx - wFull / 2 + (whole ? t2.getComputedTextLength() : 0), ty, shown[whole], Object.assign({ opacity: (nch - whole).toFixed(3) }, fa));
        }
      }
    }
    if (s2 > 0) H.saysW(wg, 120, 920, D.say.comfy, { fs: 44, lh: 58, maxW: 1240, k: s2, rect: 'say2', breakAfter: ['endpoints.'] });
    L.done();
  }
  /* Lisbon's two builds laid out in time (as handoverTimeline): Quorum's at buildSecs, the render box's at boxSecs */
  function lisbonTimeline(buildSecs, boxSecs) {
    const D = LXD || (LXD = lisbonData()), r3 = x => +x.toFixed(3);
    const one = (key, P2, T) => { const s2 = T / P2.T, sys = HOLO_BUILD.system(key, (m, p) => D[key === 'quorum' ? 'q' : 'c'].byKey[`${m} ${p}`]);
      const sch = HOLO_BUILD.schedule(sys, { t0: P2.t0 * s2, t1: P2.t1 * s2, fly: P2.fly * s2, dwell: P2.dwell, skim: P2.skim, head: P2.head });
      return { secs: T, files: sys.files.map((f, i) => ({ file: f.name, at: r3(sch.files[i].t) })),
        routes: sys.routes.map((r, i) => ({ tool: r.tool, route: `${r.m} ${r.p}`, lift: r3(sch.routes[i].lift), land: r3(sch.routes[i].land) })), extracted: r3(sch.last) }; };
    return { quorum: one('quorum', QT, buildSecs || QT.T), renderbox: one('comfyui', CT, boxSecs || CT.T) };
  }

  window.THEO_SCENES = { handover, handoverTimeline, lisbon, lisbonTimeline, lisbonData, handoverWide, handoverTall, buildTall, quorumTall, PATHS, SIX };
})();
