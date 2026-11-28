/* Concept D, rows 14-15 (video/ad/d/SCRIPT.md): ALL QUESTS CLEARED and Tuesday (Tue 24 Nov, 08:35). On d_lib.js
 * (window.DS); every time is a mark of video/ad/d/cues.json (qc4_, tue_) and the talk beat
 * of tue_priya (keyed by line key: DS.n).
 * The app is the capture 'tue' (light, 1280x720 CSS at 4x: 1:1 at z 4).
 *
 * 14 ALL QUESTS CLEARED (qc4_in to qc4_out): README line 5 ("Reports: coming soon!!") struck in brass under the crash
 *    zoom, lines 2-4 struck already, line 1 never; the System's banner, ALL QUESTS CLEARED.
 * 15 Tuesday (tue_in to tue_freeze_out).
 *    a  The cut to Tuesday: a new conversation, the whole app, level (the welcome; Monday's thread under Earlier
 *       conversations). Priya's hand rests on "Hold to talk" and holds it for "So you're why I've got two wheel builds
 *       on my first day?" (tue_priya); as Listening shows, one move in on the composer (z 2.4).
 *    b  CUT as her bubble lands (bubble25) to the top of the thread (z 2.2): her bubble, Thinking, "Guilty." whole at
 *       its onset. On the To Be Continued swell (tue_tbc) one slow push (z 2.4) to the freeze; on the harmonics
 *       (tue_freeze) the meme beat: a crash zoom (z 2.6, her bubble and "Guilty." filling the width) rolled -2.5
 *       degrees, and the picture freezes there and warms to sepia (tbc.html's own filter, COMP.sepia, on this shot
 *       alone), the grain and the vignette over it; our arrow slides in from the left (tue_arrow_in), TO BE CONTINUED,
 *       held through the phrase and the held note to the cut. */
(function () {
  'use strict';
  const M = DS.M;

  DS.scene('qc4', DS.qcScene(4, { all: true }));

  DS.scene('tue', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('tue');
      const B25 = DS.talk(DS.n('tue_priya')), TBC = M('tue_tbc'), FR = M('tue_freeze'), FIN = M('tue_freeze_in'), FOUT = M('tue_freeze_out'), AIN = M('tue_arrow_in');
      const TALK = DS.boxAt(S, 'talk');
      // her hand rests on "Hold to talk" at the cut (the capture hovers it .3 s later) and holds it for her line
      const P = DS.pointer({ rest: [a, 936.5, 671] });
      P.talk(DS.n('tue_priya'), TALK);
      const camA = DS.cam(DS.whole(S), [{ at: B25.listening + .06, to: { x: 640, y: 512, z: 2.4, r: 0 }, ease: 'move', d: 1.0 }]);
      const TOP = { x: 640, y: 245.5, z: 2.2, r: 0 }, PUSH = { x: 640, y: 235, z: 2.4, r: 0 }, FREEZE = { x: 640, y: 224, z: 2.6, r: -2.5 };
      const camB = DS.cam(TOP, [{ at: TBC, to: PUSH, ease: 'move', d: FR - TBC }, { at: FR, to: FREEZE, ease: 'crash' }]);
      this.tbc = DS.overlay(root, 'tbc', { z: 50 });
      const tbc = this.tbc;
      // the freeze: the sepia on this shot's own box (the comp can't filter what lies under its iframe)
      let lastF = null;
      const sepia = (t, s) => {
        const f = t >= FR - 1e-6 ? tbc.COMP().sepia(t - FR, { freeze: 0 }) : '';
        if (f !== lastF) { s.box.style.filter = f; lastF = f; }
      };
      this.run = DS.run(root, [
        DS.shot(S, { at: a, cam: camA, pointer: P, label: 'the app (tue): her question' }),
        DS.shot(S, { at: B25.bubble, cam: camB, pointer: P, meme: true, label: 'the app (tue): Guilty., the freeze',
          over: (t, layer, lt, s) => sepia(t, s) }),
      ], e, { scene: this.id });
      this.TBC = t => (t < FIN - 1e-6 || t >= FOUT - 1e-6 ? null : { t: +(t - FR).toFixed(4), freeze: 0, arrow: +(AIN - FR).toFixed(4) });
    },
    render(t) { this.run.render(t); this.tbc.render(this.TBC(t)); },
  });
})();
