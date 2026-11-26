/* 5. The same four steps. Mon afternoon. Light slides across the desk; the clunk of the repair stand (heard). Martin's
 * world LIVE (worlds2 martin-build, before the Workload room exists): "Sofia's bike's done." in the side panel,
 * Barnaby's answer typing as he says it, the two quick cards from the script sliding in ("Let Barnaby text
 * customers." "Let Barnaby mark bikes ready."); "Go on." -> the cursor clicks Allow on each -> on the plan, Barnaby
 * walks the four stops of a hand-back (the job, the customer, a text, the status) and back to the stand; at each clunk
 * (Kwame's, Jana's) a ring at Ravi's stand and the same walk, quicker each time, all on the plan -> "the same four
 * steps" (the stops pulse in turn) ->
 * "Give me a moment." -> the passage draws through them: Hand back a bike -> Tom's Brompton (Dev's job 4481: the ring
 * at Dev's stand, Barnaby goes over): one step along the passage.
 * v3: the plan carries its title block (the film's Synapse layer); when the two quick cards are answered, Rev C (two
 * keys) is clouded and stamped in the wide (rev_c); "Shall I make it one?" -> the plan's own card for the shortcut
 * (shortcut_card), clicked at the end of "Can you?", its live line time-cut 0:03 -> 0:45; the passage draws, its
 * cloud (rev_d_cloud), the push into the title block's corner (rev_d_push), row D stamped (rev_d): COMPOSE,
 * a passage, Hand back a bike, Synapse --custom; then Tom's one step. The script's engine note is gone. */
