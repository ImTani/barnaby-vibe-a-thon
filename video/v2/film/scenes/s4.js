/* 4. A key. Mon 23 Nov, 08:55-08:56 (v5: V5_PLAN decisions 4 and 6 on FIX_PLAN section 1, proposal 3 direction B; D7:
 * a key always needs a click).
 * Back from the drawer to the working frame we left (rule 6): Barnaby's answer above, Martin's hand still on "Hold to
 * talk". He holds it on the clock's talk beat (talk13: "Listening..." a beat before his first word, his words growing
 * in grey in the composer, the release on talk13_up, the bubble on bubble13). Barnaby's beat (Thinking), then "I can't
 * order parts myself yet" lands at his voice; the key card rises (unlock_card) and the column glides to it; on "but"
 * (push_card) ONE eased push to the card framing (s=1.5: the card whole, his window's left edge and Theo's columns in
 * frame). On "Go" his hand leaves for "Give him the key", arriving as the capture hovers it; the press ON click_unlock:
 * "Key given: ordering parts from your suppliers 08:55" and the live line "Fitting the new key". His world opens out of
 * that line's bell (unlock_plan): the whole sheet (the v5 band: CAN USE as its fifth row, the dot key under the plan),
 * Barnaby at the back door, the white key disc; the key turns (unlock), the brass ring fills.
 * Rule 19 at a hand's pace, every part on the clock's own marks (cues.json writing[B], sized to the comp's natural
 * durations, COMP.natural()): Synapse's pen lifts out of the band and flies to the back door on the wide (rev_b_pen);
 * on rev_b_push the camera eases into the back half (<= 1.5x, Stockroom and Back door labels in frame) while the cloud
 * is inked scallop by scallop round the back door (rev_b_cloud); the camera has settled as the note is written in the
 * stockroom's empty floor (rev_b_note: the card set down, the leader, the mark, "Ordering parts", "Redrawn by Synapse
 * in 0.33 s", YES FROM, the signature letter by letter, the time stamped on rev_b); held, still (rev_b_written); on
 * Barnaby's "Ten pairs..." the camera eases back to the whole sheet as the note files up into its row (rev_b_file ->
 * rev_b_filed), the band and the dot key whole, and the counts tick 6 -> 7 of 23. The order card pins at the back door (order_card) for
 * "Ten pairs from Madison..."; answered by voice: he holds "Hold to talk" (talk17, off screen: we're in his world) for
 * "Yes.", "You said yes" (said_order), the band's clock rolls to 08:56; his world closes back into the order receipt in
 * his window ("With your spoken yes"), landing on the whole screen (close_po). His hand goes to Theo's "Purchase
 * Orders" link, the click ON click_po, the page loads and order 3 slides in, highlighted, beside Barnaby's receipt;
 * held to the cut. */
