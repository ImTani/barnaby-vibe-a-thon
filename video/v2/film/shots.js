/* Film helpers (from the animatic's shots.js): shots laid out on the cue sheet's clock (cues.js, from layout.py).
 * Everything is a pure function of t, as in v1's FRAMEWORK.md: DOM is created once in build(); render() sets every
 * animated property every frame. Coordinates: 1920x1080 stage; cameras are given in SOURCE pixels.
 *
 * A shot's `src` is one of
 *   'world/x.png' 'look/..' 'worlds/..' 'realapp/..' 'rapp/..'   a still (as the animatic). A world still is swapped for
 *        the Blender agent's sequence when ../world/anim/shots.json has a "done" shot that `replaces` it (a key or a
 *        list of keys) over this shot's time (frame = floor((t - start) * 24) + 1, clamped); the camera move and the
 *        grade are then dropped (the light is baked in), unless the item says keepGrade.
 *   'live/shop'  'live/lis-main'  'live/lis-studio'   an approved look-dev page in an <iframe>, driven every frame
 *        through its documented film API (PC / LX) with `state(t, lt)` -> {preset, ...keys}
 *   'comp/<name>'   a worlds2 comp in an <iframe>, driven through window.COMP.render(state) (defaults = approved frame)
 *
 *   V(n) / VE(n)       speech onset / end of voice line n (1-based, cues.json -> voice[n-1].speech)
 *   M('mark')          a picture mark from cues.json -> marks
 *   seq(root, items, end)   a run of shots, each {src, at, fi, fo, cam, grade, blur, fit, z, state, over, build}
 *     at   start time; fi = crossfade-in seconds (0 = cut). A shot stays fully up until the next one has faded in.
 *     cam  [x, y, s] (static) or [[t, x, y, s], ...] keyframes (eased): (x, y) is the source point at frame centre,
 *          s the zoom over "cover" (1 = the image just fills 1920x1080). The view is clamped to the image.
 *     over (t, layer, shotLocalT, shot) per-frame hook for a shot's own overlays (children of layer, in source px).
 *   v2.3, the screens in the room (glassOf):
 *     screen {src, state, k, grade}   a room shot with a quad (Blender per-frame screen_quads, or a still's screen_quad
 *          in shots.json) shows this LIVE page on its monitor's glass, driven by state(t): an emissive layer (a little
 *          soft, lifted, a glow), k a brightness multiplier, grade the shot's colour grade. glassFromStill: a locked-off
 *          sequence without quads uses its still's.
 *     pin {d}   on a live item right after such a room shot: the push into the screen. The room shot (already showing
 *          this page on its glass) is scaled around the glass for d seconds until the glass fills the frame; then this
 *          full-screen item takes over (the same picture). Without a room quad before it, a cut.
 *     open {x, y, d} / close {x, y, d}   a world opens out of his window (a circle reveal), or closes back into it
 *          over the next item (the reveal reversed).
 *     blClock t -> frame   re-time an item's Blender sequence (where only the light moves).
 *
 * ===================================================== v4 (FIX_PLAN.md section 1) ===================================
 * lib/screen.js and lib/lint.js implement this; everything is still a pure function of t. Write a v4 screen beat as:
 * ONE pointer and ONE desk per machine per scene, every 2D desktop shot and every 3D glass driven by that desk, the app
 * in its window from a track, cameras from the desk's framings, worlds opening out of an element of the window.
 *
 *   const P  = pointer('shop', { rest: [S, 700, 470] });       // where his hand is when the scene starts (logical px)
 *   const op = winOpen(M('open_click'), { mode: 'slot' });      // rule 3, the Windows 7 open on that click
 *   P.click(M('open_click'), 'bell').busy(...op.busy)            // the pinned taskbar bell; the busy ring
 *    .talk(10)                                                  // line 10 said by holding "Hold to talk" (rule 11)
 *    .click(sfxT('mouse_click', M('click_unlock')), 'app:primary');
 *   const D  = desk({ pointer: P,
 *     state: t => Object.assign({ preset: 'mon-desktop' }, tick('08:51:58', t - S), op.state(t)),   // the page's keys
 *     app: [[S, null], [op.paint, appTrack('s3')]] });          // what's in his client: blank, then the s3 track
 *   run = seq(root, [
 *     { src: 'world/04_medium_monday.png', at: S, cam: hold(960, 600, 1.12) },     // its glass shows D (automatic)
 *     { src: 'live/shop', at: M('clock'), pin: { d: .8 }, cam: D.move(M('push'), 'whole', 'work') },
 *     { src: 'comp/martin-key', at: M('walk'), open: { from: 'app:bell' }, close: { into: 'app:receipt' }, cam: [960, 540, 1] },
 *     { src: 'live/shop', at: M('back'), cam: D.cam('work') },                  // back to the framing we left
 *     { bl: { id: 's5_afternoon', from: 100 }, at: M('lull'), glassFromStill: true },
 *   ], E, { scene: 3, desk: D });
 *
 * APP TRACKS (rule 12)  appTrack(set, o) -> tr   the real app's 24 fps capture `set` (capture_app.js ->
 *   assets/realapp_v4/track/<set>/manifest.json + its frames), played by film time like a Blender sequence: the frame
 *   up is the last one at or before t (before the first, the first). o.root: another folder of tracks (a scratch test).
 *   tr.at(t) -> frame {t, key, boxes, ...}   tr.key(t)   tr.box(name, t) -> {x, y, w, h, cx, cy} (the app's CSS px)
 *   tr.covers(t)   tr.t0 / tr.t1   tr.css [w, h]   tr.scale (DSF)   tr.px [w, h]   tr.ok (false: not captured yet)
 *   Manifest: {set, size: 'compact' | 'max', css: [460, 578], scale: 3, px: [1380, 1734], theme, fps: 24,
 *     frames: [{file, t | mark (+ dt) | at: 'mark+0.4', boxes: {name: {left, top, width, height}}, press?, state?}]}
 *     (or the track's own t0 / mark and one frame per film frame); `file` is relative to the set's folder; `press`
 *     names a button shown pressed (the lint checks it against the hand's presses).
 *
 * THE POINTER (rule 10)  pointer(machine, o) -> P, one per machine ('shop', 'lisbon': the desk's logical px, drawn by
 *   the page so it scales with the camera; 'plan' or any other: a comp layer's px, drawn with P.draw(layer)).
 *   o.rest [t, x, y] (required: where it is at t). Targets: [x, y], a page box id ('bell' = 'tb:bell', 'icon:barnaby',
 *   'nav:po', 'caps:close', 'client', 'window'...: look/shop-pc/os.js BOXES), 'app:<box>' (a box of the capture in his
 *   window at that moment), or a function t -> [x, y]. Options on any act: {dx, dy, pick: [u, v], d, name}.
 *   P.click(t, target)          press at t: the hand travels 0.6-1.0 s (by distance; o.d to choose), eased on a slight
 *                               arc, arrives >= 0.15 s before the press, button down 0.12 s, then rests there
 *   P.dblclick(t, target)       two presses 0.16 s apart (Theo's desktop icon)
 *   P.hold(a, b, target)        press at a, release at b (rule 11)   P.talk(n[, 'app:talk'])  = hold(talk<n>,
 *                               talk<n>_up, ...) on the v5 clock (its talk beat, below), else hold(V(n), VE(n), ...)
 *   P.to(t, target)             arrive at t (a rest off text)        P.busy(a, b)  the busy ring
 *   P.hide(t) / P.show(t, at) / P.jump(t, at)   only on a cut (the lint warns otherwise)
 *   P(t) -> {x, y, busy, down, hidden, hover, pressed}   P.cursor(t) -> the page's cursor key   P.clicks -> [{t,
 *   presses, releases, target, double, hold, x, y}] (the foley's times; `render.js clicks` prints them all)
 *   P.draw(layer[, scale 1.5]) -> over-hook t => ...   the same 2009 arrow on Martin's plan
 *   A trip shorter than 0.6 s (or longer than 1.0) is planned anyway and reported by the lint ('hand').
 *
 * THE DESK (rule 4)  desk(o) -> D, a machine's screen as ONE state function. o.src 'live/shop' (default); o.state
 *   t -> the page's keys (look/shop-pc/os.js STATE CONTRACT: barnaby, barnabyK, barnabyMax, theme, focus, sel, page,
 *   po, reports, time, secs, ...); o.pointer P (sets cursor, hover and press: never set `cursor` yourself); o.app a
 *   track, a capture key ('rapp4/...', a v3 'compact/...' file), null (the blank client), t -> any of those, or a
 *   schedule [[t, app], ...]; it becomes the page's appSrc. o.targets {name: box id}; o.map (s, t) -> s last.
 *   D(t) -> the page state (use it as an item's state, a room's screen, or give seq {desk: D}: then every room shot
 *   with a glass shows D, and every item of D's src without a state uses D)
 *   D.point(t, spec) -> [x, y, r] source px   D.rect(t, name) -> {x, y, w, h}   D.appAt(t) -> {key, track, frame}
 *   D.frame('whole' | 'work' | 'card', t, {on, s, dx, dy, keep}) -> [x, y, s]: s=1; s=1.25 his window whole in width
 *     with its left edge, Theo's columns and the taskbar; s<=1.5 on a card (on: 'app:card' or [x, y]) with his
 *     window's edge and Theo's page kept in frame (rule 7)
 *   D.cam(name, x) -> an item cam held on that framing   D.move(a, from, to, x) -> one eased move (camMove's rules)
 *   D.clamp([x, y, s], t, {keep: 160}) the desktop clamp (inside the desktop, s <= 1.5, >= keep px of Theo's page
 *     left of his window while it sits in its slot)
 *   The page is measured in a hidden copy (no effect on the frames); the glass composites the 1280x720 desktop.
 *
 * CAMERAS (rules 6-8)  camMove(a, from, to, {on: 'screen' | 'plan', d}) one eased move (easeInOutSine), at least
 *   0.6 s, no faster than 0.25 scale/s on screens (0.35 on plans) and a third of the frame a second; holds before and
 *   after. camHold(x, y, s). screenCam(x, y, s) caps s at 1.5; planCam(x, y, s) at 1.6.
 *   winOpen(c, {mode, lag, grow, blank}) -> {k, state(t), painted(t), paint, busy}; winClose(c) -> {k, state(t)};
 *   tick('08:51:58', dt) -> {time, secs} (as the page's PC.tick).
 *
 * WORLDS (rule 15)  open: {from: spec, d} on the world item opens the circle out of an element of the screen item
 *   before it, under that item's camera at that moment (spec 'app:bell', 'app:live', 'desk:tb:bell', [x, y] source px
 *   of that item, or t -> [x, y, r] frame px); the brass mark at its heart has the element's size. close: {into: spec,
 *   d} closes it back into an element of the screen item after it, under that item's camera. {x, y} still works (v3).
 *
 * THE ROOM (rules 4, 15)  glass: 'world/04_medium_monday.png' (or a shot id) borrows that still's quad (the same
 *   camera: 06_medium_dusk, s5_afternoon, s6_lamp_on); glassFromStill: true uses the item's own still's. Any room
 *   item with a glass can be pushed through (pin on the next live item).
 *   bl: 'id' | {id, from = 1, rate = 1, to} plays that Blender shot, any scene's, on the item's own clock (frame =
 *   from + (t - at) * 24 * rate, held on `to`); src may be left out (the still it replaces).
 *
 * THE LINT  render.js test / at / sheet / verify print it for the shots on screen at those times; `render.js lint
 *   [t0 t1]` for the film or a range; --scenes=a.js,b.js renders scratch scenes instead of the film's. Kinds: cap,
 *   upscale, detail, establish, still, bare, speed, pan, short, moves, drift, hold, ladder, pin, open, world-hold,
 *   glass, continuity, cause, cut-cause, cursor, hand, foley, press, engine, stepped, keys (v5). window.lint(a, b,
 *   {at}) in the page; render.js lint --kinds=stepped,keys for some.
 *
 * ===================================================== v5 (.demo/review/v4_fix/V5_PLAN.md) =========================
 * FRAME BLENDING (time-stretched Blender light: "the screen dimming down is also rendered at a low frame rate")
 *   Where an item's Blender clock runs slower than 0.95x (blClock, bl: {rate < 1}, events spread apart), each Blender
 *   frame used to be held for 2+ film frames. Now the two neighbouring frames are cross-faded by the fractional
 *   position, so the light moves on every film frame. On by default where the shot's camera is locked: the manifest's
 *   own word (camera: 'locked' | 'static' | 'held' | 'moving', or camera_moves: [[f0, f1], ...]), else its notes
 *   ("Held", "Static camera" and no approach / push / pan / dolly / zoom). Per item: blBlend: false (off), true (on
 *   even with a moving camera: a soft cross-fade instead of a step).
 *     { src: 'world/x_close_night.png', bl: { id: 's9_shop_night' }, blClock: SHOP, at: S }           // blends
 *     { bl: { id: 's8_lisbon_day' }, at: A, blClock: t => 28 + (t - A) * 12, blBlend: true }         // forced on
 *   blendAt(it, t) -> {n, u} (frame n, n + 1 over it at opacity u)   blRate(it, t)   blLocked(shot)(frame)
 *   window.BL_BLEND = false turns it off everywhere (render.js --no-blend: v4's look, to compare).
 *
 * THE GLASS GRADE (Lisbon: the window composited on Theo's monitor "doesn't have the same lighting from the window
 *   as the real monitor ... a little color matching with the monitor just to its right")
 *   glassGrade: {...} on a room item with a glass (or on its screen, or seq's o.glassGrade for every glass in the seq;
 *   false: none). The composited screen takes the room's levels, its window sheen, its softness:
 *     match    [x, y, w, h] | [[x, y] x 4]   a reference screen in the item's own still (1920x1080 frame px, as the
 *              screen quads): its black and white points (the darkest 5 %, the brightest 1 %) become the glass's
 *              levels, and its sheen (its black level over its u, v: a fitted plane) the light (below)
 *              | {src: 'world/<still>.png', rect | quad}   measured on another still (for a moving Blender shot)
 *              | {black: [r, g, b], white: [r, g, b], field?, lift?}   given as numbers (0-255): no measuring
 *     content  {black, white}   the live page's own levels (default a dark UI: [26, 26, 26] and [238, 236, 230])
 *     light    'match' (the default with a match: the reference's own sheen, in the glass's u, v)
 *              | {from: 'left' | 'top-left' | ... | [x, y] (the window, in still px) | degrees, glare: 0..1 (the lift
 *                at the near edge, default .12), color: [r, g, b], falloff: 0..1 (darker at the far edge)} | null
 *     glare    a number: the sheen's strength whatever its source (.5 halves the measured one)
 *     strength 0..1 (default 1)   sat (default .92)   soft (blur in FRAME px, default .6)   glow (the share of the
 *              emissive halo that stays, default .5: a daylit room swallows it)
 *   It fades out over a push through the glass (pin), so the full-screen item after it is the plain page. The
 *   reference is measured once before __ready (main.js waits on window.__waits).
 *     { src: 'world/lisbon_02_medium_day.png', at: V(50), cam: hold(970, 560, 1.12),
 *       glassGrade: { match: [[1296, 412], [1694, 494], [1676, 794], [1281, 672]] } }    // the monitor on its right
 *     { src: 'world/04_medium_monday.png', ..., glassGrade: { match: { black: [30, 28, 26], white: [214, 210, 200] },
 *       light: { from: [300, 160], glare: .1 } } }                                      // the shop PC: numbers
 *   (Without it the glass is as v4: its blur(.7px) runs before the corner pin, ~.1 px on a 330 px glass.)
 *
 * KEYSTROKES  lib/keys.js reads cues.json -> keys (audio/layout.py with audio/typist.py: every typed field, each key
 *   with its time) for the page (typingOf, typedAt, typedFrac, typedFields, keyFocus, keysIn, KEYS) and for node
 *   (require('./lib/keys.js').load(cues): capture_app.js, the foley). typedFields(t, {kb: 'lisbon'}) is a capture's
 *   state.typed ({name, repo, base_url}); typedFrac(id, t) a page key such as the Lisbon shell's `type`. The lint
 *   (keys) checks each capture shows its field as the keys type it, and that every key has its sound (a cue with
 *   keys: <id>, as layout.py writes them, or one key cue within 30 ms); render.js keys [t0 t1] lists every key,
 *   render.js clicks --keys prints {pointers, keys} for one foley pass.
 *
 *   For the captures (capture_app.js): type each field from the same schedule (typedFields(t, {kb}) at the frame's
 *   film time: every key at or before it) and write it as the frame's state.typed {name, repo, base_url}; the keys
 *   check compares every film frame the track covers with the schedule (a frame early or late is reported).
 *
 * THE TALK BEAT (decision 4: press, "Listening..." ~0.7 s, then the words)  P.talk(n, target) presses on the clock's
 *   own beat for held line n: marks talk<n> (the press, ~0.72 s before the first word) and talk<n>_up (the release,
 *   0.12 s after the last), else the cues.json talk entry ({line, who, how, press, listening, heard, speech, release,
 *   bubble}); on a clock without them (v4) from the line's onset to its end, as before. x.lead / x.tail still shift
 *   the press and the release on top. talkBeat(n) -> {press, release, bubble, listening, heard, how, who} | null. A
 *   line the clock holds with Space (how: 'space', Theo) gets a lint note (hand) if a pointer holds it. render.js
 *   clicks reports each held line's presses and releases with {line, beat: 'clock' | 'speech', bubble}.
 *     P.talk(11)                       // Martin: presses at talk11 (117.55), releases at talk11_up (122.00)
 *
 * STEPPED MOTION  lint kind 'stepped': a Blender sequence held 2+ film frames a frame (no blend), an app track (or the
 *   capture's own scroll and glides) changing only every N >= 2 film frames, a number in a live page's or a comp's
 *   state moving in steps (a counter, +-1 at a time, is discrete by nature and not reported; typing neither).
 *   render.js steps [t0 t1] scans RENDERED frames (out/frames, --frames=, --video=, or --render at 1/4 size) for
 *   anything holding its picture between changes while it moves, and names what was on screen (lib/steps.js).
 *   App tracks play on their exact frames now: a frame's `frame` / 24, not its 4-decimal t (a third of every v4
 *   track's frames came up one film frame late: a 16 fps judder in every scroll and glide); window.TRACK_TIMING =
 *   'v4' (render.js --track-timing=v4) brings the old timing back to compare.
 */
