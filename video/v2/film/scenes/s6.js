/* 6. A room Theo never built. Mon 23 Nov: the empty desk at 14:31, then dusk, 16:14-16:21 (v5: V5_PLAN and the
 * director's v4 review; FIX_PLAN section 3, proposal 5b L1 + B1; one state for every 2D shot and every 3D glass, rules
 * 1-15).
 *  - The lull: the empty afternoon desk (s5_afternoon's tail, his window on the glass), locked off; it dissolves on the
 *    same camera into s6_lamp_on's first frame (dusk, the lamp off); the chair creaks (he sits again); the lamp.
 *  - "Okay, who's got too much on this week?" held on Hold to talk from the clock's talk beat (talk28: Listening, his
 *    live words, the bubble as he lets go), on the glass.
 *  - The sticky note (Theo's "Reports coming soon"); back to the desk and the push through the glass onto the whole
 *    screen: Theo's Jobs page and his window; the arrow clicks "Reports (coming soon!!)" on "always": Coming soon.
 *  - v5 (the director: "why did we come out of the screen if there was nothing to showcase in the 3D world?"): we STAY
 *    ON THE SCREEN through lines 30-32. On "I could write it" one eased move to the working frame (s=1.25: his window,
 *    its left edge, Theo's columns); "You can do that?" held on Hold to talk (talk31); "With your say-so..."; on "copy"
 *    the live build plan in his window, the progress panel ticking on every film frame (r9).
 *  - His world opens out of the plan's working mark: Martin's sheet, tracing paper over the plan (not the band), the
 *    pencil inside Theo's dashed "Reports, planned 2011" outline at a hand's pace (tracing.strokes driven LINEARLY from
 *    build_read through build_write and build_gauges: the walls, a ring round his label, Workload, three empty gauges;
 *    the sheet eases each stroke); it closes back into the same mark, same framing: every check, 23 of 23, "Wait for your
 *    yes".
 *  - "Done." the Build card (r10) read whole in the working frame; his glasses; back to the frame we left; "Mm-hmm. Add
 *    it." held on Hold to talk (talk34; a spoken yes does nothing); the column scrolls at the film's frame rate (r10);
 *    "That one needs your click": the arrow rises, the camera eases in on the buttons, the hand hesitates over "Yes, add
 *    it" (kept exactly as v4) and clicks on "fussy" (the sync point).
 *  - Cut on the click to the whole desktop: "Added... with your click"; Theo's page reloads into Reports, the Workload
 *    table (the lift on the tab change, the second sync point); one move in to Dev's row, 31.0 of 20 in red.
 *  - His world out of the receipt, every beat on its own mark (v5: no pen before its mark, none at speed): the copy lifts
 *    away (room_lift), the room goes to ink (room_ink -> room_inked), NEW (room_new); then rule 19 for row 5 at a hand's
 *    pace (rev_e_pen .. rev_e_filed: the pen flies out and settles, the cloud, the note "Found by Synapse in 0.44 s", the
 *    stamp, held 2 s, filed into row 5 as the camera returns to the wide); the hours under the stands; "Good idea."; the
 *    assign card pinned in the workshop, his arrow clicks "Give him the key"; row 6 gets its FULL floor note (the lead's
 *    v5 call: rev_f_pen .. rev_f_filed, the cloud round the arch key, the note in the shop's floor), 4471 and 4472 slide
 *    to Priya as it holds; it closes back into his window: Theo's Jobs page, the two rows to Priya.
 *  - The v2 chair: the empty chair (x_chair_dusk, as v2 had it: no grade), then scene 7's x_chair_tuesday.
 * One clock (D6): 14:31 in the lull, 16:14 at the question, 16:16 at the click (the build's minute passes across his
 * first world, rule 13), 16:21 for the reassign (those five minutes pass across the cut into his second world).
 * Code detail stays in the real app (rule 23). The real app is the 24 fps tracks r9, r10, r11 (captured on the v5
 * clock: live words, the talk beat, Barnaby's beat, the progress panel and the scrolls on every film frame). */
