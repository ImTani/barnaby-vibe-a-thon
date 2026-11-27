/* 2. The handover. Thu 19 Nov, night (v4: FIX_PLAN.md D1, section 3; proposal 1, direction A). Props that say who Theo
 * is (the 2009 photo, the calendar with Friday circled, the moving box) -> "Ah... seventeen years." at the desk, its
 * monitor showing the nine tabs Martin left (Parts list up) -> Theo sits; the push through the glass -> he closes the
 * tabs (Ctrl+W, the one up first; the eighth with a click on its close box), the browser goes, the desktop at 21:47 ->
 * he double-clicks the Barnaby icon beside Shop System: Windows 7's open, MAXIMIZED, dark; the real empty page ->
 * "Connect a system", he types the name, Tab fills the rest, Connect -> his hologram (worlds2 theo-handover) opens out
 * of the column card's working mark and builds behind Synapse's scan plane; his line; Barnaby's survey (the 23, the
 * six that only read lighting on their beats, the count rows) -> it closes back into the same mark, on the real
 * connected page -> the room: the praised pan for "It's Theo..." / "Noted." -> the handover, on the monitor in the
 * room shot: he clicks the app's sun (light), restores the window down into its slot, closes it (Monday finds the bell
 * pinned, not running) -> the mug in lamplight, the lamp clicks off (the match cut into Monday). No Martin plan page,
 * no revision table and no key drop in this scene.
 * One pointer (Theo's hand) and one desk drive every 2D shot of the shop PC and both glasses in the room. */
