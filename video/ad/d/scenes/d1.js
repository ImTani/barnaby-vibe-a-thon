/* Concept D, rows 1-4 (video/ad/d/SCRIPT.md): the cold open, the summoning, the quest log, the title. Thu 19 Nov, 21:47.
 * On d_lib.js (window.DS); every time is a mark of video/ad/d/cues.json (cold_, summon_, quest_, title_).
 *
 *  1 Cold open (cold_in to cold_title_out). Theo's 2009 Jobs page, live (the shop PC look page: Thursday's jobs, his
 *    marquee running, his hand resting on the table), the whole page, level. On the drum fill (cold_zoom) a crash zoom
 *    in on the header and the nav; on the slam (cold_tilt) it rolls -3 degrees and pushes on with a flash. The title
 *    (title.html, 'open') slams in word by word, each word on its mark (cold_word1-9), the brass block on cold_slam;
 *    the d1 fall-off under it; Barnaby's summoning ring lands on the first stab (cold_stab1) and glows on the second.
 *    THE 3D SUMMONING (video/ad/d/world/summon.py) plays over the page from the fill (cold_fill) to the slam
 *    (cold_slam): the shop's desk at night, a magic circle burning onto Theo's monitor on the title's words, a pillar
 *    of light, the flare to white; the cut back to the 2D page on the slam is its flash. Under the title and its
 *    fall-off; without its frames (shots.json) the page plays as before.
 *  2 The summoning (summon_in to quest_readme_in). The real app, dark, the whole frame, level: the connect card at work.
 *    Theo holds Space (talk1); as Listening shows, one move in on the composer and the thread (z 2), so "Barnaby, this
 *    is the shop's system. I wrote it when I was fourteen, so be kind." arrives legibly and his bubble lands in frame as the plan finishes. On the
 *    System chime (summon_chime) the meme beat: a crash zoom onto the connected card (z 2.2), rolled -2.5 degrees,
 *    with its after-image and a flash, and the System window (system.html, status) opens bottom right, its rows and
 *    figures landing on summon_summoned and summon_stat1-5. Theo presses Space again (talk2) as the card holds.
 *  3 The quest log (quest_readme_in to quest_readme_out). A cut to Theo's README.txt in Notepad on his desktop at night
 *    (readme.html); the System window stays where it was (screen space: the HUD outlives the cut) and lands its last
 *    figures; the quests window opens top left (quest_window_in) and lists README lines 2-5 on quest_row1-4; the chime
 *    on quest_chime. "Look after them for me." is said off the app here: D's small subtitle. His arrow rests on the
 *    desktop.
 *  4 The title (title_in to title_out). Barnaby's mark: the lockup (rough cut 1's title comp, dark) on the charcoal,
 *    rising on the resolving hit (title_slam), the mark ringing.
 *    THE 3D BELL (video/ad/d/world/bell.py) is a reveal that ends as the mark: a brass bell with its bow tie (RGBA)
 *    tumbles in big, centred where the lockup will be, on BAR (title_slam), hops and turns to face us on NA (+1 beat),
 *    lands square with the plunger's dip, the light's sweep and the star glint on BY! (+2 beats), then flies and
 *    shrinks into the lockup's mark (same place, same size) and rests there to the cut. The lockup's own mark is
 *    hidden (its place kept, the text unchanged); "Barnaby." rises as the bell begins its flight (shots.json -> bell
 *    -> keys.text after the slam) and settles as the bell lands, and the line follows 0.25 s after it (it has about
 *    2.6 s up before the cut). Without its frames the flat mark rings as before.
 *
 * The 3D shots (video/ad/d/world/shots.json: id, dir, frames, fps, ext) play as screen-space frame sequences:
 * frame n = floor((t - at) * fps) + 1 from their mark, held on the last; 1920x1080 PNG (the bell's with alpha). */
