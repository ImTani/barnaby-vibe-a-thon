/* The ad, 11. The end. Mon 23 Nov at dusk, then the end card (video/ad/AD_PLAN.md beat 11 and the director's cut set:
 * Any system folded into the end card; no closing line: show, don't tell). The film's v5 scene 9
 * (video/v2/film/scenes/s9.js) is the reference: its titles over the two desks, then its card.
 *  - A cut on the Workload tab: the last thing he did. The dusk desk, the lamp on, Martin's mug beside the keyboard
 *    (06_medium_dusk, the operator's hand, closing in very gently); its glass the live desk: Theo's Reports page on the
 *    Workload tab, his window with the Build's receipt, the arrow where the click left it.
 *  - The end card (video/ad/look/end-card.html, F2), driven on the clock: its beat 1 lies over the dusk desk on a soft
 *    scrim (ground 'desk'): "Looks after a bike shop" comes up on end_any1 and its ending turns on end_any2 ("a crew's
 *    notes") and end_any3 ("a render box"); Theo's line is written on from end_tagline at the comp's own hand-drawn pace
 *    ("Every system deserves a butler." 2.0 s, then "Even the old ones." 1.1 s), held whole; beat 2 (the charcoal,
 *    Barnaby, the four verbs with their Synapse steps and the run's times, Built on Synapse CLI, the repo, the voices,
 *    the small print) settles in reading order on end_credits. (end_verbs, 2.2 s after the tagline, would cut the line
 *    off half written: the comp's hand needs 3.25 s and a breath to be read whole, so beat 2 waits for end_credits.)
 *  - fade_out: to black by the end. */
(function () {
  const B = window.ADB, C = B.scene(11), S = C.start, E = C.end;
  const EC = M('end_card'), FADE = M('fade_out');
  const CLIENT = [798, 60, 460, 578];
  const HAND_D = 2.0, CODA_D = 1.1, LIFT = .15;                       // the comp's own (end-card.html)
  const CARD = {
    in: +(M('end_any1') - EC).toFixed(3),
    swaps: [+(M('end_any2') - EC).toFixed(3), +(M('end_any3') - EC).toFixed(3)],
    hand: +(M('end_tagline') - EC).toFixed(3),
    coda: +(M('end_tagline') - EC + HAND_D + LIFT).toFixed(3),
    beat2: +(M('end_credits') - EC).toFixed(3),
    dur: +(E - EC).toFixed(3),
    ground: 'desk',
  };
  if (CARD.coda + CODA_D + .8 + .5 > CARD.beat2 + 1e-6) B.err(`a11: the line is not read whole before beat 2 (coda ends ${(CARD.coda + CODA_D).toFixed(2)} s, beat 2 at ${CARD.beat2} s)`);

  let run, card, cardLast = null;
  Scene({
    id: '11', start: S, end: E, fadeIn: 0,
    build(root) {
      // the desk as the Build left it (16:16, a minute later): Theo's Workload tab, his window's receipt (the end of the
      // Build's track, held), the arrow resting where the click left it
      const R10 = B.track('build2');
      const YES = [CLIENT[0] + 336, CLIENT[1] + 355];
      const P = pointer('shop', { rest: [S, YES[0], YES[1]] });
      const D = desk({ pointer: P, app: R10, state: t => Object.assign({ preset: 'dusk-workload', page: 'reports', reports: 'built' }, tick('16:17:10', t - S)) });
      run = seq(root, [
        // the dusk desk, closing in very gently towards the screen and his mug, under beat 1
        { src: 'world/06_medium_dusk.png', at: S, cam: [[S, 960, 540, 1.0], [EC + CARD.beat2, 1010, 575, 1.05]] },
      ], E, { scene: 11, desk: D });
      // the end card over it, in screen space (its own scrim and ground)
      card = el('iframe', { cls: 'ov', attrs: { src: '../../ad/look/end-card.html', scrolling: 'no', tabindex: '-1', allowtransparency: 'true' } }, root);
      css(card, { border: '0', background: 'transparent', zIndex: 80, pointerEvents: 'none' });
      LIVE_FRAMES.push(card);
      this.run = run; this.D = D; this.card = card; this.CARD = CARD;
    },
    render(t) {
      run.render(t);
      // always laid out (the comp measures its type); nothing of it shows before the card's start
      const st = Object.assign({ t: +Math.max(-.5, t - EC).toFixed(4) }, CARD), j = JSON.stringify(st);
      if (j !== cardLast) { card.contentWindow.COMP.render(st); cardLast = j; }
      Q.setBlack(easeInOutSine(P(t, FADE, E - FADE)));
    },
  });
})();
