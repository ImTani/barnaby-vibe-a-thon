/* 8. Any house. Lisbon, Tue 24 Nov, 09:39-09:40 (v5: V5_PLAN scene 8; v4: FIX_PLAN D4 and section 3, proposal 6
 * direction B).
 * ONE approach into Theo's desk (the director at 4:14: "we have already seen Theo's setup in the previous shot, but the
 * camera decides to cut into a new scene where we are zooming and panning into Theo's setup"): v4's held match still
 * is gone; the scene opens on Blender's approach (s8_lisbon_day) from the first frame after the set's black edge has
 * left the frame (114), on to its landing on his main monitor (196) on `realapp`, re-timed to the clock's 4.8 s and
 * frame-blended (a slower camera than Blender's, moving on every film frame). Its glass shows Theo's desk the whole
 * way, composited so it belongs to the room (the director: "it doesn't have the same lighting from the window as the
 * real monitor"): the engine's glassGrade, matched to the monitor on its right in lisbon_02_medium_day (the approach's
 * landing framing), and the quad follows the blend (between Blender's per-frame quads), so the screen never steps
 * against the room. The tiling desktop: Barnaby's log waiting under his shell and, in the browser tile, his REAL app in
 * DARK on its first-run welcome (track r13: 24 fps on the v5 clock, compact at DSF 3, drawn as the page's centred
 * column on the app's own ground). The push through the glass onto the whole desktop, held. His pointer clicks Connect
 * a system (the form opens) and moves off the form; on his first key ONE push to the form (s = 1.5, the terminal's
 * edge in frame); he types every field himself from the clock's keystroke schedule (lis_name, lis_repo, lis_url: one
 * letter at a time, Tab between; nothing pasted, nothing filling itself). "Barnaby, new job. This is the crew's
 * memory." is said aloud (not held: it isn't in the thread); the pointer comes to Connect and presses it on "memory".
 * A cut back out to the whole desktop on the press (pullback): his log streams Synapse reading Quorum, the app's sheet
 * eases down to "Reading quorum..." and its working mark, held (as Thursday's card). His hologram (worlds2
 * theo-lisbon-holo, v5: the same hologram as Thursday's, built out of the code) opens out of that working mark: Quorum
 * builds over lis_build -> lis_built (5.0 s), its six light, his line written on; the disputes split; "sir" struck on
 * "Still Theo." and "Theo" written in on "Theo." (both of Theo's lines held on Space); on "And the render box?" the
 * frame opens out and the render box builds over renderbox_build -> renderbox_built (3.0 s), its six light; the big
 * card, three jobs queued. After his line it closes back into the receipt of that work, the Connected quorum card, in
 * the same tile, and we STAY on his screen (lis_close, lis_screen): the thread as the app has it, his "Still Theo." and
 * "And the render box?" and Barnaby's lines; "Show-off." on it; then the room (lisbon_02_medium_day, lis_room), held,
 * its monitor showing that same screen, graded to the room. Nothing captioned on his screens (the disclosure is on the
 * end card). */
window.B5 = window.B5 || {};
B5.onClock = B5.onClock || function (tr, press, mark) {     // as s7.js (a track on the cue sheet's clock)
  if (!tr || !tr.ok) return tr;
  const p = tr.presses().find(x => x.name === press);
  const d = p ? +(p.t - mark).toFixed(3) : 0;
  if (Math.abs(d) < .05) return tr;
  lintNote(`appTrack('${tr.set}'): its ${press} press is ${d} s off the mark, so it plays shifted by ${-d} s until it is re-captured on this clock`);
  return Object.assign(Object.create(tr), {
    shifted: d, t0: tr.t0 - d, t1: tr.t1 - d,
    at: t => tr.at(t + d), key: t => tr.key(t + d), box: (n, t) => tr.box(n, t + d), covers: t => tr.covers(t + d),
    presses: () => tr.presses().map(x => ({ t: x.t - d, name: x.name })),
  });
};

