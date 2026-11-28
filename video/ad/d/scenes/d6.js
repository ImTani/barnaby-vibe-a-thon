/* Concept D, rows 12-13 (video/ad/d/SCRIPT.md): the evolution and the proof (Mon 23 Nov, 16:21). On d_lib.js
 * (window.DS); every time is a mark of video/ad/d/cues.json (evo_, proof_, the talk beats of proof_ask and proof_idea) or its voice and caption
 * entries, or read from the capture (the bars' arrival).
 *
 * 12 The evolution (evo_in to evo_out). Our own GBA (3rd gen) evolution in pixel art (evolution.html, 240x160 at 6x,
 *    pillarboxed), its phases on the clock: box 1 types "What? THE SHOP'S BACK OFFICE / is evolving!" from evo_in; on
 *    evo_flicker the old form (Theo's "Reports (coming soon!!)" page as a sprite) washes white and the two forms start
 *    alternating, faster and faster (the comp's own curve, its fastest at the flash: the arpeggio bar from
 *    evo_faster); the white flash peaks on evo_flash and steps down; on evo_reveal the new form stands (Theo's built
 *    Reports page with the workload report) in its brass ring, the sparkles burst: the meme beat, a crash zoom (z 1.07)
 *    rolled -2 degrees on the band's hit (the most the comp's text box allows with the rolled frame kept on it). Box 2
 *    on the comp's two pages (its box holds two lines; the d9b frame drew three in a taller box): "Congratulations!
 *    Your SHOP'S / BACK OFFICE evolved into" from evo_fanfare, "BACK OFFICE + WORKLOAD REPORT!" half a second before
 *    evo_hold, read whole to the cut.
 * 13 The proof (proof_in to proof_out), near silence, every shot level and held.
 *    a  The app in its proof window (the capture 'proof', 1280x440 CSS, so the request pins over the bars; the whole
 *       window fills the stage at z 2.45): the build's receipt; Martin's hand on "Hold to talk" holds it for his question
 *       again (proof_ask: "Go on, then. Who's got too much this week?"); his bubble (proof_pin), the work line, the hour bars (Dev 31 h of 20,
 *       Ravi, Priya) with "Dev's carrying thirty-one hours against his twenty." and his question pinned above them. The
 *       caption DEV: [31 HOURS.] HIS WEEK: 20. comes in with the bars and the pin (the capture's first frame with both),
 *       in the band between Barnaby's line and the composer (the only room in this window: the pin, the bars, his line
 *       and the composer fill the rest).
 *    b  CUT on "Priya starts tomorrow" (the line's second caption page) to Theo's own Reports page, the one Barnaby
 *       built (assets/realapp/pages reports: Mechanic workload, Dev 31.0 of 20 overloaded, Priya 0.0 of 30 free), on
 *       the region of EP. 4's "Coming soon!!" (the tab now plain "Reports"; the still at its own 1:1, z 2), held
 *       through "shall I give her the two wheel builds?".
 *    c  CUT back to the proof window as his line ends: the reassign's card (give job 4471 to Priya) rises; "Good idea."
 *       held as a spoken yes (proof_idea: his words land on the card at bubble24, "You said yes ... (by voice)"); the
 *       second change; Thinking; held to the cut. */
(function () {
  'use strict';
  const M = DS.M;

  /* ---- 12 the evolution ---------------------------------------------------------------------------------------- */
  DS.scene('evo', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.live('evolution', { ground: '#000' });
      const IN = M('evo_in'), FL = M('evo_flicker'), FLASH = M('evo_flash'), REV = M('evo_reveal'), FAN = M('evo_fanfare'), HOLD = M('evo_hold');
      const r4 = x => +(+x).toFixed(4);
      // the comp's clock from evo_in: the wash on the flicker (it takes .4 s), the alternation after it, the flash, the
      // reveal; box 2 on the comp's two pages (its box holds two lines): the first from the fanfare, the last line half
      // a second before the fanfare's last chord (evo_hold), so it is typed by the chord and read to the cut
      const state = t => ({ t: r4(t - IN), white: r4(FL - IN), flick: r4(FL - IN + .4), flash: r4(FLASH - IN), reveal: r4(REV - IN), cps: 30, bars: 'black',
        pages: [{ lines: ['What? THE SHOP\'S BACK OFFICE', 'is evolving!'], at: .05 },
                { lines: ['Congratulations! Your SHOP\'S', 'BACK OFFICE evolved into'], at: r4(FAN - IN) },
                { lines: ['BACK OFFICE + WORKLOAD REPORT!'], at: r4(HOLD - .5 - IN) }] });
      // the reveal's crash: z 1.07 rolled -2 degrees keeps the rolled frame on the comp and its text box whole
      const cam = DS.cam(DS.whole(S), [{ at: REV, to: { x: 960, y: 540, z: 1.07, r: -2 }, ease: 'crash' }]);
      this.run = DS.run(root, [DS.shot(S, { at: a, cam, state, meme: true, label: 'the evolution' })], e, { scene: this.id });
    },
    render(t) { this.run.render(t); },
  });

  /* ---- 13 the proof ------------------------------------------------------------------------------------------- */
  DS.scene('proof', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('proof');
      const W = DS.whole(S);                                    // z 2.45: the proof window fills the stage
      const TALK = DS.boxAt(S, 'talk');
      // the cut to Theo's page on "Priya starts tomorrow" (the line's second caption page) and back as the line ends
      const dev = (CUES.captions || []).filter(c => c.key === 'proof_dev').sort((p, q) => p.a - q.a);
      const BACK = DS.line('proof_dev').speech[1], PRIYA = dev.length > 1 ? dev[1].a : (M('proof_dev') + BACK) / 2;
      if (dev.length < 2) DS.err('proof: the line proof_dev has one caption page; the cut to the page falls mid-line');
      // his hand rests on "Hold to talk" (he holds it twice: the question, then "Good idea.")
      const P = DS.pointer({ rest: [a, 936.5, 391] });
      P.talk(DS.n('proof_ask'), TALK);
      P.talk(DS.n('proof_idea'), TALK);
      this.run = DS.run(root, [
        DS.shot(S, { at: a, cam: W, pointer: P, proof: [[a, PRIYA]], label: 'the app (proof): the question, the hour bars' }),
        DS.shot(DS.page('reports'), { at: PRIYA, cam: { x: 520, y: 470, z: 2, r: 0 }, proof: [[PRIYA, BACK]], label: 'Theo\'s Reports page, built' }),
        DS.shot(S, { at: BACK, cam: W, pointer: P, proof: [[BACK, e]], label: 'the app (proof): the reassign' }),
      ], e, { scene: this.id });
      // the caption: in with the bars and the pin (the capture's first frame with both, after his bubble), out on the
      // cut to Theo's page
      const f = S.frames.find(g => g.t >= M('proof_pin') && g.boxes && g.boxes.bars && g.boxes.pin_q);
      const IN = f ? f.t : M('proof_dev');
      if (!f) DS.err('proof: no frame with the bars and the pin; the caption comes in on proof_dev');
      this.cap = DS.meme(root, { lines: ['Dev: [31 hours.] His week: 20.'], at: IN, out: PRIYA, anchor: 'bl', x: 250, y: 806, tilt: -2 });
      this.capIn = IN;
    },
    render(t) { this.run.render(t); this.cap.render(t); },
  });
})();
