/* 6. A room Theo never built. Mon 23 Nov, 16:08-16:21. The v3 picture follows film_v3 PLAN's Build table on the
 * clock's build_* marks; the dialogue is untouched. Dusk: the lamp clicks on (s6_lamp_on) -> the sticky note ->
 * Theo's Reports (coming soon!!) page: Martin's hand taps the tab, nothing happens -> the dusk desk, a slow push to the
 * monitor, his window open beside Theo's page -> the real app (R9): his words, on "copy" the live line -> on a copy:
 * tracing paper over Martin's plan, the Workload room drawn in pencil, its endpoint typed, the files counting -> the
 * steps tick in the real app, the timer time-cut -> back on the copy: Detail A's bars run, Dev's past his 20 h,
 * Theo's checks stamped (19 of his, 4 new), 23 PASSED on the thump -> "Done." the real Build card (R10) -> his
 * glasses -> its checks -> his hand rises, hesitates over "Yes, add it", the click on "fussy" -> Theo's page reloads,
 * the tab turns Reports (the lift), his Workload table, the push to Dev's row -> his world: the room fills, NEW,
 * Synapse's cloud, the corner, Rev E stamped -> the workshop with each mechanic's week -> "Good idea." the plan's key
 * card, clicked -> Rev F in the wide, the two records answered -> Theo's Jobs page, Dev -> Priya -> the empty chair
 * at dusk, the lamp on. */