(function () {
  'use strict';
  const M = DS.M, G = window;

  /* ---- the 3D shots (video/ad/d/world: summon.py, bell.py), registered from their manifest --------------------- */
  const WORLD = DS.WORLD = DS.WORLD || DS.xhr(DS.ROOT + 'world/shots.json') || { shots: [] };
  const done = id => (WORLD.shots || []).find(x => x.id === id && x.status === 'done') || null;
  /** A Blender frame sequence in screen space over a scene's shots: shown on [at, until), frame n from `at` at the
   * shot's fps, held on its last frame. -> {render(t)} (a missing frame is an engine error, not a silent gap) */
  function frames(root, id, o) {
    const sh = done(id); if (!sh) return { render() {} };
    const im = document.createElement('img');
    im.decoding = 'sync';
    Object.assign(im.style, { position: 'absolute', left: '0', top: '0', width: '1920px', height: '1080px', zIndex: String(o.z != null ? o.z : 30),
      pointerEvents: 'none', display: 'none' });
    root.appendChild(im);
    const dir = DS.ROOT + 'world/' + sh.dir + '/', fps = sh.fps || 24, n1 = sh.frames, ext = sh.ext || 'png';
    let cur = dir + '0001.' + ext;
    im.src = cur;                                          // its first frame up front (the engine's preload sees it)
    return {
      shot: sh,
      render(t) {
        if (t < o.at - 1e-6 || t >= o.until - 1e-6) { if (im.style.display !== 'none') im.style.display = 'none'; return; }
        const n = Math.min(n1, Math.max(1, Math.floor((t - o.at) * fps + 1e-6) + 1));
        const url = dir + String(n).padStart(4, '0') + '.' + ext;
        if (url !== cur) { cur = url; im.src = url; G.__pending.push(im.decode().catch(() => DS.err(`3D shot ${id}: frame ${n} missing (${url})`))); }
        im.style.display = 'block';
      },
    };
  }

  /* ---- 1 the cold open ---------------------------------------------------------------------------------------- */
  DS.scene('cold', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.live('shop');
      // Theo's page at 21:47 (the clock runs on film time); his hand on the jobs table, still
      const clock = DS.tick('21:47:31', a);
      const state = t => Object.assign({ preset: 'shop-jobs', date: '2026-11-19', bellPinned: false, marquee: +((t - a) * 64 + 40).toFixed(1), cursor: { x: 902, y: 556 } }, clock(t));
      const Z1 = { x: 742, y: 402, z: 1.34, r: 0 }, Z2 = { x: 700, y: 412, z: 1.5, r: -3 };
      this.cam = DS.cam({ x: 960, y: 540, z: 1, r: 0 }, [
        { at: M('cold_zoom'), to: Z1, ease: 'crash', d: .16 },       // the fill: in on the header and the nav
        { at: M('cold_tilt'), to: Z2, ease: 'crash', d: .12 },       // the slam: the roll
      ]);
      this.run = DS.run(root, [DS.shot(S, { at: a, cam: this.cam, state, meme: true, label: "Theo's Jobs page" })], e, { scene: this.id });
      this.fall = DS.fall(root);
      this.title = DS.slam(root, 'cold_title', { words: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => 'cold_word' + i), hit: 'cold_slam', hold: true });
      this.ring = DS.ring(root);
      this.flash = DS.flash(root);
      // the 3D summoning over the page, under the fall-off and the title: the fill to the slam
      this.sum = frames(root, 'summon', { at: M('cold_fill'), until: M('cold_slam'), z: 30 });
    },
    render(t) {
      this.run.render(t);
      this.sum.render(t);
      this.fall.render(t >= M('cold_zoom'));
      this.title.render(t);
      this.ring.render(t, { at: M('cold_stab1'), x: 1768, y: 158, size: 208, pulses: [M('cold_stab1'), M('cold_stab2')] });
      this.flash.render(t, M('cold_slam'), { d: .09, k: .32 });
    },
  });

  /* ---- 2 the summoning ------------------------------------------------------------------------------------------ */
  // the System status window: one state for rows 2 and 3 (it stays up across the cut, where it was)
  const STATUS = DS.systemStatus('summon', { geo: { x: 900, y: 486, w: 960 } });
  DS.scene('summon', {
    build(root) {
      const a = this.start, e = this.end, chime = M('summon_chime');
      const S = DS.track('summon');
      // Theo holds Space for both lines; his hand rests on the mouse: the arrow right of the column (under the System
      // window once it opens)
      const P = DS.pointer({ rest: [a, 1080, 420] });
      // the whole app, level (the real app at work); as Listening shows, one move in on the composer and the thread
      // (his words arrive legibly, his bubble lands in frame); then the meme beat on the chime: a crash zoom onto the
      // connected card, rolled (the System window opens beside it)
      // (the card and Theo's two-line bubble above the System window, which sits 16 px lower than d2's for it)
      const words = { x: 640, y: 432, z: 2.0, r: 0 }, card = { x: 700, y: 286, z: 2.2, r: -2.5 };
      this.cam = DS.cam(DS.whole(S), [
        { at: DS.talk(1).listening + .06, to: words, ease: 'move', d: 1.0 },
        { at: chime, to: card, ease: 'crash' },
      ]);
      this.run = DS.run(root, [DS.shot(S, { at: a, cam: this.cam, pointer: P, meme: true, label: 'the app (summon)' })], e, { scene: this.id });
      this.sys = DS.overlay(root, 'system', { z: 50 });
      this.flash = DS.flash(root);
    },
    render(t) {
      this.run.render(t);
      this.sys.render(STATUS(t));
      this.flash.render(t, M('summon_chime'), { d: .08, k: .22, color: '#BFE4FF' });
    },
  });

  /* ---- 3 the quest log ------------------------------------------------------------------------------------------ */
  DS.scene('quest', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.live('readme');
      // Theo's desktop at night, his README in Notepad; his arrow resting below the window
      this.run = DS.run(root, [DS.shot(S, { at: a, cam: DS.whole(S), state: DS.readme(a), label: 'README.txt',
        build: layer => DS.arrow(layer, 640, 866) })], e, { scene: this.id });
      this.sys = DS.overlay(root, 'system', { z: 50 });
      this.quests = DS.overlay(root, 'system', { z: 55 });
      this.QUESTS = DS.systemQuests('quest', { geo: { x: 52, y: 64, w: 1060 } });
      // "Look after them for me." (said to Barnaby, but the app is off screen here): low, left of the System window
      this.subs = DS.subs(root, ['quest_look'], { place: () => ({ cx: 470, bottom: 1032, maxW: 820 }) });
    },
    render(t) {
      this.run.render(t);
      this.sys.render(STATUS(t));
      this.quests.render(this.QUESTS(t));
      this.subs.render(t);
    },
  });

  /* ---- 4 the title ---------------------------------------------------------------------------------------------- */
  DS.scene('title', {
    build(root) {
      const a = this.start, e = this.end;
      // with the 3D bell, the lockup is drawn with its flat mark hidden (its place kept: the text doesn't move)
      const bell = done('bell');
      // (its charcoal veil keeps the slam's timing, veilT, while the words wait for the bell: the ground never shifts)
      if (bell && !G.LIVE['d-brand3d']) G.LIVE['d-brand3d'] = { url: DS.BRAND, apply: (w, s) => {
        w.COMP.render(s);
        const d = w.document, mk = d.getElementById('mark'), vl = d.getElementById('veil');
        if (mk && mk.style.visibility !== 'hidden') mk.style.visibility = 'hidden';
        if (vl && s.veilT != null) { const k = w.AD.easeInOutSine(w.AD.clamp(s.veilT / .5)); vl.style.opacity = k.toFixed(4); vl.style.display = k > .001 ? 'block' : 'none'; }
        // the line on its own clock (lineT: seconds since it starts), the comp's own rise (10 px, 0.8 s, ease out)
        const ln = d.getElementById('line');
        if (ln && s.lineT != null) { const k = w.AD.easeOutCubic(w.AD.P(s.lineT, 0, .8)); ln.style.opacity = k.toFixed(4); ln.style.transform = `translateY(${((1 - k) * 10).toFixed(2)}px)`; }
      } };
      const S = DS.live(bell ? 'brand3d' : 'brand', { url: DS.BRAND, ground: '#1F1E1C' });
      // the lockup rises on the resolving hit (the comp's own lockIn starts at .2 s) and the mark rings just after;
      // with the bell, the name rises as it begins its flight into the mark (bell.py's keys.text, seconds after the
      // slam) and settles as it lands; the line follows LINE_AFTER later, so it reads well before the cut
      const hit = M('title_slam'), LINE_AFTER = .25;
      const typeAt = bell && bell.keys && bell.keys.text != null ? hit + bell.keys.text : hit;
      const state = t => Object.assign({ t: +(t - typeAt + .2).toFixed(4), dur: 60, tone: 'dark', veil: 1, ring: .45 },
        bell ? { veilT: +(t - hit + .2).toFixed(4), lineT: +(t - typeAt - LINE_AFTER).toFixed(4) } : {});
      this.run = DS.run(root, [DS.shot(S, { at: a, cam: DS.whole(S), state, label: 'the title' })], e, { scene: this.id });
      // the bell: BAR on title_slam, NA and BY! on the next two beats, then into the mark (bell.py's own timing)
      this.bell = frames(root, 'bell', { at: hit, until: e, z: 30 });
    },
    render(t) { this.run.render(t); this.bell.render(t); },
  });
})();
