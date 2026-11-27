/* 3. Monday. Mon 23 Nov, 08:52 (v4: FIX_PLAN section 1, proposal 3 direction B: one desk, one screen).
 * The time-lapse from the dark desk (daylight sweeps in, the mug match), the Monday desk, the push through the glass:
 * unchanged from v3. Then the whole 2009 desktop at s=1: Theo's Jobs page, the pinned bell, Martin's arrow resting on
 * the jobs table; the clock turns 08:51 -> 08:52. On "Right." his hand goes to the pinned bell (open_hand), the button
 * glows, the click (open_click): the button takes its running frame, the busy ring, the window grows into its SLOT
 * beside Theo's page, light, blank ~0.3 s, then the app paints (track s3). He holds "Hold to talk" for "Barnaby, is
 * it?" (rule 11): the listening bars live, his bubble lands as he lets go (ask_hi). "Good morning, Martin." lands whole
 * as the camera eases to the working frame (martin_world, s=1.25). He holds the button again for his question; his
 * bubble lands (ask_bubble); the live line counts (ask_live). On `walk` his world opens out of the live line's bell:
 * Martin's drawing sheet (worlds2 martin-sheet), the whole sheet first; Barnaby walks from the job board (08:53) to
 * drawer 1 (08:54); on "Only Anika's" the one reframe to the back-office wing (<= 1.5x) as the pads note pins in
 * Theo's empty Reports space -> the 3D drawer insert (unchanged): one pair of pads. "One left" is already clear: nothing
 * added. Scene 4 comes back to the working frame. */
