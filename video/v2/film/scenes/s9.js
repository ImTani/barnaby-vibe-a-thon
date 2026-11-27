/* 9. Goodnight. The shop at 18:40, Lisbon at 20:07, the titles, the end card (v5: V5_PLAN decision 7 and scene 9;
 * v4: FIX_PLAN D5 and section 3, proposal 6 "as written").
 * The shop (Blender s9_shop_night: glasses folded on the keyboard, the lamp, the PC): Martin's "Night, Barnaby." (o.s.,
 * coat, keys), "Goodnight, Martin.", the 2009 LCD's slow fade with its colours washing out (the director liked it:
 * v4's timing exactly), dark with the lamp (shop_sleep), Barnaby's bell up full on the sleeping screen (shop_bell):
 * Blender's own light, re-timed on blClock (the camera is locked, only the light moves), now at the film's full frame
 * rate (the engine's frame blending, v5). A dissolve to Lisbon (s9_lisbon_night): "Night, Barnaby." / "Goodnight,
 * Theo.", then his screens SNAP off (decision 7: about 0.1 s each, a modern panel), the left monitor (lis_off1), the
 * right one (lis_off2), the laptop a beat later (lis_off_laptop), the room's light dropping a little with each; then
 * his bell comes up on the sleeping main monitor (lisbon_bell). Blender renders one slow dim of all three, so the
 * snaps are composited: per-screen masks over its frames (73: all on; 133: all off), and the room cross-fades to the
 * dark frame in three steps, held at one exposure (Blender's +0.8 EV adaptation is graded back out, so the room ends
 * a little darker than it began, as it should). The two desks side by side, the bell once, "Barnaby" / "Every system
 * deserves a butler." / the new desk fades / "Even the old ones.": unchanged.
 * The end card (about 9 s, two beats, no revision plate) in one type scale: 48 px for the name only, 32 px for every
 * line that is read, 24 px for the Synapse steps and their times, the credits and the small print; hierarchy from the
 * grid, weight and colour. Beat 1 (end_card): the mark, "Barnaby", the line, the four verbs, each with its Synapse step
 * and the run's real time. Beat 2 (end_beat2): Built on Synapse, what it is, the shop's own figures (Thursday and
 * Tuesday), then the repo, the event, the voices and the small print with the staging disclosure. Every figure is read
 * from the canonical run (data/film-run.js, look/synapse/data/run.js), never typed. -> black. */
