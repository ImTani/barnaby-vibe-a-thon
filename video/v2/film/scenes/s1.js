/* 1. Nine tabs. INT. SHOP BACK OFFICE, THU 19 NOV 21:47 (CONTINUITY). Black, rain; light comes up on the wide; we
 * drift to the 2009 monitor (the Blender agent's s1_open); full screen, the shop PC LIVE (look/shop-pc, preset `tabs`:
 * the nine tabs open, Calendar up, as on the 3D monitor). v4 (proposal 1, staged by sound): MARTIN is at the PC (his
 * walk in, his chair; Theo answers from across the room, packing). During the push his hand gives the mouse a little
 * "where's the pointer?" jiggle; then his cursor hunts through the tabs, one per mark (tab1..tab9); each click, the
 * old PC loads the page (status bar), the CPU needle kicks and the MEMORY needle climbs a notch into the red; the clock
 * gadget's second hand ticks. "Tab four." -> his cursor goes to workload.xls and clicks; "No — five." -> the Parts
 * list (approved look-dev 03b); "It's the one with the spanner." -> the scene's one move, a push towards the spanner
 * by PARTS LIST (v3's, exactly). The screen is otherwise full frame and locked; each press on its click sound. The
 * hunt keeps v3's clicks to the frame; v4 only smooths the hops between neighbouring tabs.
 * v5 (V5_PLAN decision 1, "Martin leaves, Theo takes the chair"): after the spanner Martin gives up. On the screen the
 * cursor stays where his hand left it while his chair scrapes back (martin_up); as his footsteps go (martin_away) we cut
 * back to the opening's own wide, locked: the chair pushed out and turned away from the desk, the monitor still on with
 * the Parts list he left (the live page on s1_open's glass, its cursor at rest), the lit doorway to the workshop his
 * steps go out through, Theo's "THEO, LISBON" box beside the chair. From there, out of frame, he asks it half to Theo
 * across the room (line 55, martin_exit); no answer, the radio clicks off, the shutter comes down, and scene 2 picks
 * Theo up. Why this shot: it is the only framing that holds the empty chair, the screen and the door at once, and as
 * the opening's frame it bookends Martin's turn at the PC (we came in on that wide, we leave on it); the box puts
 * "Lisbon" in the picture as he says it. The wide plays s1_open's held, lit frames (the camera is locked through frame
 * 135: rain on the window, a car's lights on the wall) slowed to the shot's length and frame-blended (blBlend).
 * v5 (C5's scan): s1_open's held frames ran at 0.65x with frame steps (2.1-5.2 s); the camera is locked there (its
 * glass quad is the same through frame 135), so they are frame-blended (blBlend: true) and every time stays v4's. */
