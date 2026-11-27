/* A2. Monday 23 Nov, 08:52-08:56: Martin's world, the greeting, the title, Ask, Unlock (video/ad/AD_PLAN.md beats 2-6
 * with the director's ~2:35 cut set; the ad's clock, video/ad/cues.json scenes 2-6: world_*, greet_*, title_*, ask_*,
 * unlock_*, rev_b_*). One desk, one hand (Martin's), one sequence: every world here opens out of an element of his
 * window and closes back into one, in the same window, so the scenes share one run (the film's s3 and s4 are the
 * reference for every shot).
 *   2  The mug match cut into Monday (Blender x_mug_dawn: the night goes, the daylight comes up on the same mug, under
 *      the timelapse swell); the Monday desk (04_medium_monday, its glass the live desk: Theo's Jobs page, the pinned
 *      bell, 08:52) for "I fix bikes. I don't do computers."
 *   3  The push through the glass (greet_push) onto the whole desktop, held; his hand to the pinned bell (greet_hand),
 *      the click (greet_click); Windows 7's open in its slot beside Theo's page, light; blank, then it paints
 *      (greet_paint), and as it paints ONE move to the working frame (s=1.25, the window whole and right, Theo's page
 *      left: the captions' room). "Right." aloud; the press on talk3 ("Listening..." a beat before "Barnaby"), his words
 *      grey in the composer, the release, his bubble; Barnaby's beat; "Good morning, Martin. Leave the computer to me."
 *      lands whole at his voice (greet_reply).
 *   4  The title: his world opens out of that reply (title_world): Martin's sheet at first sight (row 1, 6 of 23; the
 *      band's clock 08:52); the title over it (title_card: video/ad/look/title.html, its light veil), gone before the
 *      world closes back into the same reply.
 *   5  Ask (08:53): the working frame we left; his question held on talk5 (the words grey as he says them), his bubble;
 *      Barnaby's beat (the live line, ask_live); his world opens out of the live line's bell (ask_walk): the walk from
 *      the job board to drawer 1 (08:53 -> 08:54), the pads note pinned in Theo's empty Reports space as the camera
 *      reframes to the back-office wing on "Anika's" (ask_pads); held through the answer (it lands whole in the window
 *      at his voice, under the world).
 *   6  Unlock (08:55): back into the answer (unlock_window), the working frame; "Alright, order ten from Madison,
 *      then." held on talk7; "Theo built the system a way to order. I'd need the key. Shall I?" lands at his voice; the
 *      key card rises on "need" (unlock_card); on "Shall" ONE push to the card framing (unlock_push, 1.2 s; s=1.4 with
 *      the window right and Theo's page left): the card read whole. His hand sets off (unlock_hover), comes to rest on
 *      "Give him the key" a little off its middle, waits there through "Go right ahead.", then creeps to its middle and
 *      clicks it ON unlock_click. His world opens
 *      out of "Fitting the new key" (unlock_world): the key turns at the back door (unlock_key); Synapse's pen lands the
 *      change by its own hand on the rev_b_* marks and the writing spans (into the back half on rev_b_push, the note,
 *      the signature, the stamp on rev_b; back out to the whole sheet as it files); it closes back into the key's
 *      receipt (unlock_close), on the framing we left. The order card (arrived meanwhile, as in the run) glides up and
 *      fills his window's height, so on unlock_order ONE move out to the whole screen (1.6 s, settled on the click):
 *      Item, From, Cost and the buttons whole; his hand (it let go of the key's button as his world opened and rests
 *      over the thread) reaches "Yes, order them" on unlock_order_hand (hovered on unlock_order_hover), the click (unlock_order_click, silent: no line), the
 *      receipt (order no. 3, with your click); his hand to Theo's Purchase Orders (unlock_po_click), the page loads,
 *      order 3 slides in, highlighted, beside the receipt; held to the cut (Compose, 73.53).
 * The app in his window: tracks 'greet' (08:52), 'ask' (08:53) and 'unlock' (08:55-08:56) from
 * video/ad/assets/realapp/track (F4's), scaffolded until they land with the film's s3 and s4 on this clock. */
