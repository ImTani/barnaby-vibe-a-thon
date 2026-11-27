/* 4. A key. Mon 23 Nov, 08:55-08:56 (v4: FIX_PLAN section 1, proposal 3 direction B; D7: a key always needs a click).
 * Back from the drawer to the working frame we left (rule 6): Barnaby's answer above, Martin's hand still on "Hold to
 * talk". He holds it for "Alright, order ten from Madison, then." (listening bars live; his bubble lands as he lets
 * go). "I can't order parts myself yet" lands whole; the key card rises (unlock_card) and the column glides to it; on
 * "but" (push_card) ONE eased push to the card framing (s=1.5: the card whole, his window's left edge and Theo's
 * columns in frame). On "Go" his hand leaves for "Give him the key" (hover, pressed, click on click_unlock): "Key given:
 * ordering parts from your suppliers 08:55" and the live line "Fitting the new key". His world opens out of that
 * line's bell (unlock_plan): the whole sheet, Barnaby at the back door, the white key disc; the key turns (unlock),
 * the brass ring fills. Rule 19: Synapse's pen leaves the band, inks the cloud round the back door (rev_b_cloud) as the
 * camera eases into the back half (<= 1.5x, Stockroom and Back door labels in frame), writes the note in the
 * stockroom's empty floor (rev_b_note: Ordering parts, Redrawn by Synapse in 0.33 s, YES FROM Martin Mon 08:55), the
 * stamp (rev_b); held; then the note files up into its row in the band while the camera eases back out (to 1.2: the
 * band, the back door and the card in one frame) and the count ticks 6 -> 7 of 23 (rev_b_file). The order card pins at the back door (order_card, deliveries) for "Ten pairs
 * from Madison..."; answered by voice: he holds "Hold to talk" for "Yes." (off screen: we're in his world), "You said
 * yes" (said_order), the band's clock rolls to 08:56; his world closes back into the order receipt in his window,
 * landing on the whole screen (close_po). His hand goes to Theo's "Purchase Orders" link, the click (click_po), the
 * page loads and order 3 slides in, highlighted, beside Barnaby's receipt; held to the cut. */
