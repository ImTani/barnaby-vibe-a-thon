/* The film's fixture: the canonical real run (ui/fixtures/demo-run.json) with the film's words in the thread.
 * The film's disclosure says "the app screens and cards are the real app's; the words are the film's", so only the
 * visible thread text changes: Martin's requests become his spoken lines (marked via: 'voice', as transcripts) and
 * Barnaby's say lines become his film lines at the same beats. Every card, fact, figure, plan step, receipt, sticker
 * and timestamp of the real run stays as recorded. Where the film has a line the run had no event for, one is added
 * the way the real app would show it:
 *   R2   Martin's "Right. Barnaby, is it?" and "Good morning, Martin." are a turn of their own before his question;
 *   R9   "I could write it, if you like." closes the question's turn, and "You can do that?" opens the turn the
 *        build runs in ("With your say-so…");
 *   R10  "That one needs your click, Martin…" is the say the server makes when a spoken yes meets a card that needs a
 *        click (barnaby/policy.py), between the Build card and the click. Martin's "Mm-hmm. Add it." is that spoken
 *        yes, so it is not a bubble.
 * Added events take the time of the real event they follow (or a moment between two), turns and event ids are
 * renumbered, and every changed or added event carries data.film_line (its number in barnaby_v3.en.srt).
 * Lines the film speaks where the app keeps no words (a click, a spoken yes) stay off the thread: "Go right ahead.",
 * "Yes.", "Mm-hmm. Add it.", "Ah… fussy.". The run's own lines where the film has none are kept as recorded.
 *
 *   node video/v2/film/film_fixture.js            write video/v2/film/assets/film-run.json, print what changed
 *   node video/v2/film/film_fixture.js --check    fail if film-run.json is not what this script writes
 * The film's text comes from barnaby_v3.en.srt by caption number and must match video/v2/cues.json word for word. */
const fs = require('fs'), path = require('path');
const HERE = __dirname, ROOT = path.resolve(HERE, '../..', '..');
const SRC = path.join(ROOT, 'ui/fixtures/demo-run.json');
const SRT = path.join(HERE, 'barnaby_v3.en.srt');
const CUES = path.join(ROOT, 'video/v2/cues.json');
const OUT = path.join(HERE, 'assets/film-run.json');
const fail = m => { console.error('film_fixture: ' + m); process.exit(1); };

// the film's lines, by caption number: {who, text}, checked against cues.json
function filmLines() {
  const blocks = fs.readFileSync(SRT, 'utf8').replace(/\r/g, '').trim().split(/\n\n+/);
  const lines = {};
  for (const b of blocks) {
    const [n, , ...txt] = b.split('\n');
    const m = /^([A-Z]+): ([\s\S]*)$/.exec(txt.join(' '));
    if (m) lines[+n] = { who: m[1][0] + m[1].slice(1).toLowerCase(), text: m[2].trim() };
  }
  const voice = JSON.parse(fs.readFileSync(CUES, 'utf8')).voice;
  for (const [n, l] of Object.entries(lines)) {
    if (!voice.some(v => v.who === l.who && v.text === l.text)) fail(`caption ${n} (${l.who}: "${l.text}") is not a line in cues.json`);
  }
  return lines;
}

