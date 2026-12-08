/* Barnaby's Settings (app3): one modal sheet with its sections down the side, in the manner of the Claude desktop app's
   settings: calm, typographic, generous. Brain, Voice and Synapse are for whoever sets him up and may be technical;
   What he can do and Approvals stay in the household's words.

   The API (barnaby/server.py):
     GET  /api/setup                    {ready, brain, synapse, voice, approvals, look, keys, checks}
     PUT  /api/setup                    a partial patch, applied live; returns the whole payload (and setup.changed)
     PUT  /api/setup/secret {name, value}   "" clears it; returns {set, hint} (the last 4). A value is never sent back.
     POST /api/setup/test {target}      brain | synapse | compose | voice -> {ok, ms, detail} (compose: readiness only)
     synapse.compose                    {via: provider | hosted, model ("" = the brain's), ready, detail, state, fix,
                                        route, uses_model}; PUT {synapse: {compose: {via, model}}}
     GET  /api/setup/models?provider=   tool-capable model ids, as suggestions (optional: a 404 leaves a plain field)
     GET  /api/doctor                   the checks again
     POST /api/voice/start, /api/voice/stop, GET /api/voice/status
     POST /api/systems/{s}/keys/revoke {endpoint}, DELETE /api/systems/{s}/skills/{tool},
     POST /api/systems/{s}/builds/{sha}/undo {confirm: true}, POST /api/systems/{s}/rescan, DELETE /api/systems/{s}
   First run (ready false): the sheet opens on Brain with the default provider chosen and its key field focused. In the
   replay (?mock, ?film) it is shown read-only, with a note that this is a recording.
   window.BarnabySettings: open(section, {confirm}), close(), refresh(), onEvent(ev), saveTheme(pref), isOpen. */