/* Theo's main monitor with his real Barnaby: the approved look-dev page (look/lisbon-pc, the 'realapp' preset: the
 * browser tile over the right-hand container) driven as the other live pages are, plus the two things this page has no
 * keys for, drawn into it so the 3D glass and every 2D shot agree (rule 4): the app frame (appSrc, from the desk) as a
 * column the height of the browser's page at the capture's aspect, centred on the app's dark ground (#lt-client), and
 * Theo's own pointer (cursor {x, y} in the page's logical px, from the desk's pointer). Read only: nothing in
 * look/lisbon-pc changes. */
(function () {
  const GROUND = '#1F1E1C';                   // the app's dark --ground (ui/skins/app3.css), either side of its column
  const ARROW = '<svg width="13" height="19" viewBox="0 0 13 19" style="display:block;overflow:visible"><path d="M1 1 L1 15.2 L4.6 11.9 L7.1 17.6 L9.4 16.6 L6.9 11 L11.6 11 Z" fill="#111" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"/></svg>';
  function draw(w, s) {
    const d = w.document, page = d.querySelector('.br-page'), root = d.getElementById('screen');
    if (!page || !root) return;
    let cl = d.getElementById('lt-client'), cur = d.getElementById('lt-cursor');
    if (!cl) {
      page.style.background = GROUND;
      const old = page.querySelector('img.realapp'); if (old) old.style.visibility = 'hidden';
      const ph = page.clientHeight, pw = page.clientWidth, cw = ph * 460 / 578;
      cl = d.createElement('div'); cl.id = 'lt-client';
      cl.style.cssText = `position:absolute;top:0;height:${ph}px;width:${cw.toFixed(2)}px;left:${((pw - cw) / 2).toFixed(2)}px;background:${GROUND};overflow:hidden`;
      const im = d.createElement('img'); im.className = 'lt-app'; im.decoding = 'sync';
      im.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:none';
      cl.appendChild(im); page.appendChild(cl);
      cur = d.createElement('div'); cur.id = 'lt-cursor';
      cur.style.cssText = 'position:absolute;left:0;top:0;z-index:999;pointer-events:none;display:none;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.4))';
      cur.innerHTML = ARROW; root.appendChild(cur);
    }
    const im = cl.querySelector('img.lt-app');
    if (!s.appSrc) im.style.display = 'none';
    else {
      im.style.display = 'block';
      if (im.getAttribute('src') !== s.appSrc) { im.setAttribute('src', s.appSrc); window.__pending.push(im.decode().catch(() => {})); }
    }
    const c = s.cursor;
    if (!c) cur.style.display = 'none';
    else { cur.style.display = 'block'; cur.style.transform = `translate(${(c.x - 1).toFixed(2)}px,${(c.y - 1).toFixed(2)}px)`; }
  }
  // (the engine's own `app` key, which its probe nulls for geometry, is not the page's: there `app` slides the browser
  // tile in, and it stays as the preset has it)
  LIVE['lis-theo'] = { url: '../look/lisbon-pc/index.html?monitor=main', apply: (w, s) => {
    const { app, ...st } = s;
    w.desk.render(w.LX.preset(st.preset || 'realapp', st)); draw(w, st);
  } };
})();

