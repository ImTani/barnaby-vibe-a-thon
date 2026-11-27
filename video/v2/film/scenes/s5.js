/* 5. The same four steps. Mon 23 Nov, 14:20 (v4: FIX_PLAN section 3 and rules 6-22; proposal 5, direction A).
 * The afternoon desk (s5_afternoon, the light sliding across it; its glass shows the desk below, his window still open
 * in its slot) -> on the clunk of Sofia's bike, the push through the glass: the shop PC whole at s=1; Martin's hand
 * holds "Hold to talk" for "Barnaby, Sofia's bike's done." (rule 11); his bubble, the live line -> on "I'll" his world
 * opens out of the live line's bell: Martin's drawing sheet (comp/martin-sheet), whole.
 * The keys he needs hang at their doors as he names them (texting at the front door, marking ready at the arch); on
 * "mark" one eased push to the workshop wing (COMP.cams.wing, 1.36x); on "May I?" the two key cards pin in the counter's
 * floor (rule 20, the run's words and buttons); his pointer, parked on the shop's empty floor, sets off on "May", clicks
 * "Give him the key" on "Go" (the card folds to its kept line, the second glides up) and again on "on"; each key turns
 * brass at its door; Synapse's pen leaves the band, clouds both keys, writes ONE note in the cards' place (rule 19) and,
 * as Sofia's hand-back runs, the note files up into its row while the camera returns to the wide and the counts tick.
 * Three hand-backs on the score's grid (quarters, eighths, triplets): from Ravi's stand, his ticket, the card file, the
 * phone, the READY end; each leaves its text at the phone and its ticket at READY, the trail wearing into a path; a
 * ring at the stand on each clunk; back into the wing on Jana's. "three": the READY tickets glow; "four", "steps",
 * "each", "time": the four stations light, one per word. "Shall I make it one?": the shortcut card pins in the counter's
 * floor; the pointer sets off on "Can", clicks "Yes, make it" at the end of "you?" and stays in frame. "Give me a
 * moment.": the kept line and its live line, the pen out of the band; the time-lapse (rule 13): the timer runs fast and
 * eases to land 0:43, 0:44, 0:45 at real speed while the loop is pulled taut into the passage, the stations slide on as
 * beads, "Hand back a bike" lettered on; made: the cloud round the passage, "Made by Synapse in 45 s" written where the
 * card was, held 2 s, filed into its row as the camera returns to the wide. Tom's clunk at Dev's stand, Barnaby crosses
 * to it, "Tom's Brompton.", the one step along the passage with the dashes rippling; on "texted" his text at the phone
 * and the push back into the wing; on "marked" his ticket lands fourth at READY; held 0.8 s after the line; cut.
 * Every time is a mark (cues.json, layout.py) or the sheet's own geometry; every figure from the run (FILM_RUN,
 * SYNAPSE_RUN). Workarounds for the sheet (reported to the lead): stale notes are cleared from its floor; the pen is
 * held at the passage's end during the pull when the sheet's own run along it would start somewhere else. */
