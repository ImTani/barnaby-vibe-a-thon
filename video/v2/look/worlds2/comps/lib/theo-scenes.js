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
  const ORIGIN = [80, 72];                               // the origin bell's default centre (comp px); the CLI hangs off it

  /* the CLI block hanging off the origin bell */
  function head(svg, st, rows, o = {}) {
    const at = Array.isArray(st.origin) ? st.origin : ORIGIN;
    const ring = st.working != null ? st.working : o.working;
    H.origin(svg, at[0], at[1], { size: 30, ring, spin: (st.t || 0) * .8 });
    H.cli(svg, at[0] + 40, at[1] + 8, rows, { lh: 30 });
  }
  function clock(svg, w, str) {
    const t = text(svg, w - 64, 80, str, { fill: C.mute, 'font-family': FONT.mono, 'font-size': 16, 'text-anchor': 'end' });
    t.dataset.rect = 'clock';
  }
  /* an invisible outline of where something will be, for rects() (the engine frames on it before it's built) */
  function extent(svg, P, poly, z, name) {
    const pts = [...poly.map(p => P(p[0], p[1], 0)), ...poly.map(p => P(p[0], p[1], z))];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    el('rect', { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys), fill: 'none', 'data-rect': name }, svg);
  }

  /* ---------------------------------------------------------------- Thursday ------------------------------------- */
  /* the six he took (building.js: the ones open from the start), in the order they light: front to back */
  const SIX = W.state('handover').filter(a => a.state === 'lit').sort((a, b) => a.anchor[0] - b.anchor[0] || a.anchor[1] - b.anchor[1]).map(a => a.tool);
  const BX0 = -0.6, BX1 = 20 + 0.8 + 0.3;               // the plane's travel: in front of the shop to past the back wall's rise
  const PLACE = {   // label positions: outside the model's silhouette, every leader short, none crossing
    search:     [528, 334, 'right'],
    mechanics:  [760, 262, 'right'],
    parts_low:  [1400, 196, 'left'],
    open_jobs:  [806, 712, 'right'],
    jobs_due:   [884, 712, 'left'],
    job_detail: [1236, 606, 'left'],
  };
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

    const px = 56, P = T0.projection({ cx: 930, cy: 452, s: px, yaw: -0.36, pitch: 0.6 });
    const bx = building ? lerp(BX0, BX1, b) : null, popM = (BX1 - BX0) * .1 / (st.buildSecs || 2);
    extent(svg, P, [[0, 0], [20, 0], [20, 9], [0, 9]], H.WALL_H, 'model');

    // what has turned up so far, and where Synapse is in the code
    const all = W.state('handover').filter(a => a.state !== 'planned');
    const n = building ? all.filter(a => a.anchor[0] < bx).length : found;
    const firstX = Math.min(...all.map(a => a.anchor[0]));

    // the model: everything a quiet outline until it's counted; the six turn white one by one
    const nLit = K('lit', 0, SIX.length), litK = {};
    SIX.forEach((tool, i) => { const k = clamp01(nLit - i); if (k > 0) litK[tool] = k; });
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

    // the six, each named once where it lives
    SIX.forEach((tool, i) => {
      const k = clamp01(nLit - i); if (k <= 0 || !m.pos[tool]) return;
      const [x, y, al] = PLACE[tool], [mth, path] = PATHS[tool];
      const cg = H.callout(svg, m.pos[tool], [x, y], mth, path, { fs: 19, align: al });
      if (k < 1) cg.setAttribute('opacity', k.toFixed(3));
      cg.dataset.rect = 'six_' + tool;
    });
    // the count line: under the model, right-aligned so it always fits
    const kc = clamp01(K('counts'));
    if (kc > 0) { const cg = H.counts(svg, w - 64, 790, [['lit', `${exposed} taken, read-only`], ['key', `${needKey} need a key`], ['shut', `${shut} kept shut (${shutWhat})`]], { fs: 17, gap: 28, align: 'right', maxW: w - 128 - 900 }); if (kc < 1) cg.setAttribute('opacity', kc.toFixed(3)); }

    // the words: his as he says them, then Barnaby's in their place
    const sayK = K('sayK');
    if (sayK > 0) H.saysW(svg, 120, 892, Sh.barnaby, { fs: 46, lh: 60, maxW: 1240, k: sayK, breakAfter: ['the six'] });
    else H.heardW(svg, 120, 900, 'THEO', Sh.theo, { fs: 27, indent: 96, maxW: 1240, k: K('heardK'), breakAfter: ['system.'] });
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
  const GPU_AT = [1600, 668], QUEUE_AT = [1440, 150];          // callout labels (comp px, framing pull = 1)
  const SLAB = { x: [RX0 + 0.3, RX0 + 7.3], y: [RY[1] + 0.55, RY[1] + 1.3], z: [0, 0.3] };   // the big card, in front of the box

  /* a plate with a low rim, built behind the plane like the shop's walls */
  function plate(g, P, X2, Y2, bx) {
    const fx = bx == null ? X2[1] : Math.min(X2[1], bx); if (fx <= X2[0]) return;
    el('polygon', { points: P.pts([[X2[0], Y2[0]], [fx, Y2[0]], [fx, Y2[1]], [X2[0], Y2[1]]]), fill: 'rgba(240,164,88,.07)' }, g);
    const st = { col: C.amberLine, sw: 1.4, fill: 'rgba(240,164,88,.05)' };
    [[[X2[0], Y2[0]], [X2[1], Y2[0]]], [[X2[1], Y2[0]], [X2[1], Y2[1]]], [[X2[0], Y2[1]], [X2[1], Y2[1]]], [[X2[0], Y2[0]], [X2[0], Y2[1]]]]
      .forEach(([a, bq]) => H.wallBuilt(g, P, a, bq, RIM, bx, st));
  }
  /* the big card: a slab in front of the render box, built behind the plane like the rest (bx); lit = white faces with
     bloom -> its front face's middle (for the callout) */
  function slab(g, P, bx, lit, bloom) {
    const [x0, xe] = SLAB.x, x1 = bx == null ? xe : Math.min(xe, bx), [y0, y1] = SLAB.y, [z0, z1] = SLAB.z;
    if (x1 <= x0) return null;
    const sg = el('g', { 'data-rect': 'card' }, g);
    const v = { a: [x0, y0, z0], b: [x1, y0, z0], c: [x1, y1, z0], d: [x0, y1, z0], e: [x0, y0, z1], f: [x1, y0, z1], g: [x1, y1, z1], h: [x0, y1, z1] };
    const pt = q => P(...v[q]), faces = [{ n: [0, 0, 1], p: 'efgh' }, { n: [1, 0, 0], p: 'bcgf' }, { n: [0, 1, 0], p: 'cdhg' }, { n: [0, -1, 0], p: 'abfe' }, { n: [-1, 0, 0], p: 'daeh' }].filter(f => P.faceVisible(...f.n));
    if (lit > 0) {
      const c = P((x0 + x1) / 2, (y0 + y1) / 2, z1);
      if (bloom) el('ellipse', { cx: c[0], cy: c[1] + 6, rx: 230, ry: 34, fill: C.white, opacity: (.2 * lit).toFixed(3), filter: bloom }, sg);
      faces.forEach(f => el('polygon', { points: f.p.split('').map(q => pt(q).map(nn => nn.toFixed(1)).join(',')).join(' '), fill: C.white, 'fill-opacity': ((f.n[2] ? .5 : f.n[0] ? .8 : .62) * lit).toFixed(3), stroke: 'none' }, sg));
    }
    ['ab', 'bc', 'cd', 'da', 'ef', 'fg', 'gh', 'he', 'ae', 'bf', 'cg', 'dh'].forEach(e => { const A = pt(e[0]), Bq = pt(e[1]);
      el('line', { x1: A[0], y1: A[1], x2: Bq[0], y2: Bq[1], stroke: lit > 0 ? C.amber : C.amberLine, 'stroke-width': 1.2 + .6 * lit, opacity: lit > 0 ? 1 : .7 }, sg); });
    return { frontMid: P(x0 + (xe - x0) * .72, y1, z0) };
  }
  /* one pair of disputed deadlines, splitting: k 0..1 (the slab lands whole, then cracks and the halves part) */
  function dispute(svg, x, y, wdt, c, k, name) {
    if (k <= 0) return;
    const g = el('g', { opacity: clamp01(k / .3).toFixed(3) }, svg), e = ease((k - .3) / .7), gap = 34 * e, hw = (wdt - gap) / 2, hh = 92;
    text(g, x, y, c.what, { 'font-family': FONT.theo, 'font-size': 17, 'font-weight': 600, fill: C.whiteDim });
    // whole, before it cracks: one deadline, the first source's date; then the second date splits off beside it
    if (e <= 0) el('rect', { x, y: y + 14, width: wdt, height: hh, rx: 4, fill: 'rgba(255,90,60,.07)', stroke: 'rgba(255,90,60,.62)', 'stroke-width': 1.3 }, g);
    [[c.a, x], [c.b, x + hw + gap]].forEach(([[src, date], hx], i) => {
      if (e <= 0 && i) return;
      const dx = (i ? 1 : -1) * 10 * e;
      const hg = el('g', { transform: `translate(${dx.toFixed(1)},0)` }, g);
      if (e > 0) el('rect', { x: hx, y: y + 14, width: hw, height: hh, rx: 4, fill: 'rgba(255,90,60,.07)', stroke: 'rgba(255,90,60,.62)', 'stroke-width': 1.3 }, hg);
      const tg = el('g', i ? { opacity: e.toFixed(3) } : {}, hg);
      text(tg, hx + 18, y + 56, date, { 'font-family': FONT.theo, 'font-size': 27, 'font-weight': 700, fill: C.white });
      text(tg, hx + 18, y + 86, src, { 'font-family': FONT.theo, 'font-size': 15, fill: '#B9AB96' });
    });
    if (e > 0) text(g, x + wdt / 2, y + 66, '≠', { 'font-family': FONT.theo, 'font-size': 26, 'font-weight': 700, fill: C.accent, 'text-anchor': 'middle', opacity: e.toFixed(3) });
    g.dataset.rect = name;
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
    const pk = ease(K('pull')), sc = lerp(92, 84, pk);
    const P = T0.projection({ cx: lerp(820, 960, pk), cy: lerp(440, 500, pk), s: sc, yaw: -0.36, pitch: 0.6, ox: lerp(3.6, 8.7, pk), oy: lerp(2.1, 2.6, pk) });
    extent(svg, P, [[QX[0], QY[0]], [QX[1], QY[0]], [QX[1], QY[1]], [QX[0], QY[1]]], 1, 'quorum');
    extent(svg, P, [[RX[0], RY[0]], [RX[1], RY[0]], [RX[1], RY[1]], [RX[0], RY[1]]], 1, 'renderbox');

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
    label(svg, P, QX[0], QY[1], D.q.name, 'the crew’s memory', clamp01(b * 3), 'quorum_label');

    // the render box: assembles beside it, 28 (the real scan), the six he can use lit; in front of it, the big card
    const rx0 = RX[0] - .6, rx1 = RX[1] + .8 + .3, rbx = box >= 1 ? null : lerp(rx0, rx1, box), rPop = (rx1 - rx0) * .1 / (st.boxSecs || 1.2);
    let slabAt = null;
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
      slabAt = slab(mg, P, rbx, gk, d.bloom);
      if (boxing) H.scan(svg, P, rbx, { y0: RY[0] - .5, y1: SLAB.y[1] + .4, z1: 1.7, opacity: Math.min(clamp01((rbx - rx0) / .4), clamp01((rx1 - .1 - rbx) / .5)) });
      label(svg, P, RX[0], RY[1], D.c.name, 'the render box', clamp01(box * 3), 'renderbox_label');
      // what he read for his answer: the card (GET /system_stats) and the queue (GET /queue)
      const ss = D.c.eps.find(e => e.tool === 'system_stats'), gq = D.c.eps.find(e => e.tool === 'get_queue');
      if (gk > 0 && slabAt) { const cg = H.callout(svg, slabAt.frontMid, [GPU_AT[0], GPU_AT[1]], ss.m, ss.p, { fs: 20, align: 'left', note: D.gpu, noteFill: C.white }); cg.setAttribute('opacity', gk.toFixed(3)); cg.dataset.rect = 'gpu'; }
      if (qn > 0 && stackTop) {
        const k = clamp01(qn), cg = H.callout(svg, stackTop, QUEUE_AT, gq.m, gq.p, { fs: 20, align: 'right', note: `${D.queued.length} queued`, noteFill: C.white });
        text(cg, QUEUE_AT[0], QUEUE_AT[1] + 20 * 1.35 + 24, D.queued.join(', '), { 'font-family': FONT.mono, 'font-size': 14, fill: C.mute, 'text-anchor': 'end' });
        cg.setAttribute('opacity', k.toFixed(3)); cg.dataset.rect = 'queue';
      }
    }

    // what he read the disputes from, and the two pairs splitting (gone once the frame opens out)
    const dk = K('dispute', 0, D.disputes.length), fade = 1 - clamp01(pk * 2.2);
    if (dk > 0 && fade > 0 && qTop.state) {
      const sv = D.q.eps.find(e => e.tool === 'state'), dg = el('g', { opacity: fade.toFixed(3) }, svg);
      const cg = H.callout(dg, qTop.state, [1250, 372], sv.m, sv.p, { fs: 20, align: 'left' }); cg.setAttribute('opacity', clamp01(dk / .3).toFixed(3)); cg.dataset.rect = 'state';
      D.disputes.forEach((c, i) => dispute(dg, 1250, 420 + i * 150, 560, c, clamp01(dk - i), 'dispute' + i));
    }

    // Synapse, twice, hanging off the bell
    const rows = [{ t: `$ synapse build --auto --local`, kind: 'cmd', tail: D.q.repo, dim: clamp01(box * 4) }];
    const nq = building ? D.q.eps.filter(e => QPOS[e.tool][0] < qbx).length : D.q.found;
    rows.push(building ? { t: `reading ${D.q.repo}, ${nq} endpoint${nq === 1 ? '' : 's'} so far`, kind: 'out', dim: clamp01(box * 4) }
      : { t: `Extracted ${D.q.found} endpoints in ${D.q.time}`, kind: 'ok', dim: clamp01(box * 4) });
    rows.push({ t: `MCP server ready: ${D.q.lit.length} tools${D.q.readOnly ? ', all read-only' : ''}`, kind: 'ok', k: building ? 0 : K('ready'), dim: clamp01(box * 4) });
    if (box > 0) {
      const nc = boxing ? D.c.eps.filter((e, i) => rbPos(i)[0] < rbx).length : D.c.found;
      rows.push({ t: `$ synapse build --auto --local`, kind: 'cmd', tail: D.c.repo });
      rows.push(boxing ? { t: `reading ${D.c.repo}, ${nc} endpoint${nc === 1 ? '' : 's'} so far`, kind: 'out' } : { t: `Extracted ${D.c.found} endpoints in ${D.c.time}`, kind: 'ok' });
      rows.push({ t: `MCP server ready: ${D.c.lit.length} tools${D.c.readOnly ? ', all read-only' : ''}`, kind: 'ok', k: boxing ? 0 : K('boxReady') });
    }
    head(svg, st, rows, { working: building || boxing ? 1 : 0 });
    clock(svg, w, `${S.lisbon.when}  ${st.clock || S.lisbon.time}`);

    // his words: the first line (and "sir" struck, "Theo" written in), then the render box's in its place
    const s2 = K('say2K'), s1 = K('sayK') * (1 - clamp01(s2 * 8));
    if (s1 > 0) {
      const r = H.saysW(svg, 120, 908, D.say.quorum, { fs: 44, lh: 58, maxW: 1240, k: K('sayK'), breakAfter: ['in dispute.'] });
      if (s1 < 1) r.g.setAttribute('opacity', s1.toFixed(3));
      const sir = r.words.find(x2 => /^sir\b/.test(x2.w)), sk = clamp01(K('strike')), tk = clamp01(K('theo'));
      if (sir && sk > 0) {
        const sw = sir.w.replace(/[^a-z]/gi, '') === sir.w ? sir.width : sir.width * 3 / sir.w.length;
        el('line', { x1: sir.x - 3, y1: sir.y - sir.fs * .3, x2: sir.x - 3 + (sw + 6) * ease(sk), y2: sir.y - sir.fs * .3, stroke: C.amber, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, r.g);
        el('rect', { x: sir.x - 4, y: sir.y - sir.fs * .8, width: sw + 8, height: sir.fs, fill: 'none', 'data-rect': 'sir' }, r.g);
        if (tk > 0) {
          const word = D.say.theo.replace(/[^A-Za-z]/g, ''), nch = tk * word.length, full = Math.floor(nch);
          const tg = el('g', { 'data-rect': 'theo' }, r.g), tx = sir.x + sw / 2, ty = sir.y - sir.fs * 1.02;
          const t1 = text(tg, tx, ty, word, { 'font-family': FONT.theo, 'font-size': 34, 'font-weight': 400, fill: C.amber, 'text-anchor': 'middle', opacity: 0 });
          const wFull = t1.getComputedTextLength(); t1.remove();
          const shown = word.slice(0, Math.ceil(nch));
          const t2 = text(tg, tx - wFull / 2, ty, shown.slice(0, full), { 'font-family': FONT.theo, 'font-size': 34, 'font-weight': 400, fill: C.amber });
          if (full < shown.length) { const a = nch - full; text(tg, tx - wFull / 2 + (full ? t2.getComputedTextLength() : 0), ty, shown[full], { 'font-family': FONT.theo, 'font-size': 34, 'font-weight': 400, fill: C.amber, opacity: a.toFixed(3) }); }
        }
      }
    }
    if (s2 > 0) H.saysW(svg, 120, 908, D.say.comfy, { fs: 44, lh: 58, maxW: 1240, k: s2, rect: 'say2', breakAfter: ['endpoints.'] });
  }
  /* a plate's name, at its front-left corner: the name in white, what it is in the mute */
  function label(svg, P, x, y, name, what, k, rect) {
    if (k <= 0) return;
    const p = P(x, y, -0.3), g = el('g', { opacity: k.toFixed(3), 'font-family': FONT.mono }, svg);
    const t = text(g, p[0] - 6, p[1] + 34, name, { 'font-size': 18, 'font-weight': 600, fill: C.white, 'text-anchor': 'end' });
    text(g, p[0] - 6, p[1] + 56, what, { 'font-size': 15, fill: C.mute, 'text-anchor': 'end' });
    g.dataset.rect = rect;
  }

  window.THEO_SCENES = { handover, lisbon, lisbonData, handoverWide, handoverTall, buildTall, quorumTall, PATHS, SIX };
})();
