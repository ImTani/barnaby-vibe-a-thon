/* The pitch's mocks of features to come (video/show/mocks/*.html): the real app's look (app3.css and settings.css are
 * copies of ui/skins/app3.css and ui/settings.css, because the show's server only serves video/show/), its real
 * markup and class names, and a short timeline that plays once, settles and holds. Load this at the end of the body,
 * before the page's own script: it keeps a copy of the page as written, for a replay.
 *
 *   Replay: the R key, or window.postMessage({type: 'replay'}) from the show's frame.
 *   ?at=end (or postMessage({type: 'end'})): the settled frame at once, with nothing moving.
 *   document.documentElement.dataset.mock is 'playing', then 'settled'.
 *
 * A page calls Mock.play(setup, steps): setup() runs on a fresh copy of the page as it was written, and each step is
 * [seconds, fn]. Everything a step touches is looked up again on each run, because a replay puts the page back. */
(function () {
  // the app's one icon set (ui/index.html), with the mark's bow tie mask, and a few this feature needs
  const SYM = (id, body) => `<symbol fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" id="i-${id}" viewBox="0 0 24 24">${body}</symbol>`;
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <mask id="bb-tie" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path d="M22.4 31.6 L29.6 36.4 L22.4 41.2 Z M41.6 31.6 L34.4 36.4 L41.6 41.2 Z" fill="#000" stroke="#000" stroke-width="2.6" stroke-linejoin="round"/><rect x="29.2" y="33.4" width="5.6" height="6" rx="2" fill="#000"/></mask>
    ${SYM('mic', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/><path d="M9 21h6"/>')}
    ${SYM('done', '<path d="M5 12.5l4.5 4.5L19 7.5"/>')}
    ${SYM('doing', '<path d="M12 4.5a7.5 7.5 0 1 1-6.5 3.75"/>')}
    ${SYM('key', '<circle cx="7.5" cy="15.5" r="3.5"/><path d="M10 13l9-9"/><path d="M16 7l2.2 2.2"/><path d="M13.6 9.4l1.6 1.6"/>')}
    ${SYM('shut', '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>')}
    ${SYM('passage', '<rect x="2.5" y="6.5" width="6.5" height="11"/><rect x="15" y="6.5" width="6.5" height="11"/><path d="M9 12h6"/>')}
    ${SYM('room', '<rect x="3.5" y="3.5" width="17" height="17"/><path d="M12 8v8"/><path d="M8 12h8"/>')}
    ${SYM('pen', '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/><path d="M14 7l3.5 3.5"/>')}
    ${SYM('look', '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>')}
    ${SYM('no', '<path d="M6.5 6.5l11 11"/><path d="M17.5 6.5l-11 11"/>')}
    ${SYM('warn', '<path d="M12 3.5l9.5 17h-19z"/><path d="M12 10v4.5"/><path d="M12 17.5v.01"/>')}
    ${SYM('plan', '<rect x="3" y="4" width="18" height="16"/><path d="M3 11h7"/><path d="M10 4v7"/><path d="M14 4v16"/><path d="M14 13h7"/>')}
    ${SYM('chev', '<path d="M9 5.5l6.5 6.5L9 18.5"/>')}
    ${SYM('down', '<path d="M6 9.5l6 6 6-6"/>')}
    ${SYM('sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>')}
    ${SYM('moon', '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>')}
    ${SYM('panel', '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M15 4.5v15"/>')}
    ${SYM('plus', '<path d="M12 5v14M5 12h14"/>')}
    <symbol fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" id="i-send" viewBox="0 0 24 24"><path d="M12 19V5.5M6 11.5l6-6 6 6"/></symbol>
    ${SYM('can', '<circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.3l2.6 2.6 5-5.2"/>')}
    ${SYM('plug', '<path d="M9 3v5"/><path d="M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>')}
    ${SYM('msg', '<path d="M4.5 5.5h15a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17.5h-1A1.5 1.5 0 0 1 3 16V7a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M7.5 10h9"/><path d="M7.5 13.5h6"/>')}
    ${SYM('box', '<path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4"/><path d="M12 11.5v9"/><path d="M7.8 5.5l8.4 4"/>')}
    ${SYM('lock', '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>')}
    ${SYM('sliders', '<path d="M4 7.5h8.5"/><path d="M17.5 7.5H20"/><circle cx="15" cy="7.5" r="2.5"/><path d="M4 16.5h2.5"/><path d="M11.5 16.5H20"/><circle cx="9" cy="16.5" r="2.5"/>')}
    ${SYM('brain', '<path d="M12 5.5a3 3 0 0 0-5.2-2A3 3 0 0 0 4 7.6a3.2 3.2 0 0 0 .3 5.6A3.3 3.3 0 0 0 7.6 19a3 3 0 0 0 4.4 1"/><path d="M12 5.5a3 3 0 0 1 5.2-2A3 3 0 0 1 20 7.6a3.2 3.2 0 0 1-.3 5.6 3.3 3.3 0 0 1-3.3 5.8 3 3 0 0 1-4.4 1"/><path d="M12 5.5V20"/><path d="M8.3 10.2a2.6 2.6 0 0 0 3.7 0"/><path d="M15.7 14.2a2.6 2.6 0 0 0-3.7 0"/>')}
    ${SYM('pulse', '<path d="M3 12.5h4l2.5-6.5 5 12 2.5-5.5H21"/>')}
    ${SYM('info', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6v.01"/>')}
    ${SYM('new', '<path d="M11.5 4.5h-5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/><path d="M17.8 3.8a1.9 1.9 0 0 1 2.7 2.7l-7.6 7.6-3.6.9.9-3.6z"/>')}
    ${SYM('refund', '<path d="M4.6 9.6A8 8 0 1 1 5.8 16.9"/><path d="M4 4.4v5.4h5.4"/>')}
    ${SYM('person', '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>')}
    ${SYM('people', '<circle cx="9" cy="8.5" r="3.4"/><path d="M2.8 19.5a6.2 6.2 0 0 1 12.4 0"/><path d="M15.2 5.4a3.4 3.4 0 0 1 0 6.3"/><path d="M17.6 14.1a6.2 6.2 0 0 1 3.6 5.4"/>')}
    ${SYM('folder', '<path d="M3 7.5a2 2 0 0 1 2-2h4.2l2 2.5H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>')}
    ${SYM('api', '<path d="M8.5 4.5C6.6 4.5 6 5.4 6 7v2.3c0 1.4-.8 2.4-2 2.7 1.2.3 2 1.3 2 2.7V17c0 1.6.6 2.5 2.5 2.5"/><path d="M15.5 4.5c1.9 0 2.5.9 2.5 2.5v2.3c0 1.4.8 2.4 2 2.7-1.2.3-2 1.3-2 2.7V17c0 1.6-.6 2.5-2.5 2.5"/>')}
    ${SYM('phone', '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 17.5h2"/>')}
    ${SYM('hash', '<path d="M9.5 4L8 20"/><path d="M16 4l-1.5 16"/><path d="M4.5 9h15.5"/><path d="M4 15h15.5"/>')}
    ${SYM('at', '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a2.5 2.5 0 0 0 5 0v-1a9 9 0 1 0-3.6 7.2"/>')}
    ${SYM('smile', '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5v.01"/><path d="M15 9.5v.01"/>')}
    ${SYM('clip', '<path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>')}
    ${SYM('bellring', '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>')}
    ${SYM('home', '<path d="M4 11.5L12 4.5l8 7"/><path d="M6 10v9.5h12V10"/>')}
    ${SYM('threads', '<path d="M4.5 5.5h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3h-1A1.5 1.5 0 0 1 3 13V7a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M17 9.5h2.5A1.5 1.5 0 0 1 21 11v6a1.5 1.5 0 0 1-1.5 1.5H19v2.5l-3-2.5h-4a1.5 1.5 0 0 1-1.5-1.5v-.5"/>')}
  </defs></svg>`;

  const M = window.Mock = {
    instant: false, timers: [], frames: [], setup: null, steps: [], initial: null, initialClass: '',
    t0: 0,
  };
  const qs = (s, r) => (r || document).querySelector(s);
  M.$ = qs;
  M.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
  M.icon = (name, cls) => `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  // his mark, as app.js draws it inline (markSVG): at work, the knob taps, the bell dips and it rings
  M.mark = (work, cls) => `<svg viewBox="0 0 64 64" class="bmark${work ? ' work' : ''}${cls ? ' ' + cls : ''}" aria-hidden="true"><g fill="currentColor">${work ? '<g class="ring" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M8.6 31.5 A27 27 0 0 1 16.5 22.9"></path><path d="M55.4 31.5 A27 27 0 0 0 47.5 22.9"></path></g>' : ''}<circle class="knob" cx="32" cy="14.5" r="5.6"></circle><g class="body"><path d="M10.5 45.2 A21.5 21.5 0 0 1 53.5 45.2 Z" mask="url(#bb-tie)"></path><rect x="5" y="48.6" width="54" height="6.6" rx="3.3"></rect></g></g></svg>`;
  M.html = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  // put something into the page: it rises into place as the app's own arrivals do (their classes carry the rise)
  M.add = (parent, html, where) => {
    const p = typeof parent === 'string' ? qs(parent) : parent, n = M.html(html);
    if (where === 'before') p.before(n); else if (where === 'after') p.after(n); else if (where === 'first') p.prepend(n); else p.append(n);
    return n;
  };
  M.later = (sec, fn) => { if (M.instant) return fn(); M.timers.push(setTimeout(fn, sec * 1000)); };

  // the app's ease, cubic-bezier(.22, .9, .3, 1), solved for x
  const bez = (x1, y1, x2, y2) => t => {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    let u = t; for (let i = 0; i < 8; i++) { const x = ((ax * u + bx) * u + cx) * u - t, d = (3 * ax * u + 2 * bx) * u + cx; if (Math.abs(x) < 1e-5 || !d) break; u -= x / d; }
    return ((ay * u + by) * u + cy) * u;
  };
  M.ease = bez(.22, .9, .3, 1);
  M.inOut = bez(.45, 0, .25, 1);
  // a value eased from a to b over dur seconds (or at once)
  M.tween = (dur, fn, ease) => {
    if (M.instant || dur <= 0) { fn(1); return; }
    const e = ease || M.ease, start = performance.now();
    const step = now => { const k = Math.min(1, (now - start) / (dur * 1000)); fn(e(k)); if (k < 1) M.frames.push(requestAnimationFrame(step)); };
    M.frames.push(requestAnimationFrame(step));
  };
  // the column's glide: keep the foot of the thread on the composer, as the app does (0.35 s, its ease)
  M.glide = (scroller, dur = .35) => {
    const s = typeof scroller === 'string' ? qs(scroller) : scroller; if (!s) return;
    const from = s.scrollTop, to = Math.max(0, s.scrollHeight - s.clientHeight);
    if (Math.abs(to - from) < 1) return;
    M.tween(dur, k => { s.scrollTop = from + (to - from) * k; });
  };
  M.scrollTo = (scroller, to, dur = .5) => {
    const s = typeof scroller === 'string' ? qs(scroller) : scroller; const from = s.scrollTop;
    M.tween(dur, k => { s.scrollTop = from + (to - from) * k; }, M.inOut);
  };
  // a field typed into a keystroke at a time
  M.type = (input, text, dur) => {
    const i = typeof input === 'string' ? qs(input) : input; if (!i) return;
    if (M.instant || !dur) { i.value = text; return; }
    const per = dur / Math.max(1, text.length);
    for (let n = 1; n <= text.length; n++) M.timers.push(setTimeout(() => { i.value = text.slice(0, n); i.scrollLeft = i.scrollWidth; }, n * per * 1000));
  };
  // the drawn pointer: moved to an element's centre (or a point), then a press
  M.pointer = () => qs('.m-cursor') || M.add(document.body, '<div class="m-cursor" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 2.8v16.6l4.1-3.9 2.7 6.2 2.9-1.3-2.7-6.1h5.7z"/></svg></div>');
  M.pointTo = (target, dur = .8, dx = 0, dy = 0) => {
    const c = M.pointer(), el = typeof target === 'string' ? qs(target) : target;
    const r = el.getBoundingClientRect(), z = parseFloat(document.documentElement.style.zoom) || 1;
    const x = (r.left + r.width * .55) / z + dx, y = (r.top + r.height * .6) / z + dy;
    const fx = parseFloat(c.dataset.x || 1500), fy = parseFloat(c.dataset.y || 1000);
    c.classList.add('on'); c.dataset.x = x; c.dataset.y = y;
    M.tween(dur, k => { c.style.transform = `translate(${fx + (x - fx) * k}px, ${fy + (y - fy) * k}px)`; }, M.inOut);
  };
  M.pointerAt = (x, y) => { const c = M.pointer(); c.dataset.x = x; c.dataset.y = y; c.style.transform = `translate(${x}px, ${y}px)`; };

  // ── the run ──
  function clear() {
    M.timers.forEach(clearTimeout); M.frames.forEach(cancelAnimationFrame); M.timers = []; M.frames = [];
  }
  function run(instant) {
    clear();
    document.body.innerHTML = M.initial; document.body.className = M.initialClass;
    M.instant = !!instant;
    document.documentElement.classList.toggle('instant', M.instant);
    document.documentElement.dataset.mock = 'playing';
    if (M.setup) M.setup();
    const last = M.steps.reduce((m, s) => Math.max(m, s[0]), 0);
    if (M.instant) {
      M.steps.forEach(([, fn]) => fn());
      settled();
      return;
    }
    M.steps.forEach(([t, fn]) => M.timers.push(setTimeout(fn, t * 1000)));
    M.timers.push(setTimeout(settled, (last + 1.2) * 1000));
  }
  function settled() {
    document.documentElement.dataset.mock = 'settled';
    if (M.instant) requestAnimationFrame(() => document.documentElement.classList.remove('instant'));
  }
  M.replay = () => run(false);
  M.end = () => run(true);
  M.play = (setup, steps) => {
    M.setup = setup; M.steps = steps.slice().sort((a, b) => a[0] - b[0]);
    const start = () => (/[?&]at=end\b/.test(location.search) ? M.end() : M.replay());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(start)); else start();
  };

  // the page as written, before anything plays: the icon set first, so a replay restores it too
  function init() {
    document.body.insertAdjacentHTML('afterbegin', DEFS);
    const copy = document.body.cloneNode(true); copy.querySelectorAll('script').forEach(s => s.remove());
    M.initial = copy.innerHTML; M.initialClass = document.body.className;
  }
  init();

  // 1920 x 1080 is the frame; any other window shows the whole of it, scaled
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    document.documentElement.style.zoom = Math.abs(s - 1) < .002 ? '' : String(s);
  }
  fit(); addEventListener('resize', fit);

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); M.replay(); }
    if (e.key === 'e' || e.key === 'E') { e.preventDefault(); M.end(); }
  });
  addEventListener('message', e => {
    const d = e.data || {};
    if (d.type === 'replay') M.replay();
    if (d.type === 'end') M.end();
  });
})();