(function () {
  const C = CUES.scenes[0], S = C.start, E = C.end;
  const TABS = ['shop', 'supplier', 'sms', 'xls', 'parts', 'invoices', 'email', 'bank', 'cal'];
  let run, live, vig = [], G = null;
  // the opening's grade: pixels much bluer than red (the void around the diorama, about rgb(6,12,24)) go to near-black;
  // the warm room, its greens, the window and the blue chair (B < 2.5 R) are untouched
  function voidFilter() {
    if (document.getElementById('s1void')) return;
    const d = document.createElement('div');
    d.innerHTML = '<svg width="0" height="0" style="position:absolute"><filter id="s1void" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -100 0 40 0 0" result="key"/>' +
      '<feFlood flood-color="#030304" result="ink"/><feComposite in="ink" in2="key" operator="in" result="dark"/>' +
      '<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="dark"/></feMerge></filter></svg>';
    document.body.appendChild(d.firstChild);
  }
  const PUSH = 2.2;                                  // the spanner push (v3's, exactly)
  // Martin's exit: on the screen through his chair (martin_up) and at least 1 s after the push lands, then the wide as
  // his footsteps go (martin_away); s1_open's lit frames from EXIT_F[0] to EXIT_F[1] over the rest of the scene
  const CUT = () => Math.max(M('martin_away'), M('spanner') + PUSH + 1.0), EXIT_F = [90, 134];
  const tabT = k => M('tab' + k);                   // the k-th tab opens (k = 1..9)
  const nOpen = t => { let n = 0; for (let k = 1; k <= 9; k++) if (t >= tabT(k)) n = k; return n; };
  // the needles: each tab adds its notch (eased, a little overshoot, like a real needle), the CPU kicks and settles
  const RAM0 = .38, RAM1 = .93, CPU0 = .14;
  function needles(t) {
    let ram = RAM0, cpu = CPU0 + .04 * Math.sin(t * 2.3) * .5;
    for (let k = 1; k <= 9; k++) {
      const a = tabT(k) + .05, u = P(t, a, .5);
      ram += (RAM1 - RAM0) / 9 * easeOutBack(u, 2.2);
      cpu += .055 * easeOutCubic(P(t, a, .3)) + .32 * Math.exp(-Math.max(0, t - a) * 5) * (t >= a ? 1 : 0);
    }
    // the switches to tab 4 and 5 make the old PC work too
    for (const a of [sfxT('tab', M('tab4_active')), sfxT('tab', M('tab5_active'))]) cpu += .22 * Math.exp(-Math.max(0, t - a) * 4) * (t >= a ? 1 : 0);
    return { ram: clamp(ram, 0, .97), cpu: clamp(cpu, 0, .99) };
  }
  Scene({
    id: '1', start: S, end: E, fadeIn: 0,
    build(root) {
      // the screen is full frame and locked; the one move: on "It's the one with the spanner." a push to the spanner by
      // PARTS LIST. Kept exactly as v3 (praised). It is the 2009 page, drawn live at the camera's scale, not a capture,
      // so rule 9 doesn't apply; the lint's cap note here is accepted.
      const tabCam = move(M('spanner'), PUSH, [960, 540, 1.0], [720, 262, 2.1], 0);
      // v2.3: the whole opening is Blender's s1_open, one camera, continuous from black: black -> the light comes up on
      // `light_up` -> the drift to the desk (`medium`) -> into the monitor (`screen`). Frames 1-133 hold one framing
      // (only the light moves), so they are re-timed: black until light_up, the light up over 1.8 s (as the approved
      // grade), then the sequence's own events. The live desktop is on the glass the whole time (shots.js), so the
      // push into the screen hands over to the same picture. The surround: near-black, a soft vignette (no indigo void).
      const OPEN = shotDone('s1_open');
      voidFilter();
      const L = M('light_up'), openClock = t => {
        const k = [[S, 1], [L, 30], [L + 1.8, 85], [M('medium'), 133], [M('screen'), 368]];
        if (t >= k[k.length - 1][0]) return 368 + (t - M('screen')) * 24;
        for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
        return 1;
      };
      const screenK = t => easeInOutSine(P(t, L + .3, 1.6));     // the monitor wakes with the room's light
      // v5: frames 85-133 (the lit room, held while the car's lights cross the wall) run at 0.65x: the camera is locked
      // there, so the neighbouring frames are cross-faded (blBlend) instead of each held for a frame and a half
      const exitClock = t => lerp(EXIT_F[0], EXIT_F[1], clamp((t - CUT()) / (E - CUT())));
      run = seq(root, (OPEN ? [
        { src: 'world/01_wide_night.png', at: S, blClock: openClock, blBlend: true, keepGrade: true, grade: 'url(#s1void)', vignette: t => 1 - easeInOutSine(P(t, M('medium') + .2, 2.4)),
          screen: { src: 'live/shop', state: t => state(t), k: screenK } },
      ] : [
        { src: 'world/01_wide_night.png', at: S, cam: hold(960, 540, 1.0),
          grade: t => `brightness(${easeInOutSine(P(t, M('light_up'), 1.8)).toFixed(3)})` },
        { src: 'world/02_medium_night.png', at: M('medium'), cam: move(M('medium') + .4, M('screen') - M('medium') - .5, [880, 640, 1.04], [842, 626, 1.6], 0),
          screen: { src: 'live/shop', state: t => state(t) } },
      ]).concat([
        // 1.2 into the screen: the room is scaled around the monitor's glass until the live desktop fills the frame
        { src: 'live/shop', at: M('screen'), pin: { d: .6 }, cam: tabCam, state: t => state(t) },
      ]).concat(OPEN ? [
        // 1.3 Martin's exit: the opening's wide again, locked; the empty chair, the screen he left, the workshop door
        { src: 'world/01_wide_night.png', at: CUT(), bl: { id: 's1_open' }, blClock: exitClock, blBlend: true, keepGrade: true,
          grade: 'url(#s1void)', vignette: () => 1, screen: { src: 'live/shop', state: t => state(t) } },
      ] : [
        { src: 'world/01_wide_night.png', at: CUT(), cam: hold(960, 540, 1.0) },
      ]), E, { scene: 1 });
      for (const room of run.list) if (room.vignette) {     // the void: near-black at the edges, the diorama floating in it
        const v = el('div', {}, room.s.box);
        css(v, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', zIndex: 39, pointerEvents: 'none',
          background: 'radial-gradient(ellipse 62% 66% at 50% 47%, rgba(3,3,4,0) 62%, rgba(3,3,4,.55) 86%, rgba(3,3,4,.9) 100%)' });
        vig.push([room, v]);
      }
      live = run.list.find(it => it.src === 'live/shop').s;
    },
    ready() {
      // geometry, read once from the live page (logical px = rect / 1.5): each tab's centre with all nine open
      const w = live.win(), pc = w.pc, d = w.document, L = r => [(r.left + r.width / 2) / 1.5, (r.top + r.height / 2) / 1.5];
      pc.render(pc.preset('tabs', { cursor: null }));
      G = { tab: {} };
      for (const id of TABS) G.tab[id] = L(d.querySelector(`.tab[data-id="${id}"]`).getBoundingClientRect());
    },
    render(t) {
      run.render(t);
      for (const [room, v] of vig) v.style.opacity = room.vignette(t).toFixed(3);   // the opening's: gone by the desk
    },
  });

  // the clicks, on the sound of each (the cue sheet's `tab` events): the nine tabs in turn, then "four", then "five"
  const CLICK = () => { const c = []; for (let k = 1; k <= 9; k++) c.push(sfxT('tab', tabT(k))); c.push(sfxT('tab', M('tab4_active')), sfxT('tab', M('tab5_active'))); return c; };
  // Martin's hand (logical px of the desktop). The hunt's clicks are 0.55 s apart, a tab (93 px) at a time: a quick hand
  // presses (button down 0.08 s), leaves 0.1 s after the press and settles 0.08 s before the next, so each hop is a
  // 0.37 s reach with a human speed profile (minimum jerk, a slight arc) instead of v3's 0.16 s snap. Longer trips
  // (to "four", to "five", off the tab after) take 0.6-1.0 s as rule 10 asks.
  const DOWN = .08, OFF = .10, SETTLE = .08, JIG = [.28, 11];          // the jiggle: 0.28 s, 11 px
  let PATH = null;
  function huntPath() {
    if (PATH) return PATH;
    const c = CLICK(), at = id => G.tab[id], order = TABS.concat(['xls', 'parts']);
    const pts = c.map((ct, i) => { const p = at(order[i]); return { t: ct, x: p[0] - 6, y: p[1] + 3 }; });
    const rest = [at('shop')[0] + 60, at('shop')[1] + 110], x5 = at('parts'), segs = [];
    let cur = rest, free = M('jiggle') + JIG[0];
    const go = (a, b, to) => { segs.push({ a, b, from: cur, to, arc: (segs.length % 2 ? 1 : -1) * Math.min(.06 * Math.hypot(to[0] - cur[0], to[1] - cur[1]), 14) }); cur = to; };
    for (const p of pts) {
      const arrive = p.t - SETTLE, dist = Math.hypot(p.x - cur[0], p.y - cur[1]);
      go(Math.max(free, arrive - clamp(.6 + dist * 1.5 / 1800, .6, 1.0)), arrive, [p.x, p.y]);
      free = p.t + OFF;
    }
    const after = c[10] + 1.4;                                         // off the tab, where scene 2 finds it
    go(Math.max(free, after - 1.0), after, [x5[0] + 22, x5[1] + 30]);
    return (PATH = { rest, segs });
  }
  function cursorAt(t) {
    const P = huntPath();
    let x = P.rest[0], y = P.rest[1];
    for (const s of P.segs) {
      if (t < s.a) break;
      if (t >= s.b) { x = s.to[0]; y = s.to[1]; continue; }
      const u = (t - s.a) / (s.b - s.a), e = u * u * u * (10 - 15 * u + 6 * u * u);
      const dx = s.to[0] - s.from[0], dy = s.to[1] - s.from[1], L = Math.hypot(dx, dy) || 1, off = s.arc * Math.sin(Math.PI * e);
      x = s.from[0] + dx * e - dy / L * off; y = s.from[1] + dy * e + dx / L * off;
      break;
    }
    // "where's the pointer?": during the push, a small quick circle before he sets off for the first tab
    const j = (t - M('jiggle')) / JIG[0];
    if (j > 0 && j < 1) { const env = Math.sin(Math.PI * j), w = 2 * Math.PI * 1.6 * j; x += JIG[1] * env * Math.sin(w); y += .6 * JIG[1] * env * Math.cos(w) - .6 * JIG[1] * env; }
    return [x, y];
  }

  function state(t) {
    // all nine already open, as on the 3D monitor (Calendar up); each click makes the old PC load that page
    const n = nOpen(t), nd = needles(t), cl = CLICK(), a4 = cl[9], a5 = cl[10];
    // the clock gadget's second hand: 21:47:12 on the arrival, real time while the whole screen is up; from the spanner
    // push's end (the gadget out of frame, then the wide's small glass) it holds 21:47:26, where scene 2's clock picks it
    // up (the connect must still read 21:47 on the taskbar: the app stamps "21:47, you connected it")
    const st = { preset: 'tabs', tabs: TABS, tabIn: 1, ram: +nd.ram.toFixed(4), cpu: +nd.cpu.toFixed(4),
      secs: 12 + Math.floor(Math.max(0, Math.min(t, M('spanner') + PUSH) - M('screen'))) };
    st.active = t >= a5 ? 'parts' : t >= a4 ? 'xls' : n ? TABS[n - 1] : 'cal';
    const last = t >= a5 ? a5 : t >= a4 ? a4 : n ? tabT(n) : -9, since = t - last;
    st.loading = since < .28 ? +(.15 + .85 * since / .28).toFixed(3) : 0;      // the status bar: "Opening page..."
    if (G) { const c = cursorAt(t); st.cursor = { x: +c[0].toFixed(2), y: +c[1].toFixed(2) }; }
    return st;
  }
})();
