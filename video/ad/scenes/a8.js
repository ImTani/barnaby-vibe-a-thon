/* The ad, 8. The Build (the centrepiece). Mon 23 Nov, dusk, 16:14-16:16 (video/ad/AD_PLAN.md beat 8 and the director's
 * cut set: line 29 out, Theo's "coming soon" page says it; line 33 cut to "Done. It only reads..."; the reassign out,
 * the Build ends on the Workload tab). The film's v5 scene 6 (video/v2/film/scenes/s6.js) is the reference for every
 * shot; one state for every 2D shot and every 3D glass (rules 1-15).
 *  - A cut, time passes: the dusk desk, the lamp on (06_medium_dusk, the operator's hand), its glass the live desk.
 *    "Okay, who's got too much on this week?" held on Hold to talk from the clock's talk beat (talk20: Listening, his
 *    words grey in the composer); on "got" the push through the glass onto the whole screen; he lets go (talk20_up),
 *    his bubble; his arrow crosses to Theo's page and clicks "Reports (coming soon!!)" (build_soon): Coming soon.
 *  - We stay on the screen: "I could write it, if you like." over Theo's unbuilt page, whole; on "With your say-so"
 *    one eased move to the working frame (s=1.25: his window whole, its left edge, Theo's columns); "I'll work on a
 *    copy...": on "copy" the live build plan in his
 *    window, its panel ticking on every film frame (the app's track), 19 of 19 (build_19).
 *  - His world opens out of the plan's working mark (build_world): Martin's sheet, the tracing paper over the plan
 *    (build_paper), the pencil inside Theo's dashed "Reports, planned 2011" outline at a hand's pace (tracing.strokes
 *    driven LINEARLY from build_read through build_room and build_gauges: the walls, a ring round his label, Workload,
 *    three empty gauges); one move into the outline as the pencil starts; it closes back into the same mark, in the
 *    frame we left (build_close).
 *  - The window: every check, 23 of 23 (build_23), "Wait for your yes"; "Done." the Build card (build_card), read whole
 *    in the working frame; "Shall I add it?" the column scrolls to its buttons (the track); "Mm-hmm. Add it." held on
 *    Hold to talk (talk25; a spoken yes does nothing); "That one needs your click, Martin...": the arrow rises
 *    (build_cursor), the camera eases in on the buttons, the hand hesitates over "Yes, add it" and clicks on "fussy"
 *    (click_build, the sync point; the music's silence before it).
 *  - Cut on the click to the whole desktop: Theo's page reloads (build_reload) into Reports, now the Workload tab
 *    (tab_change, the music's lift); on the lift one move in to Dev's row, 31.0 of 20 in red (build_dev), held: the
 *    Build ends there.
 * One clock (D6): 16:14 at the question, 16:16 at the click (the build's minute passes across his world, rule 13).
 * Captions for every line: over Theo's page beside his window, or over the window clear of the composer, the card and
 * its buttons when the camera is in close. Every time is a mark of video/ad/cues.json. */
