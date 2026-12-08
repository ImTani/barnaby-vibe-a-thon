/* F5, Synapse at the centre (SHOW_PLAN.md). Two beats, a step each:
 *   F5.rungs    "No tools of his own." His four steps, each beside the Synapse command that does it.
 *   F5.learned  "What we learned": seven edges in 0.1.9, seven workarounds with Synapse's own options (README,
 *               "Synapse 0.1.9: issues we hit"), said big; then the one live today in Barnaby's card style (F3's: a
 *               white card, an icon tile, a small label, the serif head, a node), lit, and beside it the issue as filed,
 *               a real screenshot of its top (assets/issue69.png: github.com, logged out, light, at 2x), framed.
 * The issue's number is span#issue-no (ISSUE_NO below). A pure function of t. */
(function () {
  const ISSUE_NO = 'Issue #69';                                 // filed this afternoon (assets/issue69.png is its top)
  const START = 80, END = 88;
  const T = { head: 80.6, sub: 80.85, rules: 81.1, ruleGap: .12, rows: 81.3, rowGap: .18, hold1: 83.0,
    out: 83.05, label: 83.45, big1: 83.6, big2: 83.85, live: 84.25, shot: 84.5, focus: 84.95, filed: 85.15, tick: 85.45, hold2: 86.4 };
  LOOK.beat('F5.rungs', START + .3, T.hold1);
  LOOK.beat('F5.learned', T.hold1, T.hold2);

  const RUNGS = [['Ask', '--auto --local'], ['Unlock', '--endpoints'], ['Compose', '--custom --local'], ['Build', '--discover']];
  // beat 2's grid: F3's cards (776 wide, a 48 gutter, radius 24, a 1.5 px soft line), two side by side
  const W = 776, X0 = 160, X1 = 160 + 776 + 48, CY = 400, BAR = 58, SHOT = { w: 732, h: 498 }, R = 24;
  const H = BAR + 16 + SHOT.h;                                       // the screenshot card's height; the live card's too
  const LINE = '#D3CCBE';
  // his alert icon (24 by 24, 2 px stroke, round ends), on a lit tile: brass tint, brass strong (as F3's lit card)
  const ALERT = '<svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block">' +
    '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.6v.01"/></svg>';

  let a, head, sub, rules, rows, b, label, big1, big2, live, liveFocus, filed, filedTick, shot;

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

      // beat 2: what we learned, big; then the one live today, and the issue as filed
      b = el('div', { cls: 'abs', style: 'left:0;top:0;width:1920px;height:1080px' }, g);
      label = el('div', { cls: 'caps abs', text: 'What we learned', style: `left:${X0}px;top:104px` }, b);
      big1 = el('div', { cls: 'hero abs', text: '7 edges found in Synapse 0.1.9', style: `left:${X0}px;top:148px` }, b);
      big2 = el('div', { cls: 'read i2 abs', text: '7 workarounds, all with Synapse’s own options', style: `left:${X0}px;top:262px;white-space:nowrap` }, b);

      // the live one: Barnaby's card, lit (a brass focus line, a brass tile)
      live = el('div', { cls: 'abs', style: `left:${X0}px;top:${CY}px;width:${W}px;height:${H}px;background:#FFFFFF;border:1.5px solid ${LINE};border-radius:${R}px` }, b);
      liveFocus = el('div', { cls: 'abs', style: `left:-1.5px;top:-1.5px;right:-1.5px;bottom:-1.5px;border:3px solid var(--brass-light);border-radius:${R}px` }, live);
      el('div', { cls: 'abs', html: ALERT, style: 'left:40px;top:40px;width:96px;height:96px;border-radius:24px;display:grid;place-items:center;background:rgb(241,229,201);color:rgb(135,89,15)' }, live);
      el('div', { cls: 'caps abs', text: 'Live today', style: 'left:168px;top:46px' }, live);
      el('div', { cls: 'abs', style: `left:168px;top:82px;width:${W - 168 - 48}px;font:400 52px/1.2 var(--serif-head);color:var(--ink);letter-spacing:-.005em;white-space:nowrap`,
        html: 'Hosted Custom mode:<br>404 since 30 Nov.<br><span class="i2">Its model was retired.</span>' }, live);
      // filed today: a node with a brass tick drawn on, and the issue's number
      filed = el('div', { cls: 'abs', style: `left:168px;top:${H - 40 - 58}px;height:58px;display:flex;align-items:center;white-space:nowrap` }, live);
      const node = el('div', { style: `position:relative;height:58px;padding:0 24px 0 62px;border:1.5px solid ${LINE};border-radius:12px;background:#FFFFFF;` +
        'font:600 34px/55px var(--sans-text);color:var(--ink)', text: 'Filed today' }, filed);
      filedTick = LOOK.tickBox(node, 18, 12, { size: 32, box: false, ink: 'var(--brass-light)' });
      el('span', { cls: 'mono i2', attrs: { id: 'issue-no' }, style: 'margin-left:24px;font-size:34px' }, filed);

      // the issue as filed: a real screenshot of its top, framed in his card with the address above it
      shot = el('div', { cls: 'abs', style: `left:${X1}px;top:${CY}px;width:${W}px;height:${H}px;background:#FFFFFF;border:1.5px solid ${LINE};border-radius:${R}px;overflow:hidden` }, b);
      el('div', { cls: 'small abs', text: 'github.com/2ndbrainlabs-ai/synapse-cli-ts/issues/69',
        style: `left:0;top:0;width:${W - 3}px;height:${BAR}px;line-height:${BAR}px;padding-left:28px;box-sizing:border-box;border-bottom:1.5px solid var(--hair);white-space:nowrap;font-size:26px` }, shot);
      el('img', { cls: 'abs', attrs: { src: 'assets/issue69.png', alt: 'Issue #69 on GitHub', decoding: 'sync' },
        style: `left:${(W - 3 - SHOT.w) / 2}px;top:${BAR + 16}px;width:${SHOT.w}px;height:${SHOT.h}px;display:block` }, shot);
      setText(filed.querySelector('#issue-no'), ISSUE_NO);
    },

    render(t) {
      // beat 1, then away for beat 2
      LOOK.fade(a, t, START - 1, .01, T.out, .5);
      LOOK.settle(head, t, T.head);
      LOOK.settle(sub, t, T.sub);
      rules.forEach((r, i) => LOOK.draw(r, t, T.rules + i * T.ruleGap, .7));
      rows.forEach((r, i) => { LOOK.settle(r.n, t, T.rows + i * T.rowGap); LOOK.settle(r.c, t, T.rows + i * T.rowGap + .1); });

      // beat 2, in reading order: the two lines, the live card, the issue beside it, then lit, then filed
      LOOK.fade(b, t, T.out + .2, .3);
      LOOK.settle(label, t, T.label);
      LOOK.settle(big1, t, T.big1);
      LOOK.settle(big2, t, T.big2);
      LOOK.settle(live, t, T.live);
      LOOK.settle(shot, t, T.shot, { d: .9, rise: 14 });
      LOOK.fade(liveFocus, t, T.focus, .5);
      LOOK.settle(filed, t, T.filed, { rise: 8 });
      LOOK.tickAt(filedTick, t, T.tick);
    },
  });
})();