(function (G) {
'use strict';
const SRC = {
  world: '../world/out/', look: '../look/frames/', worlds: '../look/worlds2/frames/', app3: '../look/app3/frames/',
  scr: '../animatic/assets/screens/', realapp: '../look/lisbon-pc/realapp/', rapp: 'assets/realapp/', rapp3: 'assets/realapp_v3/',
  rapp4: 'assets/realapp_v4/',
};
const SIZE = {
  'world/photo_2009.png': [1500, 1000], 'world/x_close_half_shop.png': [960, 1080], 'world/x_close_half_lisbon.png': [960, 1080],
  'look/shop-pc-12-desktop-16x10.png': [1920, 1200], 'realapp/barnaby-connect.png': [1424, 1277], 'realapp/barnaby-connect-empty.png': [1424, 1277],
  'look/lisbon-02-realapp-main.png': [2560, 1440], 'look/lisbon-03-quorum-main.png': [2560, 1440],
  'look/lisbon-04-comfy-studio.png': [2560, 1440], 'look/lisbon-04-comfy-main.png': [2560, 1440],
  'look/lisbon-03b-quorum-theo-main.png': [2560, 1440], 'look/lisbon-05-night-main.png': [2560, 1440],
};
const LIVE = {
  // s.app: a real-app capture (film/assets/realapp_v3, compact) shown in his window on the 2009 desktop (#barnaby-client)
  // v4: the page's own state contract (look/shop-pc/os.js): appSrc is drawn by the page in the client (pc.pending()
  // resolves when it is decoded); on a page without it, the engine draws it (pcApp), as v3's `app` file still is
  shop: { url: '../look/shop-pc/index.html?state=desktop&blur=0', apply: (w, s) => {
    w.pc.render(w.pc.preset(s.preset || 'desktop', s));
    const own = w.PC && w.PC.DEFAULT && 'appSrc' in w.PC.DEFAULT;
    if (own && w.pc.pending) { const p = w.pc.pending(); if (p && p.then) G.__pending.push(p.catch(() => {})); }
    pcApp(w, s.app || (!own && s.appSrc) || null);
  } },
  'lis-main': { url: '../look/lisbon-pc/index.html?monitor=main', apply: (w, s) => w.desk.render(w.LX.preset(s.preset || 'rest', s)) },
  // s.realapp: a real-app capture (film/assets/realapp_v3) in the browser tile instead of the look-dev's old one
  'lis-main-empty': { url: '../look/lisbon-pc/index.html?monitor=main&realimg=empty', apply: (w, s) => { w.desk.render(w.LX.preset(s.preset || 'rest', s)); lisApp(w, s.realapp); } },
  'lis-studio': { url: '../look/lisbon-pc/index.html?monitor=studio', apply: (w, s) => w.desk.render(w.LX.preset(s.preset || 'rest', s)) },
};
const path = key => {
  if (key.startsWith('rapp/')) return SRC.rapp + key.slice(5);
  if (key.startsWith('rapp3/')) return SRC.rapp3 + key.slice(6);
  if (key.startsWith('rapp4/')) return SRC.rapp4 + key.slice(6);
  const i = key.indexOf('/'); return SRC[key.slice(0, i)] + key.slice(i + 1);
};
const sizeOf = key => {
  if (key.startsWith('rapp/')) return SIZE['realapp/barnaby-connect.png'];
  if (key.startsWith('rapp3/full/')) return [2560, 1440];             // the real app, full frame (1280x720 CSS at 2x)
  if (key.startsWith('rapp3/compact/')) return [920, 1156];          // his window on the 2009 desktop (460x578 CSS at 2x)
  if (key.startsWith('rapp4/')) { const px = G.capturePx && G.capturePx(key); if (px) return px; }
  const wf = G.WORLD_FILES && key.startsWith('world/') && G.WORLD_FILES[key.slice(6)];
  return wf || SIZE[key] || [1920, 1080];
};
/** The first world still of `keys` that exists on disk (render.js lists ../world/out as window.WORLD_FILES): the
 * Blender agent's new stills swap in when they land, the approved ones stand in until then. */
const pick = (...keys) => { const wf = G.WORLD_FILES; if (!wf) return keys[keys.length - 1]; return keys.find(k => !k.startsWith('world/') || wf[k.slice(6)]) || keys[keys.length - 1]; };
const isRoom = key => key.startsWith('world/');
const isLive = key => key.startsWith('live/') || key.startsWith('comp/') || key.startsWith('syn/') || key.startsWith('film/');

const V = n => CUES.voice[n - 1].speech[0];
const VE = n => CUES.voice[n - 1].speech[1];
const M = k => { const v = CUES.marks[k]; if (v == null) throw new Error('no mark ' + k); return v; };

/* ---- the Blender agent's sequences (../world/anim/shots.json; render.js injects it as window.BLENDER at load) ---- */
const FILM_FPS = 24;
function blenderManifest() {
  if (G.BLENDER !== undefined) return G.BLENDER;
  try { const x = new XMLHttpRequest(); x.open('GET', '../world/anim/shots.json', false); x.send(); G.BLENDER = x.status === 0 || x.status === 200 ? JSON.parse(x.responseText) : null; }
  catch (e) { G.BLENDER = null; }
  return G.BLENDER;
}
/** A sequence's clock: frameAt(t) (1-based, clamped) and the film times of its first and last frames. */
function seqClock(s, fps = FILM_FPS) {
  if (s.__clock) return s.__clock;
  const pts = [];
  for (const k in s.events || {}) if (CUES.marks[k] != null) pts.push([CUES.marks[k], +s.events[k]]);
  pts.sort((p, q) => p[0] - q[0]);
  let frameAt;
  if (!pts.length) frameAt = t => (t - s.start) * fps + 1;
  else frameAt = t => {
    if (t <= pts[0][0]) return pts[0][1] + (t - pts[0][0]) * fps;
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) {
      const [ta, fa] = pts[i - 1], [tb, fb] = pts[i]; return tb > ta ? fa + (fb - fa) * (t - ta) / (tb - ta) : fb;
    }
    const [tl, fl] = pts[pts.length - 1]; return fl + (t - tl) * fps;
  };
  // the film times of frame 1 and the last frame (outside the events the clock runs 1:1)
  const tOf = f => {
    if (!pts.length) return s.start + (f - 1) / fps;
    if (f <= pts[0][1]) return pts[0][0] - (pts[0][1] - f) / fps;
    const l = pts[pts.length - 1]; if (f >= l[1]) return l[0] + (f - l[1]) / fps;
    for (let i = 1; i < pts.length; i++) if (f <= pts[i][1]) { const [ta, fa] = pts[i - 1], [tb, fb] = pts[i]; return fb > fa ? ta + (tb - ta) * (f - fa) / (fb - fa) : tb; }
    return l[0];
  };
  return (s.__clock = { frame: t => clamp(Math.floor(frameAt(t) + 1e-6), 1, s.frames), frameF: t => clamp(frameAt(t), 1, s.frames),
    t0: tOf(1), t1: tOf(s.frames) + 1 / fps, anchored: pts.length > 0 });
}
/** v5: is a Blender shot's camera locked off (only the light or small things move)? The manifest's own word first
 * (camera: 'locked' | 'static' | 'held' | 'moving', or camera_moves: [[f0, f1], ...] for the frames where it moves),
 * else its notes ("Held", "Static camera", "locked off" and no approach / push / dolly / pan / orbit / crane / zoom).
 * Returns f -> boolean (locked at Blender frame f). */
function blLocked(s) {
  if (!s) return () => false;
  if (s.__locked) return s.__locked;
  let f;
  const cam = typeof s.camera === 'string' ? s.camera.toLowerCase() : null;
  if (Array.isArray(s.camera_moves)) f = n => !s.camera_moves.some(r => n >= r[0] - 1 && n <= r[1] + 1);
  else if (cam) { const v = /lock|static|held|still/.test(cam); f = () => v; }
  else {
    const n = String(s.notes || '');
    const moving = /\b(approach|push(es|ing)?|dolly|pans?|panning|orbit|crane|zoom(s|ing)?|tracking shot|camera moves?)\b/i.test(n);
    const held = /\b(held|static camera|locked(-| )off|locked camera|camera locked)\b/i.test(n);
    f = () => held && !moving;
  }
  return (s.__locked = f);
}

const UNUSED = ['x_key_rack'];                   // the key has its moment already (the drop, the mug, the lamp)
function blenderFor(key, a, b, scene) {
  const m = blenderManifest();
  if (!m || !m.shots || !key.startsWith('world/')) return null;
  let best = null, bestOv = 0;
  for (const s of m.shots) {
    if (s.kind === 'still' || (s.start == null && !s.events)) continue;            // stills swap in by file (pick)
    if (UNUSED.includes(s.id)) continue;                                           // left out by the director's call
    if (scene != null && s.scene != null && +s.scene !== +scene) continue;         // never another scene's shot
    const rep = Array.isArray(s.replaces) ? s.replaces : [s.replaces];    // one shot may cover several stills in a row
    if (s.status !== 'done' || !rep.includes(key) || !(s.frames > 0)) continue;
    const ck = seqClock(s, m.fps || FILM_FPS), s0 = ck.t0, s1 = ck.t1;
    const ov = Math.min(b, s1) - Math.max(a, s0);
    if (ov > bestOv && ov >= .5 * Math.min(b - a, s1 - s0)) { best = s; bestOv = ov; }
  }
  return best;
}
G.__pending = [];
G.settle = () => { const p = G.__pending; G.__pending = []; return Promise.all(p); };

/** Camera keys [[t, x, y, s], ...]: two keys ease in and out (as the animatic); more keys run through a monotone
 * cubic (Fritsch-Butland tangents, zero at the ends), so the camera eases in, carries its speed through the middle
 * keys instead of stopping at each, never overshoots a key, and eases out. Holds (equal neighbours) stay holds. */
function camAt(cam, t) {
  if (!cam) return null;
  if (typeof cam[0] === 'number') return cam;
  if (cam.length <= 2) return keyframes(t, cam.map(k => [k[0], k.slice(1)]), easeInOutSine);
  const n = cam.length;
  if (t <= cam[0][0]) return cam[0].slice(1);
  if (t >= cam[n - 1][0]) return cam[n - 1].slice(1);
  let i = 0; while (i < n - 2 && t > cam[i + 1][0]) i++;
  const h = cam[i + 1][0] - cam[i][0];
  if (h <= 1e-6) return cam[i + 1].slice(1);
  const u = (t - cam[i][0]) / h, u2 = u * u, u3 = u2 * u;
  const tan = (k, c) => {                                   // tangent of component c at key k (value per second)
    if (k === 0 || k === n - 1) return 0;
    const h0 = cam[k][0] - cam[k - 1][0], h1 = cam[k + 1][0] - cam[k][0];
    if (h0 <= 1e-6 || h1 <= 1e-6) return 0;
    const d0 = (cam[k][c] - cam[k - 1][c]) / h0, d1 = (cam[k + 1][c] - cam[k][c]) / h1;
    if (d0 * d1 <= 0) return 0;
    const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
    return (w0 + w1) / (w0 / d0 + w1 / d1);
  };
  const out = [];
  for (let c = 1; c <= 3; c++) {
    const p0 = cam[i][c], p1 = cam[i + 1][c], m0 = tan(i, c) * h, m1 = tan(i + 1, c) * h;
    out.push((2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1);
  }
  return out;
}

/** Where an element of natural size (w, h) goes so source point (x, y) is at the frame centre, zoom s over cover:
 * {L, T, k} (frame px = L + k * source px). Pure (the lint and the element-box helpers use it without the DOM). */
function placeOf(w, h, x, y, s, fit) {
  const k0 = fit === 'contain' ? Math.min(W / w, H / h) : Math.max(W / w, H / h);
  const k = k0 * s, vw = w * k, vh = h * k;
  let L = W / 2 - x * k, T = H / 2 - y * k;
  if (vw >= W) L = clamp(L, W - vw, 0); else L = (W - vw) / 2;
  if (vh >= H) T = clamp(T, H - vh, 0); else T = (H - vh) / 2;
  return { L, T, k };
}
/** Place an element of natural size (w, h) so source point (x, y) is at the frame centre, zoom s over cover. */
function frameImg(img, w, h, x, y, s, fit) {
  const r = placeOf(w, h, x, y, s, fit);
  img.style.transform = `translate(${r.L.toFixed(2)}px,${r.T.toFixed(2)}px) scale(${r.k.toFixed(5)})`;
  return r;
}
/** An item's camera at t as [x, y, s] in its source px (the same arithmetic as still.place, without the DOM). */
function camOf(it, t) {
  const [w, h] = sizeOf(it.src);
  let c = camAt(typeof it.cam === 'function' ? it.cam(t, it) : it.cam, t) || [w / 2, h / 2, 1];
  if (it.cam && it.src.startsWith('world/') && !SIZE[it.src] && (w !== W || h !== H)) c = [c[0] * w / W, c[1] * h / H, c[2]];
  return c;
}
/** An item's placement at t: {L, T, k, w, h, c} (no operator's hand; screens and worlds have none). */
function placeAt(it, t) {
  const [w, h] = sizeOf(it.src);
  if (it.bl) return Object.assign(placeOf(w, h, w / 2, h / 2, 1, it.fit), { w, h, c: [w / 2, h / 2, 1] });   // Blender's own camera
  const c = camOf(it, t);
  return Object.assign(placeOf(w, h, c[0], c[1], c[2], it.fit), { w, h, c });
}
/** A point of an item's picture in frame px at t: spec = [x, y, r?] in the item's source px, 'app:<box>' (a box of
 * the real app in the desk's window at t), 'desk:<selector or name>' (an element of the desktop), or a function
 * t -> [x, y, r] already in frame px. Returns [x, y, r] (frame px) or null. */
function pointIn(it, spec, t) {
  if (!it || spec == null) return null;
  if (typeof spec === 'function') return spec(t);
  let p = null;
  if (Array.isArray(spec)) p = [spec[0], spec[1], spec[2] == null ? 20 : spec[2]];
  else if (typeof spec === 'string' && it.desk) p = it.desk.point(t, spec);
  if (!p) return null;
  const r = placeAt(it, t);
  return [r.L + r.k * p[0], r.T + r.k * p[1], r.k * p[2]];
}

/** No middle dots on screen (the director's rule: an AI tell): in the approved look-dev pages the film drives live
 * (look/shop-pc, look/lisbon-pc, not the film's to edit), a separator dot becomes a comma, as the film's own type has it. */
function undot(doc) {
  if (!doc || !doc.body) return;
  const w = doc.createTreeWalker(doc.body, 4), hit = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (/[·•]/.test(n.nodeValue)) hit.push(n);
  for (const n of hit) n.nodeValue = n.nodeValue.replace(/\s*[·•]\s*(?=\S)/g, ', ').replace(/\s*[·•]\s*$/g, '').replace(/^, /, '');
}

/** One shot: a 1920x1080 box with the picture (img or live iframe) and an overlay layer that moves with it (source px). */
const frames = [];          // every live iframe, for main.js to wait on
function still(parent, key, o = {}) {
  const [w, h] = sizeOf(key);
  const box = el('div', { cls: 'shot' + (o.fit === 'contain' ? ' contain' : '') }, parent);
  let img, live = null;
  if (isLive(key)) {
    const name = key.slice(5);
    const name4 = key.slice(4);
    live = key.startsWith('comp/') ? { url: `../look/worlds2/comps/${name}.html`, apply: (w, s) => w.COMP.render(s) }
      : key.startsWith('syn/') ? { url: `../look/synapse/comps/${name4}.html`, apply: (w, s) => w.COMP.render(s) }    // look/synapse (read only)
      : key.startsWith('film/') ? { url: `comps/${key.slice(5)}.html`, apply: (w, s) => w.COMP.render(s) }            // the film's own comps
      : LIVE[name];
    if (!live) throw new Error('no live page ' + key);
    img = el('iframe', { cls: 'live', attrs: { src: live.url, scrolling: 'no', tabindex: '-1' } }, box);
    css(img, { width: w + 'px', height: h + 'px', border: '0', position: 'absolute', left: '0', top: '0', transformOrigin: '0 0', background: '#000' });
    frames.push(img);
  } else {
    img = el('img', { attrs: { src: path(key), width: w, height: h, decoding: 'sync' } }, box);
    css(img, { width: w + 'px', height: h + 'px' });
  }
  const layer = el('div', { cls: 'layer' }, box);
  css(layer, { width: w + 'px', height: h + 'px' });
  let last = null;
  return {
    box, img, layer, key, w, h, live,
    win() { return img.contentWindow; },
    apply(state) {                    // drive a live page; skipped when the state is unchanged (output = f(state))
      const j = JSON.stringify(state);
      if (j === last) return;
      live.apply(img.contentWindow, state); last = j;
      if (key.startsWith('live/')) undot(img.contentDocument);
    },
    place(t, cam, fit) {
      let c = camAt(cam, t) || [w / 2, h / 2, 1];
      // a world still at another size than the approved 1920x1080 (the new 2560x1440 renders) keeps the framing its
      // camera was written for: cameras for world stills are in 1920x1080 px unless the still's size is listed in SIZE
      if (cam && key.startsWith('world/') && !SIZE[key] && (w !== W || h !== H)) c = [c[0] * w / W, c[1] * h / H, c[2]];
      const r = frameImg(img, w, h, c[0], c[1], c[2], fit);
      layer.style.transform = img.style.transform;
      return r;
    },
  };
}

/** A run of shots on one clock. Each shot is fully opaque until the next shot has finished fading in.
 * The finish (SHOTLIST section 3): hard cuts; a shot's fi is honoured only where dissolves belong (o.dissolves: scene
 * 9 and the titles), for the short crossfade of a push into the screen (pin), or an item's own keepFi. Room shots
 * (world stills and Blender sequences) get the fine grain and the soft vignette; screens and worlds stay clean. */
function seq(root, items, end, o = {}) {
  const list = items.map(it => { const x = normItem(it, o.desk); x.s = still(root, x.src, x); return x; });
  list.forEach((it, i) => { if (!o.dissolves && !it.keepFi && !it.pin) it.fi = 0; it.prev = list[i - 1] || null; it.next = list[i + 1] || null; });
  // which Blender sequence plays each room still (on the shot's plain window), then the pins: a push into the screen
  // only pins when the shot under it IS the sequence the quad belongs to (else, e.g. after an insert, a cut)
  list.forEach((it, i) => { const nx = list[i + 1];
    if (it.blWant) { blNamed(it); return; }                // bl: another scene's (or this scene's) shot, on its own clock
    it.bl = blenderFor(it.src, it.at, it.until != null ? it.until : nx ? nx.at + (nx.fi || 0) : end, o.scene);
    // an item may re-time its sequence where nothing but the light moves (blClock: t -> fractional frame)
    if (it.bl) {
      it.blFrame = it.blClock ? (t => clamp(Math.floor(it.blClock(t) + 1e-6), 1, it.bl.frames)) : seqClock(it.bl).frame;
      it.blF = it.blClock ? (t => clamp(it.blClock(t), 1, it.bl.frames)) : seqClock(it.bl).frameF;
    } });
  // v2.3: the monitor's glass in every room shot that has one (per Blender frame, or the still's screen_quad) shows the
  // LIVE screen at that film time (item.screen {src, state, k (brightness), grade (the shot's colour grade)}, or the
  // pin item that follows). A pin (the push into
  // the screen) runs over the room shot actually on screen: the composited room is scaled around its glass until the
  // glass fills the frame, then the full-screen layer takes over; the content is the same on both sides.
  list.forEach((it, i) => {
    const nx = list[i + 1];
    if (!isRoom(it.src)) return;
    it.gq = glassOf(it);
    if (!it.gq) return;
    const scr = it.screen || (nx && nx.pin && isLive(nx.src) ? { src: nx.src, state: nx.state } : null);
    if (scr) it.scrSrc = scr;
    if (nx && nx.pin && scr) { it.pushInto = nx; nx.pushFrom = it; }
  });
  list.forEach(it => { if (!it.pin) return; it.fi = 0; if (it.pushFrom) it.showAt = it.at + (it.pin.d || .6); });
  list.forEach((it, i) => {
    const nx = list[i + 1];
    it.end = it.until != null ? it.until : nx ? nx.at + Math.max(nx.fi || 0, nx.pushFrom === it ? nx.pin.d || .6 : 0, nx.open ? nx.open.d || .55 : 0, it.close ? it.close.d || .6 : 0) : end;
    if (it.scrSrc) {                                   // the live screen, composited on the glass (an emissive layer)
      it.scr = still(it.s.box, it.scrSrc.src);
      css(it.scr.box, { display: 'block', zIndex: 5, pointerEvents: 'none' });
      it.scr.layer.style.display = 'none';
      it.glow = el('div', {}, it.scr.box);
      css(it.glow, { position: 'absolute', left: '0', top: '0', width: it.scr.w + 'px', height: it.scr.h + 'px', transformOrigin: '0 0', pointerEvents: 'none',
        mixBlendMode: 'screen', boxShadow: '0 0 140px 36px rgba(214,226,255,.16)',
        background: 'radial-gradient(ellipse 80% 70% at 38% 30%, rgba(255,255,255,.10), rgba(255,255,255,.03) 55%, rgba(255,255,255,0) 80%)' });
      // v5: the glass grade (the item's, its screen's, or the seq's default for every glass; false: none)
      const ggs = it.glassGrade !== undefined ? it.glassGrade : it.screen && it.screen.glassGrade !== undefined ? it.screen.glassGrade : o.glassGrade;
      if (ggs) it.gg = glassGrade(it, ggs === true ? {} : ggs);
    }
    if (it.close) {                                    // his mark, where the world closes back into his window
      it.closeMark = el('div', { html: markSVG('#D3A14A') }, it.s.box);
      css(it.closeMark, { position: 'absolute', width: '132px', height: '132px', left: ((it.close.x || 0) - 66) + 'px', top: ((it.close.y || 0) - 74) + 'px', zIndex: 60, pointerEvents: 'none',
        filter: 'drop-shadow(0 0 18px rgba(211,161,74,.55))', display: 'none' });
      if (it.close.mark === false) it.closeMark.style.visibility = 'hidden';
    }
    if (it.bl) { it.blDir = `../world/out/anim/${it.bl.id}/`; it.blN = -1; }
    if (isRoom(it.src) && !it.clean) it.finish = finish(it.s.box);
    if (isRoom(it.src) && !it.tripod) it.hh = handheld(it.src + '@' + it.at.toFixed(2));
    if (it.open) {                                     // his mark, at the heart of the opening
      it.openMark = el('div', { html: markSVG('#D3A14A') }, it.s.box);
      css(it.openMark, { position: 'absolute', width: '132px', height: '132px', left: ((it.open.x || 0) - 66) + 'px', top: ((it.open.y || 0) - 74) + 'px', zIndex: 60, pointerEvents: 'none',
        filter: 'drop-shadow(0 0 18px rgba(211,161,74,.55))' });
      if (it.open.mark === false) it.openMark.style.visibility = 'hidden';
    }
    if (it.build) it.build(it.s.layer, it.s);
  });
  const api = {
    list, end, scene: o.scene,
    render(t) {
      for (const it of list) {
        const vis = t >= (it.showAt != null ? it.showAt : it.at) - 1e-6 && t < it.end;
        if (!vis) { if (it.s.box.style.display !== 'none') it.s.box.style.display = 'none'; continue; }
        it.s.box.style.display = 'block';
        const fi = it.fi || 0;
        const fo = it.fo || 0;                          // optional fade OUT (to what is underneath, e.g. black)
        let op = fi > 0 ? easeInOutSine(P(t, it.at, fi)) : 1;
        if (fo > 0) op = Math.min(op, 1 - easeInOutSine(P(t, it.end - fo, fo)));
        it.s.box.style.opacity = op.toFixed(4);
        it.s.box.style.zIndex = it.z || 0;
        let g = typeof it.grade === 'function' ? it.grade(t) : (it.grade || ''), r = null;
        let bx = null;
        if (it.bl) {                                     // the Blender sequence: its own camera and light
          bx = blendAt(it, t);
          const n = bx.n;
          if (bx.u > 0) {                                // v5: frame n + 1 cross-faded over frame n (blendAt)
            if (!it.s.img2) {
              it.s.img2 = el('img', { attrs: { width: it.s.w, height: it.s.h, decoding: 'sync' } });
              css(it.s.img2, { width: it.s.w + 'px', height: it.s.h + 'px' });
              it.s.box.insertBefore(it.s.img2, it.s.img.nextSibling);
              it.blN2 = -1;
            }
            const n2 = n + 1, im2 = it.s.img2;
            if (n2 !== it.blN2) {
              it.blN2 = n2; im2.src = it.blDir + String(n2).padStart(4, '0') + '.jpg';
              const want2 = im2.src;
              G.__pending.push(im2.decode().catch(() => {           // missing: no blend on this frame (the step stays)
                (G.__fallbacks = G.__fallbacks || []).push(`${it.bl.id} frame ${n2}: missing, no blend`);
                if (im2.src === want2) { im2.style.display = 'none'; it.blN2 = -1; }
              }));
            }
            im2.style.display = 'block';
            im2.style.opacity = bx.u.toFixed(4);
          } else if (it.s.img2 && it.s.img2.style.display !== 'none') it.s.img2.style.display = 'none';
          if (n !== it.blN) {
            it.blN = n; it.s.img.src = it.blDir + String(n).padStart(4, '0') + '.jpg';
            const img = it.s.img, want = img.src;
            G.__pending.push(img.decode().catch(() => {        // the frame isn't there: this frame shows the shot's still
              (G.__fallbacks = G.__fallbacks || []).push(`${it.bl.id} frame ${n}: missing, the still for this frame`);
              console.warn(`[blender] ${it.bl.id} frame ${n} missing: the still ${it.src} for this frame`);
              if (img.src === want) { img.src = path(it.src); it.blN = -1; return img.decode().catch(() => {}); }
            }));
          }
          r = it.s.place(t, null, it.fit);
          if (!it.keepGrade) g = '';
        } else r = it.s.place(t, typeof it.cam === 'function' ? it.cam(t, it) : it.cam, it.fit);
        let hp = null;
        if (it.hh) {                                     // the operator's hand, over the placement (frame px)
          const h = hp = it.hh(t), m = `translate(${(W / 2 + h[0]).toFixed(2)}px,${(H / 2 + h[1]).toFixed(2)}px) rotate(${h[2].toFixed(4)}deg) scale(1.04) translate(${-W / 2}px,${-H / 2}px) `;
          it.s.img.style.transform = m + it.s.img.style.transform;
          it.s.layer.style.transform = m + it.s.layer.style.transform;
        }
        if (bx && bx.u > 0) it.s.img2.style.transform = it.s.img.style.transform;
        if (it.gq) {                                     // the glass in frame px (camera, then the operator's hand)
          const qs = it.gq(t);
          let Gq = null, e = 0, boxT = '';
          if (qs && r) {
            Gq = qs.map(p => [r.L + r.k * p[0], r.T + r.k * p[1]]);
            if (hp) { const ca = Math.cos(hp[2] * Math.PI / 180), sa = Math.sin(hp[2] * Math.PI / 180);
              Gq = Gq.map(p => { const x = 1.04 * (p[0] - W / 2), y = 1.04 * (p[1] - H / 2); return [W / 2 + hp[0] + ca * x - sa * y, H / 2 + hp[1] + sa * x + ca * y]; }); }
          }
          let C = Gq;
          const nx = it.pushInto;
          if (nx && Gq && t >= nx.at) {                  // the camera goes into the monitor: a 2D scale around the glass
            const d = nx.pin.d || .6; e = easeInOutCubic(clamp((t - nx.at) / d));
            const cx = (Gq[0][0] + Gq[1][0] + Gq[2][0] + Gq[3][0]) / 4, cy = (Gq[0][1] + Gq[1][1] + Gq[2][1] + Gq[3][1]) / 4;
            const bw = (Math.hypot(Gq[1][0] - Gq[0][0], Gq[1][1] - Gq[0][1]) + Math.hypot(Gq[2][0] - Gq[3][0], Gq[2][1] - Gq[3][1])) / 2;
            const bh = (Math.hypot(Gq[3][0] - Gq[0][0], Gq[3][1] - Gq[0][1]) + Math.hypot(Gq[2][0] - Gq[1][0], Gq[2][1] - Gq[1][1])) / 2;
            const Sf = Math.max(1, W / bw, H / bh), S = Math.pow(Sf, e), ox = lerp(cx, W / 2, e), oy = lerp(cy, H / 2, e);
            boxT = `translate(${ox.toFixed(2)}px,${oy.toFixed(2)}px) scale(${S.toFixed(5)}) translate(${(-cx).toFixed(2)}px,${(-cy).toFixed(2)}px)`;
            // the glass's corners ease onto the frame's (in box px), so at the end the screen is exactly full frame
            const F = [[0, 0], [W, 0], [W, H], [0, H]].map(p => [cx + (p[0] - ox) / S, cy + (p[1] - oy) / S]), m = e * e * e;
            C = Gq.map((p, k) => [lerp(p[0], F[k][0], m), lerp(p[1], F[k][1], m)]);
          }
          if (it.s.box.style.transform !== boxT) { it.s.box.style.transformOrigin = '0 0'; it.s.box.style.transform = boxT; }
          if (it.scr) {
            if (!C) { it.scr.box.style.display = 'none'; }
            else {
              it.scr.box.style.display = 'block';
              it.scr.img.style.transform = it.glow.style.transform = pinMatrix(C, it.scr.w, it.scr.h);
              const k = it.scrSrc.k == null ? 1 : typeof it.scrSrc.k === 'function' ? it.scrSrc.k(t) : it.scrSrc.k;
              // emissive: a touch soft and lifted on the glass, crisp and plain by the time it fills the frame
              const soft = (1 - e), bl = .7 * soft, br = k * (1 + .04 * soft);
              if (it.gg) {                               // v5: matched to the room (glassGrade): levels, sheen, softness
                const r = it.gg.apply(C, e, qs);
                it.scr.img.style.filter = `${r.filter} brightness(${k.toFixed(3)})${it.scrSrc.grade ? ' ' + it.scrSrc.grade : ''}`.trim();
                it.glow.style.opacity = (k * soft * r.glow).toFixed(3);
              } else {
                it.scr.img.style.filter = `${bl > .02 ? `blur(${bl.toFixed(2)}px) ` : ''}brightness(${br.toFixed(3)}) saturate(${(1 - .06 * soft).toFixed(3)})${it.scrSrc.grade ? ' ' + it.scrSrc.grade : ''}`;
                it.glow.style.opacity = (k * soft).toFixed(3);
              }
              if (it.scrSrc.state) it.scr.apply(it.scrSrc.state(t, t - it.at));
            }
          }
        }
        if (it.finish) it.finish(t);
        if (it.open && it.open.from != null) {           // v4: the world opens out of an element of the screen under it
          const d = it.open.d || .6, u = clamp((t - it.at) / d), p = circleAt(it.prev, it.open.from, t, it);
          if (u < 1) it.s.box.style.clipPath = `circle(${lerp(p[2], farCorner(p), easeInOutCubic(u)).toFixed(1)}px at ${p[0].toFixed(1)}px ${p[1].toFixed(1)}px)`;
          else if (it.s.box.style.clipPath) it.s.box.style.clipPath = '';
          const mk = clamp(1 - (t - it.at) / (d * .9));
          markAt(it.openMark, p, mk, 1 + .35 * (1 - mk));
        } else if (it.open) {                            // Barnaby's window opening out of the screen
          const d = it.open.d || .55, u = clamp((t - it.at) / d);
          if (u < 1) {
            const R = 2300 * easeInOutCubic(u) + 40 * (1 - u);
            it.s.box.style.clipPath = `circle(${R.toFixed(1)}px at ${it.open.x}px ${it.open.y}px)`;
          } else if (it.s.box.style.clipPath) it.s.box.style.clipPath = '';
          const mk = clamp(1 - (t - it.at) / (d * .9));
          it.openMark.style.display = mk > .01 ? 'block' : 'none';
          it.openMark.style.opacity = mk.toFixed(3);
          it.openMark.style.transform = `scale(${(1 + .35 * (1 - mk)).toFixed(3)})`;
        }
        if (it.close) {                                  // the world closing back into his window: the open, reversed
          const nx = list[list.indexOf(it) + 1], d = it.close.d || .6, u = nx ? clamp((t - nx.at) / d) : 0;
          const into = it.close.into != null;            // v4: into an element of the screen it closes into, under its camera
          if (u > 0) {
            const p = into ? circleAt(nx, it.close.into, t, it) : null;
            const v = 1 - u, R = into ? lerp(p[2], farCorner(p), easeInOutCubic(v)) : 2300 * easeInOutCubic(v) + 40 * (1 - v);
            it.s.box.style.clipPath = `circle(${R.toFixed(1)}px at ${into ? p[0].toFixed(1) : it.close.x}px ${into ? p[1].toFixed(1) : it.close.y}px)`;
            it.s.box.style.zIndex = 3;                  // over the screen it closes into
            const mk = clamp((u - .1) / .5) * (1 - clamp((u - .85) / .15));
            if (into) markAt(it.closeMark, p, mk, 1 + .35 * (1 - clamp((u - .1) / .5)), true);
            else {
              it.closeMark.style.display = mk > .01 ? 'block' : 'none';
              it.closeMark.style.opacity = mk.toFixed(3);
              it.closeMark.style.transform = `scale(${(1 + .35 * (1 - clamp((u - .1) / .5))).toFixed(3)})`;
            }
          } else {
            if (!it.open && it.s.box.style.clipPath) it.s.box.style.clipPath = '';
            it.closeMark.style.display = 'none';
          }
        }
        const b = typeof it.blur === 'function' ? it.blur(t) : (it.blur || 0);
        const f = (g + (b > .05 ? ` blur(${b.toFixed(2)}px)` : '')).trim();
        it.s.img.style.filter = f || 'none';
        if (bx && bx.u > 0) it.s.img2.style.filter = f || 'none';
        if (it.state && it.s.live) it.s.apply(it.state(t, t - it.at));
        if (it.over) it.over(t, it.s.layer, t - it.at, it.s);
      }
    },
  };
  (G.SEQS = G.SEQS || []).push(api);                     // for the lint (lib/lint.js)
  return api;
}

/* ---- v4 seq helpers ------------------------------------------------------------------------------------------ */
/** An item as given -> as seq uses it: a desk as a state or a screen; the scene's desk on every room glass and every
 * page of the desk's src without a state of its own; bl: kept aside for blNamed. */
function normItem(it, D) {
  const x = { ...it };
  if (!x.src && x.bl) {                                  // bl without src: the still the shot replaces (same camera)
    const sh = blShot(typeof x.bl === 'string' ? x.bl : x.bl.id), rep = sh && (Array.isArray(sh.replaces) ? sh.replaces[0] : sh.replaces);
    x.src = rep || 'world/04_medium_monday.png';
  }
  if (x.screen && x.screen.isDesk) x.screen = { src: x.screen.src, state: x.screen, desk: x.screen };
  else if (x.screen && x.screen.state && x.screen.state.isDesk) x.screen = Object.assign({ desk: x.screen.state }, x.screen);
  if (x.state && x.state.isDesk) x.desk = x.state;
  if (D && isRoom(x.src) && !x.screen && x.glass !== false) x.screen = { src: D.src, state: D, desk: D, auto: true };
  if (D && x.src === D.src && !x.state) { x.state = D; x.desk = D; }
  if (x.bl != null) { x.blWant = typeof x.bl === 'string' ? { id: x.bl } : x.bl; delete x.bl; }
  return x;
}
function blShot(id) { const m = blenderManifest(); return m && m.shots ? m.shots.find(s => s.id === id) : null; }
/** bl: 'id' | {id, from = 1, rate = 1, to} (+ blClock t -> frame): the item plays that Blender shot (any scene's) on
 * its own clock: frame = from + (t - at) * 24 * rate, held on `to` (default its last frame). */
function blNamed(it) {
  const w = it.blWant, sh = blShot(w.id);
  if (!sh || sh.status !== 'done' || !(sh.frames > 0)) {
    lintNote(`bl: ${w.id} is not a done Blender shot (${sh ? sh.status : 'not in shots.json'}): the still ${it.src} plays instead`);
    it.bl = null; return;
  }
  it.bl = sh;
  const from = w.from || 1, rate = w.rate || 1, to = Math.min(w.to || sh.frames, sh.frames);
  it.blFrame = it.blClock ? (t => clamp(Math.floor(it.blClock(t) + 1e-6), 1, sh.frames))
    : (t => clamp(Math.floor(from + (t - it.at) * FILM_FPS * rate + 1e-6), Math.min(from, to), to));
  it.blF = it.blClock ? (t => clamp(it.blClock(t), 1, sh.frames))
    : (t => clamp(from + (t - it.at) * FILM_FPS * rate, Math.min(from, to), to));
}
/** v5, frame blending: where an item's Blender clock runs slower than 1:1 (each Blender frame would be held for 2+
 * film frames: blClock, bl.rate < 1, events spread apart), the two neighbouring Blender frames are cross-faded by the
 * fractional position, so a light change moves on every film frame. On by default where the clock is slower than
 * 0.95x and the shot's camera is locked (blLocked); item.blBlend false turns it off, true forces it on (a slow camera
 * move, where a soft cross-fade beats a step). Returns {n, u} (show frame n, and n + 1 over it at opacity u) or
 * {n, u: 0}. Pure: a function of t. */
const BLEND_RATE = .95;
function blRate(it, t) { const h = 1 / 48; return (it.blF(t + h) - it.blF(t - h)) / (2 * h * FILM_FPS); }
function blendAt(it, t) {
  const n = it.blFrame(t);
  if (!it.blF || it.blBlend === false || G.BL_BLEND === false) return { n, u: 0 };     // (window.BL_BLEND = false: none, as v4)
  const f = it.blF(t), u = f - Math.floor(f + 1e-6);
  if (u < 1 / 512 || n >= it.bl.frames || Math.floor(f + 1e-6) !== n) return { n, u: 0 };
  if (blRate(it, t) >= BLEND_RATE) return { n, u: 0 };
  if (it.blBlend !== true && !blLocked(it.bl)(n)) return { n, u: 0 };
  return { n, u: Math.min(u, 1) };
}
/** The opening (or closing) circle's centre and first radius in frame px: an element of `under` at t. */
function circleAt(under, spec, t, it) {
  const p = pointIn(under, spec, t);
  if (p) return [p[0], p[1], Math.max(10, p[2])];
  if (!it.__circleWarned) { it.__circleWarned = true; lintNote(`${it.src} @${it.at.toFixed(2)}: the element ${typeof spec === 'string' ? spec : JSON.stringify(spec)} isn't on the screen under it: the circle opens at the frame centre`); }
  return [W / 2, H / 2, 24];
}
const farCorner = p => Math.max(Math.hypot(p[0], p[1]), Math.hypot(W - p[0], p[1]), Math.hypot(p[0], H - p[1]), Math.hypot(W - p[0], H - p[1])) + 6;
/** The brass mark at the heart of an opening: the size of the element it opens out of (the app's bell). */
function markAt(m, p, k, sc) {
  if (!m) return;
  m.style.display = k > .01 ? 'block' : 'none';
  if (k <= .01) return;
  const s = clamp(2.2 * p[2], 44, 170);
  css(m, { left: (p[0] - s / 2).toFixed(1) + 'px', top: (p[1] - s * .56).toFixed(1) + 'px', width: s.toFixed(1) + 'px', height: s.toFixed(1) + 'px',
    opacity: k.toFixed(3), transform: `scale(${sc.toFixed(3)})`, transformOrigin: '50% 56%' });
}
/** A note for the lint report (engine-level: a fallback taken, a request it can't honour). Printed by render.js. */
function lintNote(msg) { const n = (G.__lintNotes = G.__lintNotes || []); if (!n.includes(msg)) { n.push(msg); console.warn('[engine] ' + msg); } }

/* ---- the real app (assets/realapp_v3, written by capture_app.js): its manifest, frames and boxes ---------------- */
let APPM;
function appManifest() {
  if (APPM !== undefined) return APPM;
  try { const x = new XMLHttpRequest(); x.open('GET', SRC.rapp3 + 'manifest.json', false); x.send(); APPM = JSON.parse(x.responseText); }
  catch (e) { APPM = null; }
  return APPM;
}
/** The capture of screen R (e.g. 'R3') in `state` at `size` ('full' | 'compact'), or null if it isn't there yet. */
function appFrame(R, state, size = 'full') {
  const m = appManifest(); if (!m) return null;
  return m.frames.find(f => f.R === R && f.state === state && f.size === size) || null;
}
const appKey = f => 'rapp3/' + f.file;                          // the shot src of a frame
/** A box the capture recorded (CSS px of the app's viewport) in image px: {x, y, w, h, cx, cy}. */
function appBox(f, name) {
  const b = f && f.boxes && f.boxes[name]; if (!b) return null;
  const k = (appManifest().sizes[f.size] || {}).scale || 2;
  return { x: b.left * k, y: b.top * k, w: b.width * k, h: b.height * k, cx: (b.left + b.width / 2) * k, cy: (b.top + b.height / 2) * k };
}
/** A shot's picture swapped among real-app frames: keys [[t, R, state], ...] (the last at or before t is up). */
function appSwap(it, keys, size = 'full') {
  const fr = keys.map(k => ({ t: k[0], f: appFrame(k[1], k[2], size) })).filter(k => k.f);
  let cur = null;
  return t => {
    let f = null; for (const k of fr) if (t >= k.t - 1e-6) f = k.f;
    if (!f) f = fr.length ? fr[0].f : null;
    if (!f || f === cur) return f;
    cur = f; const img = it.s.img; img.src = path(appKey(f));
    G.__pending.push(img.decode().catch(() => {}));
    return f;
  };
}
/** A capture's path for the page: 'rapp4/...' (assets/realapp_v4: v4 stills and tracks), 'rapp3/...', a URL, or (v3)
 * a file relative to assets/realapp_v3. */
const appURL = f => /^([a-z]+:|\.\.?\/|\/)/i.test(f) ? f : f.startsWith('rapp4/') ? SRC.rapp4 + f.slice(6) : f.startsWith('rapp3/') ? SRC.rapp3 + f.slice(6) : SRC.rapp3 + f;
/** In a live shop-pc page: the compact capture `file` in his window's client area (or nothing). */
function pcApp(w, file) {
  const c = w.pc && w.pc.barnabyClient; if (!c) return;
  let im = c.querySelector('img.film-app');
  if (!file) { if (im) im.style.display = 'none'; return; }
  if (!im) {
    im = w.document.createElement('img'); im.className = 'film-app';
    im.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:5;display:block';
    if (w.getComputedStyle(c).position === 'static') c.style.position = 'relative';
    c.appendChild(im);
  }
  const url = new URL(appURL(file), document.baseURI).href;
  im.style.display = 'block';
  if (im.getAttribute('src') !== url) { im.setAttribute('src', url); G.__pending.push(im.decode().catch(() => {})); }
}

/** In the live Lisbon page: the browser tile's app image swapped for a capture (or left as the look-dev has it). */
function lisApp(w, file) {
  const im = w.document.querySelector('.br-page img.realapp'); if (!im || !file) return;
  const url = new URL(appURL(file), document.baseURI).href;
  if (im.getAttribute('src') !== url) { im.setAttribute('src', url); G.__pending.push(im.decode().catch(() => {})); }
}

/* ---- the plan's own small cards (R4, R7, R11): stuck on Martin's plan in its ink and type, in the plan's px ----- */
if (typeof document !== 'undefined' && !document.getElementById('film-notecard')) {
  const st = document.createElement('style'); st.id = 'film-notecard';
  st.textContent = `
    @font-face { font-family: "MFig"; src: local("Segoe UI"); unicode-range: U+0030-0039; font-weight: 400; }
    @font-face { font-family: "MFig"; src: local("Segoe UI Semibold"), local("SegoeUI-Semibold"); unicode-range: U+0030-0039; font-weight: 600 900; }
    .ncard { position: absolute; box-sizing: border-box; background: #fff; border-radius: 14px; padding: 16px 22px 18px; color: #1D1B17;
      font-family: "MFig", "Gill Sans MT", "Gill Sans", "Segoe UI", sans-serif; word-spacing: .04em;
      box-shadow: 0 8px 22px rgba(40,30,10,.18), 0 1px 3px rgba(40,30,10,.12); transform-origin: 50% 0; z-index: 30; }
    .ncard .tag { font-size: 17px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
    .ncard h3 { margin: 3px 0 0; font-size: 29px; line-height: 1.12; font-weight: 700; }
    .ncard p { margin: 7px 0 0; font-size: 23px; line-height: 1.22; color: #2E2B25; }
    .ncard .btns { display: flex; gap: 12px; margin-top: 13px; align-items: center; }
    .ncard .btn { font-size: 23px; font-weight: 700; padding: 8px 20px; border-radius: 10px; border: 3px solid #1D1B17; background: #fff; }
    .ncard .btn.yes { color: #fff; }
    .ncard .said { display: none; margin-top: 13px; font-size: 25px; font-weight: 700; align-items: center; gap: 10px; }
    .ncard .said i { display: inline-grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; color: #fff; font-style: normal; font-size: 19px; }
    .ncard .live { display: none; margin-top: 12px; font-size: 24px; color: #3B372F; align-items: center; gap: 10px; }
    .ncard .live b { font-weight: 700; color: #1D1B17; }
    .ncard .live .t { margin-left: auto; font-weight: 700; }
    .ncard .pin { position: absolute; top: -9px; width: 18px; height: 18px; border-radius: 50%; box-shadow: 0 2px 3px rgba(0,0,0,.25); }`;
  document.head.appendChild(st);
}
/** A small card stuck on the plan: o = {x, y, w, hue, deep, tag, title, text, yes, no, said, rot}. render({k (in),
 * out (0..1 gone), press (0..1 the yes pressed), said (0..1 "You said yes" in place of the buttons), live: [html, timer]}) */
function noteCard(layer, o) {
  const c = el('div', { cls: 'ncard', html: `<span class="pin" style="left:${(o.w / 2 - 9)}px;background:${o.hue}"></span>
    ${o.tag ? `<div class="tag" style="color:${o.deep}">${o.tag}</div>` : ''}<h3 style="color:${o.deep}">${o.title}</h3>${o.text ? `<p>${o.text}</p>` : ''}
    <div class="btns"><span class="btn yes" style="background:${o.hue};border-color:${o.hue}">${o.yes || 'Allow'}</span><span class="btn">${o.no || 'Not now'}</span></div>
    <div class="said"><i style="background:${o.hue}">&#10003;</i><span>${o.said || 'You said yes'}</span></div>
    <div class="live"><span class="lt"></span><span class="t"></span></div>` }, layer);
  css(c, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', border: `3px solid ${o.hue}`, display: 'none' });
  const yes = c.querySelector('.btn.yes'), btns = c.querySelector('.btns'), said = c.querySelector('.said'), live = c.querySelector('.live');
  const lt = live.querySelector('.lt'), lti = live.querySelector('.t');
  let lastLive = null;
  return {
    el: c, yes,
    render(st) {
      const k = clamp(st.k || 0) * (1 - clamp(st.out || 0));
      if (k <= .001) { c.style.display = 'none'; return; }
      c.style.display = 'block'; c.style.opacity = Math.min(1, k * 1.6).toFixed(3);
      const e = easeOutCubic(clamp(st.k || 0));
      c.style.transform = `translateY(${((1 - e) * -26).toFixed(1)}px) rotate(${((1 - e) * -2 + (o.rot || 0)).toFixed(2)}deg)`;
      const p = st.press || 0;
      yes.style.filter = p > 0 ? `brightness(${(1 - .28 * p).toFixed(3)})` : ''; yes.style.transform = p > 0 ? `scale(${(1 - .04 * p).toFixed(4)})` : '';
      const sd = st.said || 0, lv = st.live;
      btns.style.display = sd > 0 || lv ? 'none' : 'flex';
      said.style.display = sd > 0 && !lv ? 'flex' : 'none'; said.style.opacity = Math.min(1, sd).toFixed(3);
      live.style.display = lv ? 'flex' : 'none';
      const j = lv ? lv.join('|') : null;
      if (lv && j !== lastLive) { lt.innerHTML = lv[0]; lti.textContent = lv[1] || ''; }
      lastLive = j;
    },
  };
}

/** The film's Synapse layer (comps/synapse-layer.html) over a plan shot: a transparent live page in the shot's layer,
 * in the plan's own px, so the title block, the revisions and the deltas move with the camera. state(t) ->
 * {rev, row, sheet, cloud, delta} (see the page); call .render(t) from the shot's `over`. */
function synLayer(layer, state) {
  const f = el('iframe', { cls: 'live', attrs: { src: 'comps/synapse-layer.html', scrolling: 'no', tabindex: '-1', allowtransparency: 'true' } }, layer);
  css(f, { width: W + 'px', height: H + 'px', border: '0', position: 'absolute', left: '0', top: '0', background: 'transparent', zIndex: 20, pointerEvents: 'none' });
  frames.push(f);
  let last = null;
  return { el: f, render(t) {
    const st = state(t), j = JSON.stringify(st);
    f.style.display = st ? 'block' : 'none';
    if (st && j !== last) { f.contentWindow.COMP.render(st); last = j; }
  } };
}

/** A small text element in screen space (titles, notes). */
function label(parent, html, style) { return el('div', { cls: 'label', html, style }, parent); }

/** Fade an element in at a (over d) and out at b (over d2). Writes opacity every frame. */
function fadeEl(e, t, a, b, d = .5, d2 = .5) {
  const k = Math.min(easeInOutSine(P(t, a, d)), b == null ? 1 : 1 - easeInOutSine(P(t, b - d2, d2)));
  e.style.opacity = k.toFixed(4);
  e.style.display = k > .001 ? 'block' : 'none';
  return k;
}

/** The 2009 arrow cursor (the shop PC's own, os.js), as an overlay in a shot's layer; `scale` = source px per logical
 * px (1.5 on the 1920x1080 look-dev frames). cursorAt(t, keys) -> [x, y] from [[t, x, y], ...] keyframes. */
function cursor(layer, scale = 1.5) {
  const c = el('div', { html: '<svg width="20" height="28" viewBox="0 0 20 28" style="display:block;overflow:visible"><path d="M1.5 1.5 L1.5 21.5 L6.2 17 L9.4 24.8 L12.6 23.4 L9.5 15.9 L15.8 15.9Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/></svg>' }, layer);
  css(c, { position: 'absolute', left: '0', top: '0', width: '20px', height: '28px', transformOrigin: '0 0', zIndex: 50, filter: 'drop-shadow(1px 2px 1.5px rgba(0,0,0,.35))' });
  return {
    el: c,
    at(x, y, show = true) {
      c.style.display = show ? 'block' : 'none';
      c.style.transform = `translate(${(x - 1.5 * scale).toFixed(1)}px,${(y - 1.5 * scale).toFixed(1)}px) scale(${scale})`;
    },
  };
}
/** Cursor path: keys [[t, x, y], ...], eased between keys (a hand moving a mouse: ease in-out). */
function path2(t, keys) { return keyframes(t, keys.map(k => [k[0], [k[1], k[2]]]), easeInOutCubic); }
/** A click flash: 1 at a click, decaying over d. */
const clickK = (t, at, d = .14) => (t >= at && t < at + d ? 1 - (t - at) / d : 0);

/** Barnaby's mark (ui/assets/barnaby-mark.svg, the approved master), inline, with the working animation's knob tap
 * and bell dip (app3.css: 1.4 s loop, tap 3.4 px at 14%). k = 0..1 phase of one ring; ring = arcs 0..1. */
let _mk = 0;
function markSVG(color = '#D3A14A') {
  const id = 'bmtie' + (++_mk);                 // the tie is cut out of the brass, as in the master
  return `<svg viewBox="0 0 64 64" width="100%" height="100%" style="overflow:visible">
    <defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/>
      <path d="M22.4 31.6 L29.6 36.4 L22.4 41.2 Z M41.6 31.6 L34.4 36.4 L41.6 41.2 Z" fill="#000" stroke="#000" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="29.2" y="33.4" width="5.6" height="6" rx="2" fill="#000"/></mask></defs>
    <g class="knob"><circle cx="32" cy="14.5" r="5.6" fill="${color}"/></g>
    <g class="body"><path d="M10.5 45.2 A21.5 21.5 0 0 1 53.5 45.2 Z" fill="${color}" mask="url(#${id})"/></g>
    <rect x="5" y="48.6" width="54" height="6.6" rx="3.3" fill="${color}"/>
    <g class="ring" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round">
      <path d="M12 24 Q8 30 9 36"/><path d="M52 24 Q56 30 55 36"/></g></svg>`;
}
function markAnim(svgHost, t, t0) {
  const u = (t - t0) / 1.4;
  const ph = u >= 0 && u <= 1 ? u : -1;
  const tap = ph < 0 ? 0 : ph < .14 ? ph / .14 : ph < .4 ? 1 - (ph - .14) / .26 : 0;
  const knob = svgHost.querySelector('.knob'), body = svgHost.querySelector('.body'), ring = svgHost.querySelector('.ring');
  knob.setAttribute('transform', `translate(0 ${(3.4 * easeInOutSine(tap)).toFixed(3)})`);
  body.setAttribute('transform', `translate(0 ${(45.2 * (1 - (1 - .045 * easeInOutSine(tap)))).toFixed(3)}) scale(1 ${(1 - .045 * easeInOutSine(tap)).toFixed(4)})`);
  const ro = ph < .12 ? 0 : ph < .22 ? (ph - .12) / .1 : ph < .62 ? 1 - (ph - .22) / .4 : 0;
  const rs = ph < .12 ? .9 : lerp(.9, 1.14, clamp((ph - .12) / .5));
  ring.setAttribute('opacity', clamp(ro).toFixed(3));
  ring.setAttribute('transform', `translate(32 34) scale(${rs.toFixed(3)}) translate(-32 -34)`);
}

/** Keep on-screen text in a still hidden until it is said (the animatic's reveal; used where a still remains). */
function reveal(layer, key, lines, o) {
  const pad = o.pad == null ? 3 : o.pad;
  const [iw, ih] = sizeOf(key);
  const total = (o.chars || lines.map(l => l[2] - l[0])).reduce((s, c) => s + c, 0);
  let acc = 0;
  const parts = lines.map((l, i) => {
    const c = (o.chars || lines.map(q => q[2] - q[0]))[i];
    const p = { x0: l[0] - pad, y0: l[1] - pad, x1: l[2] + pad, y1: l[3] + pad, f0: acc / total, f1: (acc + c) / total };
    acc += c;
    p.el = el('div', {}, layer);
    css(p.el, { position: 'absolute', top: p.y0 + 'px', height: (p.y1 - p.y0) + 'px' });
    if (o.dy != null) css(p.el, { backgroundImage: `url("${path(key)}")`, backgroundSize: `${iw}px ${ih}px` });
    else if (o.grads) css(p.el, { backgroundImage: `linear-gradient(90deg, ${o.grads[i].join(', ')})`, backgroundSize: `${p.x1 - p.x0}px 100%`, backgroundRepeat: 'no-repeat' });
    else p.el.style.background = o.color;
    return p;
  });
  return {
    render(t) {
      const a = typeof o.a === 'function' ? o.a() : o.a, b = typeof o.b === 'function' ? o.b() : o.b;
      const u = clamp((t - a) / (b - a));
      for (const p of parts) {
        const k = clamp((u - p.f0) / (p.f1 - p.f0));
        const x = lerp(p.x0, p.x1, k), w = p.x1 - x;
        if (w <= .5) { p.el.style.display = 'none'; continue; }
        p.el.style.display = 'block';
        p.el.style.left = x.toFixed(1) + 'px'; p.el.style.width = w.toFixed(1) + 'px';
        if (o.dy != null) p.el.style.backgroundPosition = `${(-x).toFixed(1)}px ${-(p.y0 + o.dy)}px`;
        else if (o.grads) p.el.style.backgroundPosition = `${(p.x0 - x).toFixed(1)}px 0px`;
      }
    },
  };
}

/** A soft light band sweeping across the frame (the time-lapse; "light slides across the desk"). */
function sweep(parent, o = {}) {
  const e = el('div', { cls: 'ov' }, parent);
  css(e, { mixBlendMode: o.blend || 'screen', background: `linear-gradient(${o.angle || 100}deg, rgba(0,0,0,0) 0%, ${o.color || 'rgba(255,236,200,.55)'} 50%, rgba(0,0,0,0) 100%)`,
    width: '1400px', left: '0px', display: 'none' });
  return {
    render(t, a, b, peak = 1) {
      const k = (t - a) / (b - a);
      if (k <= 0 || k >= 1) { e.style.display = 'none'; return; }
      e.style.display = 'block';
      e.style.transform = `translateX(${lerp(-1400, 1920, k).toFixed(1)}px)`;
      e.style.opacity = (peak * Math.sin(Math.PI * k)).toFixed(3);
    },
  };
}

/* ---- the push into the screen: a corner pin onto the monitor's glass (shots.json screen_quad) ---------------- */
/** The glass's corners in the room shot `id` at film time `at`: from screen_quads {frame: quad} (the nearest frame
 * within 3) or screen_quad, which belongs to screen_quad_frame (default: the last frame). If the sequence isn't on
 * that frame when the push starts (it is still moving), there is no reliable quad: the push falls back to a cut. */
function quadOf(id, at) {
  const m = blenderManifest(); if (!m || !m.shots) return null;
  const sh = m.shots.find(x => x.id === id);
  if (!sh || sh.status !== 'done') return null;
  const pf = seqClock(sh, m.fps || FILM_FPS).frame(at);
  let q = null;
  if (sh.screen_quads) {
    let best = null; for (const k in sh.screen_quads) if (best == null || Math.abs(+k - pf) < Math.abs(best - pf)) best = +k;
    if (best != null && Math.abs(best - pf) <= 3) q = sh.screen_quads[best];
  }
  if (!q && (sh.screen_quad || (sh.screen && sh.screen.quad))) {
    const qf = sh.screen_quad_frame || sh.frames;
    if (Math.abs(qf - pf) <= 3) q = sh.screen_quad || sh.screen.quad;
    else if (!quadOf.warned) { quadOf.warned = true; G.__errors && console.warn(`[pin] ${id}: the quad is for frame ${qf}, the push starts on frame ${pf}: a cut instead`); }
  }
  if (!q) return null;
  if (!Array.isArray(q)) q = [q.tl, q.tr, q.br, q.bl];
  if (q.length !== 4 || q.some(p => !Array.isArray(p) || p.length < 2)) return null;
  const norm = q.every(p => Math.abs(p[0]) <= 1.5 && Math.abs(p[1]) <= 1.5);
  return q.map(p => norm ? [p[0] * W, p[1] * H] : [+p[0], +p[1]]);
}
/** The monitor's glass in a room item, as a function of t -> [TL, TR, BR, BL] in the item's source px (the element's
 * w x h), or null: from its Blender sequence's per-frame screen_quads (the nearest frame within 3) or screen_quad (on
 * its frame), else from a still's screen_quad in shots.json. Quads are in 1920x1080 frame px (x w/1920 for bigger). */
function glassOf(it) {
  const m = blenderManifest(), [w, h] = sizeOf(it.src), sx = w / W, sy = h / H;
  const norm = q => {
    if (!q) return null; if (!Array.isArray(q)) q = [q.tl, q.tr, q.br, q.bl];
    if (q.length !== 4 || q.some(p => !Array.isArray(p) || p.length < 2)) return null;
    const n = q.every(p => Math.abs(p[0]) <= 1.5 && Math.abs(p[1]) <= 1.5);
    return q.map(p => n ? [p[0] * w, p[1] * h] : [p[0] * sx, p[1] * sy]);
  };
  if (typeof it.glass === 'string') {                // v4: borrow another still's (or shot's) glass: the same camera
    const id = it.glass.replace(/^world\//, '').replace(/[.]png$/, '');
    const st = m && m.shots && m.shots.find(x => (x.id === id || x.file === 'world/' + id + '.png') && (x.screen_quad || (x.screen && x.screen.quad) || x.screen_quads));
    if (!st) { lintNote(`${it.src} @${it.at.toFixed(2)}: glass '${it.glass}' has no quad in shots.json`); return null; }
    let q0 = st.screen_quad || (st.screen && st.screen.quad);
    if (!q0) { const ks = Object.keys(st.screen_quads).map(Number).sort((a, b) => a - b); q0 = st.screen_quads[ks[ks.length - 1]]; }
    const q = norm(q0);
    return q ? () => q : null;
  }
  if (it.bl && !it.glassFromStill) {                 // glassFromStill: a locked-off sequence framed as its still
    const sh = it.bl, ck = { frame: it.blFrame || seqClock(sh, (m && m.fps) || FILM_FPS).frame };
    if (sh.screen_quads) {
      const keys = Object.keys(sh.screen_quads).map(Number).sort((a, b) => a - b), cache = {};
      return t => {
        const n = ck.frame(t);
        if (n in cache) return cache[n];
        let q = sh.screen_quads[n];
        if (!q) { let best = null; for (const k of keys) if (best == null || Math.abs(k - n) < Math.abs(best - n)) best = k; if (best != null && Math.abs(best - n) <= 3) q = sh.screen_quads[best]; }
        return (cache[n] = norm(q));
      };
    }
    const q0 = sh.screen_quad || (sh.screen && sh.screen.quad), qf = sh.screen_quad_frame || sh.frames;
    if (!q0) return null;
    const q = norm(q0);
    return t => (Math.abs(ck.frame(t) - qf) <= 3 ? q : null);
  }
  if (!m || !m.shots) return null;
  const st = m.shots.find(x => x.kind === 'still' && x.file === it.src && (x.screen_quad || (x.screen && x.screen.quad)));
  if (!st) return null;
  const q = norm(st.screen_quad || st.screen.quad);
  return q ? () => q : null;
}
/** Is the Blender shot `id` done (and on disk: render.js checks the frames)? */
const shotDone = id => { const m = blenderManifest(); return !!(m && m.shots && m.shots.some(x => x.id === id && x.status === 'done')); };
/** CSS matrix3d taking a w x h box onto the quad [TL, TR, BR, BL] (a projective map, Heckbert's square-to-quad). */
function pinMatrix(q, w, h) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map(v => +v.toFixed(8)).join(',')})`;
}

/* ---- v5: the glass grade: a composited screen that belongs to the room (the director on Lisbon: "a little color
 * matching with the monitor just to its right ... with the effects of the window coming in") ---------------------- */
G.__waits = G.__waits || [];                       // main.js waits on these before __ready (the reference measurements)
const GG_CONTENT = { black: [26, 26, 26], white: [238, 236, 230] };    // a dark UI's ground and text (the live pages')
const UVDIR = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1], 'top-left': [-1, -1], 'top-right': [1, -1], 'bottom-left': [-1, 1], 'bottom-right': [1, 1] };
const regionQuad = r => (Array.isArray(r[0]) ? r.map(p => [+p[0], +p[1]]) : [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]]);
/** The projective map of the unit square onto quad q [TL, TR, BR, BL] (as pinMatrix) and its inverse: {to(u, v) ->
 * [x, y], uv(x, y) -> [u, v]}. */
function homog(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
  // the inverse of [[a, b, c], [d, e, f], [g, h, 1]]
  const A = e - f * h, B = c * h - b, Cc = b * f - c * e, D = f * g - d, E = a - c * g, F = c * d - a * f, Gg = d * h - e * g, Hh = b * g - a * h, I = a * e - b * d;
  return { to: (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; },
    uv: (x, y) => { const w = Gg * x + Hh * y + I; return [(A * x + B * y + Cc) / w, (D * x + E * y + F) / w]; } };
}
/** The levels and the light of a reference screen in a still (measured once, on a canvas): {black, mid, white: [r, g,
 * b] (0-255: the darkest 5 %, the middle 10 %, the brightest 1 %), field: {b0, bu, bv, lo, hi} (its black level over
 * its own u, v, a plane fitted to the 10th percentile of a 4 x 3 grid: the window's sheen), lift: [r, g, b] (the
 * sheen's colour, 0-1)}. region: [x, y, w, h] or a quad, in the still's 1920x1080 frame px (as the screen quads). */
function measureRef(src, region) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => { try { res(refStats(im, region)); } catch (e) { lintNote(`glassGrade: can't read ${src}'s pixels (${e.message}): no match, the light only`); res(null); } };
    im.onerror = () => { lintNote(`glassGrade: ${src} doesn't load: no match, the light only`); res(null); };
    im.src = path(src);
  });
}
function refStats(im, region) {
  const iw = im.naturalWidth, ih = im.naturalHeight, Q = regionQuad(region).map(p => [p[0] * iw / W, p[1] * ih / H]);
  const xs = Q.map(p => p[0]), ys = Q.map(p => p[1]);
  const x0 = clamp(Math.floor(Math.min(...xs)), 0, iw - 1), y0 = clamp(Math.floor(Math.min(...ys)), 0, ih - 1);
  const x1 = clamp(Math.ceil(Math.max(...xs)), x0 + 1, iw), y1 = clamp(Math.ceil(Math.max(...ys)), y0 + 1, ih);
  const k = Math.min(1, 480 / (x1 - x0)), cw = Math.max(1, Math.round((x1 - x0) * k)), ch = Math.max(1, Math.round((y1 - y0) * k));
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, x0, y0, x1 - x0, y1 - y0, 0, 0, cw, ch);
  const d = cx.getImageData(0, 0, cw, ch).data, M = homog(Q), px = [];
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const uv = M.uv(x0 + (i + .5) / k, y0 + (j + .5) / k);
    if (!(uv[0] > .02 && uv[0] < .98 && uv[1] > .02 && uv[1] < .98)) continue;          // inside the glass
    const o = (j * cw + i) * 4; px.push([d[o], d[o + 1], d[o + 2], .2126 * d[o] + .7152 * d[o + 1] + .0722 * d[o + 2], uv[0], uv[1]]);
  }
  if (px.length < 50) throw new Error('the region is almost empty');
  const byL = (p, q) => p[3] - q[3], avg = a => [0, 1, 2].map(c => a.reduce((s, p) => s + p[c], 0) / a.length);
  px.sort(byL);
  const black = avg(px.slice(0, Math.max(4, px.length * .05 | 0))), white = avg(px.slice(-Math.max(4, px.length * .01 | 0)));
  const mid = avg(px.slice(px.length * .45 | 0, Math.max((px.length * .45 | 0) + 1, px.length * .55 | 0)));
  // the sheen: each cell's dark end (10th percentile), a plane l = b0 + bu u + bv v through the cells' centres
  const cells = [];
  for (let gj = 0; gj < 3; gj++) for (let gi = 0; gi < 4; gi++) {
    const c = px.filter(p => p[4] >= gi / 4 && p[4] < (gi + 1) / 4 && p[5] >= gj / 3 && p[5] < (gj + 1) / 3);   // (px is sorted by luminance)
    if (c.length < 8) continue;
    const lo = c.slice(0, Math.max(2, c.length * .1 | 0));
    cells.push({ u: (gi + .5) / 4, v: (gj + .5) / 3, l: lo[lo.length >> 1][3], rgb: avg(lo) });
  }
  let field = null, lift = [1, 1, 1];
  if (cells.length >= 4) {
    const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], R = [0, 0, 0];
    for (const c of cells) { const r = [1, c.u, c.v]; for (let a = 0; a < 3; a++) { R[a] += r[a] * c.l; for (let b = 0; b < 3; b++) S[a][b] += r[a] * r[b]; } }
    const sol = solve3(S, R);
    if (sol) {
      const at = (u, v) => sol[0] + sol[1] * u + sol[2] * v, cs = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
      field = { b0: sol[0], bu: sol[1], bv: sol[2], lo: Math.min(...cs), hi: Math.max(...cs) };
      const sc = cells.slice().sort((p, q) => p.l - q.l), top = sc[sc.length - 1].rgb, bot = sc[0].rgb, dd = top.map((v, i) => Math.max(0, v - bot[i])), mx = Math.max(...dd);
      if (mx > 4) lift = dd.map(v => v / mx);
    }
  }
  return { black, mid, white, field, lift, n: px.length };
}
function solve3(A, b) {                             // Cramer's rule (3 x 3)
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A); if (Math.abs(D) < 1e-9) return null;
  return [0, 1, 2].map(i => det(A.map((row, r) => row.map((v, c) => (c === i ? b[r] : v)))) / D);
}
/** glassGrade on a room item (or its screen, or seq's o.glassGrade for every glass): see the API at the top. Builds
 * the two blend layers over the glass (multiply: the levels' slope; screen: the lifted black and the window's sheen,
 * a gradient), measures the reference (main.js waits for it), and returns {apply(C, e, gq) -> {filter, glow}}. */
