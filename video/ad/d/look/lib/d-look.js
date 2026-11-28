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
   * brass block lands last after a beat (PRE s) with a hit. o.times (optional): each token's own start, in reading
   * order (the block where it stands in the line), so words land on given marks; tokens past the list follow the
   * last given time at o.step. Returns the hit time (when the block lands; with no block, when the last word does).
   * A word is drawn only while it scales in (opacity and scale on its own span, the whole word at once); once landed
   * it carries no transform but the block's turn, so the outline is the face's own ring, never a scaled copy. */
  const SLAM = { STEP: .085, D: .2, PRE: .16, HIT_D: .24 };
  function startsOf(words, at, o) {
    const step = o.step != null ? o.step : SLAM.STEP, pre = o.pre != null ? o.pre : SLAM.PRE;
    const plain = words.filter(w => !w.hl), hls = words.filter(w => w.hl);
    let i = 0;
    const base = words.map(w => (w.hl ? at + plain.length * step + pre + hls.indexOf(w) * step * 2 : at + (i++) * step));
    const T = Array.isArray(o.times) ? o.times : null;
    if (!T || !T.length) return base;
    let lastT = null, lastI = -1;
    return words.map((w, j) => {
      if (j < T.length && T[j] != null) { lastT = +T[j]; lastI = j; return lastT; }
      return lastT == null ? base[j] : lastT + (j - lastI) * step + (w.hl ? pre : 0);
    });
  }
  /** when the block lands (or the last word, with no block), without drawing anything */
  function slamHit(words, at, o = {}) {
    const d = o.d != null ? o.d : SLAM.D, starts = startsOf(words, at, o);
    let last = at, hit = null;
    words.forEach((w, j) => { const dd = w.hl ? SLAM.HIT_D : d; last = Math.max(last, starts[j] + dd * .55); if (w.hl) hit = hit == null ? starts[j] + SLAM.HIT_D * .55 : Math.max(hit, starts[j] + SLAM.HIT_D * .55); });
    return hit != null ? hit : last;
  }
  function slam(words, t, at, o = {}) {
    const d = o.d != null ? o.d : SLAM.D, starts = startsOf(words, at, o);
    let last = at, hit = null;
    words.forEach((w, j) => {
      const a = starts[j], dd = w.hl ? SLAM.HIT_D : d, k = P(t, a, dd);
      const sc = k <= 0 ? 0 : slamScale(k, w.hl ? 2.1 : 1.75), op = clamp(k / .3);
      w.e.style.opacity = op >= 1 ? '' : f4(op);
      const rot = w.hl ? -2 : 0;
      w.e.style.transform = k >= 1 ? (rot ? `rotate(${rot}deg)` : '') : `scale(${f4(sc)})${rot ? ` rotate(${rot}deg)` : ''}`;
      last = Math.max(last, a + dd * .55);
      if (w.hl) hit = hit == null ? a + SLAM.HIT_D * .55 : Math.max(hit, a + SLAM.HIT_D * .55);
    });
    return hit != null ? hit : last;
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

  G.DL = { rng, backOut, slamScale, jolt, tokens, meme, slam, slamHit, SLAM, typed, countUp, sparkle, clamp, lerp, P, easeOutCubic, easeInOutSine, f2, f4, esc };
})(window);
