/* The ad's fixture: the canonical real run (ui/fixtures/demo-run.json) with the ad's words in the thread, as the film's
 * fixture does for the film (video/v2/film/film_fixture.js, whose editor this uses). The thread shows what the ad says
 * and nothing else (AD_PHASE_B: "Barnaby's words appear in the thread only as the voice says them; the thread shows
 * only what the ad says"); every card, fact, figure, plan step, receipt, sticker and timestamp of the run stays as
 * recorded. The words are the ad's clock's (video/ad/cues.json -> voice, by speaker and first words; data.ad_line is
 * the ad's line number):
 *   - Thursday: Theo's held line ("I wrote it when I was fourteen...", line 1) is his bubble; Barnaby says nothing
 *     aloud on Thursday in the ad, so the run's introduction is dropped ("It's Theo." and "Noted." are not in the ad).
 *   - Monday: "Barnaby, is it?" (line 3; "Right." is to himself) and the new greeting, "Good morning, Martin. Leave the
 *     computer to me." (line 4); the question (5) and the answer (6).
 *   - Unlock: his request (7); the new offer, "Theo built the system a way to order. I'd need the key. Shall I?" (8);
 *     two cards, two approvals, both by click as the run had them: the key (a1, "Give him the key", clicked on "Go
 *     right ahead.") and then the real order card (a2: "Order 10 × Brake pads (Shimano resin, pair)?", From Madison,
 *     £65.00 (£6.50 each), named as Martin's plan does, as the film's fixture), answered with a silent click on
 *     Order them; its receipt, order no. 3. The run's other words in that turn (lines 16 and 17, the confirmations)
 *     are dropped.
 *   - Compose (on Martin's plan in the ad): the hand-backs' requests (12, 13, 14, "Can you?" 16, "Tom's Brompton." 18),
 *     "That's three bikes handed back..." (15) and "Tom's been texted, and it's marked ready." (19); "I'll need to text
 *     her..." and "Give me a moment." are cut.
 *   - Build: "Okay, who's got too much on this week?" (20); line 29 is cut (Theo's coming-soon page says it), so his
 *     first words are "I could write it, if you like." (22), then "With your say-so..." (23, no "You can do that?");
 *     "Done. It only reads, and all of Theo's checks still pass. Shall I add it?" (24, as trimmed); "Mm-hmm. Add it."
 *     (25, a spoken yes on a card that needs a click) and "That one needs your click, Martin..." (26).
 *   - The ad ends on Monday at the Workload tab: "Dev's carrying..." is cut, and the run from the reassign on (the
 *     reassign's turn, its key and records) is not in it; Priya's Tuesday is not added.
 * Lines spoken while clicking stay off the thread: "Go right ahead.", "Ah… fussy.".
 *
 *   node video/ad/ad_fixture.js            write video/ad/assets/ad-run.json, print what changed
 *   node video/ad/ad_fixture.js --check    fail if ad-run.json is not what this script writes */
const fs = require('fs'), path = require('path');
const { editor, writeOut, ROOT } = require('../v2/film/film_fixture.js');
const HERE = __dirname;
const CUES = path.join(HERE, 'cues.json');
const OUT = path.join(HERE, 'assets', 'ad-run.json');
const fail = m => { console.error('ad_fixture: ' + m); process.exit(1); };

