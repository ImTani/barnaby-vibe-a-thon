/* 8. Any house. Lisbon, Tue 24 Nov, 09:39-09:43. The second diorama (lisbon_01 wide, the nata and bica) -> the main
 * monitor LIVE (look/lisbon-pc, preset realapp): the browser tile slides in, the real Barnaby app in it (v3: the new
 * UI's Connect form, capture_app.js R13) -> the REAL app full screen (R13, pushed in 2x on the form): Theo types the
 * name, quorum, and the address, http://localhost:8001; then pastes the path as he says "Barnaby, new job." (paste),
 * the pointer goes to Connect and presses it on "memory" (connect) -> the main monitor LIVE (preset quorum): Barnaby's
 * log streams into the tmux pane as Synapse reads Quorum -> Barnaby in Theo's world (the approved still; his line
 * printed as he says it), the push in on its two deadlines in dispute (push_deadlines) -> "Still Theo." -> the render
 * box: the studio monitor LIVE (preset comfy): the queue slides open, the sampler's steps tick on, the pencil test
 * plays; the push in on its 3 waiting (push_queued) -> "Show-off." The disclosure (staged scenes, real scans) sits in
 * clear space on the render box's empty node canvas, no chip; the end card carries it in full. v3: no "The real
 * Barnaby app" label. */