function glassGrade(it, spec) {
  const g = { spec, ref: null }, w = it.scr.w, h = it.scr.h, box = it.scr.box;
  const layer = mode => { const d = el('div', {}); css(d, { position: 'absolute', left: '0', top: '0', width: w + 'px', height: h + 'px', transformOrigin: '0 0', pointerEvents: 'none', mixBlendMode: mode, display: 'none' }); box.insertBefore(d, it.glow); return d; };
  g.mul = layer('multiply'); g.add = layer('screen');
  const m = spec.match;
  if (m && m.black && m.white) g.ref = { black: m.black, white: m.white, field: m.field || null, lift: m.lift || [1, 1, 1] };
  else if (m) {
    const src = Array.isArray(m) ? it.src : m.src || it.src, region = Array.isArray(m) ? m : m.rect || m.quad;
    if (!region) lintNote(`glassGrade on ${it.src} @${it.at.toFixed(2)}: match needs a rect or a quad`);
    else G.__waits.push(measureRef(src, region).then(r => { g.ref = r; g.refRegion = regionQuad(region); }));
  }
  const content = spec.content || GG_CONTENT, light = spec.light === undefined ? 'match' : spec.light;
  let lastM = null, lastA = null;
  const rgb = c => `rgb(${c.map(v => Math.round(clamp(v, 0, 1) * 255)).join(',')})`;
  /** The grade on this frame: C the glass in frame px, e the push into the screen (0..1), gq the glass in source px. */
  g.apply = (C, e, gq) => {
    const K = clamp((spec.strength == null ? 1 : spec.strength) * (1 - e));
    if (K <= .002) { g.mul.style.display = g.add.style.display = 'none'; return { filter: '', glow: 1, k: 0 }; }
    const ref = g.ref;
    // the levels: content black -> the reference's black, content white -> its white (per channel)
    const sl = [0, 1, 2].map(c => (ref ? clamp((ref.white[c] - ref.black[c]) / Math.max(8, content.white[c] - content.black[c]), .2, 1.6) : 1));
    const ic = [0, 1, 2].map(c => (ref ? (ref.black[c] - sl[c] * content.black[c]) / 255 : 0));
    const b = ic.map(v => Math.max(0, v)), mm = sl.map((s, c) => clamp(s / (1 - b[c])));
    // the window's light over the glass: a direction in the glass's u, v (towards the light) and the sheen's lift
    let dir = null, amt = 0, col = (spec.light && spec.light.color) ? spec.light.color.map(v => v / 255) : ref && ref.lift ? ref.lift : [1, .97, .92];
    if (light === 'match' && ref && ref.field) { dir = [ref.field.bu, ref.field.bv]; amt = (ref.field.hi - ref.field.lo) / Math.max(1, 255 - ref.field.lo); }
    else if (light && typeof light === 'object') {
      const f = light.from;
      if (typeof f === 'string' && UVDIR[f]) dir = UVDIR[f].slice();
      else if (Array.isArray(f) && gq) { const sx = it.s.w / W, sy = it.s.h / H, uv = homog(gq).uv(f[0] * sx, f[1] * sy); dir = [uv[0] - .5, uv[1] - .5]; }
      else if (typeof f === 'number') dir = [Math.sin(f * Math.PI / 180), -Math.cos(f * Math.PI / 180)];
      amt = light.glare == null ? .12 : light.glare;
    }
    if (light && typeof light === 'object' && light.glare != null && light !== 'match') amt = light.glare;
    if (spec.glare != null) amt = spec.glare;                 // a number on its own scales the sheen
    const fall = (light && light.falloff) || spec.falloff || 0;
    // CSS gradients run from the light's side (0 %) to the far corner (100 %): the angle of the far direction in the
    // layer's own px
    let ang = 0;
    if (dir && (dir[0] || dir[1])) { const gx = -dir[0] / w, gy = -dir[1] / h; ang = Math.atan2(gx, -gy) * 180 / Math.PI; }
    const mK = mm.map(v => 1 - K * (1 - v)), bK = b.map(v => K * v), aK = K * amt;
    const near = bK.map((v, c) => 1 - (1 - v) * (1 - aK * col[c]));
    const mulBg = fall > 0 && dir ? `linear-gradient(${ang.toFixed(1)}deg, ${rgb(mK)}, ${rgb(mK.map(v => v * (1 - K * fall)))})` : rgb(mK);
    const addBg = dir && aK > .002 ? `linear-gradient(${ang.toFixed(1)}deg, ${rgb(near)}, ${rgb(bK)})` : rgb(bK);
    if (mulBg !== lastM) { g.mul.style.background = mulBg; lastM = mulBg; }
    if (addBg !== lastA) { g.add.style.background = addBg; lastA = addBg; }
    const mt = pinMatrix(C, w, h);
    g.mul.style.transform = g.add.style.transform = mt;
    g.mul.style.display = g.add.style.display = 'block';
    // soft in FRAME px (a blur on the page runs before the corner pin: .7 px there is ~.1 px on a small glass)
    const qw = (Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]) + Math.hypot(C[2][0] - C[3][0], C[2][1] - C[3][1])) / 2;
    const soft = (spec.soft == null ? .6 : spec.soft) * K * w / Math.max(1, qw), sat = 1 - K * (1 - (spec.sat == null ? .92 : spec.sat));
    return { filter: `${soft > .05 ? `blur(${soft.toFixed(2)}px) ` : ''}saturate(${sat.toFixed(3)})`, glow: 1 - K * (1 - (spec.glow == null ? .5 : spec.glow)), k: K };
  };
  return g;
}

