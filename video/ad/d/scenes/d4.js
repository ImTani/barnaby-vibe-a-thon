/* Concept D, rows 9-10 (video/ad/d/SCRIPT.md): EP. 3 Compose (Mon 23 Nov, 10:41, 11:58, 13:30, 14:20) and its QUEST
 * CLEARED. On d_lib.js (window.DS); every time is a mark of video/ad/d/cues.json (ep3_, qc3_) and the
 * talk beats of its held lines, keyed by line key (DS.n: ep3_sofia, ep3_kwame, ep3_jana, ep3_tom).
 * The app is the capture 'compose' (light, 1280x720 CSS at 3x: 1:1 at z 3).
 *
 *  9 EP. 3 Compose (ep3_slam to qc3_in).
 *    a  The cut to 10:41: the whole app, level (EP. 2's receipt still in it); EP. 3's title slams in over the top left on
 *       the cut, its brass block on a beat. Martin's hand comes to "Hold to talk" (the capture's own hover) and holds it
 *       for "Barnaby - Sofia's bike's done." (ep3_sofia); as Listening shows, one move to the montage framing (z 2, the
 *       composer and the thread above it), held: his bubble, her text card rising, "Yes, send it" (ep3_hb1_click), the
 *       text sent and the record answered.
 *    b  CUT to 11:58 in the same framing (ep3_cut2, in at "Kwame's.": his hand already holding, the press across the
 *       cut), his bubble, Kwame's card, the click (ep3_hb2_click). CUT to 13:30 (ep3_cut3, "And Jana's."): the same
 *       for Jana (ep3_hb3_click). The three hand-backs read as one montage: the same framing, time passing in the cuts.
 *    c  "That's three bikes handed back..." whole at its onset; the shortcut card rises (ep3_offer_card) and the camera
 *       makes one move to the d7 framing (the card at z 1.72, room above it for the title). "Can you?" said aloud (D's
 *       subtitle) as his hand reaches for "Yes, make it" (ep3_reach, the capture's own hover). The fusion on the card
 *       (fusion.html, in screen space, the chips' and the card's rects from the capture's boxes under the camera): FU
 *       lights the first chip (ep3_fu), SION the second (ep3_sion), HA! is the click (ep3_fuse_click = ep3_ha): the
 *       three lights meet, the white flash, the aura round the fused result. The meme beat: on HA! a crash zoom onto
 *       the card's kept line ("You said yes to a shortcut: Hand back a bike in one step", "Joining the steps into
 *       one"), rolled +3 degrees; the comp rolls with the picture (its iframe turned and scaled about the frame's
 *       centre), so the aura's hole hugs the line.
 *    d  CUT as the aura fades (ep3_fusion_out) back to the montage framing: "Tom's Brompton." held, his bubble, Tom's
 *       card (the fused one step, job 4481), "Yes, go ahead" (ep3_tom_click), the run on.
 *    e  CUT (ep3_cafe): Tom's phone on a cafe table (the world insert, video/ad/world/out/cafe_phone, played as a
 *       Blender shot as rough cut 1's b_lib.js registers it): its screen wakes on ep3_phone with the shop's text.
 * 10 QUEST CLEARED (qc3_in to qc3_out): README line 4 struck (lines 2 and 3 struck already), the System's banner. */
