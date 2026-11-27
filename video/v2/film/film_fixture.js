/* The film's fixture: the canonical real run (ui/fixtures/demo-run.json) with the film's words in the thread.
 * The film's small print says "the app screens and cards are the real app's; the words are the film's", so the thread
 * shows what the film says and nothing else: what someone says to Barnaby while holding Hold to talk (Theo: Space) is
 * their bubble, and Barnaby's lines are his film lines at the same beats. Every card, fact, figure, plan step,
 * receipt, sticker and timestamp of the real run stays as recorded. FIX_PLAN.md section 4 item 5 (film v4):
 *   - Thursday: Theo's "Right. Barnaby — this is the shop's system…" is his bubble before Barnaby's first words, which
 *     are line 7 ("Twenty-three endpoints, sir…"); "It's Theo. And don't call my uncle sir…" and "Noted." follow.
 *   - Monday: Martin's first bubble is "Barnaby, is it?" ("Right." he says to himself as he clicks the bell); his
 *     requests are his spoken lines; the order (a2) is answered by voice ("Yes."), so its receipt says so. The order
 *     card names the part, the supplier and the cost as Martin's plan does (video/v2/look/synapse/data/run.js: the
 *     purchase order the run made and the seed's price), where the run's card said "10 × part 1" (the toolkit now
 *     names a part read as a line on a job).
 *   - Lines Barnaby never says aloud are dropped ("I can order parts now.", the post-order confirmation, the run's
 *     own words around the keys and the hand-backs, "The weekly workload report is ready."...). The reassign's summary
 *     stays, without the "sir" ("Done. Both wheel builds are now Priya's…").
 *   - Scene 5: "Sofia's bike's done.", "Kwame's.", "And Jana's.", "Can you?", "Tom's Brompton." and Barnaby's lines
 *     20, 24, 26, 28, so the 14:20 thread ends as the film does.
 *   - The Build: Martin's "Mm-hmm. Add it." is his bubble (a spoken yes on a card that needs a click), then "That one
 *     needs your click, Martin…" (the server's answer to it, barnaby/policy.py).
 *   - Tuesday: Priya's two turns, her words and his, no tool calls, no figures beyond what he says.
 * Added events take the time of the real event they follow (or a moment between two); turns and event ids are
 * renumbered; every changed or added event carries data.film_line (its caption number in the SRT used).
 * Lines spoken while clicking, or as a yes that works, stay off the thread: "Go right ahead.", "Yes.", "Go on.",
 * "Ah… fussy.", "Good idea." is a request (his bubble).
 *
 *   node video/v2/film/film_fixture.js            write video/v2/film/assets/film-run.json, print what changed
 *   node video/v2/film/film_fixture.js --check    fail if film-run.json is not what this script writes
 *   --srt=<file>   the captions (default: the newest of barnaby_v5, v4, v3 .en.srt)
 * Lines are found in the SRT by their words (so a renumbered SRT still lines up) and must match video/v2/cues.json.
 * editor() (the run, its turns and the edits) and writeOut() are exported for the ad's fixture (video/ad/ad_fixture.js). */
const fs = require('fs'), path = require('path');
const HERE = __dirname, ROOT = path.resolve(HERE, '../..', '..');
const SRC = path.join(ROOT, 'ui/fixtures/demo-run.json');
const argSrt = (process.argv.find(a => a.startsWith('--srt=')) || '').slice(6);
const SRT = argSrt ? path.resolve(argSrt) : ['barnaby_v5.en.srt', 'barnaby_v4.en.srt', 'barnaby_v3.en.srt'].map(f => path.join(HERE, f)).find(f => fs.existsSync(f));
const CUES = path.join(ROOT, 'video/v2/cues.json');
const OUT = path.join(HERE, 'assets/film-run.json');
const RUNJS = path.join(ROOT, 'video/v2/look/synapse/data/run.js');   // A4's figures, derived from the same run (derive.js)
const fail = m => { console.error('film_fixture: ' + m); process.exit(1); };

