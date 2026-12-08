/* F1 and F2 as one, "The problem" (SHOW_PLAN.md, after the presenter's review). Four beats, a step each, so the
 * presenter moves it on as he says it: each plays its part and holds, and the next one moves at once.
 *   F1.code      the old code types in; its author's line fades, the code stays: "Software outlives the people who
 *                wrote it."
 *   F1.panels    the code steps away; three panels at three sizes, each "The people who built it moved on."
 *   F1.synapse   a repo's files flow into a box marked Synapse, which puts out a column of tools
 *   F1.barnaby   "Synapse makes your systems agent-ready."; then Barnaby's mark arrives with "Barnaby is the agent."
 *                (it rings once), and it holds.
 * A pure function of t: build() makes the DOM once; render() sets every animated property every frame. */
(function () {
  const START = 11.7, END = 25.6;
  const T = { type: 12.1, cps: 110, nl: .05, author: 14.9, caption: 15.0, codeOut: 16.1,
    panels: 16.4, gap: .3, panelsOut: 18.3,
    folder: 18.7, box: 18.9, flow: 19.2, flowGap: .25, flowD: 1.0, link: 20.5, chips: 20.6, chipGap: .15,
    line1: 22.3, line2: 23.8, ring: 24.0,
    hold: [16.0, 18.2, 22.2, 25.0] };                  // each beat's held frame: everything in it settled
  LOOK.beat('F1.code', 11.1, T.hold[0]);               // from F3's held end: the tracks step away as this comes in
  LOOK.beat('F1.panels', T.hold[0], T.hold[1]);
  LOOK.beat('F1.synapse', T.hold[1], T.hold[2]);
  LOOK.beat('F1.barnaby', T.hold[2], T.hold[3]);

  const CODE = [
    'IDENTIFICATION DIVISION.',
    'PROGRAM-ID. ATM-WITHDRAW.',
    'AUTHOR. R. IYER.',
    'DATE-WRITTEN. 1987.',
    '',
    'PROCEDURE DIVISION.',
    '    IF WS-AMOUNT > WS-BALANCE',
    '        MOVE "INSUFFICIENT FUNDS" TO WS-MSG',
    '    ELSE',
    '        SUBTRACT WS-AMOUNT FROM WS-BALANCE',
    '    END-IF.',
  ];
  const AUTHOR = 2;
  const PANELS = [
    ['ATM-WITHDRAW.cbl', 'A bank’s ATM network'],
    ['orders/service.py', 'A retailer’s orders service'],
    ['side-project/app.js', 'Your side project from 2019'],
  ];
  const TOOLS = ['get_order', 'list_orders', 'list_tickets', 'create_refund', 'update_ticket', 'get_customer'];
  const BOX = { x: 700, y: 244, w: 380, h: 132 };
  const FROM = { x: 280, y: BOX.y + BOX.h / 2 }, TO = { x: BOX.x + 30, y: BOX.y + BOX.h / 2 };
  // each line's start time: characters at T.cps, a short pause at each line break
  const LINE_AT = []; { let at = T.type; for (const s of CODE) { LINE_AT.push(at); at += s.length / T.cps + T.nl; } }
  const TYPED = LINE_AT[LINE_AT.length - 1] + CODE[CODE.length - 1].length / T.cps;

  let code, lines, caret, probe, CW = 0, caption, panels, diagram, folder, label, sheets, box, link, chips, line1, row2, mk;

  Scene({
    id: 'f1-problem', start: START, end: END, drift: 0, fadeIn: .6, fadeOut: .6,

    build(root) {
      const g = LOOK.ground(root);
      // 1. the old code, a listing with its sequence numbers
      code = el('div', { style: 'left:160px;top:118px;width:1600px' }, g);
      lines = CODE.map((s, i) => {
        const row = el('div', { cls: 'code', style: 'height:60px;display:flex' }, code);
        el('span', { cls: 'i3', text: String((i + 1) * 100).padStart(6, '0'), style: 'width:192px;flex:none;opacity:.8' }, row);
        return { tx: el('span', {}, row), s };
      });
      probe = el('span', { cls: 'code', text: '0'.repeat(20), style: 'position:absolute;left:0;top:0;visibility:hidden;display:inline-block' }, code);
      caret = el('div', { cls: 'abs', style: 'width:4px;height:46px;background:var(--ink);left:0;top:0' }, code);
      caption = el('div', { cls: 'read', text: 'Software outlives the people who wrote it.', style: 'left:160px;top:850px;white-space:nowrap' }, g);

      // 2. three panels, three sizes
      panels = PANELS.map(([file, name], i) => {
        const x = 160 + i * 560;
        return {
          rule: el('div', { cls: 'rl', style: `left:${x}px;top:300px;width:480px` }, g),
          file: el('div', { cls: 'small mono', text: file, style: `left:${x}px;top:330px` }, g),
          name: el('div', { cls: 'read b', text: name, style: `left:${x}px;top:384px;width:480px` }, g),
          line: el('div', { cls: 'fact i2', text: 'The people who built it moved on.', style: `left:${x}px;top:566px;width:460px` }, g),
        };
      });

      // 3. the repo, Synapse, the tools; then the line, and Barnaby
      diagram = el('div', { style: 'left:0;top:0;width:1920px;height:620px' }, g);
      folder = el('div', { cls: 'abs', style: `left:160px;top:${FROM.y - 90}px;width:240px;height:180px`, html:
        `<svg viewBox="0 0 240 180" width="240" height="180" style="overflow:visible"><path d="M6 30 V170 Q6 176 12 176 H228 Q234 176 234 170 V50 Q234 44 228 44 H114 L98 24 H12 Q6 24 6 30 Z"
          fill="#F6F4EE" stroke="#24211C" stroke-width="3" stroke-linejoin="round"/><path d="M6 64 H234" stroke="#24211C" stroke-width="2" opacity=".35"/></svg>` }, diagram);
      label = el('div', { cls: 'small mono abs', text: 'orders-service/', style: `left:80px;top:${FROM.y + 110}px;width:400px;text-align:center;white-space:nowrap` }, diagram);
      // its files, on their way into Synapse (under the box)
      sheets = [0, 1, 2, 3].map(() => el('div', { cls: 'abs', style: 'left:0;top:0;width:44px;height:56px;border:2.5px solid #24211C;border-radius:3px;background:#F6F4EE',
        html: '<div style="margin:10px 7px 0;height:2px;background:#24211C;opacity:.45"></div><div style="margin:7px 7px 0;height:2px;background:#24211C;opacity:.45"></div><div style="margin:7px 14px 0 7px;height:2px;background:#24211C;opacity:.45"></div>' }, diagram));
      box = el('div', { cls: 'abs', text: 'Synapse', style: `left:${BOX.x}px;top:${BOX.y}px;width:${BOX.w}px;height:${BOX.h}px;border:3px solid #24211C;background:#F6F4EE;
        font:600 var(--read)/${BOX.h - 6}px var(--sans);text-align:center;color:var(--ink);letter-spacing:-.005em` }, diagram);
      link = el('div', { cls: 'rl', style: `position:absolute;left:${BOX.x + BOX.w}px;top:${BOX.y + BOX.h / 2 - 1}px;width:140px` }, diagram);
      chips = TOOLS.map((name, i) => el('div', { cls: 'abs code', text: name, style: `left:1240px;top:${BOX.y + BOX.h / 2 - 228 + 7 + i * 76}px;height:62px;line-height:56px;padding:0 20px;` +
        'border:2px solid var(--ink-2);border-radius:8px;background:#F6F4EE' }, diagram));
      line1 = el('div', { cls: 'read i2', text: 'Synapse makes your systems agent-ready.', style: 'left:0;top:676px;width:1920px;text-align:center' }, g);
      row2 = el('div', { style: 'left:0;top:778px;width:1920px;display:flex;justify-content:center;align-items:flex-end;gap:26px' }, g);
      mk = el('div', { cls: 'mk', html: LOOK.markSVG(LOOK.BRASS), style: 'width:80px;height:80px;margin-bottom:6px' }, row2);
      el('div', { cls: 'hero', text: 'Barnaby is the agent.' }, row2);
    },

    render(t) {
      // 1. the code types in, line by line; the author's line fades; the listing steps away for the panels
      LOOK.fade(code, t, T.type - .2, .2, T.codeOut, .55);
      if (!CW && probe.offsetWidth) CW = probe.offsetWidth / 20;     // the mono's advance (measured once shown)
      let cx = 0, cy = 0;
      lines.forEach((L, i) => {
        const n = Math.floor(clamp((t - LINE_AT[i]) * T.cps, 0, L.s.length));
        setText(L.tx, L.s.slice(0, n));
        if (t >= LINE_AT[i]) { cx = 192 + n * (CW || 24); cy = i * 60; }
      });
      caret.style.transform = `translate(${cx}px,${cy + 7}px)`;
      caret.style.opacity = t >= T.type && t < TYPED + .5 ? 1 : 0;
      lines[AUTHOR].tx.style.opacity = LOOK.f4(1 - .86 * easeInOutSine(P(t, T.author, 1.0)));
      LOOK.settle(caption, t, T.caption, { out: T.panelsOut, outD: .5 });

      // 2. the panels, in reading order
      panels.forEach((p, i) => {
        const a = T.panels + i * T.gap, o = { out: T.panelsOut, outD: .5 };
        LOOK.draw(p.rule, t, a, .7, T.panelsOut, .5);
        LOOK.settle(p.file, t, a + .15, o);
        LOOK.settle(p.name, t, a + .27, o);
        LOOK.settle(p.line, t, a + .39, o);
      });

      // 3. the repo, Synapse, its tools; the line; then Barnaby (his mark rings once)
      LOOK.settle(folder, t, T.folder);
      LOOK.settle(label, t, T.folder + .15);
      LOOK.settle(box, t, T.box);
      sheets.forEach((s, i) => {
        const a = T.flow + i * T.flowGap, u = P(t, a, T.flowD), k = easeInOutSine(u);
        const x = lerp(FROM.x, TO.x, k) - 22, y = lerp(FROM.y, TO.y, k) - 28 - Math.sin(Math.PI * k) * 26;
        s.style.transform = `translate(${LOOK.f2(x)}px,${LOOK.f2(y)}px)`;
        s.style.opacity = LOOK.f4(u <= 0 || u >= 1 ? 0 : Math.min(1, u / .18, (1 - u) / .3));
      });
      LOOK.draw(link, t, T.link, .5);
      chips.forEach((c, i) => {
        const k = easeOutCubic(P(t, T.chips + i * T.chipGap, .8));
        c.style.opacity = LOOK.f4(k);
        c.style.transform = k >= 1 ? '' : `translateX(${LOOK.f2((1 - k) * -120)}px)`;
      });
      LOOK.settle(line1, t, T.line1);
      LOOK.settle(row2, t, T.line2);
      LOOK.ring(mk, (t - T.ring) / 1.4, .8);
    },
  });
})();
