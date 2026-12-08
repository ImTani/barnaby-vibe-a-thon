/* F0, who and what (SHOW_PLAN.md, after the presenter's review). One beat, one step (F0.intro).
 * Before the show starts, the player holds t = 0: Barnaby's mark and name on the paper, waiting. Next plays the rest:
 * the mark rings once, the line comes in ("A voice-first agent for the software you already run."), then small
 * beneath it, "Tani" and "Track 4, open innovation, built on Synapse". Then it holds. A pure function of t. */
(function () {
  const START = 0, END = 3.0;
  const T = { ring: .25, line: .45, who: 1.05, track: 1.2, hold: 2.4 };
  LOOK.beat('F0.intro', START, T.hold);

  let lock, mk, line, who, track;

  Scene({
    id: 'f0-intro', start: START, end: END, drift: 0, fadeOut: .6,

    build(root) {
      const g = LOOK.ground(root);
      lock = el('div', { cls: 'abs', style: 'left:0;top:352px;width:1920px;display:flex;justify-content:center;align-items:flex-end;gap:26px' }, g);
      mk = el('div', { cls: 'mk', html: LOOK.markSVG(LOOK.BRASS), style: 'width:84px;height:84px;margin-bottom:4px' }, lock);
      el('div', { cls: 'hero', text: 'Barnaby' }, lock);
      line = el('div', { cls: 'read i2', text: 'A voice-first agent for the software you already run.', style: 'left:0;top:500px;width:1920px;text-align:center' }, g);
      who = el('div', { cls: 'fact', text: 'Tani', style: 'left:0;top:676px;width:1920px;text-align:center;font-weight:600' }, g);
      track = el('div', { cls: 'small', text: 'Track 4, open innovation, built on Synapse', style: 'left:0;top:734px;width:1920px;text-align:center' }, g);
    },

    render(t) {
      LOOK.settle(lock, t, -1);                       // up from the start: the screen before the show
      LOOK.ring(mk, (t - T.ring) / 1.4, .8);
      LOOK.settle(line, t, T.line);
      LOOK.settle(who, t, T.who);
      LOOK.settle(track, t, T.track);
    },
  });
})();