(function () {
  const C = CUES.scenes[3], S = C.start, E = C.end;
  // the sheet's framings: the wide, and the back half at the screen cap 1.5 (look/worlds2 martin-sheet COMP.cams.backHalf
  // is 1.6; rev_b_push asks <= 1.5x): Stockroom and Back door labels in frame, below the band. The return as the note
  // files is rule 19's own: back to the wide, so the band (CAN USE 7 of 23) and the dot key under the plan (7 he can
  // do, 15 need your key) are whole when the counts tick, and the order card pins in a frame that holds still
  const WIDE = [960, 540, 1], BACK = [1560, 640, 1.5], RET = WIDE;
  const T = {
    push: M('push_card'), hover: M('unlock_hover'), click: M('click_unlock'), world: M('unlock_plan'), turn: M('unlock'),
    order: M('order_card'), said: M('said_order'), close: M('close_po'), clickPo: M('click_po'), po: M('po'),
  };
  // the landing (rule 19) on the clock's marks: pen (out of the band), cloud, note (to the stamp and the last stroke),
  // the 2 s hold, file (into its row); the camera's push on rev_b_push
  const L = { pen: M('rev_b_pen'), cloud: M('rev_b_cloud'), note: M('rev_b_note'), stamp: M('rev_b'), written: M('rev_b_written'),
    file: M('rev_b_file'), filed: M('rev_b_filed'), push: M('rev_b_push') };
  const CLIENT = [798, 60, 460, 578];                    // his client in its slot (look/shop-pc/os.js: logical px)
  let run, sheet = null;
  Scene({
    id: '4', start: S, end: E, fadeIn: 0,
    build(root) {
      // the real app in his window: track s4 (the v5 capture, assets/realapp_v4/track/s4)
      const TR = appTrack('s4');
      const has = n => (TR.frames || []).some(f => f.boxes && f.boxes[n]);
      const BELL = has('bell') ? 'app:bell' : 'app:live', RECEIPT = has('receipt') ? 'app:receipt' : BELL;

      // ONE pointer: his hand rests on "Hold to talk", where scene 3 left it (checked in ready())
      const tb = TR.box && TR.box('talk', S), css = TR.css || [460, 578];
      const P = pointer('shop', { rest: [S, CLIENT[0] + (tb ? tb.cx * CLIENT[2] / css[0] : 366), CLIENT[1] + (tb ? tb.cy * CLIENT[3] / css[1] : 535)] });
      P.talk(13)                                                                       // "Alright, order ten from Madison, then."
        .to(T.hover + .6, 'app:primary', { d: .6, name: 'Give him the key' })          // leaves on "Go", there as it's hovered
        .click(T.click, 'app:primary', { name: 'Give him the key' })                   // the press on click_unlock
        .talk(17)                                                                      // "Yes." (we're in his world)
        .click(T.clickPo, 'nav:po', { name: 'Purchase Orders' });

      // ONE desk. The taskbar reads 08:55 all through the key (the app stamps "Key given 08:55"); the order lands at
      // 08:56 while we're in his world (time compressed across the cut, rule 13); Theo's Purchase Orders on the click
      const before = B2.clock('08:55:02', S), after = B2.clock('08:56:05', T.close);
      const D = desk({ pointer: P, app: TR,
        state: t => {
          const s = Object.assign({ preset: 'mon-side' }, t < T.close ? before(t) : after(t)), a = T.po + .3;
          if (t >= T.clickPo) s.focus = 'browser';
          if (t >= T.po) Object.assign(s, { page: 'po', loading: t < a ? +lerp(.2, 1, (t - T.po) / .3).toFixed(4) : 0,
            po: +easeOutCubic(clamp((t - a) / .45)).toFixed(4), poHl: +clamp((t - a) / .3).toFixed(4) });
          return s;
        } });

      // Martin's sheet at the back door (the comp's keyTurn moment), the key turning, rule 19 for row 2, the order pinned.
      // Each landing part is a progress LINEAR in time over its marks (the comp plays a hand's moves inside it).
      const lin = (t, a, b) => +clamp((t - a) / (b - a)).toFixed(4);
      const sheetState = t => {
        const kt = sheet.COMP.presets.keyTurn, filed = t >= L.filed;
        const roll = clamp((t - T.said) / .3);
        const s = { clock: roll <= 0 ? '08:55' : roll >= 1 ? '08:56' : ['08:55', '08:56', +roll.toFixed(4)], upto: filed ? 1 : 0,
          focus: kt.focus, bell: kt.bell, walk: kt.walk, keys: { back: { turn: +easeInOutCubic(clamp((t - T.turn) / .4)).toFixed(4) } } };
        if (!filed) {
          s.pending = { row: 1, yes: 1 };                                             // asked and answered (the click)
          if (t >= T.turn) s.moment = 'synUnlock';
          if (t >= L.pen) s.landing = { row: 1, pen: lin(t, L.pen, L.cloud), cloud: lin(t, L.cloud, L.note),
            note: lin(t, L.note, L.written), file: lin(t, L.file, L.filed) };
        }
        const cap = 1 - clamp((t - L.stamp) / .35);                                  // "Fitting the new key" until it's drawn
        if (cap > 0) { s.caption = kt.caption; if (kt.captionSide) s.captionSide = kt.captionSide; if (cap < 1) s.captionK = +cap.toFixed(4); }
        const k = clamp((t - T.order) / .45);
        if (k > 0) s.pins = [{ card: 'order', at: 'backdoor', k: +k.toFixed(4), done: +clamp((t - T.said) / .25).toFixed(4), stamp: '08:56' }];
        return s;
      };
      // rule 19's two moves (the lint counts them in one shot: the rule asks for both): into the back half with the
      // cloud (rev_b_push), held still while the note is written and 1.6 s after; back out to the whole sheet on
      // Barnaby's first word about the order ("Ten pairs...", 0.4 s before rev_b_file), so the camera, easing out at
      // the plan's rate (1.43 s), has the band's row in frame by the time the note flies into it (file .5; it lands at
      // .85); started on rev_b_file the row was still above the frame as the note reached it
      const out = Math.min(V(16), L.file);
      const into = camMove(L.push, WIDE, BACK, { on: 'plan' }), back = camMove(out, BACK, RET, { on: 'plan' });

      // the card framing centres on the card as it shows above the composer (the capture's card box runs on under it)
      const cardOn = () => {
        const cb = TR.box('card', T.push), col = TR.box('column', T.push), k = D.scale();
        if (!cb) return 'app:card';
        const y1 = col ? Math.min(cb.y + cb.h, col.y + col.h) : cb.y + cb.h, sx = CLIENT[2] / css[0], sy = CLIENT[3] / css[1];
        return [(CLIENT[0] + (cb.x + cb.w / 2) * sx) * k, (CLIENT[1] + (cb.y + y1) / 2 * sy) * k];
      };
      let cam1 = null;
      run = seq(root, [
        // 4.1 the working frame we left (rule 6); ONE push to the card framing on "but"; held through the click
        { src: 'live/shop', at: S, cam: (t, it) => (cam1 || (cam1 = D.move(T.push, 'work', 'card', { to: { on: cardOn() }, d: 1.4 })))(t, it) },
        // 4.2 his world out of the "Fitting the new key" bell: the key turns at the back door; rule 19 (into the back
        // half with the cloud, back out to the whole sheet as the note files); the order card; closes into the receipt
        { src: 'comp/martin-sheet', at: T.world, open: { from: BELL, d: .6 }, close: { into: RECEIPT, d: .6 }, state: sheetState,
          cam: t => (t < out ? into(t) : back(t)) },
        // 4.3 the whole screen: the receipt in his window; the click on Theo's Purchase Orders; order 3 slides in
        { src: 'live/shop', at: T.close, cam: [960, 540, 1] },
      ], E, { scene: 4, desk: D });
      this.D = D; this.P = P; this.TR = TR;
    },
    ready() {
      sheet = run.list.find(it => it.src === 'comp/martin-sheet').s.win();
      // the hand starts where scene 3 left it
      const P3 = (window.POINTERS || []).find(p => p.machine === 'shop' && p.scene && p.scene.id === '3');
      if (P3 && this.P) { const a = P3.at(S - 1e-3), b = this.P.at(S); if (Math.hypot(a.x - b.x, a.y - b.y) > 2) window.__errors.push(`[s4] the hand starts at ${b.x.toFixed(0)}, ${b.y.toFixed(0)}; scene 3 left it at ${a.x.toFixed(0)}, ${a.y.toFixed(0)}`); }
      const cl = this.D.rect(S, 'client'), k = this.D.scale();
      if (cl && (Math.abs(cl.x / k - CLIENT[0]) > 1 || Math.abs(cl.y / k - CLIENT[1]) > 1)) window.__errors.push(`[s4] his client is at ${(cl.x / k).toFixed(0)}, ${(cl.y / k).toFixed(0)}, not ${CLIENT[0]}, ${CLIENT[1]}`);
      // the clock's landing agrees with the comp's hand: the stamp's thump (rev_b) where the comp lands it inside the note
      const nat = sheet.COMP.natural && sheet.COMP.natural(), n1 = nat && (nat[1] || nat.find && nat.find(x => x && x.row === 1));
      if (n1 && n1.stampAt != null) {
        const at = (L.stamp - L.note) / (L.written - L.note);
        if (Math.abs(at - n1.stampAt) > .01) window.__errors.push(`[s4] the stamp mark rev_b sits at note ${at.toFixed(3)}, the comp stamps at ${n1.stampAt} (C2's clock or C4's comp moved)`);
        const parts = [['pen', L.cloud - L.pen], ['cloud', L.note - L.cloud], ['note', L.written - L.note], ['file', L.filed - L.file]];
        for (const [p, d] of parts) if (n1[p] && (d < n1[p] / 1.6 - .01)) window.__errors.push(`[s4] the landing's ${p} gets ${d.toFixed(2)} s on the clock, under its natural ${n1[p]} s / 1.6 (hurried)`);
      }
    },
    render(t) { run.render(t); },
  });
})();
