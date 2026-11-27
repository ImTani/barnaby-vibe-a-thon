/* MARTIN'S DRAWING SHEET (v4, FIX_PLAN rules 17-23, D3, D10; proposal 2). One sheet: the title band across the top
   (whose shop and when; who drew it; he can use N of M; what changed), the plan at 80 px a metre below it, and on the
   plan only what Barnaby and Synapse do there: his bell and his walk, the keys at the doors, a change landing (Synapse's
   pen leaves the band, inks the cloud, writes its note in the nearest empty floor, the note files up into its row), the
   asks pinned to their rooms, scene 5's hand-backs and passage, scene 6's tracing paper and the inked room.

   SHEET.mount(host, {plan: true|false}) builds the page into host (plan: false = the overlay: the band and Synapse's
   marks alone, transparent). SHEET.render(state) draws it: a pure function of state (documented in
   ../martin-sheet.html). SHEET.rects() names every element's box (sheet px); SHEET.cams the push framings;
   SHEET.problems the overlap check's findings for the last render (also console.error'd once each).

   Data: ../../../worlds/data/building.js (the building), ../../data/canon.js, ../../../synapse/data/run.js (every figure,
   derived from the canonical run by derive.js) and revisions.js (the record's words: W.synapse.record). Nothing numeric
   is typed here except geometry. */