(function () {
  const C = CUES.scenes[2], S = C.start, E = C.end;
  // the sheet's framings (look/worlds2/comps/lib/martin-sheet.js COMP.cams; checked in ready())
  const WIDE = [960, 540, 1], BACK_OFFICE = [800, 652, 1.45];
  const T = { open: M('open_click'), paint: M('open_paint'), greet: M('martin_world'), walk: M('walk'), pads: M('pads_callout'), shelf: M('shelf') };
  let run, sw, sheet = null;
  Scene({
    id: '3', start: S, end: E, fadeIn: 0,
    build(root) {
      // the real app in his window: track s3 (A2's capture, assets/realapp_v4/track/s3)
      const TR = appTrack('s3');
      const box = n => (TR.frames || []).some(f => f.boxes && f.boxes[n]);
      const BELL = box('bell') ? 'app:bell' : 'app:live';                 // the live line's bell (else the line)

      // ONE pointer: Martin's hand. It rests on the jobs table; on "Right." it sets off for the pinned bell (open_hand),
      // clicks (open_click); then to "Hold to talk", held for "Barnaby, is it?" and again for his question, and it
      // rests there (scene 4 starts with it on the button)
      const P = pointer('shop', { rest: [S, 452, 540] });
      const op = winOpen(T.open, { mode: 'slot', lag: M('open_window') - T.open, blank: T.paint - M('open_window') - .25 });
      // the bell's press 0.03 s ahead of its foley (open_click; the lint allows 0.08) so that a human hand (free 0.24 s
      // after the press, a trip >= 0.6 s, settled 0.15 s before the next press) reaches "Hold to talk" within 0.1 s of
      // the track's own press (ask_app, on "Barnaby"). The clock leaves 0.86 s between the two: see the B2 report.
      const bell = T.open - .03, talk1 = Math.max(M('ask_app'), bell + .24 + .6 + .15 + .005);
      P.click(bell, 'bell', { d: bell - .15 - M('open_hand'), name: 'bell' }).busy(...op.busy)
        .hold(talk1, VE(9), 'app:talk', { name: 'talk' })
        .talk(11);

      // ONE desk: the 2009 desktop as one state function (the glass in the room and every 2D shot); the taskbar clock
      // turns 08:52 just after the push lands (as v3), running at film speed
      const clock = B2.clock('08:52:00', M('clock') + .95);
      const D = desk({ pointer: P, app: t => (op.painted(t) ? TR : null),
        state: t => Object.assign({ preset: 'mon-desktop' }, clock(t), op.state(t)) });

      // Martin's sheet: Barnaby at the job board, then the walk to drawer 1 (arriving as the pads note pins; exactly
      // there, so its 08:54 stamp shows). His step's caption, in the app's words, while he stands at the job board;
      // none while he walks (it would cross the rooms' labels); the next step's at drawer 1.
      const w0 = T.walk + .85, w1 = T.pads - .1, PR = () => sheet.COMP.presets;
      const sheetState = t => {
        const u = easeInOutSine(clamp((t - w0) / (w1 - w0))), at = t >= w1, roll = clamp((t - (w1 - .3)) / .3), kD = PR().pads.walk.k;
        const s = { clock: roll <= 0 ? '08:53' : roll >= 1 ? '08:54' : ['08:53', '08:54', +roll.toFixed(3)], upto: 0,
          focus: at ? 'office' : 'workshop', bell: 'walk', walk: { k: at ? kD : Math.max(.002, kD * u) },
          pads: +clamp((t - T.pads) / .55).toFixed(3) };
        const ck = at ? clamp((t - w1) / .3) : 1 - clamp((t - w0) / .25);
        if (ck > 0) {
          s.caption = at ? PR().pads.caption : PR().monday.caption;
          if (at && PR().pads.captionSide) s.captionSide = PR().pads.captionSide;
          if (ck < 1) s.captionK = +ck.toFixed(3);
        }
        return s;
      };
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
        // 3.3 the push through the glass (the Monday desk's glass shows this desk) onto the whole desktop, held: the
        // click on the pinned bell, the window opening in its slot, "Barnaby, is it?"; then ONE move to the working
        // frame on "Good morning, Martin."; held through his question and the live line
        { src: 'live/shop', at: M('clock'), pin: { d: .8 }, cam: D.move(T.greet, 'whole', 'work') },
        // 3.4 his world opens out of the live line's bell: the whole sheet; on "Only Anika's" one reframe to the
        // back-office wing as the pads note pins (Shop and Workshop labels in frame)
        { src: 'comp/martin-sheet', at: T.walk, open: { from: BELL, d: .7 }, state: sheetState,
          cam: camMove(T.pads - .3, WIDE, BACK_OFFICE, { on: 'plan' }) },
        // 3.5 the drawer: one pair of pads (Blender s3_shelf), unchanged
        { src: 'world/x_shelf_monday.png', at: T.shelf, cam: hold(680, 400, 1.18) },
      ]), E, { scene: 3, desk: D });
      this.D = D; this.P = P; this.TR = TR;
      sw = sweep(root, { angle: 100, color: 'rgba(255,240,214,.6)' });
    },
    ready() {
      sheet = run.list.find(it => it.src === 'comp/martin-sheet').s.win();
      const cams = sheet.COMP.cams;
      if (String(cams.wide) !== String(WIDE) || String(cams.backOffice) !== String(BACK_OFFICE))
        window.__errors.push(`[s3] martin-sheet COMP.cams changed: wide ${cams.wide}, backOffice ${cams.backOffice}`);
    },
    render(t) { run.render(t); if (!run.list[1].bl && run.list[1].src === 'world/04_medium_monday.png' && run.list[1].keepFi) sw.render(t, S + .2, S + 2.6, .9); },     // Blender's time-lapse bakes its own light
  });
})();

/* Shared by scenes 3 and 4, on window.B2.
 * B2.clock(hms, at): the desk's clock (as the page's PC.tick, but running before its anchor too): at film time `at` it
 * reads hms; it runs at film speed both ways, so a held shot never jumps. -> t => {time, secs}. */
window.B2 = window.B2 || {};
B2.clock = function (hms, at) {
  const [h, m, s] = hms.split(':').map(Number), base = h * 3600 + m * 60 + (s || 0);
  return t => { const T = Math.floor(base + (t - at) + 1e-6), d = ((T % 86400) + 86400) % 86400;
    return { time: `${String(Math.floor(d / 3600)).padStart(2, '0')}:${String(Math.floor(d / 60) % 60).padStart(2, '0')}`, secs: d % 60 }; };
};