/* ---- an operator's handheld (room shots): smooth, low-frequency, seeded per shot -------------------------------- */
function handheld(seedKey) {
  let h = 2166136261; for (const ch of seedKey) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const r = k => rand(h >>> 0, k);
  // each axis: two sines with periods in 2-5 s and random phases, mixed 0.62 / 0.38 (never jittery)
  const ax = n => { const p1 = 2 + 3 * r(n), p2 = 2 + 3 * r(n + 1), f1 = 6.2832 * r(n + 2), f2 = 6.2832 * r(n + 3);
    return t => .62 * Math.sin(6.2832 * t / p1 + f1) + .38 * Math.sin(6.2832 * t / p2 + f2); };
  const X = ax(10), Y = ax(20), R = ax(30);
  return t => [W * .005 * X(t), H * .005 * Y(t), .2 * R(t)];
}

/* ---- the room finish: fine deterministic grain (about 2/255, a new pattern each frame) and a soft vignette --- */
const GRAIN = [];
function grainTiles() {
  if (GRAIN.length) return GRAIN;
  for (let k = 0; k < 6; k++) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'), im = x.createImageData(256, 256), r = seeded(9001 + k);
    for (let i = 0; i < im.data.length; i += 4) { const v = r() < .5 ? 0 : 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = Math.round(r() * 5); }
    x.putImageData(im, 0, 0); GRAIN.push(c.toDataURL('image/png'));
  }
  return GRAIN;
}
function finish(box) {
  const tiles = grainTiles();
  const vig = el('div', {}, box), gr = el('div', {}, box);
  css(vig, { position: 'absolute', left: '0', top: '0', width: W + 'px', height: H + 'px', zIndex: 40, pointerEvents: 'none',
    background: 'radial-gradient(ellipse 75% 75% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,.12) 100%)' });
  css(gr, { position: 'absolute', left: '0', top: '0', width: W + 'px', height: H + 'px', zIndex: 41, pointerEvents: 'none' });
  let last = null;
  return t => {
    const f = Math.floor(t * FILM_FPS + 1e-6);
    if (f === last) return; last = f;
    gr.style.backgroundImage = `url(${tiles[((f % tiles.length) + tiles.length) % tiles.length]})`;
    gr.style.backgroundPosition = `${Math.floor(rand(f, 31) * 256)}px ${Math.floor(rand(f, 32) * 256)}px`;
  };
}