(function () {
  'use strict';
  const M = DS.M;

  /* ---- the cafe insert (96 frames at 24 fps, 1920x1080; events.json: the screen wakes on frame 25) as a Blender shot
   *      the engine can play: bl: {id} on a 'world/...' item (the engine reads ../world/out/anim/<id>/NNNN.jpg). The
   *      same registration as rough cut 1's video/ad/scenes/b_lib.js (ADB.cafe), which D does not load. ---- */
  const CAFE = { id: '../../../../ad/world/out/cafe_phone', still: 'world/../../../ad/world/out/cafe_phone_still_33.png', frames: 96, wakes: 25 };
  (function register() {
    const bm = window.blenderManifest, m = typeof bm === 'function' ? bm() : null;
    if (!m) { DS.err('no Blender manifest: the cafe insert cannot be registered'); return; }
    m.shots = m.shots || [];
    if (!m.shots.some(s => s.id === CAFE.id)) m.shots.push({ id: CAFE.id, kind: 'seq', status: 'done', frames: CAFE.frames, camera: 'moving',
      notes: 'the ad\'s cafe insert (video/ad/world/out/cafe_phone, F3): Tom\'s phone lights up on a cafe table; a slow camera settle to frame 84' });
  })();

  /** a rect in CSS px round two boxes (the kept line and the run's line under it) */
  const union = (p, q, pad = 4) => {
    if (!q) return { x: p.x - pad, y: p.y - pad, w: p.w + 2 * pad, h: p.h + 2 * pad };
    const x0 = Math.min(p.x, q.x), y0 = Math.min(p.y, q.y), x1 = Math.max(p.x + p.w, q.x + q.w), y1 = Math.max(p.y + p.h, q.y + q.h);
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
  };

  DS.scene('ep3', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('compose');
      const CUT2 = M('ep3_cut2'), CUT3 = M('ep3_cut3'), OFFER = M('ep3_offer_card'), REACH = M('ep3_reach');
      const FU = M('ep3_fu'), SION = M('ep3_sion'), HA = M('ep3_ha'), FOUT = M('ep3_fusion_out'), CAFE_T = M('ep3_cafe'), PHONE = M('ep3_phone');
      const TALK = DS.boxAt(S, 'talk'), PRIM = DS.boxAt(S, 'primary');
      // a box of the frame up at t, or null (S.box falls back to an earlier frame's: the card would outlive the click)
      const own = (name, t) => { const f = S.at(t); return (f && f.boxes && f.boxes[name]) || null; };

      // his hand: right of the column at the cut; "Hold to talk" for Sofia's line; up to her card's yes; across each
      // cut it is already holding "Hold to talk" (Kwame's and Jana's presses sit across the cuts, off screen); each
      // card's yes; it reaches for the shortcut card's yes as he says "Can you?" and clicks on HA!; "Tom's Brompton."
      // (straight from the click: the capture's hover would leave a 0.46 s trip); Tom's card's yes
      const P = DS.pointer({ rest: [a, 1096, 524] });
      DS.hold(P, S, DS.n('ep3_sofia'));
      DS.press(P, S, 'primary', M('ep3_hb1_click'), { name: 'Yes, send it' });
      for (const [k, cut] of [['ep3_kwame', CUT2], ['ep3_jana', CUT3]]) { const n = DS.n(k); P.jump(cut, TALK); P.hold(cut, DS.talk(n).release, TALK, { name: 'talk', line: n }); }
      DS.press(P, S, 'primary', M('ep3_hb2_click'), { name: 'Yes, send it' });
      DS.press(P, S, 'primary', M('ep3_hb3_click'), { name: 'Yes, send it' });
      const hv = S.frames.find(f => f.t >= REACH && f.t <= HA && f.state && f.state.hover === 'primary');
      const reachEnd = hv ? hv.t - .01 : REACH + .7;
      P.to(reachEnd, PRIM, { d: Math.min(1, Math.max(.6, reachEnd - REACH)), name: 'Yes, make it' });
      P.click(HA, PRIM, { name: 'Yes, make it' });
      P.talk(DS.n('ep3_tom'), TALK);
      DS.press(P, S, 'primary', M('ep3_tom_click'), { name: 'Yes, go ahead' });

      // the framings: the montage (z 2: the composer and the thread above it, every hand-back card in it), the d7
      // fusion framing (the card at z 1.72, its top 260 px down: room for the title), the meme framing on the kept
      // line (rolled; DS.fit keeps the rolled frame on the capture). Both read from the capture's boxes.
      const MONT = { x: 640, y: 430, z: 2.0, r: 0 };
      const cardB = S.box('card', HA - .02), keptB = own('kept', HA + .5), liveB = own('live', HA + .5);
      const FUS = { x: 640, y: cardB ? cardB.y + (540 - 260) / 1.72 : 358, z: 1.72, r: 0 };
      const META = { x: 640, y: keptB ? (liveB ? (keptB.y + liveB.y + liveB.h) / 2 : keptB.y + keptB.h / 2) : 470, z: 2.4, r: 3 };
      if (!cardB || !keptB) DS.err('ep3: the capture has no shortcut card before HA! or no kept line after it');
      const L9 = DS.talk(DS.n('ep3_sofia')).listening + .06;
      const camA = DS.cam(DS.whole(S), [{ at: L9, to: MONT, ease: 'move', d: 1.0 }]);
      const camC = DS.cam(MONT, [{ at: OFFER, to: FUS, ease: 'move', d: 1.0 }, { at: HA, to: META, ease: 'crash' }]);
      const shotC = DS.shot(S, { at: CUT3, cam: camC, pointer: P, meme: true, proof: [[CUT3, OFFER]], label: 'the app (compose): Jana, the offer, the fusion' });
      this.run = DS.run(root, [
        DS.shot(S, { at: a, cam: camA, pointer: P, proof: [[L9 + 1.0, CUT2]], label: 'the app (compose): Sofia' }),
        DS.shot(S, { at: CUT2, cam: MONT, pointer: P, proof: [[CUT2, CUT3]], label: 'the app (compose): Kwame' }),
        shotC,
        DS.shot(S, { at: FOUT, cam: MONT, pointer: P, proof: [[FOUT, CAFE_T]], label: 'the app (compose): Tom' }),
        // the proof in the world: Tom's phone on a cafe table (its screen wakes on ep3_phone, frame 25)
        { src: CAFE.still, bl: { id: CAFE.id }, blClock: t => CAFE.wakes + (t - PHONE) * 24, at: CAFE_T, tripod: true },
      ], e, { scene: this.id });
      this.title = DS.slam(root, 'ep3_title', { lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 });
      // "Can you?" is said aloud as he reaches (off the app): D's subtitle, low under the card, clear of the composer's
      // placeholder
      this.subs = DS.subs(root, ['ep3_can'], { place: () => ({ cx: 1100, bottom: 1062 }) });

      // the fusion: the comp's clock puts FU at its .3 s; SION and HA! on their marks; the aura fades on ep3_fusion_out
      // and the cut takes it. The chips and the card are the capture's boxes under the camera; after the click the
      // "card" is the kept line and the run's line under it. A rolled camera turns the comp's iframe with it.
      const T0 = FU - .3;
      this.fusion = DS.overlay(root, 'fusion', { z: 45 });
      this.FUSION = t => {
        if (t < FU - .06 || t >= FOUT - 1e-6) return null;
        const c = DS.camAt(shotC, t), r = c.r || 0, ar = Math.abs(r) * Math.PI / 180;
        const s = r ? Math.cos(ar) + 16 / 9 * Math.sin(ar) : 1;       // the turned comp still covers the frame
        const flat = { x: c.x, y: c.y, z: c.z / s, r: 0 };
        const R = b => { const q = DS.rectToFrame(S, flat, b); return [q.x, q.y, q.w, q.h].map(v => +v.toFixed(1)); };
        const tc = Math.min(t, HA - .02);
        const nodes = ['chip1', 'chip2', 'chip3'].map(n => R(S.box(n, tc)));
        const cb = own('card', t), kb = own('kept', t);
        const card = cb ? R(cb) : kb ? R(union(kb, own('live', t))) : R(S.box('card', tc));
        const st = { t: +(t - T0).toFixed(4), fu: .3, sion: +(SION - T0).toFixed(4), ha: +(HA - T0).toFixed(4), out: +(FOUT - T0).toFixed(4), nodes, card };
        return { st, X: r ? `translate(960px,540px) rotate(${r.toFixed(4)}deg) scale(${s.toFixed(5)}) translate(-960px,-540px)` : '' };
      };
    },
    render(t) {
      this.run.render(t);
      this.title.render(t);
      this.subs.render(t);
      const f = this.FUSION(t);
      this.fusion.render(f && f.st, f && f.X);
    },
  });

  DS.scene('qc3', DS.qcScene(3));
})();
