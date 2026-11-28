/* Concept D, row 18 (video/ad/d/SCRIPT.md): the post-credits (Mon 23 Nov, 16:23, a little after the reassign). On
 * d_lib.js (window.DS); every time is a mark of video/ad/d/cues.json (post_) and the talk beat of
 * post_order (keyed by line key: DS.n).
 * The app is the capture 'post' (light, 1280x720 CSS at 3x: 1:1 at z 3).
 *
 * 18 Post-credits (post_in to post_out).
 *    a  The app, later that day: the whole app, level, the week level now (the hour bars after the reassign: Dev 19 1/2
 *       of 20). Martin's hand rests on "Hold to talk" and holds it for "Barnaby. Order four hundred brake pads."
 *       (post_order); as Listening shows, one move in on the composer (z 2.4).
 *    b  CUT as his bubble lands (bubble27) to one level framing (z 2) that holds the whole exchange: "Four hundred,
 *       Martin?" whole at its onset, the order card rising (post_card: Order 400 x Brake pads (Shimano resin, pair)?
 *       From Madison, 2,600.00); his pointer drifts to Not now (post_pointer to the capture's own hover); "...Just
 *       checking." said aloud (D's subtitle); the click (post_click): the card becomes the real declined kept line,
 *       "Not now: 400 x Brake pads (Shimano resin, pair) from Madison", Thinking on the run's clock. */
(function () {
  'use strict';
  const M = DS.M;

  DS.scene('post', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('post');
      const B27 = DS.talk(DS.n('post_order')), PTR = M('post_pointer'), CLICK = M('post_click');
      const TALK = DS.boxAt(S, 'talk'), NO = DS.boxAt(S, 'secondary');
      // his hand rests on "Hold to talk" at the cut (the capture hovers it half a second later), holds it for his line,
      // then drifts to Not now and clicks it
      const P = DS.pointer({ rest: [a, 936.5, 671] });
      P.talk(DS.n('post_order'), TALK);
      const hv = S.frames.find(f => f.t >= PTR && f.t <= CLICK && f.state && f.state.hover === 'secondary');
      const at = hv ? hv.t - .01 : PTR + .7;
      P.to(at, NO, { d: Math.min(1, Math.max(.6, at - PTR)), name: 'Not now' });
      P.click(CLICK, NO, { name: 'Not now' });
      const camA = DS.cam(DS.whole(S), [{ at: B27.listening + .06, to: { x: 640, y: 512, z: 2.4, r: 0 }, ease: 'move', d: 1.0 }]);
      const CARDF = { x: 640, y: 350, z: 2.0, r: 0 };
      this.run = DS.run(root, [
        DS.shot(S, { at: a, cam: camA, pointer: P, label: 'the app (post): the order' }),
        DS.shot(S, { at: B27.bubble, cam: CARDF, pointer: P, proof: [[B27.bubble, e]], label: 'the app (post): 400, Not now' }),
      ], e, { scene: this.id });
      // "...Just checking." is said aloud: D's subtitle, low, under the card
      this.subs = DS.subs(root, ['post_checking'], { place: () => ({ cx: 960, bottom: 1064 }) });
    },
    render(t) { this.run.render(t); this.subs.render(t); },
  });
})();
