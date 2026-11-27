/* Theo's frames, built from HOLO2 (theo.js). Each scene is a pure function of its inputs.
   v4 (film v4, the fix plan's rules 15 and 17: Theo's world speaks in CLI lines with the run's figures; it BUILDS):
   handover(svg, st)        Thursday 19 Nov 21:47, the whole visit to his world: the build behind the scan plane, the
                            held reading beat, the 23 counted in one sweep, the six lit with their GET callouts, the
                            MCP line, the count line, his line and Barnaby's. comps/theo-handover.html documents st.
   lisbon(svg, st)          Tue 24 Nov 09:41, Lisbon: the crew's memory (Quorum, 13) built the same way, the two
                            disputed deadlines splitting, "sir" struck and "Theo" written in, then the render box
                            (ComfyUI, 28) assembling beside it, the big card, the queue. comps/theo-lisbon-holo.html.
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
  const BX0 = -0.6, BX1 = 20 + 0.8 + 0.3;               // the plane's travel: in front of the shop to past the back wall's rise
  const VIEW = { cx: 880, cy: 520, s: 64 };             // the shop fills about three quarters of the width
  const COL = { x: 1290, y: 652, lh: 40 };              // the survey column: bottom right, under the model's front edge
  const FLY = 1.2;                                      // a row's slide into the column, in units of `lit`
  const litAt = i => i * (SIX.length - FLY) / (SIX.length - 1);   // where on lit 0..6 brick i starts to light
  /* the file Synapse is reading when n endpoints have turned up (the real modules, in order, with the routes each one
     holds: theo-shared.js FILES, checked on disk); before the first route, the three without routes by the plane's x */
  function fileAt(n, bx, firstX) {
    const F = T0.FILES, routes = F.filter(f => f[1] > 0), none = F.filter(f => !f[1]);
    if (n <= 0) return none[Math.min(none.length - 1, Math.floor(clamp01((bx - BX0) / (firstX - BX0)) * none.length))][0];
    let c = 0; for (const [f, k] of routes) { c += k; if (n <= c) return f; }
    return routes[routes.length - 1][0];
  }

  /* st (comps/theo-handover.html has the full list): build, buildSecs, heardK, sweep, lit, ready, counts, sayK, working,
     t, clock, origin */
  function handover(svg, st) {
    const w = 1920, h = 1080, d = H.defs(svg), Sh = S.handover, sy = Sh.synapse, run = R(), K = keyer(st);
    st = st || {};
    const b = clamp01(K('build', 1)), building = b < 1;
    const found = run ? run.survey.discovered : sy.found, exposed = run ? run.survey.exposed : sy.exposed;
    const shut = run ? run.survey.keptShut : sy.denied, shutWhat = run ? run.survey.keptShutWhat : sy.keptShut;
    const needKey = run ? run.survey.needKey : found - exposed - shut, took = run ? run.survey.time : secs(sy.seconds);
    if (T0.FILES.reduce((a, f) => a + f[1], 0) !== found) console.warn('theo-scenes: the files\' routes do not add up to', found);
    if (SIX.length !== exposed) console.warn('theo-scenes: building.js has', SIX.length, 'open from the start; the run took', exposed);

    el('rect', { x: 0, y: 0, width: w, height: h, fill: C.ground }, svg);
    el('rect', { x: 0, y: 0, width: w * .6, height: h, fill: d.lamp, opacity: ease(b * 1.4).toFixed(3) }, svg);

    const px = VIEW.s, P = T0.projection({ cx: VIEW.cx, cy: VIEW.cy, s: px, yaw: -0.36, pitch: 0.6 });
    const bx = building ? lerp(BX0, BX1, b) : null, popM = (BX1 - BX0) * .1 / (st.buildSecs || 2);
    extent(svg, P, [[0, 0], [20, 0], [20, 9], [0, 9]], H.WALL_H, 'model');

    // what has turned up so far, and where Synapse is in the code
    const all = W.state('handover').filter(a => a.state !== 'planned');
    const n = building ? all.filter(a => a.anchor[0] < bx).length : found;
    const firstX = Math.min(...all.map(a => a.anchor[0]));

    // the model: everything a quiet outline until it's counted; the six turn white one by one
    const nLit = K('lit', 0, SIX.length), litK = {};
    SIX.forEach((tool, i) => { const k = clamp01((nLit - litAt(i)) / .5); if (k > 0) litK[tool] = k; });
    const sw = K('sweep'), wave = sw <= 0 ? null : sw >= 1 ? 99 : lerp(-1.5, 21.5, sw);
    const m = H.model(svg, { P, px, moment: 'handover', fidelity: 'modest', built: false, defs: d, keyOpacity: .62,
      allFound: true, bx, popM, litK, wave, shutK: K('counts') });
    if (building) H.scan(svg, P, bx, { opacity: Math.min(clamp01((bx - BX0) / .5), clamp01((BX1 - .1 - bx) / .6)) });

    // what Synapse says, hanging off the bell (the one mark): the command, its progress, then what it made
    const rows = [{ t: `$ ${sy.cmd}`, kind: 'cmd' }];
    if (building) rows.push({ t: `reading ${sy.repo}\\${fileAt(n, bx, firstX)}, ${n} endpoint${n === 1 ? '' : 's'} so far`, kind: 'out' });
    else rows.push({ t: `Extracted ${found} endpoints in ${took}`, kind: 'ok' });
    rows.push({ t: `MCP server ready: ${exposed} tools, all read-only`, kind: 'ok', k: building ? 0 : K('ready') });
    head(svg, st, rows, { working: building ? 1 : 0 });
    clock(svg, w, `${Sh.when}  ${st.clock || Sh.time}`);

    // the survey, a tidy column: "6 taken, read-only", each of the six sliding into its row as its brick lights (no
    // leaders across the model), then what needs a key and what stays shut
    const col = el('g', { 'font-family': FONT.mono }, svg);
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
      const cg = el('g', { opacity: kc.toFixed(3) }, col), y0 = COL.y + (SIX.length + 1) * COL.lh + 18;
      markAt(cg, COL.x, y0, 'key', TYPE.count); text(cg, COL.x + 30, y0, `${needKey} need a key`, { fill: C.amber, 'font-size': TYPE.count });
      markAt(cg, COL.x, y0 + COL.lh, 'shut', TYPE.count); text(cg, COL.x + 30, y0 + COL.lh, `${shut} kept shut (${shutWhat})`, { fill: C.amber, 'font-size': TYPE.count });
      cg.dataset.rect = 'counts';
    }
    col.dataset.rect = 'survey';

    // the words: his as he says them, then Barnaby's in their place
    const sayK = K('sayK');
    if (sayK > 0) H.saysW(svg, 120, 900, Sh.barnaby, { fs: 46, lh: 60, maxW: 1100, k: sayK, breakAfter: ['the six'] });
    else H.heardW(svg, 120, 908, 'THEO', Sh.theo, { fs: 28, indent: 100, maxW: 1100, k: K('heardK'), breakAfter: ['system.'] });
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
      return Object.assign({ eps: r.endpoints, lit: s0.keys.map(k => byKey[k]), readOnly: s0.keys.every(k => k.startsWith('GET ')) }, sys[key] || {}, { found: r.count });
    };
    const q = mk('quorum'), c = mk('comfyui', X.COMFY_STARTER);
    const gpuNote = (X.PLAN.comfy.note.find(nn => /gpu/i.test(nn[1])) || ['', ''])[1], gm = gpuNote.match(/(gpu\d+)\D+?(\d+\s*GB)/);
    const at = LX && LX.preset ? LX.preset('comfy') : { job: 3, queued: 3 };
    const queued = X.JOBS.slice(at.job + 1, at.job + 1 + Math.round(at.queued)).map(j => j.name);
    return { q, c, gpu: gm ? `${gm[1]}, ${gm[2]}` : '', queued, disputes: X.QUORUM.conflicts, say: X.SAY };
  }
  let LXD = null;

  const QX = [0, 7.2], QY = [0, 4.2], RX0 = 9.8, RX = [RX0, RX0 + 7.6], RY = [0, 4.3], RIM = .32;
  const QROWS = [['resolve', 'draft', 'receive'], ['stage', 'get_index', 'ingest_route', 'ask', 'net'], ['phone', 'look', 'inbox', 'events', 'state']];
  const QPOS = {}; QROWS.forEach((row, j) => row.forEach((tool, i) => { QPOS[tool] = [0.85 + i * 1.38 + (row.length === 3 ? 1.38 : 0), 0.75 + j * 1.35]; }));
  const rbPos = i => [RX0 + 0.8 + Math.floor(i / 4) * 1.0, 0.65 + (i % 4) * 1.0];
  const SLAB = { x: [RX0 + 0.3, RX0 + 7.3], y: [RY[1] + 0.55, RY[1] + 1.3], z: [0, 0.3] };   // the big card, in front of the box
  /* the two framings: the crew's memory alone (big, the disputes beside it), and both systems (pull = 1) */
  const LV = { a: { cx: 610, cy: 530, s: 120, ox: 3.6, oy: 2.1 }, b: { cx: 930, cy: 540, s: 88, ox: 8.7, oy: 2.6 } };
  const DISP = { x: 1170, y: 300, w: 690 };             // the disputes, beside the crew's memory (framing a)
  const GPU_AT = [1560, 704], QUEUE_AT = [1466, 190];   // callout labels (comp px, framing b)

  /* a plate with a low rim, built behind the plane like the shop's walls */
  function plate(g, P, X2, Y2, bx) {
    const fx = bx == null ? X2[1] : Math.min(X2[1], bx); if (fx <= X2[0]) return;
    el('polygon', { points: P.pts([[X2[0], Y2[0]], [fx, Y2[0]], [fx, Y2[1]], [X2[0], Y2[1]]]), fill: 'rgba(240,164,88,.07)' }, g);
    const st = { col: C.amberLine, sw: 1.4, fill: 'rgba(240,164,88,.05)' };
    [[[X2[0], Y2[0]], [X2[1], Y2[0]]], [[X2[1], Y2[0]], [X2[1], Y2[1]]], [[X2[0], Y2[1]], [X2[1], Y2[1]]], [[X2[0], Y2[0]], [X2[0], Y2[1]]]]
      .forEach(([a, bq]) => H.wallBuilt(g, P, a, bq, RIM, bx, st));
  }
  /* the big card: a slab in front of the render box, built behind the plane like the rest (bx); lit = white faces with
     bloom -> a point on its front face (for the callout) */
  function slab(g, P, bx, lit, bloom) {
    const [x0, xe] = SLAB.x, x1 = bx == null ? xe : Math.min(xe, bx), [y0, y1] = SLAB.y, [z0, z1] = SLAB.z;
    if (x1 <= x0) return null;
    const sg = el('g', { 'data-rect': 'card' }, g);
    const v = { a: [x0, y0, z0], b: [x1, y0, z0], c: [x1, y1, z0], d: [x0, y1, z0], e: [x0, y0, z1], f: [x1, y0, z1], g: [x1, y1, z1], h: [x0, y1, z1] };
    const pt = q => P(...v[q]), faces = [{ n: [0, 0, 1], p: 'efgh' }, { n: [1, 0, 0], p: 'bcgf' }, { n: [0, 1, 0], p: 'cdhg' }, { n: [0, -1, 0], p: 'abfe' }, { n: [-1, 0, 0], p: 'daeh' }].filter(f => P.faceVisible(...f.n));
    if (lit > 0) {
      const c = P((x0 + x1) / 2, (y0 + y1) / 2, z1);
      if (bloom) el('ellipse', { cx: c[0], cy: c[1] + 6, rx: 250, ry: 36, fill: C.white, opacity: (.2 * lit).toFixed(3), filter: bloom }, sg);
      faces.forEach(f => el('polygon', { points: f.p.split('').map(q => pt(q).map(nn => nn.toFixed(1)).join(',')).join(' '), fill: C.white, 'fill-opacity': ((f.n[2] ? .5 : f.n[0] ? .8 : .62) * lit).toFixed(3), stroke: 'none' }, sg));
    }
    ['ab', 'bc', 'cd', 'da', 'ef', 'fg', 'gh', 'he', 'ae', 'bf', 'cg', 'dh'].forEach(e => { const A = pt(e[0]), Bq = pt(e[1]);
      el('line', { x1: A[0], y1: A[1], x2: Bq[0], y2: Bq[1], stroke: lit > 0 ? C.amber : C.amberLine, 'stroke-width': 1.2 + .6 * lit, opacity: lit > 0 ? 1 : .7 }, sg); });
    return { frontMid: P(x0 + (xe - x0) * .72, y1, z0) };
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

  /* st (comps/theo-lisbon-holo.html has the full list): build, buildSecs, lit, ready, sayK, dispute, strike, theo, pull,
     box, boxSecs, boxLit, boxReady, say2K, gpu, queue, working, t, clock, origin */
  function lisbon(svg, st) {
    const w = 1920, h = 1080, d = H.defs(svg), K = keyer(st), D = LXD || (LXD = lisbonData());
    st = st || {};
    el('rect', { x: 0, y: 0, width: w, height: h, fill: C.ground }, svg);
    const b = clamp01(K('build', 1)), building = b < 1, box = clamp01(K('box')), boxing = box > 0 && box < 1;
    el('rect', { x: 0, y: 0, width: w * .6, height: h, fill: d.lamp, opacity: ease(b * 1.4).toFixed(3) }, svg);

    // the framing: the crew's memory alone, then (pull) both systems, the render box's place beside it
    const pk = ease(K('pull')), sc = lerp(LV.a.s, LV.b.s, pk);
    const P = T0.projection({ cx: lerp(LV.a.cx, LV.b.cx, pk), cy: lerp(LV.a.cy, LV.b.cy, pk), s: sc, yaw: -0.36, pitch: 0.6, ox: lerp(LV.a.ox, LV.b.ox, pk), oy: lerp(LV.a.oy, LV.b.oy, pk) });
    extent(svg, P, [[QX[0], QY[0]], [QX[1], QY[0]], [QX[1], QY[1]], [QX[0], QY[1]]], 1, 'quorum');
    extent(svg, P, [[RX[0], RY[0]], [RX[1], RY[0]], [RX[1], SLAB.y[1]], [RX[0], SLAB.y[1]]], 1, 'renderbox');

    // Quorum: the plate, its 13 (the real scan), the six he took lit
    const qx0 = QX[0] - .6, qx1 = QX[1] + .8 + .3, qbx = building ? lerp(qx0, qx1, b) : null, qPop = (qx1 - qx0) * .1 / (st.buildSecs || 1);
    const mg = el('g', {}, svg);
    plate(mg, P, QX, QY, qbx);
    const litQ = K('lit', 0, 6), qLitK = {}; D.q.lit.forEach((tool, i) => { const k = clamp01(litQ - i); if (k > 0) qLitK[tool] = k; });
    const qItems = D.q.eps.map(e => ({ tool: e.tool, anchor: QPOS[e.tool], state: qLitK[e.tool] ? 'lit' : 'key' })).filter(a => a.anchor)
      .sort((a, c) => P.depth(a.anchor[0], a.anchor[1]) - P.depth(c.anchor[0], c.anchor[1]));
    const qTop = {};
    for (const a of qItems) {
      const pp = H.popAt(qbx, a.anchor[0], qPop); if (pp <= 0) continue;
      qTop[a.tool] = H.brick(mg, P, a, { px: sc, size: .52, bloom: d.bloom, keyOpacity: .62, scale: pp < 1 ? H.popScale(pp) : 1, opacity: pp < 1 ? Math.min(1, pp * 2.5) : 1, fillK: qLitK[a.tool] }).top;
    }
    if (building) H.scan(svg, P, qbx, { y0: QY[0] - .5, y1: QY[1] + .5, z1: 1.7, opacity: Math.min(clamp01((qbx - qx0) / .4), clamp01((qx1 - .1 - qbx) / .5)) });
    label(svg, P, QX[0], QY[0], D.q.name, 'the crew’s memory', clamp01(b * 3), 'quorum_label');

    // the render box: assembles beside it, 28 (the real scan), the six he can use lit; in front of it, the big card
    const rx0 = RX[0] - .6, rx1 = RX[1] + .8 + .3, rbx = box >= 1 ? null : lerp(rx0, rx1, box), rPop = (rx1 - rx0) * .1 / (st.boxSecs || 1.2);
    if (box > 0) {
      const gk = clamp01(K('gpu'));
      plate(mg, P, RX, RY, rbx);
      const litC = K('boxLit', 0, 6), cLitK = {}; D.c.lit.forEach((tool, i) => { const k = clamp01(litC - i); if (k > 0) cLitK[tool] = k; });
      const cItems = D.c.eps.map((e, i) => ({ tool: e.tool, anchor: rbPos(i), state: cLitK[e.tool] ? 'lit' : 'key' }))
        .sort((a, c) => P.depth(a.anchor[0], a.anchor[1]) - P.depth(c.anchor[0], c.anchor[1]));
      for (const a of cItems) {
        const pp = H.popAt(rbx, a.anchor[0], rPop); if (pp <= 0) continue;
        H.brick(mg, P, a, { px: sc, size: .5, bloom: d.bloom, keyOpacity: .62, scale: pp < 1 ? H.popScale(pp) : 1, opacity: pp < 1 ? Math.min(1, pp * 2.5) : 1, fillK: cLitK[a.tool] });
      }
      // the queue: three jobs dropping onto /queue, one after another
      const qn = K('queue', 0, D.queued.length), qa = rbPos(D.c.eps.findIndex(e => e.tool === 'get_queue')), qs = .42;
      let stackTop = null;
      for (let i = 0; i < D.queued.length; i++) {
        const k = clamp01(qn - i); if (k <= 0) continue;
        const z0 = .22 + .5 + .06 + i * (qs + .05) + (1 - ease(k)) * 1.3;
        const cb = H.brick(mg, P, { tool: 'q' + i, anchor: qa, state: 'key' }, { px: sc, size: qs, z0, keyOpacity: .9, glow: .75, opacity: Math.min(1, k * 3) });
        stackTop = cb.top;
      }
      const slabAt = slab(mg, P, rbx, gk, d.bloom);
      if (boxing) H.scan(svg, P, rbx, { y0: RY[0] - .5, y1: SLAB.y[1] + .4, z1: 1.7, opacity: Math.min(clamp01((rbx - rx0) / .4), clamp01((rx1 - .1 - rbx) / .5)) });
      label(svg, P, RX[0], RY[0], D.c.name, 'the render box', clamp01(box * 3), 'renderbox_label');
      // what he read for his answer: the card (GET /system_stats) and the queue (GET /queue)
      const ss = D.c.eps.find(e => e.tool === 'system_stats'), gq = D.c.eps.find(e => e.tool === 'get_queue');
      if (gk > 0 && slabAt) { const cg = callout2(svg, slabAt.frontMid, GPU_AT, ss.m, ss.p, { align: 'left', notes: [D.gpu] }); cg.setAttribute('opacity', gk.toFixed(3)); cg.dataset.rect = 'gpu'; }
      if (qn > 0 && stackTop) { const cg = callout2(svg, stackTop, QUEUE_AT, gq.m, gq.p, { align: 'right', notes: [`${D.queued.length} queued`] }); cg.setAttribute('opacity', clamp01(qn).toFixed(3)); cg.dataset.rect = 'queue'; }
    }

    // what he read the disputes from, and the two deadlines splitting (gone once the frame opens out)
    const dk = K('dispute', 0, D.disputes.length), fade = 1 - clamp01(pk * 2.2);
    if (dk > 0 && fade > 0 && qTop.state) {
      const sv = D.q.eps.find(e => e.tool === 'state'), dg = el('g', { opacity: fade.toFixed(3) }, svg);
      const cg = callout2(dg, qTop.state, [DISP.x + 12, DISP.y], sv.m, sv.p, { align: 'left' }); cg.setAttribute('opacity', clamp01(dk / .3).toFixed(3)); cg.dataset.rect = 'state';
      let y = DISP.y + 66;
      D.disputes.forEach((c, i) => { y += dispute(dg, DISP.x, y, DISP.w, c, clamp01(dk - i), 'dispute' + i) + 44; });
    }

    // Synapse, hanging off the bell; for the render box the terminal scrolls on: Quorum's three lines go up and out
    const scroll = ease(box * 5), nq = building ? D.q.eps.filter(e => QPOS[e.tool][0] < qbx).length : D.q.found;
    const rows = [{ t: `$ synapse build --auto --local`, kind: 'cmd', tail: D.q.repo, k: 1 - scroll },
      building ? { t: `reading ${D.q.repo}, ${nq} endpoint${nq === 1 ? '' : 's'} so far`, kind: 'out', k: 1 - scroll }
        : { t: `Extracted ${D.q.found} endpoints in ${D.q.time}`, kind: 'ok', k: 1 - scroll },
      { t: `MCP server ready: ${D.q.lit.length} tools${D.q.readOnly ? ', all read-only' : ''}`, kind: 'ok', k: (building ? 0 : K('ready')) * (1 - scroll) }];
    if (box > 0) {
      const nc = boxing ? D.c.eps.filter((e, i) => rbPos(i)[0] < rbx).length : D.c.found;
      rows.push({ t: `$ synapse build --auto --local`, kind: 'cmd', tail: D.c.repo, k: scroll });
      rows.push(boxing ? { t: `reading ${D.c.repo}, ${nc} endpoint${nc === 1 ? '' : 's'} so far`, kind: 'out', k: scroll } : { t: `Extracted ${D.c.found} endpoints in ${D.c.time}`, kind: 'ok' });
      rows.push({ t: `MCP server ready: ${D.c.lit.length} tools${D.c.readOnly ? ', all read-only' : ''}`, kind: 'ok', k: boxing ? 0 : K('boxReady') });
    }
    head(svg, st, rows, { working: building || boxing ? 1 : 0, shift: -3 * TYPE.lh * scroll });
    clock(svg, w, `${S.lisbon.when}  ${st.clock || S.lisbon.time}`);

    // his words: the first line (and "sir" struck, "Theo" written in), then the render box's in its place
    const s2 = K('say2K'), s1 = K('sayK') * (1 - clamp01(s2 * 8));
    if (s1 > 0) {
      const r = H.saysW(svg, 120, 920, D.say.quorum, { fs: 44, lh: 58, maxW: 1240, k: K('sayK'), breakAfter: ['in dispute.'] });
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
    if (s2 > 0) H.saysW(svg, 120, 920, D.say.comfy, { fs: 44, lh: 58, maxW: 1240, k: s2, rect: 'say2', breakAfter: ['endpoints.'] });
  }

  window.THEO_SCENES = { handover, lisbon, lisbonData, handoverWide, handoverTall, buildTall, quorumTall, PATHS, SIX };
})();
