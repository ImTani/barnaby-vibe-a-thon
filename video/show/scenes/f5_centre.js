/* F5, Synapse at the centre (SHOW_PLAN.md). Two beats, a step each:
 *   F5.rungs    "No tools of his own." His four steps, each beside the Synapse command that does it.
 *   F5.learned  "What we learned on 0.1.9": seven one-line issues, each worked around (README, "Synapse 0.1.9: issues
 *               we hit"); the last one marked: hosted Custom mode's 404, filed today.
 * The issue's number goes in span#issue-no once it's filed: set ISSUE_NO below (or the span's text). A pure function
 * of t. */
(function () {
  const ISSUE_NO = 'Issue #69';                                 // e.g. 'Issue #12', once filed
  const START = 80, END = 88;
  const T = { head: 80.6, sub: 80.85, rules: 81.1, ruleGap: .12, rows: 81.3, rowGap: .18, hold1: 83.0,
    out: 83.05, head2: 83.5, items: 83.8, itemGap: .16, last: 84.9, hold2: 86.4 };
  LOOK.beat('F5.rungs', START + .3, T.hold1);
  LOOK.beat('F5.learned', T.hold1, T.hold2);

  const RUNGS = [['Ask', '--auto --local'], ['Unlock', '--endpoints'], ['Compose', '--custom --local'], ['Build', '--discover']];
  const LEARNED = [
    'Every parameter comes out untyped, none required',
    'The API’s error body never reaches the agent',
    'Writes ~/.synapse even with telemetry off',
    'Repeated builds leave _2.py, _3.py behind',
    'Query params and router prefixes are dropped',
    'Generated servers need mcp 1.30, not 2.x',
  ];

  let a, head, sub, rules, rows, b, head2, caps, items, band, bandBar, last1, last2, lastTick;

  Scene({
    id: 'f5-centre', start: START, end: END, drift: 0, fadeIn: .6, fadeOut: .6,

    build(root) {
      const g = LOOK.ground(root);
      // beat 1: his steps, Synapse's commands
      a = el('div', { cls: 'abs', style: 'left:0;top:0;width:1920px;height:1080px' }, g);
      head = el('div', { cls: 'hero abs', text: 'No tools of his own.', style: 'left:160px;top:128px' }, a);
      sub = el('div', { cls: 'read i2 abs', text: 'Every one comes from Synapse.', style: 'left:160px;top:238px;white-space:nowrap' }, a);
      rules = [0, 1, 2, 3, 4].map(i => el('div', { cls: 'rl ' + (i ? 'hair' : ''), style: `position:absolute;left:160px;top:${380 + 110 * i}px;width:1600px` }, a));
      rows = RUNGS.map(([rung, flags], i) => {
        const r = el('div', { cls: 'abs', style: `left:160px;top:${381 + 110 * i}px;width:1600px;height:110px;display:flex;align-items:center` }, a);
        const n = el('div', { cls: 'read b', text: rung, style: 'width:480px;flex:none' }, r);
        const c = el('div', { cls: 'code', html: `<span class="i3">synapse build </span>${esc(flags)}` }, r);
        return { n, c };
      });

      // beat 2: what we learned
      b = el('div', { cls: 'abs', style: 'left:0;top:0;width:1920px;height:1080px' }, g);
      head2 = el('div', { cls: 'read b abs', text: 'What we learned on 0.1.9', style: 'left:160px;top:112px;white-space:nowrap' }, b);
      caps = el('div', { cls: 'caps abs', text: 'Worked around', style: 'left:1360px;top:176px;width:400px;text-align:right' }, b);
      items = LEARNED.map((s, i) => {
        const y = 214 + 84 * i;
        return {
          rule: el('div', { cls: 'rl hair', style: `position:absolute;left:160px;top:${y}px;width:1600px` }, b),
          tx: el('div', { cls: 'fact abs', text: s, style: `left:160px;top:${y + 16}px;white-space:nowrap` }, b),
          tk: LOOK.tickBox(b, 1716, y + 20),
        };
      });
      const y6 = 214 + 84 * 6;
      band = el('div', { cls: 'abs', style: `left:160px;top:${y6}px;width:1600px;height:170px;background:var(--tint)` }, b);
      bandBar = el('div', { cls: 'abs', style: `left:160px;top:${y6}px;width:6px;height:170px;background:var(--ink);transform-origin:50% 0` }, b);
      last1 = el('div', { cls: 'fact abs', text: 'Hosted Custom mode: 404 since 30 Nov (retired model).', style: `left:196px;top:${y6 + 22}px;white-space:nowrap` }, b);
      last2 = el('div', { cls: 'abs', style: `left:196px;top:${y6 + 88}px;white-space:nowrap;font:600 var(--body)/1.3 var(--serif-head);color:var(--ink)`,
        html: '<span class="filed">Filed today.</span> <span id="issue-no" class="mono i2" style="font-weight:400;margin-left:14px"></span>' }, b);
      lastTick = LOOK.tickBox(b, 1716, y6 + 63);
      setText(last2.querySelector('#issue-no'), ISSUE_NO);
    },

    render(t) {
      // beat 1, then away for beat 2
      LOOK.fade(a, t, START - 1, .01, T.out, .5);
      LOOK.settle(head, t, T.head);
      LOOK.settle(sub, t, T.sub);
      rules.forEach((r, i) => LOOK.draw(r, t, T.rules + i * T.ruleGap, .7));
      rows.forEach((r, i) => { LOOK.settle(r.n, t, T.rows + i * T.rowGap); LOOK.settle(r.c, t, T.rows + i * T.rowGap + .1); });

      // beat 2, in reading order; the last row is the one still open upstream
      LOOK.fade(b, t, T.out + .2, .3);
      LOOK.settle(head2, t, T.head2);
      LOOK.settle(caps, t, T.head2 + .15);
      items.forEach((it, i) => {
        const at = T.items + i * T.itemGap;
        LOOK.draw(it.rule, t, at, .6);
        LOOK.settle(it.tx, t, at + .05);
        LOOK.settle(it.tk, t, at + .3);
        LOOK.tickAt(it.tk, t, at + .55);
      });
      LOOK.fade(band, t, T.last, .5);
      bandBar.style.transform = `scaleY(${LOOK.f4(easeInOutSine(P(t, T.last, .6)))})`;
      LOOK.settle(last1, t, T.last + .1);
      LOOK.settle(last2, t, T.last + .35);
      LOOK.settle(lastTick, t, T.last + .4);
      LOOK.tickAt(lastTick, t, T.last + .65);
    },
  });
})();