(function () {
  const C = CUES.scenes[7], S = C.start, E = C.end;
  const FORM_S = 1.5;                         // the push to the form: the fields and Connect whole, the terminal's edge
  let LOG_Q = 10;                             // Barnaby's log: lines through "quorum connected" (read in ready(): LX.marks().connectQ)
  // the screen to the right of his main monitor in lisbon_02_medium_day (the approach's landing framing): the glass
  // grade's reference, its levels and its sheen from the window (inset from V5_PLAN's quad so it holds only glass)
  const MEDIUM_REF = [[1300, 416], [1688, 494], [1650, 772], [1284, 668]];
  // the approach: Blender frames 114 (the set's black edge just out of frame) -> 196 (the landing) over lisbon_wide ->
  // realapp, linear (Blender's own ease-out kept, slowed to fit; frame-blended), 1x after
  const BL0 = 114, BL1 = 196;
  let run, D, HP;
  Scene({
    id: '8', start: S, end: E, fadeIn: 0,
    build(root) {
      const TR = B5.onClock(appTrack('r13'), 'connect_submit', M('connect'));
      // ONE pointer: Theo's hand, resting on the app's ground right of its column. It clicks Connect a system and
      // moves off the form before his first key (where the button was, the form's fields now are); he types with Tab
      // between the fields; it comes to Connect (hovered) and presses it on "memory"
      HP = pointer('lisbon', { rest: [S, 1214, 470] });
      HP.click(sfxT('mouse_click', M('lis_connect_click')), 'app:connect', { name: 'connect' })
        .to(M('lis_name') - .01, [1216, 560], { d: .65 })
        .to(M('connect_hover'), 'app:connect_submit', { pick: [.55, .55] })
        .click(sfxT('mouse_click', M('connect')), 'app:connect_submit', { pick: [.55, .55], name: 'connect_submit' });
      // ONE desk: Theo's main monitor. The clock reads 09:39:58 on the Connect press (Barnaby's log); the log waits,
      // then streams Synapse reading Quorum from synapse_log
      const clock = t => tick('09:39:39', t - S);
      D = desk({ src: 'live/lis-theo', pointer: HP, app: TR, targets: { client: '#lt-client', window: '.tile.web' },
        state: t => Object.assign({ preset: 'realapp', out: Math.floor(lerp(0, LOG_Q + .99, clamp((t - M('synapse_log')) / 2.2))) }, clock(t)) });

      // the push on the first key: the whole desktop -> the form at s = 1.5 (centred on the fields and Connect); the
      // whole screen held from the push's landing first (rule 6)
      let mv = null;
      const toForm = (t, it) => {
        if (mv) return mv(t);
        const a = M('lis_name'), cl = D.rect(a + 1, 'client'), n = TR.box('field_name', a + 1), c = TR.box('connect_submit', a + 1);
        let to = [W / 2, H / 2, 1];
        if (cl && n && c) { const k = cl.w / 460; to = D.clamp([cl.x + cl.w / 2, cl.y + k * (n.y + c.y + c.h) / 2, FORM_S], a, { keep: 160 }); }
        const m = camMove(a, [W / 2, H / 2, 1], to);
        if (window.ENGINE_READY && cl) mv = m;
        return m(t);
      };
      // a point of the app (a track box at u, v of it, or a CSS point [x, y] of the client) under screen item idx, in
      // frame px, with a radius r CSS px
      const appPoint = (idx, box, u = .5, v = .5, r = 10) => t => {
        const it = run.list[idx], cl = D.rect(t, 'client'), a = D.appAt(t);
        const b = typeof box === 'string' && a && a.track ? a.track.box(box, t) : null;
        if (!cl) return null;
        const k = cl.w / 460, p = b ? [b.x + u * b.w, b.y + v * b.h] : Array.isArray(box) ? box : [24, 24];
        const q = placeAt(it, t);
        return [q.L + q.k * (cl.x + p[0] * k), q.T + q.k * (cl.y + p[1] * k), q.k * r * k];
      };
      // his world opens out of the working mark of "Reading quorum..." (the connect form's progress row, which the app
      // eases into view: its bell 26 px in from the row's left), and closes back into its receipt, the Connected quorum
      // card's mark, in the same tile
      const fromWork = t => {
        const a = D.appAt(t), pr = a && a.track && a.track.box('progress', t);
        return appPoint(2, pr ? [pr.x + 26, pr.y + pr.h / 2] : [24, 24], 0, 0, 10)(t);
      };
      const intoReceipt = appPoint(4, 'plan_mark', .5, .5, 13);
      // the hologram (C3's state API, on the v5 marks): t from the open; Quorum built from its code over lis_build ->
      // lis_built; its six lit and ready; his first line word by word; the disputes split from push_deadlines; "sir"
      // struck on "Still Theo.", "Theo" written in on "Theo."; the frame opens out on "And the render box?"; the render
      // box built over renderbox_build -> renderbox_built, its six lit after; his second line; the big card on "big",
      // three jobs on "three"
      const W0 = M('theo_world'), RB = M('renderbox');
      const lin = (t, a, d, top = 1) => +(top * clamp((t - a) / d)).toFixed(4);
      const QS = M('lis_built') - M('lis_build'), BS = M('renderbox_built') - M('renderbox_build');
      const holo = t => ({
        t: +Math.max(0, t - W0).toFixed(4), clock: clock(W0).time, fx: 1,
        build: lin(t, M('lis_build'), QS), buildSecs: +QS.toFixed(3),
        lit: lin(t, M('lis_built'), .9, 6), ready: lin(t, M('lis_built') + .9, .3),
        sayK: lin(t, V(45), VE(45) - V(45)), dispute: lin(t, M('push_deadlines'), 2.0, 2),
        strike: lin(t, M('sir_strike'), .45), theo: lin(t, M('sir_theo'), Math.max(.4, VE(47) - V(47))),
        pull: lin(t, RB, 1.5), box: lin(t, M('renderbox_build'), BS), boxSecs: +BS.toFixed(3),
        boxLit: lin(t, M('renderbox_built'), .9, 6), boxReady: lin(t, M('renderbox_built') + .9, .3),
        say2K: lin(t, V(49), VE(49) - V(49)), gpu: lin(t, M('gpu'), .5), queue: lin(t, M('queued'), .9, 3),
      });
      const R0 = M('realapp');
      run = seq(root, [
        // 8.1 the one approach (Blender s8_lisbon_day, frames 114 -> 196 over lisbon_wide -> realapp, blended); its
        // glass shows his desk (seq's desk), graded to the room
        { bl: { id: 's8_lisbon_day' }, at: S, blClock: t => (t < R0 ? BL0 + (BL1 - BL0) * clamp((t - S) / (R0 - S)) : BL1 + (t - R0) * 24),
          blBlend: true, glassGrade: { match: { src: 'world/lisbon_02_medium_day.png', quad: MEDIUM_REF } } },
        // 8.2 the push through the glass onto the whole desktop; on the first key the one push to the form
        { src: 'live/lis-theo', at: R0 - .25, pin: { d: .75 }, cam: toForm },
        // 8.3 a cut back out on the Connect press: the whole desktop, his log streaming, the app reading quorum
        { src: 'live/lis-theo', at: M('pullback'), cam: [W / 2, H / 2, 1] },
        // 8.4 his hologram, out of the working mark and back into its receipt
        { src: 'comp/theo-lisbon-holo', at: W0, open: { from: fromWork, d: .6 }, close: { into: intoReceipt, d: .6 }, cam: [960, 540, 1], state: holo },
        // 8.5 his screen after it, the framing we left, held through "Show-off."
        { src: 'live/lis-theo', at: M('lis_close'), cam: [W / 2, H / 2, 1] },
        // 8.6 the room, held: its glass shows the same screen, graded to the monitor beside it
        { src: 'world/lisbon_02_medium_day.png', at: M('lis_room'), cam: hold(970, 560, 1.12), glassGrade: { match: MEDIUM_REF } },
      ], E, { scene: 8, desk: D });
      // the approach's glass follows the blend: Blender's per-frame quads interpolated by the cross-fade's u (the
      // engine takes the integer frame's quad, which steps against a blended room while the camera moves)
      const A = run.list[0], Q = A.bl && A.bl.screen_quads;
      if (A.gq && Q) {
        const sx = A.s.w / W, sy = A.s.h / H;
        A.gq = t => {
          const b = blendAt(A, t), q0 = Q[b.n], q1 = Q[b.n + 1] || q0;
          if (!q0) return null;
          return q0.map((p, i) => [lerp(p[0], q1[i][0], b.u) * sx, lerp(p[1], q1[i][1], b.u) * sy]);
        };
      }
      this.D = D; this.P = HP; this.TR = TR;
    },
    ready() {
      const w = D.probe.contentWindow, mk = w && w.LX && w.LX.marks ? w.LX.marks() : null;
      if (mk && mk.connectQ > 0) LOG_Q = mk.connectQ; else window.__errors.push('[s8] look/lisbon-pc: no LX.marks().connectQ; the log stops at ' + LOG_Q + ' lines');
    },
    render(t) { run.render(t); },
  });
})();