(() => {
  'use strict';
  const B = window.Barnaby, A = B && B.app;
  if (!A || !A.APP3) return;
  const params = new URLSearchParams(location.search);
  const READONLY = A.FILM || params.has('mock');
  const LIVE = A.LIVE;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const icon = (name, cls) => A.icon(name, cls);
  const btn = (cls, text, onclick, ico) => { const b = el('button', cls); b.type = 'button'; b.dataset.field = 'action:' + cls + ':' + text; if (ico) b.append(icon(ico)); if (text != null) b.append(el('span', '', text)); if (onclick) b.onclick = onclick; return b; };

  const SECTIONS = [
    ['brain', 'Brain', 'brain'], ['voice', 'Voice', 'mic'], ['synapse', 'Synapse', 'plan'], ['systems', 'Systems', 'plug'],
    ['can', 'What he can do', 'key'], ['approvals', 'Approvals', 'can'], ['look', 'Look', 'sun'], ['status', 'Status', 'pulse'],
  ];
  const LEDE = {
    brain: 'The model Barnaby thinks with. Changes apply at once.',
    voice: 'How he hears you and how he speaks.',
    synapse: 'Synapse reads a system’s code and makes it ready for Barnaby.',
    systems: 'The software your business runs on.',
    can: 'What you’ve let him do beyond looking things up. You can take any of it back.',
    approvals: 'When Barnaby asks first, and how you can answer.',
    look: 'How the app looks on this computer.',
    status: 'What Barnaby needs, and whether it’s there.',
  };
  // where to get a key, by provider: the console's name, no links
  const KEY_HINT = { anthropic: 'Get a key from the Anthropic Console.', openai: 'Get a key from the OpenAI Platform.',
    google: 'Get a key from Google AI Studio.', groq: 'Get a key from the GroqCloud console.', openrouter: 'Get a key at openrouter.ai/keys.',
    ollama: 'Runs on this computer. No key needed.' };
  // settings the server's environment may fix, by section (a key says so at its own field)
  const LOCKED_IN = { brain: [/^BARNABY_(WORKER_|PROVIDER|BUILDER_)/], synapse: [/^BARNABY_COMPOSE_/],
    voice: [/^BARNABY_(LISTEN|WAKE|KOKORO_VOICE|SPEED|VOICE)$/, /^(SHERPA_WS_URL|WHISPER_|GROQ_STT_MODEL)/],
    approvals: [/^BARNABY_(VOICE_YES|AUTO_APPROVE)$/], look: [/^BARNABY_THEME$/] };
  // which controls each environment setting drives (by their labels), so a locked one is shown switched off
  const ENV_CONTROL = {
    BARNABY_WORKER_BACKEND: '[aria-label="Use your Claude Code login instead"], .set-link', BARNABY_PROVIDER: '[name="set-prov"]',
    BARNABY_PROVIDER_MODEL: '[aria-label="Model"]', BARNABY_PROVIDER_BASE_URL: '[aria-label="Base URL"]',
    BARNABY_BUILDER_MODEL: '[aria-label="Build writer model"]', BARNABY_WORKER_MODEL: '[aria-label="Claude Code model"]', BARNABY_LISTEN: '[aria-label="Listening engine"]',
    WHISPER_MODEL: '[aria-label="Whisper model"]', WHISPER_DEVICE: '[aria-label="Whisper device"]', WHISPER_LANGUAGE: '[aria-label="Language"]',
    SHERPA_WS_URL: '[aria-label="Sherpa server address"]', GROQ_STT_MODEL: '[aria-label="Groq model"]', BARNABY_WAKE: '[aria-label="Wake phrase"]',
    BARNABY_KOKORO_VOICE: '[aria-label="His voice"], [aria-label="Voice blend"]', BARNABY_SPEED: '[aria-label="Speaking speed"]',
    BARNABY_VOICE_YES: '[aria-label="Accept a spoken yes for orders and records"]', BARNABY_AUTO_APPROVE: '[data-field^="approval:"]',
    BARNABY_THEME: '[name="set-theme"]', BARNABY_COMPOSE_VIA: '[aria-label="Compose with"]', BARNABY_COMPOSE_MODEL: '[aria-label="Compose model"]',
  };
  const T = { data: null, err: '', section: 'brain', first: false, confirm: null, tests: {}, replacing: {}, busy: {}, models: {},
    opener: null, formHome: null, focusKey: false, voiceOptions: null, devices: null, deviceError: '', preview: null };

  // ── the API ──
  async function api(method, url, body) {
    const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch (_) { /* no body */ }
    if (!r.ok) {
      const why = j && (j.detail || j.error || j.message);
      throw Object.assign(new Error(typeof why === 'string' ? why : `The server answered ${r.status}.`), { status: r.status });
    }
    return j;
  }
  async function load() {
    try { T.data = normalise(await api('GET', '/api/setup')); T.err = ''; }
    catch (e) { T.err = e.status === 404 ? 'This server doesn’t offer settings yet.' : `Couldn’t load the settings. ${e.message}`; }
    applyLook();
    return T.data;
  }
  function normalise(d) {
    d = d || {};
    const brain = d.brain || {};
    return {
      ready: d.ready !== false,
      brain: { mode: brain.mode || 'provider', provider: brain.provider || brain.byom || {}, providers: brain.providers || [],
        builder_model: brain.builder_model || '', worker_model: brain.worker_model || '', claude_code: brain.claude_code || null },
      synapse: { cli: (d.synapse || {}).cli || {}, compose_key: (d.synapse || {}).compose_key || {},
        compose: Object.assign({ via: 'provider', model: '', ready: false, detail: '', state: 'warn', fix: '', route: '', uses_model: '' }, (d.synapse || {}).compose || {}) },
      voice: Object.assign({ listen: 'whisper', sherpa_url: '', voice: 'kokoro', whisper_device: 'auto', whisper_model: 'large-v3-turbo', whisper_language: 'en', kokoro_voice: 'bm_george:75,bm_fable:25', speed: 1.06, wake: false, speak: true, bot: {} }, d.voice || {}),
      approvals: Object.assign({ voice_yes_for_writes: true, auto_approve: '' }, d.approvals || {}),
      look: Object.assign({ theme: 'light' }, d.look || {}),
      keys: d.keys || {}, locked: d.locked || [],
      checks: Array.isArray(d.checks) ? d.checks : [],
    };
  }
  let savedTimer = null;
  function saved(text, ms = 1800) {
    const s = dlg.querySelector('.set-saved'); if (!s) return;
    s.textContent = ''; s.append(icon('done'), el('span', '', text || 'Saved')); s.classList.remove('bad'); s.classList.add('on');
    clearTimeout(savedTimer); savedTimer = setTimeout(() => s.classList.remove('on'), ms);
  }
  async function patch(p) {
    if (READONLY) return;
    try { T.data = normalise(await api('PUT', '/api/setup', p)); saved(); applyLook(); }
    catch (e) { problem(e.message); }
    render();
  }
  function problem(text) {
    const s = dlg.querySelector('.set-saved'); if (!s) return;
    s.textContent = ''; s.append(icon('warn'), el('span', '', text)); s.classList.add('on', 'bad');
    clearTimeout(savedTimer); savedTimer = setTimeout(() => s.classList.remove('on', 'bad'), 5000);
  }

  // ── the theme: Light, Dark or System; ?theme= wins for that page; persisted here and on the server ──
  function applyLook() {
    if (!T.data || READONLY || /[?&]theme=/.test(location.search)) return;
    A.applyTheme(T.data.look.theme, true);
  }
  async function saveTheme(pref) {
    if (T.data) T.data.look.theme = pref;
    if (!LIVE) return;
    try { const d = await api('PUT', '/api/setup', { look: { theme: pref } }); if (d) T.data = normalise(d); } catch (_) { /* kept on this computer */ }
    if (isOpen()) render();
  }

  // ── the sheet ──
  const dlg = el('dialog', 'settings'); dlg.id = 'settings'; dlg.setAttribute('aria-labelledby', 'set-h');
  const nav = el('nav', 'set-nav'); nav.setAttribute('aria-label', 'Settings sections');
  nav.append(el('h2', 'set-title', 'Settings'));
  const tabs = el('div', 'set-tabs');
  for (const [id, label, ico] of SECTIONS) {
    const b = btn('set-tab', label, () => go(id), ico); b.dataset.s = id;
    tabs.append(b);
  }
  nav.append(tabs);
  const main = el('div', 'set-main');
  const head = el('div', 'set-head'); const h = el('h2', 'set-h'); h.id = 'set-h'; head.append(h);
  const body = el('div', 'set-body');
  const content = el('div', 'set-content');
  main.append(body);
  content.append(head, main);
  const closeBtn = btn('icon-btn set-close', null, () => close(), 'no'); closeBtn.setAttribute('aria-label', 'Close settings'); closeBtn.title = 'Close';
  const savedEl = el('div', 'set-saved'); savedEl.setAttribute('role', 'status'); savedEl.setAttribute('aria-live', 'polite');
  head.append(closeBtn);
  dlg.append(nav, content, savedEl);
  document.body.append(dlg);

  const isOpen = () => dlg.open;
  function go(id) {
    if (T.section === id) return;
    if (T.meter) stopMeter();
    T.section = id; T.confirm = null; T.first = T.first && id === 'brain';
    render(); main.scrollTop = 0;
    const t = tabs.querySelector(`[data-s="${id}"]`); if (t && document.activeElement && document.activeElement.closest('.set-tabs')) t.focus();
  }
  async function open(section, opts = {}) {
    if (section) T.section = section;
    T.confirm = opts.confirm || null; T.first = !!opts.first; T.focusKey = !!opts.first;
    if (!dlg.open) {
      T.opener = document.activeElement;
      dlg.showModal();
      document.body.classList.add('settings-open');
    }
    if (!T.data) { body.textContent = ''; body.append(el('p', 'set-loading', 'One moment…')); await load(); }
    else load().then(() => { if (dlg.open) render(); });
    render(); main.scrollTop = 0;
    if (T.confirm) requestAnimationFrame(() => { const c = dlg.querySelector('.set-confirm'); if (c) { c.scrollIntoView({ block: 'center' }); const n = c.querySelector('.secondary'); if (n) n.focus(); } });
    else if (T.focusKey) requestAnimationFrame(() => { const k = dlg.querySelector('.set-key input'); if (k) k.focus(); });
    else if (!dlg.contains(document.activeElement) || document.activeElement === dlg) (tabs.querySelector('[aria-current="page"]') || closeBtn).focus();
    return true;
  }
  function close() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', () => {
    if (T.meter) stopMeter();
    document.body.classList.remove('settings-open');
    T.confirm = null; T.first = false;
    homeForm();
    if (T.opener && T.opener.isConnected) try { T.opener.focus(); } catch (_) {}
  });
  // Esc: a confirm open first says Not now; then the sheet closes
  dlg.addEventListener('cancel', e => { if (T.confirm) { e.preventDefault(); T.confirm = null; render(); } });
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });   // a click on the dim around it
  // keys typed in the sheet stay in the sheet: Space is not Hold to talk here, and the replay's keys don't fire
  const own = e => {
    if (e.type === 'keydown' && e.key === 'Tab') trap(e);
    if (e.key !== 'Escape') e.stopPropagation();
  };
  dlg.addEventListener('keydown', own); dlg.addEventListener('keyup', own);
  function trap(e) {
    const f = [...dlg.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')]
      .filter(n => !n.disabled && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' && !n.closest('[inert]'));
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !dlg.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // ── building blocks ──
  function group(title, ...rows) {
    const g = el('section', 'set-group');
    if (title) g.append(el('h3', 'set-gh', title));
    const list = el('div', 'set-list'); list.append(...rows.flat(Infinity).filter(Boolean));
    g.append(list); g.list = list;
    return g;
  }
  // a row: what it is (and a line on it) on the left, its control on the right; `stack` puts the control under them
  function row(label, desc, control, opts = {}) {
    const r = el('div', 'set-row' + (opts.stack ? ' stack' : '') + (opts.cls ? ' ' + opts.cls : ''));
    const t = el('div', 'set-rt');
    if (opts.ico) t.append(icon(opts.ico, 'set-ri'));
    const words = el('div', 'set-rw');
    const lab = opts.for ? el('label', 'set-rl', label) : el('div', 'set-rl', label);
    if (opts.for) lab.htmlFor = opts.for;
    words.append(lab);
    if (desc) words.append(...(typeof desc === 'string' ? [el('p', 'set-rd', desc)] : [desc].flat(Infinity).filter(Boolean)));
    t.append(words); r.append(t);
    if (control) { const c = el('div', 'set-rc'); c.append(...[].concat(control).filter(Boolean)); r.append(c); }
    return r;
  }
  let fieldN = 0;
  function textField(value, onSave, opts = {}) {
    const i = el('input', 'set-in' + (opts.mono ? ' mono' : '')); i.type = opts.type || 'text'; i.id = opts.id || `set-f${++fieldN}`;
    i.value = value || ''; i.placeholder = opts.placeholder || ''; i.spellcheck = false; i.autocomplete = 'off';
    if (opts.label) i.setAttribute('aria-label', opts.label);
    if (opts.list) i.setAttribute('list', opts.list);
    i.dataset.field = opts.key || opts.label || i.id;
    i.addEventListener('change', () => { const v = i.value.trim(); if (v !== (value || '')) onSave(v); });
    i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } });
    return i;
  }
  function radioCard(name, value, checked, title, sub, onPick, cls) {
    const l = el('label', 'set-pick' + (checked ? ' on' : '') + (cls ? ' ' + cls : ''));
    const r = el('input'); r.type = 'radio'; r.name = name; r.value = value; r.checked = checked; r.dataset.field = 'radio:' + name + ':' + value;
    r.onchange = () => { if (r.checked) onPick(value); };
    const w = el('span', 'set-pw'); w.append(el('span', 'set-pt', title)); if (sub) w.append(typeof sub === 'string' ? el('span', 'set-ps', sub) : sub);
    l.append(r, w);
    return l;
  }
  function segmented(name, label, options, current, onPick) {
    const g = el('div', 'set-seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label);
    for (const [v, text] of options) {
      const l = el('label', 'set-sego' + (v === current ? ' on' : ''));
      const r = el('input'); r.type = 'radio'; r.name = name; r.value = v; r.checked = v === current; r.dataset.field = 'radio:' + name + ':' + v;
      r.onchange = () => { if (r.checked) onPick(v); };
      l.append(r, el('span', '', text)); g.append(l);
    }
    return g;
  }
  function toggle(on, label, onFlip) {
    const s = el('button', 'set-switch'); s.type = 'button'; s.setAttribute('role', 'switch'); s.setAttribute('aria-checked', String(!!on));
    s.setAttribute('aria-label', label); s.dataset.field = 'switch:' + label; s.append(el('span', 'knob'));
    s.onclick = () => onFlip(!on);
    return s;
  }
  // a state as an icon and a word (never colour alone, never a capsule)
  const STATE = { ok: ['can', 'OK'], warn: ['warn', 'Check'], missing: ['shut', 'Missing'], error: ['warn', 'Error'] };
  function stateWord(state, word) {
    const [ico, w] = STATE[state] || STATE.warn;
    const s = el('span', 'set-state ' + (state in STATE ? state : 'warn')); s.append(icon(ico), el('span', '', word || w));
    return s;
  }
  // a fix: its prose, and each command in it (between backticks, or the whole of it if it reads as one) as code to copy
  const COMMANDISH = /^(uv|uvx|npm|npx|pip|python|py|claude|ollama|winget|choco|scoop|setx?|export|\.venv|\$|cd|git|node|synapse)\b/;
  function fixBlock(text) {
    const box = el('div', 'set-fix');
    const t = String(text || '').trim(); if (!t) return null;
    const parts = t.split('`');
    if (parts.length === 1 && COMMANDISH.test(t)) { box.append(cmd(t)); return box; }
    let prose = el('p', 'set-fixp');
    parts.forEach((p, k) => {
      if (k % 2) {
        if (p.includes(' ') || COMMANDISH.test(p)) { if (prose.textContent.trim()) box.append(prose); box.append(cmd(p)); prose = el('p', 'set-fixp'); }
        else prose.append(el('code', 'set-code', p));
      } else if (p.trim()) prose.append(p.replace(/^\s*[:.]\s*$/, ''));
    });
    if (prose.textContent.trim()) box.append(prose);
    return box;
  }
  function cmd(text) {
    const c = el('div', 'set-cmd'); const code = el('code', '', text);
    const copy = btn('set-copy', 'Copy', async () => {
      try { await navigator.clipboard.writeText(text); } catch (_) {
        const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('copy');
      }
      copy.querySelector('span').textContent = 'Copied'; setTimeout(() => { if (copy.isConnected) copy.querySelector('span').textContent = 'Copy'; }, 1600);
    }, 'copy');
    copy.setAttribute('aria-label', `Copy: ${text}`); copy.dataset.keep = '1';
    c.append(code, copy);
    return c;
  }
  const checkOf = re => (T.data ? T.data.checks.find(c => re.test(String(c.id || '')) || re.test(String(c.label || ''))) : null);

  // a key field: "Saved, ends in …abcd" with Replace and Clear; or the field itself (type=password) with Save. The value
  // is never shown, prefilled or sent back.
  function keyStatus(name) {
    if (!T.data) return {};
    if (/SYNAPSE/.test(name) && T.data.synapse.compose_key && T.data.synapse.compose_key.set != null && !T.data.keys[name]) return T.data.synapse.compose_key;
    return T.data.keys[name] || {};
  }
  function secretField(name, label) {
    const st = keyStatus(name), box = el('div', 'set-key'); box.dataset.secret = name;
    const replacing = T.replacing[name] || !st.set;
    if (!replacing) {
      const s = el('span', 'set-keysaved'); s.append(icon('lock'), el('span', '', 'Saved, ends in '), el('code', 'set-code', `…${String(st.hint || '').replace(/^[.…*\s]+/, '').slice(-4)}`));
      if (st.source === 'env') { box.append(s, el('span', 'set-rd', 'Set in the server’s environment. Change it there and restart Barnaby.')); return box; }
      box.append(s, btn('set-btn', 'Replace', () => { T.replacing[name] = true; render(); const i = dlg.querySelector(`[data-secret="${name}"] input`); if (i) i.focus(); }),
        btn('set-btn quiet', 'Clear', () => saveSecret(name, '')));
      return box;
    }
    const i = el('input', 'set-in'); i.type = 'password'; i.id = 'set-key-' + name; i.autocomplete = 'off'; i.spellcheck = false;
    i.placeholder = 'Paste the key'; i.setAttribute('aria-label', label || 'API key');
    const save = btn('set-btn primary', 'Save', () => { if (i.value.trim()) saveSecret(name, i.value.trim(), i); });
    i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } });
    box.append(i, save);
    if (st.set) box.append(btn('set-btn quiet', 'Cancel', () => { T.replacing[name] = false; render(); }));
    return box;
  }
  async function saveSecret(name, value, input) {
    if (READONLY) return;
    if (input) input.value = '';                     // the value goes to the server and nowhere else
    try {
      const r = await api('PUT', '/api/setup/secret', { name, value });
      T.data.keys[name] = { set: !!(r && r.set), hint: (r && r.hint) || '' };
      if (/SYNAPSE/.test(name)) T.data.synapse.compose_key = T.data.keys[name];
      T.replacing[name] = false;
      saved(value ? 'Key saved' : 'Key cleared');
    } catch (e) { problem(e.message); }
    render();
    load().then(() => { if (dlg.open) render(); });   // ready and the checks may have changed with it
  }
  // Test: the result and how long it took
  function testControl(target, label) {
    const t = T.tests[target] || {}, box = el('div', 'set-test');
    const b = btn('set-btn', t.busy ? 'Testing…' : 'Test', () => runTest(target)); b.disabled = !!t.busy; b.setAttribute('aria-label', label || 'Test');
    box.append(b);
    if (t.done) {
      const o = el('span', 'set-tout ' + (t.ok ? 'ok' : 'bad')); o.setAttribute('role', 'status');
      o.append(icon(t.ok ? 'can' : 'warn'), el('span', 'set-tw', t.ok ? `${target === 'brain' ? 'Answered' : 'Worked'} in ${Math.round(t.ms || 0)} ms` : 'Didn’t work'));
      box.append(o);
      if (t.detail) box.append(el('p', 'set-tdetail' + (t.ok ? '' : ' bad'), String(t.detail).slice(0, 300)));
    }
    return box;
  }
  async function runTest(target) {
    if (READONLY) return;
    T.tests[target] = { busy: true }; render();
    try { const r = await api('POST', '/api/setup/test', { target }); T.tests[target] = { done: true, ok: !!r.ok, ms: r.ms, detail: r.detail || '' }; }
    catch (e) { T.tests[target] = { done: true, ok: false, detail: e.message }; }
    render();
  }

  // ── Brain: a model provider first; the Claude Code login, quieter, below ──
  function providerOf(id) { return (T.data.brain.providers || []).find(p => p.id === id) || null; }
  function brainSection(box) {
    const b = T.data.brain, prov = providerOf(b.provider.id) || b.providers[0] || null, usingCC = b.mode === 'claude-code';
    const cc = checkOf(/claude/i);
    if (T.first || !T.data.ready) {
      const intro = el('div', 'set-intro');
      intro.append(A.markSVG(false));
      const w = el('div', 'set-introw');
      // a provider with no key (Ollama) that can't think yet: there's no key to paste, and its own row says why
      const keyless = !T.data.ready && !usingCC && prov && !prov.needs_key && b.provider.id === prov.id;
      w.append(el('p', 'set-says', keyless ? 'I need a model to think with, and I can’t use the one chosen just now. What to do is below.'
        : 'I need a model to think with. Choose a provider and paste its key here; it stays on this computer.'));
      const alt = btn('set-link', 'Already use Claude Code? Use its login instead.', () => patch({ brain: { mode: 'claude-code' } }));
      if (!usingCC) w.append(alt);
      intro.append(w); box.append(intro);
    }
    // the providers, as one compact choice
    const g = el('section', 'set-group');
    const gh = el('div', 'set-ghrow'); gh.append(el('h3', 'set-gh', 'Model provider'));
    if (usingCC) gh.append(el('span', 'set-ghnote', 'Not in use while the Claude Code login is on'));
    g.append(gh);
    const grid = el('div', 'set-provs' + (usingCC ? ' idle' : '')); grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', 'Model provider');
    for (const p of b.providers) {
      const k = p.key_name ? keyStatus(p.key_name) : {};
      const sub = el('span', 'set-ps');
      if (p.installed === false) sub.append('Not installed');
      else if (p.id === 'ollama') sub.append('On this computer');
      else if (!p.needs_key) sub.append('No key needed');
      else if (k.set) { sub.classList.add('ok'); sub.append(icon('done'), 'Key saved'); }
      else sub.append('Needs a key');
      grid.append(radioCard('set-prov', p.id, !usingCC && prov && p.id === prov.id, p.id === 'ollama' ? 'Ollama' : (p.label || p.id), sub,
        v => patch({ brain: { mode: 'provider', provider: { id: v } } }), 'prov'));
    }
    g.append(grid);
    if (prov) {
      const list = el('div', 'set-list'), cur = b.provider.id === prov.id ? b.provider : {};
      if (prov.installed === false) {
        const ch = checkOf(new RegExp(prov.id, 'i'));
        list.append(row('Not installed', fixBlock(prov.fix || (ch && ch.fix)) || 'This provider’s package isn’t on this computer yet.', null, { ico: 'warn', cls: 'warn', stack: true }));
      }
      if (prov.needs_key && prov.key_name) {
        list.append(row('API key', KEY_HINT[prov.id] || prov.key_hint || `Saved as ${prov.key_name}.`, secretField(prov.key_name, `${prov.label || prov.id} API key`), { stack: true, for: 'set-key-' + prov.key_name }));
      } else if (!prov.needs_key) list.append(row('API key', KEY_HINT[prov.id] || 'No key needed.', null));
      const dl = modelsList(prov.id);
      const model = textField(cur.model || prov.default_model || '', v => patch({ brain: { mode: 'provider', provider: { id: prov.id, model: v } } }),
        { id: 'set-model', key: 'model:' + prov.id, placeholder: prov.default_model || 'Model name', label: 'Model', list: dl ? dl.id : '' });
      list.append(row('Model', prov.default_model ? `The default is ${prov.default_model}.` : '', [model, dl], { for: 'set-model', cls: 'field' }));
      if (prov.id === 'ollama' || prov.id === 'openai' || prov.default_base_url) {
        const base = textField(cur.base_url || '', v => patch({ brain: { mode: 'provider', provider: { id: prov.id, base_url: v } } }),
          { id: 'set-base', key: 'base:' + prov.id, placeholder: prov.default_base_url || 'https://…', label: 'Base URL' });
        list.append(row('Base URL', prov.id === 'ollama' ? 'Where Ollama runs.' : 'For any OpenAI-compatible server. Leave empty for the default.', base, { for: 'set-base', cls: 'field' }));
      }
      // Ollama has no key to show: whether it answers and has the model is the brain check, with its fix (Compose's
      // Open Brain lands here too)
      const bc = prov.id === 'ollama' && !usingCC && b.provider.id === prov.id && prov.installed !== false && checkOf(/^brain$/i);
      if (bc && bc.state !== 'ok') {
        const st = el('div', 'set-cli'); st.append(stateWord(bc.state, bc.state === 'error' ? 'Not running' : null), el('span', 'set-rd', bc.detail || ''));
        list.append(row('Ollama', [st, fixBlock(bc.fix)].filter(Boolean), null, { stack: true, cls: 'sub' }));
      }
      if (!usingCC) list.append(row('Test', 'Sends a short question to this model.', testControl('brain', 'Test the brain')));
      g.append(list);
    }
    box.append(g);
    // the Claude Code login, for people who already use it
    const ccRows = [row('Use your Claude Code login instead', 'For people who already use Claude Code on this computer. No key needed.',
      toggle(usingCC, 'Use your Claude Code login instead', on => patch({ brain: { mode: on ? 'claude-code' : 'provider' } })), { cls: 'cc' })];
    const login = b.claude_code;
    if (login) {
      const st = el('div', 'set-ccstate');
      const how = login.auth_method ? ` (${login.auth_method})` : '';
      if (!login.found) st.append(stateWord('missing', 'Not found'), el('span', 'set-rd', 'Claude Code isn’t on this computer.'));
      else if (!login.signed_in) st.append(stateWord(usingCC ? 'error' : 'warn', 'Not signed in'), el('span', 'set-rd', `Claude Code ${login.version || ''} is installed. Sign in to it in a terminal, then come back.`.replace('  ', ' ')));
      else st.append(stateWord('ok', 'Signed in'), el('span', 'set-rd', `Claude Code ${login.version || ''}${how}.`.replace(' .', '.')));
      const f = usingCC && cc && cc.state !== 'ok' && fixBlock(cc.fix);
      ccRows.push(row('Login', f ? [st, f] : st, null, { stack: true, cls: 'sub' }));
    } else if (cc) {
      const st = el('div', 'set-ccstate'); st.append(stateWord(cc.state, cc.state === 'ok' ? 'Signed in' : null), el('span', 'set-rd', cc.detail || cc.label || ''));
      const f = cc.state !== 'ok' && fixBlock(cc.fix);
      ccRows.push(row('Login', f ? [st, f] : st, null, { stack: true, cls: 'sub' }));
    }
    if (usingCC) {
      // the login's model, for conversation and for Build; cleared, the default applies again (the server shows it)
      const wm = textField(b.worker_model, v => patch({ brain: { worker_model: v } }), { id: 'set-ccmodel', key: 'ccmodel', label: 'Claude Code model' });
      ccRows.push(row('Model', 'The model he uses through your Claude Code login, for conversation and for Build. Clear it for the default.', wm, { for: 'set-ccmodel', cls: 'field' }));
      ccRows.push(row('Test', 'Sends a short question through your Claude Code login.', testControl('brain', 'Test the brain')));
    }
    box.append(group('Claude Code', ccRows));
    // Advanced: the Build tier's writer model (empty: the same as the brain)
    const adv = el('details', 'set-adv'); adv.open = !!b.builder_model || !!T.advOpen;
    adv.addEventListener('toggle', () => { T.advOpen = adv.open; });
    adv.append(el('summary', '', 'Advanced'));
    const bm = textField(b.builder_model, v => patch({ brain: { builder_model: v } }), { id: 'set-builder', key: 'builder', placeholder: 'Same as the brain', label: 'Build writer model' });
    adv.append(group('', row('Build writer model', usingCC
      ? 'Used with a model provider. On the Claude Code login, Build uses the Claude Code model above.'
      : 'The model that writes new pieces of a system. Leave empty to use the same as the brain.', bm, { for: 'set-builder', cls: 'field' })));
    box.append(adv);
  }
  // model ids the provider can use with tools, as suggestions (only if the server offers them)
  function modelsList(provider) {
    const m = T.models[provider];
    if (m === undefined) {
      T.models[provider] = null;
      api('GET', '/api/setup/models?provider=' + encodeURIComponent(provider))
        .then(r => { const ids = (Array.isArray(r) ? r : (r && (r.models || r.ids)) || []).map(x => (typeof x === 'string' ? x : x && x.id)).filter(Boolean);
          T.models[provider] = ids.length ? ids : false; if (ids.length && dlg.open && T.section === 'brain') render(); })
        .catch(() => { T.models[provider] = false; });
      return null;
    }
    if (!m) return null;
    const dl = el('datalist'); dl.id = 'set-models-' + provider;
    for (const id of m.slice(0, 200)) { const o = el('option'); o.value = id; dl.append(o); }
    return dl;
  }

  // ── Voice ──
  function selectField(label, value, options, onChange) {
    const select = el('select', 'set-in'); select.setAttribute('aria-label', label);
    select.dataset.field = label;
    for (const o of options) {
      const option = el('option', '', typeof o === 'string' ? o : o.label || o.id);
      option.value = typeof o === 'string' ? o : o.id; select.append(option);
    }
    if (![...select.options].some(o => o.value === String(value))) { const o = el('option', '', value); o.value = value; select.append(o); }
    select.value = value; select.onchange = () => onChange(select.value); return select;
  }
  async function loadDevices(requestPermission = false) {
    try {
      if (!window.BarnabyVoice) throw new Error('Audio devices are unavailable in this browser.');
      T.devices = await window.BarnabyVoice.enumerateDevices({ requestPermission }); T.deviceError = '';
    } catch (e) { T.deviceError = e.message; T.devices = []; }
    if (dlg.open && T.section === 'voice') render();
  }
  function voiceSection(box) {
    const v = T.data.voice, options = T.voiceOptions || {};
    if (T.voiceOptions === null && !READONLY) {
      T.voiceOptions = {};
      api('GET', '/api/voice/options').then(r => { T.voiceOptions = r || {}; if (dlg.open && T.section === 'voice') render(); }).catch(() => {});
    }
    const listen = selectField('Listening engine', v.listen, [
      { id: 'whisper', label: 'Whisper on this computer' }, { id: 'sherpa', label: 'A sherpa server' }, { id: 'groq', label: 'Groq in the cloud' },
    ], x => patch({ voice: { listen: x } }));
    const listening = [row('Listening engine', 'Local Whisper keeps your speech on this computer.', listen)];
    if (v.listen === 'whisper') {
      const models = options.whisper_models || ['tiny', 'base', 'small', 'medium', 'large-v3', 'large-v3-turbo'];
      listening.push(row('Whisper model', 'Larger models need more memory. A missing model downloads on first use.',
        selectField('Whisper model', v.whisper_model, models, x => patch({ voice: { whisper_model: x } }))));
      listening.push(row('Runs on', 'Auto uses CUDA when available, otherwise the processor.',
        selectField('Whisper device', v.whisper_device, [{id:'auto',label:'Auto'},{id:'cuda',label:'Graphics card (CUDA)'},{id:'cpu',label:'Processor (CPU)'}], x => patch({ voice: { whisper_device: x } }))));
    }
    if (v.listen === 'sherpa') listening.push(row('Server address', 'Your streaming sherpa server.',
      textField(v.sherpa_url, x => patch({ voice: { sherpa_url: x } }), {label:'Sherpa server address', placeholder:'ws://127.0.0.1:6006'})));
    if (v.listen === 'groq') {
      listening.push(row('Groq API key', 'Audio is sent to Groq for transcription.', secretField('GROQ_API_KEY', 'Groq API key'), {stack:true}));
      listening.push(row('Groq model', '', textField(v.groq_model || 'whisper-large-v3-turbo', x => patch({voice:{groq_model:x}}), {label:'Groq model'})));
    }
    if (v.listen !== 'sherpa') listening.push(row('Language', 'Language code, for example en, hi or fr.',
      textField(v.whisper_language, x => patch({ voice: { whisper_language: x } }), {label:'Language'})));
    box.append(group('Listening', listening));

    const deviceAPI = window.BarnabyVoice, selected = deviceAPI ? deviceAPI.getDeviceSettings() : {};
    if (T.devices === null && !READONLY) { T.devices = []; loadDevices(); }
    const devices = Array.isArray(T.devices) ? T.devices : T.devices ? [...(T.devices.microphones || []).map(d => ({ ...d, kind: 'audioinput' })), ...(T.devices.speakers || []).map(d => ({ ...d, kind: 'audiooutput' }))] : [];
    const named = devices.some(d => d.label);
    const makeDevices = kind => [{ id: '', label: 'System default' }, ...devices.filter(d => d.kind === kind && d.deviceId !== 'default').map((d, i) => ({ id: d.deviceId, label: d.label || `${kind === 'audioinput' ? 'Microphone' : 'Speaker'} ${i + 1}` }))];

    // the microphone: which one, a live level, and how it's cleaned up
    const mic = selectField('Microphone', selected.microphone || '', makeDevices('audioinput'), async x => {
      try { await deviceAPI.setMicrophone(x); saved('Microphone chosen'); if (T.meter) { stopMeter(); startMeter(); } } catch (e) { problem(e.message); }
    });
    const meterBox = el('div', 'set-meter'); meterBox.setAttribute('aria-hidden', 'true');
    const bar = el('span', 'set-meterbar'); meterBox.append(bar); T.meterBar = bar;
    const listenBtn = btn('set-btn', T.meter ? 'Stop' : 'Test the microphone', () => (T.meter ? stopMeter() : startMeter()));
    listenBtn.disabled = !deviceAPI || READONLY;
    const micRows = [
      row('Device', 'Used when you hold to talk.', mic),
      row('Level', T.meter ? 'Speak normally: the bar should move with your voice.' : 'Checks that sound is coming in.', [meterBox, listenBtn], { cls: 'meterrow' + (T.meter ? ' live' : '') }),
      row('Echo cancellation', 'Stops him hearing himself through your speakers.',
        toggle(selected.echoCancellation !== false, 'Echo cancellation', async on => { await deviceAPI.setProcessing({ echoCancellation: on }); render(); })),
      row('Noise suppression', 'Quietens steady background noise.',
        toggle(selected.noiseSuppression !== false, 'Noise suppression', async on => { await deviceAPI.setProcessing({ noiseSuppression: on }); render(); })),
    ];
    if (!named) micRows.push(row('Device names', T.deviceError || 'Allow the microphone to see your devices by name.', btn('set-btn', 'Allow and list devices', () => loadDevices(true))));
    box.append(group('Microphone', micRows));

    // the speaker
    const speaker = selectField('Speaker', selected.speaker || '', makeDevices('audiooutput'), async x => {
      try { await deviceAPI.setSpeaker(x); saved('Speaker chosen'); } catch (e) { problem(e.message); }
    });
    speaker.disabled = !deviceAPI || !deviceAPI.supportsSpeakerSelection;
    const chime = btn('set-btn', 'Play a test sound', async () => { try { await deviceAPI.testSound(); } catch (e) { problem(e.message); } });
    chime.disabled = !deviceAPI || READONLY;
    box.append(group('Speaker',
      row('Device', speaker.disabled ? 'Uses your system’s default speaker. Change it in your computer’s sound settings.' : 'Where his replies and previews play.', speaker),
      row('Test sound', 'A short chime through the chosen speaker.', chime)));
    box.append(el('p', 'set-note', 'The microphone, the speaker and these switches are saved for this browser.'));

    // how a conversation starts
    const fromAddress = !!(deviceAPI && deviceAPI.handsfreeFromAddress);
    const hf = toggle(fromAddress || !!selected.handsfree, 'Hands-free', async on => { try { await deviceAPI.setHandsfree(on); } catch (e) { problem(e.message); } render(); });
    hf.disabled = fromAddress || !deviceAPI;
    box.append(group('Conversation',
      row('Hands-free', fromAddress ? 'On for this page: its address has ?handsfree in it.' : 'Keeps the microphone open, so you needn’t hold the button.', hf),
      row('Wake phrase', 'In hands-free, he waits for “Hey Barnaby” before he takes a request.',
        toggle(v.wake, 'Wake phrase', x => patch({ voice: { wake: x } })))));

    // his voice: Barnaby's own blend, or any Kokoro voice; a custom blend for those who want one
    const BLEND = 'bm_george:75,bm_fable:25';
    const voices = (options.voices || []).slice().sort((a, b) => String(a.label).localeCompare(String(b.label)));
    const known = v.kokoro_voice === BLEND || voices.some(x => x.id === v.kokoro_voice);
    const isCustom = !!T.customVoice || (!known && voices.length > 0);
    const vsel = selectField('His voice', isCustom ? '__custom' : v.kokoro_voice,
      [{ id: BLEND, label: 'Barnaby (George and Fable)' }, ...voices, { id: '__custom', label: 'Custom blend…' }],
      x => { if (x === '__custom') { T.customVoice = true; render(); } else { T.customVoice = false; patch({ voice: { kokoro_voice: x } }); } });
    const voiceRows = [row('Speak his replies', 'He says his replies aloud. Off, he only shows them, and still listens.',
      toggle(v.speak !== false, 'Speak his replies', x => patch({ voice: { speak: x } }))), row('Voice', 'Kokoro, on this computer.', vsel)];
    if (isCustom) voiceRows.push(row('Blend', 'Voices and their weights, for example bm_george:75,bm_fable:25.',
      textField(v.kokoro_voice, x => patch({ voice: { kokoro_voice: x } }), { label: 'Voice blend', key: 'blend', mono: true, placeholder: BLEND }), { cls: 'field' }));
    const speedVal = Number(v.speed) || 1.06;
    const range = el('input', 'set-range'); range.type = 'range'; range.min = '0.8'; range.max = '1.3'; range.step = '0.02';
    range.value = String(speedVal); range.setAttribute('aria-label', 'Speaking speed'); range.dataset.field = 'speed';
    const readout = el('span', 'set-readout', speedVal.toFixed(2) + '×');
    range.oninput = () => { readout.textContent = Number(range.value).toFixed(2) + '×'; };
    range.onchange = () => patch({ voice: { speed: Number(range.value) } });
    voiceRows.push(row('Speed', 'His usual pace is 1.06×.', [range, readout], { cls: 'rangerow' }));
    const preview = btn('set-btn', T.busy.preview ? 'Preparing…' : 'Hear his voice', async () => {
      if (READONLY || T.busy.preview) return;
      T.busy.preview = true; render();
      try {
        const r = await fetch('/api/voice/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice: v.kokoro_voice, speed: v.speed }) });
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.detail || 'Couldn’t prepare the voice. Check Status.'); }
        await window.BarnabyVoice.playPreview(await r.blob());
      } catch (e) { problem(e.message); }
      T.busy.preview = false; render();
    }); preview.disabled = !!T.busy.preview;
    voiceRows.push(row('Preview', 'A short line, through the chosen speaker.', preview));
    box.append(group('His voice', voiceRows));

    // the voice service (the Pipecat process)
    const bot = v.bot || {}, run = !!bot.running;
    const st = el('div', 'set-botst'); st.append(stateWord(run ? 'ok' : bot.error ? 'warn' : 'missing', run ? 'Running' : bot.error ? 'Port in use' : 'Stopped'));
    if (!run && bot.error) st.append(el('span', 'set-rd', bot.error));
    const go = btn('set-btn' + (run ? '' : ' primary'), T.busy.bot ? 'One moment…' : run ? 'Stop' : 'Start', () => botDo(run ? 'stop' : 'start'));
    go.disabled = !!T.busy.bot;
    box.append(group('Voice service', row('Voice service', st, go),
      row('Check', 'Checks that everything voice needs is installed.', testControl('voice', 'Check voice'))));
    box.append(el('p', 'set-note', 'Changes to listening or to his voice restart the voice service if it’s running.'));
  }
  // the microphone level, live while Voice is open
  async function startMeter() {
    if (T.meter || !window.BarnabyVoice) return;
    T.meter = 'starting'; render();
    try {
      const stop = await window.BarnabyVoice.micLevel(l => { if (T.meterBar) T.meterBar.style.transform = `scaleX(${l.toFixed(3)})`; });
      if (T.meter !== 'starting') { stop(); return; }
      T.meter = stop;
    } catch (e) { T.meter = null; problem(e.message || 'Couldn’t open the microphone.'); }
    render();
  }
  function stopMeter() {
    const m = T.meter; T.meter = null;
    if (typeof m === 'function') m();
    if (dlg.open) render();
  }
  async function botDo(what) {
    if (READONLY) return;
    T.busy.bot = true; render();
    try {
      await api('POST', `/api/voice/${what}`);
      const s = await api('GET', '/api/voice/status').catch(() => null);
      if (s) T.data.voice.bot = { running: !!s.running, url: s.url || T.data.voice.bot.url };
      else T.data.voice.bot.running = what === 'start';
    } catch (e) { problem(e.message); }
    T.busy.bot = false; render();
  }

  // ── Synapse ──
  function synapseSection(box) {
    const s = T.data.synapse, cli = s.cli || {}, ch = checkOf(/synapse/i);
    const st = el('div', 'set-cli');
    if (cli.found) {
      st.append(stateWord('ok', cli.version ? `Found, version ${cli.version}` : 'Found'));
      if (cli.path) st.append(el('code', 'set-path', cli.path));
    } else {
      st.append(stateWord('missing', 'Not found'));
      const f = fixBlock((ch && ch.fix) || ''); if (f) st.append(f);
    }
    box.append(group('Command line', row('Synapse CLI', st, null, { stack: true })));
    // Compose: joining steps he repeats into one shortcut, on Barnaby's own model provider (Synapse's local mode) or
    // on Synapse's hosted service; the model, the same as the brain's unless one is given
    const c = s.compose, hosted = c.via === 'hosted';
    const via = selectField('Compose with', c.via, [
      { id: 'provider', label: 'Barnaby’s model provider (no Synapse key needed)' }, { id: 'hosted', label: 'Synapse’s hosted service (needs a Synapse key)' },
    ], x => { delete T.tests.compose; patch({ synapse: { compose: { via: x } } }); });
    const rows = [row('Compose with', hosted ? 'Synapse’s hosted Compose is down upstream just now: it runs on a retired model.'
      : 'Joining steps he repeats into one shortcut, on the model provider he thinks with.', via, { stack: true, cls: 'field' })];
    if (!hosted) {
      const model = textField(c.model, v => { delete T.tests.compose; patch({ synapse: { compose: { model: v } } }); },
        { id: 'set-compose-model', key: 'compose-model', placeholder: 'Same as the brain', label: 'Compose model' });
      rows.push(row('Model', 'Leave empty to use the same as the brain.' + (c.uses_model ? ` It uses ${c.uses_model} now.` : ''), model, { for: 'set-compose-model', cls: 'field' }));
      const now = el('div', 'set-cli'); now.append(stateWord(c.state, c.state === 'ok' ? 'Ready' : c.ready ? null : 'Not ready'), el('span', 'set-rd', c.detail || ''));
      const f = c.state !== 'ok' && fixBlock(c.fix);
      // the fix is usually in Brain (a key, a model): a way there, not a sentence about it
      const toBrain = c.state !== 'ok' && /Brain/.test(String(c.fix || '')) && btn('set-link', 'Open Brain', () => go('brain'));
      rows.push(row('Runs on', [now, f, toBrain].filter(Boolean), null, { stack: true, cls: 'sub' }));
    }
    if (hosted || c.route === 'hosted') rows.push(row('Compose key', 'Only Synapse’s hosted service needs it.', secretField('SYNAPSE_API_KEY', 'Synapse Compose key'), { stack: true, for: 'set-key-SYNAPSE_API_KEY' }));
    rows.push(row('Test', 'Checks that Compose can run. Nothing is composed and no model is asked.', testControl('compose', 'Test Compose')));
    box.append(group('Compose', rows));
  }

  // ── Systems ──
  function systemsSection(box) {
    const systems = A.S.systems || [];
    const rows = systems.map(s => {
      const r = row(A.upperFirst(s.title || s.name), sysLine(s), [
        s.rescan === false ? null : btn('set-btn', T.busy['scan:' + s.name] ? 'Re-scanning…' : 'Re-scan', () => rescan(s)),
        btn('set-btn quiet', 'Disconnect', () => ask({ kind: 'system', sys: s.name, id: s.name })),
      ], { ico: 'plug', cls: 'sys' });
      if (T.busy['scan:' + s.name]) r.querySelector('.set-btn').disabled = true;
      return [r, confirmFor({ kind: 'system', sys: s.name, id: s.name })];
    });
    if (!rows.length) rows.push(row('No system yet', 'Connect one below. He reads its code and lists everything it can do; to begin, he only looks things up.', null));
    box.append(group('Connected', rows));
    const g = el('section', 'set-group set-connect'); g.append(el('h3', 'set-gh', 'Connect a system'));
    const form = document.getElementById('connect-form');
    if (form) {
      if (!T.formHome) T.formHome = { parent: form.parentNode, next: form.nextSibling };
      g.append(form);
    }
    box.append(g);
  }
  function homeForm() {
    const form = document.getElementById('connect-form');
    if (form && T.formHome && T.formHome.parent && form.parentNode !== T.formHome.parent) T.formHome.parent.insertBefore(form, T.formHome.next && T.formHome.next.parentNode === T.formHome.parent ? T.formHome.next : null);
  }
  function sysLine(s) {
    const d = el('div', 'set-sysl');
    const run = el('span', 'set-run'); run.append(stateWord(s.running === false ? 'missing' : 'ok', s.running === false ? 'Not running' : 'Running'));
    d.append(run, el('span', 'set-rd', `He can use ${(s.exposed || []).length} of its ${(s.endpoints || []).length} things.`));
    const where = el('div', 'set-where');
    if (s.base_url) where.append(el('code', 'set-path', s.base_url));
    if (s.repo) where.append(el('code', 'set-path', s.repo));
    if (where.childNodes.length) d.append(where);
    return d;
  }
  async function rescan(s) {
    if (READONLY) return;
    T.busy['scan:' + s.name] = true; render();
    try { await api('POST', `/api/systems/${encodeURIComponent(s.name)}/rescan`); saved('Re-scanning'); A.refreshState().catch(() => {}); }
    catch (e) { problem(e.status === 404 ? 'Re-scan isn’t available on this server yet.' : e.message); }
    T.busy['scan:' + s.name] = false; render();
  }

  // ── What he can do: keys given, shortcuts, things he built; each can be taken back, with a confirm ──
  function managed() {
    const keys = [], shortcuts = [], builds = [];
    for (const s of A.S.systems || []) {
      const builtEps = new Set(A.builds(s.name).flatMap(b => b.endpoints || []));
      const given = Array.isArray(s.keys) ? new Set(s.keys.map(k => (typeof k === 'string' ? k : k.endpoint))) : null;
      for (const e of s.endpoints || []) {
        const isKey = given ? given.has(e.key) : (e.exposed && !e.denied && !e.read_only && !builtEps.has(e.key)) || (A.S.keyed.has(e.key) && e.exposed);
        if (isKey) keys.push({ sys: s.name, id: e.key, what: A.abilityWords(e), when: A.changeFor('key', e.key) });
      }
      for (const k of s.skills || []) shortcuts.push({ sys: s.name, id: k.tool, what: A.skillName(k), chain: k.chain || [], when: A.changeFor('shortcut', k.tool) });
      for (const b of A.builds(s.name)) if (!b.undone) builds.push({ sys: s.name, id: b.sha, short: b.short || String(b.sha || '').slice(0, 7), what: b.name || 'a new piece', when: A.changeFor('build', b.sha) });
    }
    return { keys, shortcuts, builds };
  }
  function canSection(box) {
    const m = managed();
    const item = (kind, it, ico, verb, sub) => [row(A.upperFirst(it.what), sub, btn('set-btn', verb, () => ask({ kind, sys: it.sys, id: it.id })), { ico, cls: 'thing' }), confirmFor({ kind, sys: it.sys, id: it.id })];
    box.append(group('Keys given', m.keys.length ? m.keys.map(k => item('key', k, 'key', 'Take the key back', k.when ? `Given ${k.when}` : '')) : row('No keys given yet', 'He asks before he uses anything new.', null, { cls: 'empty' })));
    box.append(group('Shortcuts', m.shortcuts.length ? m.shortcuts.map(k => item('shortcut', k, 'passage', 'Remove', k.chain.length > 1 ? k.chain.map(A.plainTool).join(', then ') : (k.when ? `Made ${k.when}` : ''))) : row('No shortcuts yet', 'When he keeps repeating the same steps, he may ask to join them into one.', null, { cls: 'empty' })));
    box.append(group('Things he built', m.builds.length ? m.builds.map(b => item('build', b, 'room', 'Undo', b.when ? `Added ${b.when}` : 'Added with your yes')) : row('Nothing built yet', 'If the system can’t do something you need, he may offer to build it.', null, { cls: 'empty' })));
  }
  function ask(c) { if (READONLY) return; T.confirm = c; render(); requestAnimationFrame(() => { const n = dlg.querySelector('.set-confirm .secondary'); if (n) n.focus(); }); }
  const same = (a, b) => a && b && a.kind === b.kind && a.sys === b.sys && a.id === b.id;
  function confirmText(c) {
    const s = (A.S.systems || []).find(x => x.name === c.sys) || {};
    if (c.kind === 'key') {
      const e = (s.endpoints || []).find(x => x.key === c.id), what = e ? A.lowerFirst(A.abilityWords(e)) : c.id;
      const uses = (s.skills || []).filter(k => e && (k.chain || []).includes(e.tool)).map(k => `“${A.skillName(k)}”`);
      const also = uses.length ? ` ${uses.length > 1 ? 'The shortcuts' : 'The shortcut'} ${uses.join(' and ')} ${uses.length > 1 ? 'use' : 'uses'} it, so ${uses.length > 1 ? 'they stop' : 'it stops'} too.` : '';
      return { q: `Take back the key to ${what}?`, w: 'He won’t be able to do it again unless you give him the key. If he needs it, he’ll ask.' + also, verb: 'Take the key back', busy: 'Taking it back…' };
    }
    if (c.kind === 'shortcut') {
      const k = (s.skills || []).find(x => x.tool === c.id);
      return { q: `Remove the shortcut “${k ? A.skillName(k) : c.id}”?`, w: 'He’ll go back to doing it one step at a time.', verb: 'Remove it', busy: 'Removing…' };
    }
    if (c.kind === 'build') {
      const b = A.builds(c.sys).find(x => x.sha === c.id) || {}, short = b.short || String(c.id).slice(0, 7);
      const w = el('span'); w.append('Reverts commit ', el('code', 'set-code', short), ` in ${A.S.owner ? A.S.owner + '’s' : 'the system’s'} repo and runs its checks. He won’t be able to use it afterwards.`);
      return { q: `Undo ${b.name || 'what he built'}?`, w, verb: 'Undo it', busy: 'Undoing…' };
    }
    return { q: `Disconnect ${s.title || c.id}?`, w: 'He won’t see or use it any more. Its code and its data stay as they are, and you can connect it again.', verb: 'Disconnect', busy: 'Disconnecting…' };
  }
  function confirmFor(c) {
    if (!same(T.confirm, c)) return null;
    const t = confirmText(c), box = el('div', 'set-confirm'); box.setAttribute('role', 'group');
    const q = el('p', 'set-cq', t.q); q.id = 'set-cq'; box.setAttribute('aria-labelledby', 'set-cq');
    const w = el('p', 'set-cw'); w.append(t.w);
    box.append(q, w);
    if (T.confirm.err) { const e = el('p', 'set-cerr'); e.append(icon('warn'), el('span', '', T.confirm.err)); box.append(e); }
    const act = el('div', 'set-cact');
    const no = btn('set-btn secondary', 'Not now', () => { T.confirm = null; render(); });
    const yes = btn('set-btn primary', T.confirm.busy ? t.busy : t.verb, () => doIt(c));
    yes.disabled = !!T.confirm.busy;
    act.append(no, yes); box.append(act);
    return box;
  }
  async function doIt(c) {
    if (READONLY) return;
    T.confirm.busy = true; T.confirm.err = ''; render();
    const sys = encodeURIComponent(c.sys);
    try {
      let r;
      if (c.kind === 'key') r = await api('POST', `/api/systems/${sys}/keys/revoke`, { endpoint: c.id });
      else if (c.kind === 'shortcut') r = await api('DELETE', `/api/systems/${sys}/skills/${encodeURIComponent(c.id)}`);
      else if (c.kind === 'build') r = await api('POST', `/api/systems/${sys}/builds/${encodeURIComponent(c.id)}/undo`, { confirm: true });
      else r = await api('DELETE', `/api/systems/${sys}`);
      T.confirm = null;
      const stopped = (r && Array.isArray(r.shortcuts) && r.shortcuts.length) ? ` ${r.shortcuts.length > 1 ? 'Its shortcuts' : 'Its shortcut'} stopped too.` : '';
      const warn = r && r.warning ? ` ${String(r.warning)}` : '';
      saved({ key: 'Key taken back.' + stopped, shortcut: 'Shortcut removed', build: 'Undone.' + warn, system: 'Disconnected' }[c.kind].replace(/\.$/, ''), stopped || warn ? 6000 : 1800);
      await A.refreshState().catch(() => {});
    } catch (e) { if (T.confirm) { T.confirm.busy = false; T.confirm.err = e.message; } }
    render();
  }

  // ── Approvals, in the household's words ──
  function approvalsSection(box) {
    const a = T.data.approvals;
    box.append(group('', row('Accept a spoken yes for orders and records', 'Say “yes” to an order, a text or a change to your records. Keys, shortcuts and new pieces always need a click.',
      toggle(a.voice_yes_for_writes, 'Accept a spoken yes for orders and records', on => patch({ approvals: { voice_yes_for_writes: on } })))));
    const tiers = new Set(String(a.auto_approve || '').split(',').map(x => x.trim()).filter(Boolean));
    const adv = el('details', 'set-adv'); adv.open = tiers.size > 0 || !!T.devOpen;
    adv.addEventListener('toggle', () => { T.devOpen = adv.open; });
    adv.append(el('summary', '', 'Developer options'));
    const warn = el('div', 'set-warn'); warn.append(icon('warn'), el('p', '', 'Approve without asking: Barnaby goes ahead without asking you first. For unattended tests only, never on a system you rely on.'));
    const boxes = el('div', 'set-checks'); boxes.setAttribute('role', 'group'); boxes.setAttribute('aria-label', 'Approve without asking');
    for (const [k, label] of [['write', 'Orders, texts and changes to records'], ['grow', 'New keys and shortcuts'], ['build', 'New pieces of the system']]) {
      const l = el('label', 'set-check'); const c = el('input'); c.type = 'checkbox'; c.checked = tiers.has(k); c.dataset.field = 'approval:' + k;
      c.onchange = () => { const n = new Set(tiers); if (c.checked) n.add(k); else n.delete(k); patch({ approvals: { auto_approve: ['write', 'grow', 'build'].filter(x => n.has(x)).join(',') } }); };
      l.append(c, el('span', '', label)); boxes.append(l);
    }
    const inner = el('div', 'set-list pad'); inner.append(warn, el('p', 'set-rl', 'Approve without asking'), boxes);
    adv.append(inner);
    box.append(adv);
  }

  // ── Look ──
  function lookSection(box) {
    const cur = T.data.look.theme;
    const seg = segmented('set-theme', 'Theme', [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']], cur, v => {
      A.applyTheme(v, true); T.data.look.theme = v; render(); patch({ look: { theme: v } });
    });
    box.append(group('', row('Theme', 'System follows this computer’s setting.', seg, { cls: 'theme' })));
    if (/[?&]theme=/.test(location.search)) box.append(el('p', 'set-note', 'This page was opened with ?theme= in its address, which wins until it is reloaded without it.'));
  }

  // ── Status: the checks ──
  function statusSection(box) {
    const checks = T.data.checks;
    const again = btn('set-btn', T.busy.doctor ? 'Checking…' : 'Check again', async () => {
      T.busy.doctor = true; render();
      try { const r = await api('GET', '/api/doctor'); T.data.checks = Array.isArray(r) ? r : (r && r.checks) || T.data.checks; }
      catch (e) { problem(e.message); }
      T.busy.doctor = false; render();
    });
    again.disabled = !!T.busy.doctor;
    const top = el('div', 'set-toprow'); top.append(el('p', 'set-sum', summary(checks)), again);
    box.append(top);
    const rows = checks.map(c => {
      const desc = el('div', 'set-cd');
      if (c.detail) desc.append(el('p', 'set-rd', c.detail));
      if (c.state !== 'ok' && c.fix) desc.append(fixBlock(c.fix));
      return row(c.label || c.id, desc.childNodes.length ? desc : '', stateWord(c.state), { cls: 'check ' + (c.state || '') });
    });
    box.append(group('', rows.length ? rows : row('No checks', 'The server didn’t report any.', null, { cls: 'empty' })));
  }
  function summary(checks) {
    const bad = checks.filter(c => c.state !== 'ok').length;
    if (!checks.length) return '';
    return bad ? `${bad} of ${checks.length} need${bad === 1 ? 's' : ''} a look.` : `All ${checks.length} are fine.`;
  }

  // ── render ──
  const RENDER = { brain: brainSection, voice: voiceSection, synapse: synapseSection, systems: systemsSection, can: canSection, approvals: approvalsSection, look: lookSection, status: statusSection };
  function render() {
    if (!dlg.open) return;
    // what is being typed survives a refresh: the focused field (by its key) and its text
    const f = document.activeElement, fk = f && dlg.contains(f) && f.dataset && (f.dataset.field || (f.closest('[data-secret]') && 'secret:' + f.closest('[data-secret]').dataset.secret));
    const fv = f && 'value' in f ? f.value : null, sel = f && f.selectionStart != null ? [f.selectionStart, f.selectionEnd] : null;
    const restoreFocus = f && body.contains(f);
    const scroll = main.scrollTop;
    for (const t of tabs.children) {
      const on = t.dataset.s === T.section;
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
      const flag = T.data && ((t.dataset.s === 'brain' && !T.data.ready) || (t.dataset.s === 'status' && T.data.checks.some(c => c.state !== 'ok' && c.state !== 'warn')));
      t.classList.toggle('flag', !!flag);
      let fl = t.querySelector('.set-flag'); if (flag && !fl) { fl = icon('warn', 'set-flag'); t.append(fl); } else if (!flag && fl) fl.remove();
      if (flag) t.setAttribute('aria-description', 'Needs attention'); else t.removeAttribute('aria-description');
    }
    const title = (SECTIONS.find(s => s[0] === T.section) || SECTIONS[0])[1];
    h.textContent = title;
    homeForm();
    body.textContent = '';
    if (READONLY) { const n = el('div', 'set-rec'); n.append(icon('info'), el('p', '', 'This is a recording. Settings are shown as they were, and can’t be changed here.')); body.append(n); }
    body.append(el('p', 'set-lede', LEDE[T.section] || ''));
    const here = T.data && !READONLY ? T.data.locked.filter(n => (LOCKED_IN[T.section] || []).some(re => re.test(n))) : [];
    if (here.length) body.append(el('p', 'set-note', 'Set where Barnaby was started, so it can’t be changed here: ' + here.join(', ') + '. Change it there and restart him.'));
    if (!T.data) { const e = el('div', 'set-rec bad'); e.append(icon('warn'), el('p', '', T.err || 'Couldn’t load the settings.')); body.append(e); if (!['systems', 'can'].includes(T.section)) return; }
    const box = el('div', 'set-sec set-' + T.section);
    try { (RENDER[T.section] || brainSection)(box); } catch (e) { console.error(e); box.append(el('p', 'set-rd', 'This section couldn’t be shown.')); }
    body.append(box);
    // a setting the server's environment fixes can't be changed here: its control is shown, but off
    if (T.data && !READONLY) for (const name of T.data.locked) {
      for (const n of body.querySelectorAll(ENV_CONTROL[name] || '[data-env-none]')) { n.disabled = true; n.title = 'Set where Barnaby was started'; }
    }
    if (READONLY) body.querySelectorAll('input, select, textarea, button').forEach(n => { if (!n.dataset.keep && !n.closest('#connect-form')) n.disabled = true; });
    if (READONLY) { const form = document.getElementById('connect-form'); if (form && body.contains(form)) form.querySelectorAll('input, button').forEach(n => (n.disabled = true)); }
    main.scrollTop = scroll;
    if (fk) {
      const n = body.querySelector(`[data-field="${CSS.escape(fk)}"]`) || (fk.startsWith('secret:') && body.querySelector(`[data-secret="${CSS.escape(fk.slice(7))}"] input`));
      if (!n && restoreFocus) (tabs.querySelector('[aria-current="page"]') || closeBtn).focus({ preventScroll: true });
      if (n) { if (fv != null && n.value !== fv && n.type !== 'radio' && n.type !== 'checkbox') n.value = fv; n.focus({ preventScroll: true }); if (sel && n.setSelectionRange && n.type !== 'radio' && n.type !== 'checkbox') try { n.setSelectionRange(...sel); } catch (_) {} }
    }
  }
  // the replay never changes, so its connect form is re-enabled on leaving
  dlg.addEventListener('close', () => { const form = document.getElementById('connect-form'); if (form && READONLY) form.querySelectorAll('input, button').forEach(n => (n.disabled = false)); });

  // ── live updates ──
  let reloadTimer = null;
  function refresh() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => load().then(() => { if (dlg.open) render(); }), 60);
  }
  function onEvent(ev) {
    if (ev.type === 'setup.changed') return refresh();
    if (/^(growth\.key\.revoked|growth\.skill\.removed|growth\.build\.undone|system\.removed|system\.connected|growth\.(unlock|compose|build)\.done)$/.test(ev.type) && dlg.open) setTimeout(render, 0);
  }

  window.BarnabySettings = { open, close, refresh, onEvent, saveTheme, get isOpen() { return dlg.open; }, get data() { return T.data; } };

  // the bar's button
  if (A.tools) {
    const b = el('button', 'icon-btn settings'); b.type = 'button'; b.setAttribute('aria-label', 'Settings'); b.title = 'Settings';
    b.setAttribute('aria-haspopup', 'dialog'); b.append(icon('sliders'));
    b.onclick = () => open();
    A.tools.insertBefore(b, A.tools.querySelector('.icon-btn.panel'));
  }
  // first run: no brain yet, so Settings opens on it, the default provider chosen and its key field ready
  if (LIVE) load().then(d => { if (d && !d.ready && !dlg.open) open('brain', { first: true }); });
})();