(function () {
  const B = window.ADB, C = B.scene(8), S = C.start, E = C.end;
  const WIDE = [960, 540, 1];
  const CLIENT = [798, 60, 460, 578];                    // his client in its slot (look/shop-pc/os.js, logical px)
  const v = n => B.mk(CUES, 'v:' + n, true), ve = n => B.mk(CUES, 've:' + n, true);
  const T = {
    talk: M('talk20'), soon: sfxT('mouse_click', M('build_soon')), offer: M('build_offer'), tick1: M('build_tick1'), n19: M('build_19'),
    world: M('build_world'), paper: M('build_paper'), read: M('build_read'), room: M('build_room'), gauges: M('build_gauges'), close: M('build_close'),
    n23: M('build_23'), waiting: M('build_waiting'), card: M('build_card'), reads: M('build_reads'), shall: M('build_shall'),
    talk25: M('talk25'), cursor: M('build_cursor'), click: sfxT('mouse_click', M('click_build')), reload: M('build_reload'), tab: M('tab_change'), dev: M('build_dev'),
  };
  // the push through the glass: on "got" ("who's got too much..."), from the room that shows his line on the glass
  const words20 = (B.words()['20'] || []), at20 = CUES.voice.find(x => +x.ad_line === 20).t;
  const gotW = words20.find(w => w[0] === 'got'), PUSH = gotW ? +(at20 + gotW[1]).toFixed(3) : T.talk + 1.45, PIN = .8;
  // the build's wait (the run's 1:08) compressed across his world (rule 13): the app reads 0:04 as it opens and 1:06
  // as it closes, so the taskbar skips the same minute: 16:14 at the question, 16:16 at the click (D6)
  const SKIP = (66 - (T.world - T.offer)) - (T.close - T.world);
  const AT_CLICK = 16 * 3600 + 16 * 60 + 5;              // 16:16:05 on the click
  const clockAt = t => tick('00:00:00', AT_CLICK - (T.click - t) - (t < T.close ? SKIP : 0));
  // the pencil's strokes on the copy (martin-sheet tracing(): walls .16 + ring .12 = .28, the room's name .14, three
  // gauges .36; of .78): driven linearly from mark to mark, done a breath before the circle closes
  const READ = .28 / .78, WRITE = .42 / .78, DRAWN = T.close - .15;
  const lin = (t, a, b) => clamp((t - a) / (b - a));
  const r4 = x => +(+x).toFixed(4);
  function strokesAt(t) {
    if (t <= T.read) return 0;
    if (t < T.room) return READ * (t - T.read) / (T.room - T.read);
    if (t < T.gauges) return READ + (WRITE - READ) * (t - T.room) / (T.gauges - T.room);
    return WRITE + (1 - WRITE) * lin(t, T.gauges, DRAWN);
  }

  let run, caps, D;
  Scene({
    id: '8', start: S, end: E, fadeIn: 0,
    build(root) {
      /* ---- the real app in his window (F4's tracks on the ad's clock): the question, the page, the offer, the live build
       * plan (build); back from his world, every check, the card, the click, the receipt (build2) ---- */
      const R9 = B.track('build'), R10 = B.track('build2');
      const B10 = R10.ok && isFinite(R10.t0) ? Math.min(R10.t0, T.close) : T.close;
      const appOf = t => (t < B10 ? R9 : R10);

      /* ---- ONE pointer, ONE desk (the shop PC): every 2D shot and every glass in the scene ---- */
      const toLogical = (p, k) => [p[0] / k, p[1] / k];
      const appPt = (name, fb, pick, dx = 0, dy = 0) => t => {
        const p = D.point(t, 'app:' + name, pick);
        const q = p ? toLogical(p, D.scale()) : fb;
        return q ? [q[0] + dx, q[1] + dy] : null;
      };
      const TALK = [CLIENT[0] + 366 * CLIENT[2] / 460, CLIENT[1] + 535 * CLIENT[3] / 578];
      const talk = appPt('talk', TALK);
      const YES = [CLIENT[0] + 330, CLIENT[1] + 352];          // "Yes, add it", until the track has it
      const yes = (dx, dy) => appPt('primary', YES, [.4, .55], dx, dy);
      const ON_TALK = [TALK[0] + 8, TALK[1] + 5];              // his hand on "Hold to talk" (the press is .45 s in)
      const P = pointer('shop', { rest: [S, ON_TALK[0], ON_TALK[1]] });
      P.talk(20, ON_TALK)                                                                   // "Okay, who's got too much..."
        .click(T.soon, 'nav:reports', { name: 'Reports (coming soon!!)' })               // his answer is Theo's page
        .talk(25, talk)                                                                  // "Mm-hmm. Add it." (does nothing)
        .to(T.cursor + 1.0, yes(34, 30))                                                 // on "click": the arrow rises
        .to(T.cursor + 2.1, yes(14, 12))                                                 // and hesitates over the button
        .to(T.cursor + 3.2, yes(22, 8))
        .click(T.click, yes(6, 3), { name: 'Yes, add it' });                             // on "fussy"
      D = desk({ pointer: P, app: appOf,
        state: t => {
          const s = Object.assign({ preset: 'dusk-jobs' }, clockAt(t));
          // the click on Theo's "Reports (coming soon!!)": his page takes the focus (until he presses Hold to talk
          // again) and loads (IE's status bar)
          if (t >= T.soon && t < T.talk25) s.focus = 'browser';
          if (t >= T.soon) { const ld = clamp((t - T.soon - .05) / .4); if (ld > 0 && ld < 1) s.loading = +lerp(.1, 1, ld).toFixed(3); }
          if (t >= T.soon + .3) Object.assign(s, { page: 'reports', reports: 'soon' });
          // after "Yes, add it": Theo's page reloads (the app restarts his system) into Reports, the Workload tab
          if (t >= T.reload && t < T.tab) s.loading = +lerp(.08, .96, easeInOutSine(clamp((t - T.reload) / (T.tab - T.reload)))).toFixed(3);
          if (t >= T.tab) Object.assign(s, { page: 'reports', reports: 'built' });
          return s;
        } });

      /* ---- the screen's framings: the working frame (s=1.25, rule 7); the buttons for the click (<= 1.5) ---- */
      const capAt = t => { const a = D.appAt(t), info = a && (a.track || captureInfo(a.key)); return info && info.px && info.px[0] >= 1380 ? 1.5 : 1.33; };
      const byName = n => run.list.find(x => x.name === n);
      // an element of his window in an item's frame px: its visible part (inside the thread's column), at `pick` in it;
      // the circle's first radius the size of a mark (the app's bell)
      const BAR = ['talk', 'chip', 'theme', 'whatcan'];
      const boxOf = (t, name) => {
        const a = D.appAt(t); if (!a) return null;
        const get = n => (a.track ? a.track.box(n, t) : null);
        const b = get(name); if (!b) return null;
        const col = BAR.includes(name) ? null : get('column') || { x: 0, y: 0, w: 460, h: 462 };
        const x0 = Math.max(b.x, col ? col.x : -1e9), y0 = Math.max(b.y, col ? col.y : -1e9);
        const x1 = Math.min(b.x + b.w, col ? col.x + col.w : 1e9), y1 = Math.min(b.y + b.h, col ? col.y + col.h : 1e9);
        if (x1 - x0 < 8 || y1 - y0 < 8) return null;
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, css: (a.track && a.track.css) || [460, 578] };
      };
      const elemIn = (item, names) => t => {
        const it = byName(item), cl = D.rect(t, 'client'); if (!it || !cl) return null;
        for (const [n, pick] of names) {
          const b = boxOf(t, n); if (!b) continue;
          const [u, w] = pick || [.5, .5], kx = cl.w / b.css[0], ky = cl.h / b.css[1];
          const p = [cl.x + (b.x + b.w * u) * kx, cl.y + (b.y + b.h * w) * ky], r = placeAt(it, t);
          return [r.L + r.k * p[0], r.T + r.k * p[1], Math.min(r.k * Math.min(b.w * kx, b.h * ky) / 2, 34)];
        }
        return null;
      };
      const PLAN_OPEN = [['plan_mark'], ['plan', [.07, .08]], ['head', [.07, .3]], ['chip', [.06, .5]]];
      const PLAN_CLOSE = [['plan', [.07, .7]], ['plan_mark'], ['chip', [.06, .5]]];
      const FR = { on: 'desk:client', s: 1.25 };
      const DEV = 'desk:.sp[data-p="reports-built"] table.workload tr:nth-child(2)';     // Dev's row in the Workload table

      /* ---- Martin's sheet, on a copy ---- */
      const rollK = (t, a, d) => +easeInOutSine(clamp((t - a) / d)).toFixed(4);
      const ROLL = T.read + .6;                              // 16:14 -> 16:15 as the camera leaves the band
      const w1 = t => {
        const ck = clamp((t - ROLL) / .5);
        return { clock: ck <= 0 ? '16:14' : ck >= 1 ? '16:15' : ['16:14', '16:15', +ck.toFixed(3)], upto: 3, focus: null,
          pending: { row: 4, say: 'on a copy' }, tracing: { k: rollK(t, T.paper, .6), strokes: r4(strokesAt(t)) } };
      };
      // the camera: the wide as it opens and the paper slides on; one move into Theo's outline as the pencil starts
      const w1cam = camMove(T.read, WIDE, planCam(1000, 618, 1.6), { on: 'plan' });

      const DUSK = 'world/06_medium_dusk.png';
      run = seq(root, [
        // 8.0 a cut, time passes: the dusk desk, the lamp on; his question held, on the glass
        { src: DUSK, at: S, cam: WIDE },
        // 8.1 on "got": through the glass onto the whole screen: Theo's Jobs page and his window; the click on Reports
        // (coming soon!!): Coming soon, and "I could write it, if you like." over Theo's unbuilt page, whole; on "With
        // your say-so" one move to the working frame; on "copy" the live build plan, its panel ticking
        { name: 'plan', src: 'live/shop', at: PUSH, pin: { d: PIN }, cam: D.move(v(23) + .2, 'whole', 'card', { to: FR }) },
        // 8.2 his world, out of the plan's working mark: the copy, pencilled; closes back into it
        { src: 'comp/martin-sheet', at: T.world, open: { from: elemIn('plan', PLAN_OPEN), d: .6 }, close: { into: elemIn('checks', PLAN_CLOSE), d: .6 },
          state: w1, cam: w1cam },
        // 8.3 the frame we left: every check, 23 of 23, "Wait for your yes"; "Done." the Build card, read whole;
        // "Shall I add it?" the column scrolls; on "click" the arrow rises and the camera eases in on the buttons; the
        // hesitation; the click on "fussy"
        { name: 'checks', src: 'live/shop', at: T.close, cam: D.move(T.cursor, 'card', 'card', { from: FR, to: { on: 'app:primary', s: capAt(T.cursor), dy: 110 }, d: 1.4 }) },
        // 8.4 cut on the click: the whole desktop; Theo's page reloads into the Workload tab; on the lift one move in to
        // Dev's row (31.0 of 20, red), his window's receipt kept in frame; held to the end
        { name: 'added', src: 'live/shop', at: T.click, cam: D.move(T.tab + .35, 'whole', 'card', { to: { on: DEV, s: 1.25 } }) },
      ], E, { scene: 8, desk: D });
      caps = B.captions(root, { a: S, b: E, places: (ts) => places(ts), avoid: (t, c) => avoid(t, c) });
      this.run = run; this.D = D; this.P = P; this.caps = caps; this.R = { R9, R10 };
    },
    render(t) { run.render(t); caps.render(t); },
  });

  /* ---- the captions' places: over Theo's page, left of his window, while there's room; else over the window, clear
   * of the composer, the card and its buttons (the boxes of the app's track) ---- */
  const itemAt = t => { let it = null; for (const x of run.list) if (t >= (x.showAt != null ? x.showAt : x.at) - 1e-6 && t < x.end) it = x; return it; };
  const APP_BOXES = ['card', 'primary', 'secondary', 'talk', 'heard', 'plan', 'receipt'];
  function places(ts) {
    const its = ts.map(itemAt);
    if (its.some(it => it && it.src === 'live/shop')) {
      let L = 1920;
      ts.forEach((t, i) => { const it = its[i]; if (!it || it.src !== 'live/shop') return; const r = B.frameRect(it, D.rect(t, 'window'), t); if (r) L = Math.min(L, r.x); });
      const right = L - 28, maxW = Math.floor(right - 150 - 68), out = [];
      if (maxW >= 560) out.push({ zone: 'low', cx: Math.round((150 + right) / 2), maxW: Math.min(1200, maxW), _avoid: 'window' });
      return out.concat([{ zone: 'low', _avoid: 'boxes' }, { zone: 'mid', _avoid: 'boxes' }, { zone: 'top', _avoid: 'boxes' }]);
    }
    return [{ zone: 'low' }, { zone: 'mid' }, { zone: 'top' }];
  }
  function avoid(t, c) {
    const it = itemAt(t); if (!it || it.src !== 'live/shop') return [];
    if (c && c._avoid === 'window') return [B.frameRect(it, D.rect(t, 'window'), t)].filter(Boolean);
    return APP_BOXES.map(n => B.appRect(D, it, t, n)).filter(Boolean);
  }
})();
