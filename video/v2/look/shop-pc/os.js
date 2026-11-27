/* Shop PC: the Hartleys' 2009 Windows 7-era desktop, as components the film can animate.
 *
 *   const pc = PC.build(rootEl, { lw: 1280, lh: 720 });   // once (scene build). Logical px; scale the root yourself.
 *   pc.render(state);                                      // every frame. A pure function of `state`.
 *
 * `state` is merged over PC.DEFAULT, so every animatable property is written on every call and frames can be rendered
 * in any order (the film framework's rule). Named presets live in PC.STATES; see index.html for the URL params.
 * All artwork is original: no real logos, product names or system sounds. Depends on icons.js, wallpaper.js,
 * site.js (Theo's back office) and tabs.js (the other eight tabs).
 *
 * ================================================ STATE CONTRACT (film v4) ===========================================
 * What the film engine (video/v2/film/shots.js) sets on every frame. FIX_PLAN.md D1, D2, D6 and grammar rules 1-4, 9-10.
 * Units: LOGICAL px of a 1280x720 desktop (index.html scales it 1.5x to 1920x1080). Every key below is optional; a
 * missing key takes PC.DEFAULT, never the previous frame's value. Durations are the engine's: the page takes progress
 * values 0..1 that are LINEAR in time and applies Windows 7's easing itself.
 *
 * TIME (one source: the taskbar clock, the clock gadget and the calendar gadget all read these three)
 *   date   'YYYY-MM-DD'          time 'HH:MM'          secs 0..59 (the gadget's second hand)
 *   PC.tick('08:51:58', dt) -> {time, secs}             a running clock: base + dt film seconds, minutes roll over
 *   Canon (D6, CONTINUITY.md): Thu 19 Nov 21:47 (scene 2; may roll to 21:48 after "Noted."); Mon 23 Nov 08:52 open,
 *   08:55 key, 08:56 the order lands (PO #3 created 08:56); 14:20 scene 5; 16:14 the workload question and the click
 *   on "Reports (coming soon!!)"; 16:16 the click on "Yes, add it" and the Reports page; 16:21 the reassign; Tue 24 Nov
 *   08:34.
 *
 * BARNABY'S WINDOW (one window; it stays where it is until someone moves or closes it on screen)
 *   barnaby     'off' | 'max' | 'slot'        'off' = not running. ('frame' is read as 'slot', for the v3 scenes.)
 *               max:  window 0,0 1280x680, no borders, 23 px title bar; CLIENT 0,23 1280x657 (Thursday, D1).
 *               slot: window 790,30 476x616, 8 px borders, 30 px title bar; CLIENT 798,60 460x578 (from Monday, D2).
 *               The slot is the same size at lh=800 (only max grows: client 1280x737 there).
 *   barnabyK    0..1 the open (1 = open; default 1). Windows 7's open: scale .92 -> 1 about the window's own centre
 *               and fade in, over 0.25 s (k = (t - t0) / .25). Run it 1 -> 0 for the close. While barnaby != 'off'
 *               the taskbar button is "running" even at k = 0 (the click lands, the button takes its running frame,
 *               the busy-ring cursor, then the window grows).
 *   barnabyMax  0..1 the restore-down morph (D1's handover): 1 = the max rect, 0 = the slot rect. Default: 1 for 'max',
 *               0 for 'slot'. To restore: barnaby 'slot', barnabyMax 1 -> 0 over 0.25 s (k linear; eased here). The
 *               title bar, borders, corners and the restore/maximise glyph morph with it; the client image stretches.
 *   theme       'dark' | 'light'  the client's blank ground before the app paints (the app's --ground: #1F1E1C /
 *               #F6F4EE). Theo dark on Thursday until the handover; Martin and Priya light.
 *   appSrc      URL (absolute, or relative to look/shop-pc/index.html) of the app frame drawn in the client, stretched
 *               to the client rect (capture at the client's size: 460x578 CSS for the slot at DSF 3, 1280x657 for max).
 *               null = the blank client (the ~0.3 s before the app paints, rule 3). pc.pending() resolves when it is
 *               decoded: await it before taking the frame. (The v3 film's `app` filename + pcApp() still work; they
 *               draw over this.)
 *   bellPinned  the bell pinned to the taskbar: shown when Barnaby isn't running. false on Thursday until he opens it;
 *               true from then on (pinned or not looks the same while it runs).
 *   barnabyTray the tray mark: null = shown while Barnaby runs; true/false forces it.
 *   barnabyIcon the "Barnaby" desktop shortcut (column 2, beside Shop System): default true (installed before scene 1).
 *
 * POINTER, HOVER, PRESS, FOCUS (rule 10: one cursor, this machine's own, drawn here so it scales with the camera)
 *   cursor  {x, y, busy?, kind?}   the arrow's hot spot. busy: the ring's angle in degrees (the "working in
 *           background" arrow; PC.busyAngle(t) spins it at Windows' rate). kind: 'arrow' | 'hand'; default 'hand' while
 *           hover is a link (nav:*), else 'arrow'. cursor: null hides it: only when it is off the frame.
 *   hover   a target id, or null.   press   a target id, or null (button down, 0.12 s; hover stays set under it).
 *           Targets: 'tb:bell' (taskbar button: pinned, hover, pressed, running, active), 'icon:barnaby', 'icon:shop'...
 *           (desktop icons), 'nav:jobs' 'nav:customers' 'nav:parts' 'nav:po' 'nav:mechanics' 'nav:invoices'
 *           'nav:reports' (Theo's nav links; 'nav:reports' is the "Reports (coming soon!!)" tab), 'caps:min' 'caps:max'
 *           (maximise, or restore down when max) 'caps:close' (Barnaby's window).
 *   sel     the selected desktop icon id ('barnaby' after the double-click's first click).
 *   focus   'barnaby' | 'browser' | 'desktop' | null. null = the top open window (Barnaby, else the browser, else
 *           the desktop). The focused window has the active frame and taskbar button; a selected desktop icon goes
 *           grey when the desktop loses focus.
 *
 * THEO'S PAGE (the Back Office tab; unchanged keys)
 *   browser true, tabs ['shop'], page 'jobs' | 'po' | 'reports' | 'parts' | 'mechanics', reports 'soon' | 'built',
 *   po 0..1 + poHl 0..1 (PO #3 sliding in), handedBack 0..4 (scene 5), reassign 0..1 (4471/4472 Dev -> Priya), scroll,
 *   loading 0..1 (status bar after a nav click), marquee. The day's Jobs page follows `date` (Thu, Mon, Tue).
 *   Theo's pages per moment: Jobs (08:52), Purchase Orders (08:56), Reports coming soon (16:14), Reports Workload
 *   (16:16), Jobs after the reassign (16:21), Tuesday's Jobs (08:34): see the v4 presets below.
 *
 * BOXES (to aim the cursor and open worlds from)   pc.boxes() -> { id: {x, y, w, h, cx, cy} } in logical px,
 *   measured from the last render(). Multiply by your root scale (1.5 at 1920x1080). Ids: 'tb:bell', 'tb:web',
 *   'tray:bell', 'clock', 'icon:<id>' (incl. 'icon:barnaby'), 'nav:<page>', 'win:barnaby' (frame), 'win:barnaby:title',
 *   'win:barnaby:client', 'win:barnaby:icon' (the 16 px bell), 'caps:min', 'caps:max', 'caps:close', 'win:browser',
 *   'win:browser:page' (the page viewport), 'row:po3' (the new order's row), 'row:<job #>' (Monday's Jobs rows).
 *   Barnaby's window boxes are its resting rect (not scaled by an open in progress). PC.geom.max / PC.geom.slot give
 *   the same rects without a render.
 *
 * PRESETS (v4, one per desktop moment the film uses; pc.preset(name, overrides))
 *   thu-desktop, thu-open, thu-empty, thu-connected, thu-flip, thu-restore, thu-slot, thu-close, thu-closed,
 *   mon-desktop, mon-bell-hover, mon-open, mon-side, mon-po-press, mon-po, mon-afternoon, mon-afternoon-empty,
 *   dusk-jobs, dusk-soon-press, dusk-soon, dusk-workload, dusk-jobs-after, tue-morning. The v3 names still work
 *   (shop-po and shop-reports-soon moved to 08:56 and 16:14; barnaby and barnaby-frame are the slot window).
 * ===================================================================================================================== */
