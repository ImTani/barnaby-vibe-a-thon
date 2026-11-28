/* Concept D's VFX layer (video/ad/d/SCRIPT.md, "The VFX pass": "a really, really high quality shitpost"). Loaded by
 * manifest.js after every scene file; it works over whatever scenes exist. Everything is a pure function of t, as the
 * engine's rule is: render(t) sets every property it touches, every frame, and nothing reads the frames before it.
 *
 * WHAT DRIVES IT. video/ad/d/vfx.json, written from the clock by video/ad/d/vfx_cues.js (its top comment has the
 * format): every effect is keyed to a hit or a cause of cues.json, never a typed time. A re-laid clock needs only
 *   node video/ad/d/vfx_cues.js
 * From the scenes themselves, at run time: every crash zoom (a DS.cam move with ease 'crash') gets a radial zoom blur
 * (as strong as the zoom is fast, centred on its fixed point) and focus lines; every shot's o.proof span is quiet; the
 * pointer's clicks, the captures' boxes and the D comps on screen are the anchors (where a ring, a spark burst, a ray,
 * a cut-in or a name card goes).
 *
 * THE HOOK. window.render is wrapped (an accessor on window, set before main.js assigns it): the scenes render, then
 * this layer. The DOM: #stage is moved into
 *   #vfx-root  (position: absolute; the whole-frame filters: zoom blur, bloom, smear, RGB split, the impact frame)
 *     #vfx-back  the star wipe's backdrop (under everything; only seen outside the star)
 *     #vfx-cam   (the shake, the whip pan's slide; the star wipe's clip-path)
 *       #stage     the scenes, untouched
 *       canvas.n   focus lines, rings, sparks, flakes, glints (normal blending)
 *       canvas.s   rays, motes, flares (screen blending)
 *       #vfx-ui    the set pieces: the character cards, the cut-in panels, the menacing
 * Every filter is an SVG filter in this page (feDisplacementMap taps for the zoom blur, feOffset for the RGB split, a chroma-keyed blur for the bloom, a discrete transfer for the impact frame, a
 * one-axis blur for the smear). Nothing is post-processed after the screenshot.
 *
 * THE EFFECTS (SCRIPT.md's list; the cues in vfx.json):
 *   impact     two frames posterised to black and white, the first negative (title slams, HA!, the activation, the
 *              evolution's reveal, ALL QUESTS CLEARED)
 *   focus      radial speed lines, a new set every frame, retreating to the edges in about 0.3 s (crash zooms, slams)
 *   shake      a decaying shake, a new offset every frame, at most 14 px, the stage scaled just enough to keep the
 *              frame covered (slams, the squeal, FU, SION, HA!, the activation, every BAR-NA-BY! syllable)
 *   zoomblur   8 radial taps (independent scales about the zoom's centre) over every crash zoom's 0.1-0.25 s
 *   ca         the RGB split: red up and left, blue down and right, peaking on the hit, gone in about 0.2 s
 *   rays/bloom light rays from behind the System window (its opening, every QUEST CLEARED), the evolution's reveal;
 *              the bloom keys on the effect's own colour (the System's blue, brass, gold, the card's teal), so the
 *              app's ivory never hazes
 *   particles  seeded: blue motes (the System), gold sparks (Fusion), glints (the spell card), brass flakes (ALL
 *              QUESTS CLEARED)
 *   ring       shockwave rings out of the click (HA!, the activation)
 *   card       character name cards at first words, in the first slot of their list clear of what the scene shows
 *              (the capture's composer while words arrive, his bubble, Barnaby's line, cards and receipts; the title
 *              slams; the other cards)
 *   cutin      the fighting-game cut-in on the two big clicks: the real capture's frame at the clicked box, in close
 *              up, with the pointer, in a diagonal panel with speed lines
 *   menacing   ゴゴゴ around the Build card (Noto Sans JP Black, else Yu Gothic UI Bold), purple, outlined, floating
 *   smear      whip-pan smears across the hand-back cuts
 *   spin       the QUEST CLEARED banner spins in (the System comp's iframe, turned from here)
 *   starwipe   a star iris closes on the QUEST CLEARED eyecatch into the cut
 * The quiet: no shake, split, zoom blur, impact or smear inside a quiet span (vfx.json -> quiet: the proof beats and
 * every line said; plus each shot's o.proof); an effect that would run into one decays before it starts.
 *
 * API (window.VFX): VFX.render(t) (called by the hook), VFX.active(t) -> the effect ids drawn at t, VFX.cues (vfx.json
 * as used: clipped, with the scene-derived entries), VFX.report() -> what was clipped, dropped or placed, and where.
 * The lint (window.lint) gets D's VFX kinds too: vfx-quiet (an effect clipped or dropped by a quiet span), vfx-anchor
 * (an anchor not on screen: the effect falls back), vfx-card (no clear slot for a card), vfx-clock (vfx.json made
 * from another clock). */
