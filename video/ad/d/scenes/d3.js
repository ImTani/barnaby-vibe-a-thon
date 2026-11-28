/* Concept D, rows 7-8 (video/ad/d/SCRIPT.md): EP. 2 Unlock (Mon 23 Nov, 08:55-08:56) and its QUEST CLEARED. On
 * d_lib.js (window.DS); every time is a mark of video/ad/d/cues.json (ep2_, qc2_, talk6, bubble6).
 * The app is the capture 'unlock' (light, 1280x720 CSS at 3x: 1:1 at z 3).
 *
 *  7 EP. 2 Unlock (ep2_slam to ep2_box_out).
 *    a  The cut to 08:55 (time passed across the QUEST CLEARED): the whole app, level, the answer still in it; EP. 2's
 *       title slams in over the top left on the cut, its brass block on a beat. His hand comes to "Hold to talk" and
 *       holds it for "Alright, order ten from Madison, then." (talk6); as Listening shows, one move: in on the composer.
 *    b  A cut as his bubble lands (bubble6) to one level, centred framing (z 2.4) that holds every proof of the episode
 *       in turn while the app scrolls itself: Barnaby's "Theo built the system a way to order. I'd need the key. Shall
 *       I?", the key card rising (ep2_key_card), his hand coming up from the composer to "Give him the key" (the
 *       capture's own hover) on "Go right ahead." (said in the room, not to the app: D's subtitle), the click
 *       (ep2_key_click) and its held, pressed beat (ep2_hold, the camera still under the VFX cut-in), the key fitted; his hand off the card while the order card rises (ep2_order_card), back to
 *       "Order them" (ep2_order_hand to ep2_order_hover) and the silent click (ep2_order_click); the receipt
 *       (ep2_receipt: order no. 3, with your click). On the blip (ep2_box_in) the pixel text box (gbabox.html) under the
 *       receipt types BARNABY learned ORDER PARTS!, the fanfare on ep2_fanfare.
 *  8 QUEST CLEARED (qc2_in to qc2_out): README line 3 struck (line 2 struck already), the System's banner. */
(function () {
  'use strict';
  const M = DS.M;

  DS.scene('ep2', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('unlock');
      const bub = M('bubble6'), card = M('ep2_key_card'), click = M('ep2_key_click'), order = M('ep2_order_click');
      // his hand: right of the column at the cut; "Hold to talk" for line 6; up to the key card's yes; off the card
      // while the order card rises; to its yes on the clock's hand mark; it rests where it clicked
      const P = DS.pointer({ rest: [a, 1096, 524] });
      DS.hold(P, S, 6);
      DS.press(P, S, 'primary', click, { name: 'Give him the key' });
      P.to(M('ep2_order_card') - .1, [1012, 612]);
      DS.press(P, S, 'primary', order, { name: 'Order them', d: DS.hoverT(S, 'primary', order) - M('ep2_order_hand') });
      // a: the whole app, then in on the composer as Listening shows
      const camA = DS.cam(DS.whole(S), [{ at: DS.talk(6).listening + .06, to: { x: 640, y: 512, z: 2.4, r: 0 }, ease: 'move', d: 1.0 }]);
      // b: one level framing for the key card, the order card and the receipt with the box under it
      const proof = { x: 640, y: 405, z: 2.4, r: 0 };
      this.run = DS.run(root, [
        DS.shot(S, { at: a, cam: camA, pointer: P, label: 'the app (unlock): the order' }),
        // (proof: the key card to the click, then the receipt; the held, pressed beat after the click (ep2_hold) is the
        // VFX cut-in's, over this same still camera, so the proof span ends at the click and leaves the click its hit)
        DS.shot(S, { at: bub, cam: proof, pointer: P, proof: [[card, click], [M('ep2_receipt'), e]], label: 'the app (unlock): the key, the order, the receipt' }),
      ], e, { scene: this.id });
      this.title = DS.slam(root, 'ep2_title', { lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 });
      // "Go right ahead." is said in the room, not held to talk: a subtitle, low and clear of the card
      this.subs = DS.subs(root, ['ep2_ahead'], { place: () => ({ cx: 960, bottom: 1056 }) });
      // the text box: in on the blip, its one page typing at the console's pace
      const bin = M('ep2_box_in'), bout = M('ep2_box_out');
      this.box = DS.overlay(root, 'gbabox', { z: 50 });
      this.BOX = t => (t < bin - 1e-6 || t >= bout - 1e-6 ? null : { t: +(t - bin).toFixed(4), in: 0, pages: [{ lines: ['BARNABY learned ORDER PARTS!'], at: 0 }] });
    },
    render(t) {
      this.run.render(t);
      this.title.render(t);
      this.subs.render(t);
      this.box.render(this.BOX(t));
    },
  });

  DS.scene('qc2', DS.qcScene(2));
})();
