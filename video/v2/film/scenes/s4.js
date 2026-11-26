/* 4. A key. Mon 23 Nov, 08:55-09:04. Martin's world LIVE (worlds2 martin-key, the plan's title block over it), from
 * the pads note: "Order ten from Madison, then." prints in the side panel; Barnaby walks on from drawer 1, past the
 * office window, to the back door (08:55); the key disc pops up by the door; his answer types as he says it ->
 * v3, "Shall I take that on?" (unlock_card): the REAL app's key card (R3, full frame, pushed in to read): Martin reads
 * it; "Go right ahead." (unlock_hover) -> his hand on the mouse, the hover, the press on the click (click_unlock), the
 * card answered -> back on the plan (unlock_plan): the push into the back door, the key turns in its disc (unlock) ->
 * Synapse's revision (look/synapse unlock, Rev B): the cloud is inked round the back door (rev_b_cloud), its delta
 * drops on, the push into the title block's corner (rev_b_push), row B stamped (rev_b): UNLOCK, a key, Ordering,
 * Synapse --endpoints -> "Ten pairs from Madison..." over the plan's own small card for the order (order_card),
 * answered by voice ("Yes." -> You said yes) -> his world closes back into the 2009 screen: Theo's Purchase Orders
 * page LIVE (shop-pc, 09:04), order 3 slides in, highlighted. */
