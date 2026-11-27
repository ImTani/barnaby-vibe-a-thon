/* 7. Priya, day one. Tue 24 Nov, 08:34 (v4: FIX_PLAN section 3, proposal 6 direction B: room, screen, world, room).
 * The helmet on the chair (x_chair_tuesday): a hard cut from scene 6's empty chair, in the same framing as v2 (hold
 * 960, 540, 1.0), the Tuesday bustle leading the cut. The Tuesday medium, held (no pan): the monitor's glass shows the
 * desk below, his window open in its slot beside Theo's Jobs page (Martin left it open for her; preset tue-morning).
 * On "...two wheel builds" the push through the glass onto the whole desktop, locked: she talks by holding Space (the
 * lead's change to rule 11: her hand stays free), the listening bars live, her bubble lands as she lets go. On
 * "Guilty." ONE eased push (1.6 s) to the top of his window (s = 1.4: the title bar, the app's top bar, the thread and
 * his reply, Theo's page at the left): his reply lands whole at his voice. In "Fair. What else can this thing do?" her
 * hand goes up to the top bar and clicks What he can do (priya_click): the sheet opens and is read, locked ("He can use
 * 11 of the 24 things it can do", the plan, the keys, New, the shortcut). On "Your jobs..." her bench opens out of the
 * app's own bell in the top bar and builds phrase by phrase (worlds2 priya-tuesday): her two tags, their parts, who's
 * collecting, then Theo's README slip and one slow push to it (2.0 s, 1.5x, Ready to collect still in frame). On
 * "Noted." back to the room, the Tuesday medium, held. The app is the real one throughout: track r12 (A2's capture,
 * 24 fps, compact at DSF 3, light, with the top bar). */
/* B5.onClock(track, press, mark): a real-app track played on the cue sheet's clock. A2 captures each track against
 * the clock of its day; when the clock is re-laid before the re-capture lands, the track plays shifted so that its
 * named press falls on the mark (and the lint says so). Once the capture matches, it is the track itself. */
