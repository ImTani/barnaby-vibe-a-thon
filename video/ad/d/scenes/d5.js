/* Concept D, row 11 (video/ad/d/SCRIPT.md): EP. 4 Build (Mon 23 Nov, 16:14-16:16). On d_lib.js (window.DS); every time
 * is a mark of video/ad/d/cues.json (ep4_), the talk beats of
 * ep4_who, ep4_can_do and ep4_add (keyed by line key: DS.n) or its voice entries.
 * The app is the capture 'build' (light, 1280x720 CSS at 3x: 1:1 at z 3); Theo's page is the shop PC look page, live.
 *
 * 11 EP. 4 Build (ep4_slam to ep4_spell_out).
 *    a  The cut to 16:14: the whole app, level (the 14:20 thread); EP. 4's title slams in over the top left on the cut,
 *       its brass block on a beat. Martin's hand on "Hold to talk" for "Okay, who's got too much on this week?"
 *       (ep4_who); as Listening shows, one move in on the composer (z 2.4).
 *    b  CUT as his bubble lands (bubble15) to Theo's 2009 back office (the shop PC page, live: Monday's Jobs, 16:14, the
 *       four bikes handed back), the whole page, level; his arrow comes from where "Hold to talk" was on screen to
 *       "Reports (coming soon!!)" and clicks it (ep4_soon_click): the tab goes in, the status bar loads, the page opens.
 *       On ep4_soon_zoom a crash zoom (level: a proof beat; z 1.5, the engine's cap on a live screen) onto "Coming
 *       soon!!", the under-construction sign, "Theo is working on loads of reports (mechanic workload, ...)" and the
 *       tab, held through "I could write it, if you like." (said by Barnaby; his words are in the app's thread, off
 *       screen here).
 *    c  CUT back to the composer framing as his line ends: "You can do that?" held (ep4_can_do), his bubble; the plan on a
 *       copy rises (ep4_offer) and the camera makes one move onto it (z 2.3), held level while it ticks (ep4_tick1-6:
 *       Theo's checks pass, reading, writing, writing checks, every check, 23 of 23).
 *    d  CUT to the Build card (ep4_card), centred and level (z 1.95), read whole under "Done. It only reads, and all of
 *       Theo's checks still pass. Shall I add it?" (the app's own eased scroll to its buttons on "Shall I"); "Mm-hmm.
 *       Add it." held as a spoken answer (his words in the composer, no bubble: the app refuses a code change by
 *       voice): as Listening shows, one move down to the buttons and the composer (z 2); "That one needs your click,
 *       Martin. I don't change the system on a word."; the arrow rises for "Yes, add it" (ep4_cursor, the capture's
 *       own hover) and waits. On ep4_spell_in the Build card is drawn as a spell card (card.html: in from the lower
 *       left, face down, the flip; whole on the free side) with I ACTIVATE IT... WITH A [CLICK] above the real
 *       card; the camera crashes out to the d8 framing to receive it: wider (z 1.55), the real card whole on the
 *       right with "Yes, add it" and the pointer, the frame past the capture's left and top edges (the app's own ground
 *       there: DS.cam's hang). "Ah... fussy." is said aloud (D's subtitle, under the spell card). The swell; the click
 *       (ep4_add_click): the meme beat, a crash zoom onto "Yes, add it" rolled -3 degrees, then still: the pressed
 *       button held (ep4_hold, 0.4 s: the capture held on its pressed frame, DS.retime; his button down); on ep4_activated the spell card activates (its flash, pulse
 *       and rays) and the frame holds, Adding it on the run's clock, to the evolution (about 1.5 s and more). */