/* ---- the director's camera rules (gate 4 notes): hold by default, motivated moves only, human-speed hands ---- */
/** A held shot: (x, y, s) with at most an imperceptible drift over the whole shot (scale +k, default 1.2%). */
const hold = (x, y, s = 1, k = 0) => (t, it) => { const u = easeInOutSine(clamp((t - it.at) / Math.max(.1, it.end - it.at))); return [x, y, s * (1 + k * u)]; };
/** A pan or tilt: from (x0, y0) to (x1, y1) at scale s, starting at a (an action or a line), over d s, eased. */
const pan = (a, d, x0, y0, x1, y1, s) => move(a, d, [x0, y0, s], [x1, y1, s], 0);
/** One motivated move: holds `from` (with the drift) until a, eases to `to` over d, then holds `to`. */
const move = (a, d, from, to, k = .006) => (t, it) => {
  if (t < a) { const u = easeInOutSine(clamp((t - it.at) / Math.max(.1, a - it.at))); return [from[0], from[1], from[2] * (1 + k * u)]; }
  const u = easeInOutCubic(clamp((t - a) / d)), f = [from[0], from[1], from[2] * (1 + k)];
  return [lerp(f[0], to[0], u), lerp(f[1], to[1], u), lerp(f[2], to[2], u)];
};
/** The cue sheet's sound events: the time of the `type` event nearest to `near` (e.g. a mouse_click by its mark). */
function sfxT(type, near) {
  let best = null;
  for (const e of CUES.sfx || []) if (e.type === type && (best == null || Math.abs(e.t - near) < Math.abs(best.t - near))) best = e;
  return best ? best.t : near;
}
const sfxAll = (type, a = -1e9, b = 1e9) => (CUES.sfx || []).filter(e => e.type === type && e.t >= a && e.t < b).map(e => e.t);
/** A hand on a mouse: from rest [t, x, y], to each click {t, x, y} (the press is at t): it travels 0.6-1.0 s
 * (longer for longer trips), arrives and settles 150 ms before the press, holds 120 ms down, and leaves no sooner
 * than 120 ms after; with less room than that the trip is shortened. Ends at `after` [t, x, y] if given. */
