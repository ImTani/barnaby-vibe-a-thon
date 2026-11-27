/* CONCEPT D'S LOOK, the shared code (loaded after video/ad/look/lib/ad-look.js, whose AD gives the numbers, the
 * easings, Barnaby's mark and its ring, AD.ready and AD.queryState). Everything here is a pure function of its
 * arguments: no clocks, no timers, no unseeded random. A comp's COMP.render(state) draws the same pixels for the same
 * state, whatever it drew before. */
(function (G) {
  'use strict';
  const { clamp, lerp, P, easeOutCubic, easeInOutSine, f2, f4, esc } = G.AD;

  /** a seeded generator (Park-Miller): the same seed draws the same sparks every frame */
  function rng(seed) { let s = (seed >>> 0) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  /** back-out (overshoot then settle) */
  const backOut = (k, s = 1.70158) => { k = clamp(k) - 1; return k * k * ((s + 1) * k + s) + 1; };
  /** the slam: a scale that starts big, dips below 1, and settles (the word lands); k 0..1 */
  function slamScale(k, from = 1.75) {
    k = clamp(k);
    if (k < .55) return lerp(from, .93, easeOutCubic(k / .55));
    return lerp(.93, 1, easeInOutSine((k - .55) / .45));
  }
  /** a decaying shake at a hit: [dx, dy] px, deterministic */
  function jolt(t, hit, amp = 14, d = .32) {
    const u = t - hit; if (u < 0 || u > d) return [0, 0];
    const e = Math.pow(1 - u / d, 2);
    return [amp * e * Math.sin(u * 83), amp * .6 * e * Math.cos(u * 67)];
  }
  /** "That time I got [2009 back office]" -> tokens: words, and the bracketed phrase as one token on the brass block */
  function tokens(line) {
    const out = [], re = /\[([^\]]+)\]|(\S+)/g; let m;
    while ((m = re.exec(line))) out.push(m[1] != null ? { text: m[1], hl: true } : { text: m[2], hl: false });
    // punctuation right after the block stays with it (", " "!"): glue a lone punctuation token to the one before
    return out.reduce((a, w) => { if (a.length && /^[,.!?:;]+$/.test(w.text)) { a[a.length - 1].tail = w.text; } else a.push(w); return a; }, []);
  }
  /** builds a caption-face block: lines of words, each word its own span (for the slam). host gets class meme.
   * size 't' | 'c'; lite on light grounds. -> {words: [{e, hl, line}], host} in reading order. */
  function meme(host, lines, { size = 't', lite = false } = {}) {
    host.className = `meme ${size}${lite ? ' lite' : ''}`;
    const words = [];
    host.innerHTML = '';
    lines.forEach((ln, li) => {
      const l = document.createElement('span'); l.className = 'ln';
      tokens(ln).forEach((w, i) => {
        if (i) { const sp = document.createElement('span'); sp.className = 'sp'; l.appendChild(sp); }
        const e = document.createElement('span'); e.className = w.hl ? 'w hl' : 'w';
        e.innerHTML = esc(w.text) + (w.tail ? `<span style="color:#fff">${esc(w.tail)}</span>` : '');
        l.appendChild(e); words.push({ e, hl: w.hl, line: li });
      });
      host.appendChild(l);
    });
    return { words, host };
  }
  /** the light-novel slam: each word lands in turn (STEP s apart, D s each, from big with a small overshoot); the
   * brass block lands last after a beat (PRE s) with a hit. Returns the hit time (when the block lands). */
  const SLAM = { STEP: .085, D: .2, PRE: .16, HIT_D: .24 };
  function slam(words, t, at, o = {}) {
    const step = o.step != null ? o.step : SLAM.STEP, d = o.d != null ? o.d : SLAM.D, pre = o.pre != null ? o.pre : SLAM.PRE;
    const plain = words.filter(w => !w.hl), hls = words.filter(w => w.hl);
    let i = 0, last = at;
    for (const w of words) {
      let a;
      if (w.hl) a = at + plain.length * step + pre + hls.indexOf(w) * step * 2;
      else a = at + (i++) * step;
      const dd = w.hl ? SLAM.HIT_D : d, k = P(t, a, dd);
      const sc = k <= 0 ? 0 : slamScale(k, w.hl ? 2.1 : 1.75), op = clamp(k / .3);
      w.e.style.opacity = f4(op);
      const rot = w.hl ? -2 : 0;
      w.e.style.transform = k >= 1 ? (rot ? `rotate(${rot}deg)` : '') : `scale(${f4(sc)})${rot ? ` rotate(${rot}deg)` : ''}`;
      last = Math.max(last, a + dd * .55);
    }
    return hls.length ? at + plain.length * step + pre + SLAM.HIT_D * .55 : last;
  }
  /** typed text: the first n characters at cps from at (n may be fractional: floored) */
  const typed = (s, t, at, cps) => s.slice(0, Math.max(0, Math.floor((t - at) * cps)));
  /** a figure counting up from 0 to v over d s from at (decimals kept) */
  function countUp(v, t, at, d = .6, dec = null) {
    const k = easeOutCubic(P(t, at, d)), n = (dec == null ? (String(v).split('.')[1] || '').length : dec);
    return (v * k).toFixed(n);
  }
  /** a four-point sparkle path at (x, y), radius k */
  const sparkle = (x, y, k) => `M${f2(x)} ${f2(y - k * 2)} L${f2(x + k * .42)} ${f2(y - k * .42)} L${f2(x + k * 2)} ${f2(y)} L${f2(x + k * .42)} ${f2(y + k * .42)} L${f2(x)} ${f2(y + k * 2)} L${f2(x - k * .42)} ${f2(y + k * .42)} L${f2(x - k * 2)} ${f2(y)} L${f2(x - k * .42)} ${f2(y - k * .42)} Z`;

  G.DL = { rng, backOut, slamScale, jolt, tokens, meme, slam, SLAM, typed, countUp, sparkle, clamp, lerp, P, easeOutCubic, easeInOutSine, f2, f4, esc };
})(window);
