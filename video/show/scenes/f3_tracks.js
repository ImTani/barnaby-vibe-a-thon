/* F3, the four tracks (SHOW_PLAN.md, after the presenter's rehearsal): five beats, a step each. Four track cards in a
 * 2 by 2 grid, in Barnaby's own card language (ui/skins/app3.css, DESIGN.md): a white card with a soft line, an icon
 * tile, the track as a small label, its job as the serif head, and the Synapse mode it uses as a node, as on his
 * shortcut card. Motion in his easing, cubic-bezier(.22, .9, .3, 1).
 *   F3.track1     the label and the four cards come in, quiet; Track 1 lights (full ink, a brass focus line, its tile
 *                 turns brass) and its mode comes in: Auto mode
 *   F3.track2     Track 1 steps back; Track 2 lights, with Custom mode
 *   F3.track3     Track 3 lights, with --discover
 *   F3.track4     all four come up; Track 4 lights, with Open innovation
 *   F3.connected  the four cards draw together; Barnaby's mark lands where they meet (it rings once), brass lines run
 *                 out from it between the cards and close round all four as one frame; then, alone on this beat,
 *                 "Barnaby does all four, connected."
 * A pure function of t: build() makes the DOM once; render() sets every animated property every frame. */
(function () {
  const START = 3.0, END = 11.7;
  const T = { label: 3.3, cards: 3.5, cardGap: .1,
    lit: [3.95, 5.25, 6.55, 7.85], all: 7.85, mode: [4.3, 5.55, 6.85, 8.15],
    together: 9.35, togetherD: .8, medal: 9.5, ring: 9.7, arms: 9.75, armsD: .45, frame: 10.15, frameD: .55, claim: 10.25,
    hold: [5.2, 6.5, 7.8, 9.3, 11.1] };
  LOOK.beat('F3.track1', 2.4, T.hold[0]);               // from F0's held end: F0 steps away as this comes in
  LOOK.beat('F3.track2', T.hold[0], T.hold[1]);
  LOOK.beat('F3.track3', T.hold[1], T.hold[2]);
  LOOK.beat('F3.track4', T.hold[2], T.hold[3]);
  LOOK.beat('F3.connected', T.hold[3], T.hold[4]);      // F1.code plays on from this held end (11.1)

  // Barnaby's easing (app3.css --ease), as a function of 0..1
  const EASE = (() => {
    const x1 = .22, y1 = .9, x2 = .3, y2 = 1;
    const bx = u => 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
    const by = u => 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
    return x => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let lo = 0, hi = 1;
      for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; }
      return by((lo + hi) / 2);
    };
  })();
  const E = (t, a, d) => EASE(P(t, a, d));

  // his line icons (ui/index.html, the #i- symbols), 24 by 24, 2 px stroke, round ends
  const ICON = {
    plug: '<path d="M9 3v5"/><path d="M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
    passage: '<rect x="2.5" y="6.5" width="6.5" height="11"/><rect x="15" y="6.5" width="6.5" height="11"/><path d="M9 12h6"/>',
    room: '<rect x="3.5" y="3.5" width="17" height="17"/><path d="M12 8v8"/><path d="M8 12h8"/>',
    new: '<path d="M11.5 4.5h-5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/><path d="M17.8 3.8a1.9 1.9 0 0 1 2.7 2.7l-7.6 7.6-3.6.9.9-3.6z"/>',
  };
  const svgIcon = name => `<svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block">${ICON[name]}</svg>`;

  const TRACKS = [
    ['Track 1', 'Make a legacy app agent-ready', 'Auto mode', false, 'plug'],
    ['Track 2', 'Fuse many small functions into one smart tool', 'Custom mode', false, 'passage'],
    ['Track 3', 'A copilot across two systems, updated live', '--discover', true, 'room'],
    ['Track 4', 'Build something new on Synapse', 'Open innovation', false, 'new'],
  ];

  // the grid: 2 by 2 about the centre; the gutter closes from G0 to G1 as they draw together
  const W = 776, H = 300, G0 = 48, G1 = 28, CX = 960, CY = 488, R = 24;
  const SHIFT = (G0 - G1) / 2;
  const cardX = i => (i % 2 ? CX + G0 / 2 : CX - G0 / 2 - W);
  const cardY = i => (i < 2 ? CY - G0 / 2 - H : CY + G0 / 2);
  // the frame round all four once together, as far out as the arms lie between them (half the gutter), its corners concentric
  const FO = G1 / 2, F = { x0: CX - G1 / 2 - W - FO, x1: CX + G1 / 2 + W + FO, y0: CY - G1 / 2 - H - FO, y1: CY + G1 / 2 + H + FO, r: R + FO };
  const MEDAL = 116;
  const DIM = .3;
  // colours (DESIGN.md, light): the quiet tile is surface 2 with ink 3; the lit tile is brass tint with brass strong
  const C = { tileQuiet: [236, 232, 223], tileLit: [241, 229, 201], icoQuiet: [106, 101, 91], icoLit: [135, 89, 15] };
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',')})`;

  let label, cards, wire, arms, halves, medal, mk, claim;

  /** how much card i is in its own beat (the brass focus line), 0..1 */
  function own(i, t) {
    const a = T.lit[i], b = i < 3 ? T.lit[i + 1] : T.together;
    return E(t, a, .5) * (1 - easeInOutSine(P(t, b, .45)));
  }
  /** how lit card i is: its own beat, then all four from T.all */
  function lit(i, t) { return Math.max(own(i, t), E(t, T.all, .5)); }

  /** the frame in eight halves, each from the middle of a side (where an arm meets it) round to the corner's midpoint */
  function framePaths() {
    const { x0, x1, y0, y1, r } = F, d = r * (1 - Math.SQRT1_2);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return [
      `M${mx} ${y0} H${x0 + r} A${r} ${r} 0 0 0 ${x0 + d} ${y0 + d}`,       // top, to the left
      `M${mx} ${y0} H${x1 - r} A${r} ${r} 0 0 1 ${x1 - d} ${y0 + d}`,       // top, to the right
      `M${x1} ${my} V${y0 + r} A${r} ${r} 0 0 0 ${x1 - d} ${y0 + d}`,       // right, up
      `M${x1} ${my} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - d} ${y1 - d}`,       // right, down
      `M${mx} ${y1} H${x1 - r} A${r} ${r} 0 0 0 ${x1 - d} ${y1 - d}`,       // bottom, to the right
      `M${mx} ${y1} H${x0 + r} A${r} ${r} 0 0 1 ${x0 + d} ${y1 - d}`,       // bottom, to the left
      `M${x0} ${my} V${y1 - r} A${r} ${r} 0 0 0 ${x0 + d} ${y1 - d}`,       // left, down
      `M${x0} ${my} V${y0 + r} A${r} ${r} 0 0 1 ${x0 + d} ${y0 + d}`,       // left, up
    ];
  }

  Scene({
    id: 'f3-tracks', start: START, end: END, drift: 0, fadeIn: .6, fadeOut: .6,

    build(root) {
      const g = LOOK.ground(root);
      label = el('div', { cls: 'caps', text: 'The four tracks', style: `left:${CX - G0 / 2 - W}px;top:100px` }, g);

      cards = TRACKS.map(([n, job, mode, mono, icon], i) => {
        const c = el('div', { style: `left:${cardX(i)}px;top:${cardY(i)}px;width:${W}px;height:${H}px;background:#FFFFFF;` +
          `border:1.5px solid #D3CCBE;border-radius:${R}px;will-change:transform,opacity` }, g);
        const focus = el('div', { cls: 'abs', style: `left:-1.5px;top:-1.5px;right:-1.5px;bottom:-1.5px;border:3px solid var(--brass-light);border-radius:${R}px` }, c);
        const tile = el('div', { cls: 'abs', html: svgIcon(icon), style: 'left:40px;top:40px;width:96px;height:96px;border-radius:24px;display:grid;place-items:center' }, c);
        el('div', { cls: 'caps abs', text: n, style: 'left:168px;top:46px' }, c);
        el('div', { cls: 'abs', text: job, style: `left:168px;top:82px;width:${W - 168 - 40}px;font:400 42px/1.2 var(--serif-head);color:var(--ink);letter-spacing:-.005em;text-wrap:balance` }, c);
        const node = el('div', { cls: 'abs', text: mode, style: `left:168px;top:${H - 40 - 54}px;height:54px;padding:0 22px;border:1.5px solid #D3CCBE;border-radius:12px;background:#FFFFFF;` +
          `font:400 32px/51px ${mono ? 'var(--mono)' : 'var(--sans-text)'};color:var(--ink);white-space:nowrap` }, c);
        return { c, focus, tile, node };
      });

      // the connection: arms from the mark between the cards, then the frame round all four (brass, drawn on)
      const arm = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>`;
      const m = MEDAL / 2;
      wire = el('div', { style: 'left:0;top:0;width:1920px;height:1080px', html:
        `<svg viewBox="0 0 1920 1080" width="1920" height="1080" fill="none" stroke="#A8772A" stroke-width="3" stroke-linecap="round" style="display:block;overflow:visible">
          <g class="arms">${arm(CX, CY - m, CX, F.y0)}${arm(CX + m, CY, F.x1, CY)}${arm(CX, CY + m, CX, F.y1)}${arm(CX - m, CY, F.x0, CY)}</g>
          <g class="halves">${framePaths().map(d => `<path d="${d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>`).join('')}</g></svg>` }, g);
      arms = [...wire.querySelectorAll('.arms path')];
      halves = [...wire.querySelectorAll('.halves path')];

      // Barnaby's mark where the four meet, on a round of the paper ringed in brass
      medal = el('div', { style: `left:${CX - m}px;top:${CY - m}px;width:${MEDAL}px;height:${MEDAL}px;border-radius:50%;background:var(--ground);` +
        'border:3px solid #A8772A;display:grid;place-items:center' }, g);
      mk = el('div', { cls: 'mk', html: LOOK.markSVG(LOOK.BRASS), style: 'width:66px;height:66px;margin-top:-4px' }, medal);

      claim = el('div', { cls: 'read', text: 'Barnaby does all four, connected.', style: 'left:0;top:872px;width:1920px;text-align:center;white-space:nowrap' }, g);
    },

    render(t) {
      LOOK.settle(label, t, T.label);
      const tog = E(t, T.together, T.togetherD);
      cards.forEach((k, i) => {
        // in: rises 10 px and fades up, quiet; then lit or quiet; then drawn in toward the centre
        const a = T.cards + i * T.cardGap, inn = E(t, a, .75);
        const L = lit(i, t), o = own(i, t);
        k.c.style.opacity = LOOK.f4(inn * (DIM + (1 - DIM) * L));
        k.c.style.visibility = inn > .001 ? 'visible' : 'hidden';
        const sx = i % 2 ? -1 : 1, sy = i < 2 ? 1 : -1;
        const x = sx * SHIFT * tog, y = (1 - inn) * 10 + sy * SHIFT * tog;
        k.c.style.transform = Math.abs(x) < .01 && Math.abs(y) < .01 ? '' : `translate(${LOOK.f2(x)}px,${LOOK.f2(y)}px)`;
        k.focus.style.opacity = LOOK.f4(o);
        k.tile.style.background = mix(C.tileQuiet, C.tileLit, L);
        k.tile.style.color = mix(C.icoQuiet, C.icoLit, L);
        // its Synapse mode, as it lights
        const n = E(t, T.mode[i], .6);
        k.node.style.opacity = LOOK.f4(n);
        k.node.style.transform = n >= 1 ? '' : `translateY(${LOOK.f2((1 - n) * 8)}px)`;
      });

      // the mark lands where they meet and rings once; the arms run out from it; the frame closes round all four
      const md = E(t, T.medal, .6);
      medal.style.opacity = LOOK.f4(md);
      medal.style.visibility = md > .001 ? 'visible' : 'hidden';
      medal.style.transform = md >= 1 ? '' : `scale(${LOOK.f4(.86 + .14 * md)})`;
      LOOK.ring(mk, (t - T.ring) / 1.4, .8);
      const ka = E(t, T.arms, T.armsD), kf = E(t, T.frame, T.frameD);
      for (const p of arms) { p.setAttribute('stroke-dashoffset', LOOK.f4(1 - ka)); p.setAttribute('opacity', ka > 0 ? '1' : '0'); }
      for (const p of halves) { p.setAttribute('stroke-dashoffset', LOOK.f4(1 - kf)); p.setAttribute('opacity', kf > 0 ? '1' : '0'); }

      LOOK.settle(claim, t, T.claim);
    },
  });
})();
