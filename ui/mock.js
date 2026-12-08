/* Mock mode (?mock=1): replays a REAL recorded run (ui/fixtures/demo-run.json, exported from
   .demo/barnaby/events.jsonl by scripts/dev/export_mock_fixture.py) with timing compressed.
   Approval cards pause the replay until you click (or press Y / N). No backend needed.

   Keys:  K or P play/pause (Space is hold-to-talk, so it never pauses); 1-9 jump to the start of turn N;
          Y approve / N decline the open card; R restart
   ?fixture=<url> replays another fixture (e.g. a hand-augmented copy); default /ui/fixtures/demo-run.json.
   A bare name (?fixture=compose-ghar) is ui/fixtures/<name>.json.
   ?speed=2 replays faster; ?auto=1 approves each card after 1.2 s (divided by ?speed), or after ?hold=<seconds>;
   ?turn=N&paused=1 holds the replay at the start of turn N (K resumes).
   ?pace=talk paces it for the pitch show's Compose step, where the presenter talks over it, in two parts. Up to the
   shortcut card (kind compose; in compose-ghar its yes reads "Yes, make it") it is brisk: each new message (yours
   or his) stays 0.8 s plus 20 ms a word before the next message or card arrives, and every other card stays 1.5 s
   before ?auto approves it (?hold still overrides that). The shortcut card itself never approves by itself: the replay waits there for the
   presenter's click on its yes button (or Y). After that yes it is read along: a message stays 2.5 s plus 50 ms a
   word, and a held wait in the fixture (replay.hold, the Compose wait) passes in 0.75 s steps (0.3 s before the yes).
   From turn 4 of compose-ghar at speed=2: about 21 s to the card, and about 10 s from the click to "Done.". Those
   times are as written; ?speed still divides every other gap.

   Film mode (?film, implies the replay): nothing plays by itself and nothing ticks. A capture script drives it through
   window.barnabyFilm (see the API at the foot of this file, and DESIGN.md, "Film mode"). */
