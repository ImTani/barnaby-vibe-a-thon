/* A1. The hook: the handover. INT. SHOP BACK OFFICE, THU 19 NOV 21:47 (video/ad/AD_PLAN.md beat 1; the ad's clock,
 * video/ad/cues.json scene 1, marks hook_*). Theo's line, from line 5's take: "I wrote it when I was fourteen, so be
 * kind. Look after them for me." (talk1, held with Space: he is a developer).
 *   1.1 From black, the night desk (Blender s1_open from frame 205: the room in lamp and monitor light, the window,
 *       the door) comes up as the camera is already moving in; the glass shows the live desktop (the nine tabs closed:
 *       the desk at 21:47, Shop System and the Barnaby icon). ONE move from the desk to the whole screen on
 *       hook_desktop: the shot's own approach carries it and runs on under the push through the glass (0.8 s), re-timed
 *       so the glass grows on one eased curve (no stop between the approach and the push).
 *   1.2 The whole desktop, held: his hand sets off (hook_icon_hand) and double-clicks the Barnaby icon (hook_dblclick,
 *       the second press 0.16 s after the first); the busy ring until the window has grown; Windows 7's open,
 *       MAXIMIZED, dark; the blank client ~0.55 s; the app paints on the bell (hook_bell): the real empty page, held.
 *       His hand to "Connect a system" (hook_connect_hand), the click (hook_connect_click); the form opens.
 *   1.3 CUT (time passes: the form filled off screen, 30 s on the clock): the connecting card at work, held; his hand
 *       rests where it pressed Connect.
 *   1.4 His hologram (worlds2 theo-handover) opens out of the card's working mark (hook_holo_open) and builds out of
 *       his code over his held line (hook_holo_build -> hook_holo_built, 5.0 s; its own transcript line hidden: the
 *       captions carry his words), then the six he may read light (hook_lit1..6), "6 taken, read-only", the counts
 *       (hook_count). The match cut into Monday is a2.js's (world_mug).
 * One hand (Theo's) and one desk drive the glass and every 2D shot of the shop PC. The app in his window is track
 * 'hook' (video/ad/assets/realapp/track/hook/, F4's), scaffolded until it lands with the film's r0 on this clock. */
