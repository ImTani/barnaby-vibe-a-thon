/* Concept D, rows 5-6 (video/ad/d/SCRIPT.md): EP. 1 Ask (Mon 23 Nov, 08:52) and its QUEST CLEARED. On d_lib.js
 * (window.DS); every time is a mark of video/ad/d/cues.json (ep1_, qc1_, talk3, talk4, bubble3, bubble4).
 * The app is the capture 'ask' (light, 1280x720 CSS at 4x: 1:1 at z 4).
 *
 *  5 EP. 1 Ask (ep1_slam to ep1_scouter_out).
 *    a  The cut to Monday: the whole app, level (Thursday's thread still in it); EP. 1's title slams in over the top
 *       left on the cut (title.html 'ep1', on the app's ivory), its brass block on a beat. Martin's hand comes to
 *       "Hold to talk" (the capture's own hover) and holds it for "I fix bikes. I don't do computers." (talk3); as
 *       Listening shows, one move: in on the composer (z 2.4), so his words arrive legibly; his bubble lands; he holds
 *       again for "Can you tell me what's due tomorrow, and are we short on anything?" (talk4); his bubble, Thinking,
 *       the live line.
 *    b  The answer (a proof beat): a cut as it arrives (ep1_jobs) to the jobs due and Barnaby's words, level and
 *       centred (z 2.15), held through his whole line.
 *    c  The scouter (a meme beat): a cut on the first chug (ep1_scouter) to the d6 framing (the jobs on the left, the
 *       glass over the right third: scouter.html); it hunts, and on the lock (ep1_lock) a crash zoom onto Anika's row,
 *       rolled -2.5 degrees, the brackets snapping on to it wherever the camera puts it, and the shot holds firm (no
 *       drift) to the QUEST CLEARED; the readouts type, only their counts racing. The punchline in the caption face
 *       (title.html, the scouter's own place and tilt): THE BRAKE PAD LEVEL... sets up on the lock (ep1_caption_in),
 *       IT'S a beat before the squeal, and the brass [UNDER TWO!] lands with it (ep1_punchline).
 *  6 QUEST CLEARED (qc1_in to qc1_out): README line 2 struck in brass under a crash zoom, the System's banner. */
(function () {
  'use strict';
  const M = DS.M;

  DS.scene('ep1', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('ask');
      const jobs = M('ep1_jobs'), sc = M('ep1_scouter_in'), lock = M('ep1_lock');
      // his hand: resting right of the column at the cut, then on "Hold to talk" for both lines (it stays there)
      const P = DS.pointer({ rest: [a, 1096, 524] });
      DS.hold(P, S, 3);
      DS.hold(P, S, 4);
      // a: the whole app, then in on the composer as Listening shows
      const comp = { x: 640, y: 512, z: 2.4, r: 0 };
      const camA = DS.cam(DS.whole(S), [{ at: DS.talk(3).listening + .06, to: comp, ease: 'move', d: 1.0 }]);
      // b: the answer, level and centred: the jobs due and his words
      const answer = { x: 640, y: 352, z: 2.15, r: 0 };
      // c: the d6 framing (the jobs left of the glass), then the lock: a crash onto Anika's row, rolled
      const d6 = { x: 775, y: 339, z: 1.86, r: 0 }, onRow = { x: 702, y: 328, z: 2.25, r: -2.5 };
      const camC = DS.cam(d6, [{ at: lock, to: onRow, ease: 'crash' }]);
      this.camC = camC; this.S = S;
      this.run = DS.run(root, [
        DS.shot(S, { at: a, cam: camA, pointer: P, label: 'the app (ask): the questions' }),
        DS.shot(S, { at: jobs, cam: answer, pointer: P, proof: [[jobs, sc]], label: 'the app (ask): the answer' }),
        DS.shot(S, { at: sc, cam: camC, pointer: P, meme: true, label: 'the app (ask): the scouter' }),
      ], e, { scene: this.id });
      this.title = DS.slam(root, 'ep1_title', { lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 });
      // the scouter: its own timeline from ep1_scouter_in; the lock on ep1_lock, the punchline on the squeal; the
      // readouts typed by the squeal; the target is Anika's row (the capture's, CSS px) under the camera at t
      const ROW = { x: 299, y: 282, w: 682, h: 92 };          // job 4478's flagged row in the answer (measured)
      const out = M('ep1_scouter_out'), cap = M('ep1_caption_in'), punch = M('ep1_punchline');
      this.scouter = DS.overlay(root, 'scouter', { z: 50 });
      this.SCOUT = t => {
        if (t < sc - 1e-6 || t >= out - 1e-6) return null;
        const r = DS.rectToFrame(S, DS.fit(S, camC(t)), ROW);
        return { t: +(t - sc).toFixed(4), in: 0, sweep: .2, hunt: .35, lock: +(lock - sc).toFixed(4), type: .4, cps: 40, caption: null, veil: null,
          target: [r.x, r.y, r.w, r.h].map(v => +v.toFixed(1)) };
      };
      // the punchline (the scouter's caption, drawn here so its words keep their own marks): the set-up at the
      // caption's in, word by word at the face's pace; IT'S on the beat before the squeal; the brass block on it
      const step = .085;
      this.punch = DS.meme(root, { lines: ['The brake pad level...', "it's [under two!]"], at: cap, out, x: 54, y: 1046, tilt: -2, lite: true, z: 60,
        words: [cap, cap + step, cap + 2 * step, cap + 3 * step, punch - DS.beat], hit: punch });
      this.flash = DS.flash(root);
    },
    render(t) {
      this.run.render(t);
      this.title.render(t);
      this.scouter.render(this.SCOUT(t));
      this.punch.render(t);
      this.flash.render(t, M('ep1_lock'), { d: .08, k: .25, color: '#C8FFD6' });
    },
  });

  DS.scene('qc1', DS.qcScene(1));
})();