(function (G) {
'use strict';
const DS = G.DS;
if (!DS || !G.CUES) { console.error('[vfx] d_lib.js and the clock must load first'); return; }
if (G.VFX && G.VFX.loaded) { console.warn('[vfx] d_vfx.js loaded twice: the second copy does nothing'); return; }
const W = 1920, H = 1080, FPS = 24, TAU = Math.PI * 2, EPS = 1e-6;
const f1 = x => (+x).toFixed(1), f2 = x => (+x).toFixed(2), f3 = x => (+x).toFixed(3), f4 = x => (+x).toFixed(4);
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const R = (i, s) => rand(i, s);
const eOut = u => 1 - Math.pow(1 - cl(u), 3), eIn = u => Math.pow(cl(u), 3), eIO = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const eBack = u => easeOutBack(cl(u), 2.2);
const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (c, a) => { const [r, g, b] = Array.isArray(c) ? c : hex(c); return `rgba(${r},${g},${b},${f3(cl(a))})`; };
const VFX = G.VFX = { cues: null, notes: [], loaded: true };
const notes = VFX.notes;
const note = (kind, t0, t1, src, msg) => { if (!notes.some(n => n.kind === kind && n.msg === msg)) notes.push({ kind, scene: '', i: '', src, t0, t1, n: 1, msg }); };

const CUE = DS.xhr(DS.ROOT + 'vfx.json');
if (!CUE) { DS.err('vfx: no video/ad/d/vfx.json (run node video/ad/d/vfx_cues.js)'); return; }
if (CUE.clock.version !== CUES.version || Math.abs(CUE.clock.duration - CUES.duration) > 1e-3)
  note('vfx-clock', 0, 0, 'vfx.json', `vfx.json was made from clock "${String(CUE.clock.version).slice(0, 30)}" (${CUE.clock.duration} s), this is "${String(CUES.version).slice(0, 30)}" (${CUES.duration} s): re-run node video/ad/d/vfx_cues.js`);

/* =========================================================================================== the DOM and the hook == */
const mk = (tag, o = {}, parent) => {
  const e = document.createElement(tag);
  if (o.id) e.id = o.id; if (o.cls) e.className = o.cls; if (o.css) e.style.cssText = o.css; if (o.html != null) e.innerHTML = o.html;
  if (parent) parent.appendChild(e); return e;
};
const stage = document.getElementById('stage');
const root = mk('div', { id: 'vfx-root', css: `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;background:#000` });
stage.parentNode.insertBefore(root, stage);
const back = mk('div', { id: 'vfx-back', css: `position:absolute;left:0;top:0;width:${W}px;height:${H}px;display:none;overflow:hidden` }, root);
const cam = mk('div', { id: 'vfx-cam', css: `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:50% 50%;isolation:isolate` }, root);
cam.appendChild(stage);
const cv = (cls, blend) => { const c = mk('canvas', { cls: 'vfx-cv ' + cls, css: `position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;display:none;z-index:200;${blend ? 'mix-blend-mode:' + blend : ''}` }, cam); c.width = W; c.height = H; return c; };
const cvS = cv('s', 'screen'), cvN = cv('n', null);
const ctxS = cvS.getContext('2d'), ctxN = cvN.getContext('2d');
const ui = mk('div', { id: 'vfx-ui', css: `position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;z-index:210` }, cam);

// the filters (user space = the root's CSS px; sRGB throughout, so the maps are read as written)
const FR = `x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"`;
// a square ramp (R across, G down, 0..1 over 3840 px), placed so its middle sits on a centre: feDisplacementMap with it
// is a scale about that centre (displacement = scale * (map - 0.5) = scale * (p - c) / 3840)
const RAMP = 3840;
const rampURL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${RAMP}" height="${RAMP}"><defs>` +
  `<linearGradient id="r" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>` +
  `<linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#0f0"/></linearGradient></defs>` +
  `<rect width="${RAMP}" height="${RAMP}" fill="url(#r)"/><rect width="${RAMP}" height="${RAMP}" fill="url(#g)" style="mix-blend-mode:screen"/></svg>`);
// the zoom blur: ZB_TAPS independent taps of the source (a chain of doubling passes would reuse each stage twice, and
// Skia evaluates a shared filter input once per use: exponential), averaged in a balanced tree
const ZB_TAPS = 8;
const zbFilter = () => {
  let h = '';
  for (let j = 1; j < ZB_TAPS; j++) h += `<feDisplacementMap in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" result="t${j}" class="zbd"/>`;
  let lv = ['SourceGraphic'].concat([...Array(ZB_TAPS - 1)].map((_, j) => 't' + (j + 1))), n = 0;
  while (lv.length > 1) {
    const nx = [];
    for (let i = 0; i < lv.length; i += 2) { const r = 'm' + (n++); h += `<feComposite in="${lv[i]}" in2="${lv[i + 1]}" operator="arithmetic" k1="0" k2=".5" k3=".5" k4="0" result="${r}"/>`; nx.push(r); }
    lv = nx;
  }
  return h;
};
const tf = (id, vals) => ['R', 'G', 'B'].map(c => `<feFunc${c} type="discrete" tableValues="${vals}"/>`).join('');
const svg = mk('div', { css: 'position:absolute;width:0;height:0;overflow:hidden', html: `<svg width="0" height="0" style="position:absolute"><defs>
  <filter id="vfx-zb" ${FR}><feImage id="vfx-zb-map" href="${rampURL}" x="0" y="0" width="${RAMP}" height="${RAMP}" preserveAspectRatio="none" result="map"/>${zbFilter()}</filter>
  <filter id="vfx-ca" ${FR}>
    <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
    <feOffset in="r" dx="0" dy="0" result="ro0" id="vfx-ca-ro"/>
    <feComposite in="ro0" in2="r" operator="over" result="ro"/>
    <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
    <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
    <feOffset in="b" dx="0" dy="0" result="bo0" id="vfx-ca-bo"/>
    <feComposite in="bo0" in2="b" operator="over" result="bo"/>
    <feComposite in="ro" in2="g" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="rg"/>
    <feComposite in="rg" in2="bo" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/></filter>
  <filter id="vfx-bloom" ${FR}>
    <feColorMatrix in="SourceGraphic" type="matrix" id="vfx-bl-key" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1" result="key"/>
    <feComposite in="SourceGraphic" in2="key" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="hl"/>
    <feGaussianBlur in="hl" stdDeviation="9" result="g1"/>
    <feGaussianBlur in="hl" stdDeviation="34" result="g2"/>
    <feComposite in="SourceGraphic" in2="g1" operator="arithmetic" k1="0" k2="1" k3="0" k4="0" result="s1" id="vfx-bl-1"/>
    <feComposite in="s1" in2="g2" operator="arithmetic" k1="0" k2="1" k3="0" k4="0" id="vfx-bl-2"/></filter>
  <filter id="vfx-smear" ${FR}><feGaussianBlur stdDeviation="0 0" edgeMode="duplicate" id="vfx-sm"/></filter>
  <filter id="vfx-imp" ${FR}>
    <feColorMatrix in="SourceGraphic" type="matrix" values=".2126 .7152 .0722 0 0  .2126 .7152 .0722 0 0  .2126 .7152 .0722 0 0  0 0 0 1 0"/>
    <feComponentTransfer id="vfx-imp-t">${tf('p', '0 0 0 1 1')}</feComponentTransfer></filter>
  <linearGradient id="vfx-gogo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F59BFF"/><stop offset=".45" stop-color="#C13BFF"/><stop offset="1" stop-color="#5E12C9"/></linearGradient>
</defs></svg>` }, document.body);
const $f = id => document.getElementById(id);
const ZB = { map: $f('vfx-zb-map'), d: [...svg.querySelectorAll('.zbd')] };
const CA = { ro: $f('vfx-ca-ro'), bo: $f('vfx-ca-bo') };
const BL = { key: $f('vfx-bl-key'), c1: $f('vfx-bl-1'), c2: $f('vfx-bl-2') };
const SM = $f('vfx-sm'), IMP = $f('vfx-imp-t');
const setA = (e, k, v) => { const s = String(v); if (e.getAttribute(k) !== s) e.setAttribute(k, s); };
const setS = (e, k, v) => { if (e.style[k] !== v) e.style[k] = v; };

// the faces: the caption face (Segoe UI Black), the menacing's Japanese face; warmed so they are in before __ready
const JP = '"Noto Sans JP", "Yu Gothic UI", "Yu Gothic", "Meiryo", sans-serif';
mk('div', { css: 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap',
  html: `<span style="font:900 40px 'Segoe UI Black','Segoe UI'">THEO BARNABY</span><span style="font:700 30px 'Segoe UI'">Wrote</span><span style="font:900 60px ${JP.replace(/"/g, "'")}">ゴ</span>` }, document.body);
(G.__waits = G.__waits || []).push(document.fonts.load(`900 100px ${JP}`, 'ゴ').catch(() => {}), document.fonts.load(`900 80px "Segoe UI Black"`, 'THEO').catch(() => {}));

// the hook: the scenes render, then the layer
let inner = null;
const wrapped = function (t) {
  const r = inner ? inner(t) : 0;
  try { VFX.render(+t); } catch (e) { DS.err('vfx render @' + (+t).toFixed(2) + ': ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
  return G.__errors ? G.__errors.length : r;
};
Object.defineProperty(G, 'render', { configurable: true, enumerable: true, get: () => (inner ? wrapped : undefined), set: f => { inner = f; } });

/* ============================================================================================ the scenes, on screen == */
const sceneAt = t => { let s = null; for (const x of SCENES) if (!x._broken && x.start <= t + EPS) s = x; return s && t < (s.next ? s.next.start : s.end + EPS) ? s : null; };
/** The D shots on screen at t (their scene up, t inside the item). */
const shotsAt = t => {
  const s = sceneAt(t); if (!s) return [];
  return DS.SHOTS.filter(r => r.it && String(r.scene) === String(s.id) && t >= r.it.at - EPS && t < r.it.end - EPS);
};
const camOf = (r, t) => DS.fit(r.S, r.cam(t));
const boxRect = (r, name, t) => { const b = r.S.kind === 'track' ? r.S.box(name, t) : null; return b ? DS.rectToFrame(r.S, camOf(r, t), b) : null; };
/** The click of a pointer on screen nearest `at` (within 0.06 s): {rec, c (CSS px), t}. */
const clickNear = at => {
  for (const r of DS.SHOTS) {
    if (!r.P || !r.it || at < r.it.at - EPS || at >= r.it.end) continue;
    const c = (r.P.plan().clicks || []).find(k => Math.abs(k.t - at) < .06);
    if (c) return { rec: r, c };
  }
  return null;
};
/** A D comp's main element on screen (system #win, card #stage3d, evolution #gba, ...): its rect in frame px. */
const COMP_SEL = { system: '#win', card: '#stage3d', evolution: '#gba', scouter: 'body', fusion: 'body', gbabox: 'body' };
const compRect = (name, t) => {
  const s = sceneAt(t); if (!s) return null;
  for (const f of s.root.querySelectorAll('iframe')) {
    const src = f.getAttribute('src') || '';
    if (!src.endsWith('look/' + name + '.html') || f.style.visibility === 'hidden') continue;
    let d = null; try { d = f.contentDocument; } catch (e) { }
    const el = d && d.querySelector(COMP_SEL[name] || 'body');
    if (!el || el.style.display === 'none') continue;
    let b = el.getBoundingClientRect();
    if ((b.width < 2 || b.height < 2) && el.offsetWidth > 2) b = { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
    if (b.width < 2 || b.height < 2) continue;
    return { x: b.left, y: b.top, w: b.width, h: b.height, el, frame: f };
  }
  return null;
};
/** An anchor at time t for an effect keyed at `at`: {x, y, rect?} in frame px, or null. */
const anchor = (spec, t, at) => {
  if (!spec || spec === 'centre') return { x: W / 2, y: H / 2 };
  if (spec.includes('|')) { for (const s1 of spec.split('|')) { const a = anchor(s1, t, at); if (a) return a; } return null; }
  if (spec.startsWith('el:')) {
    const s = sceneAt(t), el = s && s.root.querySelector(spec.slice(3));
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return b.width > 1 && b.height > 1 ? { x: b.left + b.width / 2, y: b.top + b.height / 2, rect: { x: b.left, y: b.top, w: b.width, h: b.height } } : null;
  }
  if (spec === 'click') {
    const k = clickNear(at); if (!k) return null;
    const p = DS.toFrame(k.rec.S, camOf(k.rec, t), [k.c.x, k.c.y]);
    return { x: p[0], y: p[1], rec: k.rec };
  }
  if (spec.startsWith('box:')) {
    for (const r of shotsAt(t)) { const b = boxRect(r, spec.slice(4), t); if (b) return { x: b.x + b.w / 2, y: b.y + b.h / 2, rect: b, rec: r }; }
    return null;
  }
  if (spec.startsWith('comp:')) { const b = compRect(spec.slice(5), t); return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2, rect: b } : null; }
  return null;
};
const anchorOr = (e, t, at) => {
  const a = anchor(e.at, t, at);
  if (a) return a;
  if (String(e.at).startsWith('el:')) return { x: W / 2, y: H / 2, none: true };
  note('vfx-anchor', e.t != null ? e.t : e.a, e.t != null ? e.t : e.b, e.id, `${e.at} is not on screen: drawn at the frame's centre`);
  return { x: W / 2, y: H / 2 };
};

/* ================================================================================== the cue list, as drawn (init) == */
let READY = false;
const L = { impact: [], focus: [], shake: [], ca: [], rays: [], bloom: [], particles: [], ring: [], card: [], cutin: [], menacing: [], smear: [], spin: [], starwipe: [], zoomblur: [], slash: [] };
let QUIET = [];
const DISTORT = ['impact', 'shake', 'ca', 'zoomblur', 'smear'];
function init() {
  READY = true;
  const fx = CUE.fx.map(e => Object.assign({}, e));
  // the crash zooms in the scenes: a zoom blur and focus lines each
  for (const r of DS.SHOTS) {
    if (!r.it) continue;
    for (const m of (r.cam.moves || [])) {
      if (m.ease !== 'crash' || m.at < r.it.at - EPS || m.at >= r.it.end) continue;
      const c1 = camOf(r, m.at - 1e-4), c2 = camOf(r, m.at + m.d + 1e-4);
      const fp = fixedPoint(r, c1, c2);
      const id = `crash:${r.label}@${f2(m.at)}`;
      fx.push({ id: id + '.zoomblur', fx: 'zoomblur', t: m.at, d: m.d + 1 / FPS, rec: r, z1: c1.z, z2: c2.z, cx: fp[0], cy: fp[1], from: `scene ${r.scene}: ${r.label}, a crash zoom` });
      if (!fx.some(e => e.fx === 'focus' && Math.abs(e.t - m.at) < .08))
        fx.push({ id: id + '.focus', fx: 'focus', t: m.at, d: .3, tone: toneAt(m.at), at: 'fixed', cx: fp[0], cy: fp[1], n: 84, from: `scene ${r.scene}: ${r.label}, a crash zoom` });
    }
  }
  // the quiet: vfx.json's, and every shot's o.proof
  QUIET = CUE.quiet.slice();
  for (const r of DS.SHOTS) for (const [a, b] of (r.proof || [])) QUIET.push({ a, b, kind: 'proof', why: `scene ${r.scene}: ${r.label} (o.proof)` });
  QUIET.sort((x, y) => x.a - y.a);
  for (const e of fx) {
    if (!DISTORT.includes(e.fx)) continue;
    if (e.fx === 'impact') e.d = e.frames / FPS;
    // a smear: its outgoing streak must be clear of every proof span; its landing (2 frames) may run into a proof
    // that starts on the cut (the hand-backs' cards are level from the cut)
    const kinds = e.fx === 'smear' ? ['proof'] : ['proof', 'line'];
    const t0 = e.fx === 'smear' ? e.t - e.d : e.t, t1 = e.fx === 'smear' ? e.t - 1e-3 : e.t + e.d;
    const inQ = QUIET.find(q => kinds.includes(q.kind) && t0 >= q.a - EPS && t0 < q.b - EPS);
    if (inQ && e.fx !== 'smear') { e.drop = inQ.why; note('vfx-quiet', e.t, e.t, e.id, `dropped: it falls inside a quiet span (${inQ.why})`); continue; }
    const nx = QUIET.find(q => kinds.includes(q.kind) && q.a > t0 + EPS && q.a < t1 - EPS);
    if (nx) {
      if (e.fx === 'smear') { e.d0 = e.d; e.d = e.t - nx.b; if (e.d < 2 / FPS) { e.drop = nx.why; note('vfx-quiet', e.t, e.t, e.id, `dropped: ${nx.why} runs to ${f2(nx.b)}`); continue; } note('vfx-quiet', e.t - e.d, e.t, e.id, `clipped to ${f2(e.d)} s: after ${nx.why}`); continue; }
      if (e.fx === 'impact' || nx.a - e.t < 1.5 / FPS) { e.drop = nx.why; note('vfx-quiet', e.t, e.t, e.id, `dropped: ${nx.why} starts ${f2(nx.a - e.t)} s after it`); continue; }
      e.d0 = e.d; e.d = nx.a - e.t; note('vfx-quiet', e.t, nx.a, e.id, `clipped from ${f2(e.d0)} s to ${f2(e.d)} s: it decays before ${nx.why}`);
    }
  }
  for (const e of fx) if (!e.drop && L[e.fx]) L[e.fx].push(e);
  for (const k in L) L[k].sort((a, b) => (a.t != null ? a.t : a.a) - (b.t != null ? b.t : b.a));
  VFX.cues = fx;
  buildCards(); buildCutins(); buildMenacing();
}
const toneAt = t => { const s = sceneAt(t + .01), p = s && s.rows ? s.rows[0].prefix : ''; return (CUE.tones || {})[p] || 'light'; };
/** A crash zoom's fixed point in frame px: the source point that keeps its frame position from the first camera to the
 * last (the zoom's own centre), clamped inside the middle of the frame. */
function fixedPoint(r, c1, c2) {
  const rot = c => { const a = (c.r || 0) * Math.PI / 180; return [Math.cos(a) * c.z, -Math.sin(a) * c.z, Math.sin(a) * c.z, Math.cos(a) * c.z]; };
  const A = rot(c1), B = rot(c2);
  // A (p - c1) = B (p - c2)  ->  (A - B) p = A c1 - B c2
  const M = [A[0] - B[0], A[1] - B[1], A[2] - B[2], A[3] - B[3]];
  const rhs = [A[0] * c1.x + A[1] * c1.y - B[0] * c2.x - B[1] * c2.y, A[2] * c1.x + A[3] * c1.y - B[2] * c2.x - B[3] * c2.y];
  const det = M[0] * M[3] - M[1] * M[2];
  if (Math.abs(det) < 1e-6) return [W / 2, H / 2];
  const p = [(rhs[0] * M[3] - M[1] * rhs[1]) / det, (M[0] * rhs[1] - rhs[0] * M[2]) / det];
  const F = DS.toFrame(r.S, c1, p);
  return [cl(F[0], W * .2, W * .8), cl(F[1], H * .2, H * .8)];
}

/* ================================================================================================ the frame ======== */
VFX.active = t => {
  if (!READY) init();
  const on = [];
  for (const k in L) for (const e of L[k]) if (live(e, t)) on.push(e.id);
  return on;
};
// window.VFX_SKIP = {zoomblur: 1, bloom: 1, ...}: effect kinds left out (timing and comparisons only)
const live = (e, t) => {
  if (G.VFX_SKIP && G.VFX_SKIP[e.fx]) return false;
  if (e.t != null && e.a == null) {
    if (e.fx === 'smear') return t >= e.t - e.d - EPS && t < e.t + e.din - EPS;
    if (e.fx === 'impact') return t >= e.t - EPS && t < e.t + e.frames / FPS - EPS;
    return t >= e.t - EPS && t < e.t + e.d - EPS;
  }
  return t >= e.a - EPS && t < e.b - EPS;
};
const frameNo = t => Math.floor(t * FPS + .01);              // the film frame t is on (tolerant of rounded times)

let dirtyN = false, dirtyS = false;
VFX.render = t => {
  if (!READY) init();
  if (G.VFX_OFF) { off(); return; }
  // ---- the camera: shake, whip pan
  let sx = 0, sy = 0, rot = 0, cover = 0, smearK = 0;
  const fn = frameNo(t);
  for (const e of L.shake) {
    if (!live(e, t)) continue;
    const u = (t - e.t) / e.d, A = e.amp * Math.pow(1 - u, 2.1), k = fn - frameNo(e.t), seed = hashId(e.id);
    const ang = (k % 2 ? Math.PI : 0) + (R(k, seed) - .5) * 2.2 + (k === 0 ? Math.PI / 2 : 0);
    const mag = A * (k === 0 ? 1 : .55 + .45 * R(k, seed + 1));
    sx += Math.cos(ang) * mag; sy += Math.sin(ang) * mag; rot += (R(k, seed + 2) - .5) * .5 * A / 14; cover = Math.max(cover, A);
  }
  for (const e of L.smear) {
    if (!live(e, t)) continue;
    const k = smearK_(e, t);                                // the outgoing picture streaks out left; the new one lands
    if (t < e.t) sx -= 260 * k; smearK = Math.max(smearK, k);
  }
  const mag = Math.max(Math.abs(sx), Math.abs(sy) * W / H) + Math.abs(rot) * Math.PI / 180 * 1100 + 2.4 * (4 + 110 * smearK) * (smearK > .001);
  const sc = mag > .01 ? 1 + 2 * (mag + 2) / W * 1.02 : 1;
  setS(cam, 'transform', mag > .01 ? `translate(${f2(sx)}px,${f2(sy)}px) rotate(${f3(rot)}deg) scale(${f4(sc)})` : '');
  // ---- the filters: the picture's own optics on #stage (the zoom blur, the smear, the bloom: the cards and the
  // overlays drawn here stay sharp); the lens and the impact frame on everything
  const FS = [], F = [];
  const zb = zoomBlur(t); if (zb) FS.push('url(#vfx-zb)');
  if (smearK > .001) { setA(SM, 'stdDeviation', `${f1(4 + 110 * smearK)} ${f1(1.5 * smearK)}`); FS.push('url(#vfx-smear)'); }
  const bl = bloom(t); if (bl) FS.push('url(#vfx-bloom)');
  setS(stage, 'filter', FS.join(' '));
  const imp = L.impact.find(e => live(e, t));
  const ca = imp ? 0 : split(t); if (ca) F.push('url(#vfx-ca)');
  if (imp) {
    // the first frame at or after the hit is the negative, the second the positive
    const neg = frameNo(t) === Math.ceil(imp.t * FPS - .01);
    for (const f of IMP.children) setA(f, 'tableValues', neg ? '1 1 1 0 0' : '0 0 0 1 1');
    F.push('url(#vfx-imp)');
  }
  setS(root, 'filter', F.join(' '));
  // ---- the canvases
  const nN = [], nS = [];
  for (const e of L.focus) if (live(e, t)) nN.push(() => drawFocus(ctxN, e, t));
  for (const e of L.ring) if (live(e, t)) nN.push(() => drawRing(ctxN, e, t));
  // rays light a dark ground (screen); on the app's ivory they are painted (normal blending, a deeper colour)
  for (const e of L.rays) if (live(e, t)) (e.blend === 'normal' ? nN : nS).push(() => drawRays(e.blend === 'normal' ? ctxN : ctxS, e, t));
  for (const e of L.particles) if (live(e, t)) (e.kind === 'motes' ? nS : nN).push(() => PART[e.kind](e.kind === 'motes' ? ctxS : ctxN, e, t));
  for (const e of L.smear) if (live(e, t)) nS.push(() => drawStreaks(ctxS, e, t));
  for (const e of L.slash) if (live(e, t)) nN.push(() => drawSlash(ctxN, e, t));
  paint(cvN, ctxN, nN, 'N'); paint(cvS, ctxS, nS, 'S');
  // ---- the set pieces
  renderCards(t); renderCutins(t); renderMenacing(t); renderSpin(t); renderWipe(t);
};
/** Everything this layer sets, put back (window.VFX_OFF: the scenes alone, for comparisons and timing). */
function off() {
  setS(cam, 'transform', ''); setS(stage, 'filter', ''); setS(root, 'filter', ''); cam.style.clipPath = ''; back.style.display = 'none'; wipeOn = false;
  for (const c of [cvN, cvS]) setS(c, 'display', 'none');
  for (const el of ui.children) setS(el, 'display', 'none');
  for (const e of L.spin) { const B = bannerOf(e.scene); if (B && B.f.__vfx) { B.f.style.transform = ''; B.f.__vfx = false; } }
}
const hashId = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function paint(c, ctx, jobs, k) {
  const dirty = k === 'N' ? dirtyN : dirtyS;
  if (!jobs.length) { if (dirty) { ctx.clearRect(0, 0, W, H); setS(c, 'display', 'none'); } if (k === 'N') dirtyN = false; else dirtyS = false; return; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.clearRect(0, 0, W, H);
  for (const j of jobs) { ctx.save(); j(); ctx.restore(); }
  setS(c, 'display', 'block');
  if (k === 'N') dirtyN = true; else dirtyS = true;
}

/* ---- zoom blur: ZB_TAPS scales about the zoom's centre, spread k (the zoom over the shutter,
 * 1/24 s: as strong as the zoom is fast; at most 0.11) ------------------------------------------------------------ */
function zoomBlur(t) {
  let best = null, kb = 0;
  for (const e of L.zoomblur) {
    if (!live(e, t)) continue;
    const z = camOf(e.rec, t).z, zp = camOf(e.rec, Math.max(e.t, t - 1 / FPS)).z;
    const k = Math.min(.11, Math.abs(Math.log(z / zp)) * .9);
    if (k > kb) { kb = k; best = e; }
  }
  if (!best || kb < .012) return null;                   // below about 12 px at the frame's edge it is not seen
  setA(ZB.map, 'x', f1(best.cx - RAMP / 2)); setA(ZB.map, 'y', f1(best.cy - RAMP / 2));
  // the taps sample inward (1 - j k / (taps - 1)): always inside the frame
  ZB.d.forEach((d, i) => setA(d, 'scale', f2(-RAMP * kb * (i + 1) / (ZB_TAPS - 1))));
  return best;
}
/* ---- the RGB split: red up-left, blue down-right (offsets only: a displacement pass costs about 0.9 s a frame in
 * headless Chrome); the peak of every split on screen ---------------------------------------------------------------- */
function split(t) {
  let a = 0;
  for (const e of L.ca) { if (!live(e, t)) continue; const u = (t - e.t) / e.d; a = Math.max(a, .75 * e.amp * Math.pow(1 - u, 1.6)); }
  if (a < .3) return 0;
  setA(CA.ro, 'dx', f2(-a * .75)); setA(CA.ro, 'dy', f2(-a * .22)); setA(CA.bo, 'dx', f2(a * .75)); setA(CA.bo, 'dy', f2(a * .22));
  return a;
}
/* ---- bloom: the source times a key (its own colour, or its luminance on dark grounds), blurred twice, added ------ */
function bloom(t) {
  let best = null, kb = 0;
  for (const e of L.bloom) {
    if (!live(e, t)) continue;
    const pk = e.peak != null ? e.peak : e.a + .08;
    const k = t < pk ? eOut((t - e.a) / Math.max(.04, pk - e.a)) : 1 - eIO((t - pk) / Math.max(.05, e.b - pk));
    if (e.k * k > kb) { kb = e.k * k; best = e; }
  }
  if (!best || kb < .01) return null;
  const tn = best.tint || [1, 1, 1], m = (tn[0] + tn[1] + tn[2]) / 3, lum = Math.max(...tn) - Math.min(...tn) < .25;
  let row;
  if (lum) { const g = 3.2, th = .8; row = [.2126 * g, .7152 * g, .0722 * g, 0, -th * g]; }
  else { const g = 4.4; row = [(tn[0] - m) * g, (tn[1] - m) * g, (tn[2] - m) * g, 0, 0]; }
  const r = row.map(f4).join(' ');
  setA(BL.key, 'values', `${r}  ${r}  ${r}  0 0 0 0 1`);
  setA(BL.c1, 'k3', f3(1.1 * kb)); setA(BL.c2, 'k3', f3(.9 * kb));
  return best;
}

/* ============================================================================================ the canvas effects == */
function drawFocus(ctx, e, t) {
  const u = (t - e.t) / e.d, a = e.at === 'fixed' ? { x: e.cx, y: e.cy } : anchorOr(e, t, e.t);
  const fn = frameNo(t), seed = hashId(e.id), n = e.n || 90;
  const alpha = u < .2 ? 1 : 1 - eIn((u - .2) / .8);
  const col = e.tone === 'dark' ? [255, 255, 255] : [8, 8, 10];
  // the clear ellipse (about the frame's middle third) grows as the lines retreat to the edges; each line a sliver
  // from beyond the frame's corner to its own inner end, a new set every frame
  const g = eOut(u), rx = W * (.26 + .22 * g), ry = H * (.26 + .22 * g), far = 2300, N = Math.round((n || 90) * 1.6);
  ctx.fillStyle = rgba(col, .9 * alpha);
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const ang = (i + .8 * R(i + fn * 131, seed)) / N * TAU, c = Math.cos(ang), s = Math.sin(ang);
    const thick = R(i + fn * 17, seed + 3) < .22, w = thick ? 10 + 22 * R(i + fn * 7, seed + 4) : 2 + 7 * R(i + fn * 13, seed + 6);
    const inr = (thick ? 1.05 : .85) + .55 * Math.pow(R(i + fn * 59, seed + 5), 1.4);
    const x0 = a.x + c * rx * inr, y0 = a.y + s * ry * inr, x1 = a.x + c * far, y1 = a.y + s * far, px = -s * w, py = c * w;
    ctx.moveTo(x0, y0); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.closePath();
  }
  ctx.fill();
}
function drawRing(ctx, e, t) {
  const a = anchorOr(e, t, e.t), col = hex(e.color || '#FFFFFF');
  for (const [dl, sz] of [[0, 1], [.07, .72], [.14, .48]]) {
    const u = (t - e.t - dl) / (e.d - dl); if (u < 0 || u >= 1) continue;
    const r = 30 + 900 * sz * eOut(u), w = (34 * sz + 2) * Math.pow(1 - u, 1.4), al = Math.pow(1 - u, 1.2);
    ctx.lineWidth = w + 6; ctx.strokeStyle = rgba([20, 14, 4], .35 * al); ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.stroke();
    ctx.lineWidth = w * 2.2; ctx.strokeStyle = rgba(col, .55 * al); ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = rgba([255, 255, 255], .95 * al); ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.stroke();
  }
  // the flash at the centre and the impact spikes
  const u = (t - e.t) / e.d, seed = hashId(e.id);
  if (u < .25) {
    const k = 1 - u / .25, g = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, 230);
    g.addColorStop(0, rgba([255, 255, 255], k)); g.addColorStop(.35, rgba(col, .7 * k)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.fillRect(a.x - 240, a.y - 240, 480, 480);
  }
  if (u < .5) {
    const k = 1 - u / .5, r0 = 60 + 500 * eOut(u);
    ctx.fillStyle = rgba([255, 255, 255], .9 * k); ctx.strokeStyle = rgba(col, .8 * k); ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const ang = (i + R(i, seed) * .6) / 16 * TAU, len = (120 + 260 * R(i, seed + 1)) * k, w = 5 + 9 * R(i, seed + 2), c = Math.cos(ang), s = Math.sin(ang);
      ctx.beginPath(); ctx.moveTo(a.x + c * r0 - s * w, a.y + s * r0 + c * w); ctx.lineTo(a.x + c * (r0 + len), a.y + s * (r0 + len)); ctx.lineTo(a.x + c * r0 + s * w, a.y + s * r0 - c * w); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}
/** Light rays from behind a window: wedges out of its centre, a slow turn, a burst out on the open, the window itself
 * cut out of them (they come from behind it). */
function drawRays(ctx, e, t) {
  const A = anchorOr(e, t, e.a), u = t - e.a, seed = hashId(e.id), col = hex(e.color);
  const kin = eOut(u / .22), kout = 1 - eIO((t - (e.b - .32)) / .32);
  const k = e.k * kin * kout;
  if (k < .005) return;
  let cx = A.x, cy = A.y, rect = A.rect;
  if (e.at === 'comp:evolution' && rect) { cx = rect.x + rect.w / 2; cy = rect.y + rect.h * .4; }
  const reach = 300 + 1500 * eOut(u / .45), n = 26, turn = u * .22 + R(1, seed) * TAU;
  const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, reach);
  const pa = e.blend === 'normal' ? .42 : 1;
  g.addColorStop(0, rgba(col, .95 * pa)); g.addColorStop(.35, rgba(col, .5 * pa)); g.addColorStop(1, rgba(col, 0));
  ctx.globalAlpha = cl(k); ctx.fillStyle = g; ctx.filter = 'blur(6px)';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a0 = turn + (i + R(i, seed + 2) * .5) / n * TAU, wd = (.035 + .075 * R(i, seed + 3)) * (1 + .25 * Math.sin(u * 3 + i));
    ctx.moveTo(cx, cy); ctx.arc(cx, cy, reach * (.7 + .3 * R(i, seed + 4)), a0, a0 + wd); ctx.closePath();
  }
  ctx.fill();
  // the core glow
  const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, 520);
  g2.addColorStop(0, rgba(col, .55 * pa)); g2.addColorStop(1, rgba(col, 0));
  ctx.filter = 'none'; ctx.fillStyle = g2; ctx.fillRect(cx - 520, cy - 520, 1040, 1040);
  // cut the window (or the evolution's text box) out: the rays come from behind it
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out'; ctx.filter = 'blur(10px)'; ctx.fillStyle = '#000';
  const masks = [].concat(e.mask || []);
  if (rect && masks.includes('window')) ctx.fillRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8);
  for (const m of masks) if (m.startsWith('box:')) for (const r of shotsAt(t)) { const b = boxRect(r, m.slice(4), t); if (b) ctx.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12); }
  // the evolution: not over its text box, and from behind the creature (the middle of the upper picture)
  if (rect && masks.includes('box')) { ctx.fillRect(rect.x, rect.y + rect.h * .64, rect.w, rect.h * .4); ctx.fillRect(rect.x + rect.w * .25, rect.y + rect.h * .04, rect.w * .5, rect.h * .58); }
  // nothing over a page of text in the picture: the README's Notepad window, under its own camera
  for (const q of livePolys('readme', '#np', t)) { ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); }
}
/** A panel's slash-in: speed lines streaking across it along the slash (from the upper right), a bright blade stroke
 * first; on the panel the scene tags (at 'el:...'), else in the frame's top and bottom bands. */
