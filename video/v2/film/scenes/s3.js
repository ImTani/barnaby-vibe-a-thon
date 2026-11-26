/* 3. Monday. Mon 23 Nov, 08:52. Time-lapse: from the dark desk, daylight sweeps in and the props swap -> the shop PC
 * LIVE (preset shop-jobs): on the gadget clock the second hand sweeps up and the taskbar clock turns 08:51 -> 08:52
 * -> v3, on "Barnaby" (ask_app): his window on the 2009 desktop, the REAL app in it (R2, compact): the greeting,
 * Martin's bubble (ask_bubble), the live line (ask_live) -> on `walk` his world opens out of the window: Martin's plan
 * LIVE (worlds2 martin-key, the plan's title block over it): he walks his dotted path (the 08:53 stamp as he sets off) through the arch, behind the
 * counter, up to drawer 1 in the back office; the pads note drops on as he says it (08:54) -> the shelf: drawer 1, one
 * pair of pads. The 08:55 key and card stay out of frame until scene 4. */
(function () {
  const C = CUES.scenes[2], S = C.start, E = C.end;
  let run, sw, mk, syn;
  // R2, the real app in his window (compact captures; capture_app.js)
  const fr = st => { const f = appFrame('R2', st, 'compact'); return f ? f.file : null; };
  const R2 = { hello: fr('hello'), greeting: fr('greeting'), bubble: fr('bubble'), live: fr('live') };
  // his window's client area on the desktop is centred at (1542, 520) of the 1920x1080 page (s2's BW); his world
  // opens out of it at OPEN, where its centre is on screen after the push
  // the whole window on "Barnaby", then a push to 2x on the thread's foot (his bubble, the live line)
  const APP0 = [1542, 520, 1.2], APP1 = [1542, 683, 2.0];
  const OPEN = (() => { const [x, y, k] = APP1, L = clamp(960 - x * k, 1920 - 1920 * k, 0), T = clamp(540 - y * k, 1080 - 1080 * k, 0); return [Math.round(L + 1542 * k), Math.round(T + 520 * k)]; })();
  const AT_DRAWER = .3936;                       // martin-key COMP.AT_DRAWER (checked in ready())
  const walkAt = t => AT_DRAWER * easeInOutSine(clamp((t - M('walk')) / (M('pads_callout') - .15 - M('walk'))));
  Scene({
    id: '3', start: S, end: E, fadeIn: 0,
    build(root) {
      const flip = M('clock') + .95, full = Math.max(V(9), M('clock') + 1.6);
      const DAWN_SEQ = shotDone('x_mug_dawn'), DAWN = DAWN_SEQ ? 'world/x_mug_night.png' : pick('world/x_mug_dawn.png', '');   // the match on the mug
      run = seq(root, [
      ].concat(DAWN ? [
        { src: DAWN, at: S, cam: hold(960, 540, 1.0), grade: DAWN_SEQ ? '' : t => `brightness(${lerp(.05, 1, easeInOutSine(P(t, S + .5, M('monday') - S - .8))).toFixed(3)})` },
        { src: 'world/04_medium_monday.png', at: M('monday'), cam: hold(960, 600, 1.12) },
      ] : [
        { src: 'world/02_medium_night.png', at: S, cam: [960, 600, 1.12], grade: 'brightness(.16)' },
        { src: 'world/04_medium_monday.png', at: S + .35, fi: 1.5, keepFi: true, cam: hold(960, 600, 1.12, -.01),
          grade: t => `brightness(${lerp(1.35, 1, easeInOutSine(P(t, S + .6, 1.6))).toFixed(3)})` },
      ]).concat([
        // 3.3 into the screen: the Monday desk (s3_timelapse) already shows this live screen on its glass; the room is
        // scaled around the glass into Theo's Back Office, full frame, locked, the clock gadget readable as the taskbar
        // turns 08:51 -> 08:52
        { src: 'live/shop', at: M('clock'), pin: { d: .8 }, cam: [960, 540, 1],
          state: t => ({ preset: 'shop-jobs', time: t < flip ? '08:51' : '08:52', secs: (58 + Math.floor(t - flip + 2)) % 60 }) },
        // 3.3b v3: his window on the 2009 desktop with the real app in it (R2): pushed in so it reads (the window fills
        // the frame's height); Theo's Back Office beside it
        { src: 'live/shop', at: M('ask_app'), cam: move(M('ask_app') + 1.1, 1.8, APP0, APP1, 0),
          state: t => ({ preset: 'barnaby-frame', time: '08:52', secs: (2 + Math.floor(t - M('ask_app'))) % 60,
            app: t >= M('ask_live') ? R2.live : t >= M('ask_bubble') ? R2.bubble : t >= V(10) ? R2.greeting : R2.hello || R2.greeting }) },
        // 3.4 Martin's plan, the whole shop held; Barnaby walks inside it; the one reframe, to the back-office wing,
        // as he reaches drawer 1 and the pads note drops on
        { src: 'comp/martin-key', at: M('walk'), open: { x: OPEN[0], y: OPEN[1], d: .6 },
          cam: move(M('pads_callout') - .15, 1.4, [690, 565, 1.48], [620, 310, 2.0], 0),
          state: t => ({ walk: +walkAt(t).toFixed(4), pads: +clamp((t - M('pads_callout')) / .55).toFixed(3), ask: 0, card: 0, say: 0, martin: 0, time: '08:54' }),
          build: l => { syn = synLayer(l, () => ({ rev: 'A' })); },        // the plan's title block: Rev A, the survey
          over: t => syn.render(t) },
        { src: 'world/x_shelf_monday.png', at: M('shelf'), cam: hold(680, 400, 1.18) },
      ]), E, { scene: 3 });
      mk = run.list.find(it => it.src === 'comp/martin-key').s;
      sw = sweep(root, { angle: 100, color: 'rgba(255,240,214,.6)' });
    },
    ready() {
      const shop = run.list.find(it => it.src === 'live/shop' && it.at === M('ask_app')).s.win(), c = shop.pc;
      c.render(c.preset('barnaby-frame', { cursor: null }));
      const r = c.barnabyClient.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (Math.abs(cx - 1542) > 30 || Math.abs(cy - 520) > 30) window.__errors.push(`[s3] his window is centred at ${cx.toFixed(0)}, ${cy.toFixed(0)}, not 1542, 520`);
      const a = mk.win().COMP.AT_DRAWER;
      if (Math.abs(a - AT_DRAWER) > 1e-3) window.__errors.push('[s3] martin-key AT_DRAWER is ' + a);
      // the walk's start: the comp's marker, before he sets off, sits where the route starts
    },
    render(t) { run.render(t); if (!run.list[1].bl && run.list[1].src === 'world/04_medium_monday.png' && run.list[1].keepFi) sw.render(t, S + .2, S + 2.6, .9); },     // Blender's time-lapse bakes its own light
  });
})();
