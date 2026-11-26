/* 7. Priya, day one. Tue 24 Nov, 08:34. The desk again with her things (05_medium_tuesday: the toolroll, the PRIYA
 * cup, the helmet on the chair) -> Priya's world LIVE (worlds2 priya-tuesday): her two job tags slide onto her bench,
 * Barnaby's answer typing as he says it -> v3, "What else can this thing do?" (priya_app): the REAL app's "What he can
 * do" (R12, full frame, pushed in to read): the shop's back office as a floor plan, 11 of the 24 things, then the
 * shortcut made from several steps; held under his answer -> her bench again (priya_bench): her jobs, the parts they
 * need, who's collecting, and Theo's README slip dropping in as he quotes it (readme_note) -> "Noted." */
(function () {
  const C = CUES.scenes[6], S = C.start, E = C.end, FI = .4;
  let run;
  Scene({
    id: '7', start: S, end: E, fadeIn: 0,
    build(root) {
      const tags = M('priya_world') + .15, col = M('priya_bench') - .2, slip = M('readme_note') + .15;
      const st = t => ({ cards: +clamp((t - tags) / .62, 0, 2).toFixed(3), say: +clamp((t - V(40)) / (VE(40) - V(40) - .1)).toFixed(3),
        rc: +clamp((t - col) / .6).toFixed(3), note: +clamp((t - slip) / .55).toFixed(3) });
      // the shop PC on Tuesday morning, live on the monitor's glass (look/shop-pc preset shop-tuesday)
      const TUE = { src: 'live/shop', state: t => ({ preset: 'shop-tuesday', secs: Math.floor(t) % 60 }) };
      const CHAIR_T = pick('world/x_chair_tuesday.png', '');
      // R12: "What he can do", the side sheet at the window's right edge (capture box `sheet`), pushed in 2.6x on its
      // top (the floor plan, 11 of the 24), then on the shortcut ("Made from several steps")
      const top = appFrame('R12', 'sheet_top'), sc = appFrame('R12', 'sheet_shortcut'), sh = appBox(top, 'sheet');
      const CAM12 = sh ? [sh.x + sh.w - 492, 340, 2.6] : [2068, 340, 2.6], SWAP = M('priya_app') + 3.2;
      run = seq(root, [
        ...(CHAIR_T ? [{ src: CHAIR_T, at: S, cam: hold(960, 540, 1.0) }] : []),
        { src: 'world/05_medium_tuesday.png', at: CHAIR_T ? S + 1.8 : S, cam: pan((CHAIR_T ? S + 1.8 : S) + .3, M('priya_world') - (CHAIR_T ? S + 1.8 : S) - .6, 1060, 600, 900, 600, 1.12), screen: TUE },
        // her bench (held under the real app's beat, which lies over it), then the push to Theo's README slip
        { src: 'comp/priya-tuesday', at: M('priya_world'), until: V(43), state: st, cam: move(M('readme_note') - .1, 1.3, [960, 540, 1], [1600, 560, 1.75], 0) },
        ...(top ? [{ src: appKey(top), at: M('priya_app'), until: M('priya_bench'), z: 3, cam: CAM12,
          over: (t, l, lt, s) => { const it = run.list.find(x => x.s === s); (it.sw = it.sw || appSwap(it, [[M('priya_app'), 'R12', 'sheet_top'], [SWAP, 'R12', sc ? 'sheet_shortcut' : 'sheet_top']]))(t); } }] : []),
        { src: 'world/05_medium_tuesday.png', at: V(43), cam: hold(1150, 600, 1.2), screen: TUE },
      ], E, { scene: 7 });
    },
    render(t) { run.render(t); },
  });
})();
