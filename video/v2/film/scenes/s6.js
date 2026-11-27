/* 6. A room Theo never built. Mon 23 Nov: the empty desk at 14:31, then dusk, 16:14-16:21 (v4: FIX_PLAN section 3,
 * proposal 5b L1 + B1 with its three buy-backs; one state for every 2D shot and every 3D glass, rules 1-15).
 *  - The lull: the empty afternoon desk (s5_afternoon's tail, his window on the glass), locked off; it dissolves on the
 *    same camera into s6_lamp_on's first frame (dusk, the lamp off); the chair creaks (he sits again); the lamp.
 *  - "Okay, who's got too much on this week?" said holding Hold to talk (the glass: Listening, then his bubble).
 *  - The sticky note (Theo's "Reports coming soon"); back to the desk and the push through the glass onto the whole
 *    screen: Theo's Jobs page and his window; the arrow clicks "Reports (coming soon!!)" on "always": Coming soon.
 *  - "I could write it" / "You can do that?": the dusk desk, the slow push to the monitor (his hand back on Hold to
 *    talk on the glass); through the glass onto the whole screen; on "copy" one move to the working frame: the live
 *    build plan in his window, ticking at real speed (Make a copy; Theo's checks, 19 of 19).
 *  - His world opens out of the plan's working mark: Martin's sheet, tracing paper over the plan (not the band), the
 *    pencil inside Theo's dashed "Reports, planned 2011" outline (the walls, a ring round his label, Workload, three
 *    empty gauges); it closes back into the same mark, same framing: every check, 23 of 23; "Wait for your yes".
 *  - "Done." the Build card (R10) read whole in the working frame; his glasses; back to the frame we left; "Mm-hmm.
 *    Add it." held on Hold to talk (a spoken yes does nothing); "That one needs your click": the arrow rises, the
 *    camera eases in on the buttons, the hand hesitates over "Yes, add it" and clicks on "fussy" (the sync point).
 *  - Cut on the click to the whole desktop: "Added... with your click"; Theo's page reloads into Reports, the Workload
 *    table (the lift on the tab change, the second sync point); one move in to Dev's row, 31.0 of 20 in red.
 *  - His world out of the receipt: the sheet lifts, the room goes to ink, NEW; rule 19 for row 5 (cloud, the note
 *    "Found by Synapse in 0.44 s", the stamp, the note files into row 5 as the camera returns to the wide); the hours
 *    under the stands; "Good idea."; the assign card pinned in the workshop, his arrow clicks "Give him the key"; row 6
 *    writes straight into the band (the lead's call: no floor note in 2 s); 4471 and 4472 slide to Priya; it closes
 *    back into his window: Theo's Jobs page, the two rows to Priya.
 *  - The v2 chair: the empty chair (x_chair_dusk, as v2 had it: no grade), then scene 7's x_chair_tuesday.
 * One clock (D6): 14:31 in the lull, 16:14 at the question, 16:16 at the click (the build's minute passes across his
 * first world, rule 13), 16:21 for the reassign (those five minutes pass across the cut into his second world).
 * Code detail stays in the real app (rule 23): no file names, line counts or endpoints on Martin's sheet. The real app
 * is A2's 24 fps tracks R9, R10, R11; until they're on disk, v3's compact captures stand in (see SCAFFOLD). */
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
    room: M('new_room'), eCloud: M('rev_e_cloud'), eNote: M('rev_e_note'), ePush: M('rev_e_push'), e: M('rev_e'), eFile: M('rev_e_file'),
    hours: M('room_hours'), assign: M('build_assigncard'), aClick: sfxT('mouse_click', M('build_assignclick')),
    fCloud: M('rev_f_cloud'), f: M('rev_f'), fFile: M('rev_f_file'), records: M('build_records'), jobs: M('build_jobsflip'), chair: M('s6_chair'),
  };
  const MID = T.dis + (T.dusk - T.dis) / 2;              // the lull's dissolve, half way: the desk's clock is dusk's
  const AWAY = T.room + .7;                              // his world has covered the desktop (the circle is open): 16:21
  const FILE = .85;                                      // a note's flight into its row (file 0 -> 1)
  // the build's wait (the run's 1:08) compressed across his world (rule 13): the app reads 0:04 as it opens and 1:06
  // as it closes, so the taskbar skips the same minute: 16:14 at the question, 16:16 at the click (D6)
  const BUILD_SKIP = (66 - (T.world - T.copy)) - (T.close - T.world);
  // the pencil's strokes on the copy (look/worlds2 martin-sheet tracing(): walls .16 + ring .12 = .28, the room's name
  // .14, three gauges .36; of .78)
  const READ = .28 / .78, WRITE = .42 / .78;
  let run, rv = {};

  Scene({
    id: '6', start: S, end: E, fadeIn: 0,
    build(root) {
      /* ---- the real app in his window: A2's tracks, or v3's compact captures until they land (SCAFFOLD) ---- */
      const R9 = appTrack('r9'), R10 = appTrack('r10'), R11 = appTrack('r11');
      const v3 = (R, st) => appFrame(R, st, 'compact');
      const SCAFFOLD = [[S, 'R9', 'ask'], [V(29), 'R9', 'words'], [VE(31), 'R9', 'can_you'], [V(32), 'R9', 'say_so'], [T.copy, 'R9', 'copy'],
        [M('tick1'), 'R9', 'ticks_1'], [M('tick2'), 'R9', 'ticks_2'], [M('tick3'), 'R9', 'ticks_3'], [M('tick4'), 'R9', 'ticks_4'],
        [M('tick5'), 'R9', 'ticks_5'], [T.tick6, 'R9', 'ticks_6'], [T.tick6 + .45, 'R10', 'before'], [T.card, 'R10', 'open'],
        [V(35), 'R10', 'needs_click'], [T.cursor + 1.2, 'R10', 'needs_click_hover'], [T.click, 'R10', 'needs_click_pressed'],
        [T.click + .12, 'R10', 'resolved'], [T.click + .4, 'R10', 'added'], [T.assign, 'R11', 'open'], [T.aClick, 'R11', 'pressed'],
        [T.aClick + .15, 'R11', 'resolved'], [T.records, 'R11', 'record2_answered']].map(k => [k[0], v3(k[1], k[2])]).filter(k => k[1]);
      const scaffold = t => { let f = SCAFFOLD[0][1]; for (const k of SCAFFOLD) if (t >= k[0] - 1e-6) f = k[1]; return f; };
      const B10 = R10.ok ? R10.t0 : T.tick6 + .45, B11 = R11.ok ? R11.t0 : T.assign;
      const appOf = t => { const tr = t < B10 ? R9 : t < B11 ? R10 : R11; return tr.ok ? tr : scaffold(t); };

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
      const YES = [CLIENT[0] + 330, CLIENT[1] + 352];          // "Yes, add it" (R10 needs_click), until the track has it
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

      /* ---- the screen's framings: the working frame (s=1.25, rule 7); the buttons for the click (<= 1.5; 1.33 while
       * a 2x v3 capture stands in, so it's never upscaled) ---- */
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
      // his world opens out of the plan's working mark (or the plan, or the top bar's working chip) and closes back onto
      // the plan (its working row: the plan's head has scrolled above the fold by then); the receipt (its visible part)
      // and R11's summary of the reassign (its hours, then his words)
      const PLAN_OPEN = [['plan_mark'], ['plan', [.07, .08]], ['head', [.07, .3]], ['chip', [.06, .5]]];
      const PLAN_CLOSE = [['plan', [.07, .7]], ['plan_mark'], ['chip', [.06, .5]]];
      const RECEIPT = [['receipt', [.07, .3]], ['sticker', [.06, .08]], ['say', [.04, .12]], ['card', [.07, .06]]];
      // the working frame for the build (s=1.25 on his client: the whole thread, the composer, his window's left edge
      // and Theo's columns; rule 7), and the click's framing (on the buttons, <= 1.5)
      const FR = { on: 'desk:client', s: 1.25 };
      const DEV = 'desk:.sp[data-p="reports-built"] table.workload tr:nth-child(2)';     // Dev's row in the Workload table

      /* ---- Martin's sheet: on a copy (W1), then in ink (W2) ---- */
      const rollK = (t, a, d) => +easeInOutSine(clamp((t - a) / d)).toFixed(4);
      const w1 = t => {
        const s = rollK(t, T.read, 2.4) * READ + rollK(t, T.write, .85) * (WRITE - READ) + rollK(t, T.gauges, .7) * (1 - WRITE);
        const ck = clamp((t - (T.read + 1.1)) / .5);         // 16:14 -> 16:15 as the camera leaves the band
        return { clock: ck <= 0 ? '16:14' : ck >= 1 ? '16:15' : ['16:14', '16:15', +ck.toFixed(3)], upto: 3, focus: null,
          pending: { row: 4, say: 'on a copy' }, tracing: { k: rollK(t, T.plan, .6), strokes: +s.toFixed(4) } };
      };
      // W1's camera: the wide for the paper's slide, one move into Theo's outline on the ring round his label
      const ring = T.read + 2.4 * (.16 / .28);
      const w1cam = camMove(ring, WIDE, planCam(1000, 618, 1.6), { on: 'plan' });
      const w2 = focus => t => {
        const filed5 = t >= T.eFile + FILE, filed6 = t >= T.fFile + FILE;
        const s = { clock: '16:21', upto: filed6 ? 5 : filed5 ? 4 : 3, focus,
          bell: focus === 'workshop' ? [8.2, 6.9] : [11.1, 2.1],
          tracing: { k: 1, strokes: 1, lift: rollK(t, T.room + .05, .6) },
          room: +easeInOutSine(clamp((t - T.room - .15) / .45)).toFixed(4),
          sticker: +easeOutBack(clamp((t - T.room - .45) / .3), 2.2).toFixed(4),
          hours: rollK(t, T.hours, .6) };
        if (!filed5) s.landing = { row: 4, pen: rollK(t, T.room, T.eCloud - T.room), cloud: +clamp((t - T.eCloud) / (T.eNote - T.eCloud)).toFixed(4),
          note: +clamp((t - T.eNote) / (T.e - T.eNote)).toFixed(4), file: +clamp((t - T.eFile) / FILE).toFixed(4) };
        // the reassign key: the plan's own card pinned in the workshop (rule 20), clicked; "Key given"
        const k = clamp((t - T.assign) / .3);
        if (k > 0) s.pins = [{ card: 'assign', at: 'workshop', k: +k.toFixed(3), press: +pressAt(t, T.aClick).toFixed(3),
          done: +clamp((t - T.aClick - .15) / .25).toFixed(3) }];
        if (t >= T.aClick) {
          s.moment = 'synReassign';
          const fl = clamp((t - T.aClick - .05) / .7); if (fl > 0 && fl < 1) s.keys = { arch: { turn: 1, flash: +fl.toFixed(3) } };
        }
        // row 6 writes straight into the band (the lead: no floor note in the 2 s to the Jobs page)
        if (filed5 && !filed6 && t >= T.fCloud) {
          s.pending = { row: 5, k: +clamp((t - T.fCloud) / .3).toFixed(3), yes: +clamp((t - T.f) / .2).toFixed(3) };
          if (t >= T.fFile) s.landing = { row: 5, pen: 0, cloud: 0, note: 0, file: +clamp((t - T.fFile) / FILE).toFixed(4) };
        }
        s.moves = rollK(t, T.records, .9);
        return s;
      };
      // W2's camera (rule 19): the wide as it opens, into the new room and its note on the push, back to the wide as the
      // note files into row 5 (the hours, the card, row 6 and the tickets are all read in the wide)
      const NEWROOM = planCam(996, 360, 1.5);
      const into = camMove(T.ePush, WIDE, NEWROOM, { on: 'plan' }), back = camMove(T.eFile, NEWROOM, WIDE, { on: 'plan' });
      const w2cam = t => (t < T.eFile ? into(t) : back(t));
      w2cam.moves = into.moves.concat(back.moves);
      const W2B = back.moves[0].a + back.d + .05;          // the workshop's colour comes up once the camera is home
      // look/worlds2 martin-sheet's marks() appends the note it writes to #floor on every render and nothing removes it
      // (the filed note and every earlier render's stay up; reported to the lead): keep only this render's note
      const oneNote = (sh, st) => {
        const d = sh.win().document, ns = d.querySelectorAll('#floor .note'), L = st.landing;
        const keep = L && L.note > 0 && !(L.file > 0) ? 1 : 0;
        for (let i = 0; i < ns.length - keep; i++) ns[i].remove();
      };
      const w2a = w2('reports'), w2b = w2('workshop');
      // Martin's arrow on his sheet (rule 10: the same 2009 arrow); it clicks the card's "Give him the key"
      const PL = pointer('plan', { rest: [T.room, 1640, 1010] });
      PL.click(T.aClick, () => rv.yesPlan || [1290, 676], { name: 'Give him the key' });

      const DUSK = 'world/06_medium_dusk.png', STICKY = 'world/x_sticky_dusk.png', GLASSES = 'world/x_glasses_dusk.png', CHAIR = 'world/x_chair_dusk.png';
      run = seq(root, [
        // 6.0 the lull: the empty afternoon desk, locked off, his window on the glass; the dissolve on the same camera to
        // s6_lamp_on's first frame (dusk, the lamp off), held; the chair; the lamp on its own mark (frame 25)
        { bl: { id: 's5_afternoon', from: 100 }, at: S, tripod: true, glassFromStill: true },
        { bl: { id: 's6_lamp_on' }, blClock: t => 13 + (t - T.late) * FILM_FPS, at: T.dis, fi: T.dusk - T.dis, keepFi: true, tripod: true, glassFromStill: true },
        // 6.2 Theo's sticky note on the bezel; back to the desk and through the glass onto the whole screen (rule 15)
        { src: STICKY, at: T.sticky, cam: hold(960, 540, 1.0) },
        { src: DUSK, at: T.soon - 1.1, cam: WIDE },
        // 6.3 the whole screen: Theo's Jobs page and his window; the click on Reports (coming soon!!): Coming soon
        { src: 'live/shop', at: T.soon - .8, pin: { d: .8 }, cam: WIDE },
        // 6.4 "I could write it, if you like." the dusk desk, the slow push to the monitor
        { src: DUSK, at: V(30), cam: move(V(30) + .3, VE(31) - V(30) - .2, WIDE, [858, 624, 1.6], 0) },
        // 6.5 through the glass; on "copy" one move to the working frame: the live build plan, ticking
        { name: 'plan', src: 'live/shop', at: VE(31) + .2, pin: { d: .8 }, cam: D.move(T.copy + .1, 'whole', 'card', { to: FR }) },
        // 6.6 his world, out of the plan's working mark: the copy, pencilled; closes back into it
        { src: 'comp/martin-sheet', at: T.world, open: { from: elemIn('plan', PLAN_OPEN), d: .6 }, close: { into: elemIn('checks', PLAN_CLOSE), d: .6 },
          state: w1, cam: w1cam },
        // 6.7 the frame we left: every check, 23 of 23, "Wait for your yes"; "Done." the Build card, read whole
        { name: 'checks', src: 'live/shop', at: T.close, cam: D.cam('card', FR) },
        // 6.8 his glasses on job card 4478 ("...the way Theo's notes count them.")
        { src: GLASSES, at: T.glasses, cam: hold(960, 540, 1.0) },
        // 6.9 back to the frame we left (rule 6); on "click" the arrow rises and the camera eases in on the buttons; the
        // hesitation; the click on "fussy"
        { src: 'live/shop', at: T.reads, cam: D.move(T.cursor, 'card', 'card', { from: FR, to: { on: 'app:primary', s: capAt(T.cursor), dy: 110 }, d: 1.4 }) },
        // 6.10 cut on the click: the whole desktop; "Added... with your click"; Theo's page reloads into the Workload table;
        // on the lift one move in to Dev's row (31.0 of 20, red), his window's receipt kept in frame
        { name: 'added', src: 'live/shop', at: T.click, cam: D.move(T.tab + .35, 'whole', 'card', { to: { on: DEV, s: 1.25 } }) },
        // 6.11 his world out of the receipt: the paper lifts, the room in ink, NEW; row 5 (rule 19); the hours ...
        { src: 'comp/martin-sheet', at: T.room, open: { from: elemIn('added', RECEIPT), d: .6 }, state: w2a, cam: w2cam,
          build: l => { rv.pl1 = PL.draw(l); }, over: (t, l, lt, sh) => { oneNote(sh, w2a(t)); rv.pl1(t); } },
        // ... the workshop's colour up for the hours; "Good idea."; the assign card, clicked; row 6; the tickets move;
        // it closes back into his window
        { src: 'comp/martin-sheet', at: W2B, fi: .5, keepFi: true, close: { into: elemIn('jobs', RECEIPT), d: .6 }, state: w2b, cam: WIDE,
          build: l => { rv.pl2 = PL.draw(l); }, over: (t, l, lt, sh) => { oneNote(sh, w2b(t)); rv.pl2(t); } },
        // 6.12 Theo's Jobs page: 4471 and 4472 to Priya; his window beside it
        { name: 'jobs', src: 'live/shop', at: T.jobs, cam: WIDE },
        // 6.13 the v2 chair: the empty chair, as v2 had it (no grade); scene 7 opens on x_chair_tuesday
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
