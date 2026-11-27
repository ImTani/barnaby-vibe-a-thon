/* 8. Any house. Lisbon, Tue 24 Nov, 09:39-09:40 (v4: FIX_PLAN D4 and section 3, proposal 6 direction B).
 * The match from Tuesday's desk (lisbon_match_day), then Blender's approach (s8_lisbon_day) from after the set's black
 * edge (frame ~119), landing on the main monitor on `realapp`; its glass shows Theo's desk the whole way: the tiling
 * desktop with Barnaby's log waiting under his shell and, in the browser tile, his REAL app in DARK, already open on its
 * first-run welcome (track r13: A2's 24 fps capture, compact at DSF 3, drawn as the page's centred column on the app's
 * own ground). The push through the glass onto the whole desktop. His pointer clicks Connect a system (the form opens);
 * on the first keys ONE push to the form (s = 1.5, the terminal's edge in frame); he types the name, pastes the folder
 * ("Barnaby, new job..." is said aloud, not held: it isn't in the thread), types the address, the pointer goes to
 * Connect and presses it on "memory". A cut back out to the whole desktop on the press (pullback): his log streams
 * Synapse reading Quorum ("Extracted 13 endpoint(s)"), the app shows Reading quorum... On "Thirteen endpoints, sir" his
 * hologram (worlds2 theo-lisbon-holo) opens out of the connecting line's working bell: the crew's memory builds, six
 * lit, his line written on; the disputes split; "sir" struck, "Theo" written in; on "And the render box?" the frame
 * opens out and the render box assembles beside Quorum, the big card lights, three jobs stack. After his line it
 * closes back into the same bell in the same tile, and "Show-off." cuts to the medium (lisbon_02_medium_day), held.
 * No iris into another monitor; nothing captioned on his screens (the disclosure is on the end card). r13 has no
 * connected frame (there is no recorded run of this connection), so the tile we return to still reads Reading
 * quorum...: the lead's call. */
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
  let run, D, HP;
  Scene({
    id: '8', start: S, end: E, fadeIn: 0,
    build(root) {
      const TR = B5.onClock(appTrack('r13'), 'connect_submit', M('connect'));
      // ONE pointer: Theo's hand, resting on the app's ground right of its column; it clicks Connect a system, moves
      // aside while he types (off the form), comes to Connect as the address completes and presses it on "memory"
      HP = pointer('lisbon', { rest: [S, 1214, 470] });
      HP.click(sfxT('mouse_click', M('lis_connect_click')), 'app:connect', { name: 'connect' })
        .to(M('typing') + .5, [1216, 560])
        .to(M('connect_hover'), 'app:connect_submit', { pick: [.55, .55] })
        .click(sfxT('mouse_click', M('connect')), 'app:connect_submit', { pick: [.55, .55], name: 'connect_submit' });
      // ONE desk: Theo's main monitor. 09:39:58 on the Connect press (Barnaby's log); the log waits, then streams Synapse
      // reading Quorum from synapse_log
      const clock = t => tick('09:39:47', t - S);
      D = desk({ src: 'live/lis-theo', pointer: HP, app: TR, targets: { client: '#lt-client', window: '.tile.web' },
        state: t => Object.assign({ preset: 'realapp', out: Math.floor(lerp(0, LOG_Q + .99, clamp((t - M('synapse_log')) / 2.2))) }, clock(t)) });

      // the push on the first keys: the whole desktop -> the form at s = 1.5 (centred on the fields and Connect); the
      // whole screen held 1.5 s from the push's landing first (rule 6)
      let mv = null;
      const toForm = (t, it) => {
        if (mv) return mv(t);
        const a = M('typing') + .25, cl = D.rect(a + 1, 'client'), n = TR.box('field_name', a + 1), c = TR.box('connect_submit', a + 1);
        let to = [W / 2, H / 2, 1];
        if (cl && n && c) { const k = cl.w / 460; to = D.clamp([cl.x + cl.w / 2, cl.y + k * (n.y + c.y + c.h) / 2, FORM_S], a, { keep: 160 }); }
        const m = camMove(a, [W / 2, H / 2, 1], to);
        if (window.ENGINE_READY && cl) mv = m;
        return m(t);
      };
      // his world opens out of the connecting state's working bell, and closes back into it: the progress row's mark
      // when the row is in the window, else the bell beside "Reading quorum" in the app's top bar (CSS px 24, 24)
      const bell = idx => t => {
        const it = run.list[idx], cl = D.rect(t, 'client'), a = D.appAt(t), pr = a && a.track && a.track.box('progress', t);
        if (!cl) return null;
        const k = cl.w / 460, p = pr && pr.y + pr.h <= 578 ? [pr.x + .04 * pr.w, pr.cy] : [24, 24];
        const r = placeAt(it, t);
        return [r.L + r.k * (cl.x + p[0] * k), r.T + r.k * (cl.y + p[1] * k), r.k * 10 * k];
      };
      // the hologram: the crew's memory builds as he starts to speak, the disputes split on "two deadlines in dispute",
      // "sir" strikes on "Still Theo." and "Theo" writes in on "Theo."; on "And the render box?" the frame opens out and
      // the render box assembles; the big card lights on "big", three jobs stack on "three"
      const W0 = M('theo_world'), RB = M('renderbox');
      const lin = (t, a, d, top = 1) => +(top * clamp((t - a) / d)).toFixed(3);
      const holo = t => ({
        t: +Math.max(0, t - W0).toFixed(3), clock: clock(W0).time,
        build: lin(t, W0, 1.0), lit: lin(t, W0 + 1.0, .9, 6), ready: lin(t, W0 + 2.0, .3),
        sayK: lin(t, V(45), VE(45) - V(45)), dispute: lin(t, M('push_deadlines'), 2.0, 2),
        strike: lin(t, M('sir_strike'), .45), theo: lin(t, M('sir_theo'), Math.max(.4, VE(47) - V(47))),
        pull: lin(t, RB, 1.5), box: lin(t, RB + .8, 1.2), boxLit: lin(t, RB + 2.0, .9, 6), boxReady: lin(t, RB + 3.0, .3),
        say2K: lin(t, V(49), VE(49) - V(49)), gpu: lin(t, M('gpu'), .5), queue: lin(t, M('queued'), .9, 3),
      });
      const MATCH = 'world/lisbon_match_day.png';
      run = seq(root, [
        // 8.1 the match from Tuesday's desk; its glass shows his desk (seq's desk)
        { src: MATCH, at: S, cam: hold(960, 600, 1.12) },
        // 8.2 the approach (Blender s8_lisbon_day) from after the set's black edge, on its own clock: frame 196 (the
        // landing on the monitor) on `realapp`, 1x
        { bl: { id: 's8_lisbon_day' }, at: S + 1.6, blClock: t => 196 + (t - M('realapp')) * 24 },
        // 8.3 the push through the glass onto the whole desktop; on the first keys the one push to the form
        { src: 'live/lis-theo', at: M('realapp') - .25, pin: { d: .75 }, cam: toForm },
        // 8.4 a cut back out on the Connect press: the whole desktop, his log streaming, the app connecting
        { src: 'live/lis-theo', at: M('pullback'), cam: [W / 2, H / 2, 1] },
        // 8.5 his hologram, out of the connecting line's bell and back into it
        { src: 'comp/theo-lisbon-holo', at: W0, open: { from: bell(3), d: .6 }, close: { into: bell(5), d: .6 }, cam: [960, 540, 1], state: holo },
        // 8.6 the tile again, the framing we left
        { src: 'live/lis-theo', at: VE(49), cam: [W / 2, H / 2, 1] },
        // 8.7 "Show-off.": the medium, held
        { src: 'world/lisbon_02_medium_day.png', at: V(50), cam: hold(970, 560, 1.12) },
      ], E, { scene: 8, desk: D });
      this.D = D; this.P = HP; this.TR = TR;
    },
    ready() {
      const w = D.probe.contentWindow, mk = w && w.LX && w.LX.marks ? w.LX.marks() : null;
      if (mk && mk.connectQ > 0) LOG_Q = mk.connectQ; else window.__errors.push('[s8] look/lisbon-pc: no LX.marks().connectQ; the log stops at ' + LOG_Q + ' lines');
    },
    render(t) { run.render(t); },
  });
})();
