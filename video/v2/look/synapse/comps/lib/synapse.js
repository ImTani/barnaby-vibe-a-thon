/* SYNAPSE ON THE PLAN: Synapse is the plan's draughtsman, so its work is recorded the way a drawing records changes.
   - The TITLE BLOCK (bottom right): DRAWN BY Synapse CLI, FROM Theo's code, AS an MCP server, HE CAN USE n of N; a REV
     box with the current letter and the step's name.
   - The REVISIONS table, ruled on top of it: one stamped row per step (REV, CHANGE, BY, TIME, APPROVED). Rows run in
     order, A at the top; the newest always sits directly on the title block, so every step's push-in lands on the
     same spot.
   - On the drawing: a REVISION CLOUD round the part that changed, with its DELTA tag (the current one solid). Earlier
     clouds are taken off, as on a real drawing; their deltas stay where the change is.
   Everything is drawn in the plan's ink on the plan's paper (worlds2 canon: ../../worlds2/comps/lib/martin.js draws
   the plan itself, unchanged). The page sets window.STEP ('ask' | 'unlock' | 'compose' | 'build') before loading this.
   COMP.render(state) is a pure function of state (film: cloud 0..1 drawn on, delta 0..1 popped in, row 0..1 stamped);
   COMP.cams = { close, site }: film cameras [x, y, s] (the source point at the frame centre, zoom s). */