function drawSlash(ctx, e, t) {
  const u = (t - e.t) / e.d, A = anchorOr(e, t, e.t), seed = hashId(e.id), fn = frameNo(t);
  const r = A.none || !A.rect ? null : A.rect;
  const col = e.tone === 'dark' ? [255, 255, 255] : [10, 10, 12], al = u < .25 ? 1 : 1 - eIn((u - .25) / .75);
  const ang = -.42, ca = Math.cos(ang), sa = Math.sin(ang);
  const bands = r ? [r] : [{ x: 0, y: 0, w: W, h: H * .2 }, { x: 0, y: H * .8, w: W, h: H * .2 }];
  for (const b of bands) {
    ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip();
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, span = Math.hypot(b.w, b.h);
    ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.fillStyle = rgba(col, .85 * al);
    for (let i = 0; i < 44; i++) {
      const off = (R(i + fn * 37, seed) - .5) * span, len = (.25 + .5 * R(i + fn * 11, seed + 1)) * span, w = 1.5 + 7 * Math.pow(R(i + fn * 5, seed + 2), 2);
      const x = -span / 2 + (R(i, seed + 3) * span) - u * span * .8;
      ctx.beginPath(); ctx.moveTo(x, off); ctx.lineTo(x + len, off - w / 2); ctx.lineTo(x + len, off + w / 2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // the blade: one bright stroke across the panel at the slash, gone in a third of the burst
    if (u < .33) {
      const k = 1 - u / .33, x0 = b.x - 40, y0 = b.y + b.h * .85, x1 = b.x + b.w + 40, y1 = b.y + b.h * .15;
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = rgba([255, 244, 214], .9 * k); ctx.lineWidth = 26 * k + 4; ctx.shadowColor = 'rgba(211,161,74,.9)'; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * eOut(u / .33 + .2), y0 + (y1 - y0) * eOut(u / .33 + .2)); ctx.stroke();
      ctx.restore();
    }
  }
}
/** A smear's strength at t: rising to the cut (eased in), then the landing (2 frames, falling fast). */
const smearK_ = (e, t) => (t < e.t ? Math.pow(cl((t - (e.t - e.d)) / e.d), 2.2) : .42 * Math.pow(1 - cl((t - e.t) / e.din), 1.5));
/** An element of a live D page shown as a picture (DS.live: readme, shop ...), as frame-px quads under its shot's
 * camera: the element's box in the page (its own 1920x1080 px), its corners through DS.toFrame. */
function livePolys(name, sel, t) {
  const out = [];
  for (const r of shotsAt(t)) {
    if (r.S.kind !== 'live' || r.S.name !== name) continue;
    const s = sceneAt(t), f = s && [...s.root.querySelectorAll('iframe')].find(x => (x.getAttribute('src') || '').endsWith('look/' + name + '.html'));
    let el = null; try { el = f && f.contentDocument.querySelector(sel); } catch (e) { }
    if (!el) continue;
    const b = el.getBoundingClientRect(), c = camOf(r, t);
    out.push([[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]].map(p => DS.toFrame(r.S, c, p)));
  }
  return out;
}
/** The whip pan's streaks: bright horizontal lines across the frame at the peak of the smear. */
function drawStreaks(ctx, e, t) {
  const k = smearK_(e, t), seed = hashId(e.id);
  for (let i = 0; i < 40; i++) {
    const y = R(i, seed) * H, h = 1 + 5 * R(i, seed + 1), x = (R(i, seed + 2) - .3) * W, len = 300 + 900 * R(i, seed + 3);
    const g = ctx.createLinearGradient(x, 0, x + len, 0);
    g.addColorStop(0, rgba([255, 255, 255], 0)); g.addColorStop(.5, rgba([255, 255, 255], .5 * k)); g.addColorStop(1, rgba([255, 255, 255], 0));
    ctx.fillStyle = g; ctx.fillRect(x, y, len, h);
  }
}

/* ---- particles (seeded, a pure function of t): motes, sparks, glints, flakes ----------------------------------- */
const sprites = {};
const sprite = (key, col) => {
  if (sprites[key]) return sprites[key];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, rgba(col, .95)); g.addColorStop(.5, rgba(col, .28)); g.addColorStop(1, rgba(col, 0));
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (sprites[key] = c);
};
const env = (e, t, fin = .3, fout = .3) => Math.min(eOut((t - e.a) / fin), 1 - eIO((t - (e.b - fout)) / fout));
const PART = {
  /** The System's blue motes: rising from in and around the window, twinkling, respawning in new places. */
  motes(ctx, e, t) {
    const A = anchorOr(e, t, e.a), r = A.rect || { x: A.x - 400, y: A.y - 250, w: 800, h: 500 }, seed = e.seed || 1, k = env(e, t);
    const sp = sprite('mote', [124, 200, 255]);
    if (A.rect) { ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(r.x + r.w - 24, r.y + 24, -(r.w - 48), r.h - 48); ctx.clip('evenodd'); }
    for (let i = 0; i < 90; i++) {
      const life = 1.1 + 1.3 * R(i, seed), ph = R(i, seed + 1) * life, el = t - e.a + ph, cyc = Math.floor(el / life), age = el - cyc * life;
      const j = i * 977 + cyc * 131;
      const x0 = r.x - 60 + (r.w + 120) * R(j, seed + 2), y0 = r.y + r.h * (.1 + 1.0 * R(j, seed + 3));
      const vy = 40 + 90 * R(j, seed + 4), dr = 8 + 22 * R(j, seed + 5);
      const x = x0 + Math.sin(age * 1.9 + R(j, seed + 6) * TAU) * dr, y = y0 - vy * age;
      const s = (2.4 + 6 * Math.pow(R(j, seed + 7), 2)) * 5, tw = .65 + .35 * Math.sin(age * 9 + i);
      ctx.globalAlpha = cl(k * Math.sin(Math.PI * age / life) * tw);
      ctx.drawImage(sp, x - s / 2, y - s / 2, s, s);
    }
  },
  /** Fusion's gold sparks: embers rising off the card from FU, a burst out of it on HA!. */
  sparks(ctx, e, t) {
    const A = anchorOr(e, t, e.burst || e.a), seed = e.seed || 3, k = env(e, t, .15, .25);
    const r = A.rect || { x: A.x - 300, y: A.y - 150, w: 600, h: 300 };
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {                           // embers off the card's edges
      const life = .6 + .6 * R(i, seed), ph = R(i, seed + 1) * life, el = t - e.a + ph, cyc = Math.floor(el / life), age = el - cyc * life, j = i * 331 + cyc * 17;
      const side = R(j, seed + 8), ex = side < .5 ? r.x + r.w * R(j, seed + 2) : (side < .75 ? r.x - 10 : r.x + r.w + 10), ey = side < .5 ? r.y + r.h + 6 : r.y + r.h * R(j, seed + 3);
      const calm = e.settle != null && t >= e.settle ? .45 : 1;          // the held card: slower, softer
      if (calm < 1 && i % 2) continue;
      const x = ex + Math.sin(age * 5 * calm + i) * 10, y = ey - (140 + 240 * R(j, seed + 4)) * calm * age;
      const al = k * Math.sin(Math.PI * age / life);
      ember(ctx, x, y, x + Math.sin(age * 5 + i) * 3, y + 14 + 10 * R(j, 9), 2.2 + 2 * R(j, seed + 5), al);
    }
    if (e.burst != null && t >= e.burst) {
      const tau = t - e.burst, B = anchorOr(e, e.burst, e.burst), bx = B.x, by = B.y;
      for (let i = 0; i < 80; i++) {
        const life = .45 + .55 * R(i, seed + 20); if (tau > life) continue;
        const ang = -Math.PI / 2 + (R(i, seed + 21) - .5) * TAU * .95, v0 = 700 + 1500 * Math.pow(R(i, seed + 22), 1.6), dk = 3.2;
        const pos = s => { const q = (1 - Math.exp(-dk * s)) / dk; return [bx + Math.cos(ang) * v0 * q, by + Math.sin(ang) * v0 * q + 700 * s * s]; };
        const [x, y] = pos(tau), [x0, y0] = pos(Math.max(0, tau - .035));
        ember(ctx, x, y, x0, y0, (3.5 + 3.5 * R(i, seed + 23)) * (1 - tau / life * .6), 1 - Math.pow(tau / life, 2));
      }
    }
  },
  /** The spell card's glints: four-point stars twinkling on the card, a burst of them on the activation. */
  glints(ctx, e, t) {
    const A = anchorOr(e, t, e.a), seed = e.seed || 5, k = env(e, t, .2, .2);
    const r = A.rect || { x: A.x - 290, y: A.y - 400, w: 580, h: 800 };
    const held = e.hold != null && t >= e.hold, n = held ? 32 : 16, big = held ? 1.35 : 1;
    for (let i = 0; i < n; i++) {
      const life = .5 + .4 * R(i, seed), ph = R(i, seed + 1) * life * 2.2, el = t - e.a + ph, cyc = Math.floor(el / (life * 2.2)), age = el - cyc * life * 2.2;
      if (age > life) continue;
      const j = i * 71 + cyc * 13, edge = R(j, seed + 2) < .6;
      const x = r.x + r.w * (edge ? (R(j, seed + 3) < .5 ? .04 : .96) : .1 + .8 * R(j, seed + 4)), y = r.y + r.h * (.05 + .9 * R(j, seed + 5));
      star(ctx, x, y, big * (26 + 40 * R(j, seed + 6)) * Math.sin(Math.PI * age / life), age * 1.5, k);
    }
    if (e.burst != null && t >= e.burst && t < e.burst + .55) {
      const u = (t - e.burst) / .55;
      for (let i = 0; i < 12; i++) {
        const ang = i / 12 * TAU + R(i, seed + 30), d = 60 + 380 * eOut(u) * (.6 + .4 * R(i, seed + 31));
        star(ctx, A.x + Math.cos(ang) * d * 1.1, A.y + Math.sin(ang) * d * 1.3, (40 + 50 * R(i, seed + 32)) * Math.sin(Math.PI * cl(u * 1.2)), u * 2, 1);
      }
    }
  },
  /** ALL QUESTS CLEARED's brass flakes: a fountain out of the banner's middle and a fall from the top, tumbling (behind
   * the banner). */
  flakes(ctx, e, t) {
    const A = anchorOr(e, t, e.a), seed = e.seed || 7, tau = t - (e.burst != null ? e.burst : e.a), k = 1 - eIO((t - (e.b - .2)) / .2);
    if (A.rect) { ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(A.rect.x + A.rect.w, A.rect.y, -A.rect.w, A.rect.h); ctx.clip('evenodd'); }
    const COLS = [[211, 161, 74], [167, 122, 46], [241, 199, 116], [255, 226, 160], [140, 98, 34]];
    for (let i = 0; i < 170; i++) {
      const rain = i >= 100, dl = rain ? .05 + .5 * R(i, seed) : 0, s = tau - dl; if (s < 0) continue;
      let x, y;
      if (!rain) {
        const ang = -Math.PI / 2 + (R(i, seed + 1) - .5) * 2.6, v0 = 600 + 1300 * R(i, seed + 2), dk = 2.4;
        const q = (1 - Math.exp(-dk * s)) / dk;
        x = A.x + (R(i, seed + 3) - .5) * (A.rect ? A.rect.w * .8 : 600) + Math.cos(ang) * v0 * q; y = A.y + Math.sin(ang) * v0 * q + 520 * s * s;
      } else { x = W * R(i, seed + 4) + Math.sin(s * 3 + i) * 30; y = -40 + (380 + 300 * R(i, seed + 5)) * s; }
      const flip = s * (7 + 9 * R(i, seed + 6)) + R(i, seed + 7) * TAU, spin = s * (2 + 4 * R(i, seed + 8)) * (R(i, seed + 9) < .5 ? -1 : 1) + R(i, seed + 10) * TAU;
      const w = 12 + 12 * R(i, seed + 11), h = 7 + 6 * R(i, seed + 12), face = Math.cos(flip), c = COLS[i % COLS.length], lit = .55 + .45 * Math.abs(face);
      ctx.save(); ctx.translate(x, y); ctx.rotate(spin); ctx.scale(1, Math.max(.08, Math.abs(face)));
      ctx.globalAlpha = cl(k); ctx.fillStyle = `rgb(${Math.round(c[0] * lit)},${Math.round(c[1] * lit)},${Math.round(c[2] * lit)})`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      if (Math.abs(face) > .85) { ctx.fillStyle = 'rgba(255,246,220,.8)'; ctx.fillRect(-w / 2, -h / 2, w, h * .3); }
      ctx.restore();
    }
  },
};
function ember(ctx, x, y, x0, y0, w, al) {
  if (al <= .01) return;
  ctx.globalAlpha = cl(al); ctx.shadowColor = 'rgba(255,160,20,.9)'; ctx.shadowBlur = 8;
  ctx.strokeStyle = 'rgba(176,88,0,.55)'; ctx.lineWidth = w + 2.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
  ctx.strokeStyle = '#FFB21A'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
  ctx.strokeStyle = '#FFF4C2'; ctx.lineWidth = Math.max(1, w * .45); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
}
function star(ctx, x, y, s, rot, al) {
  if (s < 1 || al <= .01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * .4); ctx.globalAlpha = cl(al);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * .6); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.4, 'rgba(120,255,225,.45)'); g.addColorStop(1, 'rgba(120,255,225,0)');
  ctx.fillStyle = g; ctx.fillRect(-s * .6, -s * .6, s * 1.2, s * 1.2);
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(60,220,200,.9)'; ctx.shadowBlur = 10;
  for (const [l, w, a] of [[s, s * .09, 0], [s, s * .09, Math.PI / 2], [s * .45, s * .06, Math.PI / 4], [s * .45, s * .06, -Math.PI / 4]]) {
    ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(0, -w); ctx.lineTo(l, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

/* ============================================================================================ the character cards == */
const WIN = { x: 330, w: 1300 };                               // the cut-in's close-up window in its band (feathered)
const RING = (w, col = '#000') => { const s = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; s.push(`${f2(Math.cos(a) * w)}px ${f2(Math.sin(a) * w)}px 0 ${col}`); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; s.push(`${f2(Math.cos(a) * w * .55)}px ${f2(Math.sin(a) * w * .55)}px 0 ${col}`); } return s.join(','); };
mk('style', { html: `
#vfx-ui .vc{position:absolute;left:0;top:0;display:none;will-change:transform}
#vfx-ui .vc .pl{position:absolute;inset:0;transform:skewX(-12deg);background:linear-gradient(100deg,rgba(12,10,8,.95) 0%,rgba(30,25,19,.93) 70%,rgba(30,25,19,.86) 100%);
  border-left:10px solid #D3A14A;box-shadow:0 12px 34px rgba(0,0,0,.5),inset 0 0 0 2px rgba(211,161,74,.35)}
#vfx-ui .vc .pl:after{content:'';position:absolute;left:0;right:0;bottom:12px;height:3px;background:linear-gradient(90deg,#D3A14A,rgba(211,161,74,0))}
#vfx-ui .vc .fl{position:absolute;top:-6px;bottom:-6px;width:60px;transform:skewX(-12deg);background:linear-gradient(90deg,rgba(255,255,255,0),#fff,rgba(255,255,255,0));opacity:0}
#vfx-ui .vc .nm{position:relative;padding:2px 36px 0 38px;font:900 70px/1 'Segoe UI Black','Segoe UI',sans-serif;color:#fff;letter-spacing:.02em;white-space:nowrap;text-shadow:${RING(4)}}
#vfx-ui .vc .lns{padding:8px 0 20px}
#vfx-ui .vc .ln{position:relative;margin:4px 28px 0 32px;display:inline-block;padding:6px 14px 8px;background:#A77A2E;color:#fff;white-space:nowrap;
  font:700 27px/1.1 'Segoe UI',sans-serif;letter-spacing:.005em;border:3px solid #000;box-shadow:5px 5px 0 #000;transform:rotate(-1.6deg);transform-origin:0 50%}
#vfx-ui .vc .tag{position:relative;padding:16px 0 2px 42px;font:800 16px/1 'Segoe UI',sans-serif;letter-spacing:.34em;color:#D3A14A}
#vfx-ui .vcut{position:absolute;left:0;top:0;width:${W}px;height:${H}px;display:none;overflow:hidden}
#vfx-ui .vcut .bd{position:absolute;inset:0;overflow:hidden;background:linear-gradient(170deg,#1C1206 0%,#6B4614 22%,#C38F3C 47%,#E8BE6A 52%,#9A6A24 70%,#1C1206 100%)}
#vfx-ui .vcut .win{position:absolute;left:${WIN.x}px;top:0;width:${WIN.w}px;height:${H}px;overflow:hidden;
  -webkit-mask-image:linear-gradient(90deg,rgba(0,0,0,0) 0,#000 20%,#000 80%,rgba(0,0,0,0) 100%);mask-image:linear-gradient(90deg,rgba(0,0,0,0) 0,#000 20%,#000 80%,rgba(0,0,0,0) 100%)}
#vfx-ui .vcut .win img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none}
#vfx-ui .vcut .fx{position:absolute;inset:0;opacity:0}
#vfx-ui .vcut canvas{position:absolute;left:0;top:0}
#vfx-ui .vcut .ed{position:absolute;inset:0}
#vfx-ui .vgo{position:absolute;left:0;top:0;overflow:visible;display:none;filter:drop-shadow(0 0 14px rgba(170,40,255,.55))}
` }, document.head);
const CARDS = [];
const SLOT_M = 52;
function slotXY(name, w, h) {
  const L0 = SLOT_M, R0 = W - SLOT_M - w, T0 = 64, M0 = Math.round((H - h) / 2) - 32, B0 = H - 200 - h, B2 = B0 - h - 18;
  const BB = H - 24 - h, BS = H - 124 - h;                     // low: only where no subtitle is up; or just above one
  return { tl: [L0, T0], tr: [R0, T0], ml: [L0, M0], mr: [R0, M0], bl: [L0, B0], br: [R0, B0], bl2: [L0, B2], br2: [R0, B2],
    bs: [L0, BS], rs: [R0, BS], bb: [L0, BB], bb2: [L0, BB - h - 12], rb: [R0, BB], rb2: [R0, BB - h - 12] }[name];
}
// the capture's boxes a card must not cover: the composer while words arrive, the bubble, Barnaby's line, cards ...
const KEEP = ['say', 'bubble', 'card', 'receipt', 'kept', 'pin_q', 'bars', 'primary', 'secondary', 'talk', 'welcome', 'plan', 'live'];
const TALKS = new Map((CUES.talk || []).map(k => [+k.line, k]));
function avoidAt(t) {
  const out = [];
  for (const r of shotsAt(t)) {
    if (r.S.kind !== 'track') continue;
    const st = r.S.state(t) || {};
    for (const n of KEEP.concat(st.listen ? ['heard'] : [])) { const b = boxRect(r, n, t); if (b && b.x < W && b.y < H && b.x + b.w > 0 && b.y + b.h > 0) out.push(Object.assign({ why: n }, b)); }
  }
  for (const a of CUE.avoid) if (t >= a.a && t < a.b) out.push({ x: a.rect[0], y: a.rect[1], w: a.rect[2], h: a.rect[3], why: a.why });
  // the subtitles, low in the frame: the lines said off the app (not Barnaby's, not held to talk, or heard from a
  // later word: the scenes give those D's subtitle)
  for (const c of CUES.captions || []) {
    const k = TALKS.get(+c.line);
    if (c.who === 'Barnaby' || (k && !k.heard_from)) continue;
    if (t >= c.a - .15 && t < (c.end || c.b) + .4 && sceneAt(c.a) === sceneAt(t)) out.push({ x: 0, y: 968, w: W, h: 112, why: 'subtitle ' + c.key });
  }
  return out;
}
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
function buildCards() {
  for (const e of L.card) {
    const el = mk('div', { cls: 'vc', html: `<div class="pl"></div><div class="tag"></div><div class="nm"></div><div class="lns"></div><div class="fl"></div>` }, ui);
    el.querySelector('.nm').textContent = e.who;
    for (const l of String(e.line).split('|')) { const d = mk('div', {}, el.querySelector('.lns')); mk('span', { cls: 'ln' }, d).textContent = l; }
    el.querySelector('.tag').textContent = { THEO: 'THE CREATOR', BARNABY: 'THE BUTLER', MARTIN: 'THE OWNER', PRIYA: 'THE NEW HIRE' }[e.who] || '';
    el.style.display = 'block'; el.style.visibility = 'hidden';
    const w = Math.ceil(el.offsetWidth), h = Math.ceil(el.offsetHeight);
    el.style.display = 'none'; el.style.visibility = '';
    // the first slot clear over the card's whole time (sampled every 0.1 s), else the least covered
    let best = null; const tried = [];
    for (const s of e.slots) {
      let xy = slotXY(s, w, h); if (!xy) continue;
      // bl2, br2, bb2, rb2: stacked above the card holding bl, br, bb, rb at the same time
      if (/2$/.test(s)) { const lo = CARDS.find(c => c.slot === s.slice(0, -1) && c.e.a < e.b && c.e.b > e.a); if (lo) xy = [xy[0], lo.y - 12 - h]; }
      const box = { x: xy[0] - 20, y: xy[1] - 10, w: w + 40, h: h + 20 };
      let cost = 0, hit = null;
      for (let t = e.a; t < e.b; t += .1) for (const r of avoidAt(t).concat(CARDS.filter(c => c.e.a < e.b && c.e.b > e.a).map(c => Object.assign({ why: 'card ' + c.e.who }, c.box)))) {
        const o = overlap(box, r); if (o > 0) { cost += o; hit = hit || r.why; }
      }
      tried.push({ slot: s, cost: Math.round(cost), hit });
      if (!best || cost < best.cost) best = { s, xy, cost, hit, box };
      if (cost === 0) break;
    }
    if (best.cost > 0) note('vfx-card', e.a, e.b, e.id, `no clear slot for ${e.who}'s card: '${best.s}' covers ${best.hit} (${Math.round(best.cost / ((e.b - e.a) * 10))} px a frame)`);
    const right = e.enter ? e.enter === 'right' : best.xy[0] > W / 2;
    CARDS.push({ e, el, w, h, slot: best.s, x: best.xy[0], y: best.xy[1], right, box: { x: best.xy[0], y: best.xy[1], w, h },
      pl: el.querySelector('.pl'), tg: el.querySelector('.tag'), nm: el.querySelector('.nm'), ln: [...el.querySelectorAll('.ln')], fl: el.querySelector('.fl'), tried });
  }
}
function renderCards(t) {
  for (const c of CARDS) {
    const e = c.e;
    if (t < e.a - EPS || t >= e.b - EPS) { setS(c.el, 'display', 'none'); continue; }
    const u = t - e.a, o = e.b - t, dir = c.right ? -1 : 1;
    const kin = eOut(u / .18), kout = eIn(1 - o / .18);
    setS(c.el, 'display', 'block');
    // aside: from e.aside the card yields the frame (to the System window): 0.3 s down into its corner, at 0.72
    const ka = e.aside != null ? eIO((t - e.aside) / .3) : 0, sa = 1 - .28 * ka;
    const ax = (c.right ? W - 20 - c.w * sa : 20) - c.x, ay = H - 20 - c.h * sa - c.y;
    setS(c.el, 'transformOrigin', '0 0');
    setS(c.el, 'transform', `translate(${f1(c.x - dir * 90 * kout + ax * ka)}px,${f1(c.y + ay * ka)}px) scale(${f4(sa)})`);
    setS(c.el, 'opacity', f3((1 - kout) * (1 - .15 * ka)));
    // the plate wipes in from its side; the name slides in after it; the brass block pops
    const ins = (1 - kin) * 100;
    setS(c.pl, 'clipPath', c.right ? `inset(0 0 0 ${f1(ins)}%)` : `inset(0 ${f1(ins)}% 0 0)`);
    const kn = eBack((u - .05) / .24);
    setS(c.nm, 'transform', `translateX(${f1(-dir * 70 * (1 - kn))}px)`); setS(c.nm, 'opacity', f3(cl((u - .05) / .1)));
    setS(c.tg, 'opacity', f3(cl((u - .1) / .12)));
    c.ln.forEach((ln, i) => {
      const d = .16 + i * .07, kl = eBack((u - d) / .2);
      setS(ln, 'transform', `rotate(-1.6deg) scale(${f3(1.35 - .35 * kl)})`); setS(ln, 'opacity', f3(cl((u - d) / .08)));
    });
    // a flash crosses the plate as it lands
    const kf = cl((u - .04) / .26);
    setS(c.fl, 'opacity', f3(kf > 0 && kf < 1 ? Math.sin(Math.PI * kf) * .8 : 0)); setS(c.fl, 'left', f1(c.right ? c.w - kf * (c.w + 60) : -60 + kf * (c.w + 60)) + 'px');
  }
}

/* ============================================================================================ the cut-in panels ===== */
const CUTS = [];
const BAND = { y0: 448, y1: 788, slope: -.15 };                 // the band's left edge [y0, y1], rising to the right
const bandPoly = (xa, xb, pad = 0) => [[xa, BAND.y0 + BAND.slope * xa - pad], [xb, BAND.y0 + BAND.slope * xb - pad], [xb, BAND.y1 + BAND.slope * xb + pad], [xa, BAND.y1 + BAND.slope * xa + pad]];
const polyCSS = P => 'polygon(' + P.map(p => `${f1(p[0])}px ${f1(p[1])}px`).join(',') + ')';
function buildCutins() {
  for (const e of L.cutin) {
    const k = clickNear(e.t);
    if (!k) { note('vfx-anchor', e.a, e.b, e.id, `no pointer click at ${f2(e.t)} on screen: no cut-in`); continue; }
    const el = mk('div', { cls: 'vcut', html: `<div class="ed e2"></div><div class="ed e1"></div><div class="bd"><canvas class="c0" width="${W}" height="${H}"></canvas>` +
      `<div class="win"><img decoding="sync"></div><canvas class="c1" width="${W}" height="${H}"></canvas><div class="fx"></div></div>` }, ui);
    const S = k.rec.S, b = S.box(e.box, e.t);
    const cx = b ? b.x + b.w / 2 : k.c.x, cy = b ? b.y + b.h / 2 : k.c.y;
    const bd = el.querySelector('.bd'), img = el.querySelector('img'); img.width = S.px[0]; img.height = S.px[1];
    const arrow = G.cursor(bd, 1); arrow.el.style.zIndex = 5; arrow.el.style.transformOrigin = '0 0';
    CUTS.push({ e, el, rec: k.rec, S, cx, cy, img, bd, win: el.querySelector('.win'), c0: el.querySelector('.c0'), c1: el.querySelector('.c1'),
      e1: el.querySelector('.e1'), e2: el.querySelector('.e2'), fx: el.querySelector('.fx'), arrow, cur: null, seed: hashId(e.id) });
  }
}
/** Speed lines along the band (rotated with it), moving left fast. */
function bandLines(ctx, c, t, n, al, col) {
  const e = c.e, my = (BAND.y0 + BAND.y1) / 2 + BAND.slope * W / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  ctx.translate(W / 2, my); ctx.rotate(Math.atan(BAND.slope)); ctx.translate(-W / 2, -my);
  for (let i = 0; i < n; i++) {
    const y = my - 200 + 400 * R(i, c.seed + n), len = 220 + 700 * R(i, c.seed + 1), v = 4200 + 3200 * R(i, c.seed + 2), w = 1.5 + 6 * Math.pow(R(i, c.seed + 3), 2.4);
    const x = ((R(i, c.seed + 4) * (W + 1400) - v * (t - e.a)) % (W + 1400) + W + 1400) % (W + 1400) - 700;
    const g = ctx.createLinearGradient(x, 0, x + len, 0);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(.25, rgba(col, al * (.6 + .4 * R(i, c.seed + 5)))); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.fillRect(x, y, len, w);
  }
}
function renderCutins(t) {
  for (const c of CUTS) {
    const e = c.e;
    if (t < e.a - EPS || t >= e.b - EPS) { setS(c.el, 'display', 'none'); continue; }
    setS(c.el, 'display', 'block');
    // the slash in from the right (0.12 s), the hold, the slash out to the left (0.1 s)
    const kin = eOut((t - e.a) / .12), kout = eIn((t - (e.b - .1)) / .1);
    const xa = W * (1 - kin) - 40, xb = W * (1 - kout) + 40, x0 = Math.min(xa, xb);
    setS(c.bd, 'clipPath', polyCSS(bandPoly(x0, xb)));
    setS(c.e1, 'clipPath', polyCSS(bandPoly(x0 - 30, xb + 30, 12)));
    setS(c.e2, 'clipPath', polyCSS(bandPoly(x0 - 60, xb + 60, 22)));
    // the close-up: the capture's own frame (held on the press once it has clicked), the clicked box at the band's
    // middle, pushing in, feathered into the brass at both ends
    // the hit-stop: from the click to the end of its held beat everything in the panel stops on the pressed frame
    const hold = e.hold || 0, inHold = t >= e.t && t < e.t + hold, tf = inHold ? e.t : t >= e.t + hold ? t - hold : t;
    const tau = Math.min(t, e.t + .1);
    const url = c.S.url(tau);
    if (url !== c.cur) { c.cur = url; c.img.src = url; G.__pending.push(c.img.decode().catch(() => {})); }
    // a close-up past the capture's 1:1 (about 1.5x its pixels): for half a second, under speed lines
    const ps = c.S.px[0] / c.S.css[0], dur = e.b - e.a - hold;
    let zc = c.S.ceil * (1.38 + .14 * eOut((tf - e.a) / dur));
    if (inHold) zc *= 1 + .07 * Math.pow(1 - (t - e.t) / hold, 3);       // the hit: a punch in that settles over the hold
    const mx = W / 2 + 30, my = (BAND.y0 + BAND.y1) / 2 + BAND.slope * mx, rot = -4, sl = (1 - kin) * 180 - kout * 180;
    setS(c.img, 'transform', `translate(${f1(mx + sl - WIN.x)}px,${f1(my)}px) rotate(${rot}deg) scale(${f4(zc / ps)}) translate(${f1(-c.cx * ps)}px,${f1(-c.cy * ps)}px)`);
    // the pointer, in the same close-up
    const p = c.rec.P(tau), a = rot * Math.PI / 180, dx = (p.x - c.cx) * zc, dy = (p.y - c.cy) * zc;
    const px = mx + sl + dx * Math.cos(a) - dy * Math.sin(a), py = my + dx * Math.sin(a) + dy * Math.cos(a);
    setS(c.arrow.el, 'transform', `translate(${f1(px - 1.5 * zc)}px,${f1(py - 1.5 * zc)}px) rotate(${rot}deg) scale(${f3(zc)})`);
    setS(c.arrow.el, 'display', p.hidden ? 'none' : 'block');
    // the press: a freeze-flash (a frame of white over the panel, then a burst of light out of the pointer's tip that
    // holds and dims through the held beat)
    const k0 = t >= e.t && t < e.t + 1 / FPS ? 1 : 0, kf = t >= e.t ? Math.max(0, 1 - (t - e.t) / Math.max(.16, hold + .1)) : 0;
    setS(c.fx, 'opacity', f3(Math.max(kf, k0)));
    setS(c.fx, 'background', k0 ? 'rgba(255,255,255,.9)' : `radial-gradient(circle at ${f1(px)}px ${f1(py)}px, rgba(255,255,255,.95) 0, rgba(255,236,190,.6) ${f1(60 + 120 * (1 - kf))}px, rgba(255,236,190,0) ${f1(160 + 260 * (1 - kf))}px)`);
    // speed lines: bold ones in the brass behind, faint ones over the close-up; frozen through the hold
    bandLines(c.c0.getContext('2d'), c, tf, 54, .85, [255, 244, 214]);
    bandLines(c.c1.getContext('2d'), c, tf, 18, .32, [255, 255, 255]);
  }
}

/* ============================================================================================ the menacing ========= */
const GOGO = { groups: [], el: [] };
function buildMenacing() {
  for (const e of L.menacing) {
    const seed = e.seed || 7, glyphs = [];
    for (let g = 0; g < 2; g++) for (let i = 0; i < 4; i++) {
      const size = [168, 146, 128, 112][i] * (.92 + .16 * R(g * 9 + i, seed));
      const el = mk('div', { cls: 'vgo', html: `<svg width="${Math.round(size * 1.3)}" height="${Math.round(size * 1.3)}" viewBox="${f1(-size * .65)} ${f1(-size * .65)} ${f1(size * 1.3)} ${f1(size * 1.3)}" style="overflow:visible;display:block">` +
        `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family='${JP.replace(/"/g, '')}' font-weight="900" font-size="${f1(size)}" ` +
        `fill="url(#vfx-gogo)" stroke="#14001C" stroke-width="${f1(size * .085)}" stroke-linejoin="round" paint-order="stroke">ゴ</text></svg>` }, ui);
      glyphs.push({ el, g, i, size, ph: R(g * 9 + i, seed + 1) * TAU, ph2: R(g * 9 + i, seed + 2) * TAU, tilt: -14 + 10 * R(g * 9 + i, seed + 3) + (g ? 6 : 0) });
    }
    GOGO.groups.push({ e, glyphs });
  }
}
function renderMenacing(t) {
  for (const G0 of GOGO.groups) {
    const e = G0.e, on = t >= e.a - EPS && t < e.b - EPS;
    if (!on) { for (const q of G0.glyphs) setS(q.el, 'display', 'none'); continue; }
    // around the Build card on screen (else the frame's sides), clear of Barnaby's line
    const A = anchor('box:' + (e.box || 'card'), t, t), r = A && A.rect;
    const keep = [];
    for (const s of shotsAt(t)) for (const n of ['say', 'primary', 'secondary', 'heard', 'talk', 'kept']) { const b = boxRect(s, n, t); if (b) keep.push(b); }
    const gx = [Math.max(24, (r ? r.x : 300) - 200), Math.min(W - 200, (r ? r.x + r.w : W - 300) + 10)], gy = r ? cl(r.y - 30, 30, 200) : 120;
    const out = 1 - eIn((t - (e.b - .2)) / .2), fn = frameNo(t);
    for (const q of G0.glyphs) {
      const a0 = e.a + (q.g * 4 + q.i) * .09, u = t - a0;
      if (u < 0) { setS(q.el, 'display', 'none'); continue; }
      const pop = eBack(u / .2);
      let x = gx[q.g] + q.i * 30 * (q.g ? -1 : 1) + Math.sin(t * 2.1 + q.ph) * 9, y = gy + q.i * 128 + Math.sin(t * 2.7 + q.ph2) * 12;
      // a glyph that would land on a button, the line being read or the composer is left out
      const gb = { x: x + q.size * .1, y: y + q.size * .1, w: q.size * 1.1, h: q.size * 1.1 };
      if (keep.some(b => overlap(gb, b) > 0) || y + q.size > H - 20) { setS(q.el, 'display', 'none'); continue; }
      const jit = (fn % 2 ? 1 : -1) * 1.4;
      const rot = q.tilt + Math.sin(t * 7.3 + q.ph) * 3.5, s = (1.5 - .5 * pop) * (1 + .06 * Math.sin(t * 9 + q.ph2));
      setS(q.el, 'display', 'block'); setS(q.el, 'opacity', f3(cl(u / .08) * out));
      setS(q.el, 'transform', `translate(${f1(x + jit)}px,${f1(y)}px) rotate(${f2(rot)}deg) scale(${f3(s)})`);
    }
  }
}

/* ===================================================================== QUEST CLEARED: the spin in, the star wipe == */
const bannerOf = p => {
  const s = SCENES.find(x => x.rows && x.rows.some(r => r.prefix === p));
  if (!s) return null;
  const f = (s.banner && s.banner.el) || s.root.querySelector('iframe[src*="look/system.html"]');
  if (!f) return null;
  let w = null; try { w = f.contentDocument.getElementById('win'); } catch (e) { }
  return { f, w, s };
};
function renderSpin(t) {
  for (const e of L.spin) {
    const B = bannerOf(e.scene); if (!B) continue;
    const u = (t - e.t) / e.d;
    if (u < 0 || u >= 1 || !B.w) { if (B.f.style.transform && B.f.__vfx) { B.f.style.transform = ''; B.f.__vfx = false; } continue; }
    const cx = B.w.offsetLeft + B.w.offsetWidth / 2, cy = B.w.offsetTop + B.w.offsetHeight / 2;
    // the comp draws its line of light first (0.12 s: held at a half turn, which reads level), then opens to its
    // height while it turns back to level, a little big, settling
    const v = cl((t - e.t - .12) / (e.d - .12)), ang = -540 * (1 - eOut(v)), s = .55 + .45 * eBack(v);
    B.f.style.transformOrigin = '0 0';
    B.f.style.transform = `translate(${f1(cx)}px,${f1(cy)}px) rotate(${f2(ang)}deg) scale(${f4(s)}) translate(${f1(-cx)}px,${f1(-cy)}px)`; B.f.__vfx = true;
  }
}
let wipeOn = false;
function renderWipe(t) {
  const e = L.starwipe.find(x => live(x, t));
  if (!e) { if (wipeOn) { cam.style.clipPath = ''; back.style.display = 'none'; wipeOn = false; } return; }
  const B = bannerOf(e.scene);
  const cx = B && B.w ? B.w.offsetLeft + B.w.offsetWidth / 2 : W / 2, cy = B && B.w ? B.w.offsetTop + B.w.offsetHeight / 2 : H / 2;
  const u = (t - e.a) / (e.b - e.a), far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
  const rin = .4, Rout = far / rin * Math.pow(1 - u, 1.7), rot = -Math.PI / 2 + u * 1.3;
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = rot + i / 10 * TAU, rr = Math.max(0, Rout) * (i % 2 ? rin : 1); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  cam.style.clipPath = polyCSS(pts);
  // outside the star: the eyecatch's brass sunburst
  back.style.display = 'block';
  back.style.background = `radial-gradient(circle at ${f1(cx)}px ${f1(cy)}px, rgba(255,236,190,.95) 0, rgba(211,161,74,.0) 420px), ` +
    `repeating-conic-gradient(from ${f2(u * 40)}deg at ${f1(cx)}px ${f1(cy)}px, #B8862F 0deg 9deg, #8C6322 9deg 18deg)`;
  wipeOn = true;
}

/* ====================================================================================================== the lint == */
VFX.report = () => { if (!READY) init(); return { notes: notes.slice(), cards: CARDS.map(c => ({ who: c.e.who, slot: c.slot, x: c.x, y: c.y, w: c.w, h: c.h, a: c.e.a, b: c.e.b, tried: c.tried })),
  dropped: (VFX.cues || []).filter(e => e.drop).map(e => ({ id: e.id, why: e.drop })), clipped: (VFX.cues || []).filter(e => e.d0).map(e => ({ id: e.id, from: e.d0, to: e.d })),
  crashes: L.zoomblur.map(e => ({ id: e.id, t: e.t, d: e.d, z: [e.z1, e.z2], centre: [Math.round(e.cx), Math.round(e.cy)] })) }; };
const L1 = G.lint;
if (typeof L1 === 'function' && !L1.__vfx) {
  const LL = function (a, b, o) {
    const res = L1(a, b, o);
    try { if (!READY && G.ENGINE_READY) init(); } catch (e) { DS.err('vfx init: ' + e.message); }
    const A = a == null ? 0 : a, B = b == null ? (G.DURATION || CUES.duration) : b;
    const mine = notes.filter(n => (o && o.at ? o.at.some(t => t >= n.t0 - .5 && t <= n.t1 + .5) : n.t1 >= A && n.t0 < B));
    const eng = res.filter(r => r.kind === 'engine'), rest = res.filter(r => r.kind !== 'engine');
    return rest.concat(mine).sort((x, y) => x.t0 - y.t0).concat(eng);
  };
  LL.__vfx = true; LL.__d = L1.__d; G.lint = LL;
}
})(window);
