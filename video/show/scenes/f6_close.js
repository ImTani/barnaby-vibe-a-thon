/* F6, the close (SHOW_PLAN.md), on the ad's end-card charcoal. One beat, one step (F6.close): his mark and the line
 * ("Synapse makes your systems agent-ready. Barnaby is the agent."), then in the hand, written on as it is said,
 * "Every system deserves a butler." and, in brass, "…even the old ones."; then the repo and "Built on Synapse".
 * It ends the film (END = FILM_DURATION), so its last frame holds. A pure function of t. */
(function () {
  const START = 110, END = 118;
  const T = { mark: 110.5, ring: 110.7, line1: 110.6, line2: 110.9, hand: 112.4, handD: 2.0, coda: 114.7, codaD: 1.1,
    rule: 116.0, repo: 116.2, built: 116.4, hold: 117.4 };
  LOOK.beat('F6.close', START + .3, T.hold);

  let mk, line1, line2, hand, coda, rule, repo, built;

  Scene({
    id: 'f6-close', start: START, end: END, drift: 0, fadeIn: .6, fadeOut: .6,

    build(root) {
      const g = LOOK.ground(root, true);
      mk = LOOK.mark(g, 928, 140, 64, LOOK.BRASS_DARK);
      line1 = el('div', { cls: 'read', text: 'Synapse makes your systems agent-ready.', style: 'left:0;top:236px;width:1920px;text-align:center;color:var(--ivory-2)' }, g);
      line2 = el('div', { cls: 'read b', text: 'Barnaby is the agent.', style: 'left:0;top:310px;width:1920px;text-align:center;color:var(--ivory)' }, g);
      hand = LOOK.hand(g, 'Every system deserves a butler.', 'left:0;top:462px;width:1920px;text-align:center;color:#F1ECE2');
      coda = LOOK.hand(g, '…even the old ones.', 'left:0;top:566px;width:1920px;text-align:center;color:var(--brass)');
      coda.e.style.transform = 'rotate(-1.6deg) translateX(46px)';
      rule = el('div', { cls: 'rl', style: 'left:700px;top:752px;width:520px;height:1.5px;background:var(--hair-dark);transform-origin:50% 50%' }, g);
      repo = el('div', { cls: 'fact', text: 'github.com/ImTani/barnaby-vibe-a-thon', style: 'left:0;top:790px;width:1920px;text-align:center;color:var(--ivory)' }, g);
      built = el('div', { cls: 'small', text: 'Built on Synapse', style: 'left:0;top:858px;width:1920px;text-align:center;color:var(--ivory-2)' }, g);
    },

    render(t) {
      LOOK.settle(mk, t, T.mark, { rise: 6 });
      LOOK.ring(mk, (t - T.ring) / 1.4, .8);
      LOOK.settle(line1, t, T.line1);
      LOOK.settle(line2, t, T.line2);
      LOOK.write(hand, t, T.hand, T.handD);
      LOOK.write(coda, t, T.coda, T.codaD);
      LOOK.draw(rule, t, T.rule, .7);
      LOOK.settle(repo, t, T.repo);
      LOOK.settle(built, t, T.built);
    },
  });
})();