function build() {
  const cues = JSON.parse(fs.readFileSync(CUES, 'utf8'));
  const LINES = cues.voice.map(v => ({ n: v.ad_line, who: v.who, text: v.text }));
  if (LINES.some(l => l.n == null)) fail('cues.json has a line without its ad_line');
  const norm = s => s.replace(/[—–]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').trim().toLowerCase();
  const line = (who, start) => {
    const hits = LINES.filter(l => l.who === who && norm(l.text).startsWith(norm(start)));
    if (hits.length !== 1) fail(`${hits.length} ${who} lines start "${start}" in video/ad/cues.json`);
    return hits[0];
  };
  const X = editor(line, 'ad_line', 'ad_fixture');
  const { E, after, before, connected, tDue, tOrder, tSofia, tKwame, tJana, tTom, tBuild, tMove, buildCard, order, tomCard, changes,
    lines, ask, insertAt, turnStart, sayEv } = X;

  // Thursday: his held line is his bubble, before Barnaby's first look; Barnaby says nothing aloud that night
  lines(connected, [null]);
  insertAt(E.indexOf(connected) + 1, [turnStart(connected.ts, 'Theo', line('Theo', 'I wrote it when I was fourteen'), null, { adopt: true })], 'Theo to Barnaby');

  // Monday 08:52: the greeting as a turn of its own ("Right." is to himself, as he presses)
  const g = tDue.ts;
  insertAt(E.indexOf(tDue), [
    turnStart(g, 'Martin', line('Martin', 'Right. Barnaby, is it?'), s => s.replace(/^Right\.\s*/, '')),
    sayEv(g, line('Barnaby', 'Good morning, Martin.')),
    X.endEv(g),
  ], 'the greeting');
  ask(tDue, 'Martin', "Can you tell me what's due tomorrow"); lines(tDue, ['Five bikes due tomorrow']);
  // 08:55-08:56: the offer, the key (a1) by click; the order (a2) its own card, by click (the run's own answers)
  ask(tOrder, 'Martin', 'Alright, order ten from Madison'); lines(tOrder, ['Theo built the system a way to order', null, null, null]);
  const orderYes = after(order, e => e.type === 'approval.resolved' && e.data.id === order.data.id);
  if (orderYes.data.via !== 'click') fail(`the run answered ${order.data.id} by ${orderYes.data.via}, not by click`);
  X.nameOrder();
  // 14:20: the hand-backs (on his plan in the ad)
  ask(tSofia, 'Martin', "Barnaby — Sofia's bike's done."); lines(tSofia, [null, null, null, null]);
  ask(tKwame, 'Martin', "Kwame's."); lines(tKwame, [null, null]);
  ask(tJana, 'Martin', "And Jana's."); lines(tJana, [null, "That's three bikes handed back"]);
  ask(tTom, 'Martin', 'Can you?'); lines(tTom, [null, null, null, "Tom's been texted"]);
  const tomAsk = before(tomCard, e => e.type === 'tool.call');          // his step for Tom: "Tom's Brompton." opens it
  insertAt(E.indexOf(tomAsk), [turnStart(tomAsk.ts, 'Martin', line('Martin', "Tom's Brompton."))], "Tom's Brompton");
  // 16:14-16:16: the question; the offer (line 29 cut, no "You can do that?"); the build; "Done..." as trimmed; his
  // spoken yes on a card that needs a click, and the reminder
  ask(tBuild, 'Martin', "Okay, who's got too much on this week?");
  lines(tBuild, ['I could write it', 'Done. It only reads', null, null]);
  const first = after(tBuild, e => e.type === 'say'), next = after(first, e => e.type !== 'say');
  insertAt(E.indexOf(first) + 1, [sayEv(+(first.ts + (next.ts - first.ts) * .8).toFixed(3), line('Barnaby', 'With your say-so.'))], 'the offer');
  insertAt(E.indexOf(buildCard) + 1, [
    turnStart(buildCard.ts, 'Martin', line('Martin', 'Mm-hmm. Add it.')),
    sayEv(buildCard.ts, line('Barnaby', 'That one needs your click')),
  ], 'a spoken yes on a card that needs a click');
  // the ad ends at the Workload tab: the run from the reassign on is not in it
  const cut = E.length - E.indexOf(tMove);
  changes.push(['-', 'run', `${cut} events from "${tMove.data.text.slice(0, 40)}" on`, '(cut: the ad ends at the Workload tab)']);
  E.splice(E.indexOf(tMove));

  return X.finish('ad', { source: 'ui/fixtures/demo-run.json', words: 'video/ad/cues.json', script: 'video/ad/ad_fixture.js',
    note: 'The real run with the ad\'s words in the thread; every card, fact, figure, plan step, receipt, sticker and timestamp is the run\'s, the order card named as Martin\'s plan does (video/v2/look/synapse/data/run.js). The run ends after the Build (the ad cuts the reassign). data.ad_line is the ad\'s line number.' });
}

writeOut(OUT, build(), 'video/ad/cues.json', 'ad_fixture', 'video/ad/ad_fixture.js');