(function () {
  const C = CUES.scenes[8], S = C.start, E = C.end;
  let run, rightOff, shade, title, mark, tag, old, card, beat1, beat2;
  const LOCK_TOP = 396;          // the lockup's top: its cap height sits on the frame's centre line, the hand below it
  const REPO = 'github.com/ImTani/barnaby-vibe-a-thon';   // the public repo (confirmed by the coordinator)
  /** Theo's hand, written on: word by word, left to right, behind a soft-edged mask at a pen's pace (each word's time
   * by its letters, a short lift of the pen between words). h = {e, wd: [{e, n}]}; a = start, d = the whole line,
   * k = the titles' fade (1 = up). Word widths are measured once, laid out in the loaded hand. */
  function write(h, t, a, d, k) {
    h.e.style.opacity = k.toFixed(4);
    const LIFT = .09, F = 30, letters = h.wd.reduce((s, w) => s + w.n, 0), per = (d - LIFT * (h.wd.length - 1)) / letters;
    let at = a;
    for (const w of h.wd) {
      if (!w.px) w.px = w.e.offsetWidth;
      const dur = w.n * per, u = clamp((t - at) / dur), x = u * (w.px + F);
      const m = u >= 1 ? 'none' : `linear-gradient(90deg, #000 ${(x - F).toFixed(1)}px, rgba(0,0,0,0) ${x.toFixed(1)}px)`;
      w.e.style.webkitMaskImage = m; w.e.style.maskImage = m;
      at += dur + LIFT;
    }
  }
  /** A Blender clock through [film time, frame] points (linear between them, 1x outside): the light re-timed. */
  const through = pts => t => {
    if (t <= pts[0][0]) return pts[0][1] + (t - pts[0][0]) * 24;
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, fa] = pts[i - 1], [b, fb] = pts[i]; return fa + (fb - fa) * (t - a) / (b - a); }
    const [l, fl] = pts[pts.length - 1]; return fl + (t - l) * 24;
  };
  /** Theo's screens snapping off, one after another, over Blender's s9_lisbon_night (which dims all three together
   * over frames 73-133 while its exposure adapts). Layers over the sequence, in source px (the still's 1920x1080, the
   * camera locked, the operator's hand applied by the engine to the layer as to the frame): the dark frame (133) over
   * the whole room at the room's step (each screen takes its share of the light with it), then per screen the lit frame
   * (73) clipped to its glass while it is on and the dark frame (133) clipped to it once it snaps. The dark frame is
   * graded to one exposure (ROOM_K of the lit frame's room level, Blender's adaptation taken out), and so is the
   * sequence after the snaps, frame by frame, while the bell comes up. Screens are listed so the main monitor's masks
   * lie over the laptop's (the laptop's lid runs behind its left edge). */
  const SNAP = .1;                               // a modern panel: off in about 0.1 s (decision 7)
  const ROOM_K = .88;                            // the room after the three snaps: 88 % of its lit level
  const LIT = 28.43;                             // the room's mean level (screens masked out) on frame 73 (measured)
  // the room's level on frames 126-170 as Blender's exposure adapts (measured: 34.5 at 126, 35.8 at 133, 39.7 from 170)
  const roomL = f => f >= 170 ? 39.71 : f <= 126 ? 34.48 : 39.71 - 5.23 * Math.pow((170 - f) / 44, 2);
  const gradeK = f => ROOM_K * LIT / roomL(f);
  const LIS_SCREENS = [
    { mark: 'lis_off_laptop', share: .2, q: [[797, 459], [874, 465], [874, 580], [788, 577]] },
    { mark: 'lis_off2', share: .35, q: [[1296, 418], [1694, 487], [1653, 811], [1271, 667]] },
    { mark: 'lis_off1', share: .45, q: [[866, 393], [1210, 418], [1197, 658], [863, 602]] },
  ];
  function lisOff() {
    const dir = '../world/out/anim/s9_lisbon_night/', ON = dir + '0073.jpg', OFF = dir + '0133.jpg';
    const offs = LIS_SCREENS.map(s => M(s.mark)), done = Math.max(...offs) + SNAP;
    const k133 = gradeK(133).toFixed(4);
    let room, scr;
    const img = (l, src, q, k) => {
      const i = el('img', { attrs: { src, width: 1920, height: 1080, decoding: 'sync' } }, l);
      css(i, { position: 'absolute', left: '0px', top: '0px', width: '1920px', height: '1080px', pointerEvents: 'none', display: 'none',
        clipPath: q ? `polygon(${q.map(p => `${p[0]}px ${p[1]}px`).join(',')})` : 'none', filter: k ? `brightness(${k})` : 'none' });
      return i;
    };
    const show = (i, o) => { if (o <= .001) { if (i.style.display !== 'none') i.style.display = 'none'; return; } i.style.display = 'block'; i.style.opacity = o.toFixed(4); };
    return {
      done,
      build(l) {
        room = img(l, OFF, null, k133);
        scr = LIS_SCREENS.map(s => ({ on: img(l, ON, s.q, null), off: img(l, OFF, s.q, k133), at: M(s.mark), share: s.share }));
      },
      at(t) {
        const live = t < done;                   // after the last snap the sequence itself is dark (frame 133 on)
        const u = s => clamp((t - s.at) / SNAP);
        show(room, live ? scr.reduce((a, s) => a + s.share * u(s), 0) : 0);
        for (const s of scr) { show(s.on, live ? 1 - u(s) : 0); show(s.off, live ? u(s) : 0); }
      },
    };
  }
  Scene({
    id: '9', start: S, end: E, fadeIn: 0,
    build(root) {
      // the frames where Blender's light changes (measured on its renders): s9_shop_night: the LCD fades, its colours
      // washing out, over 99-138, then it and the lamp go out over 138-142, the bell rises over 160-188 (v4's timing,
      // which the director liked; the 138-142 stretch runs at a third of real speed and is frame-blended now).
      // s9_lisbon_night: frame 73 (all on) held until the snaps are done (lisOff composites them), then frame 133 (all
      // dark) on and the bell rising (142-180) by lisbon_bell
      const SHOP = through([[M('shop_night'), 13], [M('shop_dim'), 138], [M('shop_dim') + .5, 142], [M('shop_sleep'), 152], [M('shop_bell'), 188]]);
      const LO = lisOff();
      const LIS = through([[M('lisbon_night'), 73], [LO.done, 73], [LO.done + .001, 133], [M('lisbon_bell'), 180]]);
      run = seq(root, [
        { src: 'world/x_close_night.png', bl: { id: 's9_shop_night' }, blClock: SHOP, at: S },
        { src: 'world/lisbon_03_medium_night.png', bl: { id: 's9_lisbon_night' }, blClock: LIS, at: M('lisbon_night'), fi: .9,
          keepGrade: true, grade: t => t < LO.done ? '' : `brightness(${gradeK(LIS(t)).toFixed(4)})`,
          build: l => LO.build(l), over: t => LO.at(t) },
        // the last move: the two desks, closing gently as the bell rings and the titles come up
        { src: pick('world/s9_two_desks.png', 'world/close_two_desks.png'), at: M('two_desks'), fi: .9, cam: [[M('two_desks'), 960, 540, 1.0], [E, 960, 560, 1.04]],
          build: l => { const seam = el('div', {}, l);       // the join between the two desks: a thin, feathered dark gutter
            css(seam, { left: '924px', top: '0px', width: '72px', height: '1080px', background: 'linear-gradient(90deg, rgba(8,7,6,0) 0px, rgba(8,7,6,.88) 30px, rgba(8,7,6,.88) 42px, rgba(8,7,6,0) 72px)' }); } },
      ], E, { dissolves: true, scene: 9 });
      rightOff = el('div', { cls: 'ov' }, root);     // the new desk fades (right half, soft edge)
      css(rightOff, { background: 'linear-gradient(90deg, rgba(0,0,0,0) 940px, rgba(6,5,4,1) 1010px)', display: 'none' });
      // the titles over the two desks (TITLES.md): the wordmark at the centre of the frame, and under it the line and
      // its coda in Theo's hand (Segoe Print, as on his sticky note: make_note.py), written on word by word; a soft
      // oval scrim keeps them legible over the desks. Styles live here (s9-titles), not in index.html.
      if (!document.getElementById('s9-titles')) el('style', { attrs: { id: 's9-titles' }, html: `
        @font-face{font-family:"TheoHand";src:url("file:///C:/Windows/Fonts/segoepr.ttf") format("truetype"),local("Segoe Print");font-weight:400}
        .s9-titles{display:flex;flex-direction:column;align-items:center;padding-top:${LOCK_TOP}px}
        .s9-titles .lock{display:flex;align-items:flex-end;gap:28px;margin-left:-14px;font:600 124px/1 "Sitka Subheading","Sitka Text",Constantia,Georgia,serif;
          color:#EEEAE1;letter-spacing:-.012em;text-shadow:0 2px 22px rgba(8,7,6,.55)}
        .s9-titles .lock .m{display:block;width:100px;height:100px;margin-bottom:16px;filter:drop-shadow(0 0 18px rgba(211,161,74,.22))}
        .s9-titles .hand{font:400 58px/1.2 "TheoHand","Segoe Print",cursive;color:#F1ECE2;white-space:nowrap;margin-top:58px;
          text-shadow:0 1px 16px rgba(8,7,6,.75)}
        .s9-titles .hand.coda{color:#D3A14A;margin-top:4px;font-size:56px;transform:rotate(-1.6deg) translateX(34px)}
        .s9-titles .hand .wd{display:inline-block;padding:.12em .3em .3em;margin:-.12em -.3em -.3em}
        .s9-titles .hand .sp{display:inline-block;width:.32em}
        .s9-warm{position:absolute;left:-9999px;top:0;visibility:hidden;font:400 40px "TheoHand"}
      ` }, document.head);
      el('span', { cls: 's9-warm', text: 'Every system deserves a butler. Even the old ones.' }, root);
      try { document.fonts.load('400 58px "TheoHand"'); } catch (e) { }
      shade = el('div', { cls: 'ov' }, root);
      css(shade, { background: 'radial-gradient(ellipse 1080px 470px at 960px 600px, rgba(9,8,7,.8) 0%, rgba(9,8,7,.66) 42%, rgba(9,8,7,.3) 72%, rgba(9,8,7,0) 100%)', display: 'none' });
      const T = el('div', { cls: 'ov s9-titles' }, root);
      const words = s => s.split(' ').map(w => `<span class="wd">${w}</span>`).join('<span class="sp"></span>');
      T.innerHTML = `
        <div class="lock"><span class="m"></span><span class="w">Barnaby</span></div>
        <div class="hand">${words('Every system deserves a butler.')}</div>
        <div class="hand coda">${words('Even the old ones.')}</div>`;
      css(T, { display: 'none' });
      title = T.querySelector('.lock');
      tag = { e: T.querySelectorAll('.hand')[0] }; old = { e: T.querySelectorAll('.hand')[1] };
      for (const h of [tag, old]) h.wd = [...h.e.querySelectorAll('.wd')].map(e => ({ e, n: e.textContent.length }));
      mark = T.querySelector('.m'); mark.innerHTML = markSVG('#D3A14A');

      // ---- the end card (v4): warm charcoal, 120 px margins, one rule across both columns; three sizes (48 the name,
      // 32 what is read, 24 the steps, times, credits and small print). Brass only in the mark.
      const FR = window.FILM_RUN, SR = window.SYNAPSE_RUN, flag = r => (SR.revs.find(x => x.rev === r) || {}).flag;
      const VERBS = [
        ['Ask', 'Answers from what your system can already do.', flag('A'), FR.survey.time],
        ['Unlock', 'Asks you for a key to what it could do.', flag('B'), FR.unlocks[0].time],
        ['Compose', 'Turns steps he keeps repeating into one.', flag('D'), FR.compose.time],
        ['Build', 'Writes what’s missing on a copy, and adds it on your click.', flag('E'), FR.build.discover.time],
      ];
      // the shop's own figures: Thursday's first drawing (6 he can use of 23), and Tuesday's (the six, the four keys
      // Martin gave and the room the Build added, of the 24 after it; and the one shortcut Compose made)
      const thu = [FR.survey.exposed, FR.survey.discovered], tue = [FR.survey.exposed + FR.unlocks.length + 1, FR.build.discover.things];
      const nShort = FR.compose && FR.compose.name ? 1 : 0, one = n => (n === 1 ? 'one' : String(n));
      if (VERBS.some(v => !v[2] || !v[3])) window.__errors.push('[s9] the end card is missing a Synapse step or a time from the run');
      if (!document.getElementById('s9-card4')) el('style', { attrs: { id: 's9-card4' }, html: `
        .t-card.v4{display:block;padding:0;background:#1F1E1C}
        .t-card.v4 .b1, .t-card.v4 .b2, .t-card.v4 .foot{position:absolute}
        .t-card.v4 .b1{left:120px;top:104px;width:1040px}
        .t-card.v4 .lk{display:flex;align-items:flex-end;gap:20px;height:64px}
        .t-card.v4 .lk .m{display:block;width:64px;height:64px}
        .t-card.v4 .lk .w{font:600 48px/1 "Sitka Subheading","Sitka Text",Constantia,Georgia,serif;color:#EEEAE1;letter-spacing:-.01em;margin-bottom:6px}
        .t-card.v4 .what{font:400 32px/1.3 "Sitka Text",Constantia,Georgia,serif;color:#C9C2B4;margin-top:22px}
        .t-card.v4 .rule{position:absolute;left:120px;width:1680px;top:300px;height:1px;background:#3B3934;transform-origin:0 50%}
        .t-card.v4 .grow{position:absolute;left:0;top:236px;width:1040px;margin:0;padding:0;border:0;display:grid;grid-template-columns:1fr 1fr;column-gap:64px;row-gap:48px}
        .t-card.v4 b{display:block;font:600 32px/1.15 "Sitka Subheading","Sitka Text",Constantia,Georgia,serif;color:#EEEAE1}
        .t-card.v4 .grow span, .t-card.v4 .b2 span{display:block;font:400 32px/1.32 "Segoe UI Variable Text","Segoe UI",sans-serif;color:#BDB6A8;margin-top:8px;max-width:none;text-wrap:pretty}
        .t-card.v4 code{display:block;margin-top:12px;font:400 24px/1.2 "Cascadia Mono","Cascadia Code",Consolas,monospace;color:#D8D1C3}
        .t-card.v4 code i{font-style:normal;color:#8F897D}
        .t-card.v4 code em{font-style:normal;font-weight:600;color:#EEEAE1;margin-left:20px}
        .t-card.v4 .b2{left:1240px;top:340px;width:560px}
        .t-card.v4 .b2 span.shop{color:#EEEAE1;margin-top:48px}
        .t-card.v4 .foot{left:120px;top:812px;width:1680px;border-top:1px solid #3B3934;padding-top:30px}
        .t-card.v4 .cred{display:flex;gap:56px;margin:0;padding:0;border:0;font:400 24px/1.3 "Segoe UI Variable Text","Segoe UI",sans-serif;color:#C9C2B4}
        .t-card.v4 .fine{margin-top:16px;max-width:none;font:400 24px/1.42 "Segoe UI Variable Text","Segoe UI",sans-serif;color:#ADA699;text-wrap:pretty}
      ` }, document.head);
      card = el('div', { cls: 'ov t-card v4' }, root);
      card.innerHTML = `
        <div class="b1">
          <div class="lk"><span class="m"></span><span class="w">Barnaby</span></div>
          <div class="what">A voice-first butler for the software your business already runs.</div>
          <div class="grow">${VERBS.map(v => `<div><b>${v[0]}</b><span>${v[1]}</span><code><i>synapse build</i> ${v[2]}<em>${v[3]}</em></code></div>`).join('')}</div>
        </div>
        <div class="rule"></div>
        <div class="b2">
          <div class="syn"><b>Built on Synapse</b><span>Synapse reads a system’s code and makes an MCP server of it. Barnaby asks it for one more step at a time, with your say-so.</span></div>
          <span class="shop">At the shop: Thursday, ${thu[0]} of ${thu[1]} things. By Tuesday, ${tue[0]} of ${tue[1]} and ${one(nShort)} shortcut${nShort === 1 ? '' : 's'}.</span>
        </div>
        <div class="foot">
          <div class="cred"><span>${REPO}</span><span>2nd Brain Labs × Geek Room Vibe-a-thon</span><span>Voices: zoonie, sylenthsnares and Tani</span></div>
          <div class="fine">Recreated from a real recorded run: the app screens are the real app’s; the words are the film’s. The hologram, the plan and the bench are illustrations. Quorum and ComfyUI are staged; their counts are real Synapse scans. Martin, Theo and Priya voiced by real people; Barnaby’s voice: ElevenLabs. Spokes&nbsp;&amp;&nbsp;Sprockets is a fictional shop.</div>
        </div>`;
      const cm = card.querySelector('.m'); cm.innerHTML = markSVG('#D3A14A'); markAnim(cm, 0, -100);   // at rest: no ring arcs
      // the build, in reading order: [element, at (s after its beat), beat]
      const q = s => card.querySelector(s);
      beat1 = [[q('.lk'), 0], [q('.what'), .35], [q('.rule'), .65]].concat([...card.querySelectorAll('.grow > div')].map((e, i) => [e, .8 + .14 * i]));
      beat2 = [[q('.b2 .syn'), 0], [q('.b2 .shop'), .45], [q('.cred'), 0, 'credit'], [q('.fine'), 0, 'small_print'], [q('.foot'), -1, 'credit']];
      css(card, { display: 'none' });
    },
    render(t) {
      run.render(t);
      const nd = M('new_desk_fades'), EC = M('end_card'), B2 = M('end_beat2'), out = EC - .75;
      rightOff.style.display = t > nd ? 'block' : 'none';
      rightOff.style.opacity = (.66 * easeInOutSine(P(t, nd, 1.6))).toFixed(3);      // the new desk recedes, not gone
      // titles: the lockup up on the music, then the line written on in Theo's hand;
      // the coda written as the new desk fades; all out together, calmly, gone before the card's dissolve (no double name)
      const tOut = 1 - easeInOutSine(P(t, out, .7));
      const rise = (e, a, d) => { const k = easeOutCubic(P(t, a, d)) * tOut; e.style.opacity = k.toFixed(4); e.style.transform = `translateY(${((1 - easeOutCubic(P(t, a, d))) * 8).toFixed(2)}px)`; return k; };
      const on = t > M('title') - .7 && t < out + .75;
      // the scrim stays down until the card has covered the desks (no lift in the light between the two)
      const sOn = t > M('title') - .7 && t < EC + .75;
      shade.style.display = sOn ? 'block' : 'none';
      shade.style.opacity = (easeInOutSine(P(t, M('title') - .7, 1.4)) * (1 - easeInOutSine(P(t, EC - .1, .8)))).toFixed(3);
      title.parentNode.style.display = on ? 'flex' : 'none';
      rise(title, M('title'), 1.1);
      if (on) { write(tag, t, M('title') + 1.2, 2.1, tOut); write(old, t, M('old_ones'), 1.2, tOut); }
      markAnim(mark, t, M('bell_final') + .55);            // the mark rings once, just after the real bell
      // the end card: a dissolve in over the titles' exit; beat 1 settles in reading order, beat 2 joins it
      const ck = easeInOutSine(P(t, EC - .1, .8));
      card.style.display = ck > .001 ? 'block' : 'none';
      card.style.opacity = ck.toFixed(4);
      if (ck > .001) {
        const settle = (e, a) => { const k = easeOutCubic(P(t, a, .75)); e.style.opacity = k.toFixed(4); e.style.transform = `translateY(${((1 - k) * 10).toFixed(2)}px)`; };
        for (const [e, d] of beat1) {
          if (e.classList.contains('rule')) { const k = easeInOutSine(P(t, EC + d, .7)); e.style.transform = `scaleX(${k.toFixed(4)})`; continue; }   // the rule draws
          settle(e, EC + d);
        }
        for (const [e, d, m] of beat2) {
          const a = (m ? M(m) : B2) + Math.max(0, d);
          if (d < 0) { e.style.borderTopColor = `rgba(59,57,52,${easeOutCubic(P(t, a, .6)).toFixed(3)})`; continue; }   // the foot's rule
          settle(e, a);
        }
      }
      Q.setBlack(easeInOutSine(P(t, M('fade_out'), M('end') - M('fade_out'))));
    },
  });
})();