function hand(t, rest, clicks, after) {
  const keys = [[rest[0], rest[1], rest[2]]];
  let px = rest[1], py = rest[2], free = rest[0];
  for (const c of clicks) {
    const dist = Math.hypot(c.x - px, c.y - py), travel = clamp(.6 + dist / 1800, .6, 1.0);
    const arrive = c.t - .15, leave = Math.max(free, arrive - travel);
    if (leave > keys[keys.length - 1][0] + 1e-3) keys.push([leave, px, py]);
    keys.push([Math.max(arrive, leave + .08), c.x, c.y], [c.t + .12, c.x, c.y]);
    px = c.x; py = c.y; free = c.t + .24;
  }
  if (after) { keys.push([Math.max(free, after[0] - 1.0), px, py], [Math.max(free + .6, after[0]), after[1], after[2]]); }
  keys.sort((a, b) => a[0] - b[0]);
  return keyframes(t, keys.map(k => [k[0], [k[1], k[2]]]), easeInOutCubic);
}
/** The button under a click: down for 120 ms from the press. */
const pressAt = (t, at) => (t >= at && t < at + .12 ? 1 : t >= at - .02 && t < at ? (t - at + .02) / .02 : 0);

/** Typed text: the first n characters of s at time t, typing from a to b (deterministic, slightly uneven rhythm). */
function typed(s, t, a, b) {
  const u = clamp((t - a) / (b - a)); if (u <= 0) return ''; if (u >= 1) return s;
  let acc = 0; const w = [...s].map((c, i) => (acc += .6 + .8 * rand(i, 77)));
  const n = w.findIndex(x => x / acc > u); return s.slice(0, n < 0 ? s.length : n);
}

Object.assign(G, { SRC, SIZE, V, VE, M, camAt, still, seq, synLayer, appManifest, appFrame, appBox, appSwap, appKey, noteCard, pcApp, frameImg, label, fadeEl, markSVG, markAnim, sizeOf, imgPath: path, reveal, sweep,
  cursor, path2, clickK, typed, LIVE_FRAMES: frames, FILM_FPS, hold, move, pan, sfxT, sfxAll, hand, pressAt, pick, quadOf, seqClock, shotDone,
  // v4 (the engine's own helpers; lib/screen.js and lib/lint.js build on them)
  LIVE, placeOf, camOf, placeAt, pointIn, appURL, lintNote, blShot, blenderManifest, glassOf, isRoom, isLive,
  // v5
  blLocked, blRate, blendAt, BLEND_RATE });
})(window);
