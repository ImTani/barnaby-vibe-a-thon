/* Concept D, rows 9-10 (video/ad/d/SCRIPT.md, with its Revision 2): EP. 3 Compose (Mon 23 Nov, 10:41, 11:58, 13:30,
 * 14:20) and its QUEST CLEARED. On d_lib.js (window.DS); every time is a mark of video/ad/d/cues.json (ep3_, qc3_, its
 * overlays of kind 'panel') and the talk beats of its held lines, keyed by line key (DS.n: ep3_sofia, ep3_kwame,
 * ep3_jana, ep3_tom). The hand-backs are the captures 'hb1', 'hb2', 'hb3' (each the app during that hand-back alone,
 * at its own window size); the rest is 'compose' (light, 1280x720 CSS at 3x: 1:1 at z 3).
 *
 *  9 EP. 3 Compose (ep3_slam to qc3_in).
 *    a  The hand-backs as a manga page, three panels running at once (the director: "three separate windows running at
 *       the same time ... like manga panels"): white paper, black panel borders, slanted white gutters; panel 1 big on
 *       the left (Sofia, 10:41), panels 2 and 3 stacked on the right (Kwame, 11:58; Jana, 13:30), each with a manga
 *       caption box carrying its clock stamp (cues.json -> overlays, kind 'panel'). Panel 1 is on from the cut
 *       (ep3_panel1_in = the slam) with EP. 3's title slammed over the page: Martin's hand comes to "Hold to talk" (the
 *       capture's own hover) and holds it for "Barnaby - Sofia's bike's done.", his bubble, her text card, "Yes, send
 *       it" (ep3_hb1_click), the text sent and the record answered. Panels 2 and 3 slash in at ep3_panel2_in and
 *       ep3_panel3_in (a quarter second before his words: a diagonal wipe in from the right with a burst of focus
 *       lines), his hand already holding "Hold to talk" (the presses happen before the panels exist), "Kwame's." and
 *       "And Jana's.", each card and click (ep3_hb2_click, ep3_hb3_click). Every panel keeps running, each with its
 *       own pointer and its own level camera, held (the window's width, cropped to the card and the composer).
 *       At ep3_panels_out the page splits along its slanted gutter and the halves slide apart onto the app.
 *    b  The app ('compose'), level (the montage framing, z 2): "That's three bikes handed back, the same steps each
 *       time..." whole; the shortcut card rises (ep3_offer_card) and the camera makes one move to the d7 framing (the
 *       card at z 1.72, room above it for the title). "Can you?" said aloud (D's subtitle) as his hand reaches for
 *       "Yes, make it" (ep3_reach, the capture's own hover). The fusion on the card (fusion.html, in screen space, the
 *       chips' and the card's rects from the capture's boxes under the camera): FU lights the first chip (ep3_fu),
 *       SION the second (ep3_sion), HA! is the click (ep3_fuse_click = ep3_ha): the three lights meet, the white flash,
 *       the aura round the fused result. The meme beat: on HA! a crash zoom onto the card's kept line, rolled +3
 *       degrees (the comp turns with the picture), then held still from the crash's end through ep3_fused_hold to the
 *       aura's fade.
 *    c  CUT as the aura fades (ep3_fusion_out) back to the montage framing: "Tom's Brompton." held, his bubble, Tom's
 *       card (the fused one step, job 4481), "Yes, go ahead" (ep3_tom_click), the run on.
 *    d  CUT (ep3_cafe): Tom's phone on a cafe table (the world insert, video/ad/world/out/cafe_phone, played as a
 *       Blender shot as rough cut 1's b_lib.js registers it): its screen wakes on ep3_phone with the shop's text.
 * 10 QUEST CLEARED (qc3_in to qc3_out, about 2 s): README line 4 struck (lines 2 and 3 struck already), the System's
 *    banner up to its close. */
