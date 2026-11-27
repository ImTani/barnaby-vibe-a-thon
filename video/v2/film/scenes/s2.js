/* 2. The handover. Thu 19 Nov, night (v4: FIX_PLAN.md D1, section 3; proposal 1, direction A; v5: V5_PLAN.md decisions
 * 1 and 3, every scene 1-2 note of the director's v4 review). Martin has gone (scene 1). Props that say who Theo is (the
 * 2009 photo, the calendar with Friday circled, the moving box) -> "Ah... seventeen years." at the desk, its monitor
 * showing the nine tabs Martin left (Parts list up, his cursor where he left it) -> v5: Theo answers Martin by doing:
 * his headphones go down on the desk (an insert, a slow push) -> back on the desk as his chair creaks (he sits) -> the
 * push through the glass -> he closes the tabs, one on each `close<k>` (Ctrl+W, the one up first; the eighth a click
 * on its close box), slow enough to read; the browser goes on the last Ctrl+W -> the desktop at 21:47 -> his hand sets
 * off (icon_hand) and double-clicks the Barnaby icon beside Shop System; the busy ring until the window comes; Windows
 * 7's open, MAXIMIZED, dark; the blank client; the real empty page, held -> his hand to "Connect a system" (the button
 * lights as it arrives), the click; the form; he types each field letter by letter on the clock's keystrokes (the r0
 * track types them from cues.json keys: the name, Tab, the folder, Tab, the address; nothing fills itself) -> his hand
 * to Connect -> the connecting card at work, held -> his hologram (worlds2 theo-handover, v5: a proper hologram built out
 * of his code) opens out of the card's working mark and builds over his line (Space held: Listening, the live words, in
 * the composer under the world); Barnaby's survey (the 23, the six that only read lighting on their beats, word by word
 * on his voice) -> it closes back into the same mark, on the real connected page -> the room: the praised pan for
 * "It's Theo..." (Space held again) -> on his last word the push back through the glass, so we are on the screen for
 * "Noted." (noted_screen) and STAY there for the handover, each click with its beat: the app's sun (light), the
 * restore down into the slot, the close (Monday finds the bell pinned, not running) -> the mug in lamplight, the lamp
 * clicks off (the match cut into Monday). One pointer (Theo's hand) and one desk drive every 2D shot of the shop PC
 * and every glass in the room. */