(function () {
  const { el, text, bell, key, FONT, esc } = window.W2, M = window.MARTIN, W = window.WORLDS, SY = W.synapse;
  const INK = M.INK, PAPER = M.PAPER, GOLD = M.GOLD, GOLD_LT = M.GOLD_LT;
  const X0 = 90, Y0 = 286, S = 60, T = (x, y) => [X0 + x * S, Y0 + y * S];
  const room = id => W.ROOMS.find(r => r.id === id);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  /* ---------- the revision cloud: arcs bulging outward along a clockwise outline (px) ---------- */
  function cloudD(poly, chord) {
    const P = poly.concat([poly[0]]), segs = []; let L = 0;
    for (let i = 0; i < poly.length; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push([a, b, l, L]); L += l; }
    const n = Math.max(6, Math.round(L / chord)), step = L / n;
    const at = d => { for (const [a, b, l, s0] of segs) if (d <= s0 + l + 1e-6) { const u = l ? (d - s0) / l : 0; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; } return poly[0]; };
    const pts = []; for (let i = 0; i < n; i++) pts.push(at(i * step));
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 1; i <= n; i++) {
      const p = pts[i % n], q = pts[i - 1], r = Math.hypot(p[0] - q[0], p[1] - q[1]) * .6;
      d += ` A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 ${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    }
    return d;
  }
  function cloud(parent, poly, o = {}) {
    const d = cloudD(poly, o.chord || 30), g = el('g', {}, parent), k = o.k == null ? 1 : clamp(o.k);
    if (k <= 0) return g;
    const dash = k < 1 ? { pathLength: 1000, 'stroke-dasharray': `${(k * 1000).toFixed(1)} 1000` } : {};
    const base = Object.assign({ d, fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, dash);
    el('path', Object.assign({}, base, { stroke: PAPER, 'stroke-width': o.halo || 11 }), g);
    el('path', Object.assign({}, base, { stroke: INK, 'stroke-width': o.w || 4 }), g);
    return g;
  }

  /* ---------- the delta tag: a triangle with the revision letter; solid ink for the current revision ---------- */
  function delta(parent, cx, cy, letter, o = {}) {
    const s = o.size || 46, h = s * .866, k = o.k == null ? 1 : clamp(o.k);
    if (k <= 0) return null;
    const g = el('g', { transform: `translate(${cx},${cy})` + (k < 1 ? ` scale(${k.toFixed(3)})` : '') }, parent);
    const top = -h * 2 / 3, base = h / 3, pts = `0,${top.toFixed(1)} ${(s / 2).toFixed(1)},${base.toFixed(1)} ${(-s / 2).toFixed(1)},${base.toFixed(1)}`;
    if (o.halo !== false) el('polygon', { points: pts, fill: PAPER, stroke: PAPER, 'stroke-width': o.haloW || 9, 'stroke-linejoin': 'round' }, g);
    el('polygon', { points: pts, fill: o.current ? INK : '#fff', stroke: INK, 'stroke-width': o.sw || 3.2, 'stroke-linejoin': 'round' }, g);
    text(g, 0, base - h * .13, letter, { 'text-anchor': 'middle', 'font-family': FONT.martin, 'font-size': (s * .5).toFixed(1), 'font-weight': 700, fill: o.current ? '#fff' : INK });
    return g;
  }

  function nibMark(parent, x, y, k = 1) {
    el('circle', { cx: x, cy: y, r: 11 * k, fill: PAPER, opacity: .9 }, parent);
    el('circle', { cx: x, cy: y, r: 7 * k, fill: INK }, parent);
  }

  /* ---------- the legend (canon shapes and words, ../../worlds2 martin.js) with the survey's counts ---------- */
  function legend(svg, x, y, rows, counts, o = {}) {
    const g = el('g', {}, svg), fs = o.fs || 21, gap = o.gap || 40, lh = o.lh || 44;
    rows.forEach((items, ri) => {
      let cx = x; const yy = y + ri * lh, cy = yy - fs * .32;
      for (const it of items) {
        if (it === 'can') el('circle', { cx: cx + 8, cy, r: 8, fill: INK }, g);
        if (it === 'key') el('circle', { cx: cx + 8, cy, r: 6.8, fill: 'none', stroke: INK, 'stroke-width': 2.4 }, g);
        if (it === 'shut') { el('circle', { cx: cx + 8, cy, r: 6.8, fill: 'none', stroke: INK, 'stroke-width': 2.4 }, g); el('line', { x1: cx + 3, y1: cy + 5, x2: cx + 13, y2: cy - 5, stroke: INK, 'stroke-width': 2.4 }, g); }
        if (it === 'walk') el('line', { x1: cx + 2, y1: cy, x2: cx + 36, y2: cy, stroke: INK, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-dasharray': '0.1 11' }, g);
        if (it === 'given') { el('circle', { cx: cx + 15, cy, r: 15, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }, g); key(g, cx + 15, cy, 21, GOLD, 90); }
        if (it === 'passage') { el('line', { x1: cx + 6, y1: cy, x2: cx + 40, y2: cy, stroke: INK, 'stroke-width': 13, 'stroke-linecap': 'round' }, g); el('line', { x1: cx + 6, y1: cy, x2: cx + 40, y2: cy, stroke: GOLD_LT, 'stroke-width': 2.4, 'stroke-dasharray': '9 7' }, g); }
        if (it === 'new') { const sg = el('g', { transform: `translate(${cx + 26},${cy}) rotate(-6)` }, g); el('rect', { x: -26, y: -13, width: 52, height: 26, rx: 6, fill: '#fff', stroke: '#7A1A41', 'stroke-width': 2 }, sg); text(sg, 0, 6, 'NEW', { 'text-anchor': 'middle', 'font-family': FONT.martin, 'font-size': 16, 'font-weight': 700, fill: '#B0285F' }); }
        if (it === 'barnaby') { el('circle', { cx: cx + 15, cy, r: 15, fill: INK }, g); bell(g, cx + 15, cy + .5, 18, GOLD_LT); }
        if (it === 'rev') {   // a small cloud with its delta
          const poly = [[cx + 6, cy - 10], [cx + 52, cy - 10], [cx + 52, cy + 11], [cx + 6, cy + 11]];
          el('path', { d: cloudD(poly, 12), fill: 'none', stroke: INK, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, g);
          delta(g, cx + 6, cy - 10, '', { size: 18, sw: 2.2, haloW: 6, current: true });
        }
        if (it === 'survey') { el('path', { d: `M${cx + 2},${cy + 8} L${cx + 26},${cy + 8} L${cx + 26},${cy - 8}`, fill: 'none', stroke: INK, 'stroke-width': 3.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g); nibMark(g, cx + 26, cy - 8, .7); }
        const label = { survey: 'Synapse drawing the plan from Theo’s code', can: 'He can do it', key: 'Needs your key', shut: 'Kept shut', walk: 'His walk this morning', given: 'The key you gave him', passage: 'A shortcut he made', new: 'Built today', barnaby: 'Barnaby', rev: 'Redrawn by Synapse' }[it];
        const off = { survey: 44, can: 26, key: 26, shut: 26, walk: 48, given: 40, passage: 52, new: 62, barnaby: 40, rev: 74 }[it];
        const t = text(g, cx + off, yy, label, { 'font-family': FONT.martin, 'font-size': fs, fill: INK });
        let w = t.getComputedTextLength();
        if (counts && counts[it] != null) { const n = text(g, cx + off + w + 9, yy, String(counts[it]), { 'font-family': FONT.martin, 'font-size': fs + 1, 'font-weight': 700, fill: INK }); w += 9 + n.getComputedTextLength(); }
        cx += off + w + gap;
      }
    });
    return g;
  }

  /* ---------- the title block and the revisions table (HTML, ruled in ink) ---------- */
  const triSvg = (letter, current, size = 34) => {
    const s = size, h = s * .866, pad = 4, w = s + pad * 2, hh = h + pad * 2;
    const p = `${w / 2},${pad} ${w - pad},${pad + h} ${pad},${pad + h}`;
    return `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}"><polygon points="${p}" fill="${current ? INK : '#fff'}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>` +
      `<text x="${w / 2}" y="${pad + h - h * .14}" text-anchor="middle" font-family='${FONT.martin}' font-size="${(s * .5).toFixed(1)}" font-weight="700" fill="${current ? '#fff' : INK}">${letter}</text></svg>`;
  };
  const ROW_H = 58;
  function sheet(host, upto, o = {}) {
    const revs = SY.revs.slice(0, upto + 1), cur = revs[upto], c = o.counts || cur, rowK = o.row == null ? 1 : clamp(o.row);
    const canUse = c.open == null ? '' : `${c.open} of ${c.things}` + (c.passages ? `, and ${c.passages} passage${c.passages > 1 ? 's' : ''}` : '');
    const hand = r => r.hand === 'theo' ? FONT.theoHand : FONT.martinHand;
    const row = (r, i) => {
      const isNew = i === upto;
      return `<div class="rr${isNew ? ' new' : ''}">
        <div class="rev">${triSvg(r.rev, isNew)}</div>
        <div class="chg"><span class="l1"><span class="step">${esc(r.step)}</span><span class="kind">${esc(r.kind)}</span></span><b>${esc(r.change)}</b></div>
        <div class="by"><b>Synapse</b><code>${esc(r.flag)}</code></div>
        <div class="time">${r.time.map(t => `<b>${esc(t)}</b>`).join('')}</div>
        <div class="ok"><span class="sig" style="font-family:${hand(r).replace(/"/g, '&quot;')}">${esc(r.who)}</span><span class="when">${esc(r.when)}</span></div>
      </div>`;
    };
    host.innerHTML = `<div class="revs">
        <div class="rh"><div>REV</div><div>CHANGE</div><div>BY</div><div>TIME</div><div>APPROVED</div></div>
        ${revs.map(row).join('')}
      </div>
      <div class="tb">
        <div class="fields">
          <div class="f hero"><label>DRAWN BY</label><b>${esc(SY.title.drawnBy)}</b></div>
          <div class="f"><label>FROM</label><b>${esc(SY.title.from)}</b></div>
          <div class="f"><label>AS</label><b>${esc(SY.title.as)}, ${c.things} things</b></div>
          <div class="f"><label>HE CAN USE</label><b>${canUse}</b></div>
        </div>
        <div class="revbox"><label>REV</label><b style="opacity:${clamp(rowK * 2 - .6).toFixed(2)}">${cur.rev}</b><span style="opacity:${clamp(rowK * 2 - .6).toFixed(2)}">${esc(cur.step)}</span></div>
      </div>`;
    // film: the newest row stamped in (ink lands, a touch large, and settles); the rows above it slide up to make room
    const rows = [...host.querySelectorAll('.rr')], nr = rows[rows.length - 1];
    if (rowK < 1) {
      const e = 1 - Math.pow(1 - clamp(rowK / .55), 3), ink = clamp((rowK - .35) / .4);
      nr.style.height = (ROW_H * e).toFixed(1) + 'px';
      if (e < 1) nr.style.borderBottomWidth = '0';
      [...nr.children].forEach(c => { c.style.opacity = ink.toFixed(3); c.style.transform = `scale(${(1 + .08 * (1 - ink)).toFixed(4)})`; });
    }
    // a long change (two keys) is set a size down rather than run into the next column
    host.querySelectorAll('.chg b').forEach(b => { let f = 21; while (b.scrollWidth > b.parentNode.clientWidth - 6 && f > 16) b.style.fontSize = (--f) + 'px'; });
    return { rows, newest: nr, tb: host.querySelector('.tb') };
  }

  /* ---------- the four steps ---------- */
  const ROUTE = [[7.3, 8.05], [7.0, 6.2], [5.75, 5.6], [5.75, 1.65], [8.3, 1.65], [9.3, 2.2], [9.3, 3.95], [14.3, 3.95], [14.3, 7.25], [18.15, 7.25]];
  const seg = ROUTE.slice(1).map((p, i) => Math.hypot(p[0] - ROUTE[i][0], p[1] - ROUTE[i][1]));
  const AT_DRAWER = seg.slice(0, 4).reduce((a, b) => a + b, 0) / seg.reduce((a, b) => a + b, 0);
  const LABELS = { shop: [0.5, 6.1], office: [6.78, 2.42], reports: [10.08, 1.42], workshop: [7.0, 4.78], stockroom: [15.32, 4.22], goodsin: [15.32, 6.12] };
  const LABELS_BUILT = Object.assign({}, LABELS, { reports: [9.97, 1.08] });
  const PASSAGE = { passage: true, passagePath: [[10.55, 6.22], [6.95, 6.02], [5.05, 4.1]], passageW: 18, passageLabel: [10.95, 6.0], passageLabelSize: 20 };
  /* where each revision's delta sits (px), on its cloud while it's current, and it stays there afterwards. C (two keys,
     scene 5, no frame of its own) is tagged at the end of each room's row of dots it changed: the counter and the workshop */
  const DELTA = { B: [[1290, 604]], C: [[326, 679], [680, 597]], D: [[952, 612]], E: [[664, 252]], F: [[708, 536]] };
  const STEPS = {
    connect: {
      rev: 'A', date: 'Thursday 19 November', time: '21:47', here: ['office', 'The shop PC', 'Theo’s desk, in the back office'],
      who: 'Theo', martinAt: '21:47', martin: 'Right. Barnaby, this is the shop’s system. I wrote it when I was fourteen, so be kind.',
      barnaby: null,
      plan: { focus: null, built: false },
      legend: [['can', 'key', 'shut'], ['survey']], draw: .62, row: 0,
    },
    ask: {
      rev: 'A', time: '08:54', here: ['office', 'Back office', 'drawer 1, the last pair of pads'],
      martinAt: '08:53', martin: 'Can you tell me what’s due tomorrow, and are we short on anything?',
      barnaby: 'Five bikes due tomorrow. Only Anika’s is a problem: her brakes need two pairs of pads, and we’ve one left.',
      plan: { focus: 'office', built: false, route: M.cut(ROUTE, AT_DRAWER), stops: [[7.3, 8.05, '08:53', -82, 0], [8.3, 1.65]], marker: [8.3, 1.65], markerR: 30 },
      legend: [['can', 'key', 'shut'], ['walk', 'barnaby']],
    },
    unlock: {
      rev: 'B', time: '08:55', here: ['goodsin', 'The back door', 'where deliveries come in'],
      martinAt: '08:55', martin: 'Go right ahead.',
      barnaby: 'Ten pairs from Madison, at six pounds fifty a pair. Shall I?',
      plan: { focus: 'goodsin', built: false, keyAsk: [20.02, 7.05], keyR: 40, keyRot: 90, marker: [18.6, 6.95], markerR: 30, markerLabel: ['Barnaby', 0, 28] },
      cloud: [[997, 604], [1290, 604], [1290, 652], [1342, 652], [1342, 768], [1290, 768], [1290, 818], [997, 818]],
      legend: [['can', 'key', 'shut'], ['given', 'rev', 'barnaby']],
    },
    compose: {
      rev: 'D', time: 'afternoon', here: ['shop', 'Shop & counter', 'Tom’s Brompton, handed back'],
      martinAt: '', martin: 'Tom’s Brompton.',
      barnaby: 'Tom’s been texted, and it’s marked ready.',
      plan: Object.assign({ focus: 'shop', built: false, marker: [5.05, 4.1], markerR: 27 }, PASSAGE),
      cloud: [[393, 487], [421, 497], [435, 516], [436, 546], [470, 582], [507, 619], [952, 619], [952, 678], [515, 678], [407, 575], [378, 574], [354, 555], [348, 524], [364, 498]],
      chord: 25,                                    // smaller scallops: it threads between the band and the workshop's dots
      legend: [['can', 'key', 'shut'], ['passage', 'rev', 'barnaby']],
    },
    build: {
      rev: 'E', time: '16:16', here: ['reports', 'Workload', 'a new room, beside the back office'],
      martinAt: '16:16', martin: 'Ah… fussy.',
      barnaby: 'Dev’s carrying thirty-one hours against his twenty. Priya starts tomorrow: shall I give her the two wheel builds?',
      plan: Object.assign({ focus: 'reports', built: true, labelAt: LABELS_BUILT, labelSizes: { office: 28, reports: 28 }, newSticker: [12.05, 0.12, 7, 100, 44], marker: [11.62, 2.3], markerR: 27 }, PASSAGE),
      cloud: [[664, 252], [884, 252], [884, 480], [664, 480]],
      legend: [['can', 'key', 'shut'], ['passage', 'new', 'rev', 'barnaby']],
    },
    reassign: {
      rev: 'F', time: '16:21', here: ['workshop', 'Workshop', 'Dev’s two wheel builds, now Priya’s'],
      martinAt: '16:21', martin: 'Good idea.',
      barnaby: null,
      plan: Object.assign({ focus: 'workshop', built: true, labelAt: LABELS_BUILT, labelSizes: { office: 28, reports: 28 }, newSticker: [12.05, 0.12, 7, 100, 44], marker: [13.2, 4.9], markerR: 27 }, PASSAGE),
      cloud: [[497, 536], [708, 536], [708, 616], [497, 616]], chord: 24,
      legend: [['can', 'key', 'shut'], ['passage', 'new', 'rev', 'barnaby']],
    },
  };
  const ROOM_ORDER = ['shop', 'office', 'workshop', 'stockroom', 'goodsin', 'reports'];   // the order Synapse draws them

  /* ---------- the page ---------- */
  const STEP = window.STEP, C = STEPS[STEP], I = SY.revs.findIndex(r => r.rev === C.rev), REV = SY.revs[I];
  const svg = document.getElementById('plan'), side = document.getElementById('side'), sheetEl = document.getElementById('sheet');
  document.querySelector('.head .when b').textContent = C.time;
  if (C.date) document.querySelector('.head .when span').textContent = C.date;
  const R = room(C.here[0]);
  side.innerHTML = `<div class="here" style="background:${R.hue}"><div class="dot" id="here-bell"></div><div><b>${esc(C.here[1])}</b><span>${esc(C.here[2])}</span></div></div>
    <div class="who">${esc(C.who || 'Martin')}${C.martinAt ? `<span>${esc(C.martinAt)}</span>` : ''}</div>
    <div class="martin-says">“${esc(C.martin)}”</div>
    ${C.barnaby ? `<div class="barnaby-says"><div class="bell" id="say-bell"></div><div>${esc(C.barnaby)}</div></div>` : ''}`;
  ['here-bell', 'say-bell'].forEach(id => { const h = document.getElementById(id); if (h) bell(W2.svg(h, 40, 40), 20, 20.5, 24.8, GOLD_LT); });

  function render(st) {
    st = st || {};
    svg.innerHTML = '';
    M.plan(svg, Object.assign({ moment: REV.moment, x: X0, y: Y0, s: S, labelSize: 32, pipR: 7, labelAt: LABELS,
      labelLines: { office: ['Back', 'office'] }, labelSizes: { office: 28 }, standNames: true, standNameSize: 19 }, C.plan));
    // earlier revisions keep their deltas; the current one gets its cloud and a solid delta
    if (C.cloud) cloud(svg, C.cloud, { k: st.cloud, chord: C.chord });
    for (let i = 1; i < I; i++) { const r = SY.revs[i].rev; DELTA[r].forEach(p => delta(svg, ...p, r, { size: 34, sw: 2.8, haloW: 7 })); }
    if (C.cloud) DELTA[REV.rev].forEach(p => delta(svg, ...p, REV.rev, { current: true, k: st.delta == null ? undefined : easeOutBack(clamp(st.delta)) }));
    // the survey (connect): rooms not yet drawn are paper with a faint ink outline; the counts are what's drawn so far
    const draw = st.draw != null ? clamp(st.draw) : C.draw, c = SY.counts(REV.moment);
    if (draw == null && (c.open !== REV.open || c.things !== REV.things)) console.error(`rev ${REV.rev}: plan ${c.open} of ${c.things}, run ${REV.open} of ${REV.things}`);
    let counts = { can: c.open, key: c.key, shut: c.shut }, tb = null;
    if (draw != null && draw < 1) {
      const n = draw * ROOM_ORDER.length, done = new Set(ROOM_ORDER.filter((r, i) => i + 1 <= n));
      const B = W.building, pts = poly => poly.map(p => T(p[0], p[1]).map(v => v.toFixed(1)).join(',')).join(' ');
      ROOM_ORDER.forEach((rid, i) => {
        const k = clamp(n - i);                    // 0 not yet, 1 drawn
        if (k >= 1) return;
        el('polygon', { points: pts(B.rooms[rid].poly), fill: PAPER, stroke: PAPER, 'stroke-width': 9, 'stroke-linejoin': 'round', opacity: (1 - k).toFixed(3) }, svg);
        el('polygon', { points: pts(B.rooms[rid].poly), fill: 'none', stroke: 'rgba(29,27,23,.28)', 'stroke-width': 1.5 }, svg);
      });
      // the pen: the room being drawn gets its outline inked round (k of the way), a nib where the stroke has got to
      const ci = Math.min(ROOM_ORDER.length - 1, Math.floor(n)), k = n - ci;
      if (k > 0) {
        const q = B.rooms[ROOM_ORDER[ci]].poly.map(p => T(p[0], p[1])), ring = q.concat([q[0]]);
        const segs = ring.slice(1).map((p, i) => Math.hypot(p[0] - ring[i][0], p[1] - ring[i][1])), L = segs.reduce((a, b) => a + b, 0);
        let d = k * L, j = 0; while (j < segs.length - 1 && d > segs[j]) { d -= segs[j]; j++; }
        const u = segs[j] ? Math.min(1, d / segs[j]) : 0, nib = [ring[j][0] + (ring[j + 1][0] - ring[j][0]) * u, ring[j][1] + (ring[j + 1][1] - ring[j][1]) * u];
        const path = 'M' + ring.slice(0, j + 1).concat([nib]).map(p => p.map(v => v.toFixed(1)).join(',')).join(' L');
        el('path', { d: path, fill: 'none', stroke: PAPER, 'stroke-width': 10, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
        el('path', { d: path, fill: 'none', stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
        nibMark(svg, nib[0], nib[1]);
      }
      const st2 = W.state(REV.moment).filter(a => a.state !== 'planned'), roomOf = a => W.roomOfAbility(a).id;
      const drawn = st2.filter(a => done.has(roomOf(a)));
      counts = { can: drawn.filter(a => a.state === 'lit').length, key: drawn.filter(a => a.state === 'key').length, shut: drawn.filter(a => a.state === 'shut').length };
      tb = { things: drawn.length, open: null };
    }
    legend(svg, 92, 896, C.legend, counts);
    return sheet(sheetEl, I, { row: st.row != null ? st.row : C.row, counts: tb });
  }
  function easeOutBack(t, s = 1.9) { const c3 = s + 1; return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); }

  /* cameras: close = the newest row on its title block (the same spot for every step), no tighter than CLOSE_MAX so the
     row above it and the edge of the plan stay in shot; site = the cloud */
  const CLOSE_MAX = 2.6;
  function cams() {
    const a = sheetEl.querySelector('.rr.new').getBoundingClientRect(), b = sheetEl.querySelector('.tb').getBoundingClientRect();
    const x0 = Math.min(a.left, b.left), y0 = a.top, x1 = Math.max(a.right, b.right), y1 = b.bottom, m = 28;
    const s = Math.min(CLOSE_MAX, 1920 / (x1 - x0 + 2 * m), 1080 / (y1 - y0 + 2 * m));
    const close = [+((x0 + x1) / 2).toFixed(1), +((y0 + y1) / 2).toFixed(1), +s.toFixed(3)];
    let site = null;
    if (C.cloud) {
      const xs = C.cloud.map(p => p[0]), ys = C.cloud.map(p => p[1]), p0 = [Math.min(...xs), Math.min(...ys)], p1 = [Math.max(...xs), Math.max(...ys)];
      const ss = Math.min(2.4, 1920 / (p1[0] - p0[0] + 240), 1080 / (p1[1] - p0[1] + 200));
      site = [+((p0[0] + p1[0]) / 2).toFixed(1), +((p0[1] + p1[1]) / 2).toFixed(1), +ss.toFixed(3)];
    }
    return { close, site };
  }
  window.COMP = { render, cams: null, STEP, AT_DRAWER };
  document.fonts.ready.then(() => { render(); window.COMP.cams = cams(); document.body.dataset.ready = '1'; });
})();