window.B5 = window.B5 || {};
B5.onClock = B5.onClock || function (tr, press, mark) {
  if (!tr || !tr.ok) return tr;
  const p = tr.presses().find(x => x.name === press);
  const d = p ? +(p.t - mark).toFixed(3) : 0;
  if (Math.abs(d) < .05) return tr;
  lintNote(`appTrack('${tr.set}'): its ${press} press is ${d} s off the mark, so it plays shifted by ${-d} s until it is re-captured on this clock`);
  return Object.assign(Object.create(tr), {
    shifted: d, t0: tr.t0 - d, t1: tr.t1 - d,
    at: t => tr.at(t + d), key: t => tr.key(t + d), box: (n, t) => tr.box(n, t + d), covers: t => tr.covers(t + d),
    presses: () => tr.presses().map(x => ({ t: x.t - d, name: x.name })),
  });
};
(function () {
  const C = CUES.scenes[6], S = C.start, E = C.end;
  const ROOM = [960, 600, 1.12];                         // the Tuesday medium (05_medium_tuesday), before and after
  const WIN_S = 1.4;                                     // the push to his window: the top of it whole, his reply in
  const BENCH_SLIP = [1280, 640, 1.5];                   // Theo's README slip with Ready to collect above it (comp px)
  const MARK = [24, 24, 10];                             // the app's bell in its top bar (CSS px of the client; radius)
  let run, D, HP;
  Scene({
    id: '7', start: S, end: E, fadeIn: 0,
    build(root) {
      const TR = B5.onClock(appTrack('r12'), 'whatcan', M('priya_click'));
      // ONE pointer: Priya's hand. It rests on Theo's page, off the text (the blank right of "Open repair jobs"), in
      // frame through the push; she talks with Space, so it is free: in "Fair. What else can this thing do?" it travels
      // up to the app's top bar and clicks What he can do
      HP = pointer('shop', { rest: [S, 640, 292] });
      HP.click(sfxT('mouse_click', M('priya_click')), 'app:whatcan', { name: 'whatcan' });
      // ONE desk: Tuesday 08:34, his window open in its slot, light, the r12 track in it, the clock running
      D = desk({ pointer: HP, app: TR, state: t => Object.assign({ preset: 'tue-morning' }, tick('08:34:20', t - S)) });

      // the push on "Guilty.": the whole desktop -> the top of his window at s = 1.4 (his window's right edge and
      // title bar in frame, Theo's page at the left; the clamp keeps it on the desktop)
      let mv = null;
      const toWin = (t, it) => {
        if (mv) return mv(t);
        const a = M('priya_reply'), w = D.rect(a, 'window');
        const vw = W / WIN_S, vh = H / WIN_S;
        const to = w ? D.clamp([Math.min(W, w.x + w.w + 18) - vw / 2, Math.max(0, w.y - 12) + vh / 2, WIN_S], a) : [W / 2, H / 2, 1];
        const m = camMove(a, [W / 2, H / 2, 1], to);
        if (window.ENGINE_READY && w) mv = m;
        return m(t);
      };
      // her bench opens out of the app's bell in the top bar of his window (the screen item under it), and the world's
      // first radius is that bell's
      const bell = t => {
        const it = run.list[2], cl = D.rect(t, 'client');
        if (!cl) return null;
        const k = cl.w / 460, p = placeAt(it, t);
        return [p.L + p.k * (cl.x + MARK[0] * k), p.T + p.k * (cl.y + MARK[1] * k), p.k * MARK[2] * k];
      };
      // the bench, built with his answer: each phrase lands whole at its onset; the tags with "Your jobs", the parts
      // stamp on "parts", Ready to collect on "who's collecting", the README slip on "And Theo left you a note"
      const on = [V(42), M('priya_parts') - .12, M('priya_collect'), M('priya_bench')];
      const bench = t => ({
        her: 1, roll: 1,
        say: +on.reduce((s, a) => s + clamp((t - a) / 1.0), 0).toFixed(3),
        cards: +(2 * clamp((t - (V(42) + .3)) / 1.1)).toFixed(3),
        parts: +(2 * clamp((t - M('priya_parts')) / .8)).toFixed(3),
        rc: +clamp((t - M('priya_collect')) / .7).toFixed(3),
        note: +clamp((t - M('readme_note')) / .6).toFixed(3),
      });
      run = seq(root, [
        // 7.1 the helmet on the chair: v2's cut, v2's framing (scene 6 ends on its empty chair, hold(960, 540, 1.0))
        { src: 'world/x_chair_tuesday.png', at: S, cam: hold(960, 540, 1.0) },
        // 7.2 the Tuesday medium, held; its glass shows the desk (seq's desk)
        { src: 'world/05_medium_tuesday.png', at: S + 1.8, cam: hold(...ROOM) },
        // 7.3 the push through the glass onto the whole desktop; on "Guilty." the one push to the top of his window
        { src: 'live/shop', at: M('priya_push'), pin: { d: .75 }, cam: toWin },
        // 7.4 her bench opens out of the app's bell; one slow push to Theo's README slip
        { src: 'comp/priya-tuesday', at: M('priya_world'), open: { from: bell, d: .6 }, state: bench,
          cam: camMove(M('readme_note') + .2, [960, 540, 1], BENCH_SLIP, { on: 'world', d: 2.0 }) },
        // 7.5 "Noted.": the room again, the same medium, held
        { src: 'world/05_medium_tuesday.png', at: V(43), cam: hold(...ROOM) },
      ], E, { scene: 7, desk: D });
      this.D = D; this.P = HP; this.TR = TR;
    },
    ready() {
      // the slip's framing was set from the comp's rects (worlds2 priya-tuesday): warn if the bench moved
      const w = run.list[3].s.win(), r = w && w.COMP && w.COMP.rects && w.COMP.rects();
      if (r && r.slip && r.rc) {
        const vw = W / BENCH_SLIP[2], vh = H / BENCH_SLIP[2], x0 = BENCH_SLIP[0] - vw / 2, y0 = BENCH_SLIP[1] - vh / 2;
        const inF = b => b.x >= x0 - 1 && b.x + b.w <= x0 + vw + 1 && b.y + b.h <= y0 + vh + 1;
        if (!inF(r.slip) || r.rc.y < y0 - 1) window.__errors.push(`[s7] the README framing ${BENCH_SLIP} no longer holds the slip and Ready to collect (slip ${JSON.stringify(r.slip)}, rc ${JSON.stringify(r.rc)})`);
      }
    },
    render(t) { run.render(t); },
  });
})();