(function () {
  const C = CUES.scenes[5], S = C.start, E = C.end, FI = .4;
  const LATE = 'sepia(.35) saturate(1.15) hue-rotate(-12deg) brightness(.93)';
  let run, rv = {};

  /* 6.5 The change, drafted on a copy. Martin's plan (comp/martin-build, the room still "Reports, planned 2011") under
   * a sheet of tracing paper (in on build_plan); from build_code, in pencil, the Workload room beside the back office:
   * its walls and door (sheet 1, routes_reports.py), Detail A ruled for each mechanic's week (sheet 2, services.py),
   * then its measure and notes (sheet 3, tests/test_workload.py); the title block counts each file's lines as he draws;
   * one line of the change typed in the margin (its endpoint). v3: after the steps tick in the real app, back here
   * (build_stamps): Detail A's bars run, Dev's past his 20 h into the hatch, while Theo's checks land as stamps (19 of
   * his, 4 new) and the approval thumps down on build_passed: 23 PASSED. Every figure from data/film-run.js. Brass only
   * where he is working (the pencil's point, the typing head). In the comp's source px; a pure function of t. */
  function drafting(layer, T) {
    const INK = '#1D1B17', LEAD = '#2E2B26', BRASS = '#D3A14A', BLUE = '#173C72', ROSE = '#B0285F', GREEN = '#2F6B25';
    const X0 = 46, Y0 = 124, SW = 1300, SH = 924;                      // the sheet, in layer px
    const R = window.FILM_RUN, CK = R.build.checks, NCK = CK.total;
    const A = T.slide, PH = [[T.code, .95], [T.code + .95, 1.2], [T.code + 2.15, 1.1], [T.stamps + .05, 1.3]];   // sheets 1..3, then the bars
    const STAMP = (T.passed - .3 - (T.stamps + .12)) / NCK, ST0 = T.stamps + .12, APPROVE = T.passed - .08;
    // the working frame after the push is x 408..1920, y 175..1025: the title block sits in the sheet's bottom-right
    // corner, the approval just above it, the margin slip right of the sheet
    const TB = [600, 738, 716, 252], OK = [998, 646], STRIP = [1386, 226, 470];
    const INKMASK = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260">' +
      '<filter id="i" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="23" stitchTiles="stitch"/>' +
      '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4 3.0"/></filter><rect width="260" height="260" filter="url(#i)"/></svg>') + '")';
    const NOISE = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300">' +
      '<filter id="n" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="11" stitchTiles="stitch"/>' +
      '<feColorMatrix values="0 0 0 0 .42  0 0 0 0 .38  0 0 0 0 .30  0 0 0 1.1 -.42"/></filter>' +
      '<filter id="c" x="0" y="0"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="4" stitchTiles="stitch"/>' +
      '<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 .98  0 0 0 .9 -.25"/></filter>' +
      '<rect width="300" height="300" filter="url(#c)"/><rect width="300" height="300" filter="url(#n)"/></svg>') + '")';
    if (!document.getElementById('s6-drafting')) el('style', { attrs: { id: 's6-drafting' }, html: `
      .dr-sheet{left:${X0}px;top:${Y0}px;width:${SW}px;height:${SH}px;background:rgba(250,248,241,.78);
        backdrop-filter:blur(1.6px) saturate(.7);-webkit-backdrop-filter:blur(1.6px) saturate(.7);
        box-shadow:0 22px 48px rgba(52,40,20,.15),0 2px 6px rgba(52,40,20,.10);outline:1px solid rgba(140,128,104,.22);transform-origin:710px 252px}
      .dr-sheet>*{position:absolute}
      .dr-grain{left:0;top:0;width:100%;height:100%;background-image:${NOISE};background-size:300px 300px;mix-blend-mode:multiply;opacity:.55}
      .dr-tape{position:absolute;width:138px;height:38px;background:rgba(232,221,190,.84);box-shadow:0 1px 2px rgba(60,45,20,.14);
        clip-path:polygon(0 4%,8% 0,17% 6%,26% 1%,35% 5%,46% 0,57% 5%,68% 1%,79% 6%,90% 0,100% 5%,100% 95%,91% 100%,80% 94%,69% 99%,58% 95%,47% 100%,36% 95%,25% 99%,14% 94%,5% 100%,0 96%)}
      .dr-sheet svg{left:0;top:0;overflow:visible}
      .dr-tb{left:${TB[0] - X0}px;top:${TB[1] - Y0}px;width:${TB[2]}px;height:${TB[3]}px;border:2px solid ${INK};background:rgba(251,249,243,.9);
        display:flex;flex-direction:column;color:${INK};font-family:"Gill Sans MT","Gill Sans","Segoe UI",sans-serif}
      .dr-tb>div{padding:0 16px}
      .dr-tb .hd{display:flex;align-items:baseline;gap:12px;border-bottom:1.5px solid ${INK};height:37px;line-height:36px;flex:none}
      .dr-tb .hd b{font-size:22px;font-weight:700;letter-spacing:.01em}
      .dr-tb .hd span{font-size:17px;color:#5E584C}
      .dr-tb .hd i{margin-left:auto;font-style:normal;font-size:13px;letter-spacing:.18em;text-transform:uppercase;color:${INK}}
      .dr-tb .lab{display:flex;justify-content:space-between;font-size:12.5px;letter-spacing:.16em;text-transform:uppercase;color:#6E675A;height:22px;align-items:center}
      .dr-tb .sh{padding-top:4px;padding-bottom:5px;border-bottom:1.5px solid ${INK};flex:none}
      .dr-tb .sh .lab span:nth-child(2){margin-right:auto;margin-left:34px}
      .dr-tb .row,.dr-tb .tot{display:flex;align-items:baseline;height:22px;font:700 15.5px/22px "Courier New",monospace;color:${LEAD}}
      .dr-tb .row span:first-child{width:34px;font:400 15px/22px "Gill Sans MT",sans-serif;color:#6E675A}
      .dr-tb .row .c,.dr-tb .tot .c{margin-left:auto}
      .dr-tb .tot{border-top:1px solid rgba(29,27,23,.3);margin-top:3px;padding-top:1px}
      .dr-tb .tot span:first-child{font:400 12.5px/23px "Gill Sans MT",sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#6E675A}
      .dr-tb .ck{padding-top:4px}
      .dr-tb .ck .n{font:700 15px/1 "Courier New",monospace;letter-spacing:0;color:${LEAD};text-transform:none}
      .dr-tb .grid{display:grid;grid-template-columns:repeat(12,1fr);grid-auto-rows:27px;gap:7px 6px;margin-top:4px}
      .dr-st{display:grid;place-items:center;border:2px solid currentColor;border-radius:4px;font:700 11px/1 "Gill Sans MT","Gill Sans",sans-serif;
        letter-spacing:.035em;mix-blend-mode:multiply;opacity:0;-webkit-mask-image:${INKMASK};-webkit-mask-size:220px 220px}
      .dr-ok{left:${OK[0] - X0}px;top:${OK[1] - Y0}px;width:304px;height:106px;color:${GREEN};white-space:nowrap;border:3.5px solid currentColor;border-radius:8px;
        outline:1.5px solid currentColor;outline-offset:-10px;display:flex;flex-direction:column;align-items:center;justify-content:center;
        font-family:"Gill Sans MT","Gill Sans",sans-serif;mix-blend-mode:multiply;opacity:0;-webkit-mask-image:${INKMASK};-webkit-mask-size:260px 260px}
      .dr-ok b{font-size:44px;font-weight:700;letter-spacing:.05em;line-height:1}
      .dr-ok span{font-size:13px;letter-spacing:.2em;text-transform:uppercase;margin-top:6px}
      .dr-strip{left:${STRIP[0]}px;top:${STRIP[1]}px;width:${STRIP[2]}px;padding:18px 22px 22px;background:#FBF9F3;color:#26231E;
        box-shadow:0 16px 36px rgba(52,40,20,.16),0 1px 4px rgba(52,40,20,.12);font:700 21px/30px "Courier New",monospace;transform-origin:235px 0}
      .dr-strip .f{font:400 17px/22px "Gill Sans MT","Gill Sans",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#6E675A;margin:0 0 8px;padding-bottom:4px;border-bottom:1px solid rgba(29,27,23,.28);display:flex}
      .dr-strip .f:first-child{margin-top:0}
      .dr-strip .f i{margin-left:auto;font-style:normal;font-weight:400;color:#6E675A}
      .dr-strip .l{white-space:pre;height:30px;position:relative}
      .dr-strip .l.el{color:#9A9384}
      .dr-strip .cur{position:absolute;top:3px;width:2px;height:24px;background:${BRASS};box-shadow:0 0 6px rgba(211,161,74,.6)}
    ` }, document.head);

    // ---- the sheet: tracing paper, its grain, two pieces of tape, the pencil, the title block, the approval stamp
    const sheet = el('div', { cls: 'dr-sheet' }, layer);
    el('div', { cls: 'dr-grain' }, sheet);
    const tapeA = el('div', { cls: 'dr-tape' }, sheet), tapeB = el('div', { cls: 'dr-tape' }, sheet);
    css(tapeA, { left: '-34px', top: '-10px', transform: 'rotate(-38deg)' });
    css(tapeB, { left: (SW - 104) + 'px', top: '-8px', transform: 'rotate(34deg)' });
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', SW); svg.setAttribute('height', SH); svg.setAttribute('viewBox', `${X0} ${Y0} ${SW} ${SH}`);
    svg.innerHTML = `<defs><filter id="dr-lead" x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.5" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 .05" result="a"/>
        <feComposite in="d" in2="a" operator="in"/></filter>
      <pattern id="dr-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <line x1="0" y1="0" x2="0" y2="6" stroke="${LEAD}" stroke-width="1.6"/></pattern></defs>
      <g id="dr-wash"></g>
      <g id="dr-pencil" filter="url(#dr-lead)" fill="none" stroke="${LEAD}" stroke-linecap="round" stroke-linejoin="round"></g>
      <g id="dr-tip"><circle r="9" fill="${BRASS}" opacity=".22"/><circle r="3.6" fill="${BRASS}"/></g>`;
    sheet.appendChild(svg);
    const pencil = svg.querySelector('#dr-pencil'), tip = svg.querySelector('#dr-tip'), wash = svg.querySelector('#dr-wash');
    const mk = (tag, attrs, parent = pencil) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };

    /* The drawing, sheet by sheet: [kind, spec, weight]. 'p' a pencil line (drawn along its length), 't' lettering
     * (written left to right), 'f' a shaded bar (its tone grows from the left). The room: x 678..835, y 286..466. */
    /* The room, traced on the plan at its own scale, is small; its sums go in an enlarged detail beside it (a drafting
     * callout, "A"), drawn over the empty stockroom: x 905..1290, y 300..592. Bars: 5.2 px per hour from x 1000. */
    const hrs = h => String(h).replace(/\.5$/, '½'), BAR = 1000, HR = 5.2, RY = [402, 472, 542];
    const rows = R.workload.rows.map(r => [r.name, r.hours, r.capacity, `${hrs(r.hours)} h of ${r.capacity}` + (r.hours > r.capacity ? `, ${hrs(r.hours - r.capacity)} over` : '')]);
    const WORD = { 'letter-spacing': '.16em', 'font-weight': 700 };
    const SHEETS = [
      // sheet 1, routes_reports.py: the way in. The walls, the door, the room's name
      [ ['p', 'M671 286 H842', 1], ['p', 'M835 279 V473', 1.1], ['p', 'M842 466 H750', .55], ['p', 'M708 466 H671', .25],
        ['p', 'M678 473 V279', 1.1], ['p', 'M708 466 V427', .25, 1.6], ['p', 'M708 427 A39 39 0 0 1 747 466', .4, 1.1],
        ['t', 'WORKLOAD', 692, 320, 16, .7, WORD], ['p', 'M692 328 H791', .3, 1.3] ],
      // sheet 2, services.py: the sums. Callout A, its leader, the detail: each mechanic's hours against the week
      [ ['p', 'M847 342 a12 12 0 1 0 -24 0 a12 12 0 1 0 24 0', .25, 1.5], ['t', 'A', 835, 347.5, 14, .08, { 'text-anchor': 'middle', 'font-weight': 700 }],
        ['p', 'M847 342 H905', .2, 1.3], ['w', [905, 300, 385, 292], .15], ['p', 'M905 300 H1290 V592 H905 Z', .9, 1.2],
        ['t', 'DETAIL A: HOURS THIS WEEK', 921, 336, 14, .55, WORD] ]
        .concat(...rows.map(([n, h, cap], i) => [['t', n, 921, RY[i] + 7, 20, .25, {}], ['p', `M${BAR + cap * HR} ${RY[i] - 15} V${RY[i] + 15}`, .12, 2.3]])),
      // sheet 3, tests/test_workload.py: the checks. Its measure, what it touches, each row ticked
      [ ['p', 'M678 279 V246', .25, 1.1], ['p', 'M835 279 V246', .25, 1.1], ['p', 'M678 256 H835', .6, 1.3],
        ['p', 'M672 262 L684 250', .1, 1.6], ['p', 'M829 262 L841 250', .1, 1.6],
        ['t', 'one week, Mon to Sat', 756.5, 243, 14, .7, { 'text-anchor': 'middle' }],
        ['p', 'M842 298 Q856 258 900 226 H1004', .7, 1.3],
        ['t', 'reads the job board', 1012, 222, 15.5, .6, {}], ['t', 'changes nothing', 1012, 243, 15.5, .5, {}] ]
        .concat(RY.map(y => ['p', `M1238 ${y - 2} l6 7 l14 -16`, .22, 2])),
      // then, as the checks land: each mechanic's week runs along its bar, Dev's past his hours into the hatch
      [].concat(...rows.map(([n, h, cap, say], i) => [
          ['p', `M${BAR} ${RY[i] - 9} H${BAR + Math.max(h, .6) * HR} V${RY[i] + 9} H${BAR} Z`, h ? .4 : .08, 1.5],
          ['f', [BAR, RY[i] - 9, Math.min(h, cap) * HR, 18], h ? .3 : 0],
        ].concat(h > cap ? [['h', [BAR + cap * HR, RY[i] - 9, (h - cap) * HR, 18], .25]] : [])
          .concat([['t', say, BAR, RY[i] + 33, 14.5, .3, {}]]))),
    ];
    // build the strokes, each with its slot of its sheet's time (by weight)
    const strokes = [];
    SHEETS.forEach((items, si) => {
      const tot = items.reduce((s, it) => s + (it[0] === 't' ? it[5] : it[2]), 0);
      let acc = 0;
      for (const it of items) {
        const w = it[0] === 't' ? it[5] : it[2], s = { kind: it[0], sheet: si, a: PH[si][0] + PH[si][1] * acc / tot, d: Math.max(.001, PH[si][1] * w / tot) };
        acc += w;
        if (it[0] === 'p') { s.e = mk('path', { d: it[1], 'stroke-width': it[3] || 2.3, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }); }
        else if (it[0] === 't') {
          const id = 'dr-clip' + strokes.length, cp = mk('clipPath', { id }, svg.querySelector('defs'));
          s.clip = mk('rect', { x: 0, y: it[3] - it[4] * 1.1, width: 0, height: it[4] * 1.6 }, cp);
          s.e = mk('text', Object.assign({ x: it[2], y: it[3], 'font-size': it[4], 'font-family': '"Gill Sans MT","Gill Sans","Segoe UI",sans-serif', fill: LEAD, stroke: 'none', 'clip-path': `url(#${id})` }, it[6]));
          s.e.textContent = it[1]; s.anchor = it[6]['text-anchor'] || 'start'; s.x = it[2]; s.y = it[3]; s.size = it[4];
        } else if (it[0] === 'w') {                                  // 'w' a wash of paper under a detail (legible over the plan)
          const [x, y, w2, h2] = it[1];
          s.e = mk('rect', { x, y, width: w2, height: h2, fill: '#FAF8F2', opacity: 0, stroke: 'none' }, wash);
        } else {                                                     // 'f' tone / 'h' hatch: a rect that grows from its left
          const [x, y, w2, h2] = it[1];
          s.e = mk('rect', { x, y, width: 0, height: h2, fill: it[0] === 'h' ? 'url(#dr-hatch)' : LEAD, opacity: it[0] === 'h' ? .9 : .32, stroke: 'none' });
          s.x = x; s.y = y + h2 / 2; s.w = w2;
          if (!w2) s.d = .001;
        }
        strokes.push(s);
      }
    });

    // the title block: the room, "on a copy", Theo's checks (stamped later), and the sheets with their line counts
    const FILES = R.build.files.map(f => [f.path, f.added]);
    const tb = el('div', { cls: 'dr-tb', html: `
      <div class="hd"><b>Workload</b><span>a new room, beside the back office</span><i>On a copy</i></div>
      <div class="sh"><div class="lab"><span>Sheet</span><span>File</span><span>Lines</span></div>
        ${FILES.map((f, i) => `<div class="row"><span>${i + 1}</span><span>${f[0]}</span><span class="c"></span></div>`).join('')}
        <div class="tot"><span>Total</span><span class="c"></span></div></div>
      <div class="ck"><div class="lab"><span>Theo&rsquo;s checks: ${CK.theirs} of his, ${CK.new} new</span><span class="n"></span></div><div class="grid"></div></div>` }, sheet);
    const counts = [...tb.querySelectorAll('.row .c')], total = tb.querySelector('.tot .c'), ckN = tb.querySelector('.ck .n');
    const fileRows = [...tb.querySelectorAll('.row')];
    const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const stamps = Array.from({ length: NCK }, (_, i) => {
      const s = el('div', { cls: 'dr-st', text: i < CK.theirs ? 'THEO’S' : 'NEW' }, tb.querySelector('.grid'));
      s.style.color = i < CK.theirs ? BLUE : ROSE;
      return { e: s, at: ST0 + i * STAMP, r: (hash(i) - .5) * 5, o: .8 + .14 * hash(i + 40) };
    });
    const ok = el('div', { cls: 'dr-ok', html: `<b>${NCK} PASSED</b><span>23 Nov, 16:15</span>` }, sheet);

    // ---- the margin slip: the one line of the change that names it, its endpoint, typed as he draws the room
    const CODE = [['the new piece', [R.build.endpoint]]];
    const strip = el('div', { cls: 'dr-strip' }, layer);
    const tapeC = el('div', { cls: 'dr-tape' }, strip);
    css(tapeC, { left: '166px', top: '-20px', width: '128px', height: '34px', transform: 'rotate(-2deg)' });
    const typed = CODE.map(([f, lines], fi) => {
      const head = el('div', { cls: 'f', html: `<span>${f}</span>` }, strip);
      const ls = lines.map(s => { const d = el('div', { cls: 'l' }, strip); return { d, s }; });
      return { head, ls, n: ls.reduce((a, l) => a + l.s.length, 0) };
    });
    const cur = el('div', { cls: 'cur' }, strip);

    return {
      render(t) {
        // the sheet slides over the plan from the right and settles a hair off square; the slip follows it
        const ks = easeInOutCubic(P(t, A, 1.0)), kp = easeInOutCubic(P(t, A + .45, .85));
        sheet.style.transform = `translate(${((1 - ks) * 1480).toFixed(1)}px,${((1 - ks) * 26).toFixed(1)}px) rotate(${lerp(-2.2, -.3, ks).toFixed(3)}deg)`;
        strip.style.transform = `translate(${((1 - kp) * 640).toFixed(1)}px,${((1 - kp) * 18).toFixed(1)}px) rotate(${lerp(3, .7, kp).toFixed(3)}deg)`;
        // the pencil: every stroke at its own moment, eased in and out like a hand; brass at the point while it moves
        let tipAt = null;
        for (const s of strokes) {
          const k = s.d <= .001 ? (t >= s.a ? 1 : 0) : easeInOutSine(P(t, s.a, s.d));
          if (s.kind === 'p') {
            s.e.setAttribute('stroke-dashoffset', (1 - k).toFixed(4));
            if (k > 0 && k < 1) { const len = s.e.getTotalLength(), p = s.e.getPointAtLength(len * k); tipAt = [p.x, p.y]; }
          } else if (s.kind === 't') {
            if (s.w == null || !s.w) s.w = s.e.getComputedTextLength() * 1.02;
            const x0 = s.anchor === 'middle' ? s.x - s.w / 2 : s.x;
            s.clip.setAttribute('x', (x0 - 2).toFixed(1)); s.clip.setAttribute('width', (k * (s.w + 4)).toFixed(1));
            if (k > 0 && k < 1) tipAt = [x0 + k * s.w, s.y - s.size * .3];
          } else if (s.kind === 'w') {
            s.e.setAttribute('opacity', (.66 * k).toFixed(3));
          } else {
            s.e.setAttribute('width', (k * s.w).toFixed(2));
            if (k > 0 && k < 1) tipAt = [s.x + k * s.w, s.y];
          }
        }
        tip.style.display = tipAt ? '' : 'none';
        if (tipAt) tip.setAttribute('transform', `translate(${tipAt[0].toFixed(1)} ${tipAt[1].toFixed(1)})`);
        // the title block: each sheet's row comes up as he starts it, its count running with the drawing
        let sum = 0;
        FILES.forEach(([, n], i) => {
          const k = P(t, PH[i][0], PH[i][1]), c = Math.round(n * easeInOutSine(k));
          sum += c;
          setText(counts[i], t < PH[i][0] ? '' : '+' + c);
          fileRows[i].style.opacity = (.18 + .82 * easeOutCubic(P(t, PH[i][0] - .15, .3))).toFixed(3);
        });
        setText(total, t < PH[0][0] ? '' : `+${sum} −0`);
        // the margin slip: the lines of the sheet being drawn, typed at an even rate, the brass head where he types
        let curAt = null;
        typed.forEach((f, i) => {
          const k = P(t, PH[i][0], PH[i][1]);
          let left = Math.floor(f.n * k + 1e-6);
          f.head.style.opacity = t >= PH[i][0] - .1 ? '1' : '0';
          for (const l of f.ls) {
            const c = Math.max(0, Math.min(l.s.length, left));
            setText(l.d, l.s.slice(0, c));
            if (k > 0 && k < 1 && !curAt && left >= 0 && left <= l.s.length) curAt = [l.d, c];
            left -= l.s.length;
          }
        });
        cur.style.display = curAt ? '' : 'none';
        if (curAt) css(cur, { left: (22 + curAt[1] * 12.6 + 1).toFixed(1) + 'px', top: (curAt[0].offsetTop + 3) + 'px' });
        // Theo's checks: one stamp each, pressed and lifted (no bounce), then the approval across the sheet
        let n = 0;
        for (const s of stamps) {
          const k = easeOutCubic(P(t, s.at, .09));
          if (t >= s.at) n++;
          s.e.style.opacity = (s.o * k).toFixed(3);
          s.e.style.transform = `rotate(${s.r.toFixed(2)}deg) scale(${(1 + .35 * (1 - k)).toFixed(3)})`;
        }
        setText(ckN, t < ST0 ? '' : `${n} of ${NCK}`);
        const ko = easeOutCubic(P(t, APPROVE, .16));
        ok.style.opacity = (.88 * ko).toFixed(3);
        ok.style.transform = `rotate(-6deg) scale(${(1 + .28 * (1 - ko)).toFixed(3)})`;
      },
    };
  }

  Scene({
    id: '6', start: S, end: E, fadeIn: 0,
    build(root) {
      const R = window.FILM_RUN, LAMP = shotDone('s6_lamp_on');
      const MON = 'world/04_medium_monday.png', DUSK = pick('world/06_medium_dusk.png', MON), STICKY = pick('world/x_sticky_dusk.png', MON), GLASSES = pick('world/x_glasses_dusk.png', MON);
      const CHAIR = pick('world/x_chair_dusk.png', '');
      const cb = sfxT('mouse_click', M('build_click')), tap = sfxT('tab', M('soon_tap'));
      // Theo's system at 16:08, Reports (coming soon!!): one state for the full screen and the monitor's glass in the
      // dusk desk shots around it; Martin's hand goes to the tab and taps it (soon_tap), and nothing happens. From
      // "I could write it" his window is open beside Theo's page, the real app in it (R9, compact)
      const R9c = (appFrame('R9', 'ask', 'compact') || {}).file;
      const TAB = [578, 258];
      const soonState = t => {
        const c = hand(t, [M('soon_tab') + .2, 700, 470], [{ t: tap, x: TAB[0], y: TAB[1] }], [tap + 2.4, TAB[0] + 6, TAB[1] + 4]);
        const st = { preset: 'shop-reports-soon', marquee: +(((t - S + 2) * 60) % 2000).toFixed(1), secs: Math.floor(t - S + 6) % 60,
          cursor: { x: +(c[0] + (t > tap + .3 ? wiggle(t, 31, 2, 1.2) : 0)).toFixed(2), y: +(c[1] + (t > tap + .3 ? wiggle(t, 32, 1.7, 1) : 0)).toFixed(2) } };
        if (t >= V(30) - .05) Object.assign(st, { barnaby: 'frame', app: R9c, cursor: null });
        return st;
      };
      // the real app's frames: R9 (the build under way), R10 (the Build card)
      // R10: 'open' for the card's first read; from the glasses on, the needs_click frames (his line under the card,
      // "That one needs your click", out of shot until the push to the buttons)
      const f9 = st => appFrame('R9', st), f10 = st => appFrame('R10', st), b10 = f10('open') || f10('hover'), n10 = f10('needs_click') || b10;
      const checks = appBox(n10, 'checks'), prim = appBox(n10, 'primary'), card = appBox(b10, 'card');
      const plan9 = appBox(f9('ticks_1') || f9('copy'), 'plan');
      // 2x on the card's top (what it adds, the checks), then the checks line, then the buttons (capture boxes, image px)
      const C10a = card ? [card.cx, card.y + 380, 1.85] : [1280, 520, 1.85], C10b = checks ? [checks.cx, checks.cy + 60, 2.0] : [1342, 560, 2.0];
      const C10c = prim ? [prim.cx - 300, prim.cy - 120, 2.0] : [1560, 1000, 2.0];
      const tick = ['build_tick1', 'build_tick2', 'build_tick3', 'build_tick4'].map(M);
      // the Build table's plan cameras (plan px): the working frame; the new room and its cloud; the corner; the workshop
      const WORK = [1164, 600, 1.27], ROOM0 = [700, 560, 1.32], SITE_E = [774, 380, 2.2], CORNER = [1610, 922.5, 2.6], SHOP = [800, 640, 1.75];
      const camE = [[M('build_room'), ...ROOM0], [M('build_room') + .1, ...ROOM0], [M('rev_e_push') - .02, ...SITE_E], [M('rev_e_push') + .73, ...CORNER], [M('room_hours'), ...CORNER]];
      const EC = M('rev_e_cloud'), FC = M('rev_f_cloud');
      let synE, synD;
      run = seq(root, [
        // 6.1 dusk: Blender's s6_lamp_on (the lamp comes on), Theo's system live on the monitor; until it lands, the
        // Monday desk in the late grade, its light stepping up on the lamp's click
        LAMP ? { src: MON, at: S, cam: hold(960, 610, 1.08), glassFromStill: true, screen: { src: 'live/shop', state: soonState } }
          : { src: DUSK, at: S, cam: hold(960, 610, 1.08), keepGrade: true, screen: { src: 'live/shop', state: soonState },
            grade: t => DUSK === MON ? `${LATE} brightness(${lerp(.62, 1, easeOutCubic(P(t, M('lamp_on'), .12))).toFixed(3)})` : '' },
        // 6.2 the sticky note, in Theo's hand; 6.3 Reports (coming soon!!), locked: his hand taps the tab, nothing happens
        { src: STICKY, at: M('sticky'), grade: STICKY === MON ? LATE : '', cam: STICKY === MON ? hold(948, 766, 3.1, .006) : hold(960, 540, 1.0) },
        { src: 'live/shop', at: M('soon_tab'), cam: [960, 540, 1], state: soonState },
        // 6.4 back to the dusk desk for "I could write it" / "You can do that?": a slow push to the monitor, his window
        // open beside Theo's page
        { src: DUSK, at: V(30), grade: DUSK === MON ? LATE : '', cam: move(V(30) + .2, V(32) - V(30) - .3, [900, 620, 1.1], [858, 624, 1.62], 0),
          screen: { src: 'live/shop', state: soonState, grade: DUSK === MON ? LATE : '' } },
        // 6.5 "With your say-so. I'll work on a copy": the real app (R9), 2x on the thread's foot: his words, then on
        // "copy" the live line, started on the missing piece, on a copy
        ...(f9('say_so') || f9('words') ? [{ src: appKey(f9('say_so') || f9('words')), at: V(32), cam: t => t < M('build_copy') ? [1280, 1040, 1.8] : [1280, 600, 1.8],
          build: () => {}, over: (t, l, lt, s) => { const it = run.list.find(x => x.s === s); (it.sw = it.sw || appSwap(it, [[V(32), 'R9', f9('say_so') ? 'say_so' : 'words'], [M('build_copy'), 'R9', 'copy']]))(t); } }] : []),
        // 6.6 on a copy, literally: tracing paper slides over Martin's plan (build_plan); the room drawn in pencil from
        // build_code, its endpoint typed in the margin, the files counting; it stays under the steps ticking in the
        // real app, and comes back for Detail A and the stamps (build_stamps .. build_card)
        { src: 'comp/martin-build', at: M('build_plan'), until: M('build_card'), cam: move(M('build_code') - .1, 1.1, [960, 540, 1.0], WORK, 0),
          state: t => ({ room: 0, side: 'none', marker: [11.62, 2.45], foot: '',
            time: '16:' + String(9 + Math.min(6, Math.floor(7 * clamp((t - M('build_plan')) / (M('build_card') - M('build_plan')))))).padStart(2, '0') }),
          build: l => { rv.dr = drafting(l, { slide: M('build_plan'), code: M('build_code'), stamps: M('build_stamps'), passed: M('build_passed') }); },
          over: t => rv.dr.render(t) },
        // 6.7 the steps tick in the real app (R9), one celeste tick each, the timer time-cut (build_timecut)
        ...(plan9 ? [{ src: appKey(f9('ticks_1')), at: M('build_ticks'), until: M('build_stamps'), z: 3, cam: [plan9.cx, plan9.y + 400, 1.8],
          over: (t, l, lt, s) => { const it = run.list.find(x => x.s === s);
            (it.sw = it.sw || appSwap(it, [[M('build_ticks'), 'R9', 'ticks_1'], [tick[0], 'R9', 'ticks_2'], [tick[1], 'R9', 'ticks_3'], [tick[2], 'R9', 'ticks_4'], [tick[3], 'R9', 'ticks_5'], [M('build_timecut'), 'R9', 'ticks_6']]))(t); } }] : []),
        // 6.8 "Done." the real Build card (R10), 2x on what it adds and its checks; mid-line his glasses on the dusk desk;
        // back to its checks; "That one needs your click": his hand rises, drifts to "Yes, add it", hesitates; on
        // "fussy" the click; answered
        ...(b10 ? [{ src: appKey(b10), at: M('build_card'), cam: C10a,
          over: (t, l, lt, s) => { const it = run.list.find(x => x.s === s); (it.sw = it.sw || appSwap(it, [[M('build_card'), 'R10', 'open']]))(t); } }] : []),
        { src: GLASSES, at: M('glasses'), grade: GLASSES === MON ? LATE : '', cam: GLASSES === MON ? hold(640, 865, 2.05) : hold(960, 540, 1.0) },
        ...(n10 ? [{ src: appKey(n10), at: M('glasses') + 2.4, cam: move(M('build_cursor') - .2, 1.4, C10b, C10c, 0),
          build: l => { rv.c10 = cursor(l, 2.1); },
          over: (t, l, lt, s) => {
            const it = run.list.find(x => x.s === s), up = M('build_cursor');
            const nc = f10('needs_click') ? 'needs_click' : 'open', nh = f10('needs_click_hover') ? 'needs_click_hover' : 'hover', np = f10('needs_click_pressed') ? 'needs_click_pressed' : 'pressed';
            (it.sw = it.sw || appSwap(it, [[M('glasses') + 2.4, 'R10', nc], [up + 2.5, 'R10', nh], [cb, 'R10', np], [cb + .12, 'R10', 'resolved'], [cb + .3, 'R10', 'added']]))(t);
            if (!prim || t < up || t >= cb + .14) { rv.c10.at(0, 0, false); return; }
            const x = prim.cx, y = prim.cy;     // up from below, to the button, a hesitation over it, the click on "fussy"
            const p = path2(t, [[up, x + 420, y + 330], [up + 1.5, x + 90, y + 48], [up + 2.5, x + 16, y + 10], [cb - .7, x + 12, y + 8], [cb, x + 8, y + 6], [cb + 1, x + 8, y + 6]]);
            rv.c10.at(p[0], p[1], true);
          } }] : []),
        // 6.9 Theo's system reloads; the tab turns Reports (the lift); his Workload table, Dev's 31.0 of 20 in red; the
        // push to Dev's row, held
        { src: 'live/shop', at: M('reload'), cam: t => rv.dev ? move(M('build_tabchange') + .35, 1.1, [960, 540, 1], rv.dev, 0)(t, { at: M('reload') }) : [960, 540, 1],
          state: t => t < M('build_tabchange')
            ? { preset: 'shop-reports-soon', time: '16:16', loading: +lerp(.08, .96, easeInOutSine(clamp((t - M('reload')) / (M('build_tabchange') - M('reload'))))).toFixed(3), secs: 2 }
            : { preset: 'shop-reports', loading: +(t < M('build_tabchange') + .15 ? 1 : 0), secs: 3 + Math.floor(t - M('build_tabchange')) } },
        // 6.10 his world, out of Dev's row: the Workload room fills where Reports was planned, the NEW sticker; the
        // revision's cloud inked round it, its delta (the film's Synapse layer) ...
        { src: 'comp/martin-build', at: M('build_room'), open: { x: 960, y: 540, d: .55 }, cam: camE,
          state: t => ({ room: +easeInOutSine(clamp((t - M('build_room') - .05) / .4)).toFixed(3),
            sticker: +easeOutBack(clamp((t - M('build_room') - .3) / .3), 2.6).toFixed(3), side: 'build' }),
          build: l => { synD = synLayer(l, t => t < EC ? { rev: 'D' } : { rev: 'D', mark: 'E', cloud: +clamp((t - EC) / .5).toFixed(3), delta: +clamp((t - EC - .25) / .25).toFixed(3) }); },
          over: t => synD.render(t) },
        // ... then on look/synapse build, the push into the corner and row E stamped (BUILD, a new room, Workload,
        // --discover, 24 things); for "Dev's carrying thirty-one hours..." the workshop, each mechanic's week written
        // under his stand; "Good idea." -> the plan's own key card for reassigning, clicked
        { src: 'syn/build', at: M('rev_e_push'), cam: t => t < M('room_hours') ? camAt(camE, t) : SHOP,
          state: t => ({ cloud: 1, delta: 1, row: +clamp((t - M('rev_e') + .45) / .6).toFixed(4) }),
          build: l => { rv.hoursE = hoursOn(l); rv.key = noteCard(l, ASSIGN_CARD()); rv.ck = cursor(l, 1.5); },
          over: t => {
            rv.hoursE(t, clamp((t - M('room_hours') - .25) / .6));
            const cl = sfxT('mouse_click', M('build_assignclick'));
            rv.key.render({ k: clamp((t - M('build_assigncard')) / .3), press: pressAt(t, cl), said: clamp((t - cl - .1) / .15) });
            const b = rv.key.yes, bx = ASSIGN_CARD().x + b.offsetLeft + b.offsetWidth * .45, by = ASSIGN_CARD().y + b.offsetTop + b.offsetHeight * .55;
            if (t < M('build_assigncard') + .1 || t > cl + .3) rv.ck.at(0, 0, false);
            else { const c = hand(t, [M('build_assigncard') + .1, bx + 160, by + 140], [{ t: cl, x: bx, y: by }]); rv.ck.at(c[0], c[1], true); }
          } },
        // 6.11 Rev F in the wide (look/synapse reassign): the cloud round the workshop's name and dots, its delta, row F
        // stamped (UNLOCK, a key, Reassigning); the two records answered; then Theo's Jobs page, Dev -> Priya
        { src: 'syn/reassign', at: FC, cam: [960, 540, 1],
          state: t => ({ cloud: +clamp((t - FC) / .45).toFixed(3), delta: +clamp((t - FC - .4) / .25).toFixed(3), row: +clamp((t - M('rev_f') + .3) / .4).toFixed(4) }),
          build: l => { rv.hoursF = hoursOn(l); rv.recs = R.moves.map((m, i) => noteCard(l, { x: 470 + i * 420, y: 110, w: 400, hue: '#C25E17', deep: '#83400F', tag: `Job ${m.job}`,
            title: `${m.from} to ${m.to}`, said: 'You said yes' })); },
          over: t => { rv.hoursF(t, 1); rv.recs.forEach((c, i) => c.render({ k: clamp((t - M('build_records') + .25 - i * .1) / .2), said: clamp((t - M('build_records') - .1 - i * .15) / .12) })); } },
        { src: 'live/shop', at: M('build_jobsflip'), cam: [960, 540, 1],
          state: t => ({ preset: 'shop-jobs-after', reassign: +clamp((t - M('build_jobsflip') - .2) / 1.3).toFixed(3), secs: 5 + Math.floor(t - M('build_jobsflip')) }) },
      ].concat(CHAIR ? [{ src: CHAIR, at: M('s6_chair'), cam: hold(960, 540, 1.0, .012), grade: DUSK_GRADE,
        build: l => duskLamp(l) }] : []), E, { scene: 6 });
    },
    ready() {
      // Dev's row in his Workload table (logical px x 1.5 = page px), for the push
      const shop = run.list.find(it => it.src === 'live/shop' && it.at === M('reload'));
      if (!shop) return;
      const w = shop.s.win(), pc = w.pc;
      pc.render(pc.preset('shop-reports', {}));
      const row = [...w.document.querySelectorAll('.sp[data-p="reports-built"] table.workload tr')].find(r => r.cells[0] && r.cells[0].textContent.trim() === 'Dev');
      if (!row) { window.__errors.push('[s6] no Dev row in the Workload table'); return; }
      const r = row.getBoundingClientRect();
      rv.dev = [r.left + r.width * .34, r.top + r.height / 2 - 30, 2.0];
    },
    render(t) { run.render(t); },
  });

  /* each mechanic's week, written under his stand on the plan (plan px), from the report's own result: "Plan, with
     the room's hours". Dev's in red, over. */
  function hoursOn(layer) {
    const R = window.FILM_RUN, hrs = h => String(h).replace(/\.5$/, '½');
    const STAND = { Dev: 582, Ravi: 726, Priya: 870 };
    const els = R.workload.rows.map(r => {
      const e = el('div', { html: `<b>${hrs(r.hours)} h</b> of ${r.capacity}` }, layer);
      css(e, { position: 'absolute', left: (STAND[r.name] - 90) + 'px', top: '756px', width: '180px', textAlign: 'center', zIndex: 25,
        font: '400 22px "MFig","Gill Sans MT","Gill Sans",sans-serif', color: r.over ? '#A3261B' : '#3B2A1C', display: 'none' });
      if (r.over) e.querySelector('b').style.color = '#A3261B';
      return e;
    });
    return (t, k) => els.forEach((e, i) => { const q = clamp(k * 1.4 - i * .2); e.style.display = q > 0 ? 'block' : 'none'; e.style.opacity = q.toFixed(3); });
  }
  // the reassigning key, the plan's own card (R11): from the run's approval, stuck over the stockroom
  function ASSIGN_CARD() { return { x: 880, y: 372, w: 430, hue: '#C25E17', deep: '#83400F', tag: 'A new key', title: 'Let Barnaby give jobs to a different mechanic', yes: 'Allow', no: 'Not now' }; }
  /* the empty chair at dusk, the lamp on: a 2D grade (the still is the afternoon's light): the room sinks into a cool
     dusk, and the lamp and the screen behind the chair glow warm */
  const DUSK_GRADE = 'brightness(.6) contrast(1.08) saturate(.86) sepia(.18) hue-rotate(-6deg)';
  function duskLamp(l) {
    const cool = el('div', {}, l), warm = el('div', {}, l), lamp = el('div', {}, l);
    css(cool, { position: 'absolute', left: '0px', top: '0px', width: '2560px', height: '1440px', zIndex: 2, mixBlendMode: 'multiply',
      background: 'linear-gradient(100deg, rgba(70,88,132,.75) 0%, rgba(120,128,160,.55) 40%, rgba(150,140,150,.35) 100%)' });
    css(warm, { position: 'absolute', left: '0px', top: '0px', width: '2560px', height: '1440px', zIndex: 3, mixBlendMode: 'screen',
      background: 'radial-gradient(ellipse 900px 640px at 800px 520px, rgba(255,176,92,.42) 0%, rgba(255,150,70,.18) 38%, rgba(0,0,0,0) 72%)' });
    css(lamp, { position: 'absolute', left: '0px', top: '0px', width: '2560px', height: '1440px', zIndex: 4, mixBlendMode: 'screen',
      background: 'radial-gradient(circle 150px at 772px 470px, rgba(255,226,170,.75) 0%, rgba(255,196,120,.32) 45%, rgba(0,0,0,0) 100%), radial-gradient(ellipse 260px 120px at 1130px 450px, rgba(190,214,255,.32) 0%, rgba(0,0,0,0) 100%)' });
  }
})();
