/* 3. Monday. Mon 23 Nov, 08:52 (v5: V5_PLAN decision 4 on FIX_PLAN section 1, proposal 3 direction B: one desk, one
 * screen). The time-lapse from the dark desk (daylight sweeps in, the mug match), the Monday desk, the push through the
 * glass: unchanged. Then the whole 2009 desktop at s=1: Theo's Jobs page, the pinned bell, Martin's arrow resting on the
 * jobs table; the clock turns 08:51 -> 08:52. His hand goes to the pinned bell (open_hand), the button glows, the click
 * ON its mark (open_click: the foley follows render.js clicks): the button takes its running frame, the busy ring, the
 * window grows into its SLOT beside Theo's page, light, blank ~0.3 s, then the app paints (track s3). All of that on
 * the whole screen, as v4 (the director: "until this, it is really nice").
 * v5: as the app paints, ONE eased move to the working frame (s=1.25, 1.0 s), settled before the first word, so every
 * talk beat plays where the composer and the reply are both readable. His hand reaches "Hold to talk" as the capture
 * hovers it (talk9 - 0.3); the press on talk9 ("Listening..." ~0.6 s before "Barnaby"), his words growing in grey in
 * the composer as he says them, the release on talk9_up, the bubble on bubble9; Barnaby's beat (the Thinking line) and
 * "Good morning, Martin." at his voice. The hand rests on the button; the second hold on talk11/talk11_up for his
 * question, the bubble (bubble11), Thinking, then the live line counting (ask_live) a beat before his world opens on
 * `walk` out of the live line's bell: Martin's drawing sheet (worlds2 martin-sheet), the whole sheet first; Barnaby
 * walks from the job board (08:53) to drawer 1 (08:54); on "Only Anika's" the one reframe to the back-office wing
 * (<= 1.5x) as the pads note pins in Theo's empty Reports space -> the 3D drawer insert (unchanged): one pair of pads.
 * Scene 4 comes back to the working frame. */
(function () {
  const C = CUES.scenes[2], S = C.start, E = C.end;
  // the sheet's framings: the wide (COMP.cams.wide; checked in ready()) and the back-office wing at 1.45, C4's
  // COMP.cams.backOffice moved 80 px left so the frame's right edge falls on the wall before the Stockroom and Back door
  // labels (at 800 it cut them to "Sto" and "Bac"): Shop & counter, Workshop, Back office and Reports whole, the pads
  // note 50 px inside the edge
  const WIDE = [960, 540, 1], BACK_OFFICE = [720, 652, 1.45];
  const T = { hand: M('open_hand'), open: M('open_click'), win: M('open_window'), paint: M('open_paint'), talk: M('talk9'),
    walk: M('walk'), pads: M('pads_callout'), shelf: M('shelf') };
  const LEAN = 1.0;                                     // the move to the working frame as the app paints (0.25 scale/s)
  let run, sw, sheet = null;
  Scene({
    id: '3', start: S, end: E, fadeIn: 0,
    build(root) {
      // the real app in his window: track s3 (the v5 capture, assets/realapp_v4/track/s3: the live words, the beats)
      const TR = appTrack('s3');
      const box = n => (TR.frames || []).some(f => f.boxes && f.boxes[n]);
      const BELL = box('bell') ? 'app:bell' : 'app:live';                 // the live line's bell (else the line)

      // ONE pointer: Martin's hand. It rests on the jobs table; on open_hand it sets off for the pinned bell and
      // presses ON open_click; then to "Hold to talk", arriving as the capture shows it hovered (0.3 s before the
      // press); held for "Barnaby, is it?" and again for his question on the clock's talk beats (talk<n>, talk<n>_up);
      // it rests there (scene 4 starts with it on the button)
      const P = pointer('shop', { rest: [S, 452, 540] });
      const op = winOpen(T.open, { mode: 'slot', lag: T.win - T.open, blank: T.paint - T.win - .25 });
      P.click(T.open, 'bell', { d: T.open - .15 - T.hand, name: 'bell' }).busy(...op.busy)
        .to(T.talk - .3, 'app:talk', { name: 'Hold to talk' })
        .talk(9)                                                            // "Barnaby, is it?" ("Right." is to himself)
        .talk(11);                                                          // "Can you tell me what's due tomorrow..."

      // ONE desk: the 2009 desktop as one state function (the glass in the room and every 2D shot); the taskbar clock
      // turns 08:52 just after the push lands, running at film speed
      const clock = B2.clock('08:52:00', M('clock') + .95);
      const D = desk({ pointer: P, app: t => (op.painted(t) ? TR : null),
        state: t => Object.assign({ preset: 'mon-desktop' }, clock(t), op.state(t)) });

      // Martin's sheet: Barnaby at the job board, then the walk to drawer 1 (arriving as the pads note pins; exactly
      // there, so its 08:54 stamp shows). His step's caption, in the app's words, while he stands at the job board;
      // none while he walks (it would cross the rooms' labels); the next step's at drawer 1. Every key continuous.
      const w0 = T.walk + .85, w1 = T.pads - .1, PR = () => sheet.COMP.presets;
      const sheetState = t => {
        const u = easeInOutSine(clamp((t - w0) / (w1 - w0))), at = t >= w1, roll = clamp((t - (w1 - .3)) / .3), kD = PR().pads.walk.k;
        const s = { clock: roll <= 0 ? '08:53' : roll >= 1 ? '08:54' : ['08:53', '08:54', +roll.toFixed(4)], upto: 0,
          focus: at ? 'office' : 'workshop', bell: 'walk', walk: { k: at ? kD : Math.max(.002, kD * u) },
          pads: +clamp((t - T.pads) / .55).toFixed(4) };
        // the job board's caption sits LEFT of his bell, in the shop's empty floor: on its default right side it rides
        // up over the stands' names as he sets off (COMP.problems, the scan's "his caption overlaps stand0..2")
        const ck = at ? clamp((t - w1) / .3) : 1 - clamp((t - w0) / .25);
        if (ck > 0) {
          s.caption = at ? PR().pads.caption : PR().monday.caption;
          if (at && PR().pads.captionSide) s.captionSide = PR().pads.captionSide;
          if (!at) s.captionSide = 'l';
          if (ck < 1) s.captionK = +ck.toFixed(4);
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
        // click on the pinned bell, the window opening in its slot; as the app paints, ONE move to the working frame,
        // settled before he speaks; held through both his lines, Barnaby's beats and the live line
        { src: 'live/shop', at: M('clock'), pin: { d: .8 }, cam: D.move(T.paint, 'whole', 'work', { d: LEAN }) },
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
      if (String(cams.wide) !== String(WIDE) || String(cams.backOffice) !== '800,652,1.45')
        window.__errors.push(`[s3] martin-sheet COMP.cams changed: wide ${cams.wide}, backOffice ${cams.backOffice} (BACK_OFFICE is derived from it)`);
      const ck = sheet.COMP.checkCam && sheet.COMP.checkCam(BACK_OFFICE);
      if (ck && ck.problems && ck.problems.length) window.__errors.push(`[s3] the back-office framing: ${ck.problems.join('; ')}`);
      // the track is the v5 capture: it covers the paint and the walk on this clock
      if (this.TR && this.TR.ok && !(this.TR.t0 <= T.paint + .05 && this.TR.t1 >= T.walk))
        window.__errors.push(`[s3] track s3 covers ${this.TR.t0.toFixed(2)}-${this.TR.t1.toFixed(2)}, not open_paint ${T.paint.toFixed(2)} to walk ${T.walk.toFixed(2)}: re-capture it on this clock`);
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
