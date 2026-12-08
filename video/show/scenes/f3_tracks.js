/* F3, the four tracks (SHOW_PLAN.md, after the presenter's review): four beats, a step each.
 *   F3.track1  the four tracks come in as one ruled table, quiet; Track 1 lights (a tint behind its column) and its
 *              Synapse mode chip comes in: Auto mode
 *   F3.track2  Track 1 steps back; Track 2 lights, with Custom mode
 *   F3.track3  Track 3 lights, with --discover
 *   F3.track4  all four light; a brass rule sweeps under them from Barnaby's mark (it rings once); under each, the
 *              step of his that does that job ("Ask and Unlock", "Compose", "Build", "All four, connected"); then it
 *              holds on "Barnaby does all four, connected."
 * A pure function of t. */
(function () {
  const START = 3.0, END = 11.7;
  const T = { label: 3.3, top: 3.4, cards: 3.55, cardGap: .1, bottom: 3.7,
    lit: [-1, 5.25, 6.55, 99], tint: [3.9, 5.25, 6.55], chip: [4.3, 5.55, 6.85], all: 7.85,
    mark: 8.0, ring: 8.2, sweep: 8.2, sweepD: 1.3, under: 8.4, underGap: .3, claim: 10.2,
    hold: [5.2, 6.5, 7.8, 11.1] };
  LOOK.beat('F3.track1', 2.4, T.hold[0]);               // from F0's held end: F0 steps away as this comes in
  LOOK.beat('F3.track2', T.hold[0], T.hold[1]);
  LOOK.beat('F3.track3', T.hold[1], T.hold[2]);
  LOOK.beat('F3.track4', T.hold[2], T.hold[3]);

  const TRACKS = [
    ['Track 1', 'Make a legacy app agent-ready', 'Auto mode', false, 'Ask and Unlock'],
    ['Track 2', 'One smart tool from many small functions', 'Custom mode', false, 'Compose'],
    ['Track 3', 'A copilot across two systems, updated live', '--discover', true, 'Build'],
    ['Track 4', 'Open innovation', '', false, 'All four, connected'],
  ];
  const X = i => 160 + 410 * i, W = 370, TOP = 200, BOT = 600, DIM = .3;

  let label, top, bottom, cols, sweep, mk, claim;

  /** how lit card i is at t: 0 (quiet) to 1, its own beat, then all four from T.all */
  function lit(i, t) {
    const a = T.lit[i], b = T.lit[i + 1] ?? 99;
    const own = easeInOutSine(P(t, a, .5)) * (1 - easeInOutSine(P(t, b, .5)));
    return Math.max(i === 3 ? 0 : own, easeInOutSine(P(t, T.all, .5)));
  }

  Scene({
    id: 'f3-tracks', start: START, end: END, drift: 0, fadeIn: .6, fadeOut: .6,

    build(root) {
      const g = LOOK.ground(root);
      label = el('div', { cls: 'caps', text: 'The four tracks', style: `left:160px;top:${TOP - 62}px` }, g);
      cols = TRACKS.map(([n, title, mode, mono, his], i) => ({
        tint: i < 3 ? el('div', { style: `left:${X(i) - (i ? 20 : 0)}px;top:${TOP}px;width:${W + (i ? 40 : 20)}px;height:${BOT - TOP}px;background:var(--tint)` }, g) : null,
        v: i ? el('div', { cls: 'rl v', style: `left:${X(i) - 21}px;top:${TOP + 2}px;height:${BOT - TOP - 2}px` }, g) : null,
        card: el('div', { style: `left:${X(i)}px;top:${TOP}px;width:${W}px;height:${BOT - TOP}px` }, g),
        his: el('div', { text: his, style: `left:${X(i)}px;top:${BOT + 44}px;width:${W}px;font:600 var(--body)/1.25 var(--serif-head);color:var(--ink)` }, g),
        n, title, mode, mono,
      }));
      for (const c of cols) {
        el('div', { cls: 'caps abs', text: c.n, style: 'left:0;top:34px' }, c.card);
        el('div', { cls: 'abs', text: c.title, style: `left:0;top:84px;width:${W}px;font:600 var(--body)/1.25 var(--serif-head);color:var(--ink)` }, c.card);
        c.chip = c.mode ? el('div', { cls: 'abs ' + (c.mono ? 'code' : 'fact'), text: c.mode,
          style: `left:0;top:${BOT - TOP - 104}px;height:64px;line-height:58px;padding:0 20px;border:2px solid var(--ink-2);border-radius:8px;color:var(--ink);white-space:nowrap` }, c.card) : null;
      }
      top = el('div', { cls: 'rl', style: `left:160px;top:${TOP}px;width:1600px` }, g);
      bottom = el('div', { cls: 'rl', style: `left:160px;top:${BOT}px;width:1600px` }, g);
      sweep = el('div', { cls: 'rl brass', style: `left:160px;top:${BOT - 1}px;width:1600px` }, g);
      mk = LOOK.mark(g, 88, BOT - 26, 50, LOOK.BRASS);
      claim = el('div', { cls: 'read', text: 'Barnaby does all four, connected.', style: 'left:160px;top:846px;white-space:nowrap' }, g);
    },

    render(t) {
      LOOK.settle(label, t, T.label);
      LOOK.draw(top, t, T.top, .8);
      LOOK.draw(bottom, t, T.bottom, .8);
      cols.forEach((c, i) => {
        if (c.v) LOOK.draw(c.v, t, T.cards + i * T.cardGap - .1, .6);
        // the card comes in, then sits quiet or lit
        const inn = LOOK.settle(c.card, t, T.cards + i * T.cardGap);
        c.card.style.opacity = LOOK.f4(inn * (DIM + (1 - DIM) * lit(i, t)));
        if (c.tint) LOOK.fade(c.tint, t, T.tint[i], .5, Math.min(T.lit[i + 1], T.all), .5);
        if (c.chip) LOOK.settle(c.chip, t, T.chip[i]);
        LOOK.settle(c.his, t, T.under + i * T.underGap);
      });
      LOOK.settle(mk, t, T.mark, { rise: 6 });
      LOOK.ring(mk, (t - T.ring) / 1.4, .8);
      LOOK.draw(sweep, t, T.sweep, T.sweepD);
      LOOK.settle(claim, t, T.claim);
    },
  });
})();
