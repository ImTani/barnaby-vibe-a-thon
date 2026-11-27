/* The ad, 7. Compose. Mon 23 Nov 14:20, and a cafe (video/ad/AD_PLAN.md beat 7 and the director's cut set; the film's
 * v5 scene 5, video/v2/film/scenes/s5.js, is the reference for every shot; the grammar of .demo/review/v3_fix/FIX_PLAN.md
 * section 1 and the director's v4 review).
 *  - A cut, time passes: the afternoon desk (s5_afternoon, the sun's shaft sliding across it; locked off, its glass the
 *    live desk at 14:20, his window in its slot). Sofia's bike comes off its stand (the clunk); his hand reaches for
 *    "Hold to talk" and presses it on the clock's talk beat (talk12: "Listening...", ~0.7 s, then his words grey in the
 *    composer); on the press the push through the glass onto the whole screen. "Barnaby, Sofia's bike's done.", let go
 *    on talk12_up: his bubble; Barnaby's Thinking line (its timer on the run's clock).
 *  - His world opens out of that line's bell: Martin's drawing sheet, whole (14:20; Ordering parts and the two
 *    keys already on the record: they were given across the cut). Three hand-backs as a quick montage on the score's
 *    grid (laps in quarters, eighths, triplets: lap<n>_<k>): each lap leaves its text at the phone and its ticket at
 *    READY, the trail wearing darker; a ring at the stand on each clunk ("Kwame's.", "And Jana's."). On Kwame's clunk
 *    one eased move into the workshop wing, held to the cut.
 *  - "three": the READY tickets glow; "four", "steps", "each", "time": the four stations light, one per word
 *    (compose_station1..4, continuously). "Shall I make it one?": the shortcut card pins in the counter's floor
 *    (compose_card); his arrow, parked on the shop's empty floor, sets off on "Can" and clicks "Yes, make it" at the end
 *    of "you?" (compose_click); the card's live line (compose_live).
 *  - The honest time-lapse (rule 13; compose_lapse, the timelapse swell): the card's timer runs fast, eased, and lands
 *    0:43, 0:44, 0:45 a second apart at real speed, 0:45 on compose_made; Synapse's pen flies out of the band to the
 *    passage's counter end (compose_pen -> compose_taut), runs it to the stand end as the loop is pulled taut
 *    (beats.passage_run), the stations slide on as beads, and it letters "Hand back a bike" there (compose_letter,
 *    beats.lettering): Synapse's hand-drawn note; then the pen flies home to the band. Made: the card folds away.
 *  - Tom's clunk at Dev's stand: Barnaby crosses to it; "Tom's Brompton."; the one step along the passage with the
 *    dashes rippling (compose_tom_step), his text at the phone and his ticket at READY as the step lands.
 *  - The proof in the world, the product out of frame: a cut to Tom's phone on a cafe table (F3's insert,
 *    video/ad/world/out/cafe_phone: its screen wakes on frame 25 = compose_phone, the shortcut's own text readable from
 *    frame 31), "Tom's been texted, and it's marked ready." over it; held to the cut.
 * Captions for every line (ADB.captions): over Theo's page beside his window on the screen, low on the sheet and the
 * cafe, clear of the composer and the cards. Every time is a mark of video/ad/cues.json; every figure from the run. */