(function () {
  'use strict';
  const M = DS.M, G = window;

  /* ---- the cafe insert (96 frames at 24 fps, 1920x1080; events.json: the screen wakes on frame 25) as a Blender shot
   *      the engine can play: bl: {id} on a 'world/...' item (the engine reads ../world/out/anim/<id>/NNNN.jpg). The
   *      same registration as rough cut 1's video/ad/scenes/b_lib.js (ADB.cafe), which D does not load. ---- */
  const CAFE = { id: '../../../../ad/world/out/cafe_phone', still: 'world/../../../ad/world/out/cafe_phone_still_33.png', frames: 96, wakes: 25 };
  (function register() {
    const bm = window.blenderManifest, m = typeof bm === 'function' ? bm() : null;
    if (!m) { DS.err('no Blender manifest: the cafe insert cannot be registered'); return; }
    m.shots = m.shots || [];
    if (!m.shots.some(s => s.id === CAFE.id)) m.shots.push({ id: CAFE.id, kind: 'seq', status: 'done', frames: CAFE.frames, camera: 'moving',
      notes: 'the ad\'s cafe insert (video/ad/world/out/cafe_phone, F3): Tom\'s phone lights up on a cafe table; a slow camera settle to frame 84' });
  })();

  /** a rect in CSS px round two boxes (the kept line and the run's line under it) */
  const union = (p, q, pad = 4) => {
    if (!q) return { x: p.x - pad, y: p.y - pad, w: p.w + 2 * pad, h: p.h + 2 * pad };
    const x0 = Math.min(p.x, q.x), y0 = Math.min(p.y, q.y), x1 = Math.max(p.x + p.w, q.x + q.w), y1 = Math.max(p.y + p.h, q.y + q.h);
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
  };

  /* ---- the manga page: the three hand-backs at once --------------------------------------------------------------
   * Frame px. Paper white, ink black; the vertical gutter slants from x XV0 at the top to XV1 at the bottom, the right
   * side's horizontal gutter from y YH0 (at the vertical gutter) to YH1 (at the frame's right edge). */
  const W = 1920, H = 1080, INK = '#0B0A09', PAPER = '#FFFFFF', MG = 18, GUT = 26, BORDER = 7;
  const XV0 = 1180, XV1 = 1060, YH0 = 556, YH1 = 494;
  const xv = y => XV0 + (XV1 - XV0) * y / H;
  const yh = x => YH0 + (YH1 - YH0) * (x - xv(YH0)) / (W - xv(YH0));
  /** where the right panels' slanted left edge (x = xv(y) + GUT / 2) meets the horizontal gutter's edge (side -1: its
   * top, panel 2; +1: its bottom, panel 3) */
  const meet = side => { let y = YH0 + side * GUT / 2, x = 0; for (let i = 0; i < 4; i++) { x = xv(y) + GUT / 2; y = yh(x) + side * GUT / 2; } return [x, y]; };
  const POLY = [
    [[MG, MG], [xv(MG) - GUT / 2, MG], [xv(H - MG) - GUT / 2, H - MG], [MG, H - MG]],
    [[xv(MG) + GUT / 2, MG], [W - MG, MG], [W - MG, yh(W - MG) - GUT / 2], meet(-1)],
    [meet(1), [W - MG, yh(W - MG) + GUT / 2], [W - MG, H - MG], [xv(H - MG) + GUT / 2, H - MG]],
  ];
  const HALF = [[[0, 0], [xv(0), 0], [xv(H), H], [0, H]], [[xv(0), 0], [W, 0], [W, H], [xv(H), H]]];
  const pts = q => q.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',');
  const bbox = q => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
  const f2 = v => (+v).toFixed(2), f4 = v => (+v).toFixed(4);
  const rng = seed => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  if (!document.getElementById('d-manga-css')) {
    const st = document.createElement('style'); st.id = 'd-manga-css';
    st.textContent = `.d-mg{position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none}
      .d-mg-box{position:absolute;padding:4px 16px 6px;background:${PAPER};border:4px solid ${INK};color:${INK};
        font:700 46px/1 'Bahnschrift SemiBold Condensed','Bahnschrift Condensed','Bahnschrift','Segoe UI',sans-serif;letter-spacing:.02em;white-space:nowrap}`;
    document.head.appendChild(st);
  }
  const svg = parent => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    e.setAttribute('viewBox', `0 0 ${W} ${H}`); e.setAttribute('width', W); e.setAttribute('height', H);
    e.style.position = 'absolute'; e.style.left = '0'; e.style.top = '0'; e.style.overflow = 'visible';
    parent.appendChild(e); return e;
  };

  /** The page: panels [{S, P, poly, in, cam, proof, slash, stamp, corner, label}], o.out (the clear), o.scene.
   * Each panel shows its capture under its own camera (pn.cam: a DS.cam in the capture's CSS px, its point at the
   * panel's centre; the window narrower than the panel, the app's own ground either side), with its own pointer; its
   * frame camera (DS.toFrame puts the capture where the panel shows it, the clear's slide included) is registered
   * with DS.SHOTS for the lint and the VFX layer (hang: the panel shows only part of the frame). -> {render(t)} */
  function mangaPage(root, panels, o) {
    const page = el('div', { cls: 'd-mg' }, root); page.style.zIndex = 30;
    const halves = HALF.map(h => {
      const d = el('div', { cls: 'd-mg' }, page);
      const paper = el('div', { cls: 'd-mg' }, d); css(paper, { background: PAPER, clipPath: `polygon(${pts(h)})` });
      return d;
    });
    const OUT = o.out, SLIDE = .4;
    // the clear: the page splits along its slanted gutter, the halves accelerate apart
    const slideOf = (k, t) => { const u = t < OUT ? 0 : Math.min(1, (t - OUT) / SLIDE); return (k === 0 ? -1300 : 1050) * u * u * u; };
    const items = panels.map((pn, k) => {
      const S = pn.S, ps = S.px[0] / S.css[0], b = bbox(pn.poly), side = k === 0 ? 0 : 1;
      const pcx = b.x + b.w / 2, pcy = b.y + b.h / 2;
      const g = el('div', { cls: 'd-mg' }, halves[side]); g.style.display = 'none';
      const box = el('div', { cls: 'd-mg' }, g); css(box, { clipPath: `polygon(${pts(pn.poly)})`, background: S.ground, overflow: 'hidden' });
      const img = el('img', { attrs: { src: G.imgPath(S.key0), width: S.px[0], height: S.px[1], decoding: 'sync' } }, box);
      css(img, { position: 'absolute', left: '0', top: '0', width: S.px[0] + 'px', height: S.px[1] + 'px', transformOrigin: '0 0' });
      const layer = el('div', {}, box); css(layer, { position: 'absolute', left: '0', top: '0', width: S.px[0] + 'px', height: S.px[1] + 'px', transformOrigin: '0 0' });
      const arrow = G.cursor(layer, ps);
      const fx = svg(g); fx.style.clipPath = `polygon(${pts(pn.poly)})`;
      svg(g).innerHTML = `<polygon points="${pn.poly.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${INK}" stroke-width="${BORDER}" stroke-linejoin="miter"/>`;
      const cap = el('div', { cls: 'd-mg-box' }, g); cap.textContent = pn.stamp;
      css(cap, { left: f2(pn.corner[0]) + 'px', top: f2(pn.corner[1]) + 'px' });
      // the frame camera for the lint and the VFX layer
      const camT = t => { const c = pn.cam(t); return { x: c.x - (pcx - W / 2 + slideOf(side, t)) / c.z, y: c.y - (pcy - H / 2) / c.z, z: c.z, r: 0, hang: true }; };
      Object.assign(camT, { first: pn.cam.first, moves: pn.cam.moves, isCam: true });
      DS.SHOTS.push({ S, cam: camT, P: pn.P, proof: [pn.proof], meme: false, label: pn.label, it: { at: pn.in, end: OUT + SLIDE, __idx: 'p' + (k + 1) }, scene: o.scene });
      // the slash (panels 2 and 3): a diagonal wipe in from the right, its edge travelling left and down, a white
      // streak on the edge, focus lines bursting in the panel
      const n = [-0.857, 0.514], m = [0.514, 0.857], proj = pn.poly.map(p => p[0] * n[0] + p[1] * n[1]);
      const s0 = Math.min(...proj), s1 = Math.max(...proj), WIPE = .2, FOCUS = .45;
      const R = rng(31 + k * 17), focus = [];
      for (let i = 0; i < 46; i++) focus.push([i / 46 * Math.PI * 2 + R() * .08, .004 + R() * .012, .36 + R() * .34]);
      let cur = null, lastFx = '', lastX = '';
      return {
        render(t) {
          if (t < pn.in - 1e-6) { if (g.style.display !== 'none') g.style.display = 'none'; return; }
          g.style.display = 'block';
          const url = S.url(t);
          if (url !== cur) { cur = url; img.src = url; G.__pending.push(img.decode().catch(() => DS.err(`panel ${k + 1}: capture frame missing: ${url}`))); }
          const c = pn.cam(t), X = `translate(${f2(pcx)}px,${f2(pcy)}px) scale(${(c.z / ps).toFixed(6)}) translate(${f2(-c.x * ps)}px,${f2(-c.y * ps)}px)`;
          if (X !== lastX) { img.style.transform = X; layer.style.transform = X; lastX = X; }
          const p = pn.P(t); arrow.at(p.x * ps, p.y * ps, !p.hidden);
          const u = pn.slash ? Math.min(1, Math.max(0, (t - pn.in) / WIPE)) : 1, e = 1 - Math.pow(1 - u, 3), s = s0 + (s1 - s0) * e, A = [s * n[0], s * n[1]];
          if (u < 1) {
            const q = [[A[0] + 4000 * m[0], A[1] + 4000 * m[1]], [A[0] - 4000 * m[0], A[1] - 4000 * m[1]]];
            g.style.clipPath = `polygon(${pts([q[0], q[1], [q[1][0] - 6000 * n[0], q[1][1] - 6000 * n[1]], [q[0][0] - 6000 * n[0], q[0][1] - 6000 * n[1]]])})`;
          } else if (g.style.clipPath) g.style.clipPath = '';
          const fk = pn.slash ? 1 - Math.min(1, Math.max(0, (t - pn.in - .06) / FOCUS)) : 0;
          let sv = '';
          if (fk > 0) {
            const R2 = Math.hypot(b.w, b.h) * .62, at = (q, r) => `${f2(pcx + Math.cos(q) * r)},${f2(pcy + Math.sin(q) * r)}`;
            for (const [ang, w, r0] of focus) sv += `<polygon points="${at(ang - w, R2 * 1.2)} ${at(ang + w, R2 * 1.2)} ${at(ang, R2 * r0 * (1 + .3 * (1 - fk)))}" fill="${INK}"/>`;
            if (u < 1) sv += `<line x1="${f2(A[0] + 3000 * m[0])}" y1="${f2(A[1] + 3000 * m[1])}" x2="${f2(A[0] - 3000 * m[0])}" y2="${f2(A[1] - 3000 * m[1])}" stroke="${PAPER}" stroke-width="34"/>`;
            sv = `<g opacity="${f4(Math.min(1, fk * 1.15))}">${sv}</g>`;
          }
          if (sv !== lastFx) { fx.innerHTML = sv; lastFx = sv; }
        },
      };
    });
    return {
      render(t) {
        const on = t >= panels[0].in - 1e-6 && t < OUT + SLIDE;
        page.style.display = on ? 'block' : 'none';
        if (!on) return;
        halves.forEach((h, k) => { const sl = slideOf(k, t); h.style.transform = sl ? `translateX(${f2(sl)}px)` : ''; });
        items.forEach(it => it.render(t));
      },
    };
  }

  DS.scene('ep3', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('compose');
      const OUT = M('ep3_panels_out'), OFFER = M('ep3_offer_card'), REACH = M('ep3_reach');
      const FU = M('ep3_fu'), SION = M('ep3_sion'), HA = M('ep3_ha'), FOUT = M('ep3_fusion_out'), CAFE_T = M('ep3_cafe'), PHONE = M('ep3_phone');
      const TALK = DS.boxAt(S, 'talk'), PRIM = DS.boxAt(S, 'primary');
      // a box of the frame up at t, or null (S.box falls back to an earlier frame's: the card would outlive the click)
      const own = (name, t) => { const f = S.at(t); return (f && f.boxes && f.boxes[name]) || null; };

      /* ---- a: the manga page ---- */
      const KEYS = ['ep3_sofia', 'ep3_kwame', 'ep3_jana'];
      const panels = [1, 2, 3].map(k => {
        const Sk = DS.track('hb' + k), key = KEYS[k - 1], n = DS.n(key), beat = DS.talk(n), IN = M(`ep3_panel${k}_in`), CLK = M(`ep3_hb${k}_click`);
        const talk = DS.boxAt(Sk, 'talk'), tb = Sk.box('talk', beat.release), cb = Sk.box('card', CLK - .05);
        if (!cb || !tb) DS.err(`ep3: capture hb${k} has no card at its click or no "Hold to talk"`);
        // panel 1: his hand comes to "Hold to talk" (the capture's hover) and holds it; panels 2 and 3: it is already
        // holding it when the panel slashes in (the press is before the panel exists); then the card's yes
        const P = DS.pointer({ machine: 'hb' + k, rest: k === 1 ? [a, tb ? tb.x + tb.w + 60 : 1096, tb ? tb.y - 140 : 524] : [a, tb ? tb.x + tb.w / 2 : 936, tb ? tb.y + tb.h / 2 : 671] });
        if (k === 1) DS.hold(P, Sk, n); else P.talk(n, talk);
        DS.press(P, Sk, 'primary', CLK, { name: 'Yes, send it' });
        // each panel's camera, level and held still (the window's own width, centred; its height cropped to what the
        // panel needs, from the card's words at its click to the bottom of "Hold to talk": his words in the composer,
        // his bubble, the card, the click, the record): panel 1 (tall) at about 1.9; panels 2 and 3 (short) at about 1;
        // the windows are portrait (460 wide), so the app's own ground fills either side of them
        const poly = POLY[k - 1], bh = bbox(poly).h, cw = Sk.css[0], ch = Sk.css[1];
        const top = cb ? cb.y + (k === 1 ? -20 : 44) : 0, bot = tb ? tb.y + tb.h + 14 : ch;
        const z = Math.min(Sk.ceil, bh / (bot - top)), vh = bh / z, cy = Math.max(vh / 2, Math.min(ch - vh / 2, bot - vh / 2));
        const cam = DS.cam({ x: cw / 2, y: cy, z, r: 0 });
        // the proof spans start after the slam's hit (panel 1) and the slash (panels 2 and 3): the VFX layer's own
        const proof = [IN + (k === 1 ? 1.6 : .5), OUT];
        const corner = k === 1 ? [MG + 26, H - MG - 26 - 64] : [poly[0][0] + 30, poly[0][1] + (k === 2 ? 24 : 18)];
        return { S: Sk, P, poly, in: IN, cam, proof, slash: k > 1, stamp: DS.ov(`ep3_panel${k}`).text, corner,
          label: `panel ${k} (${Sk.name}): ${key}` };
      });
      this.page = mangaPage(root, panels, { out: OUT, scene: this.id });

      /* ---- b-d: the app ---- */
      // his hand in the app (the page covers it until the panels clear): right of the column; it reaches for the
      // shortcut card's yes as he says "Can you?" and clicks on HA!; "Tom's Brompton." (straight from the click: the
      // capture's hover would leave a short trip); Tom's card's yes
      const P = DS.pointer({ rest: [a, 1096, 524] });
      const hv = S.frames.find(f => f.t >= REACH && f.t <= HA && f.state && f.state.hover === 'primary');
      const reachEnd = hv ? hv.t - .01 : REACH + .7;
      P.to(reachEnd, PRIM, { d: Math.min(1, Math.max(.6, reachEnd - REACH)), name: 'Yes, make it' });
      P.click(HA, PRIM, { name: 'Yes, make it' });
      P.talk(DS.n('ep3_tom'), TALK);
      DS.press(P, S, 'primary', M('ep3_tom_click'), { name: 'Yes, go ahead' });

      // the framings: the montage (z 2: the composer and the thread above it), the d7 fusion framing (the card at
      // z 1.72, its top 260 px down: room for the title), the meme framing on the kept line (rolled; DS.fit keeps the
      // rolled frame on the capture), held still from the crash's end (through ep3_fused_hold) to the aura's fade.
      // Both read from the capture's boxes.
      const MONT = { x: 640, y: 430, z: 2.0, r: 0 };
      const cardB = S.box('card', HA - .02), keptB = own('kept', HA + .5), liveB = own('live', HA + .5);
      const FUS = { x: 640, y: cardB ? cardB.y + (540 - 260) / 1.72 : 358, z: 1.72, r: 0 };
      const META = { x: 640, y: keptB ? (liveB ? (keptB.y + liveB.y + liveB.h) / 2 : keptB.y + keptB.h / 2) : 470, z: 2.4, r: 3 };
      if (!cardB || !keptB) DS.err('ep3: the capture has no shortcut card before HA! or no kept line after it');
      const camC = DS.cam(MONT, [{ at: OFFER, to: FUS, ease: 'move', d: 1.0 }, { at: HA, to: META, ease: 'crash' }]);
      const shotC = DS.shot(S, { at: a, cam: camC, pointer: P, meme: true, proof: [[OUT, OFFER]], label: 'the app (compose): the offer, the fusion' });
      this.run = DS.run(root, [
        shotC,
        DS.shot(S, { at: FOUT, cam: MONT, pointer: P, proof: [[FOUT, CAFE_T]], label: 'the app (compose): Tom' }),
        // the proof in the world: Tom's phone on a cafe table (its screen wakes on ep3_phone, frame 25)
        { src: CAFE.still, bl: { id: CAFE.id }, blClock: t => CAFE.wakes + (t - PHONE) * 24, at: CAFE_T, tripod: true },
      ], e, { scene: this.id });
      this.title = DS.slam(root, 'ep3_title', { lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 });
      // "Can you?" is said aloud as he reaches (off the app): D's subtitle, low under the card, clear of the composer's
      // placeholder
      this.subs = DS.subs(root, ['ep3_can'], { place: () => ({ cx: 1100, bottom: 1062 }) });

      // the fusion: the comp's clock puts FU at its .3 s; SION and HA! on their marks; the aura fades on ep3_fusion_out
      // and the cut takes it. The chips and the card are the capture's boxes under the camera; after the click the
      // "card" is the kept line and the run's line under it. A rolled camera turns the comp's iframe with it.
      const T0 = FU - .3;
      this.fusion = DS.overlay(root, 'fusion', { z: 45 });
      this.FUSION = t => {
        if (t < FU - .06 || t >= FOUT - 1e-6) return null;
        const c = DS.camAt(shotC, t), r = c.r || 0, ar = Math.abs(r) * Math.PI / 180;
        const s = r ? Math.cos(ar) + 16 / 9 * Math.sin(ar) : 1;       // the turned comp still covers the frame
        const flat = { x: c.x, y: c.y, z: c.z / s, r: 0 };
        const R = b => { const q = DS.rectToFrame(S, flat, b); return [q.x, q.y, q.w, q.h].map(v => +v.toFixed(1)); };
        const tc = Math.min(t, HA - .02);
        const nodes = ['chip1', 'chip2', 'chip3'].map(n => R(S.box(n, tc)));
        const cb = own('card', t), kb = own('kept', t);
        const card = cb ? R(cb) : kb ? R(union(kb, own('live', t))) : R(S.box('card', tc));
        const st = { t: +(t - T0).toFixed(4), fu: .3, sion: +(SION - T0).toFixed(4), ha: +(HA - T0).toFixed(4), out: +(FOUT - T0).toFixed(4), nodes, card };
        return { st, X: r ? `translate(960px,540px) rotate(${r.toFixed(4)}deg) scale(${s.toFixed(5)}) translate(-960px,-540px)` : '' };
      };
    },
    render(t) {
      this.run.render(t);
      this.page.render(t);
      this.title.render(t);
      this.subs.render(t);
      const f = this.FUSION(t);
      this.fusion.render(f && f.st, f && f.X);
    },
  });

  DS.scene('qc3', DS.qcScene(3));
})();