function build() {
  const L = filmLines();
  const line = (n, who) => { const l = L[n]; if (!l) fail(`no caption ${n}`); if (l.who !== who) fail(`caption ${n} is ${l.who}'s, not ${who}'s`); return l.text; };
  const run = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const E = run.events.map(e => JSON.parse(JSON.stringify(e)));
  const at = (pred, from = 0) => { for (let i = from; i < E.length; i++) if (pred(E[i])) return E[i]; fail('the run has changed shape: ' + pred); };
  const after = (ev, pred) => at(pred, E.indexOf(ev) + 1);
  const before = (ev, pred) => { for (let i = E.indexOf(ev) - 1; i >= 0; i--) if (pred(E[i])) return E[i]; fail('the run has changed shape: ' + pred); };
  const isStart = e => e.type === 'turn.start';
  // the turns, found by what happens in them
  const connected = at(e => e.type === 'system.connected');
  const t1end = after(connected, e => e.type === 'turn.end');
  const tDue = after(t1end, isStart);                                   // "which repairs are due tomorrow"
  const tOrder = after(tDue, isStart);                                  // the brake pads
  const b0 = at(e => e.type === 'growth.build.started');
  const tBuild = before(b0, isStart);                                   // "who's overloaded"
  const tMove = after(b0, isStart);                                     // the wheel builds to Priya
  const buildCard = after(tBuild, e => e.type === 'approval.requested' && e.data.category === 'build');
  // the distinct say lines of a turn (a say recorded twice, before and after the turn's result, is one line)
  const saysOf = t => {
    const out = [];
    for (let i = E.indexOf(t) + 1; i < E.length && !isStart(E[i]); i++) if (E[i].type === 'say' && !out.includes(E[i].data.text)) out.push(E[i].data.text);
    return out;
  };
  const changes = [];
  const say = (t, ordinal, n) => {                                     // the turn's nth distinct line becomes caption n
    const texts = saysOf(t), from = texts[ordinal];
    if (from == null) fail(`turn "${t.data.text}" has no line ${ordinal + 1}`);
    const to = line(n, 'Barnaby');
    for (let i = E.indexOf(t) + 1; i < E.length && !(isStart(E[i]) && E[i] !== t); i++) {
      if (E[i].type === 'say' && E[i].data.text === from) { E[i].data.text = to; E[i].data.film_line = n; }
    }
    changes.push([n, 'Barnaby', from, to]);
  };
  const ask = (t, n) => { changes.push([n, 'Martin', t.data.text, line(n, 'Martin')]); Object.assign(t.data, { text: line(n, 'Martin'), via: 'voice', film_line: n }); };
  const ev = (type, ts, data) => ({ type, data, ts, added: true });
  const insert = (where, evs, what) => { E.splice(E.indexOf(where) + 1, 0, ...evs); changes.push(...evs.filter(e => e.data.film_line).map(e => [e.data.film_line, e.type === 'say' ? 'Barnaby' : 'Martin', `(added: ${what})`, e.data.text])); };

  // R2: the greeting as a turn of its own, then his question and the answer
  const g = tDue.ts;
  insert(t1end, [
    ev('turn.start', g, { turn: 0, text: line(10, 'Martin'), via: 'voice', film_line: 10 }),
    ev('say', g, { turn: 0, text: line(11, 'Barnaby'), final: true, film_line: 11 }),
    ev('turn.end', g, { turn: 0 }),
  ], 'the greeting');
  ask(tDue, 12); say(tDue, 0, 13);
  // R3: the order; "I can order parts now." and the order's receipt line are the run's own
  ask(tOrder, 14); say(tOrder, 0, 15); say(tOrder, 2, 17);
  // R9-R11: the question, the offer, "You can do that?", the build; the explanation, the click reminder, Dev's hours
  const texts8 = saysOf(tBuild);
  if (texts8.length !== 4) fail(`the build turn has ${texts8.length} lines, expected 4`);
  ask(tBuild, 29); say(tBuild, 0, 30); say(tBuild, 1, 34); say(tBuild, 3, 38);
  const first = after(tBuild, e => e.type === 'say'), next = after(first, e => e.type !== 'say');
  const t = k => +(first.ts + (next.ts - first.ts) * k).toFixed(3);   // moments between his first line and the build
  insert(first, [
    ev('say', t(.2), { turn: 0, text: line(31, 'Barnaby'), final: true, film_line: 31 }),
    ev('turn.end', t(.3), { turn: 0 }),
    ev('turn.start', t(.4), { turn: 0, text: line(32, 'Martin'), via: 'voice', film_line: 32 }),
    ev('say', t(.8), { turn: 0, text: line(33, 'Barnaby'), final: true, film_line: 33 }),
  ], 'the offer');
  insert(buildCard, [ev('say', buildCard.ts, { text: line(36, 'Barnaby'), final: true, film_line: 36 })], 'a spoken yes on a card that needs a click');
  ask(tMove, 39);

  // turns and ids renumbered in order: a run's turn moves up by the turns added before it; an added event is in the
  // turn it sits in (an added turn.start opens the next number)
  let shift = 0, cur = 0;
  E.forEach((e, i) => {
    if (e.added) { if (isStart(e)) { shift++; cur++; } if ('turn' in e.data) e.data.turn = cur; delete e.added; }
    else if (e.data && e.data.turn != null) { e.data.turn += shift; cur = e.data.turn; }
    e.id = i + 1;
  });
  const outRun = { ...run, film: { source: 'ui/fixtures/demo-run.json', words: 'video/v2/film/barnaby_v3.en.srt', script: 'video/v2/film/film_fixture.js',
    note: 'The real run with the film\'s words in the thread; every card, fact, figure, plan step, receipt, sticker and timestamp is the run\'s. data.film_line is the caption number.' }, events: E };
  const ascii = JSON.stringify(outRun, null, 1).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));   // as the source is written
  return { json: ascii + '\n', changes, events: E.length, added: E.length - run.events.length };
}

const { json, changes, events, added } = build();
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== json) fail('assets/film-run.json is stale: run node video/v2/film/film_fixture.js');
  console.log('film-run.json is current');
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, json);
  for (const [n, who, from, to] of changes) console.log(`${String(n).padStart(2)} ${who.padEnd(7)} ${from.slice(0, 60).padEnd(60)} -> ${to.slice(0, 70)}`);
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${events} events (${added} added), ${changes.length} lines from the film`);
}