(function () {
  const C = CUES.scenes[1], S = C.start, E = C.end;
  const TABS = ['shop', 'supplier', 'sms', 'xls', 'parts', 'invoices', 'email', 'bank', 'cal'];
  // the order they close in: Ctrl+W takes the tab that's up (Parts list, where Martin left it); the browser then brings
  // up the next on the right, and once there's none, the one on the left
  const ORDER = ['parts', 'invoices', 'email', 'bank', 'cal', 'xls', 'sms', 'supplier', 'shop'];
  const CLICKED = 7;                     // the eighth close is a click on the close box (two tabs left); the rest Ctrl+W
  const FOLD = .12;
  const ct = () => M('close_tabs');
  // the i-th close (0..8), on the cue sheet's own tab_close sounds
  const CLOSES = () => { const c = sfxAll('tab_close', ct() - .5, ct() + 20); return c.length === 9 ? c : [...Array(9)].map((_, i) => ct() + .25 + i * .2); };
  // the handover's three clicks (layout.py's slot_click, theme_flip, app_close, in A3's order: sun, restore, close)
  const SUN = () => M('slot_click'), RESTORE = () => M('theme_flip'), SHUT = () => M('app_close');
  const SECOND = .16;                    // the double-click's second press (pointer.dblclick)

  // the real app in his window: A2's track r0 (Theo's first run, max, dark: 2560x1314, 1280x657 CSS at 2x); after the
  // restore-down, the slot's client: r0slot_top (the connected thread, compact, light, with the app's top bar, as every
  // window has it from Monday)
  const APP = appTrack('r0'), SLOT_APP = appTrack('r0slot_top');
  // r0's boxes: 'connect' = "Connect a system" on the empty page, 'connect_submit' = the form's Connect, 'plan_mark' =
  // the column card's working mark (the world opens out of it and closes back into it), 'theme' = the app's sun
  const NM = { first: 'connect', connect: 'connect_submit', mark: 'plan_mark', theme: 'theme' };
  // the track's own hover before a press (the hand is there by then): the first frame hovering `name` in the second
  // before the press, else 0.3 s before it
  const hoverT = (name, press) => { const f = APP.frames.find(g => g.t > press - 1 && g.t <= press && g.state && g.state.hover === name); return f ? f.t : press - .3; };

  let run, D, HAND, op, shut, ORIGIN = null;
  const clk = t => tick('21:47:26', t - S);       // scene 1 left the clock gadget at 21:47:26

  /** The nine tabs at t: {tabs, active, tabIn}; the last one stays until the browser goes (desktop_night). */
  function tabsAt(t) {
    const cl = CLOSES();
    let open = TABS.slice(), active = ORDER[0], fold = 1;
    for (let i = 0; i < 8; i++) {
      const id = ORDER[i], c = cl[i] + (i === CLICKED ? .08 : 0), last = open[open.length - 1] === id;   // a click closes on release
      if (t >= c + (last ? FOLD : 0)) { open = open.filter(x => x !== id); active = ORDER[i + 1]; continue; }   // a middle tab goes on the key
      if (last && t >= c) fold = 1 - (t - c) / FOLD;
      break;
    }
    return { tabs: open, active, tabIn: +easeInOutSine(clamp(fold)).toFixed(4) };
  }
  /** The meters: memory sinks as the tabs go, the open and the connection lift it; the CPU kicks on every action. */
  function meters(t) {
    const cl = CLOSES(), kick = (a, h, k) => (t >= a ? h * Math.exp(-k * (t - a)) : 0);
    let ram = lerp(.93, .36, easeInOutSine(clamp((t - cl[0]) / (M('desktop_night') - cl[0]))));
    ram += .06 * easeInOutSine(P(t, M('barnaby_open'), 1.0)) + .04 * easeInOutSine(P(t, M('connect_press'), 2.0)) - .08 * easeInOutSine(P(t, SHUT(), .6));
    let cpu = .07 + cl.reduce((a, c) => a + kick(c, .18, 6), 0) + .04 * clamp((M('desktop_night') - t) / 3);
    cpu += kick(M('barnaby_open'), .32, 2.5) + kick(M('connect_click'), .1, 5) + kick(M('connect_press'), .28, 1.2) + kick(RESTORE(), .12, 5) + kick(SHUT(), .06, 6);
    return { ram: +clamp(ram, 0, .97).toFixed(4), cpu: +clamp(cpu, 0, .95).toFixed(4) };
  }
  /** The desktop's keys at t (look/shop-pc/os.js STATE CONTRACT); the pointer adds the cursor, hover and press. */
  function deskState(t) {
    const s = Object.assign({ preset: 'desktop', date: '2026-11-19', theme: 'dark', barnabyIcon: true, focus: null }, clk(t), meters(t));
    if (t < M('desktop_night')) Object.assign(s, { browser: true }, tabsAt(t));
    else Object.assign(s, { browser: false, tabs: [] });
    const first = M('barnaby_icon');
    s.sel = t >= first ? 'barnaby' : null;
    s.bellPinned = t >= op.click;                  // pinned from the first open (looks the same while it runs)
    Object.assign(s, op.state(t));                  // off -> max, the Windows 7 open
    if (t >= SUN() + .1) s.theme = 'light';         // the app's own response to the sun
    if (t >= RESTORE() + .05) { s.barnaby = 'slot'; s.barnabyMax = +(1 - clamp((t - RESTORE() - .05) / .25)).toFixed(4); }
    if (t >= SHUT()) Object.assign(s, shut.state(t));
    return s;
  }

  Scene({
    id: '2', start: S, end: E, fadeIn: 0,
    build(root) {
      // Theo's hand: where Martin's left it at the end of scene 1 (off the Parts list tab)
      HAND = pointer('shop', { rest: [S, 496, 144] });
      op = winOpen(M('barnaby_icon') + SECOND, { mode: 'max', lag: M('barnaby_open') - M('barnaby_icon') - SECOND,
        blank: M('bell_arrive') - M('barnaby_open') - .25 });
      shut = winClose(SHUT(), { mode: 'slot' });
      const restored = RESTORE() + .05 + .25;
      D = desk({ pointer: HAND, state: deskState, app: [[S, null], [op.paint, APP], [restored, SLOT_APP]],
        map: s => { if (!('hover' in s)) s.hover = null; if (!('press' in s)) s.press = null; return s; } });
      // the eighth close: the close box on the tab that's up, two tabs left
      const xBox = t => { const r = D.rect(t, '.tab.on .tx'), k = D.scale(); return r ? [(r.x + r.w * .45) / k, (r.y + r.h * .5) / k] : null; };
      HAND.click(CLOSES()[CLICKED], xBox, { name: 'tab close box' })
        .dblclick(M('barnaby_icon'), 'icon:barnaby')
        .busy(op.click, op.click + .5)                                   // the busy ring from the second press
        .to(hoverT(NM.first, M('connect_click')), 'app:' + NM.first)      // there as the button lights (the track's hover)
        .click(M('connect_click'), 'app:' + NM.first)
        .to(hoverT(NM.connect, M('connect_press')) - .62, 'app:' + NM.first)   // typing; the hand sets off as he finishes
        .to(hoverT(NM.connect, M('connect_press')), 'app:' + NM.connect)
        .click(M('connect_press'), 'app:' + NM.connect)
        .to(hoverT(NM.theme, SUN()), 'app:' + NM.theme)                   // the handover, on the monitor in the room shot
        .click(SUN(), 'app:' + NM.theme)
        .click(RESTORE(), 'caps:max')
        .click(SHUT(), 'caps:close');

      const hk = (a, b) => t => +clamp((t - a) / (b - a)).toFixed(4);
      const holo = t => {
        const st = {
          build: hk(M('holo_build'), M('holo_built'))(t), buildSecs: M('holo_built') - M('holo_build'), t: +(t - M('reading')).toFixed(3),
          heardK: hk(V(5), VE(5))(t), sweep: hk(M('holo_sweep'), M('holo_sweep') + 1.4)(t),
          lit: +clamp(.96 * (t - M('lit1')) / (M('lit2') - M('lit1')), 0, 6).toFixed(4),
          ready: hk(M('lit6'), M('lit6') + .4)(t), counts: hk(M('count_line'), M('count_line') + .4)(t),
          sayK: hk(V(6), VE(6))(t), clock: clk(t).time };
        if (ORIGIN) st.origin = ORIGIN;               // his bell sits where the card's working mark was
        return st;
      };
      const MUG = pick('world/x_mug_night.png', '') || (shotDone('x_mug_night_off') ? 'world/x_mug_night.png' : '');
      run = seq(root, [
        // 2.1 the photo: a very slow push (memory); 2.2 the calendar, held; 2.3 the desk at night for "Seventeen years.":
        // the glass shows the desk (the nine tabs Martin left, Parts list up)
        { src: 'world/photo_2009.png', at: S, cam: move(S + .3, M('calendar') - S - .5, [750, 550, 1.04], [730, 540, 1.12], 0) },
        { src: 'world/x_board_night.png', at: M('calendar'), cam: hold(400, 620, 1.55) },
        { src: 'world/02_medium_night.png', at: M('box'), cam: pan(M('box') + .3, M('close_tabs') - M('box') - .5, 880, 610, 1040, 600, 1.12) },
        // 2.4 Theo sits: the push through the glass onto the whole screen; the tabs close; the desktop; the icon; the
        // open; the empty page; Connect a system; the name; Connect (locked at s=1: the maximized app fills the frame)
        { src: 'live/shop', at: ct(), pin: { d: .6 }, cam: [960, 540, 1] },
        // 2.5 his hologram, out of the column card's working mark, and back into it
        { src: 'comp/theo-handover', at: M('reading'), cam: [960, 540, 1], open: { from: 'app:' + NM.mark, d: .55 },
          close: { into: 'app:' + NM.mark, d: .6 }, state: holo },
        { src: 'live/shop', at: M('holo_close'), cam: [960, 540, 1] },
        // 2.6 the room: the praised pan for "It's Theo..." / "Noted."; then, on its glass, the handover's three clicks
        { src: 'world/02_medium_night.png', at: M('desk_detail'), cam: pan(V(7), 6.87, 1050, 620, 890, 630, 1.12) },
      ].concat(MUG ? [{ src: MUG, at: M('mug'), cam: hold(960, 540, 1.0),
          grade: t => `brightness(${lerp(1, .05, easeOutCubic(P(t, M('lamp_off'), .15))).toFixed(3)})` }] : []), E, { scene: 2, desk: D });
    },
    ready() {
      // the hologram's origin bell where the card's working mark is when the world opens (comp px = frame px at s=1)
      const p = D.point(M('reading'), 'app:' + NM.mark);
      if (p) ORIGIN = [+p[0].toFixed(1), +p[1].toFixed(1)];
    },
    render(t) { run.render(t); },
  });
})();