// the film's lines from the SRT: [{n, who, text}], each checked against cues.json
function filmLines() {
  const blocks = fs.readFileSync(SRT, 'utf8').replace(/\r/g, '').trim().split(/\n\n+/);
  const lines = [];
  for (const b of blocks) {
    const [n, , ...txt] = b.split('\n');
    const m = /^([A-Z]+): ([\s\S]*)$/.exec(txt.join(' '));
    if (m) lines.push({ n: +n, who: m[1][0] + m[1].slice(1).toLowerCase(), text: m[2].trim() });
  }
  const voice = JSON.parse(fs.readFileSync(CUES, 'utf8')).voice;
  for (const l of lines) if (!voice.some(v => v.who === l.who && v.text === l.text)) fail(`caption ${l.n} (${l.who}: "${l.text}") is not a line in cues.json`);
  return lines;
}

// ── the editor: the canonical run, its turns found by what happens in them, and the edits. Shared with the ad's
// fixture (video/ad/ad_fixture.js). line(who, start) -> {n, who, text} is where the words come from (here the film's
// SRT); key is the field an edited event carries its line number in (film_line here). ──
function editor(line, key = 'film_line', name = 'film_fixture') {
  const fail = m => { console.error(name + ': ' + m); process.exit(1); };
  const run = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const E = run.events.map(e => JSON.parse(JSON.stringify(e)));
  const at = (pred, from = 0) => { for (let i = from; i < E.length; i++) if (pred(E[i])) return E[i]; fail('the run has changed shape: ' + pred); };
  const after = (ev, pred) => at(pred, E.indexOf(ev) + 1);
  const before = (ev, pred) => { for (let i = E.indexOf(ev) - 1; i >= 0; i--) if (pred(E[i])) return E[i]; fail('the run has changed shape: ' + pred); };
  const isStart = e => e.type === 'turn.start';
  // the turns, found by what happens in them (the run's first turn, Barnaby's introduction, has no turn.start)
  const connected = at(e => e.type === 'system.connected');
  const t1say = after(connected, e => e.type === 'say');
  const t1end = after(connected, e => e.type === 'turn.end');
  const tDue = after(t1end, isStart);                                   // "which repairs are due tomorrow"
  const tOrder = after(tDue, isStart);                                  // the brake pads
  const tSofia = after(tOrder, isStart), tKwame = after(tSofia, isStart), tJana = after(tKwame, isStart), tTom = after(tJana, isStart);
  const b0 = at(e => e.type === 'growth.build.started');
  const tBuild = before(b0, isStart);                                   // "who's overloaded"
  const tMove = after(b0, isStart);                                     // the wheel builds to Priya
  if (tBuild !== after(tTom, isStart)) fail('the run has changed shape: a turn between Tom\'s and the build');
  const buildCard = after(tBuild, e => e.type === 'approval.requested' && e.data.category === 'build');
  const order = after(tOrder, e => e.type === 'approval.requested' && e.data.category === 'order');
  const tomCard = after(tTom, e => e.type === 'approval.requested' && /4481/.test(e.data.title || ''));
  // a turn's events up to the next turn.start (the intro: from the connection to its turn.end)
  const span = t => { const out = []; for (let i = E.indexOf(t) + (isStart(t) ? 1 : 0); i < E.length && !isStart(E[i]); i++) out.push(E[i]); return out; };
  const saysOf = t => [...new Set(span(t).filter(e => e.type === 'say').map(e => e.data.text))];
  const changes = [];
  const mark = (ev, l) => { ev.data[key] = l.n; };
  // a turn's distinct lines, in order: each becomes a line (by its first words), stays ('keep' or a function of the
  // text) or is dropped (null: Barnaby never says it aloud)
  const lines = (t, plan) => {
    const texts = saysOf(t);
    if (texts.length !== plan.length) fail(`turn "${(t.data.text || 'intro').slice(0, 40)}" has ${texts.length} lines, the plan ${plan.length}`);
    const ev = span(t);
    texts.forEach((from, k) => {
      const p = plan[k], hits = ev.filter(e => e.type === 'say' && e.data.text === from);
      if (p === null) { hits.forEach(e => E.splice(E.indexOf(e), 1)); changes.push(['-', 'Barnaby', from, '(dropped: never said aloud)']); return; }
      if (p === 'keep') return;
      if (typeof p === 'function') { const to = p(from); hits.forEach(e => { e.data.text = to; }); changes.push(['~', 'Barnaby', from, to]); return; }
      const l = line('Barnaby', p);
      hits.forEach(e => { e.data.text = l.text; mark(e, l); });
      changes.push([l.n, 'Barnaby', from, l.text]);
    });
  };
  const ask = (t, who, start, edit) => { const l = line(who, start), text = edit ? edit(l.text) : l.text; changes.push([l.n, who, t.data.text, text]); Object.assign(t.data, { text, via: 'voice', [key]: l.n }); };
  const ev = (type, ts, data, extra) => ({ type, data, ts, added: true, ...extra });
  const insertAt = (k, evs, what) => { E.splice(k, 0, ...evs); changes.push(...evs.filter(e => e.data[key]).map(e => [e.data[key], e.data.who || (e.type === 'say' ? 'Barnaby' : '?'), `(added: ${what})`, e.data.text])); };
  const turnStart = (ts, who, l, edit, extra) => ev('turn.start', ts, { turn: 0, text: edit ? edit(l.text) : l.text, via: 'voice', who, [key]: l.n }, extra);
  const sayEv = (ts, l) => ev('say', ts, { turn: 0, text: l.text, final: true, [key]: l.n });
  const endEv = ts => ev('turn.end', ts, { turn: 0 });
  // the order card names what it orders, as Martin's plan does (run.js: the purchase order the run made and the seed's
  // price), where the run's card said "10 × part 1" (the toolkit now names a part read as a line on a job)
  const nameOrder = (film_card = 'video/v2/look/synapse/data/run.js') => {
    const src = fs.readFileSync(RUNJS, 'utf8'), R = JSON.parse(src.slice(src.indexOf('{', src.indexOf('SYNAPSE_RUN')), src.lastIndexOf('}') + 1));
    const o = R.order, c = R.cards && R.cards.order;
    if (!o || !c || c.id !== order.data.id) fail('run.js has no order card for ' + order.data.id);
    const item = `${o.qty} × ${o.part}`, was = order.data.ask;
    Object.assign(order.data, { ask: c.ask, thing: `${item} from ${o.supplier}`, title: order.data.title.replace(/: .*$/, ': ' + item),
      facts: [['Item', item], ['From', o.supplier], ['Cost', `${o.total} (${o.each} each)`]], film_card });
    changes.push(['~', 'card', `${order.data.id}: ${was}`, `${c.ask} From ${o.supplier}, ${o.total} (${o.each} each)`]);
  };
  // turns and ids renumbered in order: a run's turn moves up by the turns added before it; an added turn.start opens
  // the next number, except one that only gives a turn without a start its opening words (adopt). Then the JSON, as the
  // source is written (ASCII, \u escapes), with `about` under `meta` (film, ad)
  const finish = (meta, about) => {
    let shift = 0, cur = 0;
    E.forEach((e, i) => {
      if (e.added) {
        if (isStart(e) && e.adopt) { const nx = E.slice(i + 1).find(x => !x.added && x.data && x.data.turn != null); cur = nx ? nx.data.turn + shift : cur + 1; }
        else if (isStart(e)) { shift++; cur++; }
        if ('turn' in e.data) e.data.turn = cur;
        delete e.added; delete e.adopt;
      } else if (e.data && e.data.turn != null) { e.data.turn += shift; cur = e.data.turn; }
      e.id = i + 1;
    });
    const outRun = { ...run, [meta]: about, events: E };
    const ascii = JSON.stringify(outRun, null, 1).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));   // as the source is written
    return { json: ascii + '\n', changes, events: E.length, added: E.length - run.events.length };
  };
  return { run, E, fail, at, after, before, isStart, connected, t1say, t1end, tDue, tOrder, tSofia, tKwame, tJana, tTom, b0, tBuild, tMove,
    buildCard, order, tomCard, span, saysOf, changes, mark, lines, ask, ev, insertAt, turnStart, sayEv, endEv, nameOrder, finish, line };
}