(function () {
  const B = window.ADB, C = B.scene(7), S = C.start, E = C.end;
  const BEAT = CUES.beats || {};
  // the workshop wing (COMP.cams.wing moved 50 px right: no key cloud on the front door here, so the frame takes the
  // stockroom's and the back door's labels whole on the right and keeps the texts at the phone clear on the left)
  const WIDE = [960, 540, 1], WING = [850, 700, 1.36];
  const REST = [560, 875];                  // his hand parked on the shop's empty floor: off text, the walk, the keys, the bikes
  const CLIENT = [798, 60, 460, 578];       // his client in its slot (look/shop-pc/os.js, logical px)
  const TALK = [CLIENT[0] + 366 * CLIENT[2] / 460, CLIENT[1] + 535 * CLIENT[3] / 578];
  const RUN = window.SYNAPSE_RUN, HB = RUN.handbacks, TOMJ = RUN.composed.job, SECS = Math.floor(window.FILM_RUN.compose.seconds);
  const GEO = {                             // filled from the live sheet in ready() (the stand-ins are its v4 values)
    loop0: [1008, 846], stops: [.0410, .4710, .5263, .7406], ravi: [1008, 856], dev: [816, 856], ready: [738, 752], yesS: [492, 524],
  };

  // ---- the clock (cues.json marks only) ----
  const PRESS = M('talk12'), PUSH = PRESS + .1, PIN = .8;            // the push through the glass starts on his press
  const W0 = M('bubble12') + .35, OPEN = .6;                         // his world out of the Thinking line's bell
  const SC = M('compose_card'), cs = sfxT('mouse_click', M('compose_click'));
  const LIVE0 = M('compose_live'), LAPSE = M('compose_lapse'), MADE = M('compose_made');
  const PEN0 = M('compose_pen'), TAUT0 = M('compose_taut'), TAUT = BEAT.passage_run || 1.5;
  const LETTER0 = M('compose_letter'), LETTER = BEAT.lettering || .6;
  const BEADS0 = TAUT0 + TAUT - .3, BEADS = 1.0;      // the stations slide on as beads as the passage settles
  const HOME0 = LETTER0 + LETTER + .25, HOME = .9;     // the pen flies home from the passage once it has lettered it
  const STEP = M('compose_tom_step'), STEP_D = 1.0, CAFE = M('compose_cafe'), PHONE = M('compose_phone');
  const LAPS = [1, 2, 3].map(n => {
    const stops = [1, 2, 3, 4].map(k => M(`lap${n}_${k}`)), dt = stops[1] - stops[0];
    return { n, job: HB[n - 1].job, w: M(`compose_walk${n}`), stops, dt, back: stops[3] + dt };
  });
  LAPS.forEach((L, i) => { const nx = LAPS[i + 1]; if (nx && nx.w - L.back < .3) L.back = nx.w; });
  const CLUNKS = [[M('compose_clunk2'), 'ravi'], [M('compose_clunk3'), 'ravi'], [M('compose_clunk4'), 'dev']];
  const INTO = CLUNKS[0][0];                // Kwame's clunk: into the workshop wing
  const STATIONS = [1, 2, 3, 4].map(k => M('compose_station' + k));

  // ---- helpers (the film's s5, unchanged in kind) ----
  const r4 = x => +(+x).toFixed(4);
  const lin = (t, a, b) => clamp((t - a) / (b - a));
  const easeInv = y => (y <= 0 ? 0 : y >= 1 ? 1 : y < .5 ? Math.cbrt(y / 4) : 1 - Math.cbrt(2 * (1 - y)) / 2);   // the sheet's ease, inverted
  const watch = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
  function press(t, at) {                   // a button pressed and let go: a new value on every film frame
    const u = t - at;
    if (u <= -.06 || u >= .26) return 0;
    if (u < .02) return easeInOutSine((u + .06) / .08);
    if (u < .12) return 1 - .06 * (u - .02) / .1;
    return .94 * (1 - easeInOutSine((u - .12) / .14));
  }
  const pr = (t, at) => { const p = press(t, at); return p > 0 ? r4(p) : undefined; };
  // the live timer (rule 13): film seconds from the live line to the lapse; then fast, eased, so that 0:43, 0:44, 0:45
  // land a second apart at real speed, 0:45 on `made`
  function timer(t) {
    const r0 = LAPSE - LIVE0, fast = MADE - 2 - LAPSE, X = (SECS - 2) - r0 - fast;
    if (t < LAPSE) return Math.max(0, t - LIVE0);
    if (t < MADE - 2) return r0 + (t - LAPSE) + X * easeInOutSine((t - LAPSE) / fast);
    return Math.min(SECS, SECS - (MADE - t));
  }
  function lapU(L, t) {                     // one hand-back: from the stand to each station on its step, and back
    const pts = [[L.w, 0]].concat(L.stops.map((s, i) => [s, GEO.stops[i]]), [[L.back, 1]]);
    if (t <= pts[0][0]) return 0;
    for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], easeInOutSine((t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])));
    return 1;
  }
  function lapNow(t) {                      // [the sheet's lap value 0..3, lapping now]
    let v = 0;
    for (const L of LAPS) { if (t < L.w) break; if (t >= L.back) { v = L.n; continue; } return [L.n - 1 + easeInv(lapU(L, t)), true]; }
    return [v, false];
  }
  function stationsLit(t) {                 // station k lights from its word to the next word (the last over the same span)
    const P = STATIONS.concat([STATIONS[3] + (STATIONS[3] - STATIONS[2])]);
    if (t <= P[0]) return 0;
    for (let i = 1; i < P.length; i++) if (t < P[i]) return i - 1 + (t - P[i - 1]) / (P[i] - P[i - 1]);
    return 4;
  }

  /* ---- Martin's sheet at t (martin-sheet.html's state) ---- */
  function plan(t) {
    // the record: Theo's drawing, Ordering parts (Unlock) and the two keys for texting and marking ready (given across
    // the cut: the hand-backs need them); the shortcut is asked, answered and drawn here
    const s = { clock: '14:20', focus: 'workshop', rail: 1, counter: 1, upto: 2 };
    const kS = clamp((t - (SC - .1)) / .32);
    // Synapse's pen (rule 19, the shortcut's part of it): out of the band to the passage's counter end, along it as the
    // loop pulls taut, "Hand back a bike" lettered at its stand end; then home to the band (no note: the row is filed
    // across the cut, before the Build)
    if (t >= PEN0 && t < HOME0 + HOME) s.landing = { row: 3, pen: r4(t < HOME0 ? lin(t, PEN0, TAUT0) : 1 - lin(t, HOME0, HOME0 + HOME)), cloud: 0, note: 0, file: 0 };
    else if (t >= SC - .1) s.pending = { row: 3, k: r4(kS), yes: r4(clamp((t - cs) / .3)) };
    if (t >= MADE) s.moment = 'synCompose';
    // the ask, pinned in the counter's floor; its live line and the honest timer; it folds away once made
    const outS = clamp((t - MADE - .05) / .35);
    if (t >= SC - .1 && outS < 1) {
      const live = t < LIVE0 ? null : t < MADE ? ['Joining the steps into one', watch(timer(t))] : ['Joined the steps into one', `in ${SECS}s`];
      s.pins = [{ card: 'shortcut', at: 'counter', compact: true, k: r4(kS), press: pr(t, cs), done: r4(clamp((t - cs - .14) / .16)), stamp: '14:20', live, out: r4(outS) }];
    }
    // the hand-backs: each leaves its text at the phone and its ticket at READY; Tom's as his one step lands
    const [lap, lapping] = lapNow(t), ready = {}, bubbles = {};
    s.lap = r4(lap);
    for (const L of LAPS) { bubbles[L.job] = r4(clamp((t - L.stops[2]) / .3)); ready[L.job] = r4(clamp((t - L.stops[3] + .05) / Math.min(.5, .9 * L.dt))); }
    bubbles[TOMJ] = r4(clamp((t - (STEP + .5 * STEP_D)) / .3)); ready[TOMJ] = r4(clamp((t - (STEP + .62 * STEP_D)) / .35));
    s.ready = ready; s.bubbles = bubbles;
    // "...the same four steps each time": the stations light one per word; they slide onto the passage as its beads
    const beads = lin(t, BEADS0, BEADS0 + BEADS);
    s.stations = r4(Math.max(0, stationsLit(t) - 4 * clamp(beads / .7)));
    s.taut = r4(lin(t, TAUT0, TAUT0 + TAUT)); s.beads = r4(beads); s.lettering = r4(lin(t, LETTER0, LETTER0 + LETTER));
    s.step = r4(lin(t, STEP, STEP + STEP_D));
    // Barnaby: at Ravi's stand; round the loop; on Tom's clunk across to Dev's stand; the one step
    const cross = clamp((t - CLUNKS[2][0] - .1) / .6);
    if (t >= STEP) s.bell = 'step';
    else if (lapping) s.bell = 'lap';
    else if (cross > 0) { const e = easeInOutSine(cross); s.bell = [r4(lerp(GEO.loop0[0], GEO.dev[0], e)), r4(lerp(GEO.loop0[1], GEO.dev[1], e)), 'px']; }
    else s.bell = [GEO.loop0[0], GEO.loop0[1], 'px'];
    return s;
  }

  let run, caps, D, sheetWin = null, PL = null;
  Scene({
    id: '7', start: S, end: E, fadeIn: 0,
    build(root) {
      // the real app in his window: F4's compose track on the ad's clock
      const APP = B.track('compose');
      // his hands. The shop PC: resting just below "Hold to talk" (off it: the track hovers it only from just before the
      // press), the reach and the press for line 12 (rule 11, the talk beat)
      const P = pointer('shop', { rest: [S, TALK[0] + 26, CLIENT[1] + (513 + 44) * CLIENT[3] / 578 + 9] });
      P.talk(12);
      // his plan: the same arrow, parked on the shop's floor when his world opens (rule 10); "Yes, make it" on "you?"
      PL = pointer('plan', { rest: [W0, REST[0], REST[1]] });
      PL.click(cs, () => GEO.yesS, { d: 1.0, name: 'shortcut: Yes, make it' }).to(cs + 1.05, REST);
      D = desk({ pointer: P, app: APP, state: t => Object.assign({ preset: 'mon-afternoon' }, tick('14:20:06', t - S)) });
      const world = (at, o) => Object.assign({ src: 'comp/martin-sheet', at, state: plan,
        build: (l, s) => { s.__fx = sheetFx(l); }, over: (t, l, lt, s) => s.__fx(t) }, o);
      run = seq(root, [
        // the afternoon desk (a cut: time passes), locked off; its glass the live desk; the sun's shaft moving
        { bl: { id: 's5_afternoon', from: 96 }, at: S, tripod: true, glassFromStill: true },
        // on his press: the push through the glass to the whole screen; "Barnaby, Sofia's bike's done."
        { src: 'live/shop', at: PUSH, pin: { d: PIN }, cam: WIDE },
        // his world out of the Thinking line's bell, whole; the first hand-back
        world(W0, { open: { from: 'app:bell', d: OPEN }, cam: WIDE }),
        // Kwame's clunk: one move into the workshop wing, held through the montage, the steps, the card, the 45 s and
        // Tom's one step
        world(INTO, { cam: camMove(INTO, WIDE, WING, { on: 'plan' }) }),
        // the proof in the world: Tom's phone on a cafe table (F3's insert; its screen wakes on compose_phone)
        { src: B.cafe.still, bl: { id: B.cafe.id }, blClock: t => B.cafe.wakes + (t - PHONE) * FILM_FPS, at: CAFE, tripod: true },
      ], E, { scene: 7, desk: D });
      sheetWin = () => run.list.find(it => it.src === 'comp/martin-sheet').s.win();
      caps = B.captions(root, { a: S, b: E, places: ts => places(ts), avoid: t => avoid(t) });
      this.run = run; this.D = D; this.P = P; this.PL = PL; this.caps = caps; this.APP = APP;
    },
    ready() {
      // the sheet's own geometry (martin-sheet.html: SHEET.geometry, COMP.cams)
      const w = sheetWin(), SH = w.SHEET, g = SH.geometry;
      const ck = w.COMP.checkCam(WING); if (ck.problems.length) B.err('a7: the wing framing: ' + ck.problems.join('; '));
      const L = g.LOOP, len = p => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0), tot = len(L);
      const near = q => L.reduce((b, p, i) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(L[b][0] - q[0], L[b][1] - q[1]) ? i : b), 1);
      const idx = [[g.RAIL.slot.Ravi, g.RAIL.y + 40], g.CARDFILE, g.PHONE, [g.RAIL.ready[0] + 38, g.RAIL.y + 40]].map(near);
      if (!idx.every((v, i) => !i || v > idx[i - 1])) B.err('a7: the hand-back loop\'s stations are out of order: ' + idx);
      GEO.stops = idx.map(i => len(L.slice(0, i + 1)) / tot);
      GEO.loop0 = L[0].slice(); GEO.ravi = g.STANDS.Ravi.slice(); GEO.dev = g.STANDS.Dev.slice(); GEO.ready = [g.RAIL.ready[0] + 30, g.RAIL.y + 20];
      // "Yes, make it" on the shortcut card, and the card's box (for the captions)
      w.COMP.render({ clock: '14:20', upto: 2, focus: 'workshop', rail: 1, counter: 1, pins: [{ card: 'shortcut', at: 'counter', compact: true, live: ['Joining the steps into one', '0:00'] }] });
      const p = w.document.querySelector('#floor > .pin[data-card="shortcut"]'), b = p && p.querySelector('.btn.yes');
      if (!b) { B.err('a7: no "Yes, make it" on the sheet\'s shortcut card'); return; }
      const st = w.document.getElementById('stage'), sb = st.getBoundingClientRect(), sc = sb.width / 1920 || 1;
      const r = b.getBoundingClientRect(), pc = p.getBoundingClientRect();
      GEO.yesS = [Math.round((r.left - sb.left) / sc + r.width * .45 / sc), Math.round((r.top - sb.top) / sc + r.height * .55 / sc)];
      GEO.card = { x: (pc.left - sb.left) / sc, y: (pc.top - sb.top) / sc, w: pc.width / sc, h: pc.height / sc };
    },
    render(t) { run.render(t); caps.render(t); },
  });

  /* ---- the captions' places: over Theo's page left of his window on the screen; low on the sheet and the cafe ---- */
  const itemAt = t => { let it = null; for (const x of run.list) if (t >= (x.showAt != null ? x.showAt : x.at) - 1e-6 && t < x.end) it = x; return it; };
  function places(ts) {
    const its = ts.map(itemAt);
    if (its.some(it => it && it.src === 'live/shop')) {
      // left of his window, at its narrowest over the line
      let L = 1920;
      ts.forEach((t, i) => { const it = its[i]; if (!it || it.src !== 'live/shop') return; const r = B.frameRect(it, D.rect(t, 'window'), t); if (r) L = Math.min(L, r.x); });
      const right = L - 28, maxW = Math.min(1200, Math.floor(right - 150 - 68));
      return [{ zone: 'low', cx: Math.round((150 + right) / 2), maxW }, { zone: 'low' }];
    }
    return [{ zone: 'low' }, { zone: 'mid' }, { zone: 'top' }];
  }
  function avoid(t) {
    const it = itemAt(t); if (!it) return [];
    if (it.src === 'live/shop') return [B.frameRect(it, D.rect(t, 'window'), t)].filter(Boolean);
    if (it.src === 'comp/martin-sheet' && GEO.card && t >= SC - .1 && t < MADE + .4) return [B.frameRect(it, GEO.card, t)];
    return [];
  }

  /* ---- on the sheet, in its px (the layer moves with the camera): the clunks, the READY tickets on "three", his arrow ---- */
  function sheetFx(l) {
    const ring = el('div', {}, l), glow = el('div', {}, l), draw = PL.draw(l, 1.5);
    css(ring, { position: 'absolute', borderRadius: '50%', border: '5px solid #fff', display: 'none', zIndex: 40, pointerEvents: 'none' });
    css(glow, { position: 'absolute', borderRadius: '50%', border: '4.5px solid #E2B54E', background: 'rgba(226,181,78,.18)', display: 'none', zIndex: 40, pointerEvents: 'none' });
    const lift = M('compose_tickets');
    return t => {
      // a bike comes off a stand: Kwame's and Jana's are Ravi's, Tom's is Dev's (the run's rail)
      const cl = CLUNKS.find(c => t >= c[0] && t < c[0] + .7);
      if (!cl) ring.style.display = 'none';
      else { const k = (t - cl[0]) / .7, r = lerp(22, 70, easeOutCubic(k)), p = GEO[cl[1]];
        css(ring, { display: 'block', left: (p[0] - r) + 'px', top: (p[1] - r) + 'px', width: 2 * r + 'px', height: 2 * r + 'px', opacity: (.95 * (1 - k)).toFixed(3) }); }
      // "three bikes handed back": the three tickets at READY glow once
      const k = clamp((t - lift) / 1.1);
      if (k <= 0 || k >= 1) glow.style.display = 'none';
      else { const r = 40 + 10 * easeOutCubic(k), p = GEO.ready;
        css(glow, { display: 'block', left: (p[0] - r) + 'px', top: (p[1] - r) + 'px', width: 2 * r + 'px', height: 2 * r + 'px', opacity: Math.min(1, 4 * k, 2.2 * (1 - k)).toFixed(3) }); }
      draw(t);
    };
  }
})();
