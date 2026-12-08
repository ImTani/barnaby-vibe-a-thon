/* THE PITCH FILM'S LOOK, in motion: the ad's (video/ad/look/lib/ad-look.js), for the engine's scenes. Every helper
 * is a pure function of t and sets every property it animates, every frame.
 *   settle   an element rises 10 px into place and fades in (0.75 s, ease out); optional exit
 *   draw     a rule draws itself left to right (scaleX, ease in and out)
 *   mark     Barnaby's mark (ui/assets/barnaby-mark.svg, as the ad's), and ring() rings it once
 *   tick     a tick box whose tick is drawn on
 *   hand     a line in the hand, written on word by word behind a soft-edged mask
 * BEATS: each scene registers the film segments its steps play (steps.js reads them by name), so the times live in
 * one place, next to the motion they belong to. */
(function (G) {
'use strict';
const f4 = x => (Math.abs(x) < 1e-5 ? '0' : x.toFixed(4));
const f2 = x => (Math.abs(x) < 1e-3 ? '0' : x.toFixed(2));

/** settle(e, t, a, {d=.75, rise=10, out, outD=.5, outRise=-8, max=1}) -> visible amount 0..1 */
function settle(e, t, a, o = {}) {
  const d = o.d ?? .75, rise = o.rise ?? 10, max = o.max ?? 1;
  const k = easeOutCubic(P(t, a, d));
  const ko = o.out != null ? easeInOutSine(P(t, o.out, o.outD ?? .5)) : 0;
  const v = k * (1 - ko);
  e.style.opacity = f4(v * max);
  const y = (1 - k) * rise + ko * (o.outRise ?? -8);
  e.style.transform = Math.abs(y) < .01 ? '' : `translateY(${f2(y)}px)`;
  e.style.visibility = v > .001 ? 'visible' : 'hidden';
  return v;
}
/** fade(e, t, a, d, out, outD): opacity only (for groups whose children settle on their own) */
function fade(e, t, a, d = .5, out = null, outD = .5) {
  const v = easeInOutSine(P(t, a, d)) * (out != null ? 1 - easeInOutSine(P(t, out, outD)) : 1);
  e.style.opacity = f4(v); e.style.visibility = v > .001 ? 'visible' : 'hidden';
  return v;
}
/** draw(rule, t, a, d=.7, out, outD): a rule draws left to right (a .v rule top to bottom) */
function draw(e, t, a, d = .7, out = null, outD = .5) {
  const k = easeInOutSine(P(t, a, d));
  const vert = e.classList.contains('v');
  e.style.transform = vert ? `scaleY(${f4(k)})` : `scaleX(${f4(k)})`;
  const v = out != null ? 1 - easeInOutSine(P(t, out, outD)) : 1;
  e.style.opacity = f4(k > 0 ? v : 0);
  return k * v;
}

/** Barnaby's mark: a counter bell wearing a bow tie, the tie cut out of the brass; with the parts ring() moves */
let n = 0;
function markSVG(color) {
  const id = 'pmk' + (++n);
  return `<svg viewBox="0 0 64 64" style="overflow:visible">
    <defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/>
      <path d="M22.4 31.6 L29.6 36.4 L22.4 41.2 Z M41.6 31.6 L34.4 36.4 L41.6 41.2 Z" fill="#000" stroke="#000" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="29.2" y="33.4" width="5.6" height="6" rx="2" fill="#000"/></mask></defs>
    <g class="knob"><circle cx="32" cy="14.5" r="5.6" fill="${color}"/></g>
    <g class="body"><path d="M10.5 45.2 A21.5 21.5 0 0 1 53.5 45.2 Z" fill="${color}" mask="url(#${id})"/></g>
    <rect x="5" y="48.6" width="54" height="6.6" rx="3.3" fill="${color}"/>
    <g class="ring" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" opacity="0">
      <path d="M12 24 Q8 30 9 36"/><path d="M52 24 Q56 30 55 36"/></g></svg>`;
}
/** a mark element: el('div', .mk) holding the SVG; size in px; brass on paper is the light brass */
function mark(parent, x, y, size, color) {
  return el('div', { cls: 'mk abs', html: markSVG(color), style: `left:${x}px;top:${y}px;width:${size}px;height:${size}px` }, parent);
}
/** one ring of the mark (1.4 s from ph 0 to 1; outside that it rests), as the ad's AD.ring */
function ring(host, ph, arcs = 1) {
  const on = ph >= 0 && ph <= 1;
  const tap = !on ? 0 : ph < .14 ? ph / .14 : ph < .4 ? 1 - (ph - .14) / .26 : 0;
  const e = easeInOutSine(clamp(tap)), sy = 1 - .045 * e;
  host.querySelector('.knob').setAttribute('transform', `translate(0 ${f4(3.4 * e)})`);
  host.querySelector('.body').setAttribute('transform', `translate(0 ${f4(45.2 * (1 - sy))}) scale(1 ${f4(sy)})`);
  const ro = !on ? 0 : ph < .12 ? 0 : ph < .22 ? (ph - .12) / .1 : ph < .62 ? 1 - (ph - .22) / .4 : 0;
  const rs = !on || ph < .12 ? .9 : lerp(.9, 1.14, clamp((ph - .12) / .5));
  const rg = host.querySelector('.ring');
  rg.setAttribute('opacity', f4(clamp(ro) * arcs));
  rg.setAttribute('transform', `translate(32 34) scale(${f4(rs)}) translate(-32 -34)`);
}

/** a tick box: a square ruled in ink and a tick drawn on (tickAt(box, t, a, d) draws it; before a, the box is empty) */
function tickBox(parent, x, y, o = {}) {
  const size = o.size || 44, ink = o.ink || 'var(--ink)', box = o.box !== false;
  return el('div', { cls: 'tk abs', style: `left:${x}px;top:${y}px;width:${size}px;height:${size}px`,
    html: `<svg viewBox="0 0 44 44">${box ? `<rect x="1.5" y="1.5" width="41" height="41" rx="5" fill="none" stroke="${ink}" stroke-width="3"/>` : ''}
      <path class="tick" d="M11 23.5 L19 31.5 L34 13" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"
        pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/></svg>` }, parent);
}
function tickAt(box, t, a, d = .45) {
  const k = easeInOutSine(P(t, a, d));
  const tk = box.querySelector('.tick');
  tk.setAttribute('stroke-dashoffset', f4(1 - k)); tk.setAttribute('opacity', k > 0 ? '1' : '0');
  return k;
}

/** a line in the hand: the words as spans (build), then written on at a pen's pace (render): each word behind a
 * soft-edged mask moving left to right, its time by its letters, a short lift of the pen between words */
function hand(parent, text, style, cls = '') {
  const e = el('div', { cls: 'hand abs ' + cls, style }, parent);
  e.innerHTML = text.split(' ').map(w => `<span class="wd">${esc(w)}</span>`).join('<span class="sp"></span>');
  return { e, wd: [...e.querySelectorAll('.wd')].map(x => ({ e: x, n: x.textContent.length, px: 0 })) };
}
function write(h, t, a, d) {
  const LIFT = .09, F = 30, letters = h.wd.reduce((s, w) => s + w.n, 0), per = (d - LIFT * (h.wd.length - 1)) / letters;
  let at = a;
  for (const w of h.wd) {
    if (!w.px) w.px = w.e.offsetWidth;
    const dur = w.n * per, u = clamp((t - at) / dur), x = u * (w.px + F);
    const m = u >= 1 ? 'none' : `linear-gradient(90deg, #000 ${(x - F).toFixed(1)}px, rgba(0,0,0,0) ${x.toFixed(1)}px)`;
    w.e.style.webkitMaskImage = m; w.e.style.maskImage = m;
    at += dur + LIFT;
  }
  h.e.style.visibility = t >= a ? 'visible' : 'hidden';
}

/** a scene's flat ground, full frame */
function ground(root, dark) { return el('div', { cls: 'pg' + (dark ? ' dark' : '') }, root); }

/** the film segments steps play: BEATS['F1.code'] = [a, b] (play from a, hold at b) */
const BEATS = G.BEATS || (G.BEATS = {});
function beat(name, a, b) { BEATS[name] = [a, b]; }

G.LOOK = { f2, f4, settle, fade, draw, markSVG, mark, ring, tickBox, tickAt, hand, write, ground, beat, BRASS: '#A8772A', BRASS_DARK: '#D3A14A', INK: '#24211C' };
})(window);