function build() {
  const LINES = filmLines();
  const norm = s => s.replace(/[—–]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').trim().toLowerCase();
  // a line by who says it and its first words
  const line = (who, start) => {
    const hits = LINES.filter(l => l.who === who && norm(l.text).startsWith(norm(start)));
    if (hits.length !== 1) fail(`${hits.length} ${who} lines start "${start}" in ${path.basename(SRT)}`);
    return hits[0];
  };
  const X = editor(line);
  const { E, after, before, connected, tDue, tOrder, tSofia, tKwame, tJana, tTom, tBuild, tMove, buildCard, order, tomCard, changes,
    lines, ask, insertAt, turnStart, sayEv, endEv } = X;

  // Thursday, after the connection: Theo's line is his bubble, Barnaby's first words are line 7; then "It's Theo." and
  // "Noted." (both said while Theo holds Space)
  lines(connected, ['Twenty-three endpoints, sir']);
  insertAt(E.indexOf(connected) + 1, [turnStart(connected.ts, 'Theo', line('Theo', 'Right. Barnaby — this is the shop'), null, { adopt: true })], 'Theo to Barnaby');   // before his first look
  const t1endNow = after(connected, e => e.type === 'turn.end');
  insertAt(E.indexOf(t1endNow) + 1, [                                   // (at the run's own moment: the film's clock sets the time)
    turnStart(t1endNow.ts, 'Theo', line('Theo', "It's Theo.")),
    sayEv(t1endNow.ts, line('Barnaby', 'Noted.')),
    endEv(t1endNow.ts),
  ], 'Theo corrects him');

  // Monday 08:52: the greeting as a turn of its own ("Right." is to himself, as he clicks the bell)
  const g = tDue.ts;
  insertAt(E.indexOf(tDue), [
    turnStart(g, 'Martin', line('Martin', 'Right. Barnaby, is it?'), s => s.replace(/^Right\.\s*/, '')),
    sayEv(g, line('Barnaby', 'Good morning, Martin.')),
    endEv(g),
  ], 'the greeting');
  ask(tDue, 'Martin', "Can you tell me what's due tomorrow"); lines(tDue, ['Five bikes due tomorrow']);
  // 08:55: the key by click, the order by voice ("Yes.")
  ask(tOrder, 'Martin', 'Alright, order ten from Madison'); lines(tOrder, ["I can't order parts myself yet", null, 'Ten pairs from Madison', null]);
  const orderYes = after(order, e => e.type === 'approval.resolved' && e.data.id === order.data.id);
  orderYes.data.via = 'voice'; orderYes.data.film_via = 'voice'; changes.push(['~', 'Martin', `${order.data.id} answered by ${'click'}`, 'by voice ("Yes.")']);
  X.nameOrder();                                                        // the card names what it orders, as the plan does
  // 14:20: the hand-backs
  ask(tSofia, 'Martin', "Barnaby — Sofia's bike's done."); lines(tSofia, ["I'll need to text her and mark it ready", null, null, null]);
  ask(tKwame, 'Martin', "Kwame's."); lines(tKwame, [null, null]);
  ask(tJana, 'Martin', "And Jana's."); lines(tJana, [null, "That's three bikes handed back"]);
  ask(tTom, 'Martin', 'Can you?'); lines(tTom, ['Give me a moment.', null, null, "Tom's been texted"]);
  const tomAsk = before(tomCard, e => e.type === 'tool.call');          // his step for Tom: "Tom's Brompton." opens it
  insertAt(E.indexOf(tomAsk), [turnStart(tomAsk.ts, 'Martin', line('Martin', "Tom's Brompton."))], "Tom's Brompton");
  // 16:14: the question, the offer, "You can do that?", the build; the explanation, "Mm-hmm. Add it.", the reminder
  ask(tBuild, 'Martin', "Okay, who's got too much on this week?");
  lines(tBuild, ["The system can't tell me", 'Done. It adds up', null, "Dev's carrying"]);
  const first = after(tBuild, e => e.type === 'say'), next = after(first, e => e.type !== 'say');
  const tt = k => +(first.ts + (next.ts - first.ts) * k).toFixed(3);   // moments between his first line and the build
  insertAt(E.indexOf(first) + 1, [
    sayEv(tt(.2), line('Barnaby', 'I could write it')),
    endEv(tt(.3)),
    turnStart(tt(.4), 'Martin', line('Martin', 'You can do that?')),
    sayEv(tt(.8), line('Barnaby', 'With your say-so.')),
  ], 'the offer');
  insertAt(E.indexOf(buildCard) + 1, [
    turnStart(buildCard.ts, 'Martin', line('Martin', 'Mm-hmm. Add it.')),
    sayEv(buildCard.ts, line('Barnaby', 'That one needs your click')),
  ], 'a spoken yes on a card that needs a click');
  // 16:21: "Good idea."; the keys and the two records are on his plan; the summary stays, without "sir"
  ask(tMove, 'Martin', 'Good idea.');
  lines(tMove, [null, null, null, s => s.replace(/^Done, sir\. /, 'Done. ')]);
  // Tuesday 08:34: Priya's two turns, the next morning
  const last = E[E.length - 1], tue = +(last.ts + 20 * 3600).toFixed(3);
  E.push(
    turnStart(tue, 'Priya', line('Priya', "So you're why")), sayEv(tue + 4.6, line('Barnaby', 'Guilty.')), endEv(tue + 9.1),
    turnStart(tue + 12.6, 'Priya', line('Priya', 'Fair. What else')), sayEv(tue + 13.3, line('Barnaby', 'Your jobs, the parts they need')), endEv(tue + 21.3));
  for (const e of E.slice(-6)) if (e.data.film_line) changes.push([e.data.film_line, e.data.who || 'Barnaby', '(added: Tuesday)', e.data.text]);

  return X.finish('film', { source: 'ui/fixtures/demo-run.json', words: path.relative(ROOT, SRT).replace(/\\/g, '/'), script: 'video/v2/film/film_fixture.js',
    note: 'The real run with the film\'s words in the thread (FIX_PLAN section 4 item 5); every card, fact, figure, plan step, receipt, sticker and timestamp is the run\'s, except the order\'s answer (by voice, as the film has it). data.film_line is the caption number.' });
}

// write a fixture (or, with --check, fail if the one on disk is not what would be written) and print what changed
function writeOut(out, { json, changes, events, added }, words, name, script) {
  const rel = path.relative(ROOT, out).replace(/\\/g, '/');
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== json) { console.error(`${name}: ${rel} is stale: run node ${script}`); process.exit(1); }
    console.log(`${path.basename(out)} is current (${words})`);
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, json);
    for (const [n, who, from, to] of changes) console.log(`${String(n).padStart(2)} ${who.padEnd(7)} ${String(from).slice(0, 56).padEnd(56)} -> ${String(to).slice(0, 72)}`);
    console.log(`wrote ${rel} from ${words}: ${events} events (${added >= 0 ? added + ' more' : -added + ' fewer'} than the run), ${changes.length} changes`);
  }
}

module.exports = { editor, writeOut, SRC, ROOT };
if (require.main === module) writeOut(OUT, build(), path.basename(SRT), 'film_fixture', 'video/v2/film/film_fixture.js');