(function () {
  const C = CUES.scenes[7], S = C.start, E = C.end, FI = .5;
  const TL = 'worlds/theo-lisbon.png';
  // R13, the real app's Connect (full frame): every keystroke a captured state. Theo types the name, then the address
  // (the keyboard's sound runs typing .. paste), and pastes the path last, on paste; the pointer to Connect at human
  // speed, hovering on connect_hover, the press on the click (connect). The address typed before the path is
  // composited from the capture: its repo field is laid over from a frame where it is still empty.
  const PRESS = () => sfxT('mouse_click', M('connect'));
  const NAME = 6, URL = 21;
  const R13 = st => appFrame('R13', st);
  function keys() {                                              // [[t, state, overlays]], in order
    const t0 = M('typing'), tp = M('paste'), out = [[M('realapp_full'), 'form_empty'], [t0, 'focus_name']];
    const jit = i => .65 + .7 * rand(i, 92);
    const nameAt = [], urlAt = [];
    let t = t0 + .16; for (let i = 0; i < NAME; i++) { t += .118 * jit(i); nameAt.push(t); }
    const u0 = t + .34, avail = tp - .22 - u0;                  // Tab, Tab to the address, then its 21 keys
    let w = 0; const g = []; for (let i = 0; i < URL; i++) { const x = jit(i + 20) + (rand(i, 93) < .08 ? .9 : 0); g.push(x); w += x; }
    let u = u0; for (let i = 0; i < URL; i++) { u += avail * g[i] / w; urlAt.push(u); }
    nameAt.forEach((a, i) => out.push([a, 'name_' + String(i + 1).padStart(2, '0')]));
    out.push([u0, 'focus_base_url', ['repo_empty']]);
    urlAt.forEach((a, i) => out.push([a, 'base_url_' + String(i + 1).padStart(2, '0'), ['repo_empty']]));
    out.push([tp, 'connect_hover', ['repo_pasted', 'connect_rest']]);         // the path in, its field focused
    out.push([M('connect_hover'), 'connect_hover']);
    out.push([PRESS(), 'connect_pressed'], [PRESS() + .12, 'connect_hover']);
    return out;
  }
  let run, rv, ap, disc, fcur;
  Scene({
    id: '8', start: S, end: E, fadeIn: 0,
    build(root) {
      const qOpen = M('queue') - .3;
      // the main monitor before and as the app's tile slides in (secs: the clock gadget)
      // Barnaby's log streaming into the tmux pane as Synapse reads Quorum (the log pane; later on the room's glass)
      const logState = t => ({ preset: 'quorum', time: '09:40', secs: (2 + Math.floor((t - M('synapse_log')) * 2)) % 60, out: Math.floor(lerp(0, 10.99, clamp((t - M('synapse_log')) / 1.6))),
            say: '', sayK: 0, plan: '', mode: 'thinking', level: 0, notify: 0 });
      const TILE = (appFrame('R13', 'form_empty', 'compact') || {}).file;
      const mainState = t => ({ preset: 'realapp', app: +easeOutCubic(clamp((t - M('realapp') - .05) / .6)).toFixed(4), secs: (40 + Math.floor(t - M('realapp')) + 600) % 60, realapp: TILE });
      const MATCH = pick('world/lisbon_match_day.png', ''), LW4K = pick('world/lisbon_01_wide_day_4k.png', ''), DAY = shotDone('s8_lisbon_day');
      run = seq(root, [
        // the match from Tuesday, the main monitor live on its glass (v2.4: the day's level is set in Blender, lisbon.py
        // DAY_*, so no 2D grade here)
        ...(MATCH ? [{ src: MATCH, at: S, cam: hold(960, 600, 1.12), screen: { src: 'live/lis-main-empty', state: mainState } }] : []),
        // 8.1 with Blender's s8_lisbon_day: one continuous approach that lands on the monitor at 'realapp' for the push
        // (8.2, the nata insert, is the beat SHOTLIST says to drop first; the cup is on the desk in the approach);
        // without it, the 4K wide's pan (or the approved wide) and the nata insert, and a cut into the screen
        ...(DAY ? [{ src: 'world/lisbon_01_wide_day.png', at: MATCH ? S + 1.6 : S, cam: hold(970, 540, 1.0) }] : [
          LW4K ? { src: LW4K, at: MATCH ? S + 1.6 : S, cam: pan((MATCH ? S + 1.6 : S) + .2, M('nata') - (MATCH ? S + 1.6 : S) - .5, 760, 520, 1160, 560, 1.2) }
            : { src: 'world/lisbon_01_wide_day.png', at: MATCH ? S + 1.6 : S, cam: move((MATCH ? S + 1.6 : S) + .4, M('nata') - (MATCH ? S + 1.6 : S) - .6, [970, 540, 1.0], [1000, 560, 1.12], 0) },
          { src: 'world/x_lisbon_detail_day.png', at: M('nata'), cam: hold(880, 580, 1.06) }]),
        // into the main monitor: the approach already shows this live screen on its glass; the room is scaled around it
        // (from just before 'realapp', so the full-screen tile has a beat before the cut to the real app)
        { src: 'live/lis-main-empty', at: M('realapp') - .2, pin: { d: .75 }, cam: [960, 540, 1], state: mainState },
        ...(R13('form_empty') ? [{ src: appKey(R13('form_empty')), at: M('realapp_full'), cam: [1920, 800, 2.0],
          build: l => {
            fcur = cursor(l, 2.1);
            // the composited fields: a field's look taken from another captured state (image px boxes)
            const fld = st => appBox(R13(st), 'field'), img = st => imgPath(appKey(R13(st)));
            const OV = { repo_empty: [fld('focus_repo'), 'name_06'], repo_pasted: [fld('focus_repo'), 'repo_22'], connect_rest: [appBox(R13('form_empty'), 'connect'), 'base_url_21'] };
            ap = { ov: {} };
            for (const k in OV) {
              const [b, from] = OV[k]; if (!b || !R13(from)) continue;
              const d = el('div', {}, l), p = 8;
              css(d, { position: 'absolute', left: (b.x - p) + 'px', top: (b.y - p) + 'px', width: (b.w + 2 * p) + 'px', height: (b.h + 2 * p) + 'px', display: 'none',
                backgroundImage: `url("${img(from)}")`, backgroundPosition: `${-(b.x - p)}px ${-(b.y - p)}px`, backgroundSize: '2560px 1440px', zIndex: 4 });
              ap.ov[k] = d;
            }
          },
          over: (t, l, lt, s) => {
            const it = run.list.find(x => x.s === s), K = ap.K || (ap.K = keys());
            (it.sw = it.sw || appSwap(it, K.map(k => [k[0], 'R13', k[1]])))(t);
            let on = []; for (const k of K) if (t >= k[0] - 1e-6) on = k[2] || [];
            for (const k in ap.ov) { const v = on.includes(k); if ((ap.ov[k].style.display !== 'none') !== v) ap.ov[k].style.display = v ? 'block' : 'none'; }
            // Theo's pointer: off the form while he types, then to Connect at human speed, the press on its click
            const cb = appBox(R13('connect_hover'), 'connect'), from = Math.max(M('paste') + .2, PRESS() - 1.3);
            if (!cb || t < from || t > PRESS() + .6) { fcur.at(0, 0, false); return; }
            const c = hand(t, [from, cb.cx + 300, cb.cy + 230], [{ t: PRESS(), x: cb.cx + 6, y: cb.cy + 4 }]);
            fcur.at(c[0], c[1], true);
          } }] : []),
        // the whole tiling desktop for a second, then an eased push into Barnaby's log pane, held
        { src: 'live/lis-main', at: M('synapse_log') - .1, cam: move(M('synapse_log') + .9, 1.4, [960, 540, 1], [600, 700, 1.6], 0),
          state: logState },
        // his world opens out of his pane on the main monitor and, on "And the render box?", closes back into it
        { src: TL, at: M('theo_world'), cam: move(M('push_deadlines'), 1.0, [960, 540, 1], [1650, 700, 2.1], 0), open: { x: 1650, y: 540, d: .6 }, close: { x: 1650, y: 540, d: .6 },
          build: l => { rv = reveal(l, TL, [[1466, 884, 1840, 912], [1467, 922, 1846, 950], [1467, 959, 1604, 987]], { color: '#14110E', a: V(45), b: VE(45) - .1, chars: [30, 33, 11] }); },
          over: t => rv.render(t) },
        { src: 'live/lis-studio', at: V(48), cam: move(M('push_queued'), 1.0, [960, 540, 1], [270, 420, 2.1], 0),
          state: t => ({ preset: 'comfy', queueOpen: +easeInOutCubic(clamp((t - qOpen + .45) / .55)).toFixed(4), queueHl: +clamp((t - qOpen - .2) / .4).toFixed(3),
            step: Math.min(28, 9 + Math.floor((t - V(48)) * 2)), frame: 123 + 2 * Math.floor((t - V(48)) * 6), secs: 3 + Math.floor(t - V(48)) }) },
        { src: 'world/lisbon_02_medium_day.png', at: V(50), cam: hold(970, 560, 1.12), screen: { src: 'live/lis-main', state: logState } },
      ], E, { scene: 8 });
      // the disclosure, in clear space: the render box's empty node canvas (no box, no chip)
      disc = label(root, 'Quorum and ComfyUI are staged; their counts are real Synapse scans.',
        'left:440px;top:930px;font:400 26px "Segoe UI",sans-serif;color:rgba(236,230,218,.86);letter-spacing:.005em;text-shadow:0 1px 6px rgba(0,0,0,.55)');
    },
    render(t) {
      run.render(t);
      fadeEl(disc, t, V(48) + .5, M('push_queued') + .15, .4, .3);
    },
  });
})();