(function () {
  const C = CUES.scenes[5], S = C.start, E = C.end;
  const WIDE = [960, 540, 1];
  const CLIENT = [798, 60, 460, 578];                    // his client in its slot (look/shop-pc/os.js, logical px)
  const T = {
    dis: M('lull_dissolve'), dusk: M('lull_dusk'), late: M('late'), lamp: M('lamp_on'),
    sticky: M('sticky'), soon: M('soon_tab'), tap: sfxT('mouse_click', M('soon_tap')),
    copy: M('build_copy'), world: M('build_world'), plan: M('build_plan'), read: M('build_read'), write: M('build_write'),
    gauges: M('build_gauges'), close: M('build_close'), tick6: M('tick6'),
    card: M('build_card'), glasses: M('glasses'), reads: M('build_reads'), cursor: M('build_cursor'),
    click: sfxT('mouse_click', M('click_build')), reload: M('reload'), tab: M('tab_change'),
    room: M('new_room'), lift: M('room_lift'), ink: M('room_ink'), inked: M('room_inked'), sticker: M('room_new'),
    hours: M('room_hours'), assign: M('build_assigncard'), aClick: sfxT('mouse_click', M('build_assignclick')),
    records: M('build_records'), jobs: M('build_jobsflip'), chair: M('s6_chair'),
  };
  // rule 19 on the clock (v5): each part from its own mark to the next, LINEAR (the sheet plays a hand's moves inside)
  const landingMarks = x => ({ pen: M(`rev_${x}_pen`), cloud: M(`rev_${x}_cloud`), note: M(`rev_${x}_note`), written: M(`rev_${x}_written`),
    stamp: M(`rev_${x}`), file: M(`rev_${x}_file`), filed: M(`rev_${x}_filed`) });
  const LE = landingMarks('e'), LF = landingMarks('f'), PUSH_E = M('rev_e_push');
  const MID = T.dis + (T.dusk - T.dis) / 2;              // the lull's dissolve, half way: the desk's clock is dusk's
  const AWAY = T.room + .7;                              // his world has covered the desktop (the circle is open): 16:21
  // the build's wait (the run's 1:08) compressed across his world (rule 13): the app reads 0:04 as it opens and 1:06
  // as it closes, so the taskbar skips the same minute: 16:14 at the question, 16:16 at the click (D6)
  const BUILD_SKIP = (66 - (T.world - T.copy)) - (T.close - T.world);
  // the pencil's strokes on the copy (martin-sheet tracing(): walls .16 + ring .12 = .28, the room's name .14, three
  // gauges .36; of .78): driven linearly from mark to mark, done a breath before the circle closes
  const READ = .28 / .78, WRITE = .42 / .78, DRAWN = T.close - .15;
  let run, rv = {};

  const lin = (t, a, b) => clamp((t - a) / (b - a));
  const r4 = x => +(+x).toFixed(4);
  /* a button pressed and let go (a pin's press, 0..1): a new value on every film frame (C5's scan: no steps) */
  function press(t, at) {
    const u = t - at;
    if (u <= -.06 || u >= .26) return 0;
    if (u < .02) return easeInOutSine((u + .06) / .08);
    if (u < .12) return 1 - .06 * (u - .02) / .1;
    return .94 * (1 - easeInOutSine((u - .12) / .14));
  }
  // in the state only while it moves (a press that ends in a held 0 just before its card goes reads as a step)
  const pr = (t, at) => { const p = press(t, at); return p > 0 ? r4(p) : undefined; };
  // the pencil's progress over the copy: read (walls, ring) -> write (the name) -> gauges, with no stop between
  function strokesAt(t) {
    if (t <= T.read) return 0;
    if (t < T.write) return READ * (t - T.read) / (T.write - T.read);
    if (t < T.gauges) return READ + (WRITE - READ) * (t - T.write) / (T.gauges - T.write);
    return WRITE + (1 - WRITE) * lin(t, T.gauges, DRAWN);
  }

  Scene({
    id: '6', start: S, end: E, fadeIn: 0,
    build(root) {
      /* ---- the real app in his window: r9 (the ask, the plan, the build), r10 (the card, the click), r11 (the reassign) ---- */
      const R9 = appTrack('r9'), R10 = appTrack('r10'), R11 = appTrack('r11');
      const B10 = R10.ok ? R10.t0 : T.tick6 + .45, B11 = R11.ok ? R11.t0 : T.assign;
      const appOf = t => (t < B10 ? R9 : t < B11 ? R10 : R11);

      /* ---- ONE pointer, ONE desk (the shop PC): every 2D shot and every glass in the scene ---- */
      // his hand rests on "Hold to talk" (the afternoon desk's), between lines and while Barnaby works
      const toLogical = (p, k) => [p[0] / k, p[1] / k];
      const appPt = (name, fb, pick, dx = 0, dy = 0) => t => {
        const p = D.point(t, 'app:' + name, pick);
        const q = p ? toLogical(p, D.scale()) : fb;
        return q ? [q[0] + dx, q[1] + dy] : null;
      };
      const TALK = [CLIENT[0] + 366 * CLIENT[2] / 460, CLIENT[1] + 535 * CLIENT[3] / 578];
      const talk = appPt('talk', TALK);
      const YES = [CLIENT[0] + 330, CLIENT[1] + 352];          // "Yes, add it" (r10), until the track has it
      const yes = (dx, dy) => appPt('primary', YES, [.4, .55], dx, dy);
      const P = pointer('shop', { rest: [S, TALK[0] + 30, TALK[1] + 14] });
      P.talk(28, talk)                                                                   // "Okay, who's got too much..."
        .click(T.tap, 'nav:reports', { name: 'Reports (coming soon!!)' })                // on "always": Coming soon
        .talk(31, talk)                                                                  // "You can do that?"
        .talk(34, talk)                                                                  // "Mm-hmm. Add it." (does nothing)
        .to(T.cursor + 1.0, yes(34, 30))                                                 // on "click": the arrow rises
        .to(T.cursor + 2.1, yes(14, 12))                                                 // and hesitates over the button
        .to(T.cursor + 3.2, yes(22, 8))
        .click(T.click, yes(6, 3), { name: 'Yes, add it' })                              // on "fussy"
        .talk(38, talk);                                                                 // "Good idea." (we're in his world)
      const clockAt = t => t < MID ? tick('14:31:40', t - S)
        : t < T.close ? tick('16:14:20', t - T.dusk)
        : t < AWAY ? tick('16:14:20', t - T.dusk + BUILD_SKIP)
        : tick('16:21:00', t - T.room);                    // D6: the reassign at 16:21 (the wait across his world)
      const D = desk({ pointer: P, app: appOf,
        state: t => {
          if (t < MID) return Object.assign({ preset: 'mon-afternoon-empty' }, clockAt(t));
          if (t >= AWAY) return Object.assign({ preset: 'dusk-jobs-after', reassign: +clamp((t - (T.jobs + .3 - .65)) / 1.3).toFixed(3) }, clockAt(t));
          const s = Object.assign({ preset: 'dusk-jobs' }, clockAt(t));
          // the click on Theo's "Reports (coming soon!!)": his page takes the focus and loads (IE's status bar)
          if (t >= T.tap && t < V(31)) s.focus = 'browser';
          if (t >= T.tap) { const ld = clamp((t - T.tap - .05) / .4); if (ld > 0 && ld < 1) s.loading = +lerp(.1, 1, ld).toFixed(3); }
          if (t >= T.tap + .3) Object.assign(s, { page: 'reports', reports: 'soon' });
          // after "Yes, add it": Theo's page reloads (the app restarts his system) into Reports, the Workload table
          if (t >= T.reload && t < T.tab) s.loading = +lerp(.08, .96, easeInOutSine(clamp((t - T.reload) / (T.tab - T.reload)))).toFixed(3);
          if (t >= T.tab) Object.assign(s, { page: 'reports', reports: 'built' });
          return s;
        } });

      /* ---- the screen's framings: the working frame (s=1.25, rule 7); the buttons for the click (<= 1.5) ---- */
      const capAt = t => { const a = D.appAt(t), info = a && (a.track || captureInfo(a.key)); return info && info.px && info.px[0] >= 1380 ? 1.5 : 1.33; };
      const byName = n => run.list.find(x => x.name === n);
      // an element of his window in an item's frame px: its visible part (inside the thread's column), at `pick` in it;
      // the circle's first radius the size of a mark (the app's bell)
      const BAR = ['talk', 'chip', 'theme', 'whatcan'];           // the app's top bar and composer, outside the column
      const boxOf = (t, name) => {
        const a = D.appAt(t); if (!a) return null;
        const nb = b => b && { x: b.left != null ? b.left : b.x, y: b.top != null ? b.top : b.y, w: b.width != null ? b.width : b.w, h: b.height != null ? b.height : b.h };
        const get = n => a.track ? a.track.box(n, t) : a.frame && a.frame.boxes ? nb(a.frame.boxes[n]) : null;
        const b = get(name); if (!b) return null;
        const col = BAR.includes(name) ? null : get('column') || { x: 0, y: 0, w: 460, h: 462 };     // the thread's column
        const x0 = Math.max(b.x, col ? col.x : -1e9), y0 = Math.max(b.y, col ? col.y : -1e9);
        const x1 = Math.min(b.x + b.w, col ? col.x + col.w : 1e9), y1 = Math.min(b.y + b.h, col ? col.y + col.h : 1e9);
        if (x1 - x0 < 8 || y1 - y0 < 8) return null;
        const info = a.track || captureInfo(a.key) || {};
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, css: info.css || [460, 578] };
      };
      const elemIn = (item, names) => t => {
        const it = byName(item), cl = D.rect(t, 'client'); if (!it || !cl) return null;
        for (const [n, pick] of names) {
          const b = boxOf(t, n); if (!b) continue;
          const [u, v] = pick || [.5, .5], kx = cl.w / b.css[0], ky = cl.h / b.css[1];
          const p = [cl.x + (b.x + b.w * u) * kx, cl.y + (b.y + b.h * v) * ky], r = placeAt(it, t);
          return [r.L + r.k * p[0], r.T + r.k * p[1], Math.min(r.k * Math.min(b.w * kx, b.h * ky) / 2, 34)];
        }
        return null;
      };
      // his world opens out of the plan's working mark (or the plan's visible top, or the top bar's working chip) and
      // closes back onto the plan (its working row: the plan's head has scrolled above the fold by then); the second opens
      // out of the receipt's mark ("Added to the shop's back office", at the top of the column on the cut) and closes into
      // r11's summary of the reassign (its hours, then his words)
      const PLAN_OPEN = [['plan_mark'], ['plan', [.07, .08]], ['head', [.07, .3]], ['chip', [.06, .5]]];
      const PLAN_CLOSE = [['plan', [.07, .7]], ['plan_mark'], ['chip', [.06, .5]]];
      const RECEIPT = [['receipt', [.07, .06]], ['sticker', [.06, .08]], ['say', [.04, .12]], ['card', [.07, .06]]];
      // the working frame for the build (s=1.25 on his client: the whole thread, the composer, his window's left edge
      // and Theo's columns; rule 7), and the click's framing (on the buttons, <= 1.5)
      const FR = { on: 'desk:client', s: 1.25 };
      const DEV = 'desk:.sp[data-p="reports-built"] table.workload tr:nth-child(2)';     // Dev's row in the Workload table

      /* ---- Martin's sheet: on a copy (W1), then in ink (W2) ---- */
      const rollK = (t, a, d) => +easeInOutSine(clamp((t - a) / d)).toFixed(4);
      const w1 = t => {
        const ck = clamp((t - (T.read + 1.1)) / .5);         // 16:14 -> 16:15 as the camera leaves the band
        return { clock: ck <= 0 ? '16:14' : ck >= 1 ? '16:15' : ['16:14', '16:15', +ck.toFixed(3)], upto: 3, focus: null,
          pending: { row: 4, say: 'on a copy' }, tracing: { k: rollK(t, T.plan, .6), strokes: r4(strokesAt(t)) } };
      };
      // W1's camera: the wide for the paper's slide, one move into Theo's outline as the pencil starts the ring round
      // his label
      const ring = T.read + (T.write - T.read) * (.16 / .28);
      const w1cam = camMove(ring, WIDE, planCam(1000, 618, 1.6), { on: 'plan' });
      const w2 = focus => t => {
        const filed5 = t >= LE.filed, filed6 = t >= LF.filed;
        const s = { clock: '16:21', upto: filed6 ? 5 : filed5 ? 4 : 3, focus,
          bell: focus === 'workshop' ? [8.2, 6.9] : [11.1, 2.1],
          // the copy lifts away, the room goes to ink, its NEW sticker: each on its own mark
          tracing: { k: 1, strokes: 1, lift: rollK(t, T.lift, T.ink - T.lift) },
          room: rollK(t, T.ink, T.inked - T.ink),
          sticker: +easeOutBack(clamp((t - T.sticker) / .3), 2.2).toFixed(4),
          hours: rollK(t, T.hours, .6) };
        // row 5 (rule 19), then row 6 with its full floor note (the lead's v5 call)
        const land = (row, L) => ({ row, pen: r4(lin(t, L.pen, L.cloud)), cloud: r4(lin(t, L.cloud, L.note)),
          note: r4(lin(t, L.note, L.written)), file: r4(lin(t, L.file, L.filed)) });
        if (t >= LE.pen && !filed5) s.landing = land(4, LE);
        else if (t >= LF.pen && !filed6) s.landing = land(5, LF);
        // the band's row for each stays up from its ask until the pen comes (as the sheet draws a landing's row): row 5
        // answered (his click on "Yes, add it" was on the screen); row 6 rising in with its card, its waiting words
        // fading on the click
        const k = clamp((t - T.assign) / .3);
        if (t < LE.pen) s.pending = { row: 4, yes: 1 };
        else if (k > 0 && t < LF.pen) s.pending = { row: 5, k: r4(k), yes: r4(clamp((t - T.aClick) / .3)) };
        // the reassign key: the plan's own card pinned in the workshop (rule 20), clicked; "Key given"
        if (k > 0) s.pins = [{ card: 'assign', at: 'workshop', k: r4(k), press: pr(t, T.aClick), done: r4(clamp((t - T.aClick - .15) / .25)) }];
        if (t >= T.aClick) {
          s.moment = 'synReassign';
          const fl = clamp((t - T.aClick - .05) / .7); if (fl > 0 && fl < 1) s.keys = { arch: { turn: 1, flash: r4(fl) } };
        }
        s.moves = rollK(t, T.records, .9);
        return s;
      };
      // W2's camera (rule 19): the wide as it opens, into the new room and its note on the push (one shot), back to the
      // wide as the note files into row 5 (the next shot: one move each, rule 8); the hours, the card, row 6 and the
      // tickets are all read in the wide
      const NEWROOM = planCam(996, 360, 1.5);
      const into = camMove(PUSH_E, WIDE, NEWROOM, { on: 'plan' }), back = camMove(LE.file, NEWROOM, WIDE, { on: 'plan' });
      const W2B = LE.file + back.d + .05;                  // the workshop's colour comes up once the camera is home
      const w2a = w2('reports'), w2b = w2('workshop');
      // Martin's arrow on his sheet (rule 10: the same 2009 arrow); it clicks the card's "Give him the key"
      const PL = pointer('plan', { rest: [T.room, 1640, 1010] });
      PL.click(T.aClick, () => rv.yesPlan || [1290, 676], { name: 'Give him the key' });
      const sheet = (at, o) => Object.assign({ src: 'comp/martin-sheet', at,
        build: (l, s) => { s.__pl = PL.draw(l); }, over: (t, l, lt, s) => s.__pl(t) }, o);

      const DUSK = 'world/06_medium_dusk.png', STICKY = 'world/x_sticky_dusk.png', GLASSES = 'world/x_glasses_dusk.png', CHAIR = 'world/x_chair_dusk.png';
      run = seq(root, [
        // 6.0 the lull: the empty afternoon desk, locked off, his window on the glass; the dissolve on the same camera to
        // s6_lamp_on's first frame (dusk, the lamp off), held; the chair; the lamp on its own mark (frame 25)
        { bl: { id: 's5_afternoon', from: 100 }, at: S, tripod: true, glassFromStill: true },
        { bl: { id: 's6_lamp_on' }, blClock: t => 13 + (t - T.late) * FILM_FPS, at: T.dis, fi: T.dusk - T.dis, keepFi: true, tripod: true, glassFromStill: true },
        // 6.2 Theo's sticky note on the bezel; back to the desk and through the glass onto the whole screen (rule 15)
        { src: STICKY, at: T.sticky, cam: hold(960, 540, 1.0) },
        { src: DUSK, at: T.soon - 1.1, cam: WIDE },
        // 6.3 the whole screen: Theo's Jobs page and his window; the click on Reports (coming soon!!): Coming soon.
        // v5: we stay on the screen: on "I could write it" one move to the working frame; "You can do that?" held on
        // Hold to talk; "With your say-so..."; on "copy" the live build plan, its panel ticking
        { name: 'plan', src: 'live/shop', at: T.soon - .8, pin: { d: .8 }, cam: D.move(V(30) + .3, 'whole', 'card', { to: FR }) },
        // 6.4 his world, out of the plan's working mark: the copy, pencilled; closes back into it
        { src: 'comp/martin-sheet', at: T.world, open: { from: elemIn('plan', PLAN_OPEN), d: .6 }, close: { into: elemIn('checks', PLAN_CLOSE), d: .6 },
          state: w1, cam: w1cam },
        // 6.5 the frame we left: every check, 23 of 23, "Wait for your yes"; "Done." the Build card, read whole
        { name: 'checks', src: 'live/shop', at: T.close, cam: D.cam('card', FR) },
        // 6.6 his glasses on job card 4478 ("...the way Theo's notes count them.")
        { src: GLASSES, at: T.glasses, cam: hold(960, 540, 1.0) },
        // 6.7 back to the frame we left (rule 6); "Shall I add it?" the column scrolls; on "click" the arrow rises and
        // the camera eases in on the buttons; the hesitation; the click on "fussy"
        { src: 'live/shop', at: T.reads, cam: D.move(T.cursor, 'card', 'card', { from: FR, to: { on: 'app:primary', s: capAt(T.cursor), dy: 110 }, d: 1.4 }) },
        // 6.8 cut on the click: the whole desktop; "Added... with your click"; Theo's page reloads into the Workload table;
        // on the lift one move in to Dev's row (31.0 of 20, red), his window's receipt kept in frame
        { name: 'added', src: 'live/shop', at: T.click, cam: D.move(T.tab + .35, 'whole', 'card', { to: { on: DEV, s: 1.25 } }) },
        // 6.9 his world out of the receipt: the paper lifts, the room in ink, NEW; row 5's landing, the push in to it ...
        sheet(T.room, { open: { from: elemIn('added', RECEIPT), d: .6 }, state: w2a, cam: into }),
        // ... the note files into row 5 as the camera returns to the wide ...
        sheet(LE.file, { state: w2a, cam: back }),
        // ... the workshop's colour up for the hours; "Good idea."; the assign card, clicked; row 6's floor note; the
        // tickets move; it closes back into his window
        sheet(W2B, { fi: .5, keepFi: true, close: { into: elemIn('jobs', RECEIPT), d: .6 }, state: w2b, cam: WIDE }),
        // 6.10 Theo's Jobs page: 4471 and 4472 to Priya; his window beside it
        { name: 'jobs', src: 'live/shop', at: T.jobs, cam: WIDE },
        // 6.11 the v2 chair: the empty chair, as v2 had it (no grade); scene 7 opens on x_chair_tuesday
        { src: CHAIR, at: T.chair, cam: hold(960, 540, 1.0) },
      ], E, { scene: 6, desk: D });
      this.D = D; this.P = P; this.PL = PL; this.R = { R9, R10, R11 };
    },
    ready() {
      // "Give him the key" on the plan's assign card (sheet px), for Martin's arrow
      const it = run.list.filter(x => x.src === 'comp/martin-sheet').pop(), w = it && it.s.win();
      if (!w || !w.COMP) return;
      w.COMP.render(it.state(T.aClick - .05));
      const d = w.document, btn = d.querySelector('.pin[data-card="assign"] .btn.yes'), st = d.getElementById('stage');
      if (!btn || !st) { window.__errors.push('[s6] no "Give him the key" on the plan\'s assign card'); return; }
      const b = btn.getBoundingClientRect(), sb = st.getBoundingClientRect(), sc = sb.width / 1920 || 1;
      rv.yesPlan = [+((b.left - sb.left) / sc + b.width * .45 / sc).toFixed(1), +((b.top - sb.top) / sc + b.height * .55 / sc).toFixed(1)];
    },
    render(t) { run.render(t); },
  });
})();