(function () {
  'use strict';
  const S = ADS.scene(2).start, E = ADS.scene(6).end;
  const WIDE = [960, 540, 1], BACK_OFFICE = [720, 652, 1.45], BACK = [1560, 640, 1.5];   // the sheet's framings (the film's)
  const CLIENT = [798, 60, 460, 578];                    // his client in its slot (look/shop-pc/os.js, logical px)
  const CARD_S = 1.4;                                    // the card framing: the card whole, Theo's page left of it
  const T = {
    desk: M('world_desk'), push: M('greet_push'), hand: M('greet_hand'), click: M('greet_click'), win: M('greet_window'), paint: M('greet_paint'),
    reply: M('greet_reply'), title: M('title_world'), card: M('title_card'), ask: M('ask_window'), walk: M('ask_walk'), pads: M('ask_pads'),
    unlock: M('unlock_window'), push2: M('unlock_push'), hover: M('unlock_hover'), key: M('unlock_click'), world: M('unlock_world'), turn: M('unlock_key'),
    close: M('unlock_close'), order: M('unlock_order'), oHover: M('unlock_order_hover'), oClick: M('unlock_order_click'), ordered: M('unlock_ordered'),
    poHand: M('unlock_po_hand'), poClick: M('unlock_po_click'), po: M('unlock_po'),
  };
  // the landing (rule 19) on the clock's marks (cues.json writing[B]: the comp's natural durations x 0.8)
  const L = { pen: M('rev_b_pen'), cloud: M('rev_b_cloud'), note: M('rev_b_note'), stamp: M('rev_b'), written: M('rev_b_written'),
    file: M('rev_b_file'), filed: M('rev_b_filed'), push: M('rev_b_push') };
  const OUT = L.written;                                 // back out to the whole sheet once the note is written

  // ---- the app: the ad's tracks (F4), else the film's s3 / s4 on this clock (a scaffold) ----
  const GREET = ADS.track('greet', { film: 's3', map: [
    [T.paint, 112.746], [M('talk3'), 113.406], [M('talk3_up'), 115.216], [M('bubble3'), 115.316], [T.reply, 116.046], [VE(4), 117.146]] });
  const ASK = ADS.track('ask', { film: 's3', map: [
    [T.ask, 117.146], [M('talk5'), 117.546], [M('talk5_up'), 121.996], [M('bubble5'), 122.096], [M('ask_live'), 122.446], [T.walk, 123.526]] });
  const UNLOCK = ADS.track('unlock', { film: 's4', map: [
    [T.unlock, 131.616], [M('talk7'), 132.116], [M('talk7_up'), 135.016], [M('bubble7'), 135.116], [V(8), 135.946], [M('unlock_card'), 136.946],
    [T.push2, 138.27], [T.key - .3, 143.486], [T.key, 143.786], [T.world, 144.336], [T.close, 162.516], [T.poClick, 164.116], [E, 166.016]] });
  const has = (tr, n) => { const F = tr.film ? tr.film.frames : tr.frames; return (F || []).some(f => f.boxes && f.boxes[n]); };
  const BELL = 'app:' + (has(ASK, 'bell') ? 'bell' : 'live'), BELL2 = 'app:' + (has(UNLOCK, 'bell') ? 'bell' : 'live');
  const RECEIPT = 'app:' + (has(UNLOCK, 'receipt') ? 'receipt' : 'say');

  // ---- the desk's clock: 08:52 through the greeting; time passes across each world (rule 13): 08:53 for the
  // question, 08:55 for the key (the app stamps "Key given 08:55"), 08:56 when the order lands (PO #3, 08:56) ----
  const CK = [[S, ADS.clock('08:52:04', T.push)], [T.ask, ADS.clock('08:53:05', T.ask)], [T.unlock, ADS.clock('08:55:02', T.unlock)], [T.close, ADS.clock('08:56:02', T.close)]];
  const clock = t => { let c = CK[0][1]; for (const [a, f] of CK) if (t >= a) c = f; return c(t); };

  let run, D, Pm, sheet = null, CAMS = {};
  Scene({
    id: 'a2', start: S, end: E, fadeIn: 0,
    build(root) {
      // ONE pointer: Martin's hand. It rests on Theo's jobs table; to the pinned bell, the click ON greet_click; to
      // "Hold to talk" as the capture hovers it; held for each of his lines on the clock's talk beats; rests there
      Pm = pointer('shop', { rest: [S, 452, 540] });
      const op = winOpen(T.click, { mode: 'slot', lag: T.win - T.click, blank: T.paint - T.win - .25 });
      const ht = ADS.hoverT(GREET, 'talk', M('talk3'));
      const appAt = (x, y) => t => { const a = D.appAt(t), c = (a && a.track && a.track.css) || [460, 578]; return [CLIENT[0] + x * CLIENT[2] / c[0], CLIENT[1] + y * CLIENT[3] / c[1]]; };
      // the hesitation: he sets off for "Give him the key" (unlock_hover), comes to rest on it a little off its middle
      // as it lights (the capture hovers it from unlock_hover + 0.7), waits there through "Go right ahead.", then
      // creeps to its middle and clicks ON unlock_click
      Pm.click(T.click, 'bell', { d: T.click - .15 - T.hand, name: 'the pinned bell' }).busy(...op.busy)
        .to(ht, 'app:talk', { name: 'Hold to talk' })
        .talk(3)                                            // "Barnaby, is it?" ("Right." is to himself)
        .talk(5)                                            // "Can you tell me what's due tomorrow..."
        .talk(7)                                            // "Alright, order ten from Madison, then."
        .to(T.hover + .7, 'app:primary', { d: .7, pick: [.36, .64], name: 'Give him the key (hovered)' })
        .click(T.key, 'app:primary', { d: .6, name: 'Give him the key' })
        // he lets go of it: the hand drifts up off the button and rests over the thread (right of the card's short
        // lines: clear of text and of both buttons with the key given, with the order card docked and once it has eased
        // down; nothing under it lights) through the order card's scroll, then reaches for "Yes, order them" on
        // unlock_order_hand
        .to(T.world + .55, appAt(400, 340), { d: .7, name: 'off the button, over the thread' })
        .to(T.oHover, 'app:primary', { d: .6, name: 'Order them' })
        .click(T.oClick, 'app:primary', { name: 'Order them' })
        .click(T.poClick, 'nav:po', { d: .6, name: 'Purchase Orders' });

      D = desk({ pointer: Pm, app: [[S, null], [op.paint, GREET], [T.ask, ASK], [T.unlock, UNLOCK]],
        state: t => {
          const s = Object.assign({ preset: 'mon-desktop' }, clock(t), op.state(t)), a = T.po + .3;
          if (t >= T.poClick) s.focus = 'browser';
          if (t >= T.po) Object.assign(s, { page: 'po', loading: t < a ? +lerp(.2, 1, (t - T.po) / .3).toFixed(4) : 0,
            po: +easeOutCubic(clamp((t - a) / .45)).toFixed(4), poHl: +clamp((t - a) / .3).toFixed(4) });
          return s;
        } });

      // ---- Martin's sheet: three visits ----
      const PR = () => sheet.COMP.presets;
      // the title: first sight (row 1: Theo's first drawing, 6 of 23), the band at 08:52; Barnaby at the job board,
      // where his walk will start
      const titleSheet = () => ({ clock: '08:52', upto: 0, focus: null, bell: PR().monday.bell, walk: { k: .002 } });
      // Ask: the walk from the job board (08:53) to drawer 1 (08:54), arriving as the pads note pins; his step's caption
      // in the app's words at each end, none while he walks (the film's s3, unchanged)
      const w0 = T.walk + .85, w1 = T.pads - .1;
      const askSheet = t => {
        const u = easeInOutSine(clamp((t - w0) / (w1 - w0))), at = t >= w1, roll = clamp((t - (w1 - .3)) / .3), kD = PR().pads.walk.k;
        const s = { clock: roll <= 0 ? '08:53' : roll >= 1 ? '08:54' : ['08:53', '08:54', +roll.toFixed(4)], upto: 0,
          focus: at ? 'office' : 'workshop', bell: 'walk', walk: { k: at ? kD : Math.max(.002, kD * u) }, pads: +clamp((t - T.pads) / .55).toFixed(4) };
        const ck = at ? clamp((t - w1) / .3) : 1 - clamp((t - w0) / .25);
        if (ck > 0) {
          s.caption = at ? PR().pads.caption : PR().monday.caption;
          if (at && PR().pads.captionSide) s.captionSide = PR().pads.captionSide;
          if (!at) s.captionSide = 'l';
          if (ck < 1) s.captionK = +ck.toFixed(4);
        }
        return s;
      };
      // Unlock: the key turns at the back door; rule 19 for row 1 by the comp's own hand, each part LINEAR in time over
      // its marks; filed, the counts tick 6 -> 7 of 23
      const lin = (t, a, b) => +clamp((t - a) / (b - a)).toFixed(4);
      const unlockSheet = t => {
        const kt = PR().keyTurn, filed = t >= L.filed;
        const s = { clock: '08:55', upto: filed ? 1 : 0, focus: kt.focus, bell: kt.bell, walk: kt.walk,
          keys: { back: { turn: +easeInOutCubic(clamp((t - T.turn) / .4)).toFixed(4) } } };
        if (!filed) {
          s.pending = { row: 1, yes: 1 };                   // asked and answered (the click)
          if (t >= T.turn) s.moment = 'synUnlock';
          if (t >= L.pen) s.landing = { row: 1, pen: lin(t, L.pen, L.cloud), cloud: lin(t, L.cloud, L.note), note: lin(t, L.note, L.written), file: lin(t, L.file, L.filed) };
        }
        const cap = 1 - clamp((t - L.stamp) / .35);       // "Fitting the new key" until it's drawn
        if (cap > 0) { s.caption = kt.caption; if (kt.captionSide) s.captionSide = kt.captionSide; if (cap < 1) s.captionK = +cap.toFixed(4); }
        return s;
      };
      // rule 19's two moves: into the back half with the cloud (rev_b_push), held while the note is written; back out to
      // the whole sheet once it is, so the band's row is in frame as the note files into it
      const into = camMove(L.push, WIDE, BACK, { on: 'plan' }), back = camMove(OUT, BACK, WIDE, { on: 'plan' });
      // the mug: x_mug_dawn from the night's end to Monday's light in the shot's second (the timelapse swell)
      const mugClock = t => lerp(21, 100, clamp((t - S) / (T.desk - S)));   // (frames 1-22 are the same held dark)
      // the screen cameras that need the measured page (ready()): the push to the card and the move out to the whole
      const cam = name => (t, it) => (CAMS[name] ? CAMS[name](t, it) : D.frame('work', t));

      run = seq(root, [
        // 2.1 the mug, Monday's light coming up on it; 2.2 the Monday desk (its glass: this desk)
        { src: 'world/x_mug_night.png', at: S, bl: { id: 'x_mug_dawn' }, blClock: mugClock },
        { src: 'world/04_medium_monday.png', at: T.desk, cam: hold(960, 600, 1.12) },
        // 3 the push through the glass onto the whole desktop; the bell, the open; as the app paints, ONE move to the
        // working frame, settled before he speaks
        { src: 'live/shop', at: T.push, pin: { d: .8 }, cam: D.move(T.paint, 'whole', 'work', { d: 1.0 }) },
        // 4 the title: his world out of the reply, the title over it, back into the reply
        { src: 'comp/martin-sheet', at: T.title, open: { from: 'app:say', d: .7 }, close: { into: 'app:say', d: .6 }, state: titleSheet, cam: WIDE },
        // 5 Ask: the working frame we left; his world out of the live line's bell, the walk, the reframe on "Anika's"
        { src: 'live/shop', at: T.ask, cam: D.cam('work') },
        { src: 'comp/martin-sheet', at: T.walk, open: { from: BELL, d: .7 }, close: { into: 'app:say', d: .6 }, state: askSheet,
          cam: camMove(T.pads - .3, WIDE, BACK_OFFICE, { on: 'plan' }) },
        // 6 Unlock: back into the answer, the working frame; ONE push to the card on "Shall"
        { src: 'live/shop', at: T.unlock, cam: cam('push') },
        { src: 'comp/martin-sheet', at: T.world, open: { from: BELL2, d: .6 }, close: { into: RECEIPT, d: .6 }, state: unlockSheet,
          cam: t => (t < OUT ? into(t) : back(t)) },
        // the framing we left; ONE move out to the whole screen as the order card arrives; its click; Purchase Orders
        { src: 'live/shop', at: T.close, cam: cam('out') },
      ], E, { scene: 2, desk: D });

      // ---- the title over the sheet (screen space, above the shots): title_card to the world's close, the comp's
      // 3.2 s played in that time (1.34x: its in and out quicker, the type whole for about a second) ----
      const TITLE = ADS.overlay(ADS.ROOT + 'look/title.html', 20, root), TD = 3.2, TZ = T.ask - .02;
      this.title = t => TITLE.render(t >= T.card && t < TZ ? { t: +((t - T.card) * TD / (TZ - T.card)).toFixed(4), dur: TD, tone: 'light' } : null);

      // ---- the captions (lines 2-9): over a desk shot, in the frame left of his window, clear of it; on a room or a
      // world, centred low ----
      const deskAt = t => run.list.find(x => x.src === 'live/shop' && t >= (x.showAt != null ? x.showAt : x.at) - 1e-6 && t < x.end && !(x.next && x.next.open && t >= x.next.at)) || null;
      // on the plan (Barnaby's answer, line 6): right of centre, clear of his own caption at the job board and the walk;
      // its first page comes up once the circle has opened past the plate (0.12 s after his first word, not before:
      // the plate never sits on the window while his world opens out of it)
      ADS.captions(S, E, (cue, line) => (+cue.line === 6 ? Object.assign({ zone: 'low', cx: 1180, maxW: 1060 }, line.a < T.walk + .5 ? { lead: -.12 } : {})
        : ADS.placeLeft(D, deskAt, cue, line)));
      this.D = D; this.P = Pm; this.GREET = GREET; this.ASK = ASK; this.UNLOCK = UNLOCK; this.deskAt = deskAt;
    },
    ready() {
      sheet = run.list.find(it => it.src === 'comp/martin-sheet').s.win();
      const cams = sheet.COMP.cams;
      if (String(cams.wide) !== String(WIDE) || String(cams.backOffice) !== '800,652,1.45')
        window.__errors.push(`[a2] martin-sheet COMP.cams changed: wide ${cams.wide}, backOffice ${cams.backOffice} (BACK_OFFICE is derived from it)`);
      // the card framing: centred on the key card as it shows above the composer, s=1.4, kept in the desktop
      const k = D.scale(), css = UNLOCK.css || [460, 578], sx = CLIENT[2] / css[0], sy = CLIENT[3] / css[1];
      const cb = UNLOCK.box('card', T.push2), col = UNLOCK.box('column', T.push2);
      const y1 = cb && col ? Math.min(cb.y + cb.h, col.y + col.h) : cb ? cb.y + cb.h : 0;
      const on = cb ? [(CLIENT[0] + (cb.x + cb.w / 2) * sx) * k, (CLIENT[1] + (cb.y + y1) / 2 * sy) * k] : 'app:card';
      const CARD = D.frame('card', T.push2, { on, s: CARD_S });
      CAMS.push = D.move(T.push2, 'work', CARD, { d: 1.2 });
      CAMS.out = D.move(T.order, CARD, 'whole');          // the card fills the window's height once it has glided up
      CAMS.card = CARD;
      // the clock's landing agrees with the comp's hand: the stamp's thump (rev_b) where the comp lands it in the note
      const nat = sheet.COMP.natural && sheet.COMP.natural(), n1 = nat && (nat[1] || (nat.find && nat.find(x => x && x.row === 1)));
      if (n1 && n1.stampAt != null) {
        const at = (L.stamp - L.note) / (L.written - L.note);
        if (Math.abs(at - n1.stampAt) > .01) window.__errors.push(`[a2] the stamp mark rev_b sits at note ${at.toFixed(3)}, the comp stamps at ${n1.stampAt}`);
        for (const [p, d] of [['pen', L.cloud - L.pen], ['cloud', L.note - L.cloud], ['note', L.written - L.note], ['file', L.filed - L.file]])
          if (n1[p] && d < n1[p] / 1.6 - .01) window.__errors.push(`[a2] the landing's ${p} gets ${d.toFixed(2)} s on the clock, under its natural ${n1[p]} s / 1.6 (hurried)`);
      }
      const cl = D.rect(S, 'client'), sc = D.scale();
      if (cl && (Math.abs(cl.x / sc - CLIENT[0]) > 1 || Math.abs(cl.y / sc - CLIENT[1]) > 1)) window.__errors.push(`[a2] his client is at ${(cl.x / sc).toFixed(0)}, ${(cl.y / sc).toFixed(0)}, not ${CLIENT[0]}, ${CLIENT[1]}`);
    },
    render(t) { run.render(t); this.title(t); },
  });
})();