(function () {
  'use strict';
  const M = DS.M;

  DS.scene('ep4', {
    build(root) {
      const a = this.start, e = this.end;
      const S = DS.track('build');
      const B15 = DS.talk(DS.n('ep4_who')), B19 = DS.talk(DS.n('ep4_add'));
      const SOON = M('ep4_soon_click'), ZOOM = M('ep4_soon_zoom'), COULD_END = DS.line('ep4_could').speech[1];
      const OFFER = M('ep4_offer'), CARD = M('ep4_card'), CURSOR = M('ep4_cursor'), SPELL = M('ep4_spell_in'), CLICK = M('ep4_add_click');
      const ACT = M('ep4_activated');          // the held beat on the pressed button (ep4_hold) ends; the card activates
      const TALK = DS.boxAt(S, 'talk'), PRIM = DS.boxAt(S, 'primary');

      // his hand in the app: right of the column at the cut; "Hold to talk" for lines 15, 17 and 19 (it rests there
      // between them: the hover is the capture's own); after "That one needs your click" it rises to "Yes, add it"
      // (ep4_cursor to the capture's hover) and clicks on the stab
      const P = DS.pointer({ rest: [a, 1096, 524] });
      DS.hold(P, S, DS.n('ep4_who'));
      DS.hold(P, S, DS.n('ep4_can_do'));
      DS.hold(P, S, DS.n('ep4_add'));
      const hv = S.frames.find(f => f.t >= CURSOR && f.t <= CLICK && f.state && f.state.hover === 'primary');
      const up = hv ? hv.t - .01 : CURSOR + .9;
      P.to(up, PRIM, { d: Math.min(1, Math.max(.6, up - CURSOR)), name: 'Yes, add it' });
      P.hold(CLICK, ACT, PRIM, { name: 'Yes, add it' });   // pressed, and held down through the held beat

      // the framings in the app
      const COMP = { x: 640, y: 512, z: 2.4, r: 0 };            // the composer and his bubble
      const planB = S.box('plan', M('ep4_tick6')), cardB = S.box('card', CARD + .5), primB = S.box('primary', CLICK), spellB = S.box('card', SPELL);
      if (!planB || !cardB || !primB || !spellB) DS.err('ep4: the capture has no plan, Build card or "Yes, add it" where the clock has them');
      const PLAN = { x: 640, y: planB ? planB.y + planB.h / 2 : 360, z: 2.3, r: 0 };      // the plan on a copy, its nine steps
      // (hang: from the spell card on, the frame may leave the capture's left and top edges, the app's own ground
      // filling them, as the d8 frame does; the framings before it stay inside the capture)
      const CARDF = { x: 640, y: cardB ? cardB.y + cardB.h / 2 : 370, z: 1.95, r: 0, hang: true };   // the Build card, whole
      const LOWER = { x: 640, y: 440, z: 2.0, r: 0 };           // its buttons, Barnaby's line, the composer
      // the d8 framing, wider: the real card whole on the right (its right edge at x 1880, its top at y 225, z 1.55),
      // the free side left of it (x 0 to about 764) for the spell card, the band above it for the caption
      const D8Z = 1.55, sb = spellB || { x: 280, y: 17, w: 720, h: 537 };
      const D8 = { x: sb.x + sb.w - (1880 - 960) / D8Z, y: sb.y + (540 - 225) / D8Z, z: D8Z, r: 0 };
      // the click: a crash onto "Yes, add it" (it lands right of centre, low), rolled; inside the capture
      const CLICKF = { x: primB ? primB.x + primB.w / 2 - 245 : 686, y: primB ? primB.y + primB.h / 2 - 110 : 409, z: 2.0, r: -3 };
      const camA = DS.cam(DS.whole(S), [{ at: B15.listening + .06, to: COMP, ease: 'move', d: 1.0 }]);
      const camC = DS.cam(COMP, [{ at: OFFER, to: PLAN, ease: 'move', d: 1.0 }]);
      const L19 = B19.listening + .06;
      // the held beat (ep4_hold to ep4_activated): the capture held on its pressed "Yes, add it" frame, then running on
      // (late by the hold: nothing after it in this row is timed to the app)
      const HELD = CLICK + .05, SH = DS.retime(S, t => (t < HELD ? t : t < ACT ? HELD : t - (ACT - HELD)));
      const camD = DS.cam(CARDF, [{ at: L19, to: LOWER, ease: 'move', d: 1.0 }, { at: SPELL, to: D8, ease: 'crash' }, { at: CLICK, to: CLICKF, ease: 'crash' }]);

      // Theo's page: his arrow (the page draws it, in its logical px: the 1280x720 desktop), from where "Hold to talk"
      // was on screen at the cut (the composer framing) to "Reports (coming soon!!)"; the click; the page loads
      const PS = window.pointer('shop', { rest: [B15.bubble, 1114, 614] });
      PS.click(SOON, [563, 251], { name: 'Reports (coming soon!!)' });
      const clock = DS.tick('16:14:06', B15.bubble);
      const shop = t => {
        const p = PS(t), s = Object.assign({ preset: 'shop-jobs', handedBack: 4, focus: 'browser', marquee: +((t - a) * 64 + 40).toFixed(1),
          cursor: { x: +p.x.toFixed(2), y: +p.y.toFixed(2) } }, clock(t));
        if (t >= SOON - .15) s.hover = 'nav:reports';
        if (p.down) s.press = 'nav:reports';
        const ld = (t - SOON - .05) / .4;
        if (ld > 0 && ld < 1) s.loading = +(.1 + .9 * ld).toFixed(3);
        if (t >= SOON + .3) Object.assign(s, { page: 'reports', reports: 'soon' });
        return s;
      };
      const SOONF = { x: 640, y: 470, z: 1.5, r: 0 };           // the tab, Reports, Coming soon!!, Theo's line (the screen cap)
      const camB = DS.cam({ x: 960, y: 540, z: 1, r: 0 }, [{ at: ZOOM, to: SOONF, ease: 'crash' }]);

      this.run = DS.run(root, [
        DS.shot(S, { at: a, cam: camA, pointer: P, label: 'the app (build): the question' }),
        DS.shot(DS.live('shop'), { at: B15.bubble, cam: camB, state: shop, proof: [[ZOOM + .15, COULD_END]], label: 'Theo\'s page: Reports (coming soon!!)' }),
        DS.shot(S, { at: COULD_END, cam: camC, pointer: P, proof: [[OFFER + 1.0, CARD]], label: 'the app (build): the plan' }),
        DS.shot(SH, { at: CARD, cam: camD, pointer: P, meme: true, proof: [[CARD, L19]], label: 'the app (build): the Build card, the click' }),
      ], e, { scene: this.id });
      this.title = DS.slam(root, 'ep4_title', { lite: true, anchor: 'tl', x: 70, y: 34, tilt: -2.2 });

      // the spell card: drawn on ep4_spell_in, its caption with it (ep4_caption_in), activated by the click; the cut to
      // the evolution takes it. Whole on the free side at its own size (584x806, tilted -5: about 650 px wide with its
      // turn, its right edge near x 670, the real card from x 764; at a smaller scale its art window resamples
      // differently from pass to pass and verify fails); the caption above the real card, clear of both
      const CAP = M('ep4_caption_in');
      this.spell = DS.overlay(root, 'card', { z: 45 });
      this.SPELL = t => (t < SPELL - 1e-6 || t >= e - 1e-6 ? null
        : { t: +(t - SPELL).toFixed(4), in: 0, activate: +(ACT - SPELL).toFixed(4), capAt: +(CAP - SPELL).toFixed(4), x: 50, y: 190, rot: -5, capX: 780, capY: 24 });
      // "Ah... fussy." is said aloud: D's subtitle, low left, under the spell card
      this.subs = DS.subs(root, ['ep4_fussy'], { place: () => ({ cx: 380, bottom: 1072 }) });
    },
    ready() {
      // the spell card's art, decoded once at its own size in the comp's window and kept: without it Chrome paints the
      // card's art window from whatever decode the frames before left (a smaller one after the flip), so a frame of
      // the settled card depended on the frames rendered before it (render.js verify failed here)
      const w = this.spell.win(), im = new w.Image();
      im.src = (w.COMP && w.COMP.defaults && w.COMP.defaults.art) || 'assets/theo_reports_art.jpg';
      this.artKeep = im;
      window.__pending.push(im.decode().catch(() => DS.err('ep4: the spell card art did not decode')));
    },
    render(t) {
      this.run.render(t);
      this.title.render(t);
      this.spell.render(this.SPELL(t));
      this.subs.render(t);
    },
  });
})();