(function () {
  const C = CUES.scenes[4], S = C.start, E = C.end, FI = .4;
  const AFT = 'sepia(.22) saturate(1.12) hue-rotate(-6deg) brightness(1.02)';
  // a hand-back, in Theo's building (worlds/data/building.js anchors): from Ravi's stand, the job (job_detail), the
  // customer (search), a text (notify), the status (update_status), back to the stand
  const ROUTE = [[10.6, 6.9], [9.4, 6.9], [7.4, 5.6], [5.6, 4.5], [3.4, 3.3], [4.9, 3.0], [5.6, 4.5], [7.4, 5.6], [11.8, 6.9], [10.6, 6.9]];
  const STOPS = [[1, 'the job', -96, -30], [4, 'the customer', -150, -28], [5, 'a text', 14, -30], [8, 'the status', 14, -30]];
  const PASSAGE = [[10.55, 6.22], [6.95, 6.02], [5.05, 4.1]];
  const seg = ROUTE.slice(1).map((p, i) => Math.hypot(p[0] - ROUTE[i][0], p[1] - ROUTE[i][1])), LEN = seg.reduce((a, b) => a + b, 0);
  const frac = idx => seg.slice(0, idx).reduce((a, b) => a + b, 0) / LEN;
  const along = (path, u) => { const c = MCUT(path, u); return c[c.length - 1]; };
  function MCUT(path, k) {                                // the first k of a polyline (as martin.js cut)
    if (k >= 1) return path;
    const sg = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
    let d = Math.max(0, k) * sg.reduce((a, b) => a + b, 0); const out = [path[0]];
    for (let i = 0; i < sg.length; i++) {
      if (d >= sg[i]) { out.push(path[i + 1]); d -= sg[i]; continue; }
      const u = sg[i] ? d / sg[i] : 0; out.push([path[i][0] + (path[i + 1][0] - path[i][0]) * u, path[i][1] + (path[i + 1][1] - path[i][1]) * u]); break;
    }
    return out;
  }
  let run, sw, plan, A = null, R = window.FILM_RUN;
  const CORNER = [1610, 922.5, 2.6], SITE_D = [650, 582.5, 2.2], FLOOR = [620, 540, 1.62], CARDV = [705, 395, 1.5];
  // the shortcut card, stuck on the plan's top margin over the back office (plan px)
  const SC = { x: 470, y: 112, w: 520 };
  Scene({
    id: '5', start: S, end: E, fadeIn: 0,
    build(root) {
      // the walks, quicker each time, timed by their footsteps on the cue sheet (the third has none: quicker still)
      const stepsEnd = (a, b) => { const st = sfxAll('step', a - .05, b); return st.length ? st[st.length - 1] + .25 : a + 1; };
      const w1 = Math.min(stepsEnd(M('walk1'), M('clunk2')), M('clunk2') - .05) - M('walk1');
      const w2 = Math.min(stepsEnd(M('walk2'), M('clunk3')), M('clunk3') - .05) - M('walk2');
      const walks = [[M('walk1'), w1], [M('walk2'), w2], [M('walk3') + .05, Math.max(.5, .72 * w2)]];
      const four = M('compose_same');                                                         // "...the same four steps"
      const pa = M('passage') + .05, pd = .85, w4 = M('walk4');
      // Martin's world, locked: the whole of it for Sofia's cards; then, as Barnaby sets off, a cut to the shop floor
      // (counter to workshop), framed once: the walks, the passage and Tom's step all happen inside that frame
      // a bike comes off a stand: Kwame's 4490 and Jana's 4488 are Ravi's, Tom's 4481 is Dev's (shop-data.js)
      const RAVI = [10.6, 6.9], DEV = [8.2, 6.9];
      const CLUNKS = [[M('clunk2'), RAVI], [M('clunk3'), RAVI], [M('clunk4'), DEV]];
      const TOM = [DEV, [8.2, 6.09]].concat(PASSAGE.slice(1));                               // from Dev's stand onto the passage
      function planState(t) {
        let walk = -1;                                    // which loop is up, and how far along
        for (const [a, d] of walks) if (t >= a - .02) walk = clamp((t - a) / d);
        const w = walk < 0 ? 0 : easeInOutSine(walk);
        const after = t >= pa;
        // each key fills only its own dot: ordering (scene 4), then texting, then marking ready, on their clicks
        const k1 = sfxT('mouse_click', M('click_text')), k2 = sfxT('mouse_click', M('click_ready'));
        const st = { room: 0, side: 'handback', time: '14:20', foot: '', martinSay: t >= V(20) ? CUES.voice[19].text : undefined, passage: +easeInOutCubic(clamp((t - pa) / pd)).toFixed(4),
          moment: t >= k2 + .1 ? 'build' : t >= k1 + .1 ? 'keys2' : 'keys1',
          say: +clamp((t - V(19)) / (VE(19) - V(19) - .1)).toFixed(3),
          // the two cards in as he asks "May I?"; once both are answered they slide back out, clearing the title block
          cards: +(clamp((t - M('compose_cards') + .55) / .32, 0, 2) * (1 - easeInOutSine(clamp((t - k2 - .06) / .25)))).toFixed(3),
          press: [+pressAt(t, sfxT('mouse_click', M('click_text'))).toFixed(3), +pressAt(t, sfxT('mouse_click', M('click_ready'))).toFixed(3)] };
        if (walk >= 0 && !after) {
          st.route = MCUT(ROUTE, w).map(p => [+p[0].toFixed(3), +p[1].toFixed(3)]);
          st.stops = STOPS.filter(s => w >= frac(s[0]) - 1e-6).map(s => [ROUTE[s[0]][0], ROUTE[s[0]][1], s[1], s[2], s[3]]);
          st.routeOpacity = +(walk >= 1 ? lerp(1, .55, clamp((t - walks[2][0] - walks[2][1]) / .6)) : 1).toFixed(3);
          const p = along(ROUTE, w); st.marker = [+p[0].toFixed(3), +p[1].toFixed(3)];
        } else if (after) {                               // the passage: his walk fades, the band draws, Tom's in one step
          const fade = 1 - clamp((t - pa) / .5);
          if (fade > 0) { st.route = ROUTE; st.stops = STOPS.map(s => [ROUTE[s[0]][0], ROUTE[s[0]][1], s[1], s[2], s[3]]); st.routeOpacity = +(.55 * fade).toFixed(3); }
          // to Dev's stand on Tom's clunk, then the one step: from there along the passage to the counter
          const g = easeInOutSine(clamp((t - M('clunk4') - .05) / .5)), k = easeInOutCubic(clamp((t - w4) / .7));
          const p = k > 0 ? along(TOM, k) : [lerp(RAVI[0], DEV[0], g), lerp(RAVI[1], DEV[1], g)];
          st.marker = [+p[0].toFixed(3), +p[1].toFixed(3)];
        } else st.marker = [10.6, 6.9];
        return st;
      }
      // the film's Synapse layer over the plan: Rev B until the two keys, then Rev C clouded and stamped in the wide;
      // the passage's cloud (Rev D), the push into the corner and row D stamped; then D is the newest row
      const CC = M('rev_c_cloud'), DC = M('rev_d_cloud');
      // (the whole step stays on this plan: look/synapse compose lights the shop's room and moves his marker, so a cut
      // to it mid-push would jump; its sheet and cloud are the same drawing)
      const synState = t => t >= M('rev_d') - .45 ? { rev: 'D', mark: 'D', row: +clamp((t - M('rev_d') + .45) / .6).toFixed(4), cloud: t < w4 ? 1 : 0 }
        : t >= DC - .05 ? { rev: 'C', mark: 'D', cloud: +clamp((t - DC) / .5).toFixed(3), delta: +clamp((t - DC - .45) / .3).toFixed(3) }
        : t >= M('rev_c') - .2 ? { rev: 'C', row: +clamp((t - M('rev_c') + .2) / .27).toFixed(4), cloud: +clamp((t - CC) / .4).toFixed(3), delta: +clamp((t - CC - .3) / .3).toFixed(3) }
        : { rev: 'B' };
      // the shortcut card (R7 on the plan): in on shortcut_card, clicked at the end of "Can you?", then its live line,
      // time-cut 0:03 -> the run's own time, and it's made (the passage draws)
      const cs = sfxT('mouse_click', M('click_shortcut')), made = R.compose.seconds, mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
      const cardState = t => ({ k: clamp((t - M('shortcut_card') - .1) / .45), out: clamp((t - pa - .5) / .4), press: pressAt(t, cs),
        said: t >= M('passage') - .1 ? 1 : 0,
        live: t >= M('compose_live') && t < M('passage') - .1 ? ['<b>Making it</b>', t < M('compose_timecut') ? mmss(3 + Math.floor(t - M('compose_live'))) : mmss(made)] : null });
      const planItem = o => { let cur, pulses, stand, syn, card, cur2; return Object.assign({ src: 'comp/martin-build', state: planState,
        build: l => { cur = cursor(l, 1.5); cur2 = cursor(l, 1.5); pulses = STOPS.map(() => { const e = el('div', {}, l); css(e, { borderRadius: '50%', border: '4px solid #E2B54E', display: 'none' }); return e; });
          stand = el('div', {}, l); css(stand, { borderRadius: '50%', border: '4px solid #83400F', display: 'none' });
          syn = synLayer(l, synState);
          if (o.shortcut) card = noteCard(l, { x: SC.x, y: SC.y, w: SC.w, hue: '#17756C', deep: '#0F4F49', tag: 'A shortcut', title: R.compose.name,
            text: 'One step instead of four: the job, the customer, a text, the status.', yes: 'Make it', no: 'Not now', said: `Made in ${R.compose.time}` }); },
        over: (t, l) => {
          syn.render(t);
          if (card) {
            card.render(cardState(t));
            const b = card.yes.getBoundingClientRect ? card.yes : null, from = Math.max(V(24) - .1, cs - 1.2);
            if (!b || t < from || t > cs + .5) cur2.at(0, 0, false);
            else { const bx = SC.x + b.offsetLeft + b.offsetWidth * .45, by = SC.y + b.offsetTop + b.offsetHeight * .55;
              const c = hand(t, [from, bx + 240, by + 230], [{ t: cs, x: bx, y: by }], [cs + .5, bx + 30, by + 60]); cur2.at(c[0], c[1], true); }
          }
          // the clunk: the next bike off Ravi's stand (the workshop's own ink), as Martin calls it
          const cl = CLUNKS.find(c => P(t, c[0], .6) > 0 && P(t, c[0], .6) < 1), ck = cl ? P(t, cl[0], .6) : null;
          if (ck == null) stand.style.display = 'none';
          else { const r = lerp(18, 64, easeOutCubic(ck)), p = [90 + cl[1][0] * 60, 286 + cl[1][1] * 60];
            css(stand, { display: 'block', left: (p[0] - r) + 'px', top: (p[1] - r) + 'px', width: 2 * r + 'px', height: 2 * r + 'px', opacity: (.9 * (1 - ck)).toFixed(3) }); }
          // the four stops pulse in turn as he says "the same four steps"
          STOPS.forEach((s, i) => {
            const a = four + i * .32, k = P(t, a, .7), e = pulses[i];
            if (k <= 0 || k >= 1) { e.style.display = 'none'; return; }
            const p = [90 + ROUTE[s[0]][0] * 60, 286 + ROUTE[s[0]][1] * 60], r = lerp(10, 34, easeOutCubic(k));
            css(e, { display: 'block', left: (p[0] - r) + 'px', top: (p[1] - r) + 'px', width: 2 * r + 'px', height: 2 * r + 'px', opacity: (1 - k).toFixed(3) });
          });
          const c1 = sfxT('mouse_click', M('click_text')), c2 = sfxT('mouse_click', M('click_ready')), from = Math.min(V(20), c1 - 1.3);
          if (!A || t < from || t > c2 + .9) { cur.at(0, 0, false); return; }
          const c = hand(t, [from, A[0][0] + 220, A[0][1] + 260], [{ t: c1, x: A[0][0], y: A[0][1] }, { t: c2, x: A[1][0], y: A[1][1] }], [c2 + .9, A[1][0] - 60, A[1][1] + 110]);
          cur.at(c[0], c[1], true);
        } }, o); };
      const SCK = M('shortcut_card'), camD = [[M('walk1'), ...FLOOR], [SCK - .25, ...FLOOR], [SCK + .75, ...CARDV], [M('passage'), ...CARDV],
        [M('passage') + .95, ...SITE_D], [M('rev_d_push'), ...SITE_D], [M('rev_d_push') + .75, ...CORNER], [w4, ...CORNER]];
      run = seq(root, [
        // s5_afternoon is locked off on the Monday still's framing: its glass is the still's; the shop PC live on it
        { src: 'world/04_medium_monday.png', at: S, grade: AFT, keepGrade: true, cam: hold(960, 600, 1.1), glassFromStill: true,
          screen: { src: 'live/shop', state: t => ({ preset: 'shop-jobs', time: '14:20', secs: Math.floor(t) % 60 }), grade: AFT } },
        planItem({ at: V(19) - .1, fi: .35, cam: [960, 540, 1] }),
        // 5.4 the shop floor, framed once for the walks; out to the shortcut card as he offers it; in to the passage as
        // it draws, its cloud, and on into the title block's corner for row D
        planItem({ at: M('walk1'), shortcut: true, cam: camD }),
        planItem({ at: w4, cam: hold(...FLOOR) }),
      ], E, { scene: 5 });
      plan = run.list[1].s;
      sw = sweep(root, { angle: 105, color: 'rgba(255,226,180,.5)' });
    },
    ready() {
      // v3: the plan's title block sits under the side panel, so the two quick cards are set a little tighter (the
      // comp's own card style, less air) to clear it; checked against the sheet's top with two rows
      const w = plan.win();
      if (!w.document.getElementById('film-tight')) {
        const st = w.document.createElement('style'); st.id = 'film-tight';
        st.textContent = '.side .who{margin-top:18px!important}.side .barnaby-says{margin-top:16px!important;font-size:30px!important}' +
          '.side .card.quick{margin-top:14px!important;padding:14px 22px 16px!important}.side .card.quick h2{font-size:27px!important}.side .card.quick .btns{margin-top:10px!important}';
        w.document.head.appendChild(st);
      }
      w.COMP.render({ room: 0, side: 'handback', cards: 2 });
      A = [...w.COMP.sideHB.querySelectorAll('.card .yes')].map(b => { const r = b.getBoundingClientRect(); return [r.left + r.width * .45, r.top + r.height * .55]; });
      const last = [...w.COMP.sideHB.querySelectorAll('.card')].pop().getBoundingClientRect().bottom;
      if (last > 708) window.__errors.push(`[s5] the second quick card ends at ${last.toFixed(0)}, under the title block (708)`);
    },
    render(t) {
      run.render(t);
      if (!run.list[0].bl) sw.render(t, S - FI, S + 2.6, .75);                // unless a Blender shot bakes the light in
    },
  });
})();