(function () {
  const C = CUES.scenes[3], S = C.start, E = C.end;
  // the sheet's framings: the wide, and the back half at the screen cap 1.5 (look/worlds2 martin-sheet COMP.cams.backHalf
  // is 1.6; the clock's rev_b_push note asks <= 1.5x): Stockroom and Back door labels in frame, below the band
  // the return (rule 19's "back to the wide" as the note files) stops at 1.2 on the sheet's right: the whole band's
  // record and counts, the back door with its key and his bell, and the order card at >= 24 px type (at the full wide
  // the card's words are under 24 px at 1080)
  const WIDE = [960, 540, 1], BACK = [1560, 640, 1.5], NEAR = [1350, 470, 1.2];
  const T = {
    push: M('push_card'), hover: M('unlock_hover'), click: sfxT('mouse_click', M('click_unlock')), world: M('unlock_plan'),
    turn: M('unlock'), cloud: M('rev_b_cloud'), note: M('rev_b_note'), stamp: M('rev_b'), file: M('rev_b_file'),
    order: M('order_card'), said: M('said_order'), close: M('close_po'), clickPo: sfxT('mouse_click', M('click_po')), po: M('po'),
  };
  const FILE = .8;
  const CLIENT = [798, 60, 460, 578];                    // his client in its slot (look/shop-pc/os.js: logical px)                                        // the note's flight into its row (file 0 -> 1)
  let run, sheet = null;
  Scene({
    id: '4', start: S, end: E, fadeIn: 0,
    build(root) {
      // the real app in his window: track s4 (A2's capture, assets/realapp_v4/track/s4)
      const TR = appTrack('s4');
      const has = n => (TR.frames || []).some(f => f.boxes && f.boxes[n]);
      const BELL = has('bell') ? 'app:bell' : 'app:live', RECEIPT = has('receipt') ? 'app:receipt' : BELL;

      // ONE pointer: his hand rests on "Hold to talk", where scene 3 left it (checked in ready())
      const tb = TR.box && TR.box('talk', S), css = TR.css || [460, 578];
      const P = pointer('shop', { rest: [S, CLIENT[0] + (tb ? tb.cx * CLIENT[2] / css[0] : 366), CLIENT[1] + (tb ? tb.cy * CLIENT[3] / css[1] : 535)] });
      P.talk(13)                                                                       // "Alright, order ten from Madison, then."
        .click(T.click, 'app:primary', { d: T.click - .15 - T.hover, name: 'Give him the key' })   // leaves on "Go"
        .talk(17)                                                                      // "Yes." (we're in his world)
        .click(T.clickPo, 'nav:po', { name: 'Purchase Orders' });

      // ONE desk. The taskbar reads 08:55 all through the key (the app stamps "Key given 08:55"); the order lands at
      // 08:56 while we're in his world (time compressed across the cut, rule 13); Theo's Purchase Orders on the click
      const before = B2.clock('08:55:02', S), after = B2.clock('08:56:05', T.close);
      const D = desk({ pointer: P, app: TR,
        state: t => {
          const s = Object.assign({ preset: 'mon-side' }, t < T.close ? before(t) : after(t)), a = T.po + .3;
          if (t >= T.clickPo) s.focus = 'browser';
          if (t >= T.po) Object.assign(s, { page: 'po', loading: t < a ? +lerp(.2, 1, (t - T.po) / .3).toFixed(3) : 0,
            po: +easeOutCubic(clamp((t - a) / .45)).toFixed(4), poHl: +clamp((t - a) / .3).toFixed(3) });
          return s;
        } });

      // Martin's sheet at the back door (A4's keyTurn moment), the key turning, rule 19 for row 2, the order pinned
      const sheetState = t => {
        const kt = sheet.COMP.presets.keyTurn, filed = t >= T.file + FILE;
        const roll = clamp((t - T.said) / .3);
        const s = { clock: roll <= 0 ? '08:55' : roll >= 1 ? '08:56' : ['08:55', '08:56', +roll.toFixed(3)], upto: filed ? 1 : 0,
          focus: kt.focus, bell: kt.bell, walk: kt.walk, keys: { back: { turn: +easeInOutCubic(clamp((t - T.turn) / .4)).toFixed(4) } } };
        if (!filed) {
          s.pending = { row: 1, yes: 1 };                                             // asked and answered (the click)
          if (t >= T.turn) s.moment = 'synUnlock';
          const pen = clamp((t - (T.cloud - .45)) / .45);
          if (pen > 0) s.landing = { row: 1, pen: +pen.toFixed(3), cloud: +clamp((t - T.cloud) / .5).toFixed(3),
            note: +clamp((t - T.note) / (T.stamp - T.note)).toFixed(3), file: +clamp((t - T.file) / FILE).toFixed(3) };
        }
        const cap = 1 - clamp((t - T.stamp) / .35);                                  // "Fitting the new key" until it's drawn
        if (cap > 0) { s.caption = kt.caption; if (kt.captionSide) s.captionSide = kt.captionSide; if (cap < 1) s.captionK = +cap.toFixed(3); }
        const k = clamp((t - T.order) / .45);
        if (k > 0) s.pins = [{ card: 'order', at: 'backdoor', k: +k.toFixed(3), done: +clamp((t - T.said) / .25).toFixed(3), stamp: '08:56' }];
        return s;
      };
      const into = camMove(T.cloud, WIDE, BACK, { on: 'plan' }), back = camMove(T.file, BACK, NEAR, { on: 'plan' });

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
        // half with the cloud, back out to the band as the note files); the order card; closes into the order receipt
        { src: 'comp/martin-sheet', at: T.world, open: { from: BELL, d: .6 }, close: { into: RECEIPT, d: .6 }, state: sheetState,
          cam: t => (t < T.file ? into(t) : back(t)),
          // WORKAROUND (reported to the lead for A4): martin-sheet.js marks() appends the note to #floor on every render
          // and never removes it, so notes from earlier renders stay on the sheet (over the order card). Keep only the
          // newest, and only while the state has a note on the floor (not yet filing). Harmless once the comp clears it.
          over: (t, l, lt, s) => {
            const notes = s.win().document.querySelectorAll('#floor > .note'), L = sheetState(t).landing;
            const want = !!(L && L.note > 0 && !(L.file > 0));
            notes.forEach((n, i) => { if (!want || i < notes.length - 1) n.remove(); });
          } },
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
    },
    render(t) { run.render(t); },
  });
})();