(() => {
  'use strict';
  const B = window.Barnaby;
  const params = new URLSearchParams(location.search);
  const FILM = params.has('film');
  const speed = Math.max(0.05, parseFloat(params.get('speed') || '1') || 1);
  const autoApprove = params.has('auto');
  const FX = params.get('fixture');
  const FIXTURE = !FX ? '/ui/fixtures/demo-run.json' : /^[\w-]+$/.test(FX) ? `/ui/fixtures/${FX}.json` : FX;
  const MAX_GAP = 1600, MIN_GAP = 140;
  const TALK = params.get('pace') === 'talk' && !FILM;
  const HOLD_MS = params.has('hold') ? Math.max(0, parseFloat(params.get('hold')) || 0) * 1000 : TALK ? 1500 : 1200 / speed;
  // ?pace=talk: brisk up to the shortcut card the presenter answers himself, read along after his yes
  const PACE = { brisk: { read: 800, word: 20, wait: 300 }, along: { read: 2500, word: 50, wait: 750 } };
  const presenterCard = d => TALK && d.kind === 'compose';     // talk: the card ?auto leaves for the presenter's click
  let said = '', readUntil = 0;                  // talk: the last message's text, and until when it is being read
  let pace = PACE.brisk, presenterId = null;     // talk: brisk until the presenter's card (presenterId) is answered

  let run = null, i = 0, playing = !FILM, timer = null, waitingFor = null, stopAt = null, stopped = null;
  const open = new Set();                        // approvals asked and not yet answered
  const clicked = new Set();                     // approvals answered here: the recorded answer is then skipped
  let held = new Set();                          // film: approvals kept open whatever the fixture says
  let splits = new Map();                        // film: New conversation pressed right after these events (index -> label)
  const state = { busy: false, systems: [], approvals: [] };

  // fake API so app.js works unchanged
  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    const u = String(url);
    if (u.startsWith('/api/state')) return new Response(JSON.stringify(state), { headers: { 'Content-Type': 'application/json' } });
    if (u.startsWith('/api/approvals/')) {
      const body = JSON.parse((opts && opts.body) || '{}');
      resolveApproval(u.split('/').pop(), body.approved, body.via || 'click');
      return new Response('{"ok":true}');
    }
    if (u.startsWith('/api/ask') || u.startsWith('/api/connect')) return new Response('{"ok":true}');
    return realFetch(url, opts);
  };

  let builtName = '';
  let unconnected = [];                          // systems the run connects: not there until their system.connected
  function apply(ev) {
    const d = ev.data;
    if (ev.type === 'turn.start') said = '';
    else if (ev.type === 'say') said = d.text;
    // a system the run connects joins the state when it is connected (a first run starts with none, as the live app does)
    if (ev.type === 'system.connected' && !state.systems.some(s => s.name === d.system)) {
      const k = unconnected.findIndex(s => s.name === d.system);
      if (k >= 0) state.systems.push(unconnected.splice(k, 1)[0]);
    }
    // keep the fake state in step with growth so chips and the capability map update
    const sys = state.systems.find(s => s.name === d.system);
    if (ev.type === 'system.connected' && sys) { sys.exposed = d.exposed.slice(); sys.endpoints.forEach(e => (e.exposed = sys.exposed.includes(e.key))); }
    if (ev.type === 'growth.unlock.done' && sys) { sys.exposed.push(d.endpoint); const e = sys.endpoints.find(x => x.key === d.endpoint); if (e) e.exposed = true; }
    if (ev.type === 'growth.build.explained') builtName = d.name || '';
    if (ev.type === 'growth.build.done' && sys) {
      for (const k of d.endpoints || []) {
        if (!sys.exposed.includes(k)) sys.exposed.push(k);
        if (!sys.endpoints.find(x => x.key === k)) sys.endpoints.push({ key: k, path: k.split(' ').pop(), tool: ((d.tools || [])[0] || '').split('__').pop(), method: 'GET', read_only: true, exposed: true,
          description: builtName ? builtName[0].toUpperCase() + builtName.slice(1) + '. Written by Barnaby.' : 'Written by Barnaby' });
      }
    }
    if (ev.type === 'growth.compose.done' && sys) {
      sys.skills = (sys.skills || []).concat([{ server: d.server, tool: d.tool, name: d.name, chain: d.chain, description: 'Composed by Synapse' }]);
    }
    if (ev.type === 'approval.requested') open.add(d.id);
    if (ev.type === 'approval.resolved') open.delete(d.id);
    if (B.syncState) B.syncState(state);           // the skins name each ability from the state, so hand it over now
    B.onEvent(ev);
  }

  function resolveApproval(id, approved, via) {
    if (!open.has(id)) return;
    clicked.add(id); held.delete(id); open.delete(id);
    if (TALK && id === presenterId) pace = PACE.along;   // the presenter's yes: from here it is read along
    B.onEvent({ type: 'approval.resolved', data: { id, approved: !!approved, via: via || 'click' } });
    if (waitingFor === id) { waitingFor = null; if (playing) schedule(250); }
  }

  // film: New conversation, pressed right after event n (seek's `split`): the thread so far moves to the earlier ones
  function split(n) { if (splits.has(n) && B.newConversation) B.newConversation({ force: true, when: splits.get(n) || undefined }); }
  // skip a recorded answer that was given here (a click, Y/N, or the film's answer()), or that the film holds open
  const skipped = ev => ev.type === 'approval.resolved' && (clicked.has(ev.data.id) || held.has(ev.data.id));
  // talk: a message that lands as a new bubble (the app shows a repeated line once), and the words in it
  const message = ev => (ev.type === 'turn.start' && !ev.data.text.startsWith('[Barnaby system]')) || (ev.type === 'say' && ev.data.text !== said);
  const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;

  function step() {
    if (!run || i >= run.events.length) { playing = false; return; }
    // talk: the next message or card waits until the last message has had its time to be read
    if (TALK && (message(run.events[i]) || run.events[i].type === 'approval.requested') && Date.now() < readUntil) return schedule(readUntil - Date.now(), true);
    const ev = run.events[i++];
    if (skipped(ev)) return schedule(MIN_GAP);
    const fresh = TALK && message(ev);
    apply(ev); split(i - 1);
    if (fresh) readUntil = Date.now() + pace.read + pace.word * words(ev.data.text);
    if (stopAt != null && ev === stopAt) { stopAt = null; pause(); if (stopped) { stopped(ev); stopped = null; } return; }
    if (ev.type === 'approval.requested') {
      const next = run.events[i];
      if (FILM && next && next.type === 'approval.resolved' && next.data.id === ev.data.id && !held.has(ev.data.id)) return schedule(MIN_GAP);
      waitingFor = ev.data.id;
      if (presenterCard(ev.data)) presenterId = ev.data.id;            // talk: left for the presenter's click, even with ?auto
      else if (autoApprove) setTimeout(() => resolveApproval(ev.data.id, true), HOLD_MS);
      return;                                  // wait for the click
    }
    if (ev.type === 'approval.resolved') return schedule(MIN_GAP);
    const next = run.events[i];
    if (TALK && next && (ev.type === 'replay.hold' || next.type === 'replay.hold')) return schedule(pace.wait, true);
    const gap = next ? Math.min(MAX_GAP, Math.max(MIN_GAP, (next.ts - ev.ts) * 1000)) : 0;
    schedule(gap);
  }
  /** the next step in ms of the replay's time (divided by ?speed), or, `exact`, in ms as written */
  function schedule(ms, exact) { clearTimeout(timer); if (playing) timer = setTimeout(step, exact ? ms : ms / speed); }
  function pause() { playing = false; clearTimeout(timer); if (B.freeze) B.freeze(FILM); }
  function resume() { playing = true; if (B.freeze) B.freeze(false); if (!waitingFor) schedule(0); }

  function restart() {                           // a clean display, the state before the run
    clearTimeout(timer);
    if (B.reset) B.reset();
    else { ['messages', 'trace', 'cards'].forEach(id => (document.getElementById(id).textContent = '')); }
    startState();
    i = 0; waitingFor = null; stopAt = null; open.clear(); clicked.clear();
    builtName = ''; said = ''; readUntil = 0; pace = PACE.brisk; presenterId = null;
  }
  function startState() {                        // the state before the run, less the systems the run itself connects
    const connects = new Set(run.events.filter(e => e.type === 'system.connecting').map(e => e.data.system));
    const all = JSON.parse(JSON.stringify(run.state_before.systems || []));
    state.systems = all.filter(s => !connects.has(s.name));
    unconnected = all.filter(s => connects.has(s.name));
  }
  // replay instantly, in order, up to (and including) the event where stop(ev, index) is true; answers come from the fixture
  function fastForward(stop) {
    while (i < run.events.length) {
      const ev = run.events[i];
      if (stop(ev, i, 'before')) break;
      i++;
      if (skipped(ev)) continue;
      apply(ev); split(i - 1);
      if (stop(ev, i - 1, 'after')) break;
    }
  }

  function jumpToTurn(n) {
    restart();
    fastForward(ev => ev.type === 'turn.start' && ev.data.turn >= n ? true : false);
    // stop *before* the turn starts: the predicate above breaks with 'before' on that event
    B.refreshState();
    playing = !params.has('paused') && !FILM; if (FILM && B.freeze) B.freeze(true);
    schedule(300);                             // ?paused=1 holds the replay at the start of turn n (stills)
  }

  document.addEventListener('keydown', e => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'k' || k === 'p') { e.preventDefault(); if (playing) pause(); else resume(); }
    else if (/^[1-9]$/.test(e.key)) jumpToTurn(+e.key);
    else if (k === 'r') jumpToTurn(0);
    else if (k === 'y' && waitingFor) resolveApproval(waitingFor, true, 'click');
    else if (k === 'n' && waitingFor) resolveApproval(waitingFor, false, 'click');
  });

  // ── film mode: a deterministic replay a capture script drives frame by frame ──
  const raf = () => new Promise(r => requestAnimationFrame(() => r()));
  const find = (target, opts = {}) => {
    if (!target) return null;
    if (target instanceof Element) return target;
    const scope = opts.card ? document.getElementById('card-' + opts.card) : document;
    if (!scope) return null;
    const live = n => !n.closest('.col-leaving');           // not the copy of what an arrival replaced, fading out
    try { const n = [...scope.querySelectorAll(target)].find(live); if (n) return n; } catch (_) { /* not a selector: a name */ }
    const want = String(target).trim().toLowerCase();
    const named = [...scope.querySelectorAll('button, summary, a, [role="button"], input, label')].filter(n => live(n) && (n.offsetParent !== null || n.getClientRects().length));
    const text = n => (n.getAttribute('aria-label') || n.textContent || n.placeholder || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const hits = named.filter(n => text(n) === want).concat(named.filter(n => text(n).startsWith(want)));
    return hits.length ? hits[hits.length - 1] : null;        // the newest of its name (the card that just arrived)
  };
  const box = n => { if (!n) return null; const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, top: r.top, width: r.width, height: r.height }; };
  const mark = (cls, target, opts) => {
    document.querySelectorAll('.' + cls).forEach(n => n.classList.remove(cls));
    const n = find(target, opts); if (n) n.classList.add(cls);
    return box(n);
  };
  let ready;
  const film = window.barnabyFilm = {
    get ready() { return ready; },
    /* every event, so a script can find the one it wants: [{index, id, type, ts, turn, data, summary}] */
    events: () => (run ? run.events : []).map((e, index) => ({ index, id: e.id, type: e.type, ts: e.ts, turn: e.data.turn, data: e.data,
      summary: e.data.title || e.data.text || e.data.tool || e.data.name || e.data.endpoint || e.data.id || '' })),
    /* where a target is in the fixture: an event id (its first event: a recorded answer shares its question's id),
       an approval id ('a3': the card asked; 'a3+': the card answered), or {index: n} into the events */
    indexOf(target) {
      if (!run) return -1;
      const E = run.events;
      if (target && typeof target === 'object') return Math.min(E.length - 1, Math.max(0, target.index | 0));
      if (typeof target === 'string') {
        const m = /^(.+?)(\+?)$/.exec(target), want = m[2] ? 'approval.resolved' : 'approval.requested';
        return E.findIndex(e => e.type === want && e.data.id === m[1]);
      }
      return E.findIndex(e => e.id === target);
    },
    /* replay from the start up to and including the target (see indexOf), then freeze. opts.open: approval ids (e.g.
       ['a3']) whose recorded answer is skipped, so their cards stay open (answer them with answer()). opts.split: where
       New conversation was pressed, each the event it came right after (a target as above, or {at: target, when:
       'Yesterday, 16:21'} to label the earlier one); the replay moves the thread to Earlier conversations there.
       {index: -1} is the moment before the first event. The view just before the target and what the target added are
       noted for arrive(). */
    seek(target, opts = {}) {
      if (!run) return Promise.resolve(false);
      restart(); held = new Set(opts.open || []); pause();
      splits = new Map((opts.split || []).map(x => (x && typeof x === 'object' && 'at' in x ? [film.indexOf(x.at), x.when] : [film.indexOf(x), null])).filter(([k]) => k >= 0));
      let k = target && typeof target === 'object' && (target.index | 0) < 0 ? -1 : film.indexOf(target);
      if (k < 0 && !(target && typeof target === 'object')) k = run.events.length - 1;
      if (k >= 0) {
        fastForward((ev, n, when) => when === 'before' && n === k);
        if (B.film && B.film.arriveFrom) B.film.arriveFrom();
        fastForward((ev, n, when) => (when === 'after' && n === k) || (when === 'before' && n > k));
      } else if (B.film && B.film.arriveFrom) B.film.arriveFrom();
      return Promise.resolve(B.refreshState()).then(() => { if (B.film) { B.film.settleView(); if (B.film.arriveTo) B.film.arriveTo(); } return film.done(); });
    },
    /* play in (compressed) time until the target, then freeze; resolves with the event */
    play(target) {
      if (!run) return Promise.resolve(null);
      const k = film.indexOf(target);
      return new Promise(res => { stopAt = k >= 0 ? run.events[k] : null; stopped = res; resume(); });
    },
    pause,
    /* answer an open card as Martin would: by click (default) or by voice */
    answer(id, approved = true, via = 'click') { resolveApproval(id, approved, via); return film.done(); },
    /* hover or press a named button ("Give him the key", "Yes, add it", "Not now"), a selector, or an element;
       opts.card scopes it to one card ('a3'). Returns the element's box (x, y = its centre) for the drawn cursor. */
    hover: (target, opts) => mark('film-hover', target, opts),
    press: (target, opts) => { mark('film-hover', target, opts); return mark('film-press', target, opts); },
    release: () => { mark('film-press', null); return mark('film-hover', null); },
    box: (target, opts) => box(find(target, opts)),
    /* the column's scroll: a number of px from the top, 'top', 'bottom', 'foot:<selector>' (its foot in view, 16px up),
       'head:<selector>' (its head at the top), or a selector/name (centred). With opts {t, dur, from, ease} it is an
       eased scroll drawn `t` seconds in (call it every film frame; returns {scroll, from, to, p}); without, a jump. */
    scroll(to, opts) { return B.film ? B.film.scroll(to, find, opts) : 0; },
    /* the time of day printed on receipts and kept decisions ("16:16"); and the word for today ("today", "yesterday") */
    clock: (text, byCard) => B.film && B.film.clock(text, byCard),   // byCard: {a1: '08:55'}, a card's own time
    today: word => B.film && B.film.today(word),
    /* the live timers: elapsed(41) sets the moment so the live line reads 0:41 (the plan's times follow);
       timer('1:28') overrides the text of every live timer; timer('') clears it */
    elapsed: sec => B.film && B.film.elapsed(sec),
    timer: text => B.film && B.film.timer(text),
    /* the phase (seconds) of his working mark and the listening bars, for frame-exact animation */
    phase: sec => document.documentElement.style.setProperty('--film-t', String(sec || 0)),
    panel: on => B.film && B.film.panel(on),          // the side panel (inspector): true, false, or 'auto' (the app's choice)
    sheet: (on, opts) => B.film && B.film.sheet(on, opts),   // "What he can do", open or closed; opts.t: the column's fade behind it
    listen: on => B.film && B.film.listen(on),        // the composer held: "Listening…" with its level bars, no words yet
    /* what he hears, live in the composer: interim('Right. Barnaby, is it?'), or interim({text, words, t, lag, fade,
       final}) for the words of the line heard by t seconds in, on the voice's word times (words.json); interim(null) clears */
    interim: (spec, opts) => B.film && B.film.interim(spec, opts),
    /* New conversation pressed now (opts.when labels the earlier one); conversations({0: 'Yesterday, 16:21'}) lists and
       labels the earlier ones; reopen(id) brings one back */
    newConversation: opts => B.film && B.film.newConversation(opts),
    conversations: labels => B.film && B.film.conversations(labels),
    reopen: id => B.film && B.film.reopen(id),
    /* is anything on screen moving at this frame ({any, loops, words, arriving, scrolling}): write every film frame while it is */
    moving: () => (B.film ? B.film.moving() : { any: false }),
    theme: t => B.film && B.film.theme(t),            // 'light' or 'dark', as the switch in the top bar sets it
    /* Changes (the side panel's history): [{key, kind, what, who, when}]; changes({a1: 'Mon 08:55', 'connect:shop':
       'Thu 21:47'}) prints the film's canon time on each */
    changes: times => B.film && B.film.changes(times),
    /* the arrival of what the last seek's target added: arrive(sec) draws it `sec` seconds on (each new bubble, card,
       receipt, plan or sticker part-way through its 0.22 s rise; the column part-way through its 0.35 s glide from where
       it was to where it settles). opts: {from, to} (scroll px), glide (s), delay (s, the glide's start), nodes
       (a selector, instead of what the target added). Returns {nodes, from, to, scroll, rise, glide}. */
    arrive: (sec, opts) => B.film && B.film.arrive(sec, opts),
    /* type into a field (the connect form): target is a selector, a placeholder or a label's text */
    type(target, text) {
      let n = find(target);
      if (n && n.tagName === 'LABEL') n = n.querySelector('input');
      if (!n) return null;
      n.value = text; n.dispatchEvent(new Event('input', { bubbles: true }));
      return box(n);
    },
    /* resolves once the frame is settled (fonts loaded, two frames drawn): call before each capture */
    async done() { if (document.fonts) await document.fonts.ready; await raf(); await raf(); return true; },
  };

  // Framed by the pitch show (video/show, on 127.0.0.1:9000): it sends {type: 'mock-play'} as the replay's step comes
  // up, and the replay starts (or resumes) then, with no click. Only when framed; nothing changes on a page of its own.
  if (window.top !== window) {
    window.addEventListener('message', e => {
      if (e.origin !== 'http://127.0.0.1:9000' || !e.data || e.data.type !== 'mock-play') return;
      ready.then(ok => { if (ok && !playing) resume(); });
    });
  }

  ready = realFetch(FIXTURE).then(r => r.json()).then(data => {
    run = data;
    startState();
    B.refreshState();
    if (FILM) { if (B.freeze) B.freeze(true); return true; }
    if (params.has('turn')) { jumpToTurn(parseInt(params.get('turn'), 10)); return true; }
    if (params.has('paused')) playing = false;
    schedule(params.has('paused') ? 1e9 : 600);
    return true;
  }).catch(err => { B.addMsg('error note', 'Mock', `No recorded run found (${FIXTURE}): ${err}`); return false; });
})();