(function () {
  'use strict';
  const { el, text, bell, key, warn, FONT, esc } = window.W2, M = window.MARTIN, W = window.WORLDS;
  const RUN = window.SYNAPSE_RUN, SY = W.synapse, REC = SY.record;
  const INK = M.INK, PAPER = M.PAPER, GOLD = M.GOLD, GOLD_LT = M.GOLD_LT, LEAD = '#4A463E', RED = '#A3261B';
  const X0 = 160, Y0 = 304, S = 80, T = (x, y) => [X0 + x * S, Y0 + y * S];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v == null || isNaN(v) ? 0 : v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const P = (x, y) => [+x.toFixed(1), +y.toFixed(1)];
  const room = id => W.ROOMS.find(r => r.id === id);

  /* ======================= GEOMETRY (sheet px unless marked metres) ======================= */
  const LABELS = { shop: [0.5, 6.05], office: [6.78, 2.3], reports: [10.08, 1.42], workshop: [7.2, 4.4], stockroom: [15.32, 4.15], goodsin: [15.32, 6.12] };
  const LABELS_BUILT = Object.assign({}, LABELS, { reports: [9.97, 1.32] });
  const PLAN = { x: X0, y: Y0, s: S, labelSize: 42, pipR: 9, labelLines: { office: ['Back', 'office'] }, labelSizes: { office: 36, reports: 36 },
    standNames: true, standNameSize: 24, wallW: 6, gutter: 11, streetSize: 20 };
  const DOORS = { front: [158, 884], arch: [680, 684], back: [1762, 868] };       // where a room's key hangs (ui/plans.js)
  const STANDS = { Dev: [816, 856], Ravi: [1008, 856], Priya: [1200, 856] };
  // his walk on Monday morning (metres): the job board 08:53, drawer 1 in the back office 08:54, the back door 08:55
  const MORNING = [[7.3, 8.05], [7.0, 6.2], [5.75, 5.6], [5.75, 1.65], [8.3, 1.65], [9.3, 2.2], [9.3, 3.85], [14.3, 3.85], [14.3, 7.25], [18.15, 7.25]];
  const MORNING_STAMPS = [[0, '08:53', -100, 0], [4, '08:54', 16, -30], [9, '08:55', -24, -46]];
  const DRAWER = [824, 436];
  // scene 5. The job rail over the stands, its READY end by the arch; the counter's card file and phone
  const RAIL = { y: 732, x0: 704, x1: 1244, ready: [708, 798], slot: { Dev: 836, Ravi: 1008, Priya: 1200 } };
  const TK = { w: 56, h: 36 };
  const CARDFILE = [496, 590], PHONE = [496, 660];
  // the hand-back loop (px): from Ravi's stand, 1 the job (his ticket), through the arch, 2 the customer (the card
  // file), 3 a text (the phone), back through the arch, 4 the status (the READY end), and back to the stand
  const LOOP = [[1008, 846], [1008, 794], [704, 794], [622, 724], [622, 610], [550, 590], [550, 660], [600, 760], [700, 812], [746, 812], [968, 812], [1008, 846]];
  const LOOP_STOPS = [1, 5, 6, 9];                       // the four stations, by index in LOOP
  // the passage the loop is pulled taut into: Ravi's stand to the counter; the beads at these fractions of its length
  const PASS = [[1008, 804], [704, 804], [604, 700], [558, 626]];
  const BEADS = [.1, .36, .62, .88];
  const LETTER_AT = [1032, 804];
  const TOM_FROM = STANDS.Dev;
  // the band
  const BAND = { x: 40, y: 26, w: 1840, h: 250 };
  // where each change's cloud goes and where its note writes (the nearest empty floor); the pin spots (rule 20)
  const FLOOR = { counter: [180, 316, 470], counter2: [180, null, 470], backdoor: [1374, 324, 378], workshop: [950, 556, 402], stockroom: [1374, 324, 378] };
  const CHANGE = {
    1: { clouds: () => [rectPoly(1722, 828, 1806, 910)], chord: 18, note: [1350, 356] },
    2: { clouds: () => [rectPoly(120, 846, 198, 922), rectPoly(645, 649, 715, 717)], chord: 16, note: [186, 352] },
    3: { clouds: () => [ribbon(PASS, 24)], chord: 17, note: [186, 352] },
    4: { clouds: () => [rectPoly(938, 300, 1158, 552)], chord: 24, note: [1172, 344] },
    5: { clouds: () => [rectPoly(645, 649, 715, 717)], chord: 16, note: [186, 352] },
  };
  function rectPoly(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
  // a closed polygon round a polyline, m px either side (miter joins): the cloud round the passage
  function ribbon(path, m) {
    const nrm = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [-dy / l, dx / l]; };
    const side = s => path.map((p, i) => {
      const n0 = i > 0 ? nrm(path[i - 1], p) : null, n1 = i < path.length - 1 ? nrm(p, path[i + 1]) : null;
      let n = n0 && n1 ? [n0[0] + n1[0], n0[1] + n1[1]] : (n0 || n1); const l = Math.hypot(n[0], n[1]); n = [n[0] / l, n[1] / l];
      const c = n0 && n1 ? Math.max(.5, n[0] * n1[0] + n[1] * n1[1]) : 1;
      const end = !n0 || !n1 ? (n0 ? [ (p[0] - path[i - 1][0]), (p[1] - path[i - 1][1]) ] : [ (p[0] - path[i + 1][0]), (p[1] - path[i + 1][1]) ]) : [0, 0];
      const el2 = Math.hypot(end[0], end[1]) || 1;
      return [p[0] + s * n[0] * m / c + end[0] / el2 * m * .7, p[1] + s * n[1] * m / c + end[1] / el2 * m * .7];
    });
    return side(1).concat(side(-1).reverse());
  }
  const lenOf = path => path.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
  function at(path, u) {                                 // the point a fraction u along a polyline (and its index)
    const L = lenOf(path); let d = clamp(u) * L;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= l || i === path.length - 1) { const t = l ? Math.min(1, d / l) : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, i]; }
      d -= l;
    }
    return [path[0][0], path[0][1], 1];
  }
  function cutPx(path, u) { if (u >= 1) return path.slice(); const p = at(path, u); return path.slice(0, p[2]).concat([[p[0], p[1]]]); }
  const fracOf = (path, idx) => lenOf(path.slice(0, idx + 1)) / lenOf(path);
  const dPath = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

  /* ======================= GLYPHS: each change's mark (band, notes and the plan share them) ======================= */
  const GLYPH = {
    plan: (s, o = {}) => `<svg width="${s * 1.3}" height="${s}" viewBox="0 0 26 20"><rect x="1.5" y="1.5" width="23" height="17" fill="none" stroke="${INK}" stroke-width="2.4" ${o.dash ? 'stroke-dasharray="3 2.5"' : ''}/><path d="M10 1.5V11H24.5M10 15v3.5" fill="none" stroke="${INK}" stroke-width="1.8"/></svg>`,
    key: (s, o = {}) => { const r = s / 2; return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><circle cx="${r}" cy="${r}" r="${r - 1.5}" fill="${o.dash ? '#fff' : GOLD}" stroke="${o.dash ? INK : 'none'}" stroke-width="1.6" ${o.dash ? 'stroke-dasharray="3 2.5"' : ''}/><g transform="translate(${r},${r}) rotate(90) scale(${(s * .62) / 24}) translate(-12,-12)"><circle cx="7" cy="12" r="5.2" fill="none" stroke="${o.dash ? GOLD : '#fff'}" stroke-width="2.8"/><path d="M12 12H22.4M18.2 12v3.6M21.2 12v2.8" fill="none" stroke="${o.dash ? GOLD : '#fff'}" stroke-width="2.8" stroke-linecap="round"/></g></svg>`; },
    passage: (s, o = {}) => `<svg width="${s * 1.4}" height="${s}" viewBox="0 0 42 30"><line x1="5" y1="15" x2="37" y2="15" stroke="${INK}" stroke-width="12" stroke-linecap="round" ${o.dash ? 'stroke-opacity=".35"' : ''}/><line x1="9" y1="15" x2="33" y2="15" stroke="${GOLD_LT}" stroke-width="2.4" stroke-dasharray="5 4"/></svg>`,
    new: (s, o = {}) => `<svg width="${s * 1.6}" height="${s}" viewBox="0 0 48 30"><g transform="translate(24,15) rotate(-6)"><rect x="-21" y="-10.5" width="42" height="21" rx="5" fill="#fff" stroke="#7A1A41" stroke-width="2" ${o.dash ? 'stroke-dasharray="3 2.5"' : ''}/><text x="0" y="5.5" text-anchor="middle" font-family='${FONT.martin}' font-size="14" font-weight="700" fill="#B0285F">NEW</text></g></svg>`,
  };
  const DOT = k => `<svg width="20" height="20" viewBox="0 0 20 20">${k === 'can' ? `<circle cx="10" cy="10" r="8" fill="${INK}"/>` : `<circle cx="10" cy="10" r="6.8" fill="none" stroke="${INK}" stroke-width="2.4"/>` + (k === 'shut' ? `<line x1="5" y1="15" x2="15" y2="5" stroke="${INK}" stroke-width="2.4"/>` : '')}</svg>`;
  const NIB = `<g class="nib"><path d="M0,0 L-10,-24 Q-12.5,-37 -7.5,-50 L7.5,-50 Q12.5,-37 10,-24 Z" fill="${INK}"/><path d="M0,-3 L0,-27" stroke="${PAPER}" stroke-width="1.6"/><circle cx="0" cy="-30" r="3.2" fill="${PAPER}"/><rect x="-8.5" y="-58" width="17" height="8" rx="1.5" fill="${GOLD}"/></g>`;
  const penSvg = s => `<svg width="${s}" height="${s}" viewBox="-30 -62 60 66" style="overflow:visible"><g transform="rotate(32)">${NIB}</g></svg>`;

  /* ======================= MOUNT: the page's layers ======================= */
  let D = null, OPT = { plan: true };
  function mount(host, o) {
    OPT = Object.assign({ plan: true }, o || {});
    host.innerHTML = `<div id="stage">
      <svg id="plan" width="1920" height="1080" viewBox="0 0 1920 1080"></svg>
      <div id="trace" style="display:none"><div class="grain"></div><div class="tape" style="left:-30px;top:-10px;transform:rotate(-36deg)"></div><div class="tape" style="right:-30px;top:-8px;transform:rotate(33deg)"></div><div class="tape" style="left:-28px;bottom:-12px;transform:rotate(32deg)"></div><div class="tape" style="right:-26px;bottom:-12px;transform:rotate(-30deg)"></div><div class="tab"></div></div>
      <svg id="pencil" width="1920" height="1080" viewBox="0 0 1920 1080" style="z-index:2"></svg>
      <svg id="marks" width="1920" height="1080" viewBox="0 0 1920 1080" style="z-index:3"></svg>
      <div id="floor" style="width:1920px;height:1080px;z-index:5"></div>
      <div id="band"></div>
      <div id="flying" style="width:1920px;height:1080px;z-index:7"></div>
      <svg id="pen" width="1920" height="1080" viewBox="0 0 1920 1080" style="z-index:8;pointer-events:none"></svg>
    </div>`;
    D = { stage: host.querySelector('#stage'), plan: host.querySelector('#plan'), trace: host.querySelector('#trace'), pencil: host.querySelector('#pencil'),
      marks: host.querySelector('#marks'), floor: host.querySelector('#floor'), band: host.querySelector('#band'), flying: host.querySelector('#flying'), pen: host.querySelector('#pen') };
    if (!OPT.plan) { D.plan.style.display = 'none'; document.body.classList.add('overlay'); }
    D.pencil.innerHTML = `<defs><filter id="lead" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G"/></filter>
      <filter id="rub" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.6"/></filter></defs>`;
    const NOISE = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><filter id="n" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="11" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .42  0 0 0 0 .38  0 0 0 0 .30  0 0 0 1.1 -.42"/></filter><rect width="300" height="300" filter="url(#n)"/></svg>') + '")';
    D.trace.querySelector('.grain').style.backgroundImage = NOISE;
    return D;
  }

  /* ======================= THE BAND ======================= */
  // a rolling figure: [from, to, k] or a plain value
  function roll(v) {
    if (!Array.isArray(v)) return esc(String(v));
    const [a, b, k] = v; if (String(a) === String(b) || k >= 1) return esc(String(b)); if (k <= 0) return esc(String(a));
    const e = ease(k);
    return `<span class="roll"><span style="transform:translateY(${(-e * 100).toFixed(2)}%)">${esc(String(a))}</span><span style="transform:translateY(${(-e * 100).toFixed(2)}%)">${esc(String(b))}</span></span>`;
  }
  function counts(st) {                                    // the band's figures: the filed row's, ticking to the next as a note files
    const up = rowsFiled(st), L = st.landing, f = L && L.row === up + 1 ? clamp(L.file) : 0;
    const a = REC[up], b = f > 0 ? REC[up + 1] : a, k = f > 0 ? ease(clamp((f - .2) / .7)) : 1;
    const v = n => a[n] === b[n] ? a[n] : [a[n], b[n], k];
    return { open: v('open'), things: v('things'), needKey: v('needKey'), shut: v('shut') };
  }
  const rowsFiled = st => { const L = st.landing; const u = st.upto == null ? 0 : st.upto; return L && L.row === u + 1 && clamp(L.file) >= 1 ? u + 1 : u; };
  function band(st) {
    const c = counts(st), up = rowsFiled(st), L = st.landing;
    const pend = st.pending || (L && L.row > up && !(L.file > 0) ? { row: L.row, yes: 1 } : null);
    const day = st.day || 'Monday 23 November', clock = st.clock == null ? '08:53' : st.clock;
    // a band-only landing (landing.band): the pen comes down to its row and signs it; as it files, the wash moves there
    const BL = L && L.band && L.row === up + 1 && (clamp(L.sign) > 0 || clamp(L.file) > 0) && clamp(L.file) < 1 ? L : null;
    const washOld = BL ? 1 - ease(clamp(BL.file)) : 1;
    const wash = a => a >= 1 ? '' : `background:rgba(248,237,207,${clamp(a).toFixed(3)})`;
    const rows = REC.map((r, i) => {
      if (BL && i === BL.row) {
        const sg = clamp(BL.sign), fk = clamp(BL.file), d = clamp(sg / .3), q = fk > 0 ? 1 : clamp((sg - .15) / .85);
        return `<div class="r newest" style="${wash(ease(fk))}"><div class="g">${GLYPH[r.mark](26)}</div><div class="w"><b>${esc(r.what)}</b></div>
          <div class="d" style="opacity:${d.toFixed(3)}">${esc(r.secs)}</div><div class="y"><span class="ink" style="${q < 1 ? `clip-path:inset(-10px ${((1 - q) * 100).toFixed(2)}% -10px -2px)` : ''}"><span class="sig${r.hand === 'theo' ? ' theo' : ''}">${esc(r.who)}</span><span class="t">${esc(r.when)}</span></span></div></div>`;
      }
      const filing = L && !L.band && L.row === i && L.file > 0 && L.file < 1, show = i <= up || filing;
      const isPend = pend && pend.row === i && !show;
      if (!show && !isPend) return '<div class="r"></div>';
      const sig = `<span class="sig${r.hand === 'theo' ? ' theo' : ''}">${esc(r.who)}</span>`;
      if (isPend) {
        const k = clamp(pend.k == null ? 1 : pend.k), y = clamp(pend.yes);
        return `<div class="r pending" style="opacity:${k.toFixed(3)}"><div class="g">${GLYPH[r.mark](26, { dash: 1 })}</div><div class="w">${esc(r.what)}</div><div class="d"></div>
          <div class="y"><span class="wait" style="opacity:${(1 - y).toFixed(3)}">${esc(pend.say || r.pendingSay)}</span></div></div>`;
      }
      const fade = filing ? clamp((L.file - .72) / .28) : 1, newest = i === (L && !L.band && L.file > 0 && L.file < 1 ? L.row : up);
      return `<div class="r ${newest ? 'newest' : 'old'}" style="${newest && BL ? wash(washOld) : ''}"><div class="g" style="opacity:${fade}">${GLYPH[r.mark](26)}</div><div class="w" style="opacity:${fade}"><b>${esc(r.what)}</b></div>
        <div class="d" style="opacity:${fade}">${esc(r.secs)}</div><div class="y" style="opacity:${fade}">${sig}<span class="t">${esc(r.when)}</span></div></div>`;
    }).join('');
    const pen = penAtRest(st) ? penSvg(30) : '';
    D.band.innerHTML = `
      <div class="c shop"><div><b>Spokes &amp; Sprockets</b></div><div class="mut">the shop, room by room</div>
        <div class="day">${esc(day)}</div><div><b class="time">${roll(clock)}</b></div></div>
      <div class="c by">
        <div class="f"><span class="lab">Drawn by</span><span><b>Synapse CLI</b><span class="pen-rest">${pen}</span></span></div>
        <div class="f"><span class="lab">From</span><span>Theo’s code, ${RUN.code.files} files</span></div>
        <div class="f"><span class="lab">As</span><span>an MCP server, ${roll(c.things)} things</span></div>
        <div class="f"><span class="lab">For</span><span>Martin</span></div></div>
      <div class="c use"><div class="head"><span class="lab">He can use</span><b>${roll(c.open)} of ${roll(c.things)}</b></div>
        <div class="kr">${DOT('can')}<b>${roll(c.open)}</b><span>he can do</span></div><div class="kr">${DOT('key')}<b>${roll(c.needKey)}</b><span>need your key</span></div><div class="kr">${DOT('shut')}<b>${roll(c.shut)}</b><span>kept shut</span></div></div>
      <div class="c chg"><div class="rh"><span class="lab">What changed</span><span class="lab">Drawn in</span><span class="lab">Yes from</span></div>${rows}</div>`;
  }
  function penAtRest(st) { const L = st.landing; return !(L && L.pen > 0 && !(L.file >= 1)); }

  /* ======================= THE PLAN ======================= */
  function defaults(st) {
    const up = rowsFiled(st), s = Object.assign({}, st), dflt = (k, v) => { if (s[k] == null) s[k] = v; };
    // the plan agrees with the record: what's filed is drawn, unless the state says otherwise
    // a key hangs at its room's door for every filed row, and for the row being drawn (it lands after the yes)
    const keys = {}, upK = Math.max(up, st.landing && st.landing.row ? st.landing.row : 0);
    REC.slice(1, upK + 1).forEach(r => [].concat(r.door || []).forEach(d => { keys[d] = 1; }));
    Object.assign(keys, st.keys || {});
    s.keys = keys;
    if (up >= 3) { dflt('rail', 1); dflt('counter', 1); dflt('taut', 1); dflt('beads', 1); dflt('lettering', 1);
      dflt('ready', { [RUN.handbacks[0].job]: 1, [RUN.handbacks[1].job]: 1, [RUN.handbacks[2].job]: 1, [RUN.composed.job]: 1 }); dflt('lap', 3); }
    if (up >= 4) { dflt('room', 1); dflt('sticker', 1); }
    if (up >= 5) { dflt('moves', 1); }
    return s;
  }
  function momentOf(s) {
    if (s.moment) return s.moment;
    return REC[rowsFiled(s)].moment;
  }
  function plan(s) {
    const svg = D.plan; svg.innerHTML = '';
    const built = clamp(s.room) > 0, rk = clamp(s.room);
    const base = Object.assign({}, PLAN, { moment: momentOf(s), focus: s.focus || null, labelAt: LABELS, built: false });
    if (rk < 1) M.plan(svg, base);
    if (rk > 0) {
      const g = rk < 1 ? el('g', { opacity: rk.toFixed(3) }, svg) : svg;
      M.plan(g, Object.assign({}, base, { built: true, labelAt: LABELS_BUILT, moment: s.moment || (rowsFiled(s) >= 4 ? momentOf(s) : 'build') }));
    }
    const top = el('g', { id: 'pieces' }, svg);
    if (s.sticker > 0 && rk > 0) newSticker(top, clamp(s.sticker));
    trailAndPassage(top, s);
    rail(top, s);
    counter(top, s);
    morning(top, s);
    hours(top, s);
    keysAt(top, s);
    pads(top, s);
    marker(top, s);
  }

  /* ---- the NEW sticker on the built room ---- */
  function newSticker(g, k) {
    const R = room('reports'), x = 1096, y = 342, w = 104, h = 44, sc = 1 + (1 - easeOut(k)) * .6;
    const sg = el('g', { class: 'sticker', transform: `translate(${x},${y}) rotate(7) scale(${sc.toFixed(4)})`, opacity: Math.min(1, k * 2.5).toFixed(3) }, g);
    el('rect', { x: -w / 2 + 3, y: -h / 2 + 5, width: w, height: h, rx: 9, fill: 'rgba(0,0,0,.22)' }, sg);
    el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 9, fill: '#fff', stroke: R.deep, 'stroke-width': 3 }, sg);
    text(sg, 0, h * .21, 'NEW', { 'text-anchor': 'middle', 'font-family': FONT.martin, 'font-size': h * .62, 'font-weight': 700, fill: R.hue, 'letter-spacing': '0.08em' });
  }

  /* ---- his morning walk, its time stamps (scenes 3-4) ---- */
  function morning(g, s) {
    const w = s.walk; if (!w) return;
    const k = w.k == null ? 1 : clamp(w.k); if (k <= 0) return;
    const path = (w.path || MORNING).map(p => T(p[0], p[1])), route = cutPx(path, k);
    const op = w.fade == null ? 1 : 1 - clamp(w.fade) * .55, rg = el('g', { class: 'walk', opacity: op.toFixed(3) }, g);
    el('path', { d: dPath(route), fill: 'none', stroke: '#fff', 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .85 }, rg);
    el('path', { d: dPath(route), fill: 'none', stroke: INK, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': '0.1 11' }, rg);
    for (const [i, time, dx, dy] of (w.stamps || MORNING_STAMPS)) {
      if (k + 1e-6 < fracOf(path, i)) continue;
      const p = path[i];
      el('circle', { cx: p[0], cy: p[1], r: 8, fill: '#fff', stroke: INK, 'stroke-width': 3.5 }, rg);
      M.pill(rg, p[0] + dx, p[1] + dy, time, { fs: 20 });
    }
  }
  const walkTip = s => { const w = s.walk || {}; const path = (w.path || MORNING).map(p => T(p[0], p[1])); const p = at(path, w.k == null ? 1 : w.k); return [p[0], p[1]]; };

  /* ---- the pads: the shortfall, pinned in the empty Reports space, its leader to drawer 1 (scene 3) ---- */
  function pads(g, s) {
    const k = clamp(s.pads); if (k <= 0) return;
    const x = 960, y = 468, w = 372, h = 70, pg = el('g', { class: 'pads-note', opacity: Math.min(1, k * 1.8).toFixed(3) }, g);
    const lead = [[x, y + 26], [DRAWER[0] + 12, DRAWER[1] + 2]], lk = clamp(k * 2.2);
    el('path', { d: dPath([lead[0], [lerp(lead[0][0], lead[1][0], lk), lerp(lead[0][1], lead[1][1], lk)]]), stroke: '#fff', 'stroke-width': 7, fill: 'none' }, pg);
    el('path', { d: dPath([lead[0], [lerp(lead[0][0], lead[1][0], lk), lerp(lead[0][1], lead[1][1], lk)]]), stroke: RED, 'stroke-width': 3, fill: 'none' }, pg);
    if (lk >= 1) el('circle', { cx: DRAWER[0] + 12, cy: DRAWER[1] + 2, r: 6, fill: RED, stroke: '#fff', 'stroke-width': 2.5 }, pg);
    const e = easeOut(clamp((k - .25) / .75)); if (e <= 0) return;
    const sg = el('g', { class: 'pads-sticker', transform: `translate(${x},${y + (1 - e) * 16}) rotate(-1)`, opacity: e.toFixed(3) }, pg);
    el('rect', { x: 3, y: 5, width: w, height: h, rx: 8, fill: 'rgba(0,0,0,.18)' }, sg);
    el('rect', { x: 0, y: 0, width: w, height: h, rx: 8, fill: '#fff', stroke: RED, 'stroke-width': 2.5 }, sg);
    warn(sg, 27, h / 2, 28, RED);
    text(sg, 54, 30, 'Pads: 1 pair left, in drawer 1', { 'font-family': FONT.martin, 'font-size': 24, 'font-weight': 700, fill: RED });
    text(sg, 54, 57, 'Anika’s brakes need 2', { 'font-family': FONT.martin, 'font-size': 22, fill: INK });
  }

  /* ---- keys at the doors (ui/plans.js: a room's key hangs on its door) ---- */
  function keysAt(g, s) {
    const kg = el('g', { class: 'keys' }, g);
    for (const [door, v] of Object.entries(s.keys || {})) {
      if (!DOORS[door] || v == null || v === 0) continue;
      const o = typeof v === 'number' ? { k: v } : v;
      M.keyDisc(kg, DOORS[door][0], DOORS[door][1], { r: 22, k: o.k == null ? 1 : o.k, turn: o.turn == null ? 1 : o.turn, flash: o.flash });
    }
  }

  /* ---- Barnaby: his bell where he is, and one line of what he's doing in the app's words ---- */
  function bellAt(s) {
    const b = s.bell;
    if (b === 'walk') return walkTip(s);
    if (b === 'lap') return lapPos(s);
    if (b === 'step') return stepPos(s);
    if (Array.isArray(b)) return b.length === 3 && b[2] === 'px' ? [b[0], b[1]] : T(b[0], b[1]);
    return null;
  }
  function marker(g, s) {
    const p = bellAt(s); if (!p) return;
    const mg = el('g', { class: 'bell' }, g);
    M.plan(mg, { marker: [0, 0], markerR: 30, onlyMarker: true, x: p[0], y: p[1], s: 1 });
    if (s.caption) M.caption(mg, p, 30, { text: s.caption, side: s.captionSide || 'r', k: s.captionK, size: 26 });
  }

  /* ---- scene 5: the job rail (READY end by the arch) and its tickets ---- */
  function ticketsAt(s) {
    // every ticket's place: its mechanic's slot, the READY end, or Priya's (scene 6's moves); k is how far it's slid
    const MV = RUN.moves, ARRIVE = RUN.handbacks.map(h => h.job).concat([RUN.composed.job]);
    const list = [].concat(...Object.entries(RUN.rail).map(([n, jobs]) => jobs.map(job => ({ job, home: n, to: (MV.find(m => m.job === job) || {}).to, arrive: ARRIVE.indexOf(job) }))));
    const ready = s.ready || {}, moves = clamp(s.moves);
    return list.map((t, i) => {
      const rk = ease(clamp(ready[t.job])), mk = t.to ? ease(clamp(moves * 1.6 - (t.job === MV[0].job ? 0 : .6))) : 0;
      return Object.assign(t, { rk, mk, where: rk >= 1 ? 'ready' : mk >= 1 ? t.to : t.home });
    });
  }
  function rail(g, s) {
    const k = clamp(s.rail); if (k <= 0) return;
    const rg = el('g', { class: 'rail', opacity: k.toFixed(3) }, g);
    el('line', { x1: RAIL.x0, y1: RAIL.y, x2: RAIL.x1, y2: RAIL.y, stroke: INK, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, rg);
    el('line', { x1: RAIL.ready[1] + 6, y1: RAIL.y - 9, x2: RAIL.ready[1] + 6, y2: RAIL.y + 9, stroke: INK, 'stroke-width': 2.4 }, rg);
    text(el('g', { class: 'lbl ready' }, rg), RAIL.ready[0] + 24, RAIL.y - 12, 'READY', { 'font-family': FONT.martin, 'font-size': 17, 'font-weight': 700, 'letter-spacing': '0.12em', fill: s.focus === 'workshop' ? '#fff' : room('workshop').deep });
    const tks = ticketsAt(s), slots = {};
    tks.forEach(t => { const w = t.where; (slots[w] = slots[w] || []).push(t); });
    if (slots.ready) slots.ready.sort((a, b) => b.arrive - a.arrive);            // the newest hand-back hangs in front
    for (const w in slots) if (w !== 'ready') slots[w] = slots[w].slice(0, 3);   // a slot shows its front ticket and two behind
    const slotX = (w, i) => w === 'ready' ? RAIL.ready[0] + 4 + i * 6 : RAIL.slot[w] - TK.w / 2 + i * 7;
    const place = t => {                                   // where it hangs: in its slot, or sliding along the rail
      if (t.rk > 0 && t.rk < 1) { const n = (slots.ready || []).length; return [lerp(RAIL.slot[t.home] - TK.w / 2, slotX('ready', n), t.rk), 0, 1]; }
      if (t.mk > 0 && t.mk < 1) { const n = (slots[t.to] || []).length; return [lerp(RAIL.slot[t.home] - TK.w / 2, slotX(t.to, n), t.mk), 0, 1]; }
      const list = slots[t.where], i = list.indexOf(t);
      return [slotX(t.where, i), i, 0];
    };
    // draw back to front: the first of a slot's tickets is on top
    const order = tks.filter(t => (slots[t.where] || []).includes(t) || t.rk > 0 && t.rk < 1 || t.mk > 0 && t.mk < 1).map(t => ({ t, p: place(t) }))
      .sort((a, b) => (a.p[2] - b.p[2]) || (b.p[1] - a.p[1]));
    for (const { t, p } of order) ticket(rg, p[0], RAIL.y + 2 - p[1] * 3, p[1] === 0 || p[2] ? t.job : '', { tilt: p[2] ? 0 : (p[1] % 2 ? 2.2 : -1.4) });
    stationGlow(g, s);
  }
  function ticket(g, x, y, job, o = {}) {
    const tg = el('g', { class: 'ticket', 'data-job': job, transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${(o.tilt || 0).toFixed(2)} ${TK.w / 2} 0)` }, g);
    el('rect', { x: 1.5, y: 3, width: TK.w, height: TK.h, rx: 3, fill: 'rgba(0,0,0,.14)' }, tg);
    el('rect', { x: 0, y: 0, width: TK.w, height: TK.h, rx: 3, fill: '#fff', stroke: INK, 'stroke-width': 1.8 }, tg);
    el('circle', { cx: TK.w / 2, cy: 0, r: 3.6, fill: INK }, tg);
    if (job) text(tg, TK.w / 2, 26, String(job), { 'text-anchor': 'middle', 'font-family': FONT.martin, 'font-size': 20, 'font-weight': 700, fill: INK });
  }
  // the four stations, lit one per word ("...the same four steps each time")
  function stationGlow(g, s) {
    const n = s.stations || 0; if (n <= 0) return;
    const pts = [[RAIL.slot.Ravi, RAIL.y + 20], CARDFILE, PHONE, [RAIL.ready[0] + 30, RAIL.y + 20]];
    pts.forEach((p, i) => {
      const k = clamp(n - i); if (k <= 0) return;
      const r = 30 + 4 * Math.sin(Math.PI * Math.min(1, k * 1.5));
      el('circle', { class: 'station', cx: p[0], cy: p[1], r: r.toFixed(1), fill: 'rgba(226,181,78,.18)', stroke: GOLD_LT, 'stroke-width': 4.5, opacity: Math.min(1, k * 2).toFixed(3) }, g);
    });
  }

  /* ---- scene 5: the counter's card file and phone ---- */
  function counter(g, s) {
    const k = clamp(s.counter); if (k <= 0) return;
    const cg = el('g', { class: 'counter-kit', opacity: k.toFixed(3) }, g);
    // the card file: a box of index cards, seen from above
    const [cx, cy] = CARDFILE;
    el('rect', { x: cx - 24, y: cy - 17, width: 48, height: 34, rx: 4, fill: '#fff', stroke: INK, 'stroke-width': 2.2 }, cg);
    for (let i = 0; i < 4; i++) el('line', { x1: cx - 17 + i * 11, y1: cy - 12, x2: cx - 17 + i * 11, y2: cy + 12, stroke: INK, 'stroke-width': 1.6 }, cg);
    el('rect', { x: cx - 6, y: cy - 23, width: 16, height: 9, rx: 1.5, fill: GOLD_LT, stroke: INK, 'stroke-width': 1.4 }, cg);
    // the phone: the shop's mobile on the counter
    const [px, py] = PHONE;
    el('rect', { x: px - 13, y: py - 22, width: 26, height: 44, rx: 5, fill: INK }, cg);
    el('rect', { x: px - 9, y: py - 16, width: 18, height: 26, rx: 1.5, fill: '#DCE7E2' }, cg);
    el('circle', { cx: px, cy: py + 16, r: 2.6, fill: '#fff' }, cg);
  }

  /* ---- scene 5: the laps, the worn path, the loop pulled taut into the passage, the beads, Tom's one step ---- */
  function lapPos(s) {
    const lap = clamp(s.lap, 0, 3), f = lap >= 3 ? 1 : lap - Math.floor(lap);
    const p = at(LOOP, ease(f)); return [p[0], p[1]];
  }
  const TOM = [TOM_FROM, [TOM_FROM[0], PASS[0][1]]].concat(PASS.slice(1));
  function stepPos(s) { const p = at(TOM, ease(clamp(s.step))); return [p[0], p[1]]; }
  function trailAndPassage(g, s) {
    const lap = clamp(s.lap, 0, 3), taut = ease(clamp(s.taut)), tg = el('g', { class: 'trail' }, g);
    // the trail: each lap retraces the loop and wears it darker
    const wornTo = (pts, wear, op) => {
      const w = Math.min(3, wear);
      if (w >= 2) el('path', { d: dPath(pts), fill: 'none', stroke: LEAD, 'stroke-width': 9 + w * 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: (op * (.1 + .07 * w)).toFixed(3) }, tg);
      el('path', { d: dPath(pts), fill: 'none', stroke: '#fff', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: (op * .7).toFixed(3) }, tg);
      el('path', { d: dPath(pts), fill: 'none', stroke: w >= 3 ? INK : LEAD, 'stroke-width': 4 + w * .6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': `0.1 ${(11 - w * 1.4).toFixed(1)}`, opacity: (op * (.55 + .15 * w)).toFixed(3) }, tg);
    };
    if (lap > 0 && taut < 1) {
      const n = Math.floor(lap), f = lap - n;
      if (n >= 1) wornTo(LOOP, n, 1);
      if (f > 0) wornTo(cutPx(LOOP, ease(f)), n + 1, 1);
      if (lap > 0) LOOP_STOPS.forEach(i => { const p = LOOP[i]; if (n >= 1 || ease(f) >= fracOf(LOOP, i) - 1e-6) el('circle', { cx: p[0], cy: p[1], r: 6, fill: '#fff', stroke: LEAD, 'stroke-width': 3 }, tg); });
    }
    if (taut > 0) {
      // the old loop stays where it was, rubbed out: a ghost of the worn path
      const gg = el('g', { class: 'ghost', opacity: lerp(1, .26, clamp(taut * 1.4)).toFixed(3), filter: taut > .3 ? 'url(#rubF)' : null }, g);
      ensureRubFilter();
      el('path', { d: dPath(LOOP), fill: 'none', stroke: LEAD, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: .16 }, gg);
      el('path', { d: dPath(LOOP), fill: 'none', stroke: LEAD, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': '0.1 9', opacity: .7 }, gg);
      // the loop pulled taut: each point of the loop slides onto the passage (out and back legs fold onto one line)
      const N = 90, loopL = lenOf(LOOP), pts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N, a = at(LOOP, u), fold = u <= .5 ? u * 2 : (1 - u) * 2, b = at(PASS, fold);
        pts.push([lerp(a[0], b[0], taut), lerp(a[1], b[1], taut)]);
      }
      const bandW = lerp(4, 24, clamp((taut - .45) / .55));
      const pg = el('g', { class: 'passage' }, g);
      el('path', { d: dPath(pts), fill: 'none', stroke: '#fff', 'stroke-width': bandW + 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, pg);
      el('path', { d: dPath(pts), fill: 'none', stroke: INK, 'stroke-width': bandW, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, pg);
      void loopL;
      // four dashes, one per step, rippling under him as he takes the one step
      const beadsK = ease(clamp(s.beads)), step = clamp(s.step);
      if (taut >= 1) BEADS.forEach((u, i) => {
        const c = at(PASS, u), a = at(PASS, u - .045), b = at(PASS, u + .045);
        const ripple = step > 0 ? Math.max(0, 1 - Math.abs(ease(step) * 1.12 - .06 - u) * 7) : 0;
        el('path', { d: dPath([[a[0], a[1]], [c[0], c[1]], [b[0], b[1]]]), fill: 'none', stroke: ripple > 0 ? '#FFF3C4' : GOLD_LT, 'stroke-width': 3.4 + ripple * 3, 'stroke-linecap': 'round', opacity: clamp(beadsK * 1.5).toFixed(3) }, pg);
        if (ripple > 0) el('circle', { cx: c[0], cy: c[1], r: (16 + ripple * 14).toFixed(1), fill: 'none', stroke: GOLD_LT, 'stroke-width': 3, opacity: (ripple * .8).toFixed(3) }, pg);
      });
      // the four stations slide on as beads: from where each was (the ticket, the card file, the phone, READY)
      if (beadsK > 0) {
        const from = [[RAIL.slot.Ravi, RAIL.y + 18], CARDFILE, PHONE, [RAIL.ready[0] + 28, RAIL.y + 18]];
        BEADS.forEach((u, i) => {
          const to = at(PASS, u), q = ease(clamp(beadsK * 1.3 - i * .1)), x = lerp(from[i][0], to[0], q), y = lerp(from[i][1], to[1], q);
          bead(pg, x, y, i, q);
        });
      }
      // "Hand back a bike", lettered on at the stand's end
      const lk = clamp(s.lettering);
      if (lk > 0) {
        const lg = el('g', { class: 'lettering' }, pg), pl = M.pill(lg, LETTER_AT[0], LETTER_AT[1], 'Hand back a bike', { fs: 24 });
        if (lk < 1) { const cid = 'lc' + Math.round(lk * 1000); const cp = el('clipPath', { id: cid }, lg); el('rect', { x: LETTER_AT[0] - 2, y: LETTER_AT[1] - 30, width: (pl.w + 4) * lk, height: 60 }, cp); pl.g.setAttribute('clip-path', `url(#${cid})`); }
      }
    }
  }
  function bead(g, x, y, i, k) {
    const bg = el('g', { class: 'bead', transform: `translate(${x.toFixed(1)},${y.toFixed(1)})` }, g);
    el('circle', { r: 15, fill: '#fff', stroke: INK, 'stroke-width': 2.6 }, bg);
    const ic = el('g', { fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, bg);
    if (i === 0) { el('rect', { x: -6, y: -7, width: 12, height: 13, rx: 1.5 }, ic); el('circle', { cx: 0, cy: -7, r: 1.6, fill: INK }, ic); }
    if (i === 1) { el('rect', { x: -8, y: -6, width: 16, height: 12, rx: 1.5 }, ic); el('path', { d: 'M-4 -6v12M0 -6v12M4 -6v12' }, ic); }
    if (i === 2) { el('rect', { x: -5, y: -8, width: 10, height: 16, rx: 2, fill: INK }, ic); }
    if (i === 3) el('path', { d: 'M-6 0.5l4 4 8-9' }, ic);
    void k;
  }
  let rubMade = false;
  function ensureRubFilter() {
    if (rubMade && D.plan.querySelector('#rubF')) return;
    const defs = el('defs', {}, D.plan); const f = el('filter', { id: 'rubF', x: '-5%', y: '-5%', width: '110%', height: '110%' }, defs);
    el('feGaussianBlur', { stdDeviation: 1.4 }, f); rubMade = true;
  }

  /* ---- scene 6: each mechanic's week under his stand (the report's own result), rolling as jobs move ---- */
  function hours(g, s) {
    const k = clamp(s.hours); if (k <= 0) return;
    const A = RUN.workload.rows, B = RUN.workload.after, mv = ease(clamp(s.moves * 1.25 - .2));
    const hrs = h => String(h).replace(/\.5$/, '½');
    A.forEach((r, i) => {
      const b = B[i], p = STANDS[r.name], q = clamp(k * 1.5 - i * .25); if (q <= 0) return;
      const now = mv >= .5 ? b : r, over = now.hours > now.capacity, lit = s.focus === 'workshop';
      const tg = el('g', { class: 'hours', 'data-who': r.name, opacity: q.toFixed(3) }, g);
      const t = text(tg, p[0], 958, `${hrs(now.hours)} h of ${now.capacity}`, { 'text-anchor': 'middle', 'font-family': FONT.martin, 'font-size': 24, 'font-weight': 700, fill: over ? (lit ? '#fff' : RED) : lit ? '#fff' : '#3B2A1C' });
      if (over && lit) { const w = t.getComputedTextLength() + 22; tg.insertBefore(el('rect', { x: p[0] - w / 2, y: 934, width: w, height: 33, rx: 16.5, fill: RED, stroke: '#fff', 'stroke-width': 2.5 }), t); }
    });
  }

  /* ======================= SYNAPSE'S MARKS: clouds, the pen, the note ======================= */
  function cloudD(poly, chord) {
    const Pp = poly.concat([poly[0]]), segs = []; let L = 0;
    for (let i = 0; i < poly.length; i++) { const a = Pp[i], b = Pp[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push([a, b, l, L]); L += l; }
    const n = Math.max(6, Math.round(L / chord)), step = L / n;
    const pt = d => { for (const [a, b, l, s0] of segs) if (d <= s0 + l + 1e-6) { const u = l ? (d - s0) / l : 0; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; } return poly[0]; };
    const pts = []; for (let i = 0; i < n; i++) pts.push(pt(i * step));
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 1; i <= n; i++) { const p = pts[i % n], q = pts[i - 1], r = Math.hypot(p[0] - q[0], p[1] - q[1]) * .6; d += ` A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 ${p[0].toFixed(1)},${p[1].toFixed(1)}`; }
    return d;
  }
  const PEN_REST = () => { const r = D.band.querySelector('.pen-rest'); if (!r) return [690, 60]; const b = r.getBoundingClientRect(), sb = D.stage.getBoundingClientRect(), sc = sb.width / 1920 || 1; return [(b.left - sb.left) / sc + 6, (b.top - sb.top) / sc + 28]; };
  function marks(st) {
    D.marks.innerHTML = ''; D.flying.innerHTML = ''; D.pen.innerHTML = '';
    const L = st.landing; if (!L) return { clouds: [] };
    if (L.band) return bandPen(st);
    if (!CHANGE[L.row]) return { clouds: [] };
    const C = CHANGE[L.row], ck = clamp(L.cloud), nk = clamp(L.note), fk = clamp(L.file), out = { clouds: [] };
    let pen = null;
    // the clouds: inked on one after another; lifted as the note files
    const polys = C.clouds(), lift = fk > 0 ? 1 - clamp(fk / .5) : 1;
    polys.forEach((poly, i) => {
      const k = clamp(ck * polys.length - i); if (k <= 0) return;
      const d = cloudD(poly, C.chord), g = el('g', { class: 'cloud', opacity: lift.toFixed(3) }, D.marks);
      const halo = el('path', { d, fill: 'none', stroke: PAPER, 'stroke-width': 10, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
      const ink = el('path', { d, fill: 'none', stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
      const len = ink.getTotalLength();
      if (k < 1) [halo, ink].forEach(p => { p.setAttribute('stroke-dasharray', `${(k * len).toFixed(1)} ${len.toFixed(1)}`); });
      if (k > 0 && k < 1) { const q = ink.getPointAtLength(k * len); pen = [q.x, q.y]; }
      out.clouds.push(ink);
    });
    // the note, written in the nearest empty floor; then it files up into its row in the band
    let noteEl = null;
    if (nk > 0) {
      const r = REC[L.row], [nx, ny] = C.note, note = document.createElement('div');
      note.className = 'note'; note.style.left = nx + 'px'; note.style.top = ny + 'px';
      note.innerHTML = `<div class="ln h"><span class="clip"><span class="glyph">${GLYPH[r.mark](34)}</span><b>${esc(r.what)}</b></span></div>
        <div class="ln s"><span class="clip">${esc(r.verb)} by Synapse in ${esc(r.secs)}</span></div>
        <div class="ln y"><span class="clip"><span class="lab">Yes from</span><span class="sig${r.hand === 'theo' ? ' theo' : ''}">${esc(r.who)}</span><span class="mut">${esc(r.when)}</span></span></div>`;
      (fk > 0 ? D.flying : D.floor).appendChild(note); noteEl = note;
      // the pen writes it line by line (each line revealed left to right)
      const lines = [...note.querySelectorAll('.clip')], per = 1 / lines.length;
      let head = null;
      lines.forEach((c, i) => {
        const q = clamp((nk - i * per) / per);
        c.style.clipPath = q >= 1 ? '' : `inset(-6px ${((1 - q) * 100).toFixed(2)}% -6px -2px)`;
        if (q > 0 && q < 1) { const nb = { x: nx + c.offsetLeft + c.offsetWidth * q, y: ny + c.offsetTop + c.offsetHeight * .8 }; head = [nb.x, nb.y]; }
      });
      if (head) pen = head;
      // its leader to the change (the nearest cloud), drawn with the note
      if (fk <= 0 && polys.length) {
        const nb = { x0: nx, y0: ny, x1: nx + note.offsetWidth, y1: ny + note.offsetHeight };
        // one leader, to the nearest of its clouds (two keys: the others are the same ink at the same moment)
        const ctr = poly => [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
        const dist = poly => { const c = ctr(poly); return Math.hypot(c[0] - (nb.x0 + nb.x1) / 2, c[1] - (nb.y0 + nb.y1) / 2); };
        [polys.slice().sort((a, b) => dist(a) - dist(b))[0]].forEach(poly => {
          const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
          const ey = cy > nb.y1 ? nb.y1 : cy < nb.y0 ? nb.y0 : nb.y1 - 20;
          const ax = cy > nb.y1 || cy < nb.y0 ? clamp(cx - 90, nb.x0 + 40, nb.x1 - 70) : cx > nb.x1 ? nb.x1 : nb.x0;
          const end = nearestOn(poly, [ax, ey]), lk = clamp(nk * 3);
          const pts = [[ax, ey], [lerp(ax, end[0], lk), lerp(ey, end[1], lk)]];
          el('path', { d: dPath(pts), fill: 'none', stroke: '#fff', 'stroke-width': 7 }, D.marks);
          out.leader = el('path', { d: dPath(pts), fill: 'none', stroke: INK, 'stroke-width': 2.6 }, D.marks);
        });
      }
      // filing: the note flies up and shrinks into its row as the row's own type fades in
      if (fk > 0) {
        const row = D.band.querySelectorAll('.chg .r')[L.row];
        if (row) {
          const rb = boxIn(row), e = ease(clamp(fk / .85)), w0 = note.offsetWidth, h0 = note.offsetHeight;
          const sc = lerp(1, rb.h / h0 * 1.25, e), x = lerp(nx, rb.x + 8, e), y = lerp(ny, rb.y - 4, e);
          note.style.left = x.toFixed(1) + 'px'; note.style.top = y.toFixed(1) + 'px'; note.style.transform = `scale(${sc.toFixed(4)})`;
          note.style.opacity = (1 - clamp((fk - .7) / .3)).toFixed(3);
          if (fk < 1) pen = [x + w0 * sc + 6, y + h0 * sc * .6];
          void w0;
        }
      }
    }
    // the pen: out of the band, to the cloud, writing, home again
    const rest = PEN_REST();
    const go = clamp(L.pen), taut = clamp(st.taut);
    /* the shortcut (row 3): the pen flies out to the passage's counter end, runs along it to the stand end as the loop
       pulls taut, and arrives exactly where its cloud begins: one continuous path, rest -> counter -> stand -> cloud */
    const runAt = e => { const q = at(PASS, 1 - e), c0 = polys[0][0];
      return [q[0] + lerp(4, c0[0] - PASS[0][0], e), q[1] + lerp(-16, c0[1] - PASS[0][1], e)]; };
    if (!pen && go >= 1 && ck <= 0 && L.row === 3 && taut > 0) {   // Synapse joining the steps: the pen runs the passage
      pen = runAt(ease(taut));
    } else if (!pen && go > 0 && ck <= 0) {                // on its way out
      const first = L.row === 3 ? runAt(ease(taut)) : polys[0][0], e = ease(go);
      pen = [lerp(rest[0], first[0], e), lerp(rest[1], first[1], e) - Math.sin(Math.PI * e) * 60];
    } else if (!pen && ck >= 1 && nk <= 0) { const p0 = polys[polys.length - 1][0]; pen = p0; }
    else if (!pen && nk >= 1 && fk <= 0) {                // resting at the note's end while it holds
      const nb = noteEl ? { x: C.note[0] + noteEl.offsetWidth, y: C.note[1] + noteEl.offsetHeight } : null; if (nb) pen = [nb.x - 14, nb.y - 8];
    }
    if (pen && go > 0 && fk < 1) D.pen.innerHTML = `<g transform="translate(${pen[0].toFixed(1)},${pen[1].toFixed(1)}) rotate(32)">${NIB}</g>`;
    out.note = noteEl;
    return out;
  }
  /* a band-only landing: out of its rest beside "Synapse CLI" (pen), down to its row's YES FROM, writing the signature
     and the time (sign), resting there, and home again as the row files (file) */
  function bandPen(st) {
    const L = st.landing, go = clamp(L.pen), sg = clamp(L.sign), fk = clamp(L.file);
    if (go <= 0 || fk >= 1) return { clouds: [] };
    const row = D.band.querySelectorAll('.chg .r')[L.row]; if (!row) return { clouds: [] };
    const cell = boxIn(row.querySelector('.y')), ink = row.querySelector('.y .ink');
    const inkW = ink ? ink.offsetWidth : 200, x0 = cell.x + 14, y0 = cell.y + cell.h * .72, rest = PEN_REST();
    const q = fk > 0 ? 1 : clamp((sg - .15) / .85), head = [x0 + inkW * q, y0];
    let pen;
    if (sg <= 0) { const e = ease(go); pen = [lerp(rest[0], x0, e), lerp(rest[1], y0, e) - Math.sin(Math.PI * e) * 34]; }
    else if (fk <= 0) pen = head;
    else { const e = ease(fk); pen = [lerp(head[0], rest[0], e), lerp(head[1], rest[1], e) - Math.sin(Math.PI * e) * 34]; }
    D.pen.innerHTML = `<g transform="translate(${pen[0].toFixed(1)},${pen[1].toFixed(1)}) rotate(32) scale(.72)">${NIB}</g>`;
    return { clouds: [] };
  }
  function nearestOn(poly, p) {
    let best = null, bd = 1e9;
    poly.concat([poly[0]]).forEach((a, i, arr) => { if (!i) return; const b = arr[i - 1], dx = a[0] - b[0], dy = a[1] - b[1], l2 = dx * dx + dy * dy;
      const t = l2 ? clamp(((p[0] - b[0]) * dx + (p[1] - b[1]) * dy) / l2) : 0, q = [b[0] + dx * t, b[1] + dy * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < bd) { bd = d; best = q; } });
    return best;
  }
  function boxIn(e) { const b = e.getBoundingClientRect(), sb = D.stage.getBoundingClientRect(), sc = sb.width / 1920 || 1; return { x: (b.left - sb.left) / sc, y: (b.top - sb.top) / sc, w: b.width / sc, h: b.height / sc }; }

  /* ======================= THE ASKS, pinned to their rooms (the app's card) ======================= */
  const ICON = {
    key: `<svg width="26" height="26" viewBox="0 0 24 24"><g fill="none" stroke="#87590F" stroke-width="2.2" stroke-linecap="round"><circle cx="7" cy="15" r="4.2"/><path d="M10 12 20 4M16.5 7.2l2.6 2.6M14.3 9.2l1.8 1.8"/></g></svg>`,
    order: `<svg width="26" height="26" viewBox="0 0 24 24"><g fill="none" stroke="#87590F" stroke-width="2" stroke-linejoin="round"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></g></svg>`,
    shortcut: `<svg width="28" height="26" viewBox="0 0 26 24"><line x1="3" y1="12" x2="23" y2="12" stroke="#87590F" stroke-width="6" stroke-linecap="round"/><line x1="6" y1="12" x2="20" y2="12" stroke="#F1E5C9" stroke-width="1.6" stroke-dasharray="3 2.5"/></svg>`,
  };
  const CARD_OF = { ordering: 'ordering', texting: 'texting', marking: 'marking', assign: 'assign', order: 'order', shortcut: 'shortcut' };
  function pinCard(p) {
    const c = RUN.cards[CARD_OF[p.card]]; if (!c) return null;
    // compact (no kind line, a smaller ask) by default in the counter's and the workshop's floor, where it must clear the
    // card file, the phone and the loop; compact: false for the full card
    const compact = p.compact != null ? !!p.compact : /^(counter|counter2|workshop)$/.test(p.at || 'counter');
    const div = document.createElement('div'); div.className = 'pin' + (compact ? ' compact' : ''); div.dataset.card = p.card;
    const done = clamp(p.done), press = clamp(p.press);
    let body = '';
    // the order's slip (its ask already names the item): who from, and what it costs
    if (c.kind === 'order') body = `<div class="body"><div class="row"><span class="k">From</span><span>${esc(c.from)}</span></div><div class="row"><span class="k">Cost</span><span class="big">${esc(c.total)}</span><span>${esc(c.each)}</span></div></div>`;
    if (c.kind === 'shortcut') body = `<div class="body"><div class="chain">${RUN.revs[3].steps.map((w, i) => (i ? '<span class="a">›</span>' : '') + `<span class="n">${esc(w)}</span>`).join('')}</div></div>`;
    const ask = `<div class="head"><span class="tile">${ICON[c.kind === 'key' ? 'key' : c.kind]}</span><div><p class="ask">${esc(c.ask)}</p><div class="kind">${esc(c.tier)}</div></div></div>${body}
      <div class="actions"><span class="hint">${esc(c.hint)}</span><span class="btn no">${esc(c.no)}</span><span class="btn yes" style="${press > 0 ? `filter:brightness(${(1 - .25 * press).toFixed(3)});transform:scale(${(1 - .04 * press).toFixed(4)})` : ''}">${esc(c.yes)}</span></div>`;
    // once answered it becomes one kept line, as the app's card does (ui/app.js keptLine)
    const keptWhat = c.kind === 'key' ? ['Key given', c.opens] : c.kind === 'shortcut' ? ['You said yes to a shortcut', c.title] : ['You said yes', c.item];
    const kept = `<div class="kept"><span><b>${esc(keptWhat[0])}</b>: ${esc(keptWhat[1])}</span>${p.stamp ? `<span class="stamp">${esc(p.stamp)}</span>` : ''}</div>`
      + (p.live ? `<div class="live"><span>${esc(p.live[0])}</span><span class="stamp">${esc(p.live[1] || '')}</span></div>` : '');
    div.innerHTML = done >= 1 ? kept : ask;
    if (done > 0 && done < 1) div.style.opacity = (1 - done).toFixed(3);
    return div;
  }
  function pins(st) {
    const list = (st.pins || []).filter(p => p && clamp(p.k == null ? 1 : p.k) > 0);
    if (list.length > 2) console.error('[martin-sheet] rule 20: at most two asks at a time, got ' + list.length);
    let below = null; const out = [];
    for (const p of list) {
      const spot = FLOOR[p.at] || FLOOR.counter, div = pinCard(p); if (!div) continue;
      const w = p.w || spot[2]; div.style.width = w + 'px'; div.style.left = spot[0] + 'px';
      D.floor.appendChild(div);
      const y = spot[1] != null ? spot[1] : (below != null ? below + 10 : FLOOR.counter[1]);
      div.style.top = y + 'px';
      const k = ease(clamp(p.k == null ? 1 : p.k)), o = clamp(p.out);
      const tf = [];
      if (k < 1) { tf.push(`translateY(${((1 - k) * 22).toFixed(1)}px)`); div.style.opacity = String(+(Math.min(+div.style.opacity || 1, k)).toFixed(3)); }
      if (o > 0) {
        if (p.card === 'order') {                          // the order goes out through the back door into the lane
          const e = ease(o), tx = lerp(0, 1830 - spot[0] - w * .2, e), ty = lerp(0, DOORS.back[1] - y - 30, e);
          tf.push(`translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${lerp(1, .2, clamp(o * 1.6)).toFixed(4)})`);
          div.style.transformOrigin = '0 0'; div.style.opacity = (1 - clamp((o - .75) / .25)).toFixed(3);
        } else { tf.push(`scale(${lerp(1, .94, o).toFixed(4)})`); div.style.opacity = (1 - o).toFixed(3); }
      }
      if (tf.length) div.style.transform = tf.join(' ');
      below = y + div.offsetHeight;
      out.push(div);
    }
    return out;
  }
  // the texts at the phone: three the long way, then Tom's (the composed step's own plainer words)
  function bubbles(st) {
    const B = st.bubbles || {}, list = RUN.handbacks.concat([RUN.composed]), out = [];
    list.forEach((h, i) => {
      const k = clamp(B[h.job]); if (k <= 0) return;
      const div = document.createElement('div'); div.className = 'bubble'; div.dataset.job = h.job;
      div.textContent = h.text; div.style.width = '272px'; div.style.left = '186px'; div.style.top = (690 - i * 50) + 'px';
      const e = easeOut(k); div.style.opacity = Math.min(1, k * 2).toFixed(3); if (e < 1) div.style.transform = `scale(${lerp(.6, 1, e).toFixed(4)})`;
      D.floor.appendChild(div); out.push(div);
    });
    return out;
  }

  /* ======================= SCENE 6: the copy (tracing paper and pencil), then ink ======================= */
  function tracing(st) {
    const t = st.tracing, g = D.pencil;
    [...g.childNodes].forEach(n => { if (n.nodeName !== 'defs') n.remove(); });
    if (!t || !(t.k > 0) || clamp(t.lift) >= 1) { D.trace.style.display = 'none'; return; }
    const k = ease(clamp(t.k)), lift = ease(clamp(t.lift));
    D.trace.style.display = 'block';
    D.trace.style.transform = `translateY(${((1 - k) * -30 + lift * -60).toFixed(1)}px) scale(${(1 + lift * .015).toFixed(4)})`;
    D.trace.style.opacity = (Math.min(1, k * 1.4) * (1 - lift)).toFixed(3);
    D.trace.querySelector('.tab').textContent = 'A copy. Yours stays as it is.';
    // the pencil: the walls of Theo's room (read), a ring round his label (read), the room inside his outline (write),
    // then three empty gauges, one per mechanic (the checks)
    const s = clamp(t.strokes), pg = el('g', { filter: 'url(#lead)', fill: 'none', stroke: LEAD, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: (1 - lift).toFixed(3) }, g);
    const R = { x0: 944, y0: 304, x1: 1152, y1: 544 };
    const strokes = [
      ['p', `M${R.x0 - 6} ${R.y1} H${R.x1 + 6}`, .06, 2.2], ['p', `M${R.x1} ${R.y1 + 6} V${R.y0 - 6}`, .05, 2.2], ['p', `M${R.x0} ${R.y0 - 6} V${R.y1 + 6}`, .05, 2.2],
      ['p', 'M960 400 C 958 384, 1012 378, 1072 382 C 1128 386, 1136 400, 1134 432 C 1132 462, 1096 466, 1040 466 C 980 466, 952 456, 954 430 C 955 410, 962 400, 984 396', .12, 2.6],
      ['t', 'Workload', 962, 352, 34, .14],
      ['g', 'Dev', 0, .12], ['g', 'Ravi', 1, .12], ['g', 'Priya', 2, .12],
    ];
    const tot = strokes.reduce((a, x) => a + x[x[0] === 'g' ? 3 : x[0] === 't' ? 5 : 2], 0);
    let acc = 0, tip = null;
    for (const sk of strokes) {
      const w = sk[sk[0] === 'g' ? 3 : sk[0] === 't' ? 5 : 2] / tot, q = clamp((s - acc) / w); acc += w;
      if (q <= 0) continue;
      if (sk[0] === 'p') { const p = el('path', { d: sk[1], 'stroke-width': sk[3] }, pg); const L = p.getTotalLength(); if (q < 1) { p.setAttribute('stroke-dasharray', `${(q * L).toFixed(1)} ${L.toFixed(1)}`); const h = p.getPointAtLength(q * L); tip = [h.x, h.y]; } }
      if (sk[0] === 't') { const tt = text(pg, sk[2], sk[3], sk[1], { 'font-family': FONT.martin, 'font-size': sk[4], 'font-weight': 400, fill: LEAD, stroke: 'none', 'letter-spacing': '0.06em' });
        if (q < 1) { const cid = 'pc' + Math.round(q * 999); const cp = el('clipPath', { id: cid }, pg); const w2 = tt.getComputedTextLength(); el('rect', { x: sk[2] - 2, y: sk[3] - sk[4], width: (w2 + 4) * q, height: sk[4] * 1.4 }, cp); tt.setAttribute('clip-path', `url(#${cid})`); tip = [sk[2] + w2 * q, sk[3]]; } }
      if (sk[0] === 'g') {                                 // an empty gauge: the name, a bar outline as long as his week
        const r = RUN.workload.rows[sk[2]], y = 488 + sk[2] * 19, x = 1004, wbar = r.capacity * 3.6;
        const tt = text(pg, 960, y + 5, r.name, { 'font-family': FONT.martin, 'font-size': 16, fill: LEAD, stroke: 'none' });
        const p = el('path', { d: `M${x} ${y - 5} h${wbar} v10 h${-wbar} Z`, 'stroke-width': 1.6 }, pg), L = p.getTotalLength();
        if (q < 1) { p.setAttribute('stroke-dasharray', `${(q * L).toFixed(1)} ${L.toFixed(1)}`); const h = p.getPointAtLength(q * L); tip = [h.x, h.y]; tt.setAttribute('opacity', clamp(q * 3).toFixed(2)); }
      }
    }
    if (tip) {                                             // the pencil's point (brass where he's working)
      el('circle', { cx: tip[0], cy: tip[1], r: 9, fill: '#D3A14A', opacity: .22, stroke: 'none' }, g);
      el('circle', { cx: tip[0], cy: tip[1], r: 3.6, fill: '#D3A14A', stroke: 'none' }, g);
    }
  }

  /* ======================= RENDER ======================= */
  let last = {};
  function render(state) {
    const st = Object.assign({}, state || {}), s = defaults(st);
    last = s;
    D.floor.innerHTML = ''; D.flying.innerHTML = ''; D.marks.innerHTML = ''; D.pen.innerHTML = '';
    band(s);
    if (OPT.plan) plan(s);
    tracing(s);
    const pinned = OPT.plan ? pins(s) : [];
    const bub = OPT.plan ? bubbles(s) : [];
    const mk = marks(s);
    if (OPT.plan) check(s, { pinned, bub, mk });
    return api.problems;
  }

  /* ======================= RECTS, CAMS, THE OVERLAP CHECK ======================= */
  const svgBox = e => { const b = e.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
  const svgBox2 = e => boxIn(e);                     // a transformed group: its box on the page
  function rects() {
    const R = {}, pr = id => { const p = W.building.rooms[id].poly.map(q => T(q[0], q[1])); const xs = p.map(q => q[0]), ys = p.map(q => q[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
    ['shop', 'office', 'reports', 'workshop', 'stockroom', 'goodsin'].forEach(id => { R['room.' + id] = pr(id); });
    R['room.workshop.floor'] = { x: 680, y: 592, w: 680, h: 432 };              // the workshop's main floor (below the office)
    R['reports.outline'] = pr('reports');
    const door = (id, x, y, w, h) => { R['door.' + id] = { x, y, w, h }; };
    door('front', 150, 840, 20, 88); door('arch', 672, 656, 16, 192); door('back', 1752, 776, 20, 176); door('office', 672, 400, 16, 72);
    door('stock', 1352, 400, 16, 80); door('lobby', 1352, 800, 16, 96);
    for (const [d, p] of Object.entries(DOORS)) R['key.' + d] = { x: p[0] - 24, y: p[1] - 24, w: 48, h: 48 };
    for (const [n, p] of Object.entries(STANDS)) R['stand.' + n.toLowerCase()] = { x: p[0] - 60, y: p[1] - 40, w: 120, h: 110 };
    R['passage.stand'] = { x: PASS[0][0] - 14, y: PASS[0][1] - 14, w: 28, h: 28 };
    R['passage.counter'] = { x: PASS[PASS.length - 1][0] - 14, y: PASS[PASS.length - 1][1] - 14, w: 28, h: 28 };
    R['passage'] = bboxOf(ribbon(PASS, 16));
    R['rail'] = { x: RAIL.x0, y: RAIL.y - 30, w: RAIL.x1 - RAIL.x0, h: 76 };
    R['rail.ready'] = { x: RAIL.ready[0] - 4, y: RAIL.y - 30, w: RAIL.ready[1] - RAIL.ready[0] + 34, h: 76 };
    R['counter.cardfile'] = { x: CARDFILE[0] - 26, y: CARDFILE[1] - 24, w: 52, h: 44 };
    R['counter.phone'] = { x: PHONE[0] - 14, y: PHONE[1] - 23, w: 28, h: 46 };
    R['drawer1'] = { x: DRAWER[0] - 10, y: DRAWER[1] - 10, w: 20, h: 20 };
    R['band'] = { x: BAND.x, y: BAND.y, w: BAND.w, h: BAND.h };
    if (D) {
      const cells = D.band.querySelectorAll(':scope > .c');
      ['band.shop', 'band.by', 'band.use', 'band.changes'].forEach((n, i) => { if (cells[i]) R[n] = boxIn(cells[i]); });
      const t = D.band.querySelector('.time'); if (t) R['band.clock'] = boxIn(t);
      D.band.querySelectorAll('.chg .r').forEach((r, i) => { R['band.row' + (i + 1)] = boxIn(r); });
      const pr2 = D.band.querySelector('.pen-rest'); if (pr2) R['band.pen'] = boxIn(pr2);
      const bm = D.plan.querySelector('.bell .bell-mark'); if (bm) R['bell'] = svgBox(bm);
      const bc = D.plan.querySelector('.bell .bell-caption'); if (bc) R['bell.caption'] = svgBox(bc);
      D.plan.querySelectorAll('.lbl[data-room]').forEach(l => { R['label.' + l.dataset.room] = svgBox(l); });
      D.plan.querySelectorAll('.dots[data-room]').forEach(l => { if (l.childNodes.length) R['dots.' + l.dataset.room] = svgBox(l); });
      D.floor.querySelectorAll('.pin').forEach(p => { R['pin.' + p.dataset.card] = boxIn(p); });
      D.floor.querySelectorAll('.note').forEach(p => { R['note'] = boxIn(p); });
    }
    for (const [n, f] of Object.entries(FLOOR)) if (f[1] != null) R['floor.' + n] = { x: f[0], y: f[1], w: f[2], h: 200 };
    for (const [r, c] of Object.entries(CHANGE)) { R['note.row' + (+r + 1)] = { x: c.note[0], y: c.note[1], w: 400, h: 140 }; R['cloud.row' + (+r + 1)] = bboxOf([].concat(...c.clouds())); }
    return R;
  }
  function bboxOf(pts) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; }
  /* The push framings (proposal 2, rule 7): film cameras [x, y, s] (the source point at the frame centre, zoom s), each
     <= 1.6x and each keeping a neighbouring wall or label in frame. `view` is what the frame shows, clamped as the
     engine clamps it (shots.js frameImg). */
  const CAMS = {
    wide: [960, 540, 1],
    backOffice: [800, 652, 1.45],          // scene 3: the walk to drawer 1, the pads note in Theo's Reports space; Shop and Workshop labels in frame
    backHalf: [1560, 640, 1.6],            // scene 4: the key turning at the back door, its note in the stockroom; Stockroom and Back door labels
    backDoorCard: [1530, 640, 1.5],        // scene 4: the order card pinned at the back, the back door and the lane
    counter: [520, 655, 1.45],             // scene 5: the cards and notes in the counter's floor, the arch key, Workshop label in frame
    wing: [800, 700, 1.36],                 // scene 5: the laps (counter, arch, rail, stands), the front door's key and its cloud whole
    passage: [720, 680, 1.4],              // scene 5: the passage drawn, both ends in frame, the shortcut's note
    tom: [800, 720, 1.35],                 // scene 5: Tom's one step, both ends of the passage, READY and the phone
    newRoom: [996, 360, 1.5],              // scene 6: the new room, its note and its row in the band (frame edges on the band's rules)
    tracing: [1000, 618, 1.6],             // scene 6: the pencil in Theo's outline, the tab, the back office and Workshop labels
    workshop: [1010, 760, 1.5],            // scene 6: the hours under the stands, the tickets moving, the assign card
  };
  const camView = ([x, y, s]) => { const w = 1920 / s, h = 1080 / s; const x0 = clamp(x - w / 2, 0, 1920 - w), y0 = clamp(y - h / 2, 0, 1080 - h); return { x: x0, y: y0, w, h }; };

  function checkCam(cam) {
    const c = typeof cam === 'string' ? CAMS[cam] : cam, v = camView(c), out = [];
    if (c[2] > 1.6) out.push(`zoom ${c[2]} is over 1.6x (rule 7)`);
    if (v.y > BAND.y + 2 && v.y < BAND.y + BAND.h) out.push(`the frame's top edge (y ${v.y.toFixed(0)}) cuts across the band's rows`);
    const R = rects(), whole = Object.entries(R).filter(([n, b]) => /^label\./.test(n) && b.x >= v.x && b.y >= v.y && b.x + b.w <= v.x + v.w && b.y + b.h <= v.y + v.h).map(([n]) => n.slice(6));
    if (c[2] > 1.001 && whole.length < 1) out.push('no room label whole in frame');
    return { view: v, labels: whole, problems: out };
  }
  const inter = (a, b, pad = 0) => a && b && a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  const seen = new Set();
  function check(s, o) {
    const R = rects(), probs = [];
    const keep = Object.entries(R).filter(([n]) => /^(label\.|dots\.)/.test(n)).map(([n, b]) => [n, b]);
    D.plan.querySelectorAll('.lbl.stand, .lbl.street, .lbl.ready').forEach((l, i) => keep.push([(l.classList.contains('street') ? 'street' : l.classList.contains('ready') ? 'READY' : 'stand') + i, svgBox(l)]));
    // the walk (his morning walk, or the laps): sample points
    const walkPts = [];
    D.plan.querySelectorAll('.walk path:last-of-type, .trail path').forEach(p => { const L = p.getTotalLength(); for (let d = 0; d <= L; d += 6) { const q = p.getPointAtLength(d); walkPts.push([q.x, q.y]); } });
    // clouds never cross a label, a dot row or the walk
    (o.mk.clouds || []).forEach(c => {
      const L = c.getTotalLength(), hits = new Set();
      for (let d = 0; d <= L; d += 4) {
        const q = c.getPointAtLength(d);
        for (const [n, b] of keep) if (q.x > b.x - 3 && q.x < b.x + b.w + 3 && q.y > b.y - 3 && q.y < b.y + b.h + 3) hits.add(n);
        if (walkPts.some(w => Math.hypot(w[0] - q.x, w[1] - q.y) < 6)) hits.add('the walk');
      }
      hits.forEach(n => probs.push(`cloud (row ${s.landing.row + 1}) crosses ${n}`));
    });
    if (o.mk.leader) { const c = o.mk.leader, L = c.getTotalLength(), hits = new Set();
      for (let d = 0; d <= L; d += 4) { const q = c.getPointAtLength(d); for (const [n, b] of keep) if (q.x > b.x - 2 && q.x < b.x + b.w + 2 && q.y > b.y - 2 && q.y < b.y + b.h + 2) hits.add(n); }
      hits.forEach(n => probs.push(`the note's leader crosses ${n}`)); }
    // notes, asks and texts sit in empty floor: off labels, dot rows, the bell and its caption, and each other
    const floor = [];
    if (o.mk.note && !(s.landing.file > 0)) floor.push(['note (row ' + (s.landing.row + 1) + ')', boxIn(o.mk.note)]);
    o.pinned.forEach(p => floor.push(['ask ' + p.dataset.card, boxIn(p)]));
    o.bub.forEach(b => floor.push(['text ' + b.dataset.job, boxIn(b)]));
    const pz = D.plan.querySelector('.pads-sticker'); if (pz) floor.push(['the pads note', svgBox2(pz)]);
    const bellB = [R.bell && ['the bell', R.bell], R['bell.caption'] && ['his caption', R['bell.caption']]].filter(Boolean);
    D.plan.querySelectorAll('.key-disc').forEach((k, i) => bellB.push(['a key', svgBox(k)]));
    if (R['bell.caption']) for (const [n, b] of keep) if (inter(R['bell.caption'], b, -2)) probs.push(`his caption overlaps ${n}`);
    floor.forEach(([n, b], i) => {
      for (const [m, c] of keep.concat(bellB)) if (inter(b, c, -2)) probs.push(`${n} overlaps ${m}`);
      floor.forEach(([m, c], j) => { if (j > i && inter(b, c, -2)) probs.push(`${n} overlaps ${m}`); });
      if (walkPts.some(w => w[0] > b.x && w[0] < b.x + b.w && w[1] > b.y && w[1] < b.y + b.h)) probs.push(`${n} covers the walk`);
      if (b.y < BAND.y + BAND.h) probs.push(`${n} runs into the band`);
    });
    api.problems = [...new Set(probs)];
    api.problems.forEach(p => { if (!seen.has(p)) { seen.add(p); console.error('[martin-sheet] ' + p); } });
  }

  /* presets: the review stills and a starting point for each scene's states (the scenes drive their own) */
  const H0 = RUN.handbacks;
  const PRESETS = {
    monday: { clock: '08:53', upto: 0, focus: 'workshop', bell: [7.3, 8.05], caption: 'Looking at repair jobs due on Tue 24 Nov', walk: { k: .002 } },
    pads: { clock: '08:54', upto: 0, focus: 'office', bell: 'walk', walk: { k: fracOf(MORNING.map(p => T(p[0], p[1])), 4) }, caption: 'Looking at repair job 4478', captionSide: 'ul', pads: 1 },
    keyTurn: { clock: '08:55', upto: 0, focus: 'goodsin', bell: [18.15, 7.25], walk: { k: 1, fade: 1 }, moment: 'synUnlock', keys: { back: { turn: 1 } },
      pending: { row: 1, yes: 1 }, landing: { row: 1, pen: 1, cloud: 1, note: 1, file: 0 }, caption: 'Fitting the new key', captionSide: 'l' },
    orderPinned: { clock: '08:56', upto: 1, focus: 'goodsin', bell: [18.15, 7.25], walk: { k: 1, fade: 1 }, pins: [{ card: 'order', at: 'backdoor' }] },
    shortcutAsked: { clock: '14:20', upto: 2, focus: 'workshop', rail: 1, counter: 1, lap: 3, bell: [10.6, 7.0], ready: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 },
      bubbles: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 }, pins: [{ card: 'shortcut', at: 'counter' }] },
    keysAsked: { clock: '14:20', upto: 1, focus: 'shop', bell: [10.6, 6.9], rail: 1, counter: 1, pins: [{ card: 'texting', at: 'counter' }, { card: 'marking', at: 'counter2' }] },
    laps: { clock: '14:20', upto: 2, focus: 'workshop', rail: 1, counter: 1, lap: 3, bell: [10.6, 7.0], ready: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 },
      bubbles: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 } },
    lapsStations: { clock: '14:20', upto: 2, focus: 'workshop', rail: 1, counter: 1, lap: 3, bell: [10.6, 7.0], stations: 4, ready: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 },
      bubbles: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 } },
    tautMid: { clock: '14:20', upto: 2, focus: 'workshop', rail: 1, counter: 1, lap: 3, taut: .55, beads: .3, bell: [10.6, 7.0], ready: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 },
      bubbles: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 }, pins: [{ card: 'shortcut', at: 'counter', done: 1, live: ['Joining the steps into one', '0:23'] }], landing: { row: 3, pen: 1 } },
    tautDone: { clock: '14:20', upto: 2, focus: 'workshop', rail: 1, counter: 1, lap: 3, taut: 1, beads: 1, lettering: 1, bell: [10.6, 7.0], ready: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 },
      bubbles: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 }, landing: { row: 3, pen: 1, cloud: 1, note: 1 } },
    tomStep: { clock: '14:20', upto: 3, focus: 'workshop', bell: 'step', step: .55, ready: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1, [RUN.composed.job]: 0 },
      bubbles: { [H0[0].job]: 1, [H0[1].job]: 1, [H0[2].job]: 1 } },
    tracingMid: { clock: '16:14', upto: 3, focus: null, pending: { row: 4, say: 'on a copy' }, tracing: { k: 1, strokes: .62 } },
    inked: { clock: '16:16', upto: 3, focus: 'reports', room: 1, sticker: 1, bell: [11.1, 2.1], landing: { row: 4, pen: 1, cloud: 1, note: 1 } },
    hours: { clock: '16:16', upto: 4, focus: 'workshop', hours: 1, bell: [8.2, 6.9] },
    assignPinned: { clock: '16:21', upto: 4, focus: 'workshop', hours: 1, bell: [8.2, 6.4], pins: [{ card: 'assign', at: 'workshop' }] },
    final: { clock: '16:21', upto: 5, focus: 'workshop', hours: 1, bell: [13.0, 6.9] },
    // rule 19 in steps (scene 4's key): the pen out of the band, the cloud half inked, the note half written, filing
    landingPen: { clock: '08:55', upto: 0, focus: 'goodsin', bell: [18.15, 7.25], walk: { k: 1, fade: 1 }, moment: 'synUnlock', keys: { back: { turn: 1 } }, landing: { row: 1, pen: .5 } },
    landingCloud: { clock: '08:55', upto: 0, focus: 'goodsin', bell: [18.15, 7.25], walk: { k: 1, fade: 1 }, moment: 'synUnlock', keys: { back: { turn: 1 } }, landing: { row: 1, pen: 1, cloud: .55 } },
    landingWrite: { clock: '08:55', upto: 0, focus: 'goodsin', bell: [18.15, 7.25], walk: { k: 1, fade: 1 }, moment: 'synUnlock', keys: { back: { turn: 1 } }, landing: { row: 1, pen: 1, cloud: 1, note: .55 } },
    landingFile: { clock: ['08:55', '08:56', .5], upto: 0, focus: 'goodsin', bell: [18.15, 7.25], walk: { k: 1, fade: 1 }, moment: 'synUnlock', keys: { back: { turn: 1 } }, landing: { row: 1, pen: 1, cloud: 1, note: 1, file: .55 } },
    // a band-only landing (row 5, Reassigning jobs, 16:21): the pen down to the row, the signature, the row filing
    assignBandPen: { clock: '16:21', upto: 4, focus: 'workshop', hours: 1, moves: 1, bell: [13.0, 6.9], landing: { row: 5, band: true, pen: .6 } },
    assignBandSign: { clock: '16:21', upto: 4, focus: 'workshop', hours: 1, moves: 1, bell: [13.0, 6.9], landing: { row: 5, band: true, pen: 1, sign: .6 } },
    assignBandFile: { clock: '16:21', upto: 4, focus: 'workshop', hours: 1, moves: 1, bell: [13.0, 6.9], landing: { row: 5, band: true, pen: 1, sign: 1, file: .5 } },
    keyTurning: { clock: '08:55', upto: 0, focus: 'goodsin', bell: [18.15, 7.25], walk: { k: 1, fade: 1 }, keys: { back: { turn: .5 } }, pending: { row: 1, yes: .5 }, caption: 'Fitting the new key', captionSide: 'l' },
    keysNote: { clock: '14:20', upto: 1, focus: 'shop', moment: 'synKeys', bell: [10.6, 6.9], rail: 1, counter: 1, landing: { row: 2, pen: 1, cloud: 1, note: 1 } },
    assignNote: { clock: '16:21', upto: 4, focus: 'workshop', moment: 'synReassign', hours: 1, bell: [8.2, 6.9], keys: { arch: { flash: .4 } }, landing: { row: 5, pen: 1, cloud: 1, note: 1 } },
  };

  const api = { mount, render, rects, cams: CAMS, camView, checkCam, presets: PRESETS, problems: [], record: REC, glyph: GLYPH,
    geometry: { X0, Y0, S, T, DOORS, STANDS, RAIL, CARDFILE, PHONE, LOOP, PASS, BEADS, MORNING, FLOOR, CHANGE, BAND } };
  window.SHEET = api;
})();
