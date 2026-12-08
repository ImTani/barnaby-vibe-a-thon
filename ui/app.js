/* Barnaby's display. Streams /api/events (SSE) and renders the conversation, the live trace,
   approval cards (with a diff viewer for Build) and the capability map. No framework, no build step.
   ?overlay=1 gives the compact HUD for the hotkey window.
   ?skin=<name> (index.html loads ui/skins/<name>.css) turns on the household view: what Barnaby did in plain words
   with the technical detail folded under each step, every yes and no kept in the conversation, and cards that lead
   with what it does, what it reads and changes, the checks and the undo. Without a skin nothing here changes.
   ?skin=app is the professional app look: the same household view, plus a few things only it uses (a lead line on
   each card, the disclosures above the decision, a state word on every ability, a welcome that teaches the controls,
   errors in plain words). Those are marked APP below.
   ?skin=app3 (round 3) builds on it, modelled on the Claude and Codex desktop apps: one column where the conversation,
   his work and the cards interleave in time order (each new element gets a CSS order stamp, so the work stays in #trace
   and the cards in #cards); his work batched into collapsed plain-words lines, one live line with his animated mark and a
   timer while he works; a quiet inspector of what he can do and has been given; a composer with Hold to talk as its
   primary control; the bell-and-bow-tie mark; light and dark. Marked APP3 below.

   APP3 shows what he does as objects (round 4, the UI push of 26 Nov): choice cards headed by his question (a key, an
   order, a text, a change, a shortcut, a new piece), each turning into a receipt or one kept line once answered; the
   build as a live plan that ticks off; results as stickers (hours against capacity, the jobs due, a small table);
   labelled waits; the request pinned above its answer. "What he can do" opens on a floor plan of the system (the shop's
   from ui/plans.js, any other laid out here): each area as a room with its count, what's locked, the keys, what he
   built, his shortcuts and the rooms this turn went into; tapping a room scrolls the list to it.

   Modes: ?present (or ?present=full) is the full-frame capture layout: no top bar, the side panel closed, sized for
   1280×720 CSS at 1.5× or 2×. ?present=compact is the small window on the 2009 desktop (about 460×580 CSS). ?panel=1
   keeps the side panel open in either. ?film is the deterministic replay for film captures: it loads mock.js, plays
   nothing by itself, freezes every timer, hides the cursor and exposes window.barnabyFilm:
     await barnabyFilm.ready                      the fixture (?fixture=<url>) is loaded
     barnabyFilm.events()                         [{id, type, ts, turn, summary}] of the fixture
     await barnabyFilm.seek(target, {open: ['a3']})  replay to the target and freeze: an event id, 'a3' (card asked),
                                                  'a3+' (card answered) or {index}; `open` keeps those cards open
     await barnabyFilm.play(id)                   play in compressed time until event id, then freeze
     barnabyFilm.answer('a3', true, 'voice')      answer an open card (click by default)
     barnabyFilm.hover('Give him the key', {card: 'a3'}), press(name), release()   → the button's box {x, y, …}
     barnabyFilm.scroll(px | 'top' | 'bottom' | 'foot:sel' | selector, {t, dur}), panel(true), sheet(true), listen(true)
     barnabyFilm.interim({text, words, t}), newConversation({when}), seek(t, {split}), conversations(), moving()
     barnabyFilm.clock('16:16'), today('yesterday'), elapsed(41), timer('1:28'), phase(seconds)
     barnabyFilm.type('#connect-form [name=name]', 'quo'), box(name), await barnabyFilm.done()
   (the same list, with what each is for, is in DESIGN.md under "Film mode"). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const params = new URLSearchParams(location.search);
  if (params.has('overlay')) document.body.classList.add('overlay');
  const SKIN = document.documentElement.dataset.skin || '';
  const HUMAN = !!SKIN;
  const APP3 = SKIN === 'app3';
  const APP = SKIN === 'app' || APP3;
  const COPY = { signpost: { trace: 'Where he went' }, ticket: { trace: 'Work done' } }[SKIN] || { trace: 'What he did' };
  const FILM = params.has('film');
  const PRESENT = params.has('present') ? (params.get('present') === 'compact' ? 'compact' : 'full') : '';
  const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const reduceMotion = FILM || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (APP3) {
    if (PRESENT) document.body.classList.add('present', 'present-' + PRESENT);
    if (PRESENT && FILM && params.get('top') === '1') document.body.classList.add('present-top');   // film: keep the top bar
    // the side panel opens once there is a system to show (first run: the welcome is the only way in, not a second one)
    document.body.classList.add('insp-closed');
    if (FILM) document.body.classList.add('film');
    if (TOUCH) document.body.classList.add('touch');
  }

  const S = { systems: [], calls: new Map(), turn: 0, lastSaid: '', fresh: new Set(), keyed: new Set(), busy: false,
    now: Date.now(), titles: {}, rows: {}, grow: {}, skillNames: {}, built: '', pendingGrow: null, buildRow: null, group: null,
    frozen: false, offset: 0, timerText: '', clockText: '', clockKeys: {}, todayWord: 'today', walk: [],
    panelWanted: !PRESENT || params.has('panel'), panelChosen: false, changes: [], yeses: [], changeTimes: {}, arrival: null,
    builds: [], keyWords: {}, lastCommit: null };                 // what he built (for Undo) and the words for each key given
  const messages = $('#messages'), trace = $('#trace'), cards = $('#cards');
  const convo = messages.parentElement;
  const scroller = APP3 ? $('main') : convo;          // APP3: one scrolling column holds the words, the work and the cards
  let seq = 0;                                         // APP3: time order across the three lists
  const stamp = n => { if (APP3 && n) n.style.order = n.classList.contains('pending') ? '2147483000' : String(++seq * 10); return n; };
  S.wall = Date.now();
  // the moment the display is at: the last event's time plus the wall time since, or, frozen (film), a set moment
  const nowMs = () => S.frozen ? S.now + S.offset : S.now + (Date.now() - S.wall);
  const stopwatch = sec => { sec = Math.max(0, Math.floor(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
  // the app's ease, cubic-bezier(.22, .9, .3, 1): the rise, the glide, the words leaving the composer
  const easeApp = (() => {
    const x1 = .22, y1 = .9, x2 = .3, y2 = 1;
    const f = (t, a, b) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
    const df = (t, a, b) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a;
    return x => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) { const s = df(t, x1, x2); if (Math.abs(s) < 1e-6) break; t = Math.min(1, Math.max(0, t - (f(t, x1, x2) - x) / s)); }
      let lo = 0, hi = 1;
      for (let i = 0; i < 30 && Math.abs(f(t, x1, x2) - x) > 1e-6; i++) { t = (lo + hi) / 2; if (f(t, x1, x2) < x) lo = t; else hi = t; }
      return f(t, y1, y2);
    };
  })();

  // ── status ──
  const STATUS = HUMAN
    ? { thinking: 'Looking into it', speaking: 'Answering', listening: 'Listening', growing: 'Waiting for your say-so' }
    : { thinking: 'thinking', speaking: 'speaking', listening: 'listening', growing: 'growing a tool' };
  let thinkingRow = null;
  // what you are saying, live in the composer (APP3; see hear below): while you talk, and until your words land as your
  // bubble, the bar says "Listening" whatever else happens; what it would have said is kept for when you are done
  const H = { held: false, done: '', part: '', settled: false, busy: false, before: [null, ''], quiet: null, last: '' };
  let newBtn = null;                                   // APP3: New conversation, in the top bar
  function setStatus(mode, text) {
    if (HUMAN && mode === 'thinking' && text) S.doing = text;
    if (HUMAN && thinkingRow && mode === 'thinking') thinkingRow.querySelector('.thinking').textContent = S.doing || 'One moment';
    if (H.busy && mode !== 'listening') { H.before = [mode, text]; return; }
    paintStatus(mode, text);
  }
  function paintStatus(mode, text) {
    document.body.className = document.body.className.replace(/\bs-\w+/g, '').trim();
    if (mode) document.body.classList.add('s-' + mode);
    const t = text || STATUS[mode] || (HUMAN ? 'At your service' : 'at your service');
    $('#status-text').textContent = t;
    S.status = [mode || null, text || ''];
  }

  // ── conversation ──
  const two = n => String(n).padStart(2, '0');
  const clock = () => { if (S.clockText) return S.clockText; const d = new Date(S.now); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
  function settle() { if (HUMAN) scroller.scrollTop = scroller.scrollHeight; else messages.scrollTop = messages.scrollHeight; if (APP3) updatePin(); }
  function addMsg(kind, who, text, cause) {
    if (thinkingRow) { thinkingRow.remove(); thinkingRow = null; }
    if (APP3) closeBatch();
    // APP3: a setup cause (no brain, no Synapse key…) is said plainly, once (the last one moves to the foot), with the
    // way to fix it: "Open Settings", on the right section
    if (APP3 && cause) messages.querySelectorAll(`.msg.setup-${cause}`).forEach(n => n.remove());
    const li = el('li', 'msg ' + kind + (APP3 && cause ? ` setup setup-${cause}` : ''));
    if (HUMAN) {
      li.dataset.turn = S.turn;
      li.append(el('span', 'when', clock()));
      if (/^user\b/.test(kind)) li.append(el('span', 'no', String(S.turn)));
    }
    if (APP && /\berror\b/.test(kind)) {
      const [head, next] = plainError(who, cause);
      li.append(el('div', 'who', head), el('div', 'text', next));
      if (APP3 && cause && SETUP_AT[cause]) { const acts = el('div', 'err-acts'), open = settingsLink('Open Settings', SETUP_AT[cause]); open.className = 'set-btn set-open'; acts.append(open); li.append(acts); }
      if (text) li.append(fold('tech', 'Details', el('pre', 'technical-body', String(text))));
    } else li.append(el('div', 'who', who), el('div', 'text', text));
    if (APP) li.dataset.who = who;
    helloLeaves();
    messages.append(li); stamp(li);
    settle();
    return li;
  }
  // APP3: what leaves the column as something takes its place: the welcome as the connecting plan or your first words
  // rise, the thread as New conversation's welcome rises (or an earlier one reopens). What was there stays, fading out
  // over the incoming rise (0.22 s, the app's ease), so the column is never empty for a frame between the two. It is a
  // copy laid under the column where the original was (the layer clips to the column; its inner holds the copies);
  // film mode draws it frame by frame in arrive().
  const leaving = APP3 ? el('div', 'col-leaving') : null, leavingIn = APP3 ? el('div', 'col-leaving-in') : null;
  if (leaving) { leaving.setAttribute('aria-hidden', 'true'); leaving.inert = true; leaving.append(leavingIn); document.body.append(leaving); }
  let leaveTimer = null;
  const leaveClear = () => { if (!leaving) return; leavingIn.textContent = ''; leavingIn.style.transform = ''; leaving.style.opacity = ''; leaving.classList.remove('going'); };
  function leaveColumn(nodes) {
    if (!leaving || (reduceMotion && !FILM)) return;   // reduced motion: the new simply takes its place
    clearTimeout(leaveTimer); leaveClear();
    // what is in view; film mode also what is near it (the frame before may have been scrolled a little elsewhere)
    const L = leaving.getBoundingClientRect(), copies = [], near = FILM ? 2 * L.height : 0;
    for (const n of nodes) {
      if (!n || !n.isConnected) continue;
      const r = n.getBoundingClientRect();
      if (!r.height || r.bottom <= L.top - near || r.top >= L.bottom + near) continue;
      const g = n.cloneNode(true);
      g.classList.remove('fresh', 'film-arrive'); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
      Object.assign(g.style, { position: 'absolute', left: `${(r.left - L.left).toFixed(2)}px`, top: `${(r.top - L.top).toFixed(2)}px`,
        width: `${r.width.toFixed(2)}px`, height: `${r.height.toFixed(2)}px`, margin: '0', translate: 'none', animation: 'none' });
      copies.push(g);
    }
    if (FILM) { S.leave = copies.length ? { copies, at: scroller.scrollTop + subY } : null; return; }   // arrive() draws them
    if (!copies.length) return;
    leavingIn.append(...copies); leaving.classList.add('going');
    leaveTimer = setTimeout(leaveClear, 260);
  }
  function helloLeaves() { if (APP3 && hello && hello.isConnected) leaveColumn([hello]); }
  // APP: an error says what happened and what to do next; the raw message is folded under Details
  function plainError(who, cause) {
    if (cause && SETUP_SAYS[cause]) return SETUP_SAYS[cause];
    if (who === 'Voice') return ['Voice isn’t available just now', 'I can’t hear you at the moment. Type your question below instead, and I’ll answer as usual.'];
    if (who === 'Mock') return ['The recorded run couldn’t be loaded', 'The replay needs ui/fixtures/demo-run.json.'];
    if (who === 'Synapse') return ['Synapse couldn’t read it', 'Check its folder and its web address, then connect it again. The details are below.'];
    return ['Something went wrong', 'I couldn’t finish that. Ask again in a moment, or see the details below.'];
  }
  // APP3: a failure whose cause is setup (no brain, no key, Synapse missing): the backend says so (a log with kind
  // "setup" and its check), or the words of the error do; each opens the Settings section that fixes it
  const SETUP_SAYS = {
    brain: ['Barnaby needs a model to think with', 'Choose a model provider in Settings and paste its API key. It stays on this computer.'],
    synapse: ['Synapse needs setting up', 'Settings, under Synapse, says what’s missing and how to fix it.'],
    voice: ['Voice needs setting up', 'Settings, under Voice, says what’s missing. Type your question below meanwhile.'],
    systems: ['The system needs a look', 'Settings, under Systems, shows how it is and lets you re-scan it.'],
    status: ['Something needs setting up', 'Settings, under Status, says what and how to fix it.'],
    voiceoff: ['Voice is off', 'The voice bot isn’t running. Start it, or type your question below.'],
  };
  const SETUP_AT = { brain: 'brain', synapse: 'synapse', voice: 'voice', voiceoff: 'voice', systems: 'systems', status: 'status' };
  function setupCause(text, d) {
    if (d && d.kind === 'setup') { const c = String(d.check || '').toLowerCase(); return /brain|model|provider|claude|key$/.test(c) && !/synapse|compose/.test(c) ? 'brain' : /synapse|compose/.test(c) ? 'synapse' : /voice|whisper|sherpa|kokoro|groq/.test(c) ? 'voice' : /system/.test(c) ? 'systems' : 'status'; }
    const t = String(text || '');
    if (/SYNAPSE_API_KEY|synapse (?:api )?key|compose key|synapse(?:-cli)? (?:is )?(?:not found|not installed|missing)/i.test(t)) return 'synapse';
    if (/\b(?:ANTHROPIC|OPENAI|OPENROUTER|GOOGLE|GEMINI|GROQ)_API_KEY\b|no (?:brain|model provider)|not (?:logged|signed) in|claude (?:login|auth)|invalid x-api-key|authentication_error|credit balance is too low/i.test(t)) return 'brain';
    return '';
  }
  function settingsLink(text, section) {
    const b = el('button', 'imore set-open', text); b.type = 'button';
    b.onclick = e => { e.stopPropagation(); if (window.BarnabySettings) window.BarnabySettings.open(section); };
    return b;
  }
  // Settings, What he can do: take a key back, remove a shortcut, undo what he built (with its confirm there)
  function quietAction(label, section, confirm, cls) {
    const b = el('button', 'imore qa' + (cls ? ' ' + cls : ''), label); b.type = 'button';
    b.onclick = e => { e.stopPropagation(); if (window.BarnabySettings) window.BarnabySettings.open(section || 'can', { confirm }); };
    return b;
  }
  const takenBack = d => ({ via: d.via || 'click', ts: S.now });   // a management change: your click in Settings
  // APP3: voice trouble, said once (a new one replaces the last): the bot is off (Start voice, Open Settings), or
  // it couldn't connect (the details folded)
  function voiceProblem(kind, raw) {
    messages.querySelectorAll('.msg.voice-note').forEach(n => n.remove());
    const off = kind === 'stopped';
    const li = addMsg('error note voice-note', 'Voice', off ? '' : String(raw || ''), off ? 'voiceoff' : APP3 && !/permission|notallowed|denied/i.test(String(raw)) ? 'voice' : '');
    if (off && APP3) {
      const acts = li.querySelector('.err-acts') || li.appendChild(el('div', 'err-acts'));
      const go = el('button', 'set-btn primary err-btn', 'Start voice'); go.type = 'button';
      go.onclick = async () => {
        go.disabled = true; go.textContent = 'Starting…';
        try {
          const r = await fetch('/api/voice/start', { method: 'POST' });
          if (!r.ok) throw new Error(`The server answered ${r.status}.`);
          li.querySelector('.who').textContent = 'Voice is on'; li.querySelector('.text').textContent = 'Hold the button, or the space bar, and ask out loud.';
          li.classList.add('fixed'); acts.remove();
        } catch (e) { go.disabled = false; go.textContent = 'Start voice'; li.querySelector('.text').textContent = `It didn’t start. ${e.message}`; }
      };
      acts.prepend(go);
    }
    return li;
  }
  function showThinking() {
    if (thinkingRow) return;
    thinkingRow = el('li', 'msg barnaby' + (HUMAN ? ' pending' : ''));
    if (APP3) {
      const line = el('div', 'act-line live'); line.append(markSVG(true), el('span', 'thinking', S.doing || 'Thinking'), el('span', 'act-time', ''));
      thinkingRow.append(el('div', 'who', 'Barnaby'), line);
    } else if (HUMAN) {
      thinkingRow.append(el('div', 'who', 'Barnaby'), el('div', 'thinking', S.doing || 'One moment'));
    } else {
      const t = el('div', 'thinking'); t.append(el('i'), el('i'), el('i'));
      thinkingRow.append(el('div', 'who', 'Barnaby'), t);
    }
    helloLeaves();
    messages.append(thinkingRow); stamp(thinkingRow);
    settle();
  }
  // APP3: Barnaby's mark, drawn inline so its working animation can move its parts (the knob taps, the bell rings)
  function markSVG(work) {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 64 64'); s.setAttribute('class', 'bmark' + (work ? ' work' : '')); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<g fill="currentColor">' + (work ? '<g class="ring" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M8.6 31.5 A27 27 0 0 1 16.5 22.9"/><path d="M55.4 31.5 A27 27 0 0 0 47.5 22.9"/></g>' : '')
      + '<circle class="knob" cx="32" cy="14.5" r="5.6"/><g class="body"><path d="M10.5 45.2 A21.5 21.5 0 0 1 53.5 45.2 Z" mask="url(#bb-tie)"/>'
      + '<rect x="5" y="48.6" width="54" height="6.6" rx="3.3"/></g></g>';
    return s;
  }
  // APP3: his work, batched. Consecutive steps share one collapsed line in plain words; while he works it is the live
  // line (his mark at work, what he is doing now, a timer). It opens to the steps; each step opens to its record.
  const BATCHES = {}; let batchN = 0;
  const fmtDur = sec => { sec = Math.max(1, Math.round(sec)); return sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${sec % 60}s`; };
  function openBatch() {
    const id = String(++batchN);
    const li = el('li', 'act live'); li.dataset.b = id;
    const btn = el('button', 'act-line'); btn.type = 'button'; btn.setAttribute('aria-expanded', 'false');
    btn.append(markSVG(true), el('span', 'act-text'), el('span', 'act-time'), icon('chev', 'act-chev'));
    li.append(btn);
    const b = { id, li, steps: [], open: false, live: true, start: S.now };
    btn.onclick = () => openSteps(b, !b.open);
    BATCHES[id] = b; S.batch = b;
    trace.append(li); stamp(li);
    document.body.classList.add('working');
    return b;
  }
  function openSteps(b, open) {
    b.open = open; b.li.classList.toggle('open', open);
    b.li.querySelector('.act-line').setAttribute('aria-expanded', String(open));
    b.steps.forEach(x => x.classList.toggle('folded', !open));
  }
  function closeBatch() {
    const b = S.batch; S.batch = null; document.body.classList.remove('working');
    if (!b) return;
    b.live = false; b.end = S.now; b.li.classList.remove('live'); renderBatch(b);
    if (APP3) { const st = stickerFor(b); if (st) { trace.append(st); stamp(st); } }   // what he found, as an object
  }
  function summarise(says) {                       // "Looked at repair job 4471", "… 4475" -> "Looked at 2 repair jobs"
    const items = [];
    for (const t of says) {
      const m = /^(.*\S) (\d{3,})$/.exec(t), last = items[items.length - 1];
      if (m && last && last.key === m[1]) { last.n++; continue; }
      items.push({ key: m ? m[1] : t, n: 1, text: t });
    }
    const words = items.map(it => it.n > 1 ? it.key.replace(/^(\w+(?: at| for)?) (.+)$/, (x, v, o) => `${v} ${it.n} ${o}s`) : it.text);
    let out = [], verb = '';
    for (const w of words) {                        // the opening verb is said once: "Looked at A, B and C"
      const v = (/^(Looked at|Looked for|Read|Ran|Wrote|Checked)\s/.exec(w) || [])[1] || '';
      out.push(v && v === verb ? w.slice(v.length + 1) : out.length ? lowerFirst(w) : w);
      verb = v;
    }
    const join = list => list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] || '';
    if (APP3 && out.length > 2 && join(out).length > 64) {      // keep it to one short line: what fits, then how many other
      const looked = /^Looked/.test(out[0]);
      let k = out.length - 1;
      while (k > 1 && join(out.slice(0, k).concat(['x other look-ups'])).length > 64) k--;
      const rest = out.length - k;
      return join(out.slice(0, k).concat([`${rest} other ${looked ? 'look-up' : 'step'}${rest === 1 ? '' : 's'}`]));
    }
    if (out.length > 3) out = out.slice(0, 2).concat([`${out.length - 2} more`]);
    return join(out);
  }
  function renderBatch(b) {
    b.steps.sort((x, y) => x.style.order - y.style.order);
    const say = x => (x.querySelector('.say') || {}).textContent || '';
    const consent = x => x.classList.contains('ask') || x.dataset.carded || /^(Asked you|Asked to make|You said|Key given|Made it one step|Allowed by)/.test(say(x));
    const work = b.steps.filter(x => !consent(x));
    b.li.classList.toggle('ask-only', !work.length);            // the card and the kept yes or no already say it
    const says = (work.length ? work : b.steps).map(say).filter(Boolean);
    const now = [...b.steps].reverse().find(x => x.classList.contains('doing'));
    const failedN = b.steps.filter(x => x.classList.contains('err')).length;
    b.li.querySelector('.act-text').textContent = b.live && now ? now.querySelector('.say').textContent
      : summarise(says) + (failedN ? `, ${failedN} didn’t work` : '');
    const sec = ((b.live ? nowMs() : b.end) - b.start) / 1000;
    b.li.querySelector('.act-time').textContent = b.live ? (S.timerText || stopwatch(sec)) : fmtDur(sec);
  }
  function tick() {                                // the live line's timer (and the plan's) between events
    if (S.batch && S.batch.live && S.batch.li.isConnected) renderBatch(S.batch);
    if (thinkingRow && thinkingRow.isConnected) { const t = thinkingRow.querySelector('.act-time'); if (t) t.textContent = S.timerText || stopwatch((nowMs() - (S.turnAt || S.now)) / 1000); }
    if (S.plan && S.plan.live) renderPlan(S.plan);
  }
  if (APP3) setInterval(() => { if (!S.frozen) tick(); }, 1000);

  // ── trace ──
  const sysColour = name => name || 'barnaby';
  function traceRow(kind, nameHtml, args, tag) {
    const li = el('li', 'tr ' + kind);
    const name = el('div', 'name'); name.innerHTML = nameHtml;
    const right = el('span', 'tag', tag || '');
    const body = el('div'); body.append(name); if (args) body.append(el('div', 'args', args));
    li.append(el('span', 'dot'), body, right, el('div', 'res'));
    li.addEventListener('click', () => li.classList.toggle('open'));
    trace.append(li);
    trace.scrollTop = trace.scrollHeight;
    return li;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function endpointFor(system, tool) {
    const s = S.systems.find(x => x.name === system);
    return s && s.endpoints.find(e => e.tool === tool);
  }

  // ── the household view: steps in plain words, technical detail folded under each ──
  const SVGNS = 'http://www.w3.org/2000/svg';
  function icon(name, cls) {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('class', 'ico' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true');
    const u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', '#i-' + name); s.append(u);
    return s;
  }
  const MARK = { doing: 'doing', done: 'done', ask: 'key', no: 'no', err: 'warn', new: 'room' };
  function setStep(li, state, say, sub, ico) {
    li.className = 'tr step ' + state + (li.classList.contains('past') ? ' past' : '') + (li.classList.contains('folded') ? ' folded' : '');
    if (ico) li.dataset.ico = ico;
    const mark = li.querySelector('.mark'); mark.textContent = '';
    mark.append(icon(state === 'done' || state === 'doing' || state === 'no' || state === 'err' ? MARK[state] : (li.dataset.ico || MARK[state] || 'done')));
    const body = li.querySelector('.body');
    let s = body.querySelector('.say'); if (!s) { s = el('div', 'say'); body.prepend(s); }
    if (say != null) s.textContent = say;
    let u = body.querySelector('.sub');
    if (sub) { if (!u) { u = el('div', 'sub'); s.after(u); } u.textContent = sub; } else if (sub === '' && u) u.remove();
    if (APP3 && BATCHES[li.dataset.b]) renderBatch(BATCHES[li.dataset.b]);
  }
  function addTech(li, text) {
    if (!li || !text) return;
    let pre = li.querySelector('.technical-body');
    if (!pre) { pre = el('pre', 'technical-body'); li.querySelector('.body').append(fold('tech', 'Details', pre)); }
    pre.textContent += (pre.textContent ? '\n' : '') + text;
  }
  function stepRow(state, say, sub, tech, ico) {
    const li = el('li', 'tr step');
    li.append(el('span', 'mark'), el('div', 'body'));
    setStep(li, state, say, sub, ico);
    addTech(li, tech);
    const b = APP3 ? (S.batch && S.batch.li.isConnected ? S.batch : openBatch()) : null;
    trace.append(li); stamp(li);
    if (b) { li.dataset.b = b.id; b.steps.push(li); li.classList.toggle('folded', !b.open); renderBatch(b); }
    trace.scrollTop = trace.scrollHeight;
    return li;
  }

  // the status says what he is doing now: "Looked at repair jobs…" (the step, once done) -> "Looking at repair jobs…"
  const NOW = { Looked: 'Looking', Gave: 'Giving', Added: 'Adding', Booked: 'Booking', Changed: 'Changing', Marked: 'Marking',
    Raised: 'Raising', Cancelled: 'Cancelling', Ordered: 'Ordering', Sent: 'Sending', Set: 'Setting', Made: 'Making',
    Moved: 'Moving', Updated: 'Updating', Created: 'Creating', Removed: 'Removing', Deleted: 'Deleting', Recorded: 'Recording',
    Assigned: 'Assigning', Used: 'Using', Checked: 'Checking', Texted: 'Texting', Emailed: 'Emailing', Notified: 'Notifying',
    Handed: 'Handing', Read: 'Reading', Ran: 'Running', Wrote: 'Writing', Joined: 'Joining', Found: 'Finding', Opened: 'Opening',
    Started: 'Starting', Restarted: 'Restarting', Finished: 'Finishing', Placed: 'Placing', Asked: 'Asking', Gave: 'Giving',
    Connected: 'Connecting', Fitted: 'Fitting', Paid: 'Paying', Received: 'Receiving', Adjusted: 'Adjusting', Raised: 'Raising',
    Took: 'Taking', Showed: 'Showing', Fetched: 'Fetching', Searched: 'Searching', Listed: 'Listing' };
  const doingNow = line => String(line || '').replace(/^\w+/, w => NOW[w] || w);
  const lowerFirst = s => (s ? s[0].toLowerCase() + s.slice(1) : s);
  const upperFirst = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function plainDay(v) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); if (!m) return String(v);
    const d = new Date(+m[1], m[2] - 1, +m[3]);
    return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  }
  function plainValue(k, v) {
    if (/(^|_)(day|date)$/.test(k)) return plainDay(v);
    if (/_id$/.test(k)) return `${k.slice(0, -3).replace(/_/g, ' ')} ${v}`;
    if (typeof v === 'string') return v.length > 48 ? `“${v.slice(0, 46)}…”` : v;
    if (typeof v === 'number') return `${k.replace(/_/g, ' ')} ${v}`;
    return '';
  }
  // the first clause of an ability's own description: "Repair jobs due on a given day. day is…" -> "Repair jobs due on a given day"
  const clause = desc => String(desc || '').replace(/\s*\([^)]*\)/g, '').split(/\.\s|\.$|:\s|,\s|;\s|\s(?:including|e\.g\.)\s/)[0].trim();
  const sentence = desc => String(desc || '').replace(/\s*\([^)]*\)/g, '').replace(/,?\s*e\.g\..*$/, '').split(/\.\s|\.$/)[0].trim();
  const VERB = { find: 'Looked for', search: 'Looked for', give: 'Gave', add: 'Added', book: 'Booked', change: 'Changed',
    mark: 'Marked', raise: 'Raised', cancel: 'Cancelled', order: 'Ordered', send: 'Sent', set: 'Set', make: 'Made', move: 'Moved',
    update: 'Updated', create: 'Created', remove: 'Removed', delete: 'Deleted', record: 'Recorded', assign: 'Assigned',
    text: 'Texted', email: 'Emailed', notify: 'Notified', hand: 'Handed', pay: 'Paid', receive: 'Received', adjust: 'Adjusted',
    place: 'Placed', list: 'Listed', show: 'Showed', fetch: 'Fetched' };
  function plainCall(d, ep) {
    const input = d.input || {}, used = new Set();
    const skill = /-k\d+$/.test(d.system || '');
    let what = skill ? (S.skillNames[d.tool] || upperFirst(d.tool.replace(/_/g, ' '))) : (clause(ep && ep.description) || upperFirst(d.tool.replace(/_/g, ' ')));
    what = what.replace(/\b(?:a|the) given (\w+)/, (m, w) => {        // "…due on a given day" + day -> "…due on Tue 24 Nov"
      const k = Object.keys(input).find(x => !used.has(x) && (x === w || x.startsWith(w) || (w === 'text' && typeof input[x] === 'string')));
      if (!k) return m;
      used.add(k); return plainValue(k, input[k]);
    });
    const one = /^One (.+)$/.exec(what);                                 // "One repair job" + job_id -> "repair job 4471"
    if (one) { const k = Object.keys(input).find(x => /_id$/.test(x)); if (k) { what = `${one[1]} ${input[k]}`; used.add(k); } }
    let line;
    if (skill) line = `Used “${what}”`;
    else {
      // "Text or email a customer" with channel sms -> "Texted a customer"; "… email" -> "Emailed a customer"
      const either = /^(\w+) or (\w+) (.+)$/.exec(what);
      if (either && VERB[either[1].toLowerCase()] && VERB[either[2].toLowerCase()]) {
        const ch = String(input.channel || '').toLowerCase();
        const pick = /mail/.test(ch) && /mail/i.test(either[2]) ? either[2] : either[1];
        what = `${pick} ${either[3]}`; used.add('channel');
      }
      const first = (what.split(' ')[0] || '').toLowerCase();
      line = VERB[first] && !/^\w+ or /.test(what) ? VERB[first] + what.slice(first.length)
        : ep && !ep.read_only ? upperFirst(what) : 'Looked at ' + lowerFirst(what);
    }
    const sub = Object.keys(input).filter(k => !used.has(k)).map(k => plainValue(k, input[k])).filter(Boolean).join(', ');
    return { line, sub };
  }
  function previewText(preview) {
    try { const j = JSON.parse(preview); return j.map ? j.map(x => x.text || '').join('\n') : preview; } catch (_) {
      // a preview cut short is no longer JSON: still unwrap the text it carries, so the record reads as the system wrote it
      const m = /^\[\{"type":\s*"text",\s*"text":\s*"([\s\S]*)$/.exec(preview || '');
      return m ? m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\') + ' …' : preview;
    }
  }
  function failed(preview) {           // a system's own "ok": false, when the preview is whole enough to read
    try { const j = JSON.parse(preview); const f = JSON.parse(j[0].text); return f && f.ok === false ? (f.error || f.detail || 'It didn’t work') : ''; } catch (_) { return ''; }
  }
  function buildLabel(tool, target) {
    if (/\bpytest\b(?!\.)|npm (run )?test|go test|cargo test|unittest/.test(target)) return 'Ran the checks';   // not pytest.ini
    if (/README|NOTES|CONTRIBUTING|\.md\b/i.test(target)) return 'Read the notes left with the code';
    if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) return 'Wrote the change';
    return 'Read the code';
  }
  const ING = { 'Ran the checks': 'Running the checks', 'Read the notes left with the code': 'Reading the notes left with the code',
    'Wrote the change': 'Writing the change', 'Read the code': 'Reading the code' };   // said while he is still at it
  const worktree = s => String(s || '').replace(/[A-Za-z]:[\\/][^"' ]*?worktree-[^\\/"' ]+[\\/]/g, '');

  // ── approval cards ──
  function renderDiff(diff) {
    const box = el('div', 'diff');
    for (const line of diff.split('\n')) {
      if (line.startsWith('diff --git')) { box.append(el('div', 'file', line.replace(/^diff --git a\/(\S+).*$/, '$1'))); continue; }
      if (/^(index |--- |\+\+\+ |new file mode)/.test(line)) continue;
      const cls = line.startsWith('@@') ? 'hunk' : line.startsWith('+') ? 'add' : line.startsWith('-') ? 'del' : '';
      box.append(el('div', 'ln ' + cls, line || ' '));
    }
    return box;
  }
  function diffSummary(diff) {
    const lines = diff.split('\n');
    const files = lines.filter(l => l.startsWith('diff --git')).length;
    const added = lines.filter(l => l.startsWith('+') && !l.startsWith('+++')).length;
    const removed = lines.filter(l => l.startsWith('-') && !l.startsWith('---')).length;
    return `The change, for whoever wants to read it: ${files} file${files === 1 ? '' : 's'}, ${added} line${added === 1 ? '' : 's'} added, ${removed ? removed + ' removed' : 'nothing removed'}.`;
  }
  // a folded section: technical detail and the change itself are there for whoever wants them, closed by default
  function fold(cls, label, body) {
    const d = el('details', 'fold ' + cls);
    d.append(el('summary', '', label), body);
    return d;
  }
  // what a card says, in the order a person needs it (the build summary's four lines are fixed: barnaby/build.py explain)
  function cardFacts(a) {
    const lines = String(a.detail || '').split('\n').map(s => s.trim()).filter(Boolean);
    const method = (/^(GET|POST|PUT|PATCH|DELETE)\b/.exec(a.technical || '') || [])[1];
    const eachTime = ['Each time', 'He still asks you before he does it.'];
    if (a.tier === 'build' && lines.length >= 4) {
      const fx = /^It (?:only )?reads (.+?),? and changes (.+?)\.?$/.exec(lines[1]);
      const rows = [['What it does', lines[0]]];
      if (fx) rows.push(['What it reads', upperFirst(fx[1]) + '.'], ['What it changes', upperFirst(fx[2]) + '.']);
      else rows.push(['What it touches', lines[1]]);
      rows.push(['Checks', lines[2]], ['If you change your mind', upperFirst(lines[3].replace(/^If you change your mind,\s*/i, ''))]);
      return { head: a.title, rows };
    }
    if (a.kind === 'unlock') return { head: a.title, rows: [['Why', lines.join(' ')]].concat(method && method !== 'GET' ? [eachTime] : []) };
    if (a.kind === 'compose') return { head: a.title, rows: [['What it does', lines.join(' ')], eachTime] };
    // a change: what will happen, then to what ("10 × Brake pads (Shimano resin, pair) with Madison"), then what it
    // costs; his question itself is in the conversation just above, and in the receipt
    if (a.tier === 'write') {
      const t = String(a.title || ''), i = t.indexOf(': ');
      return { head: i > 0 ? t.slice(0, i) : t, rows: (i > 0 ? [['', t.slice(i + 2)]] : []).concat((a.facts || []).filter(f => f && f[1])) };
    }
    return { head: a.title, rows: lines.length ? [['', lines.join(' ')]] : [] };
  }
  const KIND_ICON = { unlock: 'key', compose: 'passage', build: 'room', call: 'pen' };
  function bringIntoView(node) {
    const c = scroller.getBoundingClientRect(), r = node.getBoundingClientRect();
    const top = c.top + 24 + (APP3 && S.turnLive ? pin.firstChild.offsetHeight : 0);   // APP3: below the pinned request
    let delta = Math.max(0, r.bottom - c.bottom + 24);                     // show its foot (the buttons)…
    if (r.top - delta < top) delta = r.top - top;                          // …unless that would hide its head (APP3: even scrolling up)
    if (delta > 0 || (APP3 && delta < 0)) scroller.scrollBy({ top: delta, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  // Cards lead with the household's words: the plain title and summary (detail). The endpoint, the arguments,
  // the test line (technical) and the diff sit folded underneath.
  function showCard(a) {
    if (document.getElementById('card-' + a.id)) return;
    S.titles[a.id] = APP && a.tier === 'write' && a.detail ? plainAsk(a.detail) : a.title;
    if (HUMAN) return showCardHuman(a);
    const labels = { write: 'Confirm a change', grow: 'Barnaby would like a new ability', build: 'Barnaby made something new' };
    const card = el('div', 'card ' + a.tier); card.id = 'card-' + a.id;
    card.append(el('div', 'k', labels[a.tier] || 'Approval'), el('div', 'title', a.title));
    if (a.detail) card.append(el('div', 'detail', a.detail));
    if (a.diff) card.append(fold('change', 'See the change', renderDiff(a.diff)));
    if (a.technical) card.append(fold('technical', 'Technical detail', el('div', 'technical-body', a.technical)));
    const actions = el('div', 'actions');
    const yes = el('button', 'primary', a.tier === 'build' ? 'Yes, add it' : a.tier === 'grow' ? 'Yes, go ahead' : 'Approve');
    const no = el('button', '', a.tier === 'write' ? 'Decline' : 'Not now');
    yes.onclick = () => decide(a.id, true); no.onclick = () => decide(a.id, false);
    actions.append(yes, no, el('span', 'hint', a.voice_ok ? 'or say "yes"' : a.tier === 'build' ? 'a click, not by voice' : ''));
    card.append(actions);
    cards.append(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }
  function showCardHuman(a) {
    if (APP) return showCardApp(a);
    const f = cardFacts(a);
    const card = el('section', `card ${a.tier} k-${a.kind || 'call'}`); card.id = 'card-' + a.id;
    card.setAttribute('aria-label', f.head);
    const head = el('div', 'head'); head.append(icon(KIND_ICON[a.kind] || 'pen', 'kind'), el('h3', 'title', f.head));
    card.append(head);
    if (f.rows.length) {
      const dl = el('dl', 'facts');
      for (const [k, v] of f.rows) { const r = el('div', 'fact' + (k === 'Checks' ? ' checks' : '')); if (k) r.append(el('dt', '', k)); r.append(el('dd', '', v)); dl.append(r); }
      card.append(dl);
    }
    const actions = el('div', 'actions');
    const yes = el('button', 'primary', a.tier === 'build' ? 'Yes, add it' : a.tier === 'grow' ? 'Yes, go ahead' : 'Approve');
    const no = el('button', 'secondary', a.tier === 'write' ? 'Decline' : 'Not now');
    yes.onclick = () => decide(a.id, true); no.onclick = () => decide(a.id, false);
    actions.append(yes, no, el('span', 'hint', a.voice_ok ? 'Or just say “yes”.' : a.tier === 'build' ? 'A change like this needs a click, not a spoken yes.' : 'One click.'));
    card.append(actions);
    if (a.diff) {
      const body = el('div', 'change-body'); body.append(el('p', 'diff-sum', diffSummary(a.diff)), renderDiff(a.diff));
      const d = fold('change', 'See the change', body);
      d.addEventListener('toggle', () => {
        d.querySelector('summary').textContent = d.open ? 'Hide the change' : 'See the change';
        if (d.open) bringIntoView(d.nextElementSibling || d);      // the change and the fold under it, both in view
      });
      card.append(d);
    }
    if (a.technical) card.append(fold('technical', 'Technical detail', el('div', 'technical-body', a.technical)));
    cards.append(card);
    bringIntoView(card);
  }
  // APP: the card reads top to bottom the way a decision is made: what and why, the facts, the change and the
  // technical record for whoever wants them, and last the yes and the no, with how they may be given.
  function diffMeta(diff) {
    const lines = diff.split('\n');
    const files = lines.filter(l => l.startsWith('diff --git')).length;
    const added = lines.filter(l => l.startsWith('+') && !l.startsWith('+++')).length;
    const removed = lines.filter(l => l.startsWith('-') && !l.startsWith('---')).length;
    return `${files} file${files === 1 ? '' : 's'}, ${added} line${added === 1 ? '' : 's'} added, ${removed ? removed + ' removed' : 'nothing removed'}`;
  }
  function showCardApp(a) {
    if (APP3) return showChoiceCard(a);
    const f = cardFacts(a);
    let rows = f.rows, lede = '';
    if (rows.length && /^(What it does|Why|)$/.test(rows[0][0])) { lede = rows[0][1]; rows = rows.slice(1); }
    const card = el('section', `card ${a.tier} k-${a.kind || 'call'}`); card.id = 'card-' + a.id;
    card.setAttribute('aria-label', f.head);
    const head = el('div', 'head');
    if (APP3) {
      const hd = el('div', 'hd');
      hd.append(el('h3', 'title', f.head), el('span', 'kind-line', { unlock: 'A new key', compose: 'A shortcut', build: 'A new piece for the system' }[a.kind] || 'A change to your records'));
      head.append(icon(KIND_ICON[a.kind] || 'pen', 'kind'), hd);
    } else head.append(icon(KIND_ICON[a.kind] || 'pen', 'kind'), el('h3', 'title', f.head));
    card.append(head);
    if (lede) card.append(el('p', 'lede', lede));
    if (rows.length) {
      const dl = el('dl', 'facts');
      for (const [k, v] of rows) {
        const r = el('div', 'fact' + (k === 'Checks' ? ' checks' : ''));
        const dd = el('dd'); if (k === 'Checks') dd.append(icon('done', 'ok')); dd.append(document.createTextNode(v));
        r.append(el('dt', '', k), dd); dl.append(r);
      }
      card.append(dl);
    }
    if (a.diff) {
      const body = el('div', 'change-body'); body.append(renderDiff(a.diff));
      const d = fold('change', '', body), sum = d.querySelector('summary'), lab = el('span', 'lab', 'See the change');
      sum.append(lab, APP3 ? diffCounts(a.diff) : el('span', 'meta', diffMeta(a.diff)));
      d.addEventListener('toggle', () => {
        lab.textContent = d.open ? 'Hide the change' : 'See the change';
        if (d.open) bringIntoView(card);
      });
      card.append(d);
    }
    if (a.technical) card.append(fold('technical', 'Technical detail', el('div', 'technical-body', a.technical)));
    const actions = el('div', 'actions');
    const yes = el('button', 'primary', a.tier === 'build' ? 'Yes, add it' : a.tier === 'grow' ? 'Yes, go ahead' : 'Approve');
    const no = el('button', 'secondary', a.tier === 'write' ? 'Decline' : 'Not now');
    yes.type = no.type = 'button';
    yes.onclick = () => decide(a.id, true); no.onclick = () => decide(a.id, false);
    const hint = el('span', 'hint', a.voice_ok ? 'Or just say “yes”.' : a.tier === 'build' ? 'A change like this needs a click, not a spoken yes.'
      : a.kind === 'unlock' ? 'A new key needs a click, not a spoken yes.' : 'A new step like this needs a click, not a spoken yes.');
    actions.append(hint, no, yes);
    card.append(actions);
    if (APP3) closeBatch();
    cards.append(card); stamp(card);
    bringIntoView(card);
  }
  function diffCounts(diff) {                      // APP3: "3 files  +114 −0", the way a change is summarised
    const lines = diff.split('\n');
    const files = lines.filter(l => l.startsWith('diff --git')).length;
    const added = lines.filter(l => l.startsWith('+') && !l.startsWith('+++')).length;
    const removed = lines.filter(l => l.startsWith('-') && !l.startsWith('---')).length;
    const m = el('span', 'meta'); m.append(el('span', '', `${files} file${files === 1 ? '' : 's'}`), el('span', 'n-add', `+${added}`), el('span', 'n-del', `−${removed}`));
    m.setAttribute('aria-label', `${files} files, ${added} lines added, ${removed ? removed + ' removed' : 'nothing removed'}`);
    return m;
  }
  function plainAsk(t) {
    return upperFirst(String(t).trim().replace(/,?\s*shall I\??$/i, '').replace(/^I(?:'|’)ll\s+/, '').replace(/\.$/, ''));
  }
  async function decide(id, approved) {
    document.querySelectorAll(`#card-${id} button`).forEach(b => (b.disabled = true));
    await fetch(`/api/approvals/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approved, via: 'click' }) });
  }

  // ══ APP3: what he does, as objects ══
  // A choice card is headed by his question, names the exact thing, and says what a yes does. Its category (from the
  // approval's `category`, or worked out from its kind and arguments) picks the tile, the tier line, the body and the verb.
  const CATS = {
    key: { icon: 'key', tier: 'A new key', verb: 'give him the key', hint: 'A new key needs a click, not a spoken yes.' },
    shortcut: { icon: 'passage', tier: 'A shortcut', verb: 'make it one step', hint: 'A new step like this needs a click, not a spoken yes.' },
    build: { icon: 'room', tier: 'A new piece for the system', verb: 'add it', hint: 'A change like this needs a click, not a spoken yes.' },
    message: { icon: 'msg', tier: 'A text to a customer', verb: 'send it' },
    order: { icon: 'box', tier: 'An order to a supplier', verb: 'place the order' },
    record: { icon: 'pen', tier: 'A change to your records', verb: 'go ahead' },
  };
  S.cards = {}; S.cardCall = {}; S.callCard = {}; S.build = null; S.plan = null; S.owner = '';
  function techArgs(a) {                              // the arguments a write card carries in its technical record
    const t = String(a.technical || ''), n = t.indexOf('\n{'), i = n >= 0 ? n + 1 : t.startsWith('{') ? 0 : -1;   // the JSON starts a line (a path may hold {braces})
    if (i < 0) return null;
    try { return JSON.parse(t.slice(i)); } catch (_) { return null; }
  }
  const factOf = (a, name) => { const r = (a.facts || []).find(f => f && String(f[0]).toLowerCase() === name.toLowerCase()); return r ? r[1] : ''; };
  const titleParts = a => { const t = String(a.title || ''), i = t.indexOf(': '); return i > 0 ? [t.slice(0, i), t.slice(i + 2)] : [t, '']; };
  function category(a) {
    if (CATS[a.category]) return a.category;
    if (a.kind === 'unlock') return 'key';
    if (a.kind === 'compose') return 'shortcut';
    if (a.kind === 'build' || a.tier === 'build') return 'build';
    const args = techArgs(a) || {};
    if (typeof args.message === 'string' || factOf(a, 'Message')) return 'message';
    if (factOf(a, 'Item') || /^POST\b[^\n]*\borders?\b/i.test(a.technical || '') || /^Order\b/.test(a.title || '')) return 'order';
    return 'record';
  }
  const nameOnly = s => String(s || '').split(/\s*(?:<|·|\(|,\s*\d)/)[0].trim();
  function recipient(a) {
    const to = factOf(a, 'To'); if (to) return to;
    const thing = titleParts(a)[1];
    return thing ? thing.split(/,\s*[“"]/)[0].trim() : '';
  }
  const messageText = a => factOf(a, 'Message') || (techArgs(a) || {}).message || '';
  function supplierOf(a) {
    const f = factOf(a, 'From'); if (f) return f;
    const m = /\bfrom ([A-Z][\w&'.-]*(?: [A-Z][\w&'.-]*)*)/.exec(a.detail || '');
    return m ? m[1] : '';
  }
  function currency() {                              // the system's currency, as a symbol ("£"), from /api/state
    const c = (S.systems[0] || {}).currency || '';
    if (!c || !/^[A-Z]{3}$/.test(c)) return c;
    try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: c }).formatToParts(0).find(p => p.type === 'currency').value; } catch (_) { return ''; }
  }
  const money = v => { v = String(v || '').trim(); return /^[\d.,]+$/.test(v) && currency() ? currency() + v : v; };
  // only a fact about money takes the currency: "Cost 65.00" is £65.00, but "Job 4481" stays a job number
  const COSTLY = /^(cost|costs|price|total|amount|each|paid|charge|fee|deposit|balance|subtotal|refund)\b/i;
  const factValue = (k, v) => (COSTLY.test(String(k || '').trim()) ? money(v) : v);
  function costOf(a) {                               // "£65.00 (£6.50 each)" or "6.50 each, 65.00 in all" -> {total, each}
    const c = factOf(a, 'Cost'); if (!c) return null;
    let m = /^\s*(\S+)\s*\((.+?)\)\s*$/.exec(c);
    if (m) return { total: money(m[1]), each: /\p{Sc}/u.test(m[2]) ? m[2] : m[2].replace(/([\d.,]+)/, x => money(x)) };
    m = /([\d.,]+)\s*each,\s*([\d.,]+)\s*in all/.exec(c);
    if (m) return { total: money(m[2]), each: `${money(m[1])} each` };
    return { total: money(c), each: '' };
  }
  const itemOf = a => factOf(a, 'Item') || titleParts(a)[1] || a.title || '';
  function askOf(a, cat) {                           // his question, first person; the backend's `ask` when it sends one
    if (a.ask) return a.ask;
    const [action, thing] = titleParts(a), t = String(a.title || '');
    if (cat === 'key') return /^Let Barnaby /.test(t) ? `May I ${t.slice(12)}?` : `May I have the key to ${lowerFirst(t)}?`;
    if (cat === 'build') return /^Add /.test(t) ? `May I ${lowerFirst(t)}?` : t;
    if (cat === 'shortcut') return `May I make you a shortcut: ${lowerFirst(t)}?`;
    if (cat === 'message') { const to = nameOnly(recipient(a)); return to ? `May I text ${to}?` : 'May I send this text?'; }
    if (cat === 'order') { const s = supplierOf(a); return `May I order ${itemOf(a)}${s ? ' from ' + s : ''}?`; }
    return `May I ${lowerFirst(action)}${thing ? ': ' + thing : ''}?`;
  }
  const opensOf = a => (Array.isArray(a.opens) ? a.opens : a.opens ? [a.opens] : []);
  function thingOf(a, cat) {                         // the exact thing, for the kept line and the receipt
    if (cat === 'key') return opensOf(a).length ? listText(opensOf(a)) : lowerFirst(String(a.title || '').replace(/^Let Barnaby /, ''));
    if (a.thing) return a.thing;
    if (a.ask && !/^May I /.test(a.ask)) return a.ask.replace(/\?$/, '');
    if (cat === 'message') return nameOnly(recipient(a));
    if (cat === 'order') { const s = supplierOf(a); return itemOf(a) + (s ? ' from ' + s : ''); }
    const [action, thing] = titleParts(a);
    return thing ? `${action}: ${thing}` : action;
  }
  function tierLine(a, cat) {
    if (cat === 'message' && /mail/i.test(String((techArgs(a) || {}).channel || ''))) return 'An email to a customer';
    return CATS[cat].tier;
  }
  // a key's button says what you're agreeing to in your own words ("Yes, allow it"); the film keeps "Give him the key"
  const verbLabel = (a, cat) => { const v = a.verb || CATS[cat].verb; return cat === 'key' ? (FILM ? upperFirst(v) : 'Yes, allow it') : `Yes, ${v}`; };
  // what a key opens and what stays locked: from the approval (opens, stays_locked), else from the system's own list
  function endpointOfCard(a) {
    const m = /^(GET|POST|PUT|PATCH|DELETE) (\S+)/.exec(a.technical || ''); if (!m) return null;
    const key = `${m[1]} ${m[2]}`;
    for (const s of S.systems) { const e = s.endpoints.find(x => x.key === key); if (e) return { sys: s, ep: e }; }
    return { sys: null, ep: { key, method: m[1], path: m[2] } };
  }
  const areaOf = path => (String(path || '').split('/').filter(x => x && x !== 'api' && !x.startsWith('{'))[0] || '');
  function staysLocked(a) {
    if (Array.isArray(a.stays_locked)) return a.stays_locked;
    const f = endpointOfCard(a); if (!f || !f.sys) return [];
    const area = areaOf(f.ep.path);
    return f.sys.endpoints.filter(e => e.key !== f.ep.key && !e.exposed && !e.read_only && areaOf(e.path) === area)
      .map(e => lowerFirst(sentence(e.description) || e.tool.replace(/_/g, ' '))).slice(0, 3);
  }
  function plainTool(tool) {                         // a step of a shortcut, as a person would name it
    const ep = S.systems.flatMap(s => s.endpoints).find(e => e.tool === tool);
    if (!ep) return upperFirst(String(tool || '').replace(/^.*__/, '').replace(/_/g, ' '));
    let w = clause(ep.description) || ep.tool.replace(/_/g, ' ');
    const either = /^(\w+) or (\w+) (.+)$/.exec(w); if (either) w = `${either[1]} ${either[3]}`;
    w = w.replace(/^One /, 'Look up the ').replace(/^(\w+) an? /, '$1 the ');
    if (ep.read_only && !/^(Look|Find|Search|List|Show)/i.test(w)) w = 'Look up ' + lowerFirst(w);
    return upperFirst(w);
  }
  function chainNodes(list) {
    const ol = el('ol', 'chain'); ol.setAttribute('aria-label', 'The steps it joins');
    list.forEach((t, n) => { const li = el('li', 'node'); li.append(el('span', 'w', plainTool(t))); li.setAttribute('aria-label', `Step ${n + 1}: ${plainTool(t)}`); ol.append(li); });
    return ol;
  }
  function checksOf(text, card) {                    // "Theo's 19 checks still pass, and so do the 5 new ones."
    const b = S.build || {}, c = (card && card.checks) || b.checks || {}, t = b.tested || {};
    const m = /(?:([A-Z][\w-]*)['’]s )?(\d+) checks? still pass(?:es)?,? and so do(?:es)? the (\d+) new/.exec(text || b.summary || '');
    const who = (m && m[1]) || S.owner || '';
    let theirs = c.theirs ?? t.theirs ?? (b.baseline && b.baseline.total || null) ?? (m ? +m[2] : null);
    let add = c.new ?? t.new ?? (m ? +m[3] : null);
    const p = /(\d+) passed/.exec(t.result || '');
    let total = c.total ?? t.total ?? (theirs != null && add != null ? theirs + add : p ? +p[1] : null);
    let passed = c.passed ?? (t.total != null && t.failed != null ? t.total - t.failed : null) ?? (p ? +p[1] : total);
    if (total == null) return null;
    return { total, passed: passed ?? total, theirs, add, who };
  }
  function tally(ch, onCopy) {
    const ok = ch.passed === ch.total;
    const d = el('div', 'tally' + (ok ? ' ok' : ' bad'));
    const big = el('div', 'tally-big'); big.append(icon(ok ? 'done' : 'warn'), el('b', '', `${ch.passed} of ${ch.total} checks pass`));
    const parts = [];
    if (ch.theirs != null && ch.add != null) parts.push(`${ch.who ? ch.who + '’s' : 'Its own'} ${ch.theirs} and ${ch.add} new`);
    if (onCopy) parts.push(parts.length ? 'run on a copy' : 'Run on a copy');
    d.append(big); if (parts.length) d.append(el('span', 'tally-sub', parts.join(', ')));
    return d;
  }
  function diffFiles(diff) {
    const out = []; let cur = null;
    for (const l of String(diff || '').split('\n')) {
      if (l.startsWith('diff --git')) { cur = { path: l.replace(/^diff --git a\/(\S+).*$/, '$1'), added: 0, removed: 0 }; out.push(cur); }
      else if (cur && l.startsWith('+') && !l.startsWith('+++')) cur.added++;
      else if (cur && l.startsWith('-') && !l.startsWith('---')) cur.removed++;
    }
    return out;
  }
  function filesList(files) {
    const ul = el('ul', 'file-list');
    for (const f of files) {
      const li = el('li'); li.append(techName(f.path), el('span', 'n-add', `+${f.added}`));
      if (f.removed) li.append(el('span', 'n-del', `−${f.removed}`));
      ul.append(li);
    }
    return ul;
  }
  function factRows(rows) {                          // [label, value (text or node), class, icon]
    const dl = el('dl', 'facts');
    for (const [k, v, cls, ico] of rows) {
      if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
      const r = el('div', 'fact' + (cls ? ' ' + cls : ''));
      const dt = el('dt'); if (ico) dt.append(icon(ico)); dt.append(document.createTextNode(k));
      const dd = el('dd'); dd.append(typeof v === 'string' ? document.createTextNode(v) : v);
      r.append(dt, dd); dl.append(r);
    }
    return dl;
  }
  const listText = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0] || '');
  function buildFacts(a) {                           // the four fixed lines of barnaby/build.py explain
    const lines = String(a.detail || '').split('\n').map(s => s.trim()).filter(Boolean);
    const fx = /^It (?:only )?reads (.+?),? and changes (.+?)\.?$/.exec(lines[1] || '');
    return { does: lines[0] || '', reads: fx ? upperFirst(fx[1]) + '.' : '', changes: fx ? upperFirst(fx[2]) + '.' : (lines[1] || ''),
      checks: lines[2] || '', undo: lines[3] ? upperFirst(lines[3].replace(/^If you change your mind,\s*/i, '')) : '' };
  }

  function showChoiceCard(a) {
    const cat = category(a), C = CATS[cat], ask = askOf(a, cat);
    S.cards[a.id] = { a, cat };
    const card = el('section', `card choice cat-${cat} k-${a.kind || 'call'}`); card.id = 'card-' + a.id; card.dataset.cat = cat;
    card.setAttribute('aria-label', ask);
    const head = el('div', 'head'), tile = el('span', 'tile'); tile.append(icon(C.icon));
    const hd = el('div', 'hd'); hd.append(el('h3', 'title ask', ask), el('span', 'kind-line', tierLine(a, cat)));
    head.append(tile, hd); card.append(head);
    const body = el('div', 'body');
    if (cat === 'key') {
      if (a.detail) body.append(el('p', 'lede', a.detail));
      const f = endpointOfCard(a), opens = opensOf(a).length ? opensOf(a) : [thingOf(a, cat)];
      const writes = f && f.ep.method && f.ep.method !== 'GET';
      body.append(factRows([['Opens', upperFirst(listText(opens)), 'opens', 'can'], ['Stays locked', upperFirst(listText(staysLocked(a))), 'locked', 'lock'],
        ['Each time', writes || opensOf(a).length ? 'I’ll still ask you first.' : '', 'each', 'key']]));
    } else if (cat === 'message') {
      const sms = el('div', 'sms'), to = recipient(a), text = messageText(a);
      const top = el('div', 'sms-to'); top.append(el('span', 'k', 'To'), el('b', '', nameOnly(to) || 'the customer'));
      const extra = to.slice(nameOnly(to).length).replace(/^\s*[<·(,]\s*|[>)]\s*$/g, '').trim(); if (extra) top.append(el('span', 'num', extra));
      sms.append(top, el('p', 'sms-bubble', text || plainAsk(a.detail || a.title)));
      const job = (techArgs(a) || {}).job_id; if (job) sms.append(el('span', 'sms-meta', `About job ${job}`));
      body.append(sms);
    } else if (cat === 'order') {
      const cost = costOf(a), slip = el('div', 'slip');
      slip.append(factRows([['Item', itemOf(a)], ['From', supplierOf(a)]]));
      if (cost) { const t = el('div', 'slip-total'); t.append(el('span', 'k', 'Cost'), el('b', 'v', cost.total), el('span', 'each', cost.each)); slip.append(t); }
      body.append(slip);
    } else if (cat === 'shortcut') {
      if (a.detail) body.append(el('p', 'lede', a.detail));
      const chain = (Array.isArray(a.chain) && a.chain.length ? a.chain : S.composeChain || S.lastChain || []);
      if (chain.length > 1) body.append(chainNodes(chain));
      body.append(factRows([['Each time', 'I’ll still ask you first.', 'each', 'key']]));
    } else if (cat === 'build') {
      const f = buildFacts(a);
      if (f.does) body.append(el('p', 'lede', f.does));
      const ch = checksOf(f.checks, a); if (ch) body.append(tally(ch, true));
      body.append(factRows([['What it reads', f.reads], ['What it changes', f.changes], ['If you change your mind', f.undo]].concat(ch ? [] : [['Checks', f.checks, 'checks']])));
    } else {
      const rows = (a.facts || []).filter(r => r && r[1]).map(r => [r[0], factValue(r[0], r[1])]);
      if (rows.length) body.append(factRows(rows));
      if (Array.isArray(a.chain) && a.chain.length > 1) body.append(chainNodes(a.chain));
    }
    card.append(body);
    if (a.diff) {
      const files = (Array.isArray(a.files) && a.files.length && a.files) || (S.build && S.build.files) || diffFiles(a.diff);
      const fb = el('div', 'change-body'); fb.append(renderDiff(a.diff));
      const d = fold('change', '', fb), sum = d.querySelector('summary'), lab = el('span', 'lab', 'See the change');
      const m = el('span', 'meta'); const add = files.reduce((n, x) => n + x.added, 0), del = files.reduce((n, x) => n + x.removed, 0);
      m.append(el('span', '', `${files.length} file${files.length === 1 ? '' : 's'}`), el('span', 'n-add', `+${add}`), el('span', 'n-del', `−${del}`));
      m.setAttribute('aria-label', `${files.length} files, ${add} lines added, ${del ? del + ' removed' : 'nothing removed'}`);
      sum.append(lab, m);
      d.addEventListener('toggle', () => { lab.textContent = d.open ? 'Hide the change' : 'See the change'; if (d.open) bringIntoView(card); });
      card.append(d);
    }
    if (a.technical) card.append(fold('technical', 'Technical detail', el('div', 'technical-body', a.technical)));
    const actions = el('div', 'actions');
    const yes = el('button', 'primary', verbLabel(a, cat)), no = el('button', 'secondary', 'Not now');
    yes.type = no.type = 'button';
    yes.onclick = () => decide(a.id, true); no.onclick = () => decide(a.id, false);
    actions.append(el('span', 'hint', a.voice_ok ? 'Or just say “yes”.' : C.hint || 'A change like this needs a click, not a spoken yes.'), no, yes);
    card.append(actions);
    closeBatch();
    cards.append(card); stamp(card);
    announce(`${ask} ${a.voice_ok ? 'Say yes, or' : ''} choose ${verbLabel(a, cat)} or Not now.`);
    bringIntoView(card);
  }

  // once answered, a card becomes one kept line (a key, a text, a change, a shortcut, any "not now"),
  // or a receipt (an order, a new piece): the decision and what it did, in the place the question was asked
  function settleCard(id, yes, via) {
    const info = S.cards[id], card = document.getElementById('card-' + id);
    if (!info || !card) return false;
    const { a, cat } = info;
    let out;
    if (yes && cat === 'build') out = buildReceipt(a, via);
    else if (yes && cat === 'order') out = orderReceipt(a, via);
    else out = keptLine(a, cat, yes, via);
    out.style.order = card.style.order;
    card.remove(); (out.tagName === 'LI' ? messages : cards).append(out);
    return true;
  }
  function stampTime(n, key) {                       // the time on a receipt or a kept line (film: per card, clock())
    const t = el('span', 'stamp', (key && S.clockKeys[key]) || clock()); t.dataset.ts = S.now; if (key) t.dataset.key = key; n.append(t); return t;
  }
  function keptLine(a, cat, yes, via) {
    const li = el('li', `msg decision kept ${yes ? 'yes' : 'no'} cat-${cat}`); li.dataset.who = 'You'; li.dataset.turn = S.turn;
    const text = el('div', 'text'), thing = thingOf(a, cat);
    let said = yes ? 'You said yes' : 'Not now', what = thing;
    if (yes && cat === 'key') said = 'Key given';
    if (yes && cat === 'message') { said = `Sent to ${nameOnly(recipient(a)) || 'the customer'}`; what = messageText(a) ? `“${messageText(a)}”` : ''; }
    if (yes && cat === 'shortcut') { said = 'You said yes to a shortcut'; what = a.title || thing; }
    if (!yes && cat === 'message') what = `the text to ${nameOnly(recipient(a)) || 'the customer'}`;
    const w0 = (/^([A-Z][a-z]+)/.exec(what || '') || [])[1] || '';     // a verb or a gerund reads on after the colon in lower case
    if (w0 && !(yes && /^(message|shortcut)$/.test(cat)) && (VERB[w0.toLowerCase()] || /ing$/.test(w0))) what = lowerFirst(what);
    text.append(el('b', 'said', said)); if (what) text.append(el('span', 'sep', ': '), el('span', 'thing', what));
    if (via === 'voice') text.append(el('span', 'via', ' (by voice)'));
    if (via === 'auto') { const v = el('span', 'via', ' ('); v.append(settingsLink('allowed by your settings', 'approvals'), ')'); text.append(v); }
    li.append(text); stampTime(li, a.id);
    return li;
  }
  function receiptShell(cat, title, sub, a) {
    const r = el('section', `receipt cat-${cat}`); r.id = 'card-' + a.id; r.dataset.cat = cat;
    const head = el('div', 'head'), tile = el('span', 'tile'); tile.append(icon(CATS[cat].icon), icon('done', 'badge'));
    const hd = el('div', 'hd'); hd.append(el('h3', 'title', title), el('span', 'kind-line', sub));
    head.append(tile, hd); r.append(head);
    const right = el('div', 'r-right'); head.append(right); stampTime(right, a.id);
    r.setAttribute('aria-label', title);
    return r;
  }
  const viaText = via => (via === 'voice' ? 'with your spoken yes' : via === 'auto' ? 'allowed by your settings' : 'with your click');
  function orderReceipt(a, via) {
    const cost = costOf(a), item = itemOf(a), from = supplierOf(a);
    const r = receiptShell('order', 'Placing the order', `${upperFirst(viaText(via))}`, a);
    if (cost) { const t = el('b', 'big', cost.total); r.querySelector('.r-right').prepend(t); }
    r.append(factRows([['Item', item, 'item'], ['From', from, 'from'], ['Each', cost && cost.each ? cost.each.replace(/\s*each$/, '') : '']]));
    S.cards[a.id].receipt = r;
    const call = S.cardCall[a.id], row = call && S.calls.get(call);
    if (row && row._data) fillOrder(a.id, row._data);
    return r;
  }
  function fillOrder(id, data) {                     // the order's own record: its number, its supplier, its state
    const info = S.cards[id]; if (!info || !info.receipt) return;
    const r = info.receipt, d = data && (data.order || data.purchase_order || data);
    if (!d || d.ok === false) { r.querySelector('.title').textContent = 'The order didn’t go through'; r.classList.add('failed'); return; }
    const no = d.purchase_order_id ?? d.order_id ?? d.po_id ?? d.id;
    r.querySelector('.title').textContent = no != null ? `Order no. ${no} placed` : 'Order placed';
    // the item by the order's own name for it ("10 × Brake pads (Shimano resin, pair)", not the card's "10 × part 1")
    const part = typeof d.part === 'string' ? d.part : d.part_name || d.item_name, item = r.querySelector('.fact.item dd');
    if (part && item) item.textContent = `${num(d.quantity) != null ? num(d.quantity) + ' × ' : ''}${part}`;
    const from = r.querySelector('.fact.from dd'); if (d.supplier && from && !from.textContent) from.textContent = d.supplier;
    if (d.supplier && !r.querySelector('.fact.from')) r.querySelector('.facts').append(factRows([['From', d.supplier, 'from']]).firstChild);
  }
  function buildReceipt(a, via) {
    const b = S.build || (S.build = {}), f = buildFacts(a), name = b.name || S.built || '';
    const r = receiptShell('build', `Adding it to ${b.title || 'the system'}`, upperFirst(`${name ? name + ', ' : ''}${viaText(via)}`), a);
    const ch = checksOf(f.checks, a); if (ch) r.append(tally(ch, false));
    const files = (Array.isArray(a.files) && a.files) || b.files || diffFiles(a.diff);
    r.append(factRows([['Reads', f.reads], ['Changes', f.changes], ['Files', files.length ? filesList(files) : '', 'files'],
      ['To undo', undoLine(), 'undo']]));
    b.receipt = r;
    return r;
  }
  function undoLine() {                              // the commit to revert, for whoever looks after the code; live, Undo does it
    const b = S.build || {}, c = b.commit, span = el('span');
    const msg = c && c.message ? String(c.message).split('\n')[0].replace(/\s*\(written by Barnaby, approved\)$/, '') : b.method ? `Add ${b.method} ${b.path}` : '';
    span.append('Revert ', c ? 'commit ' : 'Barnaby’s commit');
    if (c) span.append(el('code', 'sha', c.short || String(c.sha || '').slice(0, 7)));
    if (msg) span.append(` “${msg}”`);
    if (APP3 && LIVE && c && c.sha) span.append(' ', quietAction('Undo', 'can', { kind: 'build', sys: b.system || (S.systems[0] || {}).name, id: c.sha }, 'inline'));
    return span;
  }

  // ── the build (and a connection) as a live plan that ticks off ──
  const BUILD_STEPS = () => {
    const who = S.owner ? `${S.owner}’s` : 'its own';
    return [['copy', 'Make a copy', 'Making a copy'], ['baseline', `Run ${who} checks on the copy`, `Running ${who} checks on the copy`],
      ['read', 'Read how it stores things', 'Reading how it stores things'], ['write', 'Write the new piece', 'Writing the new piece'],
      ['test', 'Write new checks', 'Writing new checks'], ['check', 'Run every check', 'Running every check'],
      ['yes', 'Wait for your yes', 'Waiting for your yes'], ['add', 'Add it and restart', 'Adding it and restarting'],
      ['find', 'Find it again', 'Finding it again']];
  };
  const CONNECT_STEPS = [['start', 'Start it', 'Starting it'], ['read', 'Read its code', 'Reading its code'],
    ['open', 'Open what only looks things up', 'Opening what only looks things up']];
  function makePlan(kind, title, steps) {
    closeBatch();
    const li = el('li', `plan live plan-${kind}`);
    const head = el('button', 'plan-head'); head.type = 'button'; head.setAttribute('aria-expanded', 'true');
    const t = el('span', 'plan-title'); t.append(el('b', 'plan-name', title), el('span', 'plan-now', ''));
    const side = el('span', 'plan-side'); side.append(el('span', 'plan-time', ''), el('span', 'plan-step', ''));
    head.append(markSVG(true), t, side, icon('chev', 'plan-chev'));
    const bar = el('div', 'plan-bar'); bar.setAttribute('aria-hidden', 'true');
    const ol = el('ol', 'plan-steps');
    const rows = steps.map(([key, label, doing]) => {
      const r = el('li', 'ps todo'); r.append(el('span', 'ps-mark'), el('span', 'ps-label', label), el('span', 'ps-sub', ''), el('span', 'ps-time', ''));
      ol.append(r); bar.append(el('i')); return { key, label, doing, li: r, state: 'todo', t0: null, t1: null, sub: '' };
    });
    li.append(head, bar, ol);
    const p = { kind, li, rows, t0: nowMs(), live: true, open: true, phase: -1, files: { read: [], write: [], test: [] }, builds: 0 };
    head.onclick = () => planOpen(p, !p.open);
    trace.append(li); stamp(li);
    S.plan = p; document.body.classList.add('planning');
    renderPlan(p);
    return p;
  }
  function planOpen(p, open) {
    p.open = open; p.li.classList.toggle('shut', !open); p.li.querySelector('.plan-head').setAttribute('aria-expanded', String(open));
  }
  function planStep(p, key, state, sub) {
    const n = p.rows.findIndex(r => r.key === key); if (n < 0) return;
    const now = nowMs();
    if (state === 'doing') p.rows.forEach((r, k) => {          // a checklist goes forward: what came before is done
      if (k < n && (r.state === 'todo' || r.state === 'doing')) { if (r.t0 == null) r.t0 = now; r.t1 = now; r.state = 'done'; }
    });
    const r = p.rows[n];
    if (state === 'doing' && r.state !== 'doing') r.t0 = now;
    if (state !== 'doing' && state !== 'todo') { if (r.t0 == null) r.t0 = now; r.t1 = now; }
    r.state = state; if (sub != null) r.sub = sub;
    renderPlan(p);
  }
  const PS_ICON = { done: 'done', err: 'warn', no: 'no', skip: 'no', todo: 'dot', doing: 'doing' };
  function renderPlan(p) {
    const cur = p.rows.findIndex(r => r.state === 'doing' || r.state === 'err');
    p.rows.forEach((r, k) => {
      r.li.className = 'ps ' + r.state;
      const m = r.li.querySelector('.ps-mark');
      if (m.dataset.s !== r.state) { m.textContent = ''; m.append(icon(PS_ICON[r.state] || 'dot')); m.dataset.s = r.state; }
      r.li.querySelector('.ps-label').textContent = r.state === 'doing' ? r.doing : r.label;
      r.li.querySelector('.ps-sub').textContent = r.sub || '';
      r.li.querySelector('.ps-time').textContent = r.state === 'doing' ? stopwatch((nowMs() - r.t0) / 1000)
        : r.t1 != null && r.t0 != null && r.t1 - r.t0 >= 1000 ? fmtDur((r.t1 - r.t0) / 1000) : '';
      p.li.querySelector('.plan-bar').children[k].className = r.state;
    });
    const row = p.rows[cur];
    p.li.querySelector('.plan-now').textContent = p.live ? (row ? (row.state === 'err' ? row.label : row.doing) : '') : p.doneText || '';
    p.li.querySelector('.plan-step').textContent = p.live && row ? `Step ${cur + 1} of ${p.rows.length}` : `${p.rows.filter(r => r.state === 'done').length} of ${p.rows.length} steps`;
    p.li.querySelector('.plan-time').textContent = p.live ? (S.timerText || stopwatch((nowMs() - p.t0) / 1000)) : fmtDur(((p.t1 || nowMs()) - p.t0) / 1000);
  }
  function finishPlan(p, text, name) {
    if (!p || !p.live) return;
    p.rows.forEach(r => { if (r.state === 'doing') { r.state = 'done'; r.t1 = nowMs(); } });
    p.live = false; p.t1 = nowMs(); p.doneText = text;
    if (name) p.li.querySelector('.plan-name').textContent = name;
    p.li.classList.remove('live'); document.body.classList.remove('planning');
    renderPlan(p);
  }
  function buildPhase(d) {
    if (d.phase) return d.phase;
    const t = String(d.target || '');
    if (/\bpytest\b(?!\.)|npm (run )?test|go test|cargo test|unittest/.test(t)) return 'check';
    if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(d.tool)) return /(^|[\\/])tests?[\\/]|(^|[\\/])test_[^\\/]*$|_test\.\w+$|\.test\.\w+$/.test(t) ? 'test' : 'write';
    return 'read';
  }
  const base = p => String(p).split(/[\\/]/).pop();
  const fileSub = list => { const u = [...new Set(list)]; return u.length > 3 ? `${u.slice(0, 2).join(', ')} and ${u.length - 2} more files` : u.join(', '); };
  function planBuildStep(p, d) {
    const phase = buildPhase(d), t = String(d.target || '');
    const order = ['read', 'write', 'test'], n = order.indexOf(phase);
    if (phase === 'read') { if (/README|NOTES|\.md\b/i.test(t)) p.notes = true; else if (d.tool === 'Read') p.files.read.push(base(t)); }
    if (phase === 'write' || phase === 'test') p.files[phase].push(t.replace(/\\/g, '/'));
    if (phase === 'check') p.checkRuns = (p.checkRuns || 0) + 1;
    if (n > p.phase) { p.phase = n; planStep(p, phase, 'doing'); }
    const readSub = [p.notes ? `${S.owner ? S.owner + '’s' : 'the'} notes` : '', fileSub(p.files.read)].filter(Boolean).join(', ');
    p.rows.find(r => r.key === 'read').sub = readSub;
    p.rows.find(r => r.key === 'write').sub = fileSub(p.files.write.map(base));
    p.rows.find(r => r.key === 'test').sub = fileSub(p.files.test.map(base));
    renderPlan(p);
  }

  // ── results as objects: hours against capacity, the jobs due (the short one flagged), else a small table ──
  function parsePreview(preview) {                    // a whole preview (a short write result) is still JSON
    try {
      const j = JSON.parse(preview), parts = (Array.isArray(j) ? j : [j]).map(x => (x && x.text != null ? JSON.parse(x.text) : x));
      return parts.length === 1 ? parts[0] : parts;
    } catch (_) { return null; }
  }
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  function listIn(data) {                            // the list a result carries: itself, or its first list of records
    if (Array.isArray(data)) return data.filter(isObj).length === data.length && data.length ? data : null;
    if (isObj(data)) for (const v of Object.values(data)) if (Array.isArray(v) && v.length && v.every(isObj)) return v;
    return null;
  }
  const num = v => (typeof v === 'number' ? v : v != null && v !== '' && !isNaN(+v) ? +v : null);
  function workloadOf(data) {
    const list = listIn(data); if (!list) return null;
    const k = o => Object.keys(o);
    const capK = k(list[0]).find(x => /capacity/i.test(x)), hrsK = k(list[0]).find(x => /workload|booked/i.test(x) && num(list[0][x]) != null);
    const nameK = ['mechanic', 'name', 'who', 'person'].find(x => typeof list[0][x] === 'string');
    if (!capK || !hrsK || !nameK) return null;
    return { rows: list.map(o => ({ name: o[nameK], hours: num(o[hrsK]) || 0, cap: num(o[capK]) || 0 })),
      from: data.week_start, to: data.week_end };
  }
  const half = h => { const w = Math.floor(h), f = Math.round((h - w) * 4) / 4; return `${w || (f ? '' : '0')}${f === .5 ? '½' : f === .25 ? '¼' : f === .75 ? '¾' : ''}`; };
  function workloadSticker(w) {
    const box = el('li', 'sticker workload');
    const title = w.from && w.to ? `Booked this week, ${plainDay(w.from)} to ${plainDay(w.to)}` : 'Booked this week';
    box.append(el('h4', 'st-title', title));
    const max = Math.max(...w.rows.map(r => Math.max(r.hours, r.cap)), 1);
    const ul = el('ul', 'bars');
    for (const r of w.rows) {
      const over = r.hours - r.cap;
      const li = el('li', 'bar-row' + (over > 0 ? ' over' : ''));
      const track = el('span', 'track'); track.style.width = `${100 * r.cap / max}%`;
      const fill = el('span', 'fill'); fill.style.width = `${100 * Math.min(r.hours, r.cap) / max}%`;
      const bar = el('span', 'bar'); bar.append(track, fill);
      if (over > 0) { const o = el('span', 'overflow'); o.style.left = `${100 * r.cap / max}%`; o.style.width = `${100 * over / max}%`; bar.append(o); }
      const cap = el('span', 'cap'); cap.style.left = `${100 * r.cap / max}%`; bar.append(cap);
      const label = el('span', 'hrs'); label.append(el('b', '', `${half(r.hours)} h`), ` of ${half(r.cap)}`);
      if (over > 0) label.append(', ', el('b', 'over-by', `${half(over)} h over`));
      li.append(el('span', 'who', r.name), bar, label);
      li.setAttribute('aria-label', `${r.name}: ${r.hours} hours of ${r.cap}${over > 0 ? `, ${over} over` : ''}`);
      ul.append(li);
    }
    box.append(ul);
    return box;
  }
  function jobsOf(data) {
    const list = isObj(data) && data.job_id != null && !data.job ? [data] : listIn(data);
    return list && list.every(o => (o.job_id != null || o.id != null) && (o.work || o.customer)) ? list : null;
  }
  function jobsSticker(list, items) {
    const short = {};                                 // job -> what it's short of, from the job records he read after
    for (const it of items) {
      const d = it.data; if (!isObj(d) || !isObj(d.job) || !Array.isArray(d.parts)) continue;
      const lack = d.parts.filter(p => num(p.qty_needed) != null && num(p.in_stock) != null && num(p.qty_needed) > num(p.in_stock));
      if (lack.length) short[d.job.job_id] = lack.map(p => `needs ${p.qty_needed} ${lowerFirst(p.name)}, only ${p.in_stock} in stock`).join('; ');
    }
    for (const j of list) if (j.short || j.flag) short[j.job_id ?? j.id] = j.short || j.flag;
    const box = el('li', 'sticker jobs');
    const day = list[0].due_date ? plainDay(list[0].due_date) : '';
    const h = el('h4', 'st-title', day ? `Due ${day}` : 'Repair jobs'); h.append(el('span', 'st-count', `${list.length} job${list.length === 1 ? '' : 's'}`));
    box.append(h);
    const ul = el('ul', 'rows');
    for (const j of list.slice(0, 8)) {
      const id = j.job_id ?? j.id, flag = short[id];
      const li = el('li', 'row' + (flag ? ' flagged' : ''));
      const main = el('span', 'main'); main.append(el('b', '', j.work || j.customer || ''), el('span', 'who', j.customer && j.bike ? `${j.customer}’s ${j.bike}` : j.customer || j.bike || ''));
      if (flag) { const f = el('span', 'flag'); f.append(icon('warn'), el('span', '', upperFirst(flag))); main.append(f); }
      li.append(el('span', 'no', String(id)), main, el('span', 'mech', j.mechanic || ''), el('span', 'hrs', num(j.estimate_hours) != null ? `${half(num(j.estimate_hours))} h` : ''));
      ul.append(li);
    }
    box.append(ul);
    if (list.length > 8) box.append(el('p', 'st-more', `and ${list.length - 8} more`));
    return box;
  }
  const humanKey = k => upperFirst(String(k).replace(/_id$/, ' no.').replace(/_/g, ' '));
  function tableSticker(list, title) {
    const scal = v => v == null || typeof v !== 'object';
    const keys = Object.keys(list[0]).filter(k => list.every(o => scal(o[k])) && !/^(ok|notes?|description)$/i.test(k));
    const prefer = ['name', 'work', 'customer', 'mechanic', 'stock', 'in_stock', 'reorder_level', 'status', 'supplier', 'amount', 'due_date'];
    const cols = prefer.filter(k => keys.includes(k)).concat(keys.filter(k => !prefer.includes(k) && !/(^|_)(id|sku|phone|email)$/.test(k))).slice(0, 4);
    if (cols.length < 2) return null;
    const box = el('li', 'sticker table');
    box.append(el('h4', 'st-title', title || 'What he found'));
    const t = el('table'); const hr = el('tr'); cols.forEach(c => hr.append(el('th', '', humanKey(c))));
    const thead = el('thead'); thead.append(hr); t.append(thead);
    const tb = el('tbody');
    for (const o of list.slice(0, 6)) { const tr = el('tr'); cols.forEach(c => tr.append(el('td', num(o[c]) != null && typeof o[c] !== 'string' ? 'n' : '', o[c] == null ? '' : /date|day/.test(c) ? plainDay(o[c]) : String(o[c])))); tb.append(tr); }
    t.append(tb); box.append(t);
    if (list.length > 6) box.append(el('p', 'st-more', `and ${list.length - 6} more`));
    return box;
  }
  function stickerFor(b) {                            // one sticker per batch of work: the result that answers the question
    const items = b.steps.filter(r => r._data != null && !r.classList.contains('carded')).map(r => ({ data: r._data, line: r.dataset.line || '' }));
    if (!items.length) return null;
    for (const it of items) { const w = workloadOf(it.data); if (w) return workloadSticker(w); }
    const jobs = items.find(it => jobsOf(it.data)); if (jobs) return jobsSticker(jobsOf(jobs.data), items);
    for (const it of items) { const l = listIn(it.data); if (l && l.length > 1) { const s = tableSticker(l, it.line.replace(/^Looked at /, '').replace(/^\w/, c => c.toUpperCase())); if (s) return s; } }
    return null;
  }

  // ── the request, pinned above its answer while the turn runs ──
  const pin = el('div', 'pin'); pin.setAttribute('aria-hidden', 'true');
  const pinIn = el('div', 'pin-in'); pinIn.append(el('span', 'pin-k', 'You asked'), el('span', 'pin-q', '')); pin.append(pinIn);
  if (APP3) { scroller.prepend(pin); scroller.addEventListener('scroll', () => requestAnimationFrame(updatePin), { passive: true }); }
  function updatePin() {
    const u = S.turnLive && S.askLi && S.askLi.isConnected ? S.askLi : null;
    let on = false, past = 0;
    if (u) { const c = scroller.getBoundingClientRect(), r = u.getBoundingClientRect(); on = r.bottom < c.top + 12; past = c.top + 12 - r.bottom; }
    document.body.classList.toggle('pinned', on);
    // film: the pin comes in with the scroll that takes your request out of view (live, a 0.18 s fade does it), so a
    // smooth scroll brings it in smoothly, frame by frame
    if (FILM && APP3) {
      const k = on ? Math.min(1, past / 18) : 0, e = easeApp(k);
      pinIn.style.opacity = on ? String(+e.toFixed(4)) : '';
      pinIn.style.transform = on && k < 1 ? `translateY(${(-8 * (1 - e)).toFixed(3)}px)` : '';
    }
  }

  // ── a quiet voice for screen readers: a card that wants an answer, and his answers; not every step ──
  const announcer = el('div', 'sr-only'); announcer.setAttribute('aria-live', 'polite'); announcer.id = 'announce';
  if (APP3) document.body.append(announcer);
  function announce(text) { if (APP3) { announcer.textContent = ''; setTimeout(() => (announcer.textContent = text), 30); } }

  // ── APP3: what he hears, live in the composer ──
  // While you hold Hold to talk (or Space), what the speech layer hears appears in the composer in a muted grey, word by
  // word: the voice bot's partial transcripts (sherpa-onnx streaming; Pipecat's InterimTranscriptionFrame), which reach
  // the page over the voice connection's data channel as RTVI "user-transcription" messages (voice.js). A final
  // transcript settles them (ink); when your bubble lands (turn.start), or a spoken yes or no answers a card, they leave
  // the composer. If nothing comes of them (no wake word, he is busy) they go after a few quiet seconds.
  // "Listening…" and the level bars stay on the button while it is held; the bar says Listening until the words land.
  // The words wrap at word boundaries and the composer grows a line at a time to fit them, up to three lines (beyond
  // that its newest three stay in view, the start fading off the top); it eases back to one line as they land. The
  // thread above keeps its foot on the composer: it eases up as the composer grows.
  const composer = APP3 ? $('.input') : null;
  const heard = el('div', 'heard'); heard.setAttribute('aria-hidden', 'true');
  const heardIn = el('span', 'heard-in'); heard.append(heardIn);
  if (composer) composer.append(heard);
  const wordsOf = s => String(s || '').trim().split(/\s+/).filter(Boolean);
  const plainWord = s => String(s).toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9']/g, '');
  // the field: a 25px line inside 3.5px above and below (one line is the 32px field you type in); 0.22 s to grow a line
  const HEARD_LINE = 25, HEARD_PAD = 3.5, HEARD_MAX = 3, GROW = 0.22;
  const heardH = n => 2 * HEARD_PAD + HEARD_LINE * Math.max(1, n);
  H.h = heardH(1); H.lines = 0; H.growing = false;
  function setField(h, over) {                         // the field's height and how far its words have slid up
    H.h = h;
    heard.style.height = Math.abs(h - heardH(1)) < .001 ? '' : `${+h.toFixed(3)}px`;
    heardIn.style.transform = over > .001 ? `translateY(${(-over).toFixed(3)}px)` : '';
    heard.classList.toggle('clipped', over > .001);
  }
  // fm (film mode): {opac, starts, t}: each shown word's opacity and the moment it began to show, so the field grows
  // a line, eased over GROW, from when the first word of that line comes in; or {h, over}: the field as given (the words
  // leaving). Live, the new words fade in one after another and the field's height eases by CSS.
  function hearPaint(fm) {
    if (!composer) return;
    const opac = fm && fm.opac;
    const list = wordsOf([H.done, H.part].filter(Boolean).join(' '));
    composer.classList.toggle('hearing', H.held || list.length > 0);
    heard.classList.toggle('settled', H.settled && !H.held);
    // each word carries the space after it, so a line breaks between words, never inside one (unless a word is longer
    // than the line)
    const text = (i, n) => list[i] + (i < n - 1 ? ' ' : '');
    const kids = [...heardIn.children];
    let k = 0;
    while (k < kids.length && k < list.length && kids[k].dataset.w === list[k] && !opac) k++;   // the same words stay put
    kids.slice(k).forEach(n => n.remove());
    for (let i = 0; i < k; i++) { const s = text(i, list.length); if (kids[i].textContent !== s) kids[i].textContent = s; }
    list.slice(k).forEach((w, j) => {
      const s = el('span', 'w', text(k + j, list.length)); s.dataset.w = w;
      if (opac) s.style.opacity = String(opac[k + j] == null ? 1 : opac[k + j]);
      else s.style.animationDelay = `${Math.min(j, 6) * 70}ms`;
      heardIn.append(s);
    });
    // the line each word is on
    const ws = [...heardIn.children], top0 = ws.length ? ws[0].offsetTop : 0;
    const lineOf = ws.map(w => Math.max(0, Math.round((w.offsetTop - top0) / HEARD_LINE)));
    const lines = ws.length ? lineOf[lineOf.length - 1] + 1 : 0;
    H.lines = lines; H.growing = false;
    if (fm && fm.h != null) { setField(fm.h, fm.over || 0); return; }
    if (FILM && fm && fm.starts && fm.t != null) {
      const lineAt = []; lineOf.forEach((l, i) => { if (lineAt[l] == null) lineAt[l] = fm.starts[i]; });
      let grow = 0, over = 0;
      for (let l = 1; l < lines; l++) {
        const u = Math.min(1, Math.max(0, (fm.t - (lineAt[l] == null ? -Infinity : lineAt[l])) / GROW)), e = easeApp(u);
        if (u > 0 && u < 1) H.growing = true;
        if (l < HEARD_MAX) grow += e; else over += e;
      }
      setField(heardH(1) + HEARD_LINE * grow, HEARD_LINE * over);
      return;
    }
    setField(heardH(Math.min(lines, HEARD_MAX)), HEARD_LINE * Math.max(0, lines - HEARD_MAX));
  }
  // the thread keeps its foot on the composer: as the composer grows, the column scrolls by as much (live; film mode
  // does it in arrive(), frame by frame). As it shrinks, a column at its foot follows it down by itself.
  if (composer && !FILM && typeof ResizeObserver === 'function') {
    let was = null;
    new ResizeObserver(() => {
      const h = composer.getBoundingClientRect().height;
      if (was != null && h > was + .5) scroller.scrollTop += h - was;
      was = h;
    }).observe(composer);
  }
  function hearClear() {
    clearTimeout(H.quiet); H.quiet = null;
    H.held = false; H.done = H.part = ''; H.settled = false;
    if (H.busy) { H.busy = false; paintStatus(...H.before); }
    hearPaint();
  }
  const hear = {
    start() {                                       // pressed: Listening, and no words yet
      if (!composer) { setStatus('listening'); return; }
      clearTimeout(H.quiet); H.quiet = null; heard.classList.remove('leaving');
      if (!H.busy) H.before = S.status || [null, ''];
      H.busy = true; H.held = true; H.done = H.part = ''; H.settled = false;
      paintStatus('listening'); hearPaint();
    },
    text(text, final) {                             // a partial (the segment so far) or a final transcript, as it comes
      if (!composer) return;
      text = String(text || '').trim();
      if (!H.busy) { H.before = S.status || [null, '']; H.busy = true; paintStatus('listening'); }   // hands-free
      heard.classList.remove('leaving');
      if (final) { if (text) H.done = [H.done, text].filter(Boolean).join(' '); H.part = ''; H.settled = true; }
      else { H.part = text; H.settled = false; }
      hearPaint();
      if (!H.held) quiet(final ? 3000 : 4000);
    },
    stop() {                                        // let go: the words wait to land; nothing heard, nothing waits
      if (!composer) { setStatus(null); return; }
      H.held = false;
      if (!H.done && !H.part) { hearClear(); return; }
      hearPaint(); quiet(4000);
    },
    land() {                                        // your bubble landed (or your spoken yes answered a card)
      if (!composer || !H.busy) return;
      // the words leave the composer as the bubble rises (fading and lifting, over the field as it closes back to a line)
      const ghost = !FILM && heardIn.textContent ? heard.cloneNode(true) : null;
      if (H.held) { H.done = H.part = ''; H.settled = false; hearPaint(); }   // a pause sent the first part; still talking
      else hearClear();
      if (ghost) { ghost.classList.add('leaving'); ghost.style.height = ''; composer.append(ghost); setTimeout(() => ghost.remove(), 260); }
    },
    get words() { return [H.done, H.part].filter(Boolean).join(' '); },
  };
  // nothing landed a few seconds after you stopped (he was busy, or the words never reached him): what he heard isn't
  // lost; it moves into the ask field, ready to send with Enter or to edit, unless you've already typed something there
  function quiet(ms) { if (FILM) return; clearTimeout(H.quiet); H.quiet = setTimeout(hearExpire, ms); }
  function hearExpire() {
    const words = [H.done, H.part].filter(Boolean).join(' ').trim(), field = $('#ask-input');
    hearClear();
    if (!words || !field || field.value.trim() || H.held) return;
    field.value = words;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus(); field.setSelectionRange(words.length, words.length);
  }
  // film: the words of a line as the actor speaks them. tokens: the line as written ("Right. Barnaby, is it?"); timed:
  // the voice's words with their times ([["right", 0, .48], …], video/v2/audio/voice/words.json). Each written word
  // gets the start of the spoken word it matches, in order; one with no match (a word the aligner missed) is spaced
  // evenly between its neighbours.
  function wordStarts(tokens, timed) {
    const W = (timed || []).filter(w => Array.isArray(w) && !/^_/.test(String(w[0]))).map(w => ({ n: plainWord(w[0]), s: +w[1] || 0, e: +w[2] || 0 })).filter(w => w.n);
    const at = tokens.map(() => null);
    let j = 0;
    tokens.forEach((tok, i) => {
      const t = plainWord(tok); if (!t) return;
      for (let k = j; k < Math.min(W.length, j + 4); k++) {
        if (W[k].n === t) { at[i] = W[k].s; j = k + 1; return; }
        if (k + 1 < W.length && W[k].n + W[k + 1].n === t) { at[i] = W[k].s; j = k + 2; return; }   // "say-so", "say so"
      }
    });
    const end = W.length ? W[W.length - 1].e : 0;
    for (let i = 0; i < at.length; i++) {
      if (at[i] != null) continue;
      let a = i - 1; while (a >= 0 && at[a] == null) a--;
      let b = i + 1; while (b < at.length && at[b] == null) b++;
      const t0 = a >= 0 ? at[a] : 0, t1 = b < at.length ? at[b] : Math.max(end, t0 + 0.3);
      at[i] = t0 + (t1 - t0) * (i - a) / (b - a);
    }
    return at;
  }

  // ── systems ──
  let stateAsked = 0;
  async function refreshState() {
    const n = ++stateAsked;
    let r;
    try { r = await fetch('/api/state'); } catch (e) { if (LIVE) setOffline(true); return; }   // out of reach: say so, calmly
    if (LIVE && r.status < 500) setOffline(false);
    if (!r.ok) return;                                 // a failed answer leaves what is shown as it is
    const st = await r.json();
    if (n !== stateAsked || !st || !Array.isArray(st.systems)) return;
    S.systems = st.systems; S.busy = st.busy;
    renderChips(); renderMap(); if (APP3) renderInspector();
    (st.approvals || []).forEach(showCard);
  }
  // APP3: the side panel stays closed while there is no system (the welcome already offers "Connect a system"), and
  // opens with the first one, unless someone has opened or closed it themselves (or presentation mode keeps it shut)
  function fitPanel() {
    if (!APP3 || S.panelChosen) return;
    document.body.classList.toggle('insp-closed', !(S.panelWanted && S.systems.length));
  }
  function renderChips() {
    const box = $('#systems-chips'); box.textContent = '';
    if (APP) document.body.classList.toggle('no-system', !S.systems.length);
    fitPanel();
    const chipEl = cls => {                         // APP3: the chip is a button that opens "What he can do"
      if (!APP3) return el('div', cls);
      const b = el('button', cls); b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog');
      b.setAttribute('aria-expanded', String(!$('#map').hidden)); b.setAttribute('aria-controls', 'map');
      return b;
    };
    if (HUMAN && !S.systems.length) {
      const chip = chipEl('sys-chip none'); chip.append(el('b', '', 'No system yet'), el('span', '', 'Point him at one to begin'));
      box.append(chip);
    }
    for (const s of S.systems) {
      const chip = chipEl('sys-chip');
      const n = s.endpoints.length, x = s.exposed.length;
      if (HUMAN) {
        chip.append(el('b', '', upperFirst(s.title || s.name)), el('span', '', APP ? `He can use ${x} of its ${n} things` : `he can use ${x} of ${n} things`));
        box.append(chip); continue;
      }
      chip.innerHTML = `<b>${esc(s.name)}</b><span>${x} of ${n} tools</span>`;
      const m = el('span', 'meter'); const i = el('i'); i.style.width = (n ? (100 * x / n) : 0) + '%'; m.append(i); chip.append(m);
      box.append(chip);
    }
  }
  function renderMap() {
    if (HUMAN) return renderMapHuman();
    const body = $('#map-body'); body.textContent = '';
    if (!S.systems.length) { body.append(el('p', 'sys muted', 'No systems yet. Point Barnaby at a repo below.')); return; }
    const legend = el('div', 'legend'); legend.innerHTML = '<span>■ exposed</span><span>□ discovered, unlockable</span><span>✦ grown this session</span>';
    body.append(legend);
    for (const s of S.systems) {
      const sec = el('div', 'sys');
      sec.append(el('h3', '', s.title), el('div', 'sub', `${s.name}, ${s.repo}, ${s.running ? 'running' : 'not running'}`));
      const eps = el('div', 'eps');
      for (const e of s.endpoints) {
        const c = el('span', 'ep' + (e.exposed ? ' exposed' : '') + (e.denied ? ' denied' : '') + (S.fresh.has(e.key) ? ' fresh' : ''), e.key);
        c.title = e.description; eps.append(c);
      }
      for (const k of s.skills || []) {               // composed skills (Synapse Custom mode)
        const c = el('span', 'ep skill exposed' + (S.fresh.has('skill:' + k.tool) ? ' fresh' : ''), '✦ ' + k.tool);
        c.title = k.description; eps.append(c);
      }
      sec.append(eps); body.append(sec);
    }
  }
  // APP: a technical name may break after a slash or an underscore (a <wbr>, so a copied name stays whole)
  function techName(t) {
    const c = el('code', 'tech');
    String(t).split(/(?<=[/_])/).forEach((part, i) => { if (i) c.append(document.createElement('wbr')); c.append(part); });
    return c;
  }
  // ── APP3: the floor plan at the top of "What he can do" ──
  // Read in about two seconds: what he can do (each area, open of total), what's locked (an area he can use nothing in
  // is hatched, with a padlock), what changed (a key at the door, New on a piece he built, a dashed passage for a
  // shortcut) and what he just used (the areas this turn's calls went into carry his mark). Tapping an area scrolls the
  // list to it; the list stays the detail. A plan in ui/plans.js draws a system it knows (the shop, after the film's
  // building); any other system is laid out here, one room per area, sized by what it holds.
  const PLANS = window.BarnabyPlans || [];
  const segOf = e => (e.path || String(e.key || '').split(' ').pop()).split('/').filter(x => x && x !== 'api' && !x.startsWith('{'))[0] || 'other';
  function areasOf(sys) {
    const keys = sys.endpoints.map(e => e.key);
    const plan = PLANS.find(p => keys.length && keys.filter(k => p.places[k]).length >= 0.8 * keys.length) || null;
    const areas = new Map();
    if (plan) {
      for (const r of plan.rooms) areas.set(r.id, { id: r.id, name: r.name, about: r.about, room: r, eps: [] });
      for (const e of sys.endpoints) {
        let a = areas.get(plan.places[e.key]) || areas.get(plan.elsewhere);
        if (!a) { a = { id: 'other', name: 'Other things', about: '', room: { id: 'other' }, eps: [] }; areas.set('other', a); }
        a.eps.push(e);
      }
      for (const a of areas.values()) {          // the kept room holds something other than what it was named for
        const named = (plan.named || {})[a.id];
        if (named && a.eps.some(e => !named.includes(e.key))) { a.name = a.room.otherName || a.name; a.about = a.room.otherAbout || ''; }
      }
    } else {
      for (const e of sys.endpoints) {
        const id = segOf(e);
        if (!areas.has(id)) areas.set(id, { id, name: upperFirst(id.replace(/[-_]/g, ' ')), about: '', eps: [] });
        areas.get(id).eps.push(e);
      }
      if (areas.size > 8) {                      // a plan of twenty small rooms says nothing: the seven biggest keep theirs
        const keep = new Set([...areas.values()].sort((a, b) => b.eps.length - a.eps.length).slice(0, 7).map(a => a.id));
        const rest = { id: 'else', name: 'Everything else', about: '', eps: [] };
        for (const [id, a] of [...areas]) if (!keep.has(id)) { rest.eps.push(...a.eps); areas.delete(id); }
        if (rest.eps.length) areas.set(rest.id, rest);
      }
    }
    const byKey = {};
    for (const a of areas.values()) for (const e of a.eps) byKey[e.key] = a.id;
    return { plan, areas: [...areas.values()], byKey };
  }
  // the system's own layout when there is no hand-made plan: rows of rooms, at most four to a row, each at least as wide
  // as its name at 15px (at the narrowest the panel draws it), the rest of the row shared out by how much each holds
  let measure = null;
  const textW = (s, weight) => {
    measure = measure || document.createElement('canvas').getContext('2d');
    measure.font = `${weight || 400} 15px ${getComputedStyle(document.body).getPropertyValue('--ui') || 'Segoe UI, sans-serif'}`;
    return measure.measureText(s).width;
  };
  function autoRooms(areas) {
    const W = 360, RH = 76, NARROW = 0.93;
    const minW = a => Math.min(W, Math.max(80, (Math.max(textW(a.name, 600), textW(`${a.eps.length} of ${a.eps.length}`) + 22) + 20) / NARROW));
    const rows = []; let row = [], used = 0;
    for (const a of areas) {
      const m = minW(a);
      if (row.length && (used + m > W || row.length === 4)) { rows.push(row); row = []; used = 0; }
      row.push(a); used += m;
    }
    if (row.length) rows.push(row);
    const rooms = [];
    rows.forEach((r, i) => {
      const mins = r.map(minW), extra = Math.max(0, W - mins.reduce((s, v) => s + v, 0)), total = r.reduce((s, a) => s + a.eps.length, 0) || 1;
      let x = 0;
      r.forEach((a, j) => {
        const w = j === r.length - 1 ? W - x : Math.round(mins[j] + extra * a.eps.length / total);
        const y = i * RH;
        rooms.push({ id: a.id, rect: [x, y, w, RH], door: [x, y + RH - 26, x, y + RH - 8], into: 1, hub: [x + w * 0.55, y + RH * 0.62] });
        x += w;
      });
    });
    return { W, H: rows.length * RH, rooms, doors: {} };
  }
  // where a call went: the areas of the endpoints it used (a shortcut walks its whole chain; asking for a key goes to that door)
  function walkTo(d) {
    let name = d.system, keys = [];
    if (!d.system || d.system === 'barnaby') {
      if (d.tool !== 'unlock' || !d.input || !d.input.endpoint) return;
      name = d.input.system || (S.systems[0] && S.systems[0].name); keys = [d.input.endpoint];
    } else if (/-k\d+$/.test(d.system)) {
      name = d.system.replace(/-k\d+$/, '');
      const s = S.systems.find(x => x.name === name), k = s && (s.skills || []).find(x => x.server === d.system || x.tool === d.tool);
      keys = ((k && k.chain) || []).map(t => (s.endpoints.find(e => e.tool === t) || {}).key).filter(Boolean);
    } else { const ep = endpointFor(d.system, d.tool); if (ep) keys = [ep.key]; }
    const s = S.systems.find(x => x.name === name); if (!s || !keys.length) return;
    const { byKey } = areasOf(s);
    let moved = false;
    for (const k of keys) { const w = `${name}/${byKey[k]}`; if (byKey[k] && !S.walk.includes(w)) { S.walk.push(w); moved = true; } }
    if (moved) { S.walkAt = Date.now(); fpRepaint(); }
  }
  function fpRepaint() {
    if (!APP3) return;
    for (const s of S.systems) { const old = document.getElementById('fp-' + s.name); if (old) old.replaceWith(floorPlan(s)); }
  }
  function showArea(sys, id) {
    const h = document.getElementById(`area-${sys}-${id}`); if (!h) return;
    h.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    h.focus({ preventScroll: true, focusVisible: false });   // the list moves; a ring only for the keyboard
  }
  function floorPlan(sys) {
    const { plan, areas, byKey } = areasOf(sys);
    const L = plan || autoRooms(areas);
    const { W, H } = L;
    const pct = (v, of) => `${(100 * v / of).toFixed(3)}%`;
    const at = (n, x, y) => { n.style.left = pct(x, W); n.style.top = pct(y, H); return n; };
    const box = el('div', 'fp'); box.id = 'fp-' + sys.name;
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', `Plan of ${sys.title || sys.name}`);
    const draw = el('div', 'fp-draw'); draw.style.aspectRatio = `${W} / ${H}`;
    box.append(draw);
    // layers, bottom to top: the floors, the passages, the labels (each on a patch of its floor, so a passage never
    // crosses a word out), the walls, the keys
    const layer = cls => { const g = document.createElementNS(SVGNS, 'svg'); g.setAttribute('class', 'fp-lines ' + cls); g.setAttribute('viewBox', `0 0 ${W} ${H}`); g.setAttribute('aria-hidden', 'true'); return g; };
    const under = layer('under'), over = layer('over');
    const line = (cls, d, g) => { const p = document.createElementNS(SVGNS, 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); (g || over).append(p); return p; };
    const areaOf = id => areas.find(a => a.id === id);
    const keyed = [], marks = [];
    // "Just now" means now: a walk from another day (film mode's today()) or from more than 15 minutes ago, with
    // nothing running, is history, and the plan goes back to showing only what he can do
    const stale = S.todayWord !== 'today' || (!S.busy && S.walkAt && Date.now() - S.walkAt > 15 * 60 * 1000);
    const walkNow = stale ? [] : S.walk;
    const lit = walkNow.filter(w => w.startsWith(sys.name + '/')).map(w => areaOf(w.slice(sys.name.length + 1))).filter(Boolean).map(a => a.name);
    const doorsCut = [];
    for (const r of L.rooms) {
      const a = areaOf(r.id), [x, y, w, h] = r.rect;
      if (!a || !a.eps.length) {                  // the space kept for a new piece, empty until he builds one
        if (!r.spare) continue;
        const sp = el('div', 'fp-spare'); at(sp, x, y); sp.style.width = pct(w, W); sp.style.height = pct(h, H);
        sp.title = 'Room for something new'; sp.append(icon('room')); draw.append(sp);
        continue;
      }
      if (r.door) doorsCut.push(typeof r.door === 'string' ? L.doors[r.door] : r.door);
      const n = a.eps.length, open = a.eps.filter(e => e.exposed && !e.denied).length;
      const key = a.eps.some(e => S.keyed.has(e.key)), added = a.eps.some(e => S.fresh.has(e.key) && !S.keyed.has(e.key));
      const walked = walkNow.includes(`${sys.name}/${a.id}`);
      const b = el('button', 'fp-room' + (open ? '' : ' locked') + (walked ? ' walked' : '') + (key ? ' keyed' : '')); b.type = 'button';
      at(b, x, y); b.style.width = pct(w, W); b.style.height = pct(h, H);
      const c = el('span', 'fp-count'); if (!open) c.append(icon('lock')); c.append(el('b', '', String(open)), ` of ${n}`);
      b.append(el('span', 'fp-floor'), el('span', 'fp-name', a.name), c);
      if (added) b.append(el('span', 'fp-new', 'New'));
      if (walked) { const m = markSVG(false); m.classList.add('fp-me'); b.append(m); }
      b.setAttribute('aria-label', `${a.name}: he can use ${open} of ${n}${key ? ', with a key you gave' : ''}${added ? ', with something new' : ''}${walked ? ', where he just went' : ''}. Show it in the list.`);
      b.title = a.about || a.name;
      b.onclick = () => showArea(sys.name, a.id);
      draw.append(b);
      const dr = typeof r.door === 'string' ? L.doors[r.door] : r.door;
      if (key && (dr || r.keyAt)) {              // the key hangs at the room's door, on its side of the wall
        const k = el('span', 'fp-key'); k.append(icon('key')); k.title = 'Key given';
        const vertical = dr && dr[0] === dr[2], off = 7 * (r.into || 1);
        if (r.keyAt) at(k, r.keyAt[0], r.keyAt[1]);
        else at(k, (dr[0] + dr[2]) / 2 + (vertical ? off : 0), (dr[1] + dr[3]) / 2 + (vertical ? 0 : off));
        marks.push(k); keyed.push(a.name);
      }

    }
    // walls: every room's edges, the doors cut out; the outside wall heavier
    for (const d of Object.entries(L.doors || {})) if (!L.rooms.some(r => r.door === d[0])) doorsCut.push(d[1]);
    const segs = [];
    for (const r of L.rooms) {
      const a = areaOf(r.id); if (r.spare && (!a || !a.eps.length)) continue;
      const [x, y, w, h] = r.rect;
      [[x, y, x + w, y], [x + w, y, x + w, y + h], [x, y + h, x + w, y + h], [x, y, x, y + h]].forEach(s => segs.push(s));
    }
    const cut = s => {
      let parts = [s];
      for (const d of doorsCut) {
        if (!d) continue;
        parts = parts.flatMap(p => {
          const vert = p[0] === p[2];
          if (vert ? !(d[0] === d[2] && d[0] === p[0]) : !(d[1] === d[3] && d[1] === p[1])) return [p];
          const [a0, a1] = vert ? [p[1], p[3]] : [p[0], p[2]], [d0, d1] = vert ? [d[1], d[3]] : [d[0], d[2]];
          if (d1 <= a0 || d0 >= a1) return [p];
          const out = [];
          if (d0 > a0) out.push(vert ? [p[0], a0, p[0], d0] : [a0, p[1], d0, p[1]]);
          if (d1 < a1) out.push(vert ? [p[0], d1, p[0], a1] : [d1, p[1], a1, p[1]]);
          return out;
        });
      }
      return parts;
    };
    const onEdge = s => (s[0] === s[2] && (s[0] === 0 || s[0] === W)) || (s[1] === s[3] && (s[1] === 0 || s[1] === H));
    line('fp-wall', segs.filter(s => !onEdge(s)).flatMap(cut).map(s => `M${s[0]} ${s[1]}L${s[2]} ${s[3]}`).join(''));
    line('fp-wall out', cut([0, 0, W, 0]).concat(cut([W, 0, W, H]), cut([0, H, W, H]), cut([0, 0, 0, H])).map(s => `M${s[0]} ${s[1]}L${s[2]} ${s[3]}`).join(''));
    // shortcuts: a passage between the areas a shortcut walks through, in its order
    const passages = [];
    for (const k of sys.skills || []) {
      const rooms = (k.chain || []).map(t => (sys.endpoints.find(e => e.tool === t) || {}).key).map(key => byKey[key]).filter(Boolean);
      const hubs = rooms.filter((r, i) => r !== rooms[i - 1]).map(id => (L.rooms.find(r => r.id === id) || {}).hub).filter(Boolean);
      const seen = new Set(); let d = '';
      for (let i = 1; i < hubs.length; i++) {
        const pair = [hubs[i - 1], hubs[i]].map(String).sort().join('|'); if (seen.has(pair)) continue; seen.add(pair);
        // a drawn plan's passages are straight; the automatic grid's go along and then up or down, like a corridor
        d += `M${hubs[i - 1][0]} ${hubs[i - 1][1]}` + (plan ? `L${hubs[i][0]} ${hubs[i][1]}` : `H${hubs[i][0]}V${hubs[i][1]}`);
      }
      if (!d && hubs.length) d = `M${hubs[0][0] - 12} ${hubs[0][1]}a12 9 0 1 0 24 0a12 9 0 1 0 -24 0`;
      if (d) { line('fp-passage', d, under); passages.push(S.skillNames[k.tool] || k.name || upperFirst(String(k.tool).replace(/_/g, ' '))); }
    }
    draw.prepend(under); draw.append(over, ...marks);
    // the foot: where he just went (or how to use the plan), then what the marks on it mean, only those it shows
    const foot = el('div', 'fp-foot');
    const walkLine = el('p', 'fp-walk');
    if (lit.length) { walkLine.append(markSVG(false), el('b', '', 'Just now'), el('span', '', listText(lit))); }
    else { walkLine.classList.add('hint'); walkLine.append(el('span', '', `${TOUCH ? 'Tap' : 'Click'} a room to see what’s in it.`)); }
    foot.append(walkLine);
    if (keyed.length || passages.length) {
      const k = el('ul', 'fp-legend');
      if (keyed.length) { const li = el('li', 'given'); const s = el('span', 'fp-key'); s.append(icon('key')); li.append(s, el('span', '', 'Key given')); k.append(li); }
      for (const p of passages) { const li = el('li', 'short'); li.append(el('span', 'dash'), el('span', '', `Shortcut: ${p}`)); k.append(li); }
      foot.append(k);
    }
    box.append(foot);
    return box;
  }

  // the plan of the house, in plain words: every thing the system can do, by area, with its state as a mark and a word
  function renderMapHuman() {
    const body = $('#map-body'); body.textContent = '';
    if (!S.systems.length) {
      body.append(el('p', 'sys empty', APP ? 'No system connected yet.' : 'No system yet. Point Barnaby at one below: he reads its code and lists everything it can do, and to start he only uses the things that look something up.'));
      return;
    }
    if (APP3) return renderMapApp3(body);
    const legend = el('ul', 'legend');
    for (const [ico, cls, txt] of [[APP ? 'can' : 'use', 'use', 'He can use it'], ['key', 'key', 'He asks you first'], ['shut', 'shut', 'Kept shut, whoever asks'], ['room', 'new', APP ? `Added ${S.todayWord}` : 'New today']]) {
      const li = el('li', cls); li.append(icon(ico), el('span', '', txt)); legend.append(li);
    }
    body.append(legend);
    if (APP) body.append(techToggle());
    for (const s of S.systems) {
      const sec = el('section', 'sys');
      sec.append(el('h3', '', upperFirst(s.title || s.name)), el('p', 'sub', `He can use ${s.exposed.length} of the ${s.endpoints.length} things it can do.`));
      const areas = new Map();
      for (const e of s.endpoints) {
        const area = upperFirst(segOf(e).replace(/[-_]/g, ' '));
        if (!areas.has(area)) areas.set(area, []);
        areas.get(area).push(e);
      }
      for (const [area, list] of areas) {
        sec.append(el('h4', '', area));
        const ul = el('ul', 'abilities');
        for (const e of list) ul.append(abilityRow(e));
        sec.append(ul);
      }
      skillsList(s, sec);
      body.append(sec);
    }
  }
  // for whoever looks after the code: the technical name under each ability, on request
  function techToggle() {
    const t = el('button', 'tech-toggle', 'Show technical names'); t.type = 'button';
    const show = on => { S.showTech = on; $('#map').classList.toggle('show-tech', on); t.setAttribute('aria-pressed', String(on)); t.textContent = on ? 'Hide technical names' : 'Show technical names'; };
    t.onclick = () => show(!S.showTech); show(!!S.showTech);
    return t;
  }
  function abilityRow(e) {
    const state = e.denied ? 'shut' : e.exposed ? 'use' : 'key';
    const fresh = S.fresh.has(e.key), keyed = APP && S.keyed.has(e.key);   // APP: a key given today is not a new piece
    const li = el('li', `ab ${state}${fresh ? ' new' : ''}`);
    li.append(icon(APP && (keyed || (state === 'use' && !fresh)) ? 'can' : fresh ? 'room' : state), el('span', 'what', upperFirst(sentence(e.description) || e.tool.replace(/_/g, ' '))));
    if (APP) li.append(el('span', fresh ? 'today' : 'state', keyed ? `Key given ${S.todayWord}` : fresh ? `Added ${S.todayWord}` : { use: 'Can use', key: 'Asks first', shut: 'Kept shut' }[state]));
    else if (fresh) li.append(el('span', 'today', 'today'));
    li.append(APP ? techName(e.key) : el('code', 'tech', e.key));
    li.title = e.description || '';
    // live: a key you gave can be taken back from here, and what he built undone (Settings, What he can do, confirms)
    if (APP3 && LIVE) {
      const s = S.systems.find(x => x.endpoints.includes(e)), b = s && builds(s.name).find(x => !x.undone && (x.endpoints || []).includes(e.key));
      if (b) li.append(quietAction('Undo', 'can', { kind: 'build', sys: s.name, id: b.sha }));
      else if (s && e.exposed && !e.denied && !e.read_only) li.append(quietAction('Take the key back', 'can', { kind: 'key', sys: s.name, id: e.key }));
      if (li.querySelector('.qa')) li.classList.add('has-qa');
    }
    return li;
  }
  function skillsList(s, sec) {
    if (!(s.skills || []).length) return;
    const h = el('h4', APP3 ? 'area' : '');
    if (APP3) { h.id = `area-${s.name}-skills`; h.tabIndex = -1; h.append(el('span', 'an', 'Shortcuts'), el('span', 'aa', 'Several steps made one')); }
    else h.textContent = 'Made from several steps';
    sec.append(h);
    const ul = el('ul', 'abilities');
    for (const k of s.skills) {
      const fresh = S.fresh.has('skill:' + k.tool);
      const li = el('li', `ab use${fresh ? ' new' : ''}`);
      li.append(icon('passage'), el('span', 'what', S.skillNames[k.tool] || k.name || upperFirst(k.tool.replace(/_/g, ' '))));
      if (APP) li.append(el('span', fresh ? 'today' : 'state', fresh ? `Added ${S.todayWord}` : 'Can use'));
      else if (fresh) li.append(el('span', 'today', 'today'));
      li.append(APP ? techName(k.tool) : el('code', 'tech', k.tool));
      if (APP3 && LIVE) { li.append(quietAction('Remove', 'can', { kind: 'shortcut', sys: s.name, id: k.tool })); li.classList.add('has-qa'); }
      ul.append(li);
    }
    sec.append(ul);
  }
  // APP3: each system's floor plan first, then its abilities by the plan's areas (the same rooms, in the plan's order),
  // each area headed by its name, what it holds and how much of it he can use. The row's own word says its state, so
  // the plan's foot explains only the plan's marks.
  function renderMapApp3(body) {
    S.systems.forEach((s, i) => {
      const sec = el('section', 'sys');
      sec.append(el('h3', '', upperFirst(s.title || s.name)), el('p', 'sub', `He can use ${s.exposed.length} of the ${s.endpoints.length} things it can do.`));
      sec.append(floorPlan(s));
      if (i === 0) sec.append(changesList(), techToggle());   // Changes shows here only when the side panel doesn't
      for (const a of areasOf(s).areas) {
        if (!a.eps.length) continue;
        const open = a.eps.filter(e => e.exposed && !e.denied).length;
        const h = el('h4', 'area'); h.id = `area-${s.name}-${a.id}`; h.tabIndex = -1;
        h.append(el('span', 'an', a.name));
        if (a.about) h.append(el('span', 'aa', a.about));
        h.append(el('span', 'ac', `${open} of ${a.eps.length}`));
        const ul = el('ul', 'abilities');
        for (const e of a.eps) ul.append(abilityRow(e));
        sec.append(h, ul);
      }
      skillsList(s, sec);
      body.append(sec);
    });
  }

  // ── events ──
  function onEvent(ev) {
    const d = ev.data;
    if (LIVE && ev.ts) { applyMarks(ev.ts * 1000); marksSoon(); }   // conversations started (or reopened) before this event
    if (ev.ts) S.now = ev.ts * 1000;
    S.wall = Date.now();
    if (HUMAN) return household(ev);
    switch (ev.type) {
      case 'turn.start':
        S.turn = d.turn; S.lastSaid = '';
        if (!d.text.startsWith('[Barnaby system]')) addMsg('user', 'You', d.text);
        trace.append(el('li', 'turn-sep', `Turn ${d.turn}`));
        setStatus('thinking'); showThinking(); break;
      case 'say':
        if (d.final) { if (d.text !== S.lastSaid) addMsg('barnaby', 'Barnaby', d.text); S.lastSaid = d.text; }
        else if (d.text !== S.lastSaid) { addMsg('barnaby', 'Barnaby', d.text); S.lastSaid = d.text; }
        setStatus('speaking'); break;
      case 'tool.call': {
        const ep = endpointFor(d.system, d.tool);
        const skill = /-k\d+$/.test(d.system || '');     // a composed skill's own server, e.g. shop-k1
        const tier = !d.system || d.system === 'barnaby' ? (d.tool === 'build' ? 'build' : 'grow') : (ep && ep.read_only ? 'read' : 'write');
        const label = d.system === 'barnaby' || !d.system ? `<b>Barnaby</b> ${esc(d.tool)}`
          : skill ? `<b>${esc(d.system.replace(/-k\d+$/, ''))}</b> ✦ ${esc(d.tool)}` : `<b>${esc(d.system)}</b> ${esc(d.tool)}`;
        const args = Object.keys(d.input || {}).length ? JSON.stringify(d.input) : (ep ? ep.key : '');
        const row = traceRow(tier + ' pending', label, args, tier);
        S.calls.set(d.id, row); showThinking(); break;
      }
      case 'tool.result': {
        const row = S.calls.get(d.id); if (!row) break;
        row.classList.remove('pending'); row.classList.add(d.ok ? 'ok' : 'err');
        let text = d.preview; try { const j = JSON.parse(d.preview); text = j.map ? j.map(x => x.text || '').join('\n') : d.preview; } catch (_) { /* keep raw */ }
        row.querySelector('.res').textContent = text; break;
      }
      case 'approval.requested': showCard(d); break;
      case 'approval.resolved': case 'approval.auto': {
        const c = document.getElementById('card-' + d.id); if (c) c.remove(); break;
      }
      case 'growth.unlock.proposed':
        traceRow('grow', `<b>Unlock</b> ${esc(d.endpoint)}`, d.reason, 'proposed'); setStatus('growing'); break;
      case 'growth.unlock.done':
        S.fresh.add(d.endpoint); traceRow('grow ok', `<b>Unlocked</b> ${esc(d.tool)}`, `Synapse rebuilt the server in ${d.seconds}s`, 'live'); refreshState(); break;
      case 'growth.compose.proposed':
        traceRow('grow', '<b>Compose</b> a new skill', d.description, 'proposed'); setStatus('growing', 'composing'); break;
      case 'growth.compose.done':
        S.fresh.add('skill:' + d.tool);
        traceRow('grow ok', `<b>Composed</b> ${esc(d.tool)}`, `Synapse Custom mode, ${d.seconds}s`, 'live'); refreshState(); break;
      case 'growth.build.started':
        traceRow('build', `<b>Build</b> ${esc(d.method)} ${esc(d.path)}`, d.spec, 'writing'); setStatus('growing', 'writing code'); break;
      case 'growth.build.step':
        traceRow('build ok', `<b>builder</b> ${esc(d.tool)}`, String(d.target || '').replace(/[A-Za-z]:[\\/][^"' ]*?worktree-[^\\/"' ]+[\\/]/g, ''), ''); break;
      case 'growth.build.tested': traceRow('build ' + (d.passed ? 'ok' : 'err'), '<b>tests</b>', d.result, d.passed ? 'pass' : 'fail'); break;
      case 'growth.build.merged': traceRow('build ok', '<b>merged</b>', d.branch, 'landed'); break;
      case 'growth.build.done':
        (d.endpoints || []).forEach(k => S.fresh.add(k));
        traceRow('build ok', `<b>New tool</b> ${esc((d.tools || []).join(', '))}`, (d.endpoints || []).join(', '), 'live'); refreshState(); break;
      case 'synapse.built': traceRow('synapse ok', `<b>Synapse</b> built ${esc(d.system)}`, `${d.exposed} tools from ${d.discovered} endpoints, ${d.seconds}s`, ''); break;
      case 'system.connecting': traceRow('synapse pending', `<b>Connecting</b> ${esc(d.title)}`, d.repo, 'scanning'); break;
      case 'system.connected':
        addMsg('note', 'Synapse', `${d.title}: ${d.discovered} endpoints discovered, ${d.exposed.length} read-only tools exposed to start.`);
        refreshState(); break;
      case 'system.reloaded': traceRow('synapse ok', `<b>Reconnected</b> ${esc(d.system)}`, 'new tools are live', ''); break;
      case 'turn.result': $('#trace-meta').textContent = `last turn ${(d.ms / 1000).toFixed(1)}s, ${d.turns} model turns`; break;
      case 'turn.end': setStatus(null); if (thinkingRow) { thinkingRow.remove(); thinkingRow = null; } break;
      case 'log': if (d.level === 'error') addMsg('error note', 'Error', d.text); break;
    }
  }

  // The same events, told the way a person would: where he went, what he asked, what you said.
  // synapse.*, system.reloaded/started/restarted and turn.result are the developer's record and stay out of it;
  // APP3 turns synapse.* and system.restarted into labelled waits (a named wait with a timer, never dead air), and the
  // build and a connection into live plans.
  const sysTitle = name => { const s = S.systems.find(x => x.name === name); return s ? s.title || s.name : 'the system'; };
  function learnOwner(text) {                       // whose system it is, from his own words ("the one Theo wrote")
    if (S.owner) return;
    const m = /\b([A-Z][a-z]+)(?:'|’)s (?:notes|checks|code|system|tests)\b|\b([A-Z][a-z]+) (?:wrote|built|left)\b/.exec(text || '');
    const who = m && (m[1] || m[2]);
    if (who && !/^(Barnaby|I|The|It|He|She|They|You)$/.test(who)) S.owner = who;
  }
  function household(ev) {
    const d = ev.data;
    const plan = APP3 && S.plan && S.plan.live ? S.plan : null;
    switch (ev.type) {
      case 'turn.start': {
        S.turn = d.turn; S.lastSaid = ''; S.group = null; S.doing = ''; S.turnAt = S.now;
        messages.querySelectorAll('.msg:not(.past)').forEach(n => n.classList.add('past'));
        trace.querySelectorAll('li:not(.past)').forEach(n => n.classList.add('past'));
        if (APP3) {
          S.turnTools = []; S.walk = []; fpRepaint();
          trace.querySelectorAll('.plan').forEach(n => n.classList.add('shut'));
          cards.querySelectorAll('.receipt:not(.past)').forEach(n => n.classList.add('past'));
        }
        const own = !d.text.startsWith('[Barnaby system]');
        if (APP3 && own) hear.land();                   // what you said leaves the composer as it lands as your bubble
        const li = own ? addMsg('user', 'You', d.text) : null;
        if (APP3) { S.turnLive = true; S.askLi = li; pin.querySelector('.pin-q').textContent = own ? d.text : ''; }
        const sep = el('li', 'turn-sep');
        if (APP) sep.append(el('span', 'q', own ? d.text : 'Getting started'), el('span', 'when', clock()));
        else sep.append(el('span', 'no', `No. ${d.turn}, ${clock()}`), el('span', 'q', own ? d.text : 'Getting started'));
        trace.append(sep); stamp(sep);
        setStatus('thinking'); showThinking();
        if (APP3) updatePin();
        break;
      }
      case 'say':
        if (d.text !== S.lastSaid) addMsg('barnaby', 'Barnaby', d.text);
        if (APP3) { learnOwner(d.text); if (d.final !== false && d.text !== S.lastSaid) announce(d.text); }
        S.lastSaid = d.text;
        setStatus('speaking'); break;
      case 'tool.call': {
        if (APP3) walkTo(d);                               // the floor plan: the areas this turn went into
        if (!d.system || d.system === 'barnaby') {         // unlock, compose and build appear as their own steps
          if (d.tool === 'capabilities') S.calls.set(d.id, stepRow('doing', 'Checked what the system can do', '', `barnaby capabilities ${JSON.stringify(d.input || {})}`, 'plan'));
          else if (d.tool === 'connect') S.calls.set(d.id, stepRow('doing', 'Connecting a system', '', `barnaby connect ${JSON.stringify(d.input || {})}`, 'plan'));
          showThinking(); break;
        }
        const ep = endpointFor(d.system, d.tool);
        const p = plainCall(d, ep);
        const row = stepRow('doing', APP ? doingNow(p.line) : p.line, p.sub,
          `${d.system} ${d.tool}${ep ? '\n' + ep.key : ''}\n${JSON.stringify(d.input || {})}`, ep && !ep.read_only ? 'pen' : 'look');
        row.dataset.sub = p.sub; row.dataset.line = p.line; S.lastCall = row;
        if (APP3) { row.dataset.tool = d.tool; S.lastCallId = d.id; if (!/-k\d+$/.test(d.system)) (S.turnTools = S.turnTools || []).push(d.tool); }
        S.calls.set(d.id, row); setStatus('thinking', doingNow(p.line)); showThinking(); break;
      }
      case 'tool.result': {
        const row = S.calls.get(d.id); if (!row) break;
        if (APP3) {
          row._data = d.data !== undefined ? d.data : null;
          const aid = S.callCard[d.id];
          if (aid && S.cards[aid] && S.cards[aid].receipt) fillOrder(aid, d.data !== undefined ? d.data : parsePreview(d.preview));
          if (aid) setStatus('thinking', 'Thinking');
        }
        const why = d.ok ? failed(d.preview) : (previewText(d.preview) || 'It didn’t work');
        setStep(row, why ? 'err' : 'done', APP ? row.dataset.line : null, why ? why.slice(0, 120) : row.dataset.sub || '');
        addTech(row, '→ ' + previewText(d.preview).slice(0, 1600)); break;
      }
      case 'approval.requested': {
        if (thinkingRow) { thinkingRow.remove(); thinkingRow = null; }
        if (APP3) S.titles[d.id] = d.tier === 'write' && d.detail ? plainAsk(d.detail) : d.title;
        if (!APP3) showCard(d);                       // APP3: the ask joins his work first, then the card closes it
        const buildCard = APP3 && (d.kind === 'build' || d.tier === 'build');
        if ((d.kind === 'unlock' || d.kind === 'compose') && S.pendingGrow) { S.rows[d.id] = S.pendingGrow; S.pendingGrow = null; }
        else if (!buildCard || !plan) {
          S.rows[d.id] = stepRow('ask', `Asked you: ${S.titles[d.id] || d.title}`, '', null, KIND_ICON[d.kind] || 'pen');
          const call = S.lastCall;                     // APP: the order or the change waits under the yes it needs
          if (APP && call && call.classList.contains('doing') && call.nextElementSibling === S.rows[d.id]) {
            trace.insertBefore(S.rows[d.id], call);
            if (APP3) {
              const o = call.style.order; call.style.order = S.rows[d.id].style.order; S.rows[d.id].style.order = o;
              call.dataset.carded = '1'; S.cardCall[d.id] = S.lastCallId; S.callCard[S.lastCallId] = d.id;   // the card stands for it
            }
            if (d.detail) { call.dataset.sub = S.titles[d.id]; setStep(call, 'doing', null, S.titles[d.id]); }
          }
        }
        if (buildCard && plan) { planStep(plan, 'yes', 'doing'); planOpen(plan, false); }
        if (APP3) showCard(d);
        setStatus('growing'); break;
      }
      case 'approval.resolved': case 'approval.auto': {
        const yes = ev.type === 'approval.auto' || !!d.approved;
        if (APP3 && d.via === 'voice') hear.land();     // your spoken yes or no answered it: the words have landed
        const said = ev.type === 'approval.auto' ? 'Allowed by your settings' : yes ? 'You said yes' : 'You said not now';
        const title = S.titles[d.id] || d.title || '';
        if (APP3 && yes) keepYes(d, ev.type === 'approval.auto');     // for Changes, once the change is done
        const info = APP3 ? S.cards[d.id] : null;
        if (info && settleCard(d.id, yes, ev.type === 'approval.auto' ? 'auto' : d.via)) {   // APP3: the card becomes its receipt or its kept line
          const cat = info.cat;
          if (cat === 'build' && plan) {
            if (yes) { planStep(plan, 'yes', 'done', d.via === 'voice' ? 'You said yes aloud' : 'You said yes'); planStep(plan, 'add', 'doing'); }
            else { planStep(plan, 'yes', 'no', 'You said not now'); plan.rows.slice(-2).forEach(r => { r.state = 'skip'; }); finishPlan(plan, 'Not added: you said not now'); }
          }
          if (cat === 'key' && yes) S.keyPending = d.id;
          setStatus('thinking', !yes ? 'Carrying on' : { build: 'Adding it to the system', key: 'Fitting the new key', shortcut: 'Joining the steps into one',
            message: 'Sending the text', order: 'Placing the order' }[cat] || 'Going ahead');
          if (!(cat === 'build' && yes)) showThinking();
        } else {
          const c = document.getElementById('card-' + d.id); if (c) c.remove();
          if (title) {
            const li = addMsg('decision ' + (yes ? 'yes' : 'no'), 'You', '');
            const sd = el('b', 'said'); sd.append(APP3 && ev.type === 'approval.auto' ? settingsLink(said, 'approvals') : said);
            li.querySelector('.text').append(sd, el('span', 'sep', ': '), title);
            const b = APP3 && S.rows[d.id] && BATCHES[S.rows[d.id].dataset.b];   // APP3: the yes sits before the work it allowed
            if (b && !b.li.classList.contains('ask-only')) li.style.order = String(Number(b.li.style.order) - 5);
          }
        }
        const row = S.rows[d.id];
        if (row) setStep(row, yes ? 'done' : 'no', `${said}: ${title}`, '');
        break;
      }
      case 'growth.unlock.proposed':
        S.grow[d.endpoint] = d.ability;
        S.pendingGrow = stepRow('ask', `Asked you for a key: ${d.ability}`, '', `unlock ${d.endpoint}\n${d.reason || ''}`, 'key');
        S.grow['row:' + d.endpoint] = S.pendingGrow;
        setStatus('growing'); break;
      case 'growth.unlock.done': {
        S.fresh.add(d.endpoint); S.keyed.add(d.endpoint); S.keyPending = null;
        const row = S.grow['row:' + d.endpoint], ability = S.grow[d.endpoint] || d.tool;
        if (row) { setStep(row, 'done', `Key given: ${ability}`, '', 'key'); addTech(row, `unlocked ${d.endpoint} as ${d.tool} (${d.seconds}s)`); }
        else stepRow('done', `Key given: ${ability}`, '', `unlocked ${d.endpoint}`, 'key');
        if (APP3) {
          const y = takeYes('key', d.endpoint), w = (y && y.opens) || ability, c = addChange('key', w, y);
          S.keyWords[d.endpoint] = Array.isArray(w) ? listText(w) : String(w || '');
          c.eps = (c.eps || []).concat(d.endpoint); c.sys = d.system;
        }
        refreshState(); break;
      }
      case 'growth.compose.proposed':
        S.grow.compose = d.name || 'one step';
        if (Array.isArray(d.chain)) S.composeChain = d.chain;
        S.pendingGrow = S.grow.composeRow = stepRow('ask', `Asked to make it one step: ${S.grow.compose}`, '', d.description, 'passage');
        setStatus('growing', 'Waiting for your say-so'); break;
      case 'growth.compose.done': {
        S.fresh.add('skill:' + d.tool);
        S.skillNames[d.tool] = d.name || S.grow.compose || upperFirst(d.tool.replace(/_/g, ' '));
        const row = S.grow.composeRow;
        if (row) { setStep(row, 'done', `Made it one step: ${S.skillNames[d.tool]}`, '', 'passage'); addTech(row, `composed ${d.tool} (${d.seconds}s)`); }
        if (APP3 && S.waitRow) { setStep(S.waitRow, 'done', 'Joined the steps into one', d.seconds ? `in ${fmtDur(d.seconds)}` : ''); S.waitRow = null; }
        if (APP3) { const c = addChange('shortcut', S.skillNames[d.tool], takeYes('shortcut')); c.tool = d.tool; c.sys = d.system; }
        refreshState(); break;
      }
      case 'growth.build.started':
        if (APP3) {
          S.build = { method: d.method, path: d.path, branch: d.branch, title: sysTitle(d.system), t0: S.now, system: d.system };
          const p = makePlan('build', 'Making the missing piece', BUILD_STEPS());
          p.li.querySelector('.plan-name').after(el('span', 'plan-copy', `on a copy of ${S.build.title}`));
          planStep(p, 'copy', 'done', 'Yours stays as it is'); planStep(p, 'baseline', 'doing');
          setStatus('thinking', 'Making the missing piece, on a copy'); break;
        }
        S.buildRow = stepRow('done', 'Started on the missing piece', '', `${d.method} ${d.path}\n${d.spec}`, 'room');
        S.checksRow = null;
        setStatus('thinking', 'Writing the missing piece'); break;
      case 'growth.build.baseline':
        if (plan) {
          if (S.build) S.build.baseline = d;
          const n = d.total ? d.total - (d.failed || 0) : null;
          const bad = d.passed === false || d.failed;
          planStep(plan, 'baseline', bad ? 'err' : 'done', n != null ? `${n} of ${d.total} pass` : '');
          const r = plan.rows[1]; if (d.seconds) r.t0 = r.t1 - d.seconds * 1000;
          if (!bad && plan.phase < 0) { plan.phase = 0; planStep(plan, 'read', 'doing'); }   // the builder starts reading: always a step under way
          renderPlan(plan);
        }
        break;
      case 'growth.build.step': {
        if (plan) { planBuildStep(plan, d); const now = plan.rows.find(r => r.state === 'doing'); setStatus('thinking', now ? now.doing : 'Making the missing piece'); break; }
        if (APP3) break;
        const label = buildLabel(d.tool, String(d.target || ''));
        const tech = `${d.tool}: ${worktree(d.target)}`;
        if (S.group && S.group.label === label) {
          S.group.n++; addTech(S.group.row, tech);
          if (label === 'Wrote the change') setStep(S.group.row, 'doing', null, `${S.group.n} files`);
        } else {
          if (S.group) setStep(S.group.row, 'done', S.group.label);
          S.group = { label, n: 1, row: stepRow('doing', ING[label] || label, label === 'Wrote the change' ? '1 file' : '', tech, label === 'Wrote the change' ? 'pen' : 'look') };
          if (label === 'Ran the checks') S.checksRow = S.group.row;
        }
        setStatus('thinking', ING[label] || label); break;
      }
      case 'growth.build.tested': {          // may arrive after the write-up, so the checks row is kept by name
        if (plan) {
          if (S.build) S.build.tested = d;
          const ch = checksOf();
          planStep(plan, 'check', d.passed ? 'done' : 'err', ch ? `${ch.passed} of ${ch.total} pass` : d.passed ? 'They pass' : 'Some didn’t pass');
          if (!d.passed) finishPlan(plan, 'Stopped: some checks didn’t pass');
          break;
        }
        if (APP3) break;
        const m = /(\d+) passed/.exec(d.result || '');
        const row = S.checksRow || stepRow('doing', 'Ran the checks', '', null, 'done');
        if (S.group && S.group.row !== row) setStep(S.group.row, 'done', S.group.label);
        S.checksRow = null;
        setStep(row, d.passed ? 'done' : 'err', 'Ran the checks', d.passed ? (m ? `All ${m[1]} pass` : 'They pass') : 'Some did not pass');
        addTech(row, d.result); S.group = null; break;
      }
      case 'growth.build.written':
        if (plan) {
          if (d.ok) planStep(plan, 'check', 'doing');
          else { const r = plan.rows.find(x => x.state === 'doing'); if (r) planStep(plan, r.key, 'err', 'Couldn’t write it'); finishPlan(plan, 'Stopped: he couldn’t write it'); }
          break;
        }
        if (APP3) break;
        if (S.group) { setStep(S.group.row, 'done', S.group.label); S.group = null; }
        stepRow(d.ok ? 'done' : 'err', d.ok ? 'Finished writing it' : 'Could not write the missing piece', d.seconds ? `in ${Math.round(d.seconds)} seconds` : '', null, 'room');
        break;
      case 'growth.build.explained':
        S.built = d.name || '';
        if (APP3 && S.build) {
          Object.assign(S.build, { name: d.name, summary: d.summary, checks: d.checks, files: Array.isArray(d.files) ? d.files : null });
          learnOwner(d.summary);
          if (S.plan && S.plan.kind === 'build') {
            const p = S.plan; p.li.querySelector('.plan-name').textContent = `Making ${d.name || 'the missing piece'}`;
            if (Array.isArray(d.files)) {
              const isTest = f => /(^|[\\/])tests?[\\/]|(^|[\\/])test_[^\\/]*$|_test\.\w+$/.test(f.path);
              p.rows.find(r => r.key === 'write').sub = fileSub(d.files.filter(f => !isTest(f)).map(f => base(f.path)));
              const t = d.files.filter(isTest).map(f => base(f.path));
              const n = d.checks && d.checks.new;
              p.rows.find(r => r.key === 'test').sub = n && t.length ? `${n} new, in ${fileSub(t)}` : n ? `${n} new` : fileSub(t);
            }
            renderPlan(p);
          }
        }
        break;
      case 'growth.build.merged':
        S.lastCommit = d.commit ? { ...d.commit, system: d.system } : null;
        if (APP3) {
          if (S.build) S.build.commit = d.commit || null;
          if (plan) planStep(plan, 'add', 'doing', 'Added it; restarting');
          const u = S.build && S.build.receipt && S.build.receipt.querySelector('.fact.undo dd'); if (u) { u.textContent = ''; u.append(undoLine()); }
          break;
        }
        stepRow('done', 'Added it to the system', '', `merged ${d.branch}`, 'room'); break;
      case 'growth.build.done':
        (d.endpoints || []).forEach(k => S.fresh.add(k));
        if (APP3) {
          if (S.plan && S.plan.kind === 'build') {
            const p = S.plan, n = S.lastBuilt && S.lastBuilt.discovered;
            planStep(p, 'find', d.ok === false ? 'err' : 'done', n ? `It can do ${n} things now` : 'Found it');
            finishPlan(p, d.ok === false ? 'Added, but not found again' : 'Done, and added to yours after your yes', S.built ? `Made ${S.built}` : 'Made the missing piece');
          }
          const r = S.build && S.build.receipt; if (r) r.querySelector('.title').textContent = `Added to ${S.build.title}`;
          if (d.ok !== false) {
            const cm = S.lastCommit || (S.build && S.build.commit) || {}, c = addChange('build', S.built || 'the new piece', takeYes('build'));
            if (cm.sha) {
              c.sha = cm.sha; c.sys = d.system;
              if (!S.builds.some(b => b.sha === cm.sha)) S.builds.push({ system: d.system, sha: cm.sha, short: cm.short || cm.sha.slice(0, 7), name: S.built || '', endpoints: d.endpoints || [], undone: false });
            }
          }
          setStatus('thinking', 'Thinking');
          refreshState(); break;
        }
        stepRow('new', `Ready to use: ${S.built || 'the new piece'}`, '', `${(d.tools || []).join(', ')}\n${(d.endpoints || []).join(', ')}`, 'room');
        refreshState(); break;
      case 'synapse.run': {
        if (!APP3) break;
        const args = d.args || [];
        if (plan && plan.kind === 'connect') { plan.builds++; if (plan.rows[0].state !== 'done') planStep(plan, 'start', 'done'); planStep(plan, plan.builds === 1 ? 'read' : 'open', 'doing'); }
        else if (plan && plan.kind === 'build') planStep(plan, 'find', 'doing');
        else if (args.includes('--custom')) {
          S.waitRow = stepRow('doing', 'Joining the steps into one', `made from ${sysTitle(d.system)}’s own code`, `synapse ${args.join(' ').slice(0, 400)}`, 'passage');
          setStatus('thinking', 'Joining the steps into one');
        } else if (S.keyPending) setStatus('thinking', 'Fitting the new key');
        break;
      }
      case 'synapse.built':
        if (!APP3) break;
        if (plan && plan.kind === 'connect') {
          if (plan.builds <= 1) { planStep(plan, 'read', 'done', `Found ${d.discovered} things it can do`); planStep(plan, 'open', 'doing'); connectProgress('found', d); }
          else planStep(plan, 'open', 'done', `${d.exposed} of ${d.discovered}, to start`);
        } else if (plan && plan.kind === 'build') { S.lastBuilt = d; plan.rows[8].sub = `It can do ${d.discovered} things now`; renderPlan(plan); }
        break;
      case 'synapse.composed':
        if (APP3 && S.waitRow) { setStep(S.waitRow, 'done', 'Joined the steps into one', d.seconds ? `in ${fmtDur(d.seconds)}` : ''); S.waitRow = null; }
        break;
      // the model provider asked for a pause (a per-minute limit) or is busy: a labelled wait, as Synapse's are; in a
      // build, the step under way says it
      case 'brain.waiting': {
        if (!APP3) break;
        const text = d.text || 'Waiting for the model';
        const row = plan && plan.kind === 'build' ? plan.rows.find(r => r.state === 'doing') : null;
        if (row) { if (!S.planWait) S.planWait = { row, sub: row.sub }; row.sub = text; renderPlan(plan); }
        else if (S.brainWait && S.brainWait.isConnected) setStep(S.brainWait, 'doing', text, d.detail || '');
        else S.brainWait = stepRow('doing', text, d.detail || '', d.technical || '', 'brain');
        S.brainWho = d.who || 'the model';
        setStatus('thinking', text); break;
      }
      case 'brain.waited': {
        if (!APP3) break;
        if (S.planWait) { S.planWait.row.sub = S.planWait.sub; S.planWait = null; if (plan) renderPlan(plan); }
        if (S.brainWait) { setStep(S.brainWait, 'done', `Waited for ${d.who || S.brainWho}`, d.seconds >= 1 ? fmtDur(d.seconds) : ''); S.brainWait = null; }
        const now = plan && plan.rows.find(r => r.state === 'doing');
        setStatus('thinking', now ? now.doing : S.waitRow ? 'Joining the steps into one' : 'Thinking'); break;
      }
      case 'system.started':
        if (plan && plan.kind === 'connect') { planStep(plan, 'start', 'done'); planStep(plan, 'read', 'doing'); }
        else if (plan && plan.kind === 'build') { plan.rows[7].sub = 'Restarting it'; renderPlan(plan); }
        break;
      case 'system.restarted':
        if (!APP3) break;
        if (plan && plan.kind === 'build') { planStep(plan, 'add', d.ok === false ? 'err' : 'done', d.ok === false ? 'It didn’t restart' : 'Added and restarted'); if (d.ok !== false) planStep(plan, 'find', 'doing'); }
        else stepRow(d.ok === false ? 'err' : 'done', `Restarted ${sysTitle(d.system)}`, '', `restart ${d.system}`, 'plan');
        break;
      case 'system.connecting':
        if (APP3) {
          if (hello && hello.isConnected) { leaveColumn([hello]); hello.remove(); }   // the welcome stays until the plan replaces it
          S.connTitle = d.title;
          const p = makePlan('connect', `Connecting ${d.title}`, CONNECT_STEPS);
          planStep(p, 'start', 'doing');
          setStatus('thinking', `Reading ${d.title}`); connectProgress('reading', d); break;
        }
        S.connectRow = stepRow('doing', `Reading ${d.title}`, '', d.repo, 'plan');
        setStatus('thinking', `Reading ${d.title}`); break;
      case 'system.connected': {
        const said = `It can do ${d.discovered} things. To start, Barnaby may use the ${d.exposed.length} that only look something up.`;
        if (APP3 && plan && plan.kind === 'connect') {           // APP3: the plan says it; no second line
          planStep(plan, 'open', 'done', `${d.exposed.length} of ${d.discovered}, to start`); finishPlan(plan, said, `Connected ${d.title}`);
          if (thinkingRow) { thinkingRow.remove(); thinkingRow = null; }
        } else addMsg('note', 'Connected', `${upperFirst(d.title)}: ${lowerFirst(said)}`);
        if (APP3) {
          connectProgress('done', d);
          if (!S.changes.some(c => c.key === 'connect:' + d.system)) addChange('connect', d.title, null, 'connect:' + d.system);
        } else if (S.connectRow) setStep(S.connectRow, 'done', `Read ${d.title}`, `${d.discovered} things it can do`);
        else stepRow('done', `Read ${d.title}`, `${d.discovered} things it can do`, null, 'plan');
        if (APP3 && !S.turnLive) setStatus(null);        // a connection from the form has no turn to end: the bar settles here
        refreshState(); break;
      }
      case 'turn.end':
        setStatus(null); if (thinkingRow) { thinkingRow.remove(); thinkingRow = null; }
        if (APP3) {
          if (S.planWait) { S.planWait.row.sub = S.planWait.sub; S.planWait = null; }
          if (S.brainWait) { setStep(S.brainWait, 'err', `Stopped waiting for ${S.brainWho}`, ''); S.brainWait = null; }   // his apology says why
          closeBatch(); S.turnLive = false; updatePin();
          const chain = [...new Set(S.turnTools || [])]; if (chain.length > 1) S.lastChain = chain;
        }
        break;
      // what you took back (Settings, What he can do), each a change of its own, with when and your click
      case 'growth.key.revoked': {
        S.keyed.delete(d.endpoint); S.fresh.delete(d.endpoint);
        const s = S.systems.find(x => x.name === d.system), e = s && s.endpoints.find(x => x.key === d.endpoint);
        const w = S.keyWords[d.endpoint] || (e && lowerFirst(sentence(e.description))) || d.ability || d.endpoint;
        if (APP3) { const c = addChange('revoke', w, takenBack(d), `revoke:${d.endpoint}:${S.now}`); c.eps = (c.eps || []).concat(d.endpoint); c.sys = d.system; }
        refreshState(); break;
      }
      case 'growth.skill.removed': {
        S.fresh.delete('skill:' + d.tool);
        const s = S.systems.find(x => x.name === d.system), k = s && (s.skills || []).find(x => x.tool === d.tool);
        if (APP3) addChange('unshortcut', S.skillNames[d.tool] || d.name || (k && k.name) || upperFirst(String(d.tool).replace(/_/g, ' ')), takenBack(d), `unshortcut:${d.tool}:${S.now}`);
        refreshState(); break;
      }
      case 'growth.build.undone': {
        const b = S.builds.find(x => x.sha === d.sha || x.short === d.sha || (d.sha && x.sha.startsWith(d.sha)));
        if (b) { b.undone = true; b.endpoints.forEach(k => S.fresh.delete(k)); }
        if (APP3) {
          addChange('undo', (b && b.name) || d.name || 'the new piece', takenBack(d), `undo:${d.sha}:${S.now}`);
          const u = S.build && S.build.receipt && S.build.commit && S.build.commit.sha === (b && b.sha) && S.build.receipt.querySelector('.fact.undo dd');
          if (u) u.textContent = d.ok === false ? 'Couldn’t be undone' : 'Undone';
        }
        refreshState(); break;
      }
      case 'system.removed':
        if (APP3) addChange('disconnect', d.title || sysTitle(d.system), takenBack(d), `disconnect:${d.system}:${S.now}`);
        refreshState(); break;
      case 'system.failed':
      case 'synapse.failed': {                       // Synapse couldn't read it: say why, and where to fix it
        const why = String(d.reason || d.error || d.text || d.message || '');
        const cause = setupCause(why, d);
        if (plan) { const r = plan.rows.find(x => x.state === 'doing'); if (r) planStep(plan, r.key, 'err', 'Synapse couldn’t read it'); finishPlan(plan, 'Stopped: Synapse couldn’t read it'); }
        if (APP3) connectProgress('error', { text: why, cause });
        addMsg('error note', 'Synapse', why, cause);
        if (APP3 && !S.turnLive) setStatus(null);
        if (thinkingRow) { thinkingRow.remove(); thinkingRow = null; }
        break;
      }
      case 'log':
        if (d.level === 'error' || d.kind === 'setup') {
          const cause = setupCause(d.text, d);
          if (plan) { const r = plan.rows.find(x => x.state === 'doing'); if (r) planStep(plan, r.key, 'err', 'Something went wrong'); finishPlan(plan, 'Stopped: something went wrong'); }
          if (APP3 && $('#connect-form').classList.contains('busy')) connectProgress('error', { ...d, cause });
          addMsg('error note', 'Error', d.text, cause);
        }
        break;
    }
    if (APP3 && /^growth\.|^approval\.|^system\.(connected|removed)/.test(ev.type)) renderInspector();
    if (APP3) convButton();
    if (APP3 && window.BarnabySettings) window.BarnabySettings.onEvent(ev);
  }

  // APP3: the connect form says what is happening inside the sheet: "Reading quorum… found 13 things"
  function connectProgress(stage, d) {
    const f = $('#connect-form'); if (!APP3 || !f) return;
    let p = f.querySelector('.cprog'), fresh = false;
    if (!p) { p = el('div', 'cprog'); p.setAttribute('role', 'status'); f.append(p); fresh = true; }
    // the progress row is the answer to pressing Connect: bring it into view (it can sit below the sheet's fold)
    if (fresh && !FILM) requestAnimationFrame(() => p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    const name = S.connName || (d && d.title) || S.connTitle || 'it';
    f.classList.toggle('busy', stage === 'reading' || stage === 'found'); f.classList.add('has-prog');
    p.className = 'cprog ' + stage + (stage === 'reading' || stage === 'found' ? ' live' : '');
    p.textContent = '';
    if (stage === 'reading') p.append(markSVG(true), el('span', '', `Reading ${name}…`));
    else if (stage === 'found') p.append(markSVG(true), el('span', '', `Reading ${name}… found ${d.discovered} things`));
    else if (stage === 'done') {
      p.append(icon('can'), el('span', '', `Connected. ${upperFirst(name)} can do ${d.discovered} things; to start, he may use the ${d.exposed.length} that only look something up.`));
      S.connName = ''; f.reset();
    } else {
      p.append(icon('warn'), el('span', '', `Couldn’t connect ${name}. ${String((d && d.text) || '').slice(0, 160)}`));
      if (d && d.cause && SETUP_AT[d.cause]) p.append(settingsLink('Open Settings', SETUP_AT[d.cause]));
    }
  }

  // APP3: Changes, one history of what changed in what he can do: the first connection, each key given, each shortcut
  // made, each piece built, oldest first, each with when and whose yes. Built from the events the display has seen (the
  // server replays its recent history on connecting; the replay has the whole run). A yes (approval.resolved, with its
  // `via`) is kept until the change it allowed is done (growth.*.done), so a change that didn't happen never shows.
  const CHANGE_ICON = { connect: 'plug', key: 'key', shortcut: 'passage', build: 'room', revoke: 'lock', unshortcut: 'passage', undo: 'room', disconnect: 'plug' };
  const YES_KIND = { unlock: 'key', compose: 'shortcut', build: 'build' };
  function keepYes(d, auto) {
    const a = (S.cards[d.id] && S.cards[d.id].a) || (auto ? d : null) || {};
    const kind = YES_KIND[a.kind] || (a.tier === 'build' ? 'build' : '');
    if (!kind) return;
    const f = kind === 'key' ? endpointOfCard(a) : null;
    S.yeses.push({ id: d.id, kind, via: auto ? 'auto' : d.via || 'click', ts: S.now, turn: S.turn, endpoint: f ? f.ep.key : '', opens: a.opens || '' });
  }
  function takeYes(kind, endpoint) {
    let k = S.yeses.findIndex(y => y.kind === kind && (!endpoint || !y.endpoint || y.endpoint === endpoint));
    if (k < 0) return null;
    return S.yeses.splice(k, 1)[0];
  }
  function addChange(kind, what, yes, key) {
    const c = { key: key || (yes && yes.id) || `${kind}:${what}`, kind, what: [what], via: yes ? yes.via : kind === 'connect' ? 'connect' : 'click',
      ts: yes ? yes.ts : S.now, turn: S.turn };
    const last = S.changes[S.changes.length - 1];
    // keys given together (one request, a minute apart at most) are one change: "Keys given: texting customers and ..."
    if ((kind === 'key' || kind === 'revoke') && last && last.kind === kind && last.turn === c.turn && c.ts - last.ts < 60000 && last.via === c.via) {
      if (!last.what.includes(what)) last.what.push(what);
      return last;
    }
    S.changes.push(c);
    return c;
  }
  const opensShort = t => String(t || '').replace(/,\s*such as .*$/i, '').trim();
  function changeWhat(c) {
    if (c.kind === 'connect') return `Connected ${c.what[0]}`;
    if (c.kind === 'key') return `${c.what.length > 1 ? 'Keys' : 'Key'} given: ${listText(c.what.map(opensShort))}`;
    if (c.kind === 'shortcut') return `A shortcut: ${lowerFirst(c.what[0])}`;
    if (c.kind === 'revoke') return `${c.what.length > 1 ? 'Keys' : 'Key'} taken back: ${listText(c.what.map(opensShort))}`;
    if (c.kind === 'unshortcut') return `Shortcut removed: ${lowerFirst(c.what[0])}`;
    if (c.kind === 'undo') return `Undone: ${c.what[0]}`;
    if (c.kind === 'disconnect') return `Disconnected ${c.what[0]}`;
    return `A new piece: ${c.what[0]}`;
  }
  function changeWho(c) {
    if (c.via === 'connect') return 'You connected it';
    if (c.via === 'auto') return 'Allowed by your settings';
    return c.via === 'voice' ? 'Your spoken yes' : c.what.length > 1 ? 'Your clicks' : 'Your click';
  }
  function changeWhen(c) {                            // "14:20" today, "Mon 14:20" this week, else "23 Nov"
    if (S.changeTimes[c.key]) return S.changeTimes[c.key];
    const d = new Date(c.ts), now = new Date(nowMs()), hm = `${two(d.getHours())}:${two(d.getMinutes())}`;
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((day(now) - day(d)) / 864e5);
    return days <= 0 ? hm : days < 7 ? `${DAYS[d.getDay()]} ${hm}` : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  }
  // a row: what changed, then when and whose yes on one line ("Mon 08:55, your click")
  const changeSub = c => `${changeWhen(c)}, ${lowerFirst(changeWho(c))}`;
  // the sub line as shown: "allowed by your settings" opens Settings, Approvals
  function changeSubNode(c) {
    if (!APP3 || c.via !== 'auto') return changeSub(c);
    const f = document.createDocumentFragment(); f.append(`${changeWhen(c)}, `, settingsLink('allowed by your settings', 'approvals'));
    return f;
  }
  // a change still in force can be taken back from its row (live): a key still open, a shortcut still there, a piece
  // not yet undone; it opens Settings, What he can do, on its confirm
  function changeAction(c) {
    if (!APP3 || !LIVE) return null;
    const s = S.systems.find(x => x.name === c.sys) || S.systems[0]; if (!s) return null;
    if (c.kind === 'key') {
      const open = (c.eps || []).filter(k => s.endpoints.some(e => e.key === k && e.exposed && !e.denied));
      if (!open.length) return null;
      return quietAction(open.length > 1 ? 'Take the keys back' : 'Take the key back', 'can', open.length === 1 ? { kind: 'key', sys: s.name, id: open[0] } : null);
    }
    if (c.kind === 'shortcut' && c.tool && (s.skills || []).some(k => k.tool === c.tool)) return quietAction('Remove', 'can', { kind: 'shortcut', sys: s.name, id: c.tool });
    if (c.kind === 'build' && c.sha && builds(s.name).some(b => b.sha === c.sha && !b.undone)) return quietAction('Undo', 'can', { kind: 'build', sys: s.name, id: c.sha });
    return null;
  }
  function changeRows() { return S.changes.map(c => [CHANGE_ICON[c.kind], changeWhat(c), null, 'change', changeSubNode(c), changeAction(c)]); }
  function changesList() {                           // the same history in "What he can do", where there is no side panel
    const box = el('div', 'changes');
    const h = el('h4', 'area'); h.append(el('span', 'an', 'Changes'), el('span', 'aa', 'What changed, when, and whose yes'));
    const ul = el('ul', 'abilities');
    if (!S.changes.length) { const li = el('li', 'ab change empty'); li.append(el('span', 'what', 'Nothing yet')); ul.append(li); }
    for (const [ico, what, , , sub, act] of changeRows()) {
      const who = el('span', 'who'); who.append(sub); if (act) { who.classList.add('has-qa'); who.append(act); }
      const li = el('li', 'ab change'); li.append(icon(ico), el('span', 'what', what), who);
      ul.append(li);
    }
    box.append(h, ul);
    return box;
  }

  // APP3: the inspector, Claude-style: what he is connected to, how much he can use, what stays shut, and the changes
  // (each with when and whose yes). Quiet rows with right-aligned values; where state lives, not where the story is told.
  function openConnect() { toggleMap(true); const f = $('#connect-form input'); if (f && !FILM) f.focus(); }
  function renderInspector() {
    const box = $('#inspector'); if (!box) return;
    box.textContent = '';
    const section = (title, rows, empty) => {
      const sec = el('section', 'isec'); sec.append(el('h2', '', title));
      const ul = el('ul', 'irows');
      if (!rows.length && empty) { const li = el('li', 'irow empty'); li.append(el('span', 'ilabel', empty)); ul.append(li); }
      for (const [ico, label, value, cls, sub, act] of rows) {
        const li = el('li', 'irow' + (cls ? ' ' + cls : '')); li.append(icon(ico));
        const lab = el('span', 'ilabel', label);
        if (sub) { const s = el('span', 'isub'); s.append(sub); if (act) { s.classList.add('has-qa'); s.append(act); } lab.append(s); }
        li.append(lab);
        if (value != null) li.append(typeof value === 'string' ? el('span', 'ivalue', value) : value);
        ul.append(li);
      }
      sec.append(ul); box.append(sec);
    };
    const sys = S.systems[0];
    if (!sys) {
      const sec = el('section', 'isec start');
      sec.append(el('h2', '', 'No system yet'), el('p', 'ihelp', 'Connect the software your business runs on. Barnaby reads its code and lists everything it can do; to begin, he only looks things up.'));
      const go = el('button', 'iconnect', 'Connect a system'); go.type = 'button'; go.prepend(icon('plug')); go.onclick = openConnect;
      sec.append(go); box.append(sec);
    } else {
      const x = sys.exposed.length, n = sys.endpoints.length;
      const meter = el('span', 'ivalue meter'); const bar = el('i'); bar.style.width = (n ? 100 * x / n : 0) + '%';
      meter.append(`${x} of ${n}`, el('b', 'bar')); meter.lastChild.append(bar);
      const shut = sys.endpoints.filter(e => e.denied);
      section('System', [['plug', upperFirst(sys.title || sys.name), null], ['can', 'He can use', meter]]
        .concat(shut.length ? [['shut', 'Kept shut', String(shut.length), 'shut', lowerFirst(listText(shut.map(e => clause(e.description) || e.tool.replace(/_/g, ' '))))]] : []));
      section('Changes', changeRows(), 'Nothing yet');
      const more = el('button', 'imore', 'What he can do'); more.type = 'button'; more.append(icon('chev'));
      more.onclick = () => toggleMap(true); box.append(more);
    }
    if (S.convs && S.convs.length) {                   // earlier conversations, to reopen
      const sec = el('section', 'isec convs-sec'); sec.append(el('h2', '', 'Earlier conversations'));
      const ul = el('ul', 'irows convs');
      S.convs.slice(0, 6).forEach(c => { const li = el('li'); li.append(convRow(c)); ul.append(li); });
      sec.append(ul); box.append(sec);
    }
    box.append(el('p', 'ifoot', `${TOUCH ? 'Hold the button to talk.' : 'Hold Space to talk.'} A spoken yes works for orders and changes; keys and new pieces need a click.`));
  }

  // the server out of reach: a calm line under the bar ("Can't reach Barnaby. Is the server running?") while the event
  // stream is down and the server doesn't answer, gone as soon as it is back
  const offline = APP3 ? el('div', 'offline') : null;
  if (offline) {
    offline.setAttribute('role', 'status'); offline.hidden = true;
    offline.append(icon('warn'), el('span', 'off-t', 'Can’t reach Barnaby. Is the server running?'), el('span', 'off-sub', 'Trying again'));
    (document.querySelector('footer.input') || document.body).append(offline);   // just above the composer, centred on the column
  }
  function setOffline(on) { if (!offline || offline.hidden === !on) return; offline.hidden = !on; document.body.classList.toggle('is-offline', !!on); }
  async function probe() {
    try { const r = await fetch('/api/state', { cache: 'no-store' }); setOffline(r.status >= 500); } catch (_) { setOffline(true); }
  }
  function connectEvents() {
    const es = new EventSource('/api/events');
    es.onopen = () => setOffline(false);
    es.onmessage = m => { try { onEvent(JSON.parse(m.data)); } catch (e) { console.error(e); } };
    es.onerror = () => { es.close(); probe(); setTimeout(connectEvents, 1500); };
  }

  // ── input ──
  $('#ask-form').addEventListener('submit', async e => {
    e.preventDefault();
    const input = $('#ask-input'); const text = input.value.trim(); if (!text) return;
    input.value = '';
    let r;
    try { r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }); }
    catch (_) { input.value = text; if (APP3) setOffline(true); return; }   // not sent: your words stay in the field
    if (r.status === 409) addMsg('note', 'Barnaby', 'One moment, I am still on the last request.');
    else if (!r.ok && APP3) {                          // refused before he started: setup (no brain…) says so, with the fix
      let j = {}; try { j = await r.json(); } catch (_) {}
      const why = String(j.detail || j.error || j.message || `The server answered ${r.status}.`);
      input.value = text;
      addMsg('error note', 'Error', why, setupCause(why, j) || (r.status === 503 || r.status === 424 ? 'status' : ''));
    }
  });
  $('#connect-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (APP3) { S.connName = String(f.get('name') || '').trim(); connectProgress('reading', { title: S.connName }); }
    await fetch('/api/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: f.get('name'), title: f.get('name'), repo: f.get('repo'), base_url: f.get('base_url') }) });
  });
  const map = $('#map');
  const toggleMap = open => {
    map.hidden = !open; $('#toggle-map').setAttribute('aria-expanded', String(open));
    document.querySelectorAll('.sys-chip[aria-expanded]').forEach(c => c.setAttribute('aria-expanded', String(open)));
  };
  $('#toggle-map').onclick = () => toggleMap(map.hidden);
  $('#close-map').onclick = () => toggleMap(false);

  // the household view's words and marks on the fixed parts of the page
  let themeSet = null;                                 // APP3: the light/dark switch (film mode's theme() uses it)
  let themePref = 'light', applyTheme = () => {}, toolsBar = null;   // APP3: Settings' Look, and the bar it adds its button to
  if (HUMAN) {
    const brandUse = $('.brand use'); if (brandUse) brandUse.setAttribute('href', '#i-bell');
    $('#toggle-map').textContent = 'What he can do';
    $('#map .panel-head h2').textContent = 'What he can do';
    const tr = trace.closest('section'); tr.setAttribute('aria-label', COPY.trace); $('h2', tr).textContent = COPY.trace;
    const talk = $('#talk'); talk.prepend(icon('mic', 'mic'));
    talk.after(el('span', 'talk-hint', 'or hold the space bar'));
    if (APP3) {
      const brand = $('.brand'); brand.textContent = ''; brand.append(markSVG(false), el('span', '', 'Barnaby'));
      const insp = $('#inspector'); if (insp) insp.hidden = false;
      const tools = el('div', 'tbar-tools');
      const themeBtn = el('button', 'icon-btn theme'); themeBtn.type = 'button';
      const setTheme = t => { document.documentElement.dataset.theme = t; themeBtn.setAttribute('aria-label', t === 'dark' ? 'Light mode' : 'Dark mode'); themeBtn.title = themeBtn.getAttribute('aria-label'); themeBtn.textContent = ''; themeBtn.append(icon(t === 'dark' ? 'sun' : 'moon')); };
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
      themeSet = setTheme;
      // the preference (Settings, Look): light, dark or system (this computer's own, followed as it changes)
      const darkMQ = matchMedia('(prefers-color-scheme: dark)');
      try { const u = /[?&]theme=(light|dark|system)\b/.exec(location.search); themePref = u ? u[1] : localStorage.getItem('barnaby-theme') || 'light'; } catch (_) { themePref = 'light'; }
      applyTheme = (pref, persist) => {
        themePref = /^(light|dark|system)$/.test(pref) ? pref : 'light';
        setTheme(themePref === 'system' ? (darkMQ.matches ? 'dark' : 'light') : themePref);
        if (persist) try { localStorage.setItem('barnaby-theme', themePref); } catch (_) {}
      };
      darkMQ.addEventListener('change', () => { if (themePref === 'system') setTheme(darkMQ.matches ? 'dark' : 'light'); });
      themeBtn.onclick = () => {
        const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        applyTheme(t, true);
        if (window.BarnabySettings) window.BarnabySettings.saveTheme(t);   // and on the server, with the rest of Settings
      };
      const panelBtn = el('button', 'icon-btn panel'); panelBtn.type = 'button'; panelBtn.setAttribute('aria-label', 'Show or hide the side panel'); panelBtn.title = 'Side panel';
      panelBtn.append(icon('panel')); panelBtn.onclick = () => { S.panelChosen = true; document.body.classList.toggle('insp-closed'); };
      newBtn = el('button', 'icon-btn newconv'); newBtn.type = 'button'; newBtn.setAttribute('aria-label', 'New conversation'); newBtn.title = 'New conversation';
      newBtn.append(icon('new')); newBtn.onclick = () => newConversation();
      tools.append(newBtn, themeBtn, panelBtn);       // settings.js adds Settings before the side panel's switch
      $('.top').append(tools); toolsBar = tools;
      $('#systems-chips').addEventListener('click', () => toggleMap(map.hidden));
      const plus = el('button', 'plus'); plus.type = 'button'; plus.setAttribute('aria-label', 'Connect a system'); plus.title = 'Connect a system';
      plus.append(icon('plus')); plus.onclick = openConnect;
      $('#talk').before(plus);
      $('#ask-input').placeholder = TOUCH ? 'Ask Barnaby anything' : 'Ask Barnaby anything, or hold Space to talk';
      $('#ask-form button').setAttribute('aria-label', 'Ask'); $('#ask-form button').prepend(icon('send'));
      $('.talk-hint').textContent = 'Space'; $('.talk-hint').setAttribute('aria-hidden', 'true');
      $('#talk').title = TOUCH ? 'Hold to talk' : 'Hold to talk (or hold Space)';
      // quieter for screen readers: the status and the cards no longer re-announce every step (see announce())
      $('#status').setAttribute('aria-live', 'off'); $('#cards').removeAttribute('aria-live');
      // the connect form, in the household's words; the placeholders are examples, not answers
      const form = $('#connect-form');
      [['name', 'Its name', 'e.g. Quorum'], ['repo', 'Its code (folder)', 'e.g. C:\\Code\\quorum'], ['base_url', 'Where it runs (web address)', 'e.g. http://127.0.0.1:8000']]
        .forEach(([n, label, ph]) => { const i = form.querySelector(`[name="${n}"]`); if (!i) return; i.placeholder = ph; const l = i.closest('label'); if (l) l.firstChild.textContent = label + ' '; });
    }
    if (APP) {
      const tm = $('#toggle-map'); tm.textContent = ''; tm.append(icon('plan'), el('span', 'lab', 'What he can do'));
      const h = $('#connect-form h3');
      h.textContent = 'Connect a system';
      h.after(el('p', 'help', 'Barnaby reads its code and lists everything it can do. To begin, he only uses the things that look something up.'));
    }
    setStatus(null);
  }

  // empty state: Barnaby introduces himself (removed by the first real message, or when a connection starts). A new
  // conversation's welcome (fresh) speaks of the system he already has, and lists the earlier conversations to reopen.
  let hello = null, observer = null;
  function makeHello(fresh) {
    hello = addMsg('barnaby intro' + (fresh ? ' fresh' : ''), 'Barnaby', 'Good day. Point me at a system and ask me anything about it; if it can’t do what you need yet, I’ll see what can be done.');
    if (APP) {                       // a welcome that teaches the two controls, and the way in when there is no system yet
      const how = el('ul', 'how');
      const talkWay = TOUCH ? 'Hold the button below and ask out loud.' : 'Hold the button below, or the space bar, and ask out loud.';
      for (const [ico, txt] of [['mic', talkWay], ['keys', 'Or type your question and press Enter.']]) {
        const li = el('li'); li.append(icon(ico), el('span', '', txt)); how.append(li);
      }
      const go = el('button', 'connect-first', 'Connect a system'); go.type = 'button';
      go.prepend(icon('plug'));
      go.onclick = () => { toggleMap(true); const f = $('#connect-form input'); if (f) f.focus(); };
      if (APP3) {
        const sys = fresh && S.systems[0];
        hello.querySelector('.text').textContent = 'Good day. What can I look into?';
        hello.prepend(markSVG(false));
        hello.append(el('p', 'sub', sys ? `Ask me anything about ${sys.title || sys.name}. If it can’t do what you need yet, I’ll see what can be done.`
          : 'Point me at a system and ask me anything about it. If it can’t do what you need yet, I’ll see what can be done.'));
      }
      if (fresh && APP3) hello.append(go);            // a new conversation: you know the controls; the earlier ones instead
      else hello.append(how, go);
      if (APP3 && S.convs.length) hello.append(earlierList());
    }
    if (observer) observer.disconnect();
    const mine = hello;
    observer = new MutationObserver(() => { if (messages.children.length > 1) { mine.remove(); observer.disconnect(); } });
    observer.observe(messages, { childList: true });
  }

  // ── APP3: conversations ──
  // "New conversation" (the top bar) moves the thread into Earlier conversations and starts an empty one, with the
  // welcome. What he knows about the system (keys, shortcuts, what he built, Changes, What he can do) belongs to no
  // conversation and stays as it is. An earlier conversation reopens from the welcome or the side panel and carries on
  // where it stopped; the one you were in takes its place among the earlier ones. While he is working on a request or a
  // card waits for your answer, the button waits too. The live app keeps when each was started or reopened on this
  // computer, so the server's replay of its history splits the same way after a reload.
  S.convs = []; S.convStart = 0;                       // the earlier ones, newest first: {id, title, when, parts}
  let convN = 0;
  const LIVE = APP3 && !FILM && !params.has('mock') && !params.has('static');
  const MARKS = 'barnaby-conversations';
  let marks = [], markAt = 0, markTimer = null;
  if (LIVE) try { marks = (JSON.parse(localStorage.getItem(MARKS) || '[]') || []).filter(m => m && m.t && /^(new|open)$/.test(m.do)); } catch (_) { marks = []; }
  function saveMark(m) {
    if (!LIVE) return;
    marks = marks.concat([m]).slice(-80); markAt = marks.length;
    try { localStorage.setItem(MARKS, JSON.stringify(marks)); } catch (_) { /* a private window: this session only */ }
  }
  function applyMarks(upTo) {                          // the replay reached `upTo` (ms): what was pressed before it
    while (markAt < marks.length && marks[markAt].t <= upTo) {
      const m = marks[markAt++];
      if (m.do === 'new') newConversation({ force: true, replay: true, start: m.t });
      else reopenConversation(m.conv, { force: true, replay: true });
    }
  }
  function marksSoon() {                               // the replay's burst is over: the last presses, after it
    clearTimeout(markTimer);
    markTimer = setTimeout(() => applyMarks(Date.now()), 400);
  }
  const convBlocked = () => !!(S.turnLive || cards.querySelector('.card.choice') || (S.plan && S.plan.live) || (S.batch && S.batch.live));
  function convWhen() {                                // when it was last used: "08:52" today, "Mon 08:52" this week
    if (FILM && S.clockText) return S.todayWord && S.todayWord !== 'today' ? `${upperFirst(S.todayWord)}, ${S.clockText}` : S.clockText;
    const d = new Date(S.now), now = new Date(LIVE ? Date.now() : S.now), hm = `${two(d.getHours())}:${two(d.getMinutes())}`;
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((day(now) - day(d)) / 864e5);
    return days <= 0 ? hm : days === 1 ? `Yesterday, ${hm}` : days < 7 ? `${DAYS[d.getDay()]} ${hm}` : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  }
  function stashThread(id, when) {                     // the thread as it is, out of the column and into the earlier ones
    const parts = [[...messages.children].filter(n => n !== hello), [...trace.children], [...cards.children]];
    if (!parts.some(p => p.length)) return null;
    const u = parts[0].find(n => n.matches('.msg.user')), plan = parts[1].find(n => n.matches('.plan'));
    const title = u ? u.querySelector('.text').textContent : plan ? plan.querySelector('.plan-name').textContent : 'A conversation';
    parts.flat().forEach(n => n.remove());
    const c = { id, title, when: when || convWhen(), parts };
    S.convs.unshift(c);
    return c;
  }
  function clearLive() {                               // nothing of the old thread is live in the new one
    if (thinkingRow) { thinkingRow.remove(); thinkingRow = null; }
    closeBatch();
    Object.assign(S, { batch: null, askLi: null, group: null, lastCall: null, lastSaid: '' });
    if (S.plan && !S.plan.live) S.plan = null;
    document.body.classList.remove('working', 'planning', 'pinned');
  }
  function newConversation(opts = {}) {
    if (!APP3 || (!opts.force && convBlocked())) return false;
    clearLive();
    const was = S.convStart;
    if (![...messages.children].some(n => n !== hello) && !trace.children.length && !cards.children.length) return false;
    if (!opts.replay) leaveColumn(columnItems());      // the thread stays until the welcome replaces it
    if (!stashThread(S.convStart, opts.when)) return false;
    if (LIVE && !opts.replay) convSwitch({ stash: String(was) });   // Barnaby's chat context starts fresh too
    S.convStart = opts.start || (LIVE ? Date.now() : ++convN);
    if (hello && hello.isConnected) hello.remove();
    makeHello(true);
    scroller.scrollTop = 0; filmSub(0); updatePin();
    if (S.arrival) S.arrival.swapped = true;            // film: the column was swapped, not scrolled
    if (!opts.replay) saveMark({ t: S.convStart, do: 'new' });
    renderInspector(); convButton();
    return true;
  }
  // the backend keeps each conversation's chat context (POST /api/conversation): only the chat changes; what he can do,
  // his keys and every change stay, because they live in the systems and the approvals
  function convSwitch(body) {
    fetch('/api/conversation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .catch(() => {});
  }
  function reopenConversation(id, opts = {}) {
    if (!APP3 || (!opts.force && convBlocked())) return false;
    const k = S.convs.findIndex(c => c.id === id); if (k < 0) return false;
    const c = S.convs.splice(k, 1)[0];
    clearLive();
    if (LIVE && !opts.replay) convSwitch({ stash: String(S.convStart), open: String(c.id) });   // and his context with it
    if (!opts.replay) leaveColumn(columnItems());      // what was there stays until the earlier one replaces it
    stashThread(S.convStart);                          // the one you were in, if anything was said in it
    if (hello && hello.isConnected) hello.remove();
    const [m, t, cd] = c.parts; messages.append(...m); trace.append(...t); cards.append(...cd);
    S.convStart = c.id;
    if (!opts.replay) saveMark({ t: LIVE ? Date.now() : 0, do: 'open', conv: c.id });
    filmSub(0); settle(); renderInspector(); convButton();
    return true;
  }
  function convRow(c) {
    const b = el('button', 'conv'); b.type = 'button';
    b.append(icon('msg'), el('span', 'ct', c.title), el('span', 'cw', c.when));
    b.setAttribute('aria-label', `Reopen “${c.title}”, ${c.when}`); b.title = c.title;
    b.onclick = () => reopenConversation(c.id);
    return b;
  }
  function earlierList() {
    const box = el('div', 'earlier'), ul = el('ul', 'convs');
    box.append(el('h4', '', 'Earlier conversations'));
    S.convs.slice(0, 3).forEach(c => { const li = el('li'); li.append(convRow(c)); ul.append(li); });
    box.append(ul);
    return box;
  }
  function convButton() {
    if (!newBtn) return;
    const blocked = convBlocked();
    newBtn.disabled = blocked;
    newBtn.title = blocked ? 'New conversation (once he has finished)' : 'New conversation';
  }

  makeHello();

  // a clean display (the replay's restart and the film's seek)
  function reset() {
    messages.textContent = ''; trace.textContent = ''; cards.textContent = '';
    thinkingRow = null; S.batch = null; Object.keys(BATCHES).forEach(k => delete BATCHES[k]);
    Object.assign(S, { calls: new Map(), turn: 0, lastSaid: '', fresh: new Set(), keyed: new Set(), titles: {}, rows: {}, grow: {},
      skillNames: {}, built: '', pendingGrow: null, buildRow: null, group: null, cards: {}, cardCall: {}, callCard: {}, build: null,
      plan: null, waitRow: null, keyPending: null, turnLive: false, askLi: null, composeChain: null, lastChain: null, turnTools: [],
      doing: '', offset: 0, owner: '', lastCall: null, lastCallId: null, lastBuilt: null, connectRow: null, checksRow: null, walk: [],
      changes: [], yeses: [], arrival: null, convs: [], convStart: 0, builds: [], keyWords: {}, lastCommit: null });
    convN = 0;
    document.body.classList.remove('working', 'planning', 'pinned');
    const f = $('#connect-form'); if (f) { f.classList.remove('busy', 'has-prog'); const p = f.querySelector('.cprog'); if (p) p.remove(); }
    hearClear(); if (composer) composer.querySelectorAll('.heard.leaving').forEach(n => n.remove());
    filmSub(0); setStatus(null); makeHello(); if (APP3) { renderInspector(); convButton(); }
  }
  // film mode: a frozen moment the capture sets (see the API at the top of this file)
  function liveStart() {
    if (S.batch && S.batch.live) return S.batch.start;
    if (S.plan && S.plan.live) return S.plan.t0;
    return thinkingRow && thinkingRow.isConnected ? S.turnAt || S.now : null;
  }
  function freeze(on) { S.frozen = !!on; if (on) S.offset = 0; if (APP3) tick(); }
  // film: the column's scroll to the exact position, a fraction of a pixel included. The browser scrolls by whole CSS
  // pixels (three device pixels at the capture's 3x), so the rest is drawn by moving the column's items (the CSS
  // `translate`, which composes with their rise); a slow ease then moves a third of a pixel at a time, never in steps.
  let subY = 0;
  function filmSub(frac) {
    subY = FILM ? frac || 0 : 0;
    if (FILM) scroller.style.setProperty('--film-sub', (-subY).toFixed(3));
  }
  const scrollY = () => scroller.scrollTop + subY;
  const maxScroll = () => Math.max(0, scroller.scrollHeight - scroller.clientHeight);
  function scrollToY(y) {
    y = Math.min(maxScroll(), Math.max(0, y));
    scroller.scrollTop = Math.floor(y);
    filmSub(y - scroller.scrollTop);
    updatePin();
    return y;
  }
  // where a scroll goes: px, 'top', 'bottom', 'foot:<selector>' (its foot 16px above the column's), 'head:<selector>'
  // (its head 12px below the column's top, or under the pinned request), or a selector or name (centred)
  function scrollTarget(to, find) {
    if (typeof to === 'number') return to;
    if (to === 'top') return 0;
    if (to === 'bottom' || to == null) return maxScroll();
    const m = /^(foot|head):(.+)$/.exec(String(to)), n = find ? find(m ? m[2] : to) : document.querySelector(m ? m[2] : to);
    if (!n) return scrollY();
    const c = scroller.getBoundingClientRect(), r = n.getBoundingClientRect();
    const top = r.top - c.top + scrollY(), bottom = r.bottom - c.top + scrollY();
    if (m && m[1] === 'foot') return bottom - scroller.clientHeight + 16;
    if (m) return top - 12 - (document.body.classList.contains('pinned') ? pin.firstChild.offsetHeight : 0);
    return (top + bottom) / 2 - scroller.clientHeight / 2;
  }
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const easeInOut = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);   // a scroll that starts and lands softly
  const GHOST = 0.18;                                   // your words leaving the composer as the bubble rises
  const film = {
    settleView() {
      const open = [...cards.querySelectorAll('.card.choice')].pop();
      filmSub(0);
      scroller.scrollTop = scroller.scrollHeight;
      if (hello && hello.isConnected && hello.classList.contains('fresh') && columnItems().length === 1) scroller.scrollTop = 0;   // a new conversation: its welcome from the top
      if (open) bringIntoView(open);
      updatePin(); tick();
    },
    // scroll(to): straight there, as before (returns the scroll). scroll(to, {t, dur, from, ease}): `t` seconds into an
    // eased scroll of `dur` seconds (0.6) from `from` (default: where the column was when this scroll began, at t <= 0
    // or a new `to`) to `to`; ease 'inout' (default) or 'app'. Returns {scroll, from, to, p}; call it every film frame.
    scroll(to, find, opts) {
      if (!opts || opts.t == null) {
        filmSub(0); S.tween = null;
        if (typeof to === 'number') scroller.scrollTop = to;
        else if (to === 'top') scroller.scrollTop = 0;
        else if (to === 'bottom' || to == null) scroller.scrollTop = scroller.scrollHeight;
        else if (/^(foot|head):/.test(String(to))) scroller.scrollTop = Math.round(scrollTarget(to, find));
        else { const n = find(to); if (n) n.scrollIntoView({ block: 'center' }); }
        updatePin(); return scroller.scrollTop;
      }
      const key = String(to), dur = opts.dur != null ? +opts.dur : 0.6, old = S.tween;
      // a new scroll: another target, t at or before its start, time gone back, or the last one finished and t is
      // within this one (the same target, later in the film); a seek in between doesn't restart it
      if (!old || old.key !== key || opts.t <= 0 || opts.t + 1e-6 < old.lastT || (old.p >= 1 && opts.t < dur)) S.tween = { key, from: scrollY(), to: scrollTarget(to, find) };
      const tw = S.tween, from = opts.from != null ? +opts.from : tw.from, target = opts.to != null ? +opts.to : tw.to;
      const p = dur > 0 ? clamp01(opts.t / dur) : 1;
      tw.p = p; tw.lastT = opts.t;
      const y = tw.y = scrollToY(from + (target - from) * (opts.ease === 'app' ? easeApp : easeInOut)(p));
      return { scroll: +y.toFixed(3), from, to: target, p };
    },
    clock(text, byCard) {                      // byCard: {a1: '08:55', a2: '08:56'}, a card's own time over `text`
      S.clockText = text || ''; S.clockKeys = byCard && typeof byCard === 'object' ? { ...byCard } : {};
      document.querySelectorAll('.stamp').forEach(s => { const k = s.dataset.key && S.clockKeys[s.dataset.key]; if (k || S.clockText) s.textContent = k || S.clockText; else { const d = new Date(+s.dataset.ts); s.textContent = `${two(d.getHours())}:${two(d.getMinutes())}`; } });
    },
    today(word) { S.todayWord = word || 'today'; renderInspector(); renderMap(); },
    elapsed(sec) { const t0 = liveStart(); S.offset = (t0 != null ? t0 : S.now) + sec * 1000 - S.now; tick(); },
    timer(text) { S.timerText = text || ''; tick(); },
    panel(on) {                                // true or false; 'auto' as the app decides (open once there is a system)
      if (on === 'auto') { S.panelChosen = false; fitPanel(); } else { S.panelChosen = true; document.body.classList.toggle('insp-closed', !on); }
      return !document.body.classList.contains('insp-closed');
    },
    // "What he can do", open or closed. On a narrow window the column steps back behind it (a 0.2 s fade live);
    // opts.t draws that fade `t` seconds after the click (call it every film frame); without, it is done at once
    sheet(on, opts) {
      if (!!on === map.hidden) { toggleMap(!!on); if (on) map.scrollTop = 0; }
      const k = opts && opts.t != null ? clamp01(opts.t / 0.2) : 1;
      document.body.style.setProperty('--film-scrim', String(+(on ? k : 0).toFixed(4)));
      return { open: !map.hidden, scrim: on ? k : 0 };
    },
    // Hold to talk held (or Space): pressed in, the level bars, "Listening…", the bar says Listening, and no words yet
    // (the beat before speech). Let go: the words heard stay in the composer until the bubble lands (its seek).
    listen(on) {
      const t = $('#talk'); t.classList.toggle('on', !!on);
      const l = t.querySelector('.label'); if (l) l.textContent = on ? 'Listening…' : 'Hold to talk';
      if (on && !H.held) hear.start();
      else if (!on && H.held) hear.stop();
      return { held: H.held, words: hear.words };
    },
    // what he hears, in the composer. interim('Right. Barnaby, is it?') shows those words; interim(null) clears them.
    // interim({text, words, t, lag, fade, final}): the words of `text` (the line as written) heard by `t` seconds into
    // the line, on the voice's word times `words` ([["right", 0, .48], …] from video/v2/audio/voice/words.json, the same
    // clock as t): each appears `lag` (0.06 s) after its spoken start and fades in over `fade` (0.12 s). final: true
    // settles them (ink), as the final transcript does once you let go. Returns {shown, of, text}.
    interim(spec, opts = {}) {
      if (spec == null || spec === '' || spec === false) {
        H.last = ''; H.done = H.part = ''; H.settled = false;
        if (H.held) hearPaint(); else hearClear();
        return { shown: 0, of: 0, text: '' };
      }
      if (typeof spec === 'string') spec = { ...opts, text: spec };
      const toks = wordsOf(spec.text);
      let opac = null, from = null, shown = toks.length;
      if (Array.isArray(spec.words) && spec.t != null) {
        const at = wordStarts(toks, spec.words), lag = spec.lag != null ? +spec.lag : 0.06, fade = spec.fade != null ? +spec.fade : 0.12;
        from = at.map(s => s + lag);
        opac = from.map(s => +(fade > 0 ? clamp01((spec.t - s) / fade) : spec.t >= s ? 1 : 0).toFixed(4));
        shown = opac.findIndex(o => o <= 0); if (shown < 0) shown = toks.length;
      }
      heard.style.opacity = ''; heard.style.transform = '';
      if (!H.busy) { H.before = S.status || [null, '']; H.busy = true; paintStatus('listening'); }
      H.done = ''; H.part = toks.slice(0, shown).join(' '); H.settled = !!spec.final; H.last = spec.text;
      // the field grows a line as the first word of each new line comes in (0.22 s, the app's ease)
      hearPaint(opac ? { opac: opac.slice(0, shown), starts: from.slice(0, shown), t: spec.t } : null);
      return { shown, of: toks.length, text: H.part, lines: H.lines, field: +H.h.toFixed(3) };
    },
    // New conversation, pressed now: the thread moves to Earlier conversations, the welcome takes its place.
    // opts.when labels it in the earlier list ("Yesterday, 16:21"; default the film's clock and today()). A later
    // seek keeps it only if told: barnabyFilm.seek(target, {split: [the event it was pressed after]}).
    newConversation(opts = {}) {
      const ok = newConversation({ force: !!opts.force, when: opts.when });
      return { ok, earlier: film.conversations() };
    },
    reopen(id) { return reopenConversation(id); },
    // the earlier conversations, newest first: [{id, title, when}]; labels ({0: 'Yesterday, 16:21'}, by place in the
    // list) prints the film's canon time on them
    conversations(labels) {
      if (labels && typeof labels === 'object') {
        S.convs.forEach((c, i) => { if (labels[i] != null) c.when = String(labels[i]); });
        const e = hello && hello.querySelector('.earlier'); if (e && S.convs.length) e.replaceWith(earlierList());
        renderInspector();
      }
      return S.convs.map(c => ({ id: c.id, title: c.title, when: c.when }));
    },
    theme(t) { if (themeSet && (t === 'dark' || t === 'light')) themeSet(t); return document.documentElement.dataset.theme || 'light'; },
    // Changes: the list as shown ([{key, kind, what, who, when}]); `times` ({key: 'Mon 08:55'}) prints the film's canon
    // time on a change (the run was recorded in one sitting; the film spreads it over three days)
    changes(times) {
      if (times && typeof times === 'object') { S.changeTimes = { ...times }; renderInspector(); renderMap(); }
      return S.changes.map(c => ({ key: c.key, kind: c.kind, what: changeWhat(c), who: changeWho(c), when: changeWhen(c) }));
    },
    // an arrival, frame by frame: seek() notes the column's scroll just before its target event (arriveFrom) and after
    // it (arriveTo), and what the event added; arrive(sec) then draws that moment `sec` seconds on: each new bubble,
    // card, receipt, plan or sticker part-way through its rise (0.22 s), the column part-way through its glide (0.35 s),
    // the words you said leaving the composer (0.18 s) as your bubble rises, the composer closing back to one line over
    // the glide, and what the arrival replaced (the welcome, a thread) fading out over the rise. The column keeps its foot
    // on the composer: as the composer grows (the words heard wrapping to a new line), the column scrolls by as much.
    arriveFrom() {
      film.settleView();
      heard.style.opacity = ''; heard.style.transform = '';
      leaveClear();
      S.leave = null;
      S.arrival = { from: scrollY(), had: new Set(columnItems()) };
    },
    arriveTo() {
      const a = S.arrival; if (!a || !a.had) return null;
      a.to = scrollY(); a.nodes = columnItems().filter(n => !a.had.has(n)); a.had = null;
      if (a.swapped) a.from = a.to;                     // a new conversation: the column was swapped, not scrolled
      const bubble = a.nodes.find(n => n.matches('.msg.user')), same = (x, y) => wordsOf(x).map(plainWord).join(' ') === wordsOf(y).map(plainWord).join(' ');
      a.ghost = bubble && H.last && same(bubble.querySelector('.text').textContent, H.last) ? H.last : '';
      a.h0 = H.h;                                       // the composer's field when the column's target was measured
      a.leave = S.leave; S.leave = null;                // what this arrival replaced (a copy, where it was)
      if (a.ghost && composer && !H.busy) {             // how many lines the words leaving fill
        H.part = a.ghost; hearPaint(); a.ghostLines = H.lines; H.part = ''; hearPaint();
      }
      return { from: a.from, to: a.to, nodes: a.nodes.filter(n => n.matches(RISES)).length, ghost: !!a.ghost, replaced: a.leave ? a.leave.copies.length : 0 };
    },
    arrive(sec, opts = {}) {
      const a = S.arrival || {}, t = Math.max(0, +sec || 0);
      a.t = t;
      const nodes = (opts.nodes ? [...document.querySelectorAll(opts.nodes)] : a.nodes || []).filter(n => n.isConnected && n.matches(RISES));
      document.querySelectorAll('.film-arrive').forEach(n => { if (!nodes.includes(n)) { n.classList.remove('film-arrive'); n.style.removeProperty('--film-arrive'); } });
      nodes.forEach(n => { n.classList.add('film-arrive'); n.style.setProperty('--film-arrive', t.toFixed(4)); });
      const from = opts.from != null ? opts.from : a.from, to = opts.to != null ? opts.to : a.to;
      const G = opts.glide != null ? opts.glide : GLIDE, D = opts.delay || 0;
      a.glideEnd = G + D; a.gFrom = from; a.gTo = to;
      // the composer first (the column follows it): the words leave as the bubble rises (0.18 s), the field closes over
      // the glide (0.35 s, on the glide's own ease, so the column moves one way only)
      if (a.ghost && composer && !H.busy) {
        const q = clamp01(t / GHOST), k = easeApp(clamp01(t / GLIDE)), n = a.ghostLines || 1;
        H.part = q < 1 ? a.ghost : ''; H.settled = true;
        hearPaint({ h: heardH(1) + (heardH(Math.min(n, HEARD_MAX)) - heardH(1)) * (1 - k), over: HEARD_LINE * Math.max(0, n - HEARD_MAX) });
        heard.style.opacity = q < 1 ? String(+(1 - easeApp(q)).toFixed(4)) : '';
        heard.style.transform = q < 1 ? `translateY(${(-6 * easeApp(q)).toFixed(3)}px)` : '';
        if (q >= 1) H.part = '';
      }
      // the column's glide, its foot kept on the composer: `lift` is how much taller the composer is than when the target
      // was measured; `from` (the frame before) already has its lift in it, so the glide runs between the two without it
      let p = 1;
      if (from != null && to != null) {
        const lift = a.h0 != null ? H.h - a.h0 : 0;
        if (a.base == null || t <= 1e-6 || a.baseOf !== from) { a.base = from - lift; a.baseOf = from; }
        p = G > 0 ? clamp01((t - D) / G) : 1;
        scrollToY(a.base + (to - a.base) * easeApp(p) + lift);
      }
      // what the arrival replaced, where it was in the frame before (opts.last: that frame's scroll, if not where the seek
      // left it), fading out as the new rises (together: never empty)
      if (leaving) {
        const lv = a.leave, k = lv ? easeApp(clamp01(t / RISE)) : 1, last = opts.last != null ? +opts.last : null;
        if (lv && k < 1) {
          if (!leavingIn.children.length) leavingIn.append(...lv.copies);
          leaving.style.opacity = String(+(1 - k).toFixed(4));
          leavingIn.style.transform = last != null && Math.abs(lv.at - last) > .001 ? `translateY(${(lv.at - last).toFixed(3)}px)` : '';
        } else if (leavingIn.children.length) leaveClear();
      }
      return { nodes: nodes.length, from: from ?? null, to: to ?? null, scroll: +scrollY().toFixed(3), rise: Math.min(1, t / RISE), glide: p, field: +H.h.toFixed(3) };
    },
    // is anything on screen moving at this frame? his mark at work, the level bars, a step's spinner, a word fading
    // in, an arrival (a rise, the glide, the words leaving) or an eased scroll still under way. The capture writes a
    // film frame whenever it is (and whenever anything else changed).
    moving() {
      const inView = n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(n).visibility !== 'hidden'; };
      const loops = [...document.querySelectorAll('.live .bmark.work, .talk.on .wave, .ps.doing .ps-mark .ico, .tr.step.doing:not(.folded) .mark .ico')]
        .filter(n => !n.closest('[hidden]') && n.getClientRects().length && inView(n)).map(n => n.closest('.talk') ? 'level bars' : n.closest('.ps, .tr') ? 'spinner' : 'his mark');
      const words = [...heardIn.children].some(w => w.style.opacity !== '' && +w.style.opacity < 1) || (heard.style.opacity !== '' && +heard.style.opacity < 1);
      // an arrival: a rise, the glide (the one arrive() last drew), the words leaving and the field closing, what it
      // replaced fading out; and the field growing a line as the words heard wrap
      const a = S.arrival, gF = a && (a.gFrom != null ? a.gFrom : a.from), gT = a && (a.gTo != null ? a.gTo : a.to);
      const arriving = !!(a && a.t != null && ((a.nodes || []).some(n => n.isConnected && n.matches(RISES)) && a.t < RISE
        || (gF != null && gT != null && Math.abs(gF - gT) > .01 && a.t < (a.glideEnd || GLIDE)) || (a.ghost && a.t < ((a.ghostLines || 1) > 1 ? GLIDE : GHOST))
        || (a.leave && a.t < RISE)));
      const growing = !!H.growing;
      const scrolling = !!(S.tween && S.tween.p < 1 && Math.abs(S.tween.y - scrollY()) < .01);   // still where the scroll put it
      return { any: !!(loops.length || words || arriving || growing || scrolling), loops: [...new Set(loops)], words, arriving, growing, scrolling };
    },
  };
  // what rises when it arrives (the CSS `rise`, 0.22 s), and the column's glide to it; the app's ease, cubic-bezier(.22, .9, .3, 1)
  const RISES = '.msg.user, .msg.barnaby:not(.intro):not(.pending), .msg.intro.fresh, .msg.decision, .msg.note, .card, .receipt, .plan, .sticker';
  const RISE = 0.22, GLIDE = 0.35;
  const columnItems = () => [...messages.children, ...trace.children, ...cards.children].filter(n => n.getClientRects().length);

  // syncState: mock replay hands over its state synchronously so plain words can name each ability (skins only)
  const syncState = st => { if (HUMAN && st && st.systems) S.systems = st.systems; };
  // APP3: what Settings (settings.js) needs of the app: the state, the words for an ability or a shortcut, what he built
  // (the server's list if a system carries one, else the run's own events), when each was given, the theme, the bar
  const abilityWords = e => upperFirst(S.keyWords[e.key] || sentence(e.description) || String(e.tool || e.key).replace(/_/g, ' '));
  const skillName = k => S.skillNames[k.tool] || k.name || upperFirst(String(k.tool).replace(/_/g, ' '));
  function builds(sys) {
    const s = S.systems.find(x => x.name === sys);
    if (s && Array.isArray(s.builds)) return s.builds.map(b => ({ system: sys, sha: b.sha, short: b.short || String(b.sha || '').slice(0, 7), name: b.name || String(b.message || '').split('\n')[0], endpoints: b.endpoints || (b.endpoint ? [b.endpoint] : []), undone: !!b.undone }));
    return S.builds.filter(b => b.system === sys);
  }
  function changeFor(kind, id) {
    const c = [...S.changes].reverse().find(x => x.kind === kind && [].concat(x.eps || [], x.tool || [], x.sha || []).includes(id));
    return c ? changeSub(c) : '';
  }
  const app = { S, icon, markSVG, upperFirst, lowerFirst, plainTool, abilityWords, skillName, builds, changeFor, refreshState,
    applyTheme: (p, persist) => applyTheme(p, persist), get tools() { return toolsBar; }, APP3, FILM, LIVE, TOUCH };
  window.Barnaby = { onEvent, setStatus, addMsg, refreshState, showCard, syncState, reset, freeze, film,   // the voice layer, mock and film modes
    hear, newConversation: o => newConversation(o), reopenConversation: (id, o) => reopenConversation(id, o), voiceProblem, app };
  refreshState().catch(() => {});
  if (params.has('mock') || FILM) {
    const s = document.createElement('script'); s.src = '/ui/mock.js'; document.body.append(s);
  } else if (!params.has('static')) {
    connectEvents();
  }
})();
