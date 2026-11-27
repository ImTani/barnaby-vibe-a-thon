/* THE AD'S LOOK, shared by the comps in video/ad/look: the numbers, the easings, Barnaby's mark and its ring, and the
 * ready flag. Everything is a pure function of its arguments (no clocks, no timers): a comp's COMP.render(state) draws
 * the same pixels for the same state, whatever it drew before. */
(function (G) {
  'use strict';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  /** progress of t through [a, a + d] (0..1); d <= 0 is a step at a */
  const P = (t, a, d) => (d <= 0 ? (t >= a ? 1 : 0) : clamp((t - a) / d));
  const easeOutCubic = k => 1 - Math.pow(1 - clamp(k), 3);
  const easeInOutSine = k => -(Math.cos(Math.PI * clamp(k)) - 1) / 2;
  const easeInOutCubic = k => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  const f4 = x => (Math.abs(x) < 1e-5 ? '0' : x.toFixed(4));
  const f2 = x => (Math.abs(x) < 1e-3 ? '0' : x.toFixed(2));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /** Barnaby's mark (ui/assets/barnaby-mark.svg, the approved master): a counter bell wearing a bow tie, the tie cut
   * out of the brass. With the working animation's parts (knob, body, ring arcs) so it can ring once (ring()). */
  let n = 0;
  function markSVG(color) {
    const id = 'admk' + (++n);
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
  /** One ring of the mark (app3.css's working loop, once: 1.4 s, the knob tapped 3.4 units at 14 %, the bell dips,
   * two arcs flare and fade). ph = (t - start) / 1.4; outside 0..1 the mark is at rest. arcs 0..1 scales the arcs. */
  function ring(host, ph, arcs = 1) {
    const on = ph >= 0 && ph <= 1;
    const tap = !on ? 0 : ph < .14 ? ph / .14 : ph < .4 ? 1 - (ph - .14) / .26 : 0;
    const e = easeInOutSine(tap), sy = 1 - .045 * e;
    const knob = host.querySelector('.knob'), body = host.querySelector('.body'), rg = host.querySelector('.ring');
    knob.setAttribute('transform', `translate(0 ${f4(3.4 * e)})`);
    body.setAttribute('transform', `translate(0 ${f4(45.2 * (1 - sy))}) scale(1 ${f4(sy)})`);
    const ro = !on ? 0 : ph < .12 ? 0 : ph < .22 ? (ph - .12) / .1 : ph < .62 ? 1 - (ph - .22) / .4 : 0;
    const rs = !on || ph < .12 ? .9 : lerp(.9, 1.14, clamp((ph - .12) / .5));
    rg.setAttribute('opacity', f4(clamp(ro) * arcs));
    rg.setAttribute('transform', `translate(32 34) scale(${f4(rs)}) translate(-32 -34)`);
  }
  /** The comp is ready once its fonts are (the renderers wait on body[data-ready="1"]). */
  function ready(first) {
    const go = () => { try { first && first(); } finally { document.body.dataset.ready = '1'; } };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go, go);
  }
  /** Review: ?state=<json> renders that state once ready (the comps' own default is their approved frame). */
  function queryState() {
    try { const q = new URLSearchParams(location.search).get('state'); return q ? JSON.parse(q) : null; } catch (e) { return null; }
  }
  /** THE CHANGING LINE: "Looks after a" + an ending that changes (bike shop, crew's notes, render box), left-anchored
   * so the fixed words never move. A clean swap, word by word: the old words lift LIFT em and fade (OUT_D s), the new
   * ones rise LIFT em into place (IN_D s, from IN_A s), each word STAGGER s after the one before, inside a slot with
   * a feathered mask above and below, so it reads as one turn of a counter. host: an element with class "chg".
   * -> {layout() -> {widths, base, baseline, em}, render(from, to, u (seconds into the swap)), mark, SWAP} */
  const CHG = { SWAP: .66, OUT_D: .34, IN_A: .16, IN_D: .46, STAGGER: .06, LIFT: .7 };
  function changing(host, lead, words, markColor) {
    host.innerHTML = '<span class="mark"></span><span class="t lead"></span><span class="t slot"></span>';
    const mark = host.querySelector('.mark'), leadEl = host.querySelector('.lead'), slot = host.querySelector('.slot');
    mark.innerHTML = markSVG(markColor || '#D3A14A');
    leadEl.innerHTML = esc(lead) + '<i class="bl"></i>';
    const longest = words.reduce((a, b) => (b.length > a.length ? b : a), '');
    slot.innerHTML = `<span class="ghost">${esc(longest)}</span>`;        // in the flow: the slot's baseline is the line's
    const vs = words.map(w => {
      const v = document.createElement('span'); v.className = 'v';
      v.innerHTML = w.split(' ').map(x => `<span class="w">${esc(x)}</span>`).join('<span class="sp"></span>');
      slot.appendChild(v);
      return { e: v, ws: [...v.querySelectorAll('.w')] };
    });
    let L = null;
    function layout() {                                  // measured once, with the host untransformed
      if (L) return L;
      const tr = host.style.transform; host.style.transform = 'none';
      const em = parseFloat(getComputedStyle(leadEl).fontSize), widths = vs.map(v => v.e.getBoundingClientRect().width);
      slot.style.width = Math.max(...widths) + 'px';
      const br = host.getBoundingClientRect();
      L = { em, widths, base: br.width - Math.max(...widths), baseline: leadEl.querySelector('.bl').getBoundingClientRect().top - br.top, height: br.height };
      host.style.transform = tr;
      return L;
    }
    const MASK = 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 24%, #000 80%, rgba(0,0,0,0) 104%)';
    function render(from, to, u) {
      const lift = CHG.LIFT * layout().em;
      vs.forEach((v, i) => {
        if (i !== from && i !== to) { v.e.style.display = 'none'; return; }
        v.e.style.display = 'block';
        v.ws.forEach((w, j) => {
          let a = 1, y = 0;
          if (from !== to && i === from) { const q = easeInOutSine(P(u, j * CHG.STAGGER, CHG.OUT_D)); a = 1 - q; y = -lift * q; }
          else if (from !== to && i === to) { const q = easeOutCubic(P(u, CHG.IN_A + j * CHG.STAGGER, CHG.IN_D)); a = q; y = lift * (1 - q); }
          w.style.opacity = a >= .999 ? '' : f4(a);
          w.style.transform = Math.abs(y) < .01 ? '' : `translateY(${f2(y)}px)`;
        });
      });
      slot.style.webkitMaskImage = from !== to ? MASK : 'none'; slot.style.maskImage = from !== to ? MASK : 'none';
    }
    return { layout, render, mark, SWAP: CHG.SWAP };
  }
  /** which ending is up at t, and how far the swap to the next has gone: [from, to, u (seconds into the swap)].
   * at: the change times; n: how many endings; step (optional) overrides: 1.5 = halfway from the 2nd to the 3rd. */
  function changeAt(at, t, n, step) {
    const SW = CHG.SWAP;
    if (step != null) { const s = clamp(+step, 0, n - 1), i = Math.floor(s); return i >= n - 1 ? [n - 1, n - 1, SW] : [i, i + 1, (s - i) * SW]; }
    let i = 0;
    for (let k = 0; k < at.length && k < n - 1; k++) if (t >= at[k]) i = k + 1;
    if (i > 0 && t < at[i - 1] + SW) return [i - 1, i, t - at[i - 1]];
    return [i, i, SW];
  }
  G.AD = { clamp, lerp, P, easeOutCubic, easeInOutSine, easeInOutCubic, f4, f2, esc, markSVG, ring, ready, queryState, changing, changeAt, CHG };
})(window);