(function (G) {
  'use strict';
  const I = G.ICONS, ICO = I.ICO, FAV = I.FAV;

  function h(tag, cls, html, parent) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* ------------------------------------------------------------------ the nine tabs ------------------------------ */
  // id, tab title, favicon, address, security zone. Order = the script's order.
  const TABS = [
    { id: 'shop', title: 'Back Office v2.3', fav: () => FAV.shop(16), url: ['http://localhost:8101', '/jobs'], zone: 'intranet' },
    { id: 'supplier', title: 'Supplier portal', fav: () => FAV.supplier(16), url: ['http://trade.northgatecycle.co.uk', '/account/order.aspx?cat=brakes'], zone: 'internet' },
    { id: 'sms', title: 'SMS box', fav: () => FAV.sms(16), url: ['http://www.smsbox-uk.net', '/send.php'], zone: 'internet' },
    { id: 'xls', title: 'workload.xls', fav: () => FAV.xls(16), url: ['file:///C:/Users/Shop/Desktop/', 'workload.xls'], zone: 'computer' },
    { id: 'parts', title: 'Parts list', fav: () => FAV.parts(16), url: ['http://localhost', '/theo/partslist.htm'], zone: 'intranet' },
    { id: 'invoices', title: 'Invoices', fav: () => FAV.invoices(16), url: ['https://www.ledgerbook-online.co.uk', '/sales/invoices?status=unpaid'], zone: 'internet' },
    { id: 'email', title: 'Email', fav: () => FAV.mail(16), url: ['http://webmail.spokesandsprockets.co.uk', '/inbox'], zone: 'internet' },
    { id: 'bank', title: 'Bank', fav: () => FAV.bank(16), url: ['https://business.harbourcounty.co.uk', '/online/timeout'], zone: 'internet', ev: 'Harbour & County Bank plc [GB]' },
    { id: 'cal', title: 'Calendar', fav: () => FAV.cal(16), url: ['http://webmail.spokesandsprockets.co.uk', '/calendar/week'], zone: 'internet' },
  ];
  const SITE_URL = { jobs: '/jobs', customers: '/customers', parts: '/parts', po: '/purchase-orders', mechanics: '/mechanics', invoices: '/invoices', reports: '/reports' };

  /* ------------------------------------------------------------------ defaults and presets ----------------------- */
  const DEFAULT = {
    // time (the taskbar clock, the clock and calendar gadgets)
    date: '2026-11-23', time: '08:52',
    secs: 0,                 // second hand of the clock gadget
    // gadgets: 0..1. The dial needles read these directly, so tween them for the "needle climbs" beat.
    ram: .31, cpu: .06,
    // desktop
    sel: null,               // id of a selected desktop icon
    start: 0,                // Start menu: 0 = closed, 1 = open (in between = the Win7 fade-and-rise)
    startHot: 'shop',        // highlighted Start menu row
    orbGlow: null,           // null = follows `start`; else 0..1 hover glow on the orb
    // the browser
    browser: false,          // window visible
    max: false,              // maximised (covers the gadgets)
    tabs: [],                // open tab ids, in order, e.g. ['shop', 'supplier', ...]
    tabIn: 1,                // 0..1 growth of the LAST tab in `tabs` (a tab opening)
    active: null,            // active tab id (defaults to the last one)
    notresp: false,          // "(Not Responding)" title + whitened page
    page: 'jobs',            // Theo's page in the Back Office tab: jobs | po | reports | parts | mechanics
    reports: 'soon',         // 'soon' = "Reports (coming soon!!)", 'built' = "Reports" (Barnaby's workload report)
    po: 0,                   // 0..1 the new purchase order row (#3) sliding in; 1 = in place
    poHl: 0,                 // 0..1 yellow "just appeared" highlight on that row
    reassign: 0,             // 0..1 Dev -> Priya on jobs 4471 and 4472 (0 = Dev, >= .5 = Priya, highlight peaks at .5)
    handedBack: 0,           // 0..4 Monday afternoon's hand-backs marked ready, in order: Sofia 4475, Kwame 4490, Jana 4488,
                             // Tom 4481 (scene 5); Theo's counters follow (Ready to collect 4 -> 8)
    scroll: 0,               // page scroll (logical px) of the active tab
    marquee: 0,              // Theo's marquee offset (px); tween it for movement
    loading: 0,              // 0..1 status-bar progress (0 = "Done")
    // overlays
    balloon: false,          // "low on memory" tray balloon
    dim: 0,                  // 0..1 screen dimming (the PC going to sleep at the end)
    glass: false,            // window frames: false = opaque (this low-memory PC runs with Aero transparency off, so no
                             // window shows what's behind its title bar); true = v3's clear glass
    // Barnaby (see the STATE CONTRACT at the top)
    barnaby: 'off',          // 'off' | 'max' | 'slot' ('frame' = 'slot')
    barnabyK: 1,             // 0..1 the Windows 7 open (scale .92 -> 1 and fade in, about the window's centre)
    barnabyMax: null,        // 0..1 the restore-down morph, 1 = the max rect, 0 = the slot rect; null = follows `barnaby`
    theme: 'light',          // 'dark' | 'light': the client's blank ground before the app paints
    appSrc: null,            // URL of the app frame drawn in the client; null = blank
    bellPinned: false,       // the bell pinned to the taskbar (shown while Barnaby isn't running)
    barnabyTray: null,       // the tray mark: null = while Barnaby runs
    barnabyIcon: true,       // the "Barnaby" desktop shortcut, column 2 beside Shop System
    // the pointer and what it touches
    cursor: null,            // {x, y, busy: angle, kind: 'arrow' | 'hand'} in logical px; null only when off the frame
    hover: null,             // target id ('tb:bell', 'icon:barnaby', 'nav:po', 'caps:max'...) or null
    press: null,             // target id with the button down, or null
    focus: null,             // 'barnaby' | 'browser' | 'desktop'; null = the top open window
  };

  const MON = { date: '2026-11-23', time: '08:52', bellPinned: true };   // from Monday the bell is pinned (Theo pinned it)
  const NIGHT = { date: '2026-11-19', time: '21:47' };          // Theo's last week, the night before his last day
  const AFTERNOON = { handedBack: 4 };                          // Monday after scene 5: Sofia's, Kwame's, Jana's, Tom's bikes ready
  const ALL_TABS = TABS.map(t => t.id);
  const SHOP = { browser: true, tabs: ['shop'], page: 'jobs' };
  const THU = { ...NIGHT, browser: false, tabs: [], ram: .36, cpu: .07 };   // the nine tabs closed: the desktop at 21:47
  const SLOT = { barnaby: 'slot', theme: 'light' };
  const STATES = {
    'desktop': { ...MON },
    'start': { ...MON, start: 1, orbGlow: 1 },
    'tabs': { ...NIGHT, browser: true, tabs: ALL_TABS, active: 'cal', ram: .93, cpu: .71, cursor: { x: 612, y: 404 } },
    'tabs-parts': { ...NIGHT, browser: true, tabs: ALL_TABS, active: 'parts', ram: .94, cpu: .64, cursor: { x: 516, y: 84 } },
    'tabs-busy': { ...NIGHT, time: '21:49', browser: true, tabs: ALL_TABS, active: 'cal', ram: .98, cpu: 1, notresp: true, balloon: true, cursor: { x: 640, y: 360, busy: 40 } },
    'shop-jobs': { ...MON, ...SHOP, ram: .34, cpu: .09 },
    'shop-po': { ...MON, ...SHOP, time: '08:56', page: 'po', po: 1, poHl: 1, ram: .35, cpu: .12 },
    'shop-reports-soon': { ...MON, ...AFTERNOON, ...SHOP, time: '16:14', page: 'reports', reports: 'soon', ram: .34, cpu: .08 },
    'shop-reports': { ...MON, ...AFTERNOON, ...SHOP, time: '16:16', page: 'reports', reports: 'built', ram: .36, cpu: .1 },
    'shop-jobs-after': { ...MON, ...AFTERNOON, ...SHOP, time: '16:21', reports: 'built', reassign: .62, scroll: 144, ram: .35, cpu: .09 },   // scroll: the counters to Jana's 4488
    // Tue 24 Nov, 08:34, Priya's first morning (scene 7): the shop's own Tuesday Jobs page, her two wheel builds, the four
    // bikes handed back on Monday collected that evening (Ready to collect: 4)
    'shop-tuesday': { ...SHOP, date: '2026-11-24', time: '08:34', bellPinned: true, reports: 'built', scroll: 34, ram: .35, cpu: .09 },
    'barnaby': { ...MON, ...SHOP, ...SLOT, ram: .36, cpu: .1 },
    'barnaby-frame': { ...MON, ...SHOP, ...SLOT, ram: .36, cpu: .1 },

    /* ---- v4: one preset per desktop moment the film uses (FIX_PLAN D1, D2, D6). Cursor positions are where the hand
     * rests or presses in that moment; the film moves it with hand(). App frames are the film's (appSrc). ---- */
    // Thursday 21:47 (scene 2): the nine tabs closed, the desktop; the double-click on the new icon; the window opens
    // MAXIMISED and dark, the empty page, connected; after "Noted." Theo switches it to light (the app's own sun, top
    // right), restores it down into its slot, closes it: Monday finds the bell pinned, not running.
    'thu-desktop': { ...THU, secs: 31, hover: 'icon:barnaby', cursor: { x: 120, y: 125 } },
    'thu-open': { ...THU, secs: 32, sel: 'barnaby', barnaby: 'max', barnabyK: .5, theme: 'dark', ram: .41, cpu: .38, cursor: { x: 120, y: 125, busy: 150 } },
    'thu-empty': { ...THU, secs: 34, sel: 'barnaby', barnaby: 'max', theme: 'dark', ram: .44, cpu: .12, cursor: { x: 790, y: 560 } },
    'thu-connected': { ...THU, secs: 52, sel: 'barnaby', barnaby: 'max', theme: 'dark', ram: .47, cpu: .1, cursor: { x: 1010, y: 318 } },
    'thu-flip': { ...THU, time: '21:48', secs: 0, sel: 'barnaby', barnaby: 'max', theme: 'light', ram: .47, cpu: .1, cursor: { x: 1220, y: 47 } },
    'thu-restore': { ...THU, time: '21:48', secs: 1, sel: 'barnaby', barnaby: 'slot', barnabyMax: .5, theme: 'light', hover: 'caps:max', ram: .47, cpu: .2, cursor: { x: 1219, y: 10 } },
    'thu-slot': { ...THU, time: '21:48', secs: 2, sel: 'barnaby', ...SLOT, bellPinned: true, ram: .46, cpu: .1, cursor: { x: 1219, y: 10 } },
    'thu-close': { ...THU, time: '21:48', secs: 4, sel: 'barnaby', ...SLOT, bellPinned: true, hover: 'caps:close', press: 'caps:close', ram: .46, cpu: .08, cursor: { x: 1237, y: 40 } },
    'thu-closed': { ...THU, time: '21:48', secs: 5, sel: 'barnaby', bellPinned: true, ram: .37, cpu: .05, cursor: { x: 1237, y: 40 } },
    // Monday 08:52 (scenes 3-4): Theo's Jobs page, the pinned bell; one click opens his window in its slot, light; it
    // stays there all day. 08:56: the click on Theo's Purchase Orders, the order in beside Barnaby's receipt.
    'mon-desktop': { ...MON, ...SHOP, secs: 0, ram: .34, cpu: .09, cursor: { x: 452, y: 540 } },
    'mon-bell-hover': { ...MON, ...SHOP, secs: 2, ram: .34, cpu: .09, hover: 'tb:bell', cursor: { x: 337, y: 699 } },
    'mon-open': { ...MON, ...SHOP, ...SLOT, secs: 3, barnabyK: .5, ram: .4, cpu: .41, cursor: { x: 337, y: 699, busy: 210 } },
    'mon-side': { ...MON, ...SHOP, ...SLOT, secs: 6, ram: .42, cpu: .12, cursor: { x: 1228, y: 618 } },
    'mon-po-press': { ...MON, ...SHOP, ...SLOT, time: '08:56', secs: 20, focus: 'browser', hover: 'nav:po', press: 'nav:po', ram: .42, cpu: .14, cursor: { x: 300, y: 251 } },
    'mon-po': { ...MON, ...SHOP, ...SLOT, time: '08:56', secs: 21, page: 'po', po: 1, poHl: 1, focus: 'browser', hover: 'nav:po', ram: .43, cpu: .12, cursor: { x: 300, y: 251 } },
    // Monday 14:20 (scene 5) and 14:31 (the empty afternoon desk): the Jobs page as the hand-backs land; his window open
    'mon-afternoon': { ...MON, ...SHOP, ...SLOT, time: '14:20', secs: 12, ram: .41, cpu: .1, cursor: { x: 1228, y: 618 } },
    'mon-afternoon-empty': { ...MON, ...AFTERNOON, ...SHOP, ...SLOT, time: '14:31', secs: 40, ram: .41, cpu: .06, cursor: { x: 1228, y: 618 } },
    // Monday 16:14-16:21 (scene 6): the question beside the Jobs page; the click on "Reports (coming soon!!)"; the
    // Coming soon page; 16:16 the Workload report after "Yes, add it"; 16:21 the Jobs page after the reassign
    'dusk-jobs': { ...MON, ...AFTERNOON, ...SHOP, ...SLOT, time: '16:14', secs: 8, ram: .41, cpu: .08, cursor: { x: 1228, y: 618 } },
    'dusk-soon-press': { ...MON, ...AFTERNOON, ...SHOP, ...SLOT, time: '16:14', secs: 12, focus: 'browser', hover: 'nav:reports', press: 'nav:reports', ram: .41, cpu: .1, cursor: { x: 563, y: 251 } },
    'dusk-soon': { ...MON, ...AFTERNOON, ...SHOP, ...SLOT, time: '16:14', secs: 13, page: 'reports', reports: 'soon', focus: 'browser', hover: 'nav:reports', ram: .41, cpu: .09, cursor: { x: 563, y: 251 } },
    'dusk-workload': { ...MON, ...AFTERNOON, ...SHOP, ...SLOT, time: '16:16', secs: 31, page: 'reports', reports: 'built', ram: .43, cpu: .12, cursor: { x: 1180, y: 590 } },
    'dusk-jobs-after': { ...MON, ...AFTERNOON, ...SHOP, ...SLOT, time: '16:21', secs: 9, reports: 'built', reassign: .62, scroll: 144, ram: .42, cpu: .09, cursor: { x: 1180, y: 590 } },
    // Tuesday 08:34 (scene 7): Priya's first morning; Martin left his window open for her
    'tue-morning': { ...SHOP, ...SLOT, date: '2026-11-24', time: '08:34', secs: 20, bellPinned: true, reports: 'built', scroll: 34, ram: .38, cpu: .08, cursor: { x: 1228, y: 618 } },
  };

  /* ------------------------------------------------------------------ gadgets ------------------------------------ */
  // A 2009-style system meter: smoked-black capsule, chrome bezels, two needle dials (CPU small, MEMORY big, since
  // memory is the one that climbs), red zone, LCD-ish percentages, glossy highlight. Original design.
  function meterSVG() {
    const u = I.uid('mt');
    const dial = (cx, cy, r, big) => {
      const ticks = [];
      for (let i = 0; i <= (big ? 20 : 10); i++) {
        const v = i / (big ? 20 : 10), a = (-120 + 240 * v) * Math.PI / 180, major = big ? i % 2 === 0 : true;
        const r0 = r - (major ? (big ? 7 : 5.5) : 4), r1 = r - 1.8;
        ticks.push(`<line x1="${(cx + Math.sin(a) * r0).toFixed(2)}" y1="${(cy - Math.cos(a) * r0).toFixed(2)}" x2="${(cx + Math.sin(a) * r1).toFixed(2)}" y2="${(cy - Math.cos(a) * r1).toFixed(2)}" stroke="${v > .79 ? '#ff6a4a' : '#e9eef3'}" stroke-width="${major ? 1.3 : .7}"/>`);
        if (big && i % 4 === 0) {
          const rl = r - 14;
          ticks.push(`<text x="${(cx + Math.sin(a) * rl).toFixed(2)}" y="${(cy - Math.cos(a) * rl + 2.4).toFixed(2)}" text-anchor="middle" font-family="Segoe UI" font-size="6.6" font-weight="600" fill="${v > .79 ? '#ff8a6a' : '#cfd8e2'}">${Math.round(v * 100)}</text>`);
        }
      }
      // red zone arc 80..100
      const arc = (v0, v1, rr) => {
        const a0 = (-120 + 240 * v0) * Math.PI / 180, a1 = (-120 + 240 * v1) * Math.PI / 180;
        return `M${(cx + Math.sin(a0) * rr).toFixed(2)} ${(cy - Math.cos(a0) * rr).toFixed(2)} A${rr} ${rr} 0 0 1 ${(cx + Math.sin(a1) * rr).toFixed(2)} ${(cy - Math.cos(a1) * rr).toFixed(2)}`;
      };
      const rz = r - (big ? 4.6 : 3.6);
      return `
        <circle cx="${cx}" cy="${cy}" r="${r + (big ? 5.5 : 4.5)}" fill="url(#${u}chrome)" stroke="#1a1d21" stroke-width=".8"/>
        <circle cx="${cx}" cy="${cy}" r="${r + 1.2}" fill="#0b0d10" stroke="url(#${u}chromeIn)" stroke-width="1.4"/>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${u}face)"/>
        <path d="${arc(.8, 1, rz)}" stroke="#d8261b" stroke-width="${big ? 4.2 : 3}" fill="none" opacity=".9"/>
        <path d="${arc(.6, .8, rz)}" stroke="#e8a21b" stroke-width="${big ? 2 : 1.6}" fill="none" opacity=".55"/>
        ${ticks.join('')}
        <text x="${cx}" y="${cy + r * .42}" text-anchor="middle" font-family="Segoe UI" font-size="${big ? 6.4 : 5.4}" font-weight="700" letter-spacing=".9" fill="#8c99a7">${big ? 'MEMORY' : 'CPU'}</text>
        <g class="needle-${big ? 'ram' : 'cpu'}" transform="rotate(0 ${cx} ${cy})">
          <path d="M${cx - (big ? 2.1 : 1.7)} ${cy + (big ? 7 : 5)} L${cx - .55} ${cy - r + (big ? 5 : 4)} L${cx + .55} ${cy - r + (big ? 5 : 4)} L${cx + (big ? 2.1 : 1.7)} ${cy + (big ? 7 : 5)}Z" fill="url(#${u}needle)" filter="url(#${u}glow)"/>
        </g>
        <circle cx="${cx}" cy="${cy}" r="${big ? 5 : 3.8}" fill="url(#${u}cap)" stroke="#20252b" stroke-width=".6"/>
        <ellipse cx="${cx}" cy="${cy - r * .42}" rx="${r * .78}" ry="${r * .5}" fill="url(#${u}gloss)"/>`;
    };
    return `<svg width="164" height="118" viewBox="0 0 164 118" class="meter-svg"><defs>
      <linearGradient id="${u}plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b525a"/><stop offset=".48" stop-color="#1b1f24"/><stop offset=".52" stop-color="#0c0e11"/><stop offset="1" stop-color="#22272d"/></linearGradient>
      <linearGradient id="${u}chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#b9c2cc"/><stop offset=".55" stop-color="#5d6771"/><stop offset=".8" stop-color="#d7dde3"/><stop offset="1" stop-color="#8a949e"/></linearGradient>
      <linearGradient id="${u}chromeIn" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e9eef3"/><stop offset="1" stop-color="#4d5660"/></linearGradient>
      <radialGradient id="${u}face" cx=".5" cy=".62" r=".62"><stop offset="0" stop-color="#2a323b"/><stop offset=".75" stop-color="#11151a"/><stop offset="1" stop-color="#050608"/></radialGradient>
      <linearGradient id="${u}needle" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb070"/><stop offset=".4" stop-color="#ff6a1f"/><stop offset="1" stop-color="#ff3b12"/></linearGradient>
      <radialGradient id="${u}cap" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#9aa4ae"/><stop offset="1" stop-color="#3c444d"/></radialGradient>
      <linearGradient id="${u}gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="${u}lcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1a10"/><stop offset="1" stop-color="#16301d"/></linearGradient>
      <filter id="${u}glow" x="-80%" y="-20%" width="260%" height="140%"><feGaussianBlur stdDeviation=".9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
      <rect x="3" y="30" width="158" height="68" rx="34" fill="url(#${u}plate)" stroke="#05070a" stroke-width="1"/>
      <rect x="4.2" y="31.2" width="155.6" height="65.6" rx="32.8" fill="none" stroke="#c6ced6" stroke-opacity=".55" stroke-width=".8"/>
      <path d="M20 33 H140 a31 31 0 0 1 18 10 C120 40 60 40 6 48 a31 31 0 0 1 14 -15z" fill="#fff" opacity=".12"/>
      ${dial(38, 64, 24, false)}
      ${dial(110, 58, 42, true)}
      <g font-family="Consolas, 'Lucida Console', monospace" font-weight="700" text-anchor="middle">
        <rect x="22" y="94" width="32" height="12" rx="2.5" fill="url(#${u}lcd)" stroke="#5d6771" stroke-width=".7"/>
        <text class="pct-cpu" x="38" y="103.2" font-size="8.6" fill="#8dff9a">0%</text>
        <rect x="92" y="104" width="36" height="12" rx="2.5" fill="url(#${u}lcd)" stroke="#5d6771" stroke-width=".7"/>
        <text class="pct-ram" x="110" y="113.2" font-size="8.6" fill="#8dff9a">0%</text>
      </g></svg>`;
  }

  function clockSVG() {
    const u = I.uid('ck');
    let marks = '';
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2, big = i % 5 === 0, r0 = big ? 38.5 : 41.2, r1 = 43;
      marks += `<line x1="${(60 + Math.sin(a) * r0).toFixed(2)}" y1="${(60 - Math.cos(a) * r0).toFixed(2)}" x2="${(60 + Math.sin(a) * r1).toFixed(2)}" y2="${(60 - Math.cos(a) * r1).toFixed(2)}" stroke="#2b333c" stroke-width="${big ? 2 : .7}"/>`;
    }
    const nums = [12, 3, 6, 9].map((n, i) => { const a = i * Math.PI / 2; return `<text x="${(60 + Math.sin(a) * 31).toFixed(1)}" y="${(60 - Math.cos(a) * 31 + 4.6).toFixed(1)}" text-anchor="middle" font-family="Segoe UI" font-size="13" fill="#2b333c">${n}</text>`; }).join('');
    return `<svg width="124" height="124" viewBox="0 0 120 120"><defs>
      <linearGradient id="${u}rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#c3cbd4"/><stop offset=".55" stop-color="#5f6973"/><stop offset=".8" stop-color="#dfe4ea"/><stop offset="1" stop-color="#7c8792"/></linearGradient>
      <radialGradient id="${u}face" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#ffffff"/><stop offset=".8" stop-color="#eef2f6"/><stop offset="1" stop-color="#c9d2dc"/></radialGradient>
      <linearGradient id="${u}gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <circle cx="60" cy="60" r="55" fill="url(#${u}rim)" stroke="#2a3038" stroke-width="1"/>
      <circle cx="60" cy="60" r="47.5" fill="url(#${u}face)" stroke="#4a545e" stroke-width="1"/>
      ${marks}${nums}
      <g font-family="Segoe UI" font-size="6" fill="#7d8996" text-anchor="middle" letter-spacing=".6"><text x="60" y="80">QUARTZ</text></g>
      <g class="hand-h" transform="rotate(0 60 60)"><path d="M57.6 66 L59.2 33 L60.8 33 L62.4 66Z" fill="#1f262e"/></g>
      <g class="hand-m" transform="rotate(0 60 60)"><path d="M58.3 67 L59.5 19 L60.5 19 L61.7 67Z" fill="#1f262e"/></g>
      <g class="hand-s" transform="rotate(0 60 60)"><path d="M59.6 72 L59.75 17 L60.25 17 L60.4 72Z" fill="#d22a1c"/><circle cx="60" cy="68" r="2.2" fill="#d22a1c"/></g>
      <circle cx="60" cy="60" r="3.2" fill="#d22a1c" stroke="#6a0e06" stroke-width=".6"/><circle cx="60" cy="60" r="1.1" fill="#f3d0cc"/>
      <path d="M22 50 A39 39 0 0 1 98 50 C84 40 36 40 22 50Z" fill="url(#${u}gl)" opacity=".75"/></svg>`;
  }

  /* ------------------------------------------------------------------ build -------------------------------------- */
  function build(root, opts = {}) {
    const LW = opts.lw || 1280, LH = opts.lh || 720, TB = 40;
    root.classList.add('pc');
    if (opts.blur === false) root.classList.add('noblur');   // bit-exact frames: no backdrop blur behind the glass
    root.style.width = LW + 'px'; root.style.height = LH + 'px';
    const parts = {};

    // wallpaper
    h('div', 'wallpaper', G.WALLPAPER(), root);

    // desktop icons (Theo's)
    const icons = h('div', 'desk-icons', null, root);
    const DESK = [
      ['bin', 'Recycle Bin', I.bin(48)],
      ['shop', 'Shop System', I.sprocket(48) + I.shortcutBadge(48)],
      ['inv', 'INVOICES 2009', I.folder(48, { papers: 2 })],
      ['theo', 'theo stuff DO NOT DELETE', I.folder(48, { papers: 1 })],
      ['xls', 'workload.xls', I.doc(48, 'sheet')],
      ['bak', 'backup to USB.bat', I.doc(48, 'bat')],
      ['wp', 'wallpaper FINAL2.png', I.photo(48)],
    ];
    parts.icons = DESK.map(([id, label, svg]) => {
      const d = h('div', 'dicon', `<div class="img">${svg}</div><div class="lbl">${label}</div>`, icons);
      d.dataset.id = id; return d;
    });
    // Barnaby's shortcut, column 2 beside Shop System (Theo installed it on Thursday): the app's own icon + the badge
    const bIcon = h('div', 'dicon bicon', `<div class="img">${I.bellApp(48)}${I.shortcutBadge(48)}</div><div class="lbl">Barnaby</div>`, icons);
    bIcon.dataset.id = 'barnaby';
    parts.icons.push(bIcon);
    parts.bIcon = bIcon;

    // gadgets (right edge, top down, as Win7 lays them out)
    const gad = h('div', 'gadgets', null, root);
    const gMeter = h('div', 'gadget g-meter', meterSVG(), gad);
    const gClock = h('div', 'gadget g-clock', clockSVG(), gad);
    const gCal = h('div', 'gadget g-cal', `<div class="pg"><div class="hd"><span class="m"></span></div><div class="num"></div><div class="day"></div><div class="gloss"></div><div class="curl"></div></div><div class="rings"><i></i><i></i></div>`, gad);
    parts.gad = {
      ram: gMeter.querySelector('.needle-ram'), cpu: gMeter.querySelector('.needle-cpu'),
      ramT: gMeter.querySelector('.pct-ram'), cpuT: gMeter.querySelector('.pct-cpu'),
      hh: gClock.querySelector('.hand-h'), hm: gClock.querySelector('.hand-m'), hs: gClock.querySelector('.hand-s'),
      calM: gCal.querySelector('.m'), calN: gCal.querySelector('.num'), calD: gCal.querySelector('.day'),
    };

    // the browser window
    const bw = buildBrowser(root, LW, LH, TB);
    parts.browser = bw;

    // Barnaby's window: one window, maximised (Thursday) or in its slot (from Monday); always above Theo's browser
    const slotG = barnabyGeom(LW, LH, TB);
    const bwn = h('div', 'win bwin', null, root);
    bwn.innerHTML = `<div class="frame"></div>
      <div class="titlebar"><span class="ticon">${I.bellFav(16)}</span><span class="ttext">Barnaby</span><div class="caps"><i class="mn"></i><i class="mx"></i><i class="x"></i></div></div>
      <div class="client" id="barnaby-client"><div class="ground"></div><img class="app-frame" alt="" decoding="sync"></div>`;
    const q = sel => bwn.querySelector(sel);
    parts.bwin = { el: bwn, title: q('.titlebar'), ticon: q('.ticon'), caps: q('.caps'), mn: q('.caps .mn'), mx: q('.caps .mx'), x: q('.caps .x'),
      client: q('.client'), ground: q('.client .ground'), img: q('img.app-frame'), pend: Promise.resolve() };

    // Start menu
    parts.start = buildStart(root, TB);

    // taskbar
    parts.tb = buildTaskbar(root, TB);

    // tray balloon
    const bal = h('div', 'balloon', `<div class="bx">&#10005;</div><div class="bh">${ICO.warn(16)}<span>Your computer is low on memory</span></div><div class="bt">To restore enough memory for programs to work correctly, save your files and then close or restart all open programs.</div>`, root);
    Object.assign(bal.style, { right: '56px', bottom: (TB + 12) + 'px' });
    parts.balloon = bal;

    // cursor
    const cur = h('div', 'cursor', `<svg class="arrow" width="20" height="28" viewBox="0 0 20 28"><path d="M1.5 1.5 L1.5 21.5 L6.2 17 L9.4 24.8 L12.6 23.4 L9.5 15.9 L15.8 15.9Z" fill="#fff" stroke="#000" stroke-width="1.1" stroke-linejoin="round"/></svg><span class="hand">${I.handCursor()}</span><span class="busy"></span>`, root);
    parts.cursor = cur;
    parts.busy = cur.querySelector('.busy');

    // dimmer (sleep)
    parts.dim = h('div', 'dimmer', null, root);
    parts.root = root;

    const api = {
      el: root, LW, LH, TABS, STATES, DEFAULT,
      /** Barnaby's slot window in logical px (multiply by your scale; 1.5 at 1920x1080). */
      barnabySlot: slotG,
      barnabyClient: parts.bwin.client,
      render(s) { renderAll(parts, { ...DEFAULT, ...s }, LW, LH, TB); },
      preset(name, extra = {}) { return { ...DEFAULT, ...(STATES[name] || {}), ...extra }; },
      /** Resolves when the app frame of the last render() is decoded. */
      pending() { return parts.bwin.pend; },
      /** Element boxes from the last render(), logical px: { id: {x, y, w, h, cx, cy} } (see the contract). */
      boxes() { return measure(parts, root, LW); },
    };
    return api;
  }

  /* ------------------------------------------------------------------ Barnaby's window geometry ------------------ */
  /** The slot (logical px): to the right, over the gadgets, clear of Theo's nav bar. Client 460x578: the compact app. */
  function barnabyGeom(LW) {
    return { x: LW - 490, y: 30, w: 476, h: 616 };
  }
  /** The window at morph m (1 = maximised, 0 = in its slot): rect, title bar, border, corner radius, client. */
  function barnabyRect(m, LW, LH, TB) {
    const s = barnabyGeom(LW), M = { x: 0, y: 0, w: LW, h: LH - TB };
    const g = { x: lerp(s.x, M.x, m), y: lerp(s.y, M.y, m), w: lerp(s.w, M.w, m), h: lerp(s.h, M.h, m),
      t: lerp(30, 23, m), b: lerp(8, 0, m), r: lerp(7, 0, m) };
    g.client = { x: g.x + g.b, y: g.y + g.t, w: g.w - 2 * g.b, h: g.h - g.t - g.b };
    return g;
  }
  const lerp = (a, b, k) => a + (b - a) * k;
  const easeOutCubic = k => 1 - Math.pow(1 - k, 3);
  const easeInOutCubic = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  /** The rects of both resting states without a render (for 1280x720 unless given). */
  function geomAt(LW = 1280, LH = 720, TB = 40) {
    const pick = g => ({ x: g.x, y: g.y, w: g.w, h: g.h, title: { x: g.x + g.b, y: g.y, w: g.w - 2 * g.b, h: g.t }, client: g.client });
    return { max: pick(barnabyRect(1, LW, LH, TB)), slot: pick(barnabyRect(0, LW, LH, TB)) };
  }

  /** A running clock: base 'HH:MM[:SS]' + dt seconds -> {time: 'HH:MM', secs}. */
  function tick(base, dt = 0) {
    const [hh, mm, ss = 0] = String(base).split(':').map(Number);
    const t = (((hh * 3600 + mm * 60 + ss + Math.floor(dt + 1e-6)) % 86400) + 86400) % 86400;
    const p2 = n => String(n).padStart(2, '0');
    return { time: `${p2(Math.floor(t / 3600))}:${p2(Math.floor(t / 60) % 60)}`, secs: t % 60 };
  }
  /** The busy ring's angle at film time t (about one turn a second, as Windows spins it). */
  const busyAngle = t => +(((t * 360) % 360 + 360) % 360).toFixed(1);

  /** Boxes, measured in the page and mapped back to logical px; Barnaby's window measured at rest (open scale lifted). */
  function measure(P, root, LW) {
    const R = root.getBoundingClientRect(), k = R.width / LW || 1, out = {};
    const r2 = v => Math.round(v * 100) / 100;
    const put = (id, el) => {
      if (!el) return;
      const b = el.getBoundingClientRect();
      if (!b.width && !b.height) return;
      const x = (b.left - R.left) / k, y = (b.top - R.top) / k, w = b.width / k, hh = b.height / k;
      out[id] = { x: r2(x), y: r2(y), w: r2(w), h: r2(hh), cx: r2(x + w / 2), cy: r2(y + hh / 2) };
    };
    const W = P.bwin, tf = W.el.style.transform;
    W.el.style.transform = 'none';
    put('win:barnaby', W.el); put('win:barnaby:title', W.title); put('win:barnaby:client', W.client); put('win:barnaby:icon', W.ticon);
    put('caps:min', W.mn); put('caps:max', W.mx); put('caps:close', W.x);
    W.el.style.transform = tf;
    put('tb:bell', P.tb.bTb); put('tb:web', P.tb.web); put('tray:bell', P.tb.bTray); put('clock', P.tb.clock);
    P.icons.forEach(e => put('icon:' + e.dataset.id, e));
    const B = P.browser;
    put('win:browser', B.win); put('win:browser:page', B.win.querySelector('.page-host'));
    B.pages.shop.querySelectorAll('.s-nav a[data-p]').forEach(a => put('nav:' + a.dataset.p, a));
    put('row:po3', B.pages.shop.querySelector('tr.po-new'));
    B.pages.shop.querySelectorAll('.sp tr[data-job]').forEach(tr => { if (!out['row:' + tr.dataset.job]) put('row:' + tr.dataset.job, tr); });
    return out;
  }

  function browserGeom(LW, LH, TB, max) {
    if (max) return { x: 0, y: 0, w: LW, h: LH - TB };
    return { x: 8, y: 8, w: LW - 188, h: LH - TB - 14 };     // leaves the gadget column clear
  }

  function buildBrowser(root, LW, LH, TB) {
    const win = h('div', 'win browser', null, root);
    win.innerHTML = `<div class="frame"></div>
      <div class="titlebar"><span class="ticon">${I.globe(16)}</span><span class="ttext"></span><div class="caps"><i class="mn"></i><i class="mx"></i><i class="x"></i></div></div>
      <div class="navrow">
        <div class="navbtns"><span class="bk">${ICO.back(27)}</span><span class="fw">${ICO.fwd(23)}</span></div>
        <div class="addr"><span class="fav"></span><span class="ev"></span><span class="url"><span class="host"></span><span class="rest"></span></span><span class="ab compat">${compatIcon()}</span><span class="ab dd">${ICO.dropdown(7)}</span><span class="ab lock">${ICO.lock(14)}</span><span class="ab">${ICO.refresh(15)}</span><span class="ab">${ICO.stop(14)}</span></div>
        <div class="search"><span class="sfav">${ICO.mag(14)}</span><span>Web Search</span><span class="sb">${ICO.mag(14)}</span></div>
      </div>
      <div class="lightbar favbar">
        <span class="fb big">${ICO.star(16)}<span>Favourites</span></span>
        <span class="fb icon">${ICO.star(16, true)}</span>
        <span class="sep"></span>
        <span class="fb">${FAV.shop(16)}<span>Back Office</span></span>
        <span class="fb">${FAV.supplier(16)}<span>Northgate Trade</span></span>
        <span class="fb">${FAV.bank(16)}<span>Bank</span></span>
        <span class="fb">${ICO.page(16)}<span>5 day weather</span></span>
      </div>
      <div class="lightbar tabrow">
        <span class="qt"><span class="qtg">${quickTabsIcon()}</span><span class="qtd">${ICO.dropdown(7)}</span></span>
        <div class="tabs"></div>
        <div class="cmdbar">
          <span class="cmd">${ICO.home(16)}<span class="dd">${ICO.dropdown(7)}</span></span>
          <span class="cmd c-feed">${ICO.feed(16)}<span class="dd">${ICO.dropdown(7)}</span></span>
          <span class="cmd c-mail">${I.mail(16)}</span>
          <span class="cmd">${ICO.print(16)}<span class="dd">${ICO.dropdown(7)}</span></span>
          <span class="cmd c-lbl">${ICO.page(16)}<span class="lb">Page</span><span class="dd">${ICO.dropdown(7)}</span></span>
          <span class="cmd c-lbl c-safety">${ICO.shield(16)}<span class="lb">Safety</span><span class="dd">${ICO.dropdown(7)}</span></span>
          <span class="cmd c-lbl">${ICO.tools(16)}<span class="lb">Tools</span><span class="dd">${ICO.dropdown(7)}</span></span>
          <span class="cmd c-help">${ICO.help(16)}<span class="dd">${ICO.dropdown(7)}</span></span>
          <span class="cmd chev">&raquo;</span>
        </div>
      </div>
      <div class="client">
        <div class="viewport"><div class="page-host"></div><div class="vscroll"><span class="arr">${arrowGlyph(0)}</span><span class="track"><i class="thumb"></i></span><span class="arr">${arrowGlyph(180)}</span></div></div>
        <div class="statusbar"><div class="st-msg"><span class="st-ico">${ICO.page(14)}</span><span class="st-text">Done</span><span class="prog"><i></i></span></div><div class="st-zone"><span class="z-ico"></span><span class="z-text"></span></div><div class="st-zoom">${ICO.mag(12, '#3a4a5c')}<span>100%</span><span class="dd">${ICO.dropdown(7)}</span></div></div>
      </div>`;
    const tabsEl = win.querySelector('.tabs');
    const host = win.querySelector('.page-host');
    const tabs = {}, pages = {};
    TABS.forEach((t, i) => {
      const tab = h('div', 'tab', `<span class="tf">${t.fav()}</span><span class="tt">${t.title}</span><span class="tx">&#10005;</span>`, tabsEl);
      tab.dataset.id = t.id;
      tabs[t.id] = tab;
      const pg = h('div', 'page-wrap', null, host);
      pg.dataset.id = t.id;
      pg.innerHTML = t.id === 'shop' ? G.SITE.html() : G.TABPAGES[t.id]();
      pages[t.id] = pg;
    });
    const newtab = h('div', 'tab newtab', '', tabsEl);
    newtab.style.order = 99;
    return {
      win, tabs, pages, newtab,
      title: win.querySelector('.titlebar .ttext'),
      fav: win.querySelector('.addr .fav'), host: win.querySelector('.addr .host'), rest: win.querySelector('.addr .rest'),
      addr: win.querySelector('.addr'), ev: win.querySelector('.addr .ev'),
      zoneIco: win.querySelector('.z-ico'), zoneText: win.querySelector('.z-text'),
      stText: win.querySelector('.st-text'), prog: win.querySelector('.prog'), progI: win.querySelector('.prog i'),
      thumb: win.querySelector('.thumb'), cmdbar: win.querySelector('.cmdbar'), qt: win.querySelector('.qt'),
      site: G.SITE.bind(pages.shop),
    };
  }

  const compatIcon = () => `<svg width="16" height="16" viewBox="0 0 16 16"><path d="M2 3h5.2l-.9 2.2 1.4 1.6-1.1 2.5 1.1 1.8-.9 2.9H2z" fill="#eef3f9" stroke="#5a6f8a" stroke-width=".8"/><path d="M9.2 3H14v11H9.6l.8-2.6-1-1.8 1.1-2.6-1.4-1.6z" fill="#eef3f9" stroke="#5a6f8a" stroke-width=".8"/><path d="M3.5 6h2M3.5 8.5h1.6M11 6h1.6M11.2 11h1.4" stroke="#7fa0c8" stroke-width=".9"/></svg>`;
  const quickTabsIcon = () => `<svg width="16" height="16" viewBox="0 0 16 16">${[[1.5, 1.5], [8.5, 1.5], [1.5, 8.5], [8.5, 8.5]].map(([x, y]) => `<rect x="${x}" y="${y}" width="6" height="6" rx=".8" fill="#fff" stroke="#5a6f8a" stroke-width=".8"/>`).join('')}<rect x="2.5" y="2.5" width="4" height="1.4" fill="#7fa0c8"/></svg>`;
  const arrowGlyph = rot => `<svg width="9" height="9" viewBox="0 0 9 9" style="transform:rotate(${rot}deg)"><path d="M1 6.2 L4.5 2.6 L8 6.2z" fill="#3a3a3a"/></svg>`;

  function buildStart(root, TB) {
    const m = h('div', 'startmenu', null, root);
    m.style.bottom = TB + 'px';
    const L = [
      ['web', I.globe(32), 'Internet', 'Web browser', true],
      ['mail', I.mail(32), 'E-mail', 'Webmail', false],
      'sep',
      ['shop', I.sprocket(32), 'Shop System', 'Back Office v2.3', true],
      ['sheet', I.sheetApp(32), 'Spreadsheet 2007', null, true],
      ['sol', I.cards(32), 'Solitaire', null, false],
      ['pic', I.palette(32), 'Picture Studio 7', null, true],
      ['calc', I.calc(32), 'Calculator', null, false],
      ['disc', I.disc(32), 'Disc Burner', null, true],
      ['bak', I.doc(32, 'bat'), 'backup to USB', null, false],
      ['media', I.media(32), 'Media Player', null, true],
    ];
    const left = L.map(r => {
      if (r === 'sep') return '<div class="sm-sep"></div>';
      const [id, ic, lb, , jl] = r;
      return `<div class="sm-item" data-id="${id}"><span class="ic">${ic}</span><span class="lb">${lb}</span>${jl ? `<span class="jl">${ICO.arrowR(8)}</span>` : ''}</div>`;
    }).join('');
    const R = ['Shop', 'Documents', 'Pictures', 'Music', 'gap', 'Games', 'Computer', 'gap', 'Control Panel', 'Devices and Printers', 'Default Programs', 'Help and Support'];
    let right = '', gap = false;
    for (const r of R) { if (r === 'gap') { gap = true; continue; } right += `<div class="sm-r${gap ? ' gap' : ''}${r === 'Shop' ? ' user' : ''}">${r}</div>`; gap = false; }
    m.innerHTML = `<div class="frame glass"></div>
      <div class="sm-left"><div class="sm-list">${left}</div>
        <div class="sm-all"><span class="arr">${ICO.arrowR(8)}</span><span>All Programs</span></div></div>
      <div class="sm-search"><span>Search programs and files</span>${ICO.mag(14, '#6d7a89')}</div>
      <div class="sm-right">${right}</div>
      <div class="sm-user">${I.bikeTile(48)}</div>
      <div class="sm-shut"><span class="b">Shut down</span><span class="a">${ICO.arrowR(8, '#fff')}</span></div>`;
    return { el: m, items: [...m.querySelectorAll('.sm-item')] };
  }

  function buildTaskbar(root, TB) {
    const tb = h('div', 'taskbar', null, root);
    tb.style.height = TB + 'px';
    tb.innerHTML = `<div class="orb"><div class="ball">${orbSprocket()}</div></div>
      <div class="tb-apps">
        <div class="tb-btn" data-id="web" style="--glow:rgba(90,170,255,.75)">${I.globe(30)}</div>
        <div class="tb-btn" data-id="files" style="--glow:rgba(250,210,110,.7)">${I.folder(32, { papers: 1 })}</div>
        <div class="tb-btn" data-id="media" style="--glow:rgba(255,160,60,.7)">${I.media(30)}</div>
        <div class="tb-btn" data-id="sheet" style="--glow:rgba(110,210,120,.7)">${I.sheetApp(30)}</div>
        <div class="tb-btn barnaby-tb" data-id="barnaby" style="--glow:rgba(240,186,84,.78);--hot:rgba(255,206,110,.62)">${I.bellApp(30, { art: 22.5 })}</div>
      </div>
      <div class="tray">
        <span class="ti up">${ICO.upArrow(14)}</span>
        <span class="ti barnaby-tray">${I.bellFav(16)}</span>
        <span class="ti">${I.sprocket(16, { teeth: 12 })}</span>
        <span class="ti">${ICO.shield(15)}</span>
        <span class="ti">${ICO.net(16)}</span>
        <span class="ti">${ICO.speaker(16)}</span>
        <div class="clock"><span class="t"></span><span class="d"></span></div>
        <div class="showdesk"></div>
      </div>`;
    return { el: tb, orb: tb.querySelector('.orb'), web: tb.querySelector('[data-id="web"]'), bTb: tb.querySelector('.barnaby-tb'),
      bTray: tb.querySelector('.barnaby-tray'), clock: tb.querySelector('.clock'), t: tb.querySelector('.clock .t'), d: tb.querySelector('.clock .d') };
  }

  /** The Start orb's glyph: a white sprocket, so the orb is the shop's own and not anyone's flag. */
  function orbSprocket() {
    // a chainring, not a settings cog: many fine teeth, a thin ring, five spider arms to a hub
    const ring = I.gearPath(12, 12, 22, 9.5, 11.2, .4, .56) + ' ' + I.circ(12, 12, 7.6);
    const arms = I.spider(12, 12, 5, 3.6, 7.6, 1.9);
    return `<svg width="24" height="24" viewBox="0 0 24 24"><path d="${ring}" fill="#fff" fill-rule="evenodd"/><path d="${arms}" fill="#fff"/>
      <circle cx="12" cy="12" r="3.1" fill="#fff"/><circle cx="12" cy="12" r="1.2" fill="#2a8fd8"/></svg>`;
  }

  /* ------------------------------------------------------------------ render ------------------------------------- */
  function renderAll(P, s, LW, LH, TB) {
    const d = new Date(s.date + 'T12:00:00');
    const [hh, mm] = s.time.split(':').map(Number);
    // taskbar clock (UK)
    P.tb.t.textContent = s.time;
    P.tb.d.textContent = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    // clock gadget
    const mins = hh * 60 + mm + (s.secs || 0) / 60;
    P.gad.hh.setAttribute('transform', `rotate(${((mins / 60) % 12) * 30} 60 60)`);
    P.gad.hm.setAttribute('transform', `rotate(${(mins % 60) * 6} 60 60)`);
    P.gad.hs.setAttribute('transform', `rotate(${(s.secs || 0) * 6} 60 60)`);
    // calendar gadget
    P.gad.calM.textContent = MONTHS[d.getMonth()];
    P.gad.calN.textContent = d.getDate();
    P.gad.calD.textContent = DAYS[d.getDay()];
    // meter
    const ram = clamp(s.ram), cpu = clamp(s.cpu);
    P.gad.ram.setAttribute('transform', `rotate(${-120 + 240 * ram} 110 58)`);
    P.gad.cpu.setAttribute('transform', `rotate(${-120 + 240 * cpu} 38 64)`);
    P.gad.ramT.textContent = Math.round(ram * 100) + '%';
    P.gad.cpuT.textContent = Math.round(cpu * 100) + '%';
    P.gad.ramT.setAttribute('fill', ram > .795 ? '#ff7a5a' : '#8dff9a');
    P.gad.cpuT.setAttribute('fill', cpu > .795 ? '#ff7a5a' : '#8dff9a');

    P.root.classList.toggle('glassy', !!s.glass);
    const hot = id => s.hover === id, down = id => s.press === id;

    // who has focus: the top open window unless the state says
    const mode = s.barnaby === 'slot' || s.barnaby === 'frame' ? 'slot' : s.barnaby === 'max' ? 'max' : 'off';
    const run = mode !== 'off';
    const K = run ? clamp(s.barnabyK == null ? 1 : +s.barnabyK) : 0;
    const B = P.browser, open = s.browser && s.tabs.length > 0;
    let focus = s.focus || (run && K >= .5 ? 'barnaby' : open ? 'browser' : 'desktop');
    if (s.start > .5) focus = 'start';

    // desktop icons: hover, selection (grey once the desktop loses focus), the press
    P.bIcon.style.display = s.barnabyIcon ? '' : 'none';
    P.icons.forEach(e => {
      const id = 'icon:' + e.dataset.id, sel = e.dataset.id === s.sel || down(id);
      e.classList.toggle('sel', sel);
      e.classList.toggle('hot', hot(id));
      e.classList.toggle('down', down(id));
      e.classList.toggle('lost', sel && focus !== 'desktop');
    });

    // browser
    B.win.style.display = open ? '' : 'none';
    if (open) renderBrowser(B, s, LW, LH, TB);
    B.win.classList.toggle('inactive', focus !== 'browser');
    P.tb.web.classList.toggle('run', open);
    P.tb.web.classList.toggle('active', open && focus === 'browser');
    P.tb.web.classList.toggle('stack', open && s.tabs.length > 1);

    // Barnaby: the taskbar button (pinned, hover, pressed, running, active), the tray, the window
    const tb = P.tb.bTb;
    tb.style.display = run || s.bellPinned ? '' : 'none';
    tb.classList.toggle('run', run);
    tb.classList.toggle('active', run && focus === 'barnaby');
    tb.classList.toggle('hot', hot('tb:bell'));
    tb.classList.toggle('down', down('tb:bell'));
    P.tb.bTray.style.display = (s.barnabyTray == null ? run : s.barnabyTray) ? '' : 'none';
    const W = P.bwin;
    W.el.style.display = run && K > 0 ? '' : 'none';
    if (run) {
      const mRaw = s.barnabyMax == null ? (mode === 'max' ? 1 : 0) : clamp(+s.barnabyMax);
      renderBarnaby(W, s, easeInOutCubic(mRaw), K, focus === 'barnaby', hot, down, LW, LH, TB);
    }

    // Start menu: Win7 fades it in while it rises a few px
    const st = clamp(s.start);
    P.start.el.style.display = st > 0 ? '' : 'none';
    P.start.el.style.opacity = st;
    P.start.el.style.transform = `translateY(${(1 - st) * 8}px)`;
    P.start.items.forEach(e => e.classList.toggle('hot', st > 0 && e.dataset.id === s.startHot));
    const glow = s.orbGlow == null ? st : s.orbGlow;
    P.tb.orb.style.setProperty('--glow', clamp(glow));

    // balloon, cursor, dim
    P.balloon.style.display = s.balloon ? '' : 'none';
    if (s.cursor) {
      const c = s.cursor, busy = c.busy !== undefined && c.busy !== null && c.busy !== false;
      const kind = busy ? 'arrow' : c.kind || (/^nav:/.test(s.hover || '') ? 'hand' : 'arrow');
      P.cursor.style.display = '';
      P.cursor.style.left = c.x + 'px'; P.cursor.style.top = c.y + 'px';
      P.cursor.classList.toggle('is-hand', kind === 'hand');
      P.busy.innerHTML = busy ? I.busyRing(22, +c.busy || 0) : '';
    } else P.cursor.style.display = 'none';
    P.dim.style.opacity = clamp(s.dim);
    P.dim.style.display = s.dim > 0 ? '' : 'none';
  }

  /** Barnaby's window at morph m (eased; 1 = max) and open k (linear), its focus, caption hover/press, client. */
  function renderBarnaby(W, s, m, K, active, hot, down, LW, LH, TB) {
    const g = barnabyRect(m, LW, LH, TB), st = W.el.style, f = n => n.toFixed(2) + 'px';
    Object.assign(st, { left: f(g.x), top: f(g.y), width: f(g.w), height: f(g.h), padding: `0 ${f(g.b)} ${f(g.b)}`,
      borderRadius: `${f(g.r)} ${f(g.r)} ${f(g.r * .57)} ${f(g.r * .57)}` });
    // the frame's shadow belongs to a normal window; a maximised one has none
    const a = 1 - m;
    st.boxShadow = a < .01 ? 'none' : active
      ? `0 0 0 1px rgba(0,0,0,${(.66 * a).toFixed(3)}), inset 0 0 0 1px rgba(255,255,255,${(.55 * a).toFixed(3)}), 0 8px 30px 4px rgba(0,0,0,${(.55 * a).toFixed(3)})`
      : `0 0 0 1px rgba(0,0,0,${(.5 * a).toFixed(3)}), inset 0 0 0 1px rgba(255,255,255,${(.45 * a).toFixed(3)}), 0 4px 16px rgba(0,0,0,${(.38 * a).toFixed(3)})`;
    W.el.classList.toggle('inactive', !active);
    W.el.classList.toggle('maxed', m > .5);
    W.title.style.height = f(g.t);
    W.title.style.paddingLeft = f(lerp(1, 6, m));
    Object.assign(W.caps.style, { right: f(lerp(-2, 2, m)), top: f(lerp(-1, 0, m)), height: f(lerp(20, 19, m)) });
    W.mx.classList.toggle('rs', m > .5);                     // maximised: the middle button restores down
    [['caps:min', W.mn], ['caps:max', W.mx], ['caps:close', W.x]].forEach(([id, e]) => {
      e.classList.toggle('hot', hot(id)); e.classList.toggle('down', down(id));
    });
    // the Windows 7 open: .92 -> 1 about its own centre, fading in (and back for the close)
    if (K < 1) {
      st.transform = `scale(${(.92 + .08 * easeOutCubic(K)).toFixed(4)})`;
      st.opacity = (1 - Math.pow(1 - K, 2)).toFixed(4);
    } else { st.transform = ''; st.opacity = ''; }
    // the client: the app's ground, then the app frame once it paints
    W.ground.style.background = s.theme === 'dark' ? '#1F1E1C' : '#F6F4EE';
    W.client.classList.toggle('dark', s.theme === 'dark');
    if (s.appSrc) {
      if (W.img.getAttribute('src') !== s.appSrc) {
        W.img.setAttribute('src', s.appSrc);
        W.pend = W.img.decode().catch(() => {});
      }
      W.img.style.display = 'block';
    } else { W.img.style.display = 'none'; W.pend = Promise.resolve(); }
  }

  function renderBrowser(B, s, LW, LH, TB) {
    const g = browserGeom(LW, LH, TB, s.max);
    Object.assign(B.win.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
    B.win.classList.toggle('max', !!s.max);
    B.win.classList.toggle('notresp', !!s.notresp);
    const ids = s.tabs, act = s.active && ids.includes(s.active) ? s.active : ids[ids.length - 1];
    const tdef = TABS.find(t => t.id === act);
    const n = ids.length;
    // tabs: order by `tabs`; the last one may be growing in
    for (const t of TABS) {
      const el = B.tabs[t.id], i = ids.indexOf(t.id);
      el.style.display = i < 0 ? 'none' : '';
      el.style.order = i;
      el.classList.toggle('on', t.id === act);
      const grow = i === n - 1 ? clamp(s.tabIn) : 1;
      el.style.maxWidth = (n > 1 ? 196 : 230) * grow + 'px';
      el.style.opacity = Math.min(1, grow * 1.6);
      B.pages[t.id].style.display = t.id === act ? '' : 'none';
    }
    B.win.classList.toggle('many', n >= 5);
    B.win.classList.toggle('single', n === 1);
    B.qt.style.display = n > 1 ? '' : 'none';
    // title, address, zone
    let title = tdef.title, rest = tdef.url[1];
    if (act === 'shop') {
      title = 'Spokes & Sprockets - Back Office v2.3';
      rest = SITE_URL[s.page] || '/jobs';
    }
    B.title.textContent = title + (s.notresp ? ' (Not Responding)' : '');
    B.fav.innerHTML = tdef.fav();
    B.host.textContent = tdef.url[0];
    B.rest.textContent = rest;
    B.addr.classList.toggle('ev', !!tdef.ev);
    B.ev.textContent = tdef.ev || '';
    const Z = { intranet: [ICO.zone(14), 'Local intranet | Protected Mode: Off'], internet: [I.globe(14), 'Internet | Protected Mode: On'], computer: [ICO.zone(14), 'Computer | Protected Mode: Off'] }[tdef.zone];
    B.zoneIco.innerHTML = Z[0]; B.zoneText.textContent = Z[1];
    const ld = clamp(s.loading);
    // IE shows a link's address in the status bar while the pointer is on it
    const link = act === 'shop' && /^nav:/.test(s.hover || '') ? SITE_URL[s.hover.slice(4)] : null;
    B.stText.textContent = s.notresp ? 'Waiting for http://webmail.spokesandsprockets.co.uk/...' : ld > 0 ? `Opening page ${tdef.url[0]}${rest}...`
      : link ? tdef.url[0] + link : 'Done';
    B.prog.style.display = ld > 0 || s.notresp ? '' : 'none';
    B.progI.style.width = (s.notresp ? 38 : ld * 100) + '%';
    // the page
    if (act === 'shop') B.site.render(s);
    const pageEl = B.pages[act].firstElementChild;
    if (pageEl) pageEl.style.marginTop = `${-s.scroll}px`;   // layout offset, not a transform: no layer promotion, stable text AA
    // scrollbar thumb: rough proportion of page height to viewport
    const vh = B.pages[act].parentElement.clientHeight || 500, ph = Math.max(vh, B.pages[act].scrollHeight || vh);
    const frac = clamp(vh / ph, .12, 1), pos = clamp(s.scroll / Math.max(1, ph - vh));
    B.thumb.style.height = (frac * 100) + '%';
    B.thumb.style.top = (pos * (1 - frac) * 100) + '%';
  }

  G.PC = { build, DEFAULT, STATES, TABS, browserGeom, barnabyGeom, barnabyRect, geom: geomAt(), geomAt, tick, busyAngle };
})(window);
