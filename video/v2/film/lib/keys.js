/* The keystroke schedules (v5: "one keystroke schedule (cues.json) drives the letters on screen and the sounds"). The
 * clock agent writes every typed field into video/v2/cues.json; this file reads it the same way in the film page
 * (window: typingOf, typedAt, typedFrac, typedFields, keysIn, keyFocus, KEYS) and in node (capture_app.js, the
 * foley: const K = require('./lib/keys.js').load(cues)), so the captured frames, the live pages and the sounds all
 * take each letter from the same time.
 *
 * THE FORMAT (cues.json -> keys, written by audio/layout.py from audio/typist.py; this reader also takes the variants
 * noted)
 *   "keys": [                                         // one entry per typed field (or an object {id: {...}})
 *     { "id": "thu_name", "field": "name", "text": "the shop's back office", "who": "Theo", "kb": "shop",
 *       "t0": 49.1, "t1": 51.3, "tab": 51.9,
 *       "keys": [[49.1, "t", "key"], [49.21, "h", "key"], [49.5, " ", "space"], [50.0, "Shift", "shift"],
 *                ..., [51.9, "Tab", "tab"]] },
 *     { "id": "thu_close", "field": null, "text": null, "keys": [[30.1, "Ctrl", "ctrl"], [30.4, "w", "key"], ...] } ]
 *   A key is [t, key, kind?] (or {t, key | ch | char, kind, text}), t in seconds on the film's clock. kind: key (a
 *   character: types it), space, shift / ctrl / alt (a modifier: no text, listed for the sound), tab and enter (no
 *   text: the focus moves on), back (Backspace), paste ([t, "Ctrl+V", "paste", text]: the whole text on that key).
 *   Without a kind, a named key ("Space", "Tab", "Enter", "Backspace", "Shift", "Ctrl+V" ...) is read by its name. An
 *   entry with "text": null is a run of shortcuts (Ctrl+W ...): its keys type nothing. Variants: "times": [t, ...] one
 *   per character of "text" instead of "keys"; the top-level name "typing" or "keystrokes". Optional "set": the
 *   capture (app track) or surface that shows the field; "field" is its name there (the capture's state.typed key).
 *
 * THE API (window, or the object load(cues) returns in node)
 *   typingOf(id) -> {id, scene, who, set, field, text, keys: [{t, key, kind, text}], t0, t1} | null
 *     (kind: 'char' | 'space' | 'tab' | 'enter' | 'back' | 'paste' | 'mod' | 'shortcut')
 *   typedAt(id, t)        the field's text at t (every key at or before t applied)
 *   typedFrac(id, t)      0..1 of its final length (a page key like look/lisbon-pc's shell `type`)
 *   typedFields(t, sel)   {field: text} of every field schedule matching sel ({kb, who, scene, set} or a function)
 *                         at t: the capture's state.typed, e.g. typedFields(t, {kb: 'lisbon'}) -> {name, repo, base_url}
 *   keyFocus(t, sel)      the field being typed at t (from its first key until the next field's first key), or null
 *   keysIn(a, b, sel)     every key in [a, b): [{t, id, key, kind, who, scene, set, field}] (the foley's list:
 *                         render.js keys prints them all)
 *   KEYS                  the schedules, by id
 * Times compare with a 0.2 ms tolerance (a key at 40.2917 is up on the frame at 967 / 24). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.CUES) Object.assign(root, api.load(root.CUES).globals());
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const EPS = 2e-4;
  const NAMED = { space: ['space', ' '], tab: ['tab', ''], enter: ['enter', ''], return: ['enter', ''], backspace: ['back', ''], back: ['back', ''],
    paste: ['paste', null], 'ctrl+v': ['paste', null], shift: ['mod', ''], ctrl: ['mod', ''], alt: ['mod', ''], meta: ['mod', ''], escape: ['mod', ''] };
  const KINDS = { key: 'char', char: 'char', space: 'space', shift: 'mod', ctrl: 'mod', alt: 'mod', mod: 'mod', meta: 'mod', tab: 'tab', enter: 'enter',
    back: 'back', backspace: 'back', paste: 'paste', shortcut: 'shortcut' };
  function normKey(k, shortcuts) {
    let t, key, text, kind = null;
    if (Array.isArray(k)) { t = +k[0]; key = k[1]; if (typeof k[2] === 'string' && KINDS[k[2]]) { kind = KINDS[k[2]]; text = k[3]; } else text = k[2]; }
    else if (k && typeof k === 'object') { t = +k.t; key = k.key != null ? k.key : k.ch != null ? k.ch : k.char; text = k.text; if (k.kind && KINDS[k.kind]) kind = KINDS[k.kind]; }
    else return null;
    if (!(t >= 0) || key == null) return null;
    key = String(key);
    if (kind) {
      if (kind === 'char' && shortcuts) return { t, key, kind: 'shortcut', text: '' };
      return { t, key, kind, text: kind === 'char' ? key : kind === 'space' ? ' ' : kind === 'paste' ? String(text || '') : '' };
    }
    const nm = key.length > 1 ? NAMED[key.toLowerCase()] : null;
    if (nm) return { t, key, kind: nm[0], text: nm[0] === 'paste' ? String(text || '') : nm[1] };
    if (key.length > 1 && /^\{.+\}$/.test(key)) { const n2 = NAMED[key.slice(1, -1).toLowerCase()]; if (n2) return { t, key: key.slice(1, -1), kind: n2[0], text: n2[0] === 'paste' ? String(text || '') : n2[1] }; }
    if (shortcuts) return { t, key, kind: 'shortcut', text: '' };
    return { t, key, kind: key === ' ' ? 'space' : 'char', text: key };
  }
  function schedulesOf(cues) {
    let raw = cues && (cues.keys || cues.typing || cues.keystrokes);
    if (!raw) return [];
    if (!Array.isArray(raw)) raw = Object.keys(raw).map(id => Object.assign({ id }, raw[id]));
    return raw.map((s, i) => {
      let keys = [];
      const sc = s.text === null;                        // a run of shortcuts (Ctrl+W): no text
      if (Array.isArray(s.keys)) keys = s.keys.map(k => normKey(k, sc)).filter(Boolean);
      else if (Array.isArray(s.times) && typeof s.text === 'string') keys = [...s.text].map((ch, j) => s.times[j] != null ? normKey([s.times[j], ch]) : null).filter(Boolean);
      keys.sort((a, b) => a.t - b.t);
      const id = s.id || `${s.set || 'typing'}.${s.field || i}`;
      return { id, scene: s.scene != null ? s.scene : null, who: s.who || null, kb: s.kb || null, set: s.set || s.app || s.surface || null, field: s.field || null, shortcuts: sc,
        text: typeof s.text === 'string' ? s.text : null, keys, t0: keys.length ? keys[0].t : null, t1: keys.length ? keys[keys.length - 1].t : null, order: i };
    });
  }
  function load(cues) {
    const list = schedulesOf(cues), byId = {};
    for (const s of list) byId[s.id] = s;
    const match = sel => (!sel ? () => true : typeof sel === 'function' ? sel : s => Object.keys(sel).every(k => sel[k] == null || String(s[k]) === String(sel[k])));
    const typingOf = id => byId[id] || null;
    function typedAt(id, t) {
      const s = byId[id]; if (!s) return '';
      let out = '';
      for (const k of s.keys) {
        if (k.t > t + EPS) break;
        if (k.kind === 'back') out = out.slice(0, -1);
        else if (k.text) out += k.text;
      }
      return out;
    }
    function typedFrac(id, t) {
      const s = byId[id]; if (!s) return 0;
      const full = s.text != null ? s.text : typedAt(id, Infinity);
      return full.length ? Math.min(1, typedAt(id, t).length / full.length) : (s.t1 != null && t >= s.t1 - EPS ? 1 : 0);
    }
    function typedFields(t, sel) { const o = {}; for (const s of list.filter(match(sel))) if (s.field && !s.shortcuts) o[s.field] = typedAt(s.id, t); return o; }
    function keyFocus(t, sel) {
      const L = list.filter(match(sel)).filter(s => s.t0 != null && s.field && !s.shortcuts).sort((a, b) => a.t0 - b.t0);
      let f = null; for (const s of L) if (s.t0 <= t + EPS) f = s.field; return f;
    }
    function keysIn(a = -Infinity, b = Infinity, sel) {
      const out = [];
      for (const s of list.filter(match(sel))) for (const k of s.keys) if (k.t >= a - EPS && k.t < b - EPS)
        out.push({ t: k.t, id: s.id, key: k.key, kind: k.kind, who: s.who, kb: s.kb, scene: s.scene, set: s.set, field: s.field });
      return out.sort((p, q) => p.t - q.t);
    }
    /** Each schedule's own check: its keys spell its text. */
    function problems() {
      const out = [];
      for (const s of list) {
        if (!s.keys.length) { out.push(`${s.id}: no keys`); continue; }
        if (s.text != null && !s.shortcuts && typedAt(s.id, Infinity) !== s.text) out.push(`${s.id}: the keys type ${JSON.stringify(typedAt(s.id, Infinity))}, the text is ${JSON.stringify(s.text)}`);
        const ks = s.keys.filter(k => k.kind !== 'mod');
        for (let i = 1; i < ks.length; i++) if (ks[i].t - ks[i - 1].t < .025) { out.push(`${s.id}: keys ${i - 1} and ${i} ${((ks[i].t - ks[i - 1].t) * 1000).toFixed(0)} ms apart (a finger needs more)`); break; }
      }
      return out;
    }
    const KEYS = byId;
    return { list, KEYS, typingOf, typedAt, typedFrac, typedFields, keyFocus, keysIn, problems,
      globals: () => ({ KEYS, typingOf, typedAt, typedFrac, typedFields, keyFocus, keysIn, keyProblems: problems }) };
  }
  return { load, normKey, EPS };
});