(function () {
  const C = CUES.scenes[4], S = C.start, E = C.end;
  const mark = (k, dflt) => (CUES.marks[k] != null ? CUES.marks[k] : dflt);      // a mark asked of the clock, or its stand-in
  // the framings: the whole sheet; the workshop wing (COMP.cams.wing moved 30 px left so the front door's key and its
  // cloud stay whole in frame; COMP.checkCam in ready())
  const WIDE = [960, 540, 1], WING = [800, 700, 1.36];
  const REST = [560, 875];                  // his hand parked on the shop's empty floor: off text, the walk, the keys, the bikes
  const RUN = window.SYNAPSE_RUN, HB = RUN.handbacks, TOMJ = RUN.composed.job, SECS = Math.floor(window.FILM_RUN.compose.seconds);
  const GEO = {                             // filled from the live sheet in ready() (the stand-ins are its v4 values)
    loop0: [1008, 846], stops: [.0410, .4710, .5263, .7406], ravi: [1008, 856], dev: [816, 856], ready: [738, 752],
    yes1: [492, 448], yes2: [492, 570], glide: 77, yesS: [492, 524], penRuns: false,
  };

  // ---- the clock ----
  const W0 = M('compose_world'), CARDS = M('compose_cards');
  const K1 = mark('compose_key1', W0 + .47), K2 = mark('compose_key2', W0 + 1.43);   // "text her", "mark it ready"
  const c1 = sfxT('mouse_click', M('click_text')), c2 = sfxT('mouse_click', M('click_ready'));
  const LC = { pen: M('rev_c_cloud') - .5, penD: .5, cloud: M('rev_c_cloud'), note: M('rev_c_note'), stamp: M('rev_c'), file: M('rev_c_file') };
  const SC = M('shortcut_card'), cs = sfxT('mouse_click', M('click_shortcut'));
  const LIVE0 = M('compose_live'), LAPSE = M('compose_lapse'), MADE = M('compose_made');
  const LD = { pen: V(25), penD: .9, cloud: M('rev_d_cloud'), note: M('rev_d_note'), stamp: M('rev_d'), file: M('rev_d_file') };
  const FILE = 1.3, BACK = 1.2;             // the note's flight into its row; the camera's return to the wide beside it
  const TAUT0 = LAPSE + .2, TAUT = 2.2, BEADS0 = TAUT0 + 1.95, LETTER0 = MADE - .65;
  const STEP = M('walk4'), TEXTED = M('tom_texted'), READY4 = M('tom_ready');
  const LAPS = [1, 2, 3].map(n => {
    const stops = [1, 2, 3, 4].map(k => M(`lap${n}_${k}`)), dt = stops[1] - stops[0];
    return { n, job: HB[n - 1].job, w: M(`walk${n}`), stops, dt, back: stops[3] + dt };
  });
  const CLUNKS = [[M('clunk2'), 'ravi'], [M('clunk3'), 'ravi'], [M('clunk4'), 'dev']];
  const STATIONS = [1, 2, 3, 4].map(k => M('station' + k));

  // ---- helpers ----
  const r4 = x => +(+x).toFixed(4);
  const easeInv = y => (y <= 0 ? 0 : y >= 1 ? 1 : y < .5 ? Math.cbrt(y / 4) : 1 - Math.cbrt(2 * (1 - y)) / 2);   // the sheet's ease, inverted
  const watch = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
  // the live timer (rule 13): film seconds from the live line to the lapse; then fast, eased, so that 0:43, 0:44, 0:45
  // land a second apart at real speed, 0:45 on `made`
  function timer(t) {
    const r0 = LAPSE - LIVE0, fast = MADE - 2 - LAPSE, X = (SECS - 2) - r0 - fast;
    if (t < LAPSE) return Math.max(0, t - LIVE0);
    if (t < MADE - 2) return r0 + (t - LAPSE) + X * easeInOutSine((t - LAPSE) / fast);
    return Math.min(SECS, SECS - (MADE - t));
  }
  // one hand-back: from the stand to each station on its step (eased, stopping on the note), and back
  function lapU(L, t) {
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
  const landing = (row, L, t, pen) => ({ row, pen: r4(pen != null ? pen : clamp((t - L.pen) / L.penD)), cloud: r4(clamp((t - L.cloud) / .5)),
    note: r4(clamp((t - L.note) / (L.stamp - L.note))), file: r4(clamp((t - L.file) / FILE)) });

  /* ---- Martin's sheet at t (martin-sheet.html's state) ---- */
  function plan(t) {
    const s = { clock: '14:20', focus: 'workshop', rail: 1, counter: 1, upto: 1 };
    // the record: row 3 (the two keys) asked, drawn, filed; row 4 (the shortcut) asked, made, filed
    const fileC = LC.file + FILE, fileD = LD.file + FILE, k1 = clamp((t - (CARDS - .12)) / .32), kS = clamp((t - (SC - .1)) / .32);
    if (t >= fileC) s.upto = 2;
    if (t >= fileD) s.upto = 3;
    if (t >= LC.pen && t < fileC) s.landing = landing(2, LC, t);
    else if (t >= CARDS - .12 && t < LC.pen) s.pending = { row: 2, k: r4(k1), yes: r4(clamp((t - c2) / .3)) };
    if (t >= LD.pen && t < fileD) {
      const go = clamp((t - LD.pen) / LD.penD);
      // the sheet runs its pen along the passage from the counter end while the loop is pulled taut; if its pen goes
      // out to the stand end instead (GEO.penRuns false), it waits there, at the end it pulls from, until the cloud
      s.landing = landing(3, LD, t, GEO.penRuns || t >= LD.cloud ? go : Math.min(go, .999));
    } else if (t >= SC - .1 && t < LD.pen) s.pending = { row: 3, k: r4(kS), yes: r4(clamp((t - cs) / .3)) };
    // the plan's dots: texting given, then marking ready; the passage once it's made
    if (t >= c1 + .1 && t < c2 + .1) s.moment = 'synKeys1';
    else if (t >= c2 + .1 && s.upto < 2) s.moment = 'synKeys';
    else if (t >= MADE && s.upto < 3) s.moment = 'synCompose';
    // the keys he needs hang at their doors as he names them; each turns brass on its click
    const keys = {};
    if (t >= K1) keys.front = { k: r4(clamp((t - K1) / .3)), turn: r4(clamp((t - c1 - .08) / .45)) };
    if (t >= K2) keys.arch = { k: r4(clamp((t - K2) / .3)), turn: r4(clamp((t - c2 - .08) / .45)) };
    s.keys = keys;
    // the asks, pinned in the counter's floor (at most two): the two keys, then the shortcut
    const pins = [];
    const outK = clamp((t - c2 - .16) / .28);
    if (t >= CARDS - .12 && outK < 1) {
      pins.push({ card: 'texting', at: 'counter', compact: true, k: r4(k1), press: r4(pressAt(t, c1)), done: r4(clamp((t - c1 - .14) / .18)), stamp: '14:20', out: r4(outK) });
      pins.push({ card: 'marking', at: 'counter2', compact: true, k: r4(clamp((t - (CARDS + .04)) / .32)), press: r4(pressAt(t, c2)), out: r4(outK) });
    }
    const outS = clamp((t - MADE - .05) / .35);
    if (t >= SC - .1 && outS < 1) {
      const live = t < LIVE0 ? null : t < MADE ? ['Joining the steps into one', watch(timer(t))] : ['Joined the steps into one', `in ${SECS}s`];
      pins.push({ card: 'shortcut', at: 'counter', compact: true, k: r4(kS), press: r4(pressAt(t, cs)), done: r4(clamp((t - cs - .14) / .16)), stamp: '14:20', live, out: r4(outS) });
    }
    if (pins.length) s.pins = pins;
    // the hand-backs: each leaves its text at the phone and its ticket at READY; Tom's by the one step
    const [lap, lapping] = lapNow(t), ready = {}, bubbles = {};
    s.lap = r4(lap);
    for (const L of LAPS) { bubbles[L.job] = r4(clamp((t - L.stops[2]) / .3)); ready[L.job] = r4(clamp((t - L.stops[3] + .05) / Math.min(.5, .9 * L.dt))); }
    bubbles[TOMJ] = r4(clamp((t - TEXTED) / .3)); ready[TOMJ] = r4(clamp((t - READY4) / .5));
    s.ready = ready; s.bubbles = bubbles;
    // "...the same four steps each time": the stations light one per word; they slide onto the passage as its beads
    const beads = clamp((t - BEADS0) / 1.0), lit = STATIONS.reduce((a, x) => a + clamp((t - x) / .2), 0);
    s.stations = r4(Math.max(0, lit - 4 * clamp(beads / .7)));
    // the time-lapse: the loop pulled taut into the passage, the beads, "Hand back a bike"; Tom's one step
    s.taut = r4(clamp((t - TAUT0) / TAUT)); s.beads = r4(beads); s.lettering = r4(clamp((t - LETTER0) / .6));
    s.step = r4(clamp((t - STEP) / 1.0));
    // Barnaby: at Ravi's stand; round the loop; on Tom's clunk across to Dev's stand; the one step
    const cross = clamp((t - CLUNKS[2][0] - .1) / .6);
    if (t >= STEP) s.bell = 'step';
    else if (lapping) s.bell = 'lap';
    else if (cross > 0) { const e = easeInOutSine(cross); s.bell = [r4(lerp(GEO.loop0[0], GEO.dev[0], e)), r4(lerp(GEO.loop0[1], GEO.dev[1], e)), 'px']; }
    else s.bell = [GEO.loop0[0], GEO.loop0[1], 'px'];
    return s;
  }

  let run, sheetWin = null, PL = null;
  Scene({
    id: '5', start: S, end: E, fadeIn: 0,
    build(root) {
      // his hands. The shop PC: from where it rested to "Hold to talk" for line 18 (rule 11); it stays there
      const PS = pointer('shop', { rest: [S, 1228, 618] });
      PS.talk(18);
      // his plan: the same arrow, parked on the shop's floor when his world opens (rule 10)
      PL = pointer('plan', { rest: [W0, REST[0], REST[1]] });
      PL.click(c1, () => GEO.yes1, { name: 'texting: Give him the key' })
        .click(c2, () => GEO.yes2, { name: 'marking ready: Give him the key' })
        .to(c2 + 1.05, REST)
        .click(cs, () => GEO.yesS, { d: 1.0, name: 'shortcut: Yes, make it' })      // sets off on "Can"
        .to(cs + 1.05, REST);
      // the real app in his window: the s5 track (capture_app.js --track=s5, 24 fps)
      const D = desk({ pointer: PS, app: appTrack('s5'), state: t => Object.assign({ preset: 'mon-afternoon' }, tick('14:20:06', t - S)) });
      // a world item: the same sheet, one camera move each (rule 8)
      const world = (at, o) => Object.assign({ src: 'comp/martin-sheet', at, state: plan,
        build: (l, s) => { s.__fx = sheetFx(l); },
        over: (t, l, lt, s) => { s.__fx(t); tidy(t, s); } }, o);
      const mv = (a, from, to, d) => camMove(a, from, to, { on: 'plan', d });
      run = seq(root, [
        // the afternoon desk: s5_afternoon (locked off on the Monday still's camera), its glass the live desk
        { src: 'world/04_medium_monday.png', at: S, glassFromStill: true },
        // the clunk of Sofia's bike: the push through the glass to the whole screen; he holds Hold to talk
        { src: 'live/shop', at: M('clunk1') + .25, pin: { d: .8 }, cam: [960, 540, 1] },
        // on "I'll": his world opens out of the live line's bell, whole; on "mark" into the wing
        world(W0, { open: { from: 'app:bell', d: .6 }, cam: mv(K2, WIDE, WING) }),
        // rule 19: the keys' note files into its row as the camera returns to the wide
        world(LC.file, { cam: mv(LC.file, WING, WIDE, BACK) }),
        // Jana's clunk: back into the wing for the third hand-back, the four steps, the shortcut and the 45 s
        world(M('clunk3'), { cam: mv(M('clunk3'), WIDE, WING) }),
        // rule 19: the shortcut's note files as the camera returns to the wide; Tom's clunk, his one step
        world(LD.file, { cam: mv(LD.file, WING, WIDE, BACK) }),
        // "texted": his text at the phone, the push in to his ticket landing at READY; held to the cut
        world(TEXTED, { cam: mv(TEXTED, WIDE, WING) }),
      ], E, { scene: 5, desk: D });
      sheetWin = () => run.list.find(it => it.src === 'comp/martin-sheet').s.win();
    },
    ready() {
      // the sheet's own geometry and boxes (martin-sheet.html: SHEET.geometry, COMP.rects(), COMP.cams)
      const w = sheetWin(), SH = w.SHEET, g = SH.geometry, err = m => window.__errors.push('[s5] ' + m);
      const ck = w.COMP.checkCam(WING); if (ck.problems.length) err('the wing framing: ' + ck.problems.join('; '));
      const L = g.LOOP, len = p => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0), tot = len(L);
      const near = q => L.reduce((b, p, i) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(L[b][0] - q[0], L[b][1] - q[1]) ? i : b), 1);
      // the four stations (his ticket, the card file, the phone, READY) as the loop's nearest corners
      const idx = [[g.RAIL.slot.Ravi, g.RAIL.y + 40], g.CARDFILE, g.PHONE, [g.RAIL.ready[0] + 38, g.RAIL.y + 40]].map(near);
      if (!idx.every((v, i) => !i || v > idx[i - 1])) err('the hand-back loop\'s stations are out of order: ' + idx);
      GEO.stops = idx.map(i => len(L.slice(0, i + 1)) / tot);
      GEO.loop0 = L[0].slice(); GEO.ravi = g.STANDS.Ravi.slice(); GEO.dev = g.STANDS.Dev.slice(); GEO.ready = [g.RAIL.ready[0] + 30, g.RAIL.y + 20];
      // the yes buttons: both keys asked; the texting key answered (the marking card glides up); the shortcut
      const yesOf = (st, card) => { w.COMP.render(st); const p = w.document.querySelector(`#floor > .pin[data-card="${card}"]`), b = p && p.querySelector('.btn.yes');
        if (!b) return null; const r = b.getBoundingClientRect(); return { yes: [Math.round(r.left + r.width * .45), Math.round(r.top + r.height * .55)], top: p.getBoundingClientRect().top }; };
      const base = { clock: '14:20', upto: 1, focus: 'workshop', rail: 1, counter: 1 };
      const a1 = yesOf(Object.assign({}, base, { pins: [{ card: 'texting', at: 'counter', compact: true }, { card: 'marking', at: 'counter2', compact: true }] }), 'texting');
      const a2 = yesOf(Object.assign({}, base, { pins: [{ card: 'texting', at: 'counter', compact: true }, { card: 'marking', at: 'counter2', compact: true }] }), 'marking');
      const b2 = yesOf(Object.assign({}, base, { pins: [{ card: 'texting', at: 'counter', compact: true, done: 1, stamp: '14:20' }, { card: 'marking', at: 'counter2', compact: true }] }), 'marking');
      const sS = yesOf(Object.assign({}, base, { upto: 2, pins: [{ card: 'shortcut', at: 'counter', compact: true }] }), 'shortcut');
      if (a1 && a2 && b2 && sS) { GEO.yes1 = a1.yes; GEO.yes2 = b2.yes; GEO.glide = a2.top - b2.top; GEO.yesS = sS.yes; }
      else err('could not measure the cards\' buttons on the sheet');
      // the pen for the shortcut: where it lands going out, and where its run along the passage starts
      const penAt = st => { w.COMP.render(Object.assign({}, base, { upto: 2, lap: 3 }, st)); const e = w.document.querySelector('#pen g'), m = e && /translate\(([-\d.]+),([-\d.]+)\)/.exec(e.getAttribute('transform')); return m ? [+m[1], +m[2]] : null; };
      const pOut = penAt({ landing: { row: 3, pen: .999 } }), pRun = penAt({ taut: .002, landing: { row: 3, pen: 1 } });
      GEO.penRuns = !!(pOut && pRun && Math.hypot(pOut[0] - pRun[0], pOut[1] - pRun[1]) < 40);
      w.document.querySelectorAll('#floor > .note').forEach(n => n.remove());
    },
    render(t) { run.render(t); },
  });

  /* ---- on the sheet, in its px (the layer moves with the camera): the clunks, the READY tickets on "three", his arrow ---- */
  function sheetFx(l) {
    const ring = el('div', {}, l), glow = el('div', {}, l), draw = PL.draw(l, 1.5);
    css(ring, { position: 'absolute', borderRadius: '50%', border: '5px solid #fff', display: 'none', zIndex: 40, pointerEvents: 'none' });
    css(glow, { position: 'absolute', borderRadius: '50%', border: '4.5px solid #E2B54E', background: 'rgba(226,181,78,.18)', display: 'none', zIndex: 40, pointerEvents: 'none' });
    const lift = M('tickets_lift');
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
  /* ---- after the sheet renders: its floor keeps only the note being written (martin-sheet.js leaves each frame's
   * note behind); the marking card glides up as the texting card folds to its kept line (the app's column glide) ---- */
  function tidy(t, s) {
    const doc = s.win().document, L = plan(t).landing, keep = L && L.note > 0 && !(L.file > 0);
    const notes = doc.querySelectorAll('#floor > .note');
    notes.forEach((n, i) => { if (!keep || i < notes.length - 1) n.remove(); });
    const m2 = doc.querySelector('#floor > .pin[data-card="marking"]');
    if (m2 && t >= c1 + .32 && t < c2 + .16) m2.style.transform = `translateY(${(GEO.glide * (1 - easeInOutSine(clamp((t - c1 - .32) / .3)))).toFixed(1)}px)`;
  }
})();