(function () {
  'use strict';
  const C = ADS.scene(1), S = C.start, E = C.end;
  const PIN = .8;                                       // the push through the glass (the approach runs on under it)
  const PUSH = M('hook_desktop') - PIN;                 // so the whole screen is up on hook_desktop
  const F0 = 205, F1 = 368;                             // s1_open: the desk wide (the room whole) .. framed on the monitor
  const CUT = M('hook_connecting'), SECOND = .16;
  // the app: Theo's first run, maximized, dark (1280x657 CSS at DSF 2)
  const APP = ADS.track('hook', { film: 'r0', map: [
    [M('hook_bell'), 54.24], [M('hook_connect_click'), 56.64], [M('hook_form'), 56.76],
    [CUT, 56.76 + CUT - M('hook_form')], [CUT, 71.516]] });
  const NM = { first: 'connect', connect: 'connect_submit', mark: 'plan_mark' };
  let run, D, HAND, op, ORIGIN = null;

  // the desk's clock: 21:47 all through (the connect stamps 21:47); 30 s pass across the cut
  const clk0 = ADS.clock('21:47:06', S), clk1 = ADS.clock('21:47:36', CUT);
  const clk = t => (t < CUT ? clk0(t) : clk1(t));
  // the meters: the open and the connection lift the memory; the CPU kicks on every action (continuous)
  function meters(t) {
    const kick = (a, h, k) => (t >= a ? h * Math.exp(-k * (t - a)) : 0);
    let ram = .36 + .06 * easeInOutSine(P(t, M('hook_open'), 1.0)) + .05 * easeInOutSine(P(t, CUT, .01));
    let cpu = .07 + .015 * Math.sin(t * 2.1) + kick(M('hook_dblclick'), .1, 4) + kick(M('hook_open'), .32, 2.5) + kick(M('hook_connect_click'), .1, 5)
      + (t >= CUT ? .22 * Math.exp(-.8 * (t - CUT)) : 0);
    return { ram: +clamp(ram, 0, .97).toFixed(4), cpu: +clamp(cpu, 0, .95).toFixed(4) };
  }
  function deskState(t) {
    const s = Object.assign({ preset: 'desktop', date: '2026-11-19', theme: 'dark', barnabyIcon: true, browser: false, tabs: [], focus: null }, clk(t), meters(t));
    s.sel = t >= M('hook_dblclick') ? 'barnaby' : null;
    s.bellPinned = t >= op.click;                       // pinned from the first open (it looks the same while it runs)
    return Object.assign(s, op.state(t));               // off -> max, Windows 7's open
  }
  // the light: black, then up with the room (the monitor wakes with it)
  const up = t => +easeInOutSine(P(t, M('light_up'), .8)).toFixed(4);
  // s1_open re-timed so the push reads as ONE move: the share of the frame the monitor's glass fills (the limiting side
  // of its quad) grows on one eased curve in log scale, from the desk wide on S to the whole screen on hook_desktop.
  // Before the push the camera's approach alone carries it; under the push (the engine scales the room by Sf^e around
  // the glass, so the glass shows at (1 - e) ln g of the frame) the approach keeps going, as far as its last frame.
  // Without this the approach eases out on its own (frames 340-368 barely move) and the push starts from rest: a stop.
  const SH = blShot('s1_open'), LG = [];
  for (let f = F0; f <= F1; f++) {
    const q = SH && SH.screen_quads && (SH.screen_quads[f] || SH.screen_quads[String(f)]);
    if (!q) { LG.length = 0; break; }
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), bw = (d(q[0], q[1]) + d(q[3], q[2])) / 2, bh = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
    LG.push(Math.log(Math.min(bw / 1920, bh / 1080, 1)));
  }
  for (let i = 1; i < LG.length; i++) LG[i] = Math.max(LG[i], LG[i - 1] + 1e-6);     // monotone (a held frame stays put)
  const frameOfLg = v => {                              // the (fractional) frame whose glass fills e^v of the frame
    if (!LG.length) return F1;
    if (v <= LG[0]) return F0;
    for (let i = 1; i < LG.length; i++) if (v <= LG[i]) return F0 + i - 1 + (v - LG[i - 1]) / (LG[i] - LG[i - 1]);
    return F1;
  };
  const target = t => {
    const lt = LG[0] * (1 - easeInOutSine(clamp((t - S) / (PUSH + PIN - S))));       // the target, on screen
    const e = t <= PUSH ? 0 : easeInOutCubic(clamp((t - PUSH) / PIN));              // the engine's pin
    return e >= .999 ? F1 : frameOfLg(lt / (1 - e));
  };
  let HIT = Infinity;                                   // once the approach reaches its last frame it stays there
  if (LG.length) for (let t = PUSH; t <= PUSH + PIN; t += 1 / 480) if (target(t) >= F1 - 1e-6) { HIT = t; break; }
  const openClock = t => (!LG.length ? F0 + (F1 - F0) * clamp((t - S) / (PUSH - S)) : t >= HIT ? F1 : target(t));

  Scene({
    id: 'a1', start: S, end: E, fadeIn: 0,
    build(root) {
      // Theo's hand: at rest on the desktop, off the icons
      HAND = pointer('shop', { rest: [S, 700, 430] });
      const c2 = M('hook_dblclick') + SECOND;
      op = winOpen(c2, { mode: 'max', lag: M('hook_open') - c2, blank: M('hook_bell') - M('hook_open') - .25, busy: M('hook_open') + .25 - c2 });
      D = desk({ pointer: HAND, state: deskState, app: [[S, null], [op.paint, APP]],
        map: s => { if (!('hover' in s)) s.hover = null; if (!('press' in s)) s.press = null; return s; } });
      // the hand sets off on the clock's marks and is on each button as the capture lights it (its hover)
      const hc = ADS.hoverT(APP, NM.first, M('hook_connect_click')), hd = Math.max(.6, hc - M('hook_connect_hand'));
      HAND.dblclick(M('hook_dblclick'), 'icon:barnaby', { d: M('hook_dblclick') - .15 - M('hook_icon_hand'), name: 'the Barnaby icon' })
        .busy(...op.busy)
        .to(hc, 'app:' + NM.first, { d: hd, name: 'Connect a system' })
        .click(M('hook_connect_click'), 'app:' + NM.first, { name: 'Connect a system' })
        .jump(CUT, 'app:' + NM.connect);                // across the cut: where his hand pressed the form's Connect

      const hk = (a, b) => t => +clamp((t - a) / (b - a)).toFixed(4);
      const holo = t => {
        const st = {
          build: hk(M('hook_holo_build'), M('hook_holo_built'))(t), buildSecs: +(M('hook_holo_built') - M('hook_holo_build')).toFixed(4),
          t: +(t - M('hook_holo_open')).toFixed(4), fx: 1, heardK: 0, sayK: 0,
          lit: +clamp(.96 * (t - M('hook_lit1')) / (M('hook_lit2') - M('hook_lit1')), 0, 6).toFixed(4),
          ready: hk(M('hook_lit6'), M('hook_lit6') + .4)(t), counts: hk(M('hook_count'), M('hook_count') + .4)(t), clock: '21:47' };
        if (ORIGIN) st.origin = ORIGIN;               // his bell sits where the card's working mark was
        return st;
      };
      run = seq(root, [
        // 1.1 the desk at night from black, the approach, the push through the glass
        { src: 'world/01_wide_night.png', at: S, bl: { id: 's1_open' }, blClock: openClock, blBlend: true, keepGrade: true,
          grade: t => `brightness(${up(t)})`, screen: { src: 'live/shop', state: D, k: up } },
        // 1.2 the whole screen: the icon, the open, the empty page, Connect a system, the form
        { src: 'live/shop', at: PUSH, pin: { d: PIN }, cam: [960, 540, 1] },
        // 1.3 the cut: the connecting card at work
        { src: 'live/shop', at: CUT, cam: [960, 540, 1] },
        // 1.4 his hologram, out of the card's working mark
        { src: 'comp/theo-handover', at: M('hook_holo_open'), cam: [960, 540, 1], open: { from: 'app:' + NM.mark, d: .55 }, state: holo },
      ], E, { scene: 1, desk: D });
      // the captions: line 1 over his hologram, centred low
      ADS.captions(S, E, () => ({ zone: 'low' }));
      this.D = D; this.P = HAND; this.APP = APP;
    },
    ready() {
      // the hologram's origin bell where the card's working mark is when the world opens (comp px = frame px at s=1)
      const p = D.point(M('hook_holo_open'), 'app:' + NM.mark);
      if (p) ORIGIN = [+p[0].toFixed(1), +p[1].toFixed(1)];
      else window.__errors.push('[a1] the card\'s working mark (app:plan_mark) is not in the window at hook_holo_open');
      if (APP.ok && !(APP.t0 <= M('hook_bell') + .05 && APP.t1 >= M('hook_holo_open') + .55))
        window.__errors.push(`[a1] track ${APP.set} covers ${APP.t0.toFixed(2)}-${APP.t1.toFixed(2)}, not hook_bell to the hologram's open`);
    },
    render(t) { run.render(t); },
  });
})();