(function () {
  const C = CUES.scenes[1], S = C.start, E = C.end;
  const TABS = ['shop', 'supplier', 'sms', 'xls', 'parts', 'invoices', 'email', 'bank', 'cal'];
  // the order they close in: Ctrl+W takes the tab that's up (Parts list, where Martin left it); the browser then brings
  // up the next on the right, and once there's none, the one on the left
  const ORDER = ['parts', 'invoices', 'email', 'bank', 'cal', 'xls', 'sms', 'supplier', 'shop'];
  const CLICKED = 7;                     // the eighth close is a click on the close box (two tabs left); the rest Ctrl+W
  const FOLD = .12;
  // the i-th close (0..8) on the clock's marks close1..close9 (the Ctrl+W keys of cues.json keys thu_close, the click)
  const CLOSES = () => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => M('close' + k));
  // the last Ctrl+W closes the only tab, and with it the browser (on the key's release, like the click's)
  const BROWSER_GONE = () => CLOSES()[8] + .08;
  // the handover's three clicks, in A3's order: the app's sun (max window), the restore into the slot, the close
  const SUN = () => M('sun_click'), RESTORE = () => M('restore_click'), SHUT = () => M('app_close');
  const SECOND = .16;                    // the double-click's second press (pointer.dblclick)

  // the real app in his window: track r0 (Theo's first run, max, dark: 2560x1314, 1280x657 CSS at 2x; v5: the form typed
  // from the keystroke schedule, the live words while he holds Space); after the restore-down, the slot's client:
  // r0slot (the connected thread, compact, light, with the app's top bar, as every window has it from Monday)
  const APP = appTrack('r0'), SLOT_APP = appTrack('r0slot');
  // r0's boxes: 'connect' = "Connect a system" on the empty page, 'connect_submit' = the form's Connect, 'plan_mark' =
  // the column card's working mark (the world opens out of it and closes back into it), 'theme' = the app's sun
  const NM = { first: 'connect', connect: 'connect_submit', mark: 'plan_mark', theme: 'theme' };
  // the track's own hover before a press (the hand is there by then): the first frame hovering `name` in the second
  // before the press, else 0.3 s before it
  const hoverT = (name, press) => { const f = APP.frames.find(g => g.t > press - 1 && g.t <= press && g.state && g.state.hover === name); return f ? f.t - .01 : press - .3; };

  let run, D, HAND, op, shut, ORIGIN = null;
  // the clock: scene 1 left the gadget at 21:47:26 (held from its spanner push, the gadget out of frame); it runs again
  // as he sits and we push into the screen, so the taskbar still reads 21:47 when he connects (the app stamps "21:47,
  // you connected it") and turns 21:48 during his world (the canon: "may roll to 21:48 after Noted."; 'thu-flip')
  const clk = t => tick('21:47:26', t - M('close_tabs'));

  /** The nine tabs at t: {tabs, active, tabIn}; the last one goes with the browser (BROWSER_GONE). */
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
    cpu += kick(M('barnaby_icon'), .1, 4) + kick(M('barnaby_open'), .32, 2.5) + kick(M('connect_click'), .1, 5) + kick(M('connect_press'), .28, 1.2)
      + kick(SUN(), .08, 5) + kick(RESTORE(), .12, 5) + kick(SHUT(), .06, 6);
    return { ram: +clamp(ram, 0, .97).toFixed(4), cpu: +clamp(cpu, 0, .95).toFixed(4) };
  }
  /** The desktop's keys at t (look/shop-pc/os.js STATE CONTRACT); the pointer adds the cursor, hover and press. */
  function deskState(t) {
    const s = Object.assign({ preset: 'desktop', date: '2026-11-19', theme: 'dark', barnabyIcon: true, focus: null }, clk(t), meters(t));
    if (t < BROWSER_GONE()) Object.assign(s, { browser: true }, tabsAt(t));
    else Object.assign(s, { browser: false, tabs: [] });
    s.sel = t >= M('barnaby_icon') ? 'barnaby' : null;
    s.bellPinned = t >= op.click;                  // pinned from the first open (looks the same while it runs)
    Object.assign(s, op.state(t));                  // off -> max, the Windows 7 open
    if (t >= SUN() + .1) s.theme = 'light';         // the app's own response to the sun
    if (t >= RESTORE() + .05) { s.barnaby = 'slot'; s.barnabyMax = +(1 - clamp((t - RESTORE() - .05) / .25)).toFixed(4); }
    if (t >= SHUT()) Object.assign(s, shut.state(t));
    return s;
  }

  /** Barnaby's line in his world, word by word ON his voice (audio/voice/words.json: line 6's word times from the
   * clip's start, cues voice[5].t), as the comp's sayK (each of its words fades in over its first quarter second). */
  function sayKOf() {
    let W = null;
    try { const x = new XMLHttpRequest(); x.open('GET', '../audio/voice/words.json', false); x.send(); if (x.status === 0 || x.status === 200) W = JSON.parse(x.responseText)['06']; }
    catch (e) { }
    const v = CUES.voice[5];
    if (!W) return t => +clamp((t - V(6)) / (VE(6) - V(6))).toFixed(4);
    const w = W.filter(x => x[0] !== '_src');
    // the comp's words ("Twenty-three endpoints, sir. I've taken the six that only read; nobody's given me any keys
    // yet."): 16, the first one spoken as "twenty" "three"
    // continuous: word i fades in from its own start to the next word's (the last over .3 s), so the count moves on
    // every frame of the line and each word is whole as the next is said
    const s = [w[0][1]].concat(w.slice(2).map(x => x[1])).map(x => v.t + x), N = s.length;
    return t => {
      if (t <= s[0]) return 0;
      let i = 0; while (i < N - 1 && t >= s[i + 1]) i++;
      const n = i + clamp((t - s[i]) / (i < N - 1 ? s[i + 1] - s[i] : .3));
      return +(n / N).toFixed(4);
    };
  }

  Scene({
    id: '2', start: S, end: E, fadeIn: 0,
    build(root) {
      // Theo's hand: where Martin's left it at the end of scene 1 (off the Parts list tab)
      HAND = pointer('shop', { rest: [S, 496, 144] });
      // the double-click, then the open with its beat: the busy ring from the second press until the window has grown
      // (barnaby_open), the blank client, the app's first paint on the bell (bell_arrive)
      const c2 = M('barnaby_icon') + SECOND;
      op = winOpen(c2, { mode: 'max', lag: M('barnaby_open') - c2, blank: M('bell_arrive') - M('barnaby_open') - .25, busy: M('barnaby_open') + .25 - c2 });
      shut = winClose(SHUT(), { mode: 'slot' });
      const restored = RESTORE() + .05 + .25;
      D = desk({ pointer: HAND, state: deskState, app: [[S, null], [op.paint, APP], [restored, SLOT_APP]],
        map: s => { if (!('hover' in s)) s.hover = null; if (!('press' in s)) s.press = null; return s; } });
      // the eighth close: the close box on the tab that's up, two tabs left
      const xBox = t => { const r = D.rect(t, '.tab.on .tx'), k = D.scale(); return r ? [(r.x + r.w * .45) / k, (r.y + r.h * .5) / k] : null; };
      // the hand sets off on the clock's marks (icon_hand, connect_hand, connect_hand2) and is on each button as the
      // track lights it (its hover); his lines 5 and 7 are held with Space (no pointer)
      const hc = hoverT(NM.first, M('connect_click')), hs = hoverT(NM.connect, M('connect_press')), ht = hoverT(NM.theme, SUN());
      HAND.click(CLOSES()[CLICKED], xBox, { name: 'tab close box' })
        .dblclick(M('barnaby_icon'), 'icon:barnaby', { d: M('barnaby_icon') - .15 - M('icon_hand') })
        .busy(...op.busy)
        .to(hc, 'app:' + NM.first, { d: hc - M('connect_hand') })
        .click(M('connect_click'), 'app:' + NM.first)
        .to(hs, 'app:' + NM.connect, { d: hs - M('connect_hand2') })        // typing; the hand sets off as he finishes
        .click(M('connect_press'), 'app:' + NM.connect)
        .to(ht, 'app:' + NM.theme)                                         // the handover, on the screen after "Noted."
        .click(SUN(), 'app:' + NM.theme)
        .click(RESTORE(), 'caps:max')
        .click(SHUT(), 'caps:close');

      const hk = (a, b) => t => +clamp((t - a) / (b - a)).toFixed(4);
      const sayK = sayKOf();
      const holo = t => {
        const st = {
          build: hk(M('holo_build'), M('holo_built'))(t), buildSecs: +(M('holo_built') - M('holo_build')).toFixed(4), t: +(t - M('reading')).toFixed(4), fx: 1,
          heardK: hk(V(5), VE(5))(t), sweep: hk(M('holo_sweep'), M('holo_sweep') + 1.4)(t),
          lit: +clamp(.96 * (t - M('lit1')) / (M('lit2') - M('lit1')), 0, 6).toFixed(4),
          ready: hk(M('lit6'), M('lit6') + .4)(t), counts: hk(M('count_line'), M('count_line') + .4)(t),
          sayK: sayK(t), clock: clk(t).time };
        if (ORIGIN) st.origin = ORIGIN;               // his bell sits where the card's working mark was
        return st;
      };
      const MUG = pick('world/x_mug_night.png', '') || (shotDone('x_mug_night_off') ? 'world/x_mug_night.png' : '');
      run = seq(root, [
        // 2.1 the photo: a very slow push (memory); 2.2 the calendar, held; 2.3 the desk at night for "Seventeen years."
        // (as v4: the same pan over the same length): the glass shows the desk (the nine tabs Martin left, Parts list up)
        { src: 'world/photo_2009.png', at: S, cam: move(S + .3, M('calendar') - S - .5, [750, 550, 1.04], [730, 540, 1.12], 0) },
        { src: 'world/x_board_night.png', at: M('calendar'), cam: hold(400, 620, 1.55) },
        { src: 'world/02_medium_night.png', at: M('box'), cam: pan(M('box') + .3, M('headphones') - M('box') - .5, 880, 610, 1040, 600, 1.12) },
        // 2.4 v5: Theo answers Martin by doing: his headphones go down on the desk (the cut on their sound), a slow push
        // the length of the shot; then back on the desk where the pan left it as his chair creaks (he sits)
        { src: 'world/x_headphones_night.png', at: M('headphones'), cam: hold(760, 720, 1.0, .06) },
        { src: 'world/02_medium_night.png', at: M('theo_sits'), cam: hold(1040, 600, 1.12) },
        // 2.5 the push through the glass onto the whole screen; the tabs close; the desktop; the icon; the open; the empty
        // page; Connect a system; the three fields typed; Connect; the card (locked at s=1: the maximized app fills it)
        { src: 'live/shop', at: M('close_tabs'), pin: { d: .6 }, cam: [960, 540, 1] },
        // 2.6 his hologram, out of the column card's working mark, and back into it
        { src: 'comp/theo-handover', at: M('reading'), cam: [960, 540, 1], open: { from: 'app:' + NM.mark, d: .55 },
          close: { into: 'app:' + NM.mark, d: .6 }, state: holo },
        { src: 'live/shop', at: M('holo_close'), cam: [960, 540, 1] },
        // 2.7 the room: the praised pan for "It's Theo..." (as v4); as he lets go of Space the push back through the
        // glass lands on the screen at noted_screen, for "Noted." and the handover (the sun, the restore, the close)
        { src: 'world/02_medium_night.png', at: M('desk_detail'), cam: pan(V(7), 6.87, 1050, 620, 890, 630, 1.12) },
        { src: 'live/shop', at: M('noted_screen') - .6, pin: { d: .6 }, cam: [960, 540, 1] },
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
