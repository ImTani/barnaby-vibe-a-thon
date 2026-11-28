/* Concept D, rows 16-17 (video/ad/d/SCRIPT.md): Next time and the end card. On d_lib.js (window.DS); every time is a
 * mark of video/ad/d/cues.json (next_, end_) or the grid.
 *
 * 16 Next time (next_in to next_out). The anime next-episode card over another system: Theo's hologram of Quorum, the
 *    film crew's notes app (the story film's own comp, video/v2/look/worlds2/comps/theo-lisbon-holo.html, read only:
 *    the real Synapse scan of the crew's edge/api.py, "Extracted 13 endpoints", the routes flying into their rooms,
 *    "quorum, the crew's memory"), building from its code under the card from next_in (3.6 s, the film's own pace),
 *    its six read-only tools lighting after. The title (title.html 'next') slams in word by word on the chime, its
 *    brass block [FILM CREW'S NOTES APP] landing on a grid beat (DS.slam, beats: 3): the meme beat, a crash zoom on
 *    the hologram (z 1.1) rolled -2.5 degrees on the block's hit. The title leaves with the comp's push before the cut.
 * 17 End card (end_in to end_out), in silence: end.html on the charcoal (Barnaby's mark ringing once, Barnaby, the
 *    line; the four verbs with their Synapse steps and the run's figures from end_verbs; Built on Synapse CLI, the repo,
 *    the event, the voices and the music, the small print from end_credits), whole and level. */
(function () {
  'use strict';
  const M = DS.M;
  const r4 = x => +(+x).toFixed(4);

  /* ---- 16 Next time ------------------------------------------------------------------------------------------- */
  DS.scene('next', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.live('holo', { url: '../look/worlds2/comps/theo-lisbon-holo.html', ground: '#0A0908' });
      const lin = (t, s, d, top = 1) => r4(top * clamp((t - s) / d));
      const B0 = M('next_in') + .2, BS = 3.6;                  // Quorum built from its code over the film's 3.6 s
      const state = t => ({ t: r4(t - a + 1.2), fx: 1, build: lin(t, B0, BS), buildSecs: BS, lit: lin(t, B0 + BS, .9, 6), ready: lin(t, B0 + BS + .9, .3) });
      const NB = 3, HIT = DS.beatAt(DS.ov('next').in, NB);    // the brass block's grid beat (DS.slam's, with beats: 3)
      const cam = DS.cam(DS.whole(S), [{ at: HIT, to: { x: 960, y: 540, z: 1.1, r: -2.5 }, ease: 'crash' }]);
      this.run = DS.run(root, [DS.shot(S, { at: a, cam, state, meme: true, label: 'Next time: the crew\'s notes app' })], e, { scene: this.id });
      this.title = DS.slam(root, 'next', { beats: NB });
    },
    render(t) { this.run.render(t); this.title.render(t); },
  });

  /* ---- 17 the end card ---------------------------------------------------------------------------------------- */
  DS.scene('end', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.live('end', { ground: '#1F1E1C' });
      const V = M('end_verbs') - a, C = M('end_credits') - a;
      // the mark, the name and the line before the verbs (end_verbs); the rest and the small print from end_credits
      const state = t => ({ t: r4(t - M('end_mark')), mark: .3, name: .7, line: 1.0, verbs: r4(V), rest: r4(C), fine: r4(C + .5) });
      this.run = DS.run(root, [DS.shot(S, { at: a, cam: DS.whole(S), state, label: 'the end card' })], e, { scene: this.id });
    },
    render(t) { this.run.render(t); },
  });
})();