(function () {
  const C = CUES.scenes[3], S = C.start, E = C.end;
  const AT_DRAWER = .3936;
  const SAID = n => CUES.voice[n - 1].text, R = window.FILM_RUN;
  // the plan's cameras (source px of the 1920x1080 plan): the back door and its cloud; the title block's corner
  // (look/synapse/frames/cams.json, the same spot for every step); the side panel with the order card
  const SITE = [1180, 711, 2.2], CORNER = [1610, 922.5, 2.6], CARD = [1500, 560, 2.0];
  let run, keyRing, flash, mk, card, syn1, syn2, cur3, swap3;
  Scene({
    id: '4', start: S, end: E, fadeIn: 0,
    build(root) {
      const u = M('unlock'), cu = sfxT('mouse_click', M('click_unlock')), arrive = V(14) + .6;   // the press, on its click
      const walkAt = t => lerp(AT_DRAWER, 1, easeInOutSine(clamp((t - (S + .3)) / (arrive - S - .3))));
      const keyState = t => ({
            walk: +walkAt(t).toFixed(4), ask: +easeOutBack(clamp((t - arrive - .15) / .45), 2.4).toFixed(3),
            card: 0, martin: +clamp((t - V(13)) / .35).toFixed(3),
            say: +clamp((t - V(14)) / (VE(14) - V(14) - .15)).toFixed(3), time: t < arrive ? '08:54' : '08:55',
            keyRot: +(90 * easeInOutCubic(P(t, u, .4))).toFixed(2),
            martinSay: t >= V(15) ? SAID(15) : SAID(13),            // his words as spoken (cue text)
          });
      // R3, the real key card (capture_app.js, full frame): pushed in 2x on what it asks, then down to its buttons
      const f3 = appFrame('R3', 'open'), prim = appBox(f3, 'primary');
      const Q3 = [1280, 650, 1.85], B3 = prim ? [prim.cx - 230, prim.cy - 150, 2.0] : [1500, 960, 2.0];
      // into the back door and on, without a cut in the camera, across the cut to Synapse's comp, then the corner
      const PL = M('unlock_plan'), camB = [[PL, 960, 540, 1], [PL + .12, 960, 540, 1], [PL + 1.0, ...SITE], [M('rev_b_push'), ...SITE], [M('rev_b_push') + .75, ...CORNER], [M('order_card'), ...CORNER]];
      const CK = M('rev_b_cloud'), ST = M('rev_b');
      const synB = t => ({ cloud: +clamp((t - CK) / .5).toFixed(3), delta: +clamp((t - CK - .48) / .3).toFixed(3), row: +clamp((t - ST + .45) / .6).toFixed(4) });
      run = seq(root, [
        // Martin's whole world, locked: Barnaby walks on to the back door, the key disc, his answer typing
        { src: 'comp/martin-key', at: S, cam: [960, 540, 1], state: keyState,
          build: l => { syn1 = synLayer(l, () => ({ rev: 'A' })); }, over: t => syn1.render(t) },
        // the real key card: Martin reads it; his hand to "Give him the key"; the press on the click; answered
        ...(f3 ? [{ src: appKey(f3), at: M('unlock_card'), cam: move(M('unlock_hover') - .1, 1.0, Q3, B3, 0),
          build: l => { cur3 = cursor(l, 2.1); },
          over: (t, l, lt, s) => {
            const it = run.list.find(x => x.s === s);
            if (!swap3) swap3 = appSwap(it, [[M('unlock_card'), 'R3', 'open'], [cu - .45, 'R3', 'hover'], [cu, 'R3', 'pressed'], [cu + .12, 'R3', 'resolved']]);
            swap3(t);
            const from = Math.max(V(15) + .2, cu - 1.25);
            if (!prim || t < from || t >= cu + .12) { cur3.at(0, 0, false); return; }
            const p = hand(t, [from, prim.cx + 330, prim.cy + 240], [{ t: cu, x: prim.cx + 8, y: prim.cy + 6 }]);
            cur3.at(p[0], p[1], true);
          } }] : []),
        // back on the plan: the push into the back door as the key turns in its disc, a ring of brass
        { src: 'comp/martin-key', at: PL, cam: camB, state: t => Object.assign(keyState(t), { martinSay: SAID(15) }),
          build: l => {
            flash = el('div', {}, l); css(flash, { left: '1251px', top: '669px', width: '80px', height: '80px', borderRadius: '50%', background: '#fff', mixBlendMode: 'screen' });
            keyRing = el('div', {}, l); css(keyRing, { left: '1291px', top: '709px', width: '0px', height: '0px', borderRadius: '50%', border: '5px solid #D3A14A' });
            syn2 = synLayer(l, () => ({ rev: 'A' }));
          },
          over: t => {
            const k = P(t, u + .12, .7), r = lerp(44, 120, easeOutCubic(k));
            css(keyRing, { left: (1291 - r) + 'px', top: (709 - r) + 'px', width: 2 * r + 'px', height: 2 * r + 'px', opacity: (k > 0 && k < 1 ? 1 - k : 0).toFixed(3) });
            flash.style.opacity = (.5 * pulse(t, u + .22, .16)).toFixed(3);
            syn2.render(t);
          } },
        // Synapse's revision: the cloud round the back door, its delta, the push into the corner, row B stamped; then,
        // for "Ten pairs from Madison...", the side panel and the plan's own card for the order, answered by voice; and
        // his world closes back into the 2009 screen
        { src: 'syn/unlock', at: CK, close: { x: 1542, y: 520, d: .6 },
          cam: t => t < M('order_card') ? camAt(camB, t) : CARD, state: synB,
          build: l => {
            card = noteCard(l, { x: 1362, y: 432, w: 496, hue: '#2459A6', deep: '#173C72', tag: 'An order',
              title: `${R.order.qty} pairs of ${R.order.part.replace(/ \(.*/, '').toLowerCase()}`,
              text: `${R.order.part.match(/\(([^,)]*)/)[1]}, from ${R.order.supplier}: ${R.order.each} a pair, ${R.order.total} in all.`,
              yes: 'Order them', no: 'Not now' });
          },
          over: t => card.render({ k: clamp((t - M('order_card') - .15) / .45), said: clamp((t - VE(17) + .4) / .25) }) },
        { src: 'live/shop', at: M('click_order') - .02, cam: [960, 540, 1],
          state: t => {
            const a = M('po') + .3;
            return { preset: 'shop-po', po: +easeOutCubic(clamp((t - a) / .45)).toFixed(4), poHl: +clamp((t - a) / .3).toFixed(3),
              loading: t >= M('po') && t < a ? +lerp(.2, 1, (t - M('po')) / .3).toFixed(3) : 0, secs: Math.floor(t - M('click_order')) + 20 };
          } },
      ], E, { scene: 4 });
      mk = run.list[0].s;
    },
    render(t) { run.render(t); },
  });
})();
