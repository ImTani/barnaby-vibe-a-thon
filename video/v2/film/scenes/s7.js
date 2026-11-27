/* 7. Priya, day one. Tue 24 Nov, 08:34 (v5: V5_PLAN decision 5 and scene 7; v4: FIX_PLAN section 3, proposal 6
 * direction B: room, screen, world, room).
 * The helmet on the chair (x_chair_tuesday): a hard cut from scene 6's empty chair, in the same framing as v2 (hold
 * 960, 540, 1.0), the Tuesday bustle leading the cut (the director loved it: kept exactly). The Tuesday medium, held
 * (no pan): the monitor's glass shows the desk below, his window open in its slot beside Theo's Jobs page with
 * Martin's Monday thread still in it (preset tue-morning). The push through the glass onto the whole desktop
 * (priya_push). Then SHE does every thing that happens on it (the director: "nobody presses either the space on the
 * keyboard or moves the mouse around"):
 *  - her hand goes up to the top bar and clicks New conversation (new_conv): Martin's thread moves to Earlier
 *    conversations and the welcome rises;
 *  - she presses and holds Hold to talk with the mouse for "So you're why I've got two wheel builds on my first day?"
 *    (talk39 .. talk39_up: Listening first, then her words in grey in the composer as she says them), lets go, her
 *    bubble lands; Barnaby answers after his beat. On "Guilty." ONE eased push to his window whole (title bar to
 *    composer, Theo's page at the left), so everything she touches from here stays in frame;
 *  - she holds it again for "Fair. What else can this thing do?" (talk41 .. talk41_up), lets go, and after her
 *    question clicks What he can do in the top bar (priya_click): the sheet opens and is read, locked ("He can use 11 of
 *    the 24 things it can do", the plan, the keys, New, the shortcut).
 * On "Your jobs..." her bench opens out of the app's own bell in the top bar and builds phrase by phrase (worlds2
 * priya-tuesday): her two tags, their parts, who's collecting, then Theo's README slip and one slow push to it (2.0 s,
 * 1.5x, Ready to collect still in frame). On "Noted." back to the room, the Tuesday medium, held. The app is the real
 * one throughout: track r12 (24 fps on the v5 clock, compact at DSF 3, light, the top bar with What he can do, New
 * conversation and the theme switch). */
/* B5.onClock(track, press, mark): a real-app track played on the cue sheet's clock. The capture agent records each
 * track against the clock of its day; if the clock is re-laid before the re-capture lands, the track plays shifted so
 * that its named press falls on the mark (and the lint says so). Once the capture matches, it is the track itself. */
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
  const WIN_PAD = 12;                                    // source px kept round his window in the push to it
  const BENCH_SLIP = [1280, 640, 1.5];                   // Theo's README slip with Ready to collect above it (comp px)
  const MARK = [24, 24, 10];                             // the app's bell in its top bar (CSS px of the client; radius)
  const HOVER = .29;                                     // the track shows a button hovered this long before its press
  let run, D, HP;
  Scene({
    id: '7', start: S, end: E, fadeIn: 0,
    build(root) {
      const TR = B5.onClock(appTrack('r12'), 'whatcan', M('priya_click'));
      // ONE pointer: Priya's hand. It rests on Theo's page, off the text (the blank right of "Open repair jobs"), while
      // the room and the push play; once the screen is whole it goes up to New conversation (hovered, then pressed),
      // then down to Hold to talk, held for her first line, resting on it while Barnaby answers, held again for her
      // question; then up to What he can do in the top bar after her question
      HP = pointer('shop', { rest: [S, 640, 292] });
      HP.to(M('new_conv') - HOVER, 'app:newconv', { d: .75 })
        .click(sfxT('mouse_click', M('new_conv')), 'app:newconv', { name: 'newconv' })
        .to(M('talk39') - HOVER, 'app:talk')
        .talk(39)                                                                        // "So you're why I've got..."
        .talk(41)                                                                        // "Fair. What else can this thing do?"
        .to(M('priya_click') - HOVER, 'app:whatcan')
        .click(sfxT('mouse_click', M('priya_click')), 'app:whatcan', { name: 'whatcan' });
      // ONE desk: Tuesday 08:34, his window open in its slot, light, the r12 track in it, the clock running
      D = desk({ pointer: HP, app: TR, state: t => Object.assign({ preset: 'tue-morning' }, tick('08:34:20', t - S)) });

      // the push on "Guilty.": the whole desktop -> his window whole (its title bar to its bottom border, WIN_PAD round
      // it), as far right as the desktop allows, Theo's page filling the left. New conversation, Hold to talk and What
      // he can do all stay in frame after it
      let mv = null;
      const toWin = (t, it) => {
        if (mv) return mv(t);
        const a = M('priya_reply'), w = D.rect(a, 'window');
        let to = [W / 2, H / 2, 1];
        if (w) {
          const s = Math.min(1.5, H / (w.h + 2 * WIN_PAD)), vw = W / s;
          to = D.clamp([Math.min(W - vw / 2, w.x - WIN_PAD + vw / 2), w.y + w.h / 2, s], a, { keep: 160 });
        }
        const m = camMove(a, [W / 2, H / 2, 1], to, { d: 1.4 });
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
        note: +clamp((t - M('priya_bench')) / .6).toFixed(3),
      });
      run = seq(root, [
        // 7.1 the helmet on the chair: v2's cut, v2's framing (scene 6 ends on its empty chair, hold(960, 540, 1.0))
        { src: 'world/x_chair_tuesday.png', at: S, cam: hold(960, 540, 1.0) },
        // 7.2 the Tuesday medium, held; its glass shows the desk (seq's desk): Martin's thread still in his window
        { src: 'world/05_medium_tuesday.png', at: M('priya_room'), cam: hold(...ROOM) },
        // 7.3 the push through the glass onto the whole desktop; on "Guilty." the one push to his window whole
        { src: 'live/shop', at: M('priya_push'), pin: { d: .75 }, cam: toWin },
        // 7.4 her bench opens out of the app's bell; one slow push to Theo's README slip
        { src: 'comp/priya-tuesday', at: M('priya_world'), open: { from: bell, d: .6 }, state: bench,
          cam: camMove(M('readme_note'), [960, 540, 1], BENCH_SLIP, { on: 'world', d: 2.0 }) },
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
