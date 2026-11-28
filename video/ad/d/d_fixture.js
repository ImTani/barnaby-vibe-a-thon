/* Concept D's fixture: the canonical real run (ui/fixtures/demo-run.json) with D's words in the thread, built with the
 * film's editor (video/v2/film/film_fixture.js) as rough cut 1's is (video/ad/ad_fixture.js). The thread shows only what
 * D says; every card, fact, figure, plan step, receipt, sticker and timestamp of the run stays as recorded (the canon
 * days and times are the capture's clock: video/v2/film/capture_app.js, dPlan). The words are D's clock's
 * (video/ad/d/cues.json -> voice, by speaker and first words; data.d_line is D's line number, 1-29), line for line. A
 * held line of kind "request" (cues.json -> talk) is a bubble, a turn; one of kind "card_answer" is a spoken answer to
 * the pending card, no turn (barnaby/policy.py, Approvals.resolve via voice), so the pinned request stays:
 *   - Thursday 21:47: Theo's two held lines ("Barnaby — this is the shop's system. I wrote it when I was fourteen, so be kind." and "Look after them for
 *     me.", D 1 and 2) are his bubbles, each a turn of its own; Barnaby says nothing aloud that night (the run's
 *     introduction is dropped).
 *   - Monday 08:52: "I fix bikes. I don't do computers." (D 3) is his bubble, a turn with no reply (no greeting);
 *     then the question (4) and the answer (5).
 *   - 08:55: his order (6); "Theo built the system a way to order. I'd need the key. Shall I?" (7); the key (a1) and
 *     the order (a2, named as Martin's plan names it, as the film's and rough cut 1's fixtures do) both by click, as
 *     the run had them; the receipt, order no. 3. The run's other words in that turn are dropped ("Go right ahead." is
 *     said while clicking).
 *   - The hand-backs: Sofia's, Kwame's and Jana's requests (9, 10, 11) with their keys, texts and records, each by
 *     click as the run had them; "That's three bikes handed back..." (12). "Can you?" (13) is said aloud as his
 *     pointer reaches for the shortcut card (D's clock: the card comes up on "Shall I make it one?", ep3_offer_card;
 *     his click lands on HA!, ep3_fuse_click; it is no held line), so it stays off the thread: the run's next turn
 *     (Martin's request for Tom, "Can you?" in the film) is folded into Jana's (its start and her turn's end go; the
 *     shortcut is offered in the reply that asks, as the key is in the order's turn). "Tom's Brompton." (14) opens Tom's
 *     hand-back on the new shortcut (a12, by click). "Tom's been texted, and it's marked ready." is cut (the cafe phone
 *     says it), as are his other words there.
 *   - 16:14: his question (15); "I could write it, if you like." (16); "You can do that?" (17, his bubble); the plan
 *     on a copy (no "With your say-so..."); "Done. It only reads, and all of Theo's checks still pass. Shall I add it?"
 *     (18); "Mm-hmm. Add it." (19) answers the Build card aloud: no turn (a spoken yes on a click-only card is refused
 *     aloud), and "That one needs your click, Martin..." (20) is Barnaby's spoken reply; the click ("Ah... fussy." is
 *     said while clicking); the receipt.
 *   - 16:21, the proof: once the report is in, he asks again, "Go on, then. Who's got too much this week?" (22, his bubble,
 *     a new turn: the request pinned over the hour bars); "Dev's carrying thirty-one hours..." (23) answers it with the
 *     workload result (the hour bars). "Good idea." (24) answers the reassign aloud: no turn (the run's reassign request
 *     folds into his question's turn), and his spoken yes approves the first change it asks for (a15, give job 4471 to
 *     Priya, a write: the run's click becomes his voice, as the film's fixture does for the order); the key (a14) and
 *     the second change (a16) by click, as the run had them; Barnaby's words there are dropped (none are in D).
 *   - Post-credits, later that Monday (16:23): "Barnaby. Order four hundred brake pads." (27, his bubble), "Four
 *     hundred, Martin?" (28) and the order card the toolkit makes for that call: the run's own order card (a2) with
 *     quantity 400, so 400 x Brake pads (Shimano resin, pair) from Madison, 2,600.00 at 6.50 each (a17; its detail is
 *     his words that make the call, as toolkit.asked() gives it). Martin clicks Not now: approval.resolved
 *     {approved: false, via: click}, and the call's result is the gate's refusal as the worker reports it
 *     (tool.result ok false, "The person declined. Don't retry.": toolkit.DECLINED). Nothing after: his reply is not
 *     in D, and the turn ends unseen. "...Just checking." (29) is said while clicking.
 *   - Tuesday 08:35: a new conversation (the capture's split); Priya's held line (25) and "Guilty." (26), nothing more.
 * Lines spoken while clicking stay off the thread: "Go right ahead.", "Can you?", "Ah... fussy.", "...Just checking.".
 * Added events take the time of the real event they follow (or a moment between two); turns and event ids are
 * renumbered; every changed or added event carries data.d_line.
 *
 *   node video/ad/d/d_fixture.js            write video/ad/d/assets/d-run.json, print what changed
 *   node video/ad/d/d_fixture.js --check    fail if d-run.json is not what this script writes */
const fs = require('fs'), path = require('path');
const { editor, writeOut } = require('../../v2/film/film_fixture.js');
const HERE = __dirname;
const CUES = path.join(HERE, 'cues.json');
const OUT = path.join(HERE, 'assets', 'd-run.json');
const fail = m => { console.error('d_fixture: ' + m); process.exit(1); };
const POST_AFTER = 120;                     // s: the post-credits press after the reassign's end (16:21 -> 16:23)
const OVERNIGHT = (24 * 60 + 8 * 60 + 35) * 60 - (16 * 60 + 23) * 60;   // 16:23 Monday to 08:35 Tuesday, in s

function build() {
  const cues = JSON.parse(fs.readFileSync(CUES, 'utf8'));
  if (!/^d\b/.test(String(cues.version))) fail('cues.json is not D\'s clock: ' + String(cues.version).slice(0, 40));
  const LINES = cues.voice.map(v => ({ n: v.line, who: v.who, text: v.text }));
  if (LINES.some(l => l.n == null)) fail('cues.json has a line without its number');
  const norm = s => s.replace(/[—–]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').trim().toLowerCase();
  const line = (who, start) => {
    const hits = LINES.filter(l => l.who === who && norm(l.text).startsWith(norm(start)));
    if (hits.length !== 1) fail(`${hits.length} ${who} lines start "${start}" in video/ad/d/cues.json`);
    return hits[0];
  };
  const X = editor(line, 'd_line', 'd_fixture');
  const { E, after, before, isStart, connected, tDue, tOrder, tSofia, tKwame, tJana, tTom, tBuild, tMove, buildCard, order, tomCard,
    changes, lines, ask, ev, insertAt, turnStart, sayEv, endEv } = X;

  // Thursday 21:47: his two held lines, each his bubble; Barnaby says nothing aloud that night
  lines(connected, [null]);
  insertAt(E.indexOf(connected) + 1, [turnStart(connected.ts, 'Theo', line('Theo', "Barnaby — this is the shop's system."), null, { adopt: true })], 'Theo to Barnaby');
  const thuEnd = after(connected, e => e.type === 'turn.end');
  insertAt(E.indexOf(thuEnd) + 1, [turnStart(thuEnd.ts, 'Theo', line('Theo', 'Look after them for me.')), endEv(thuEnd.ts)], 'Theo, again');

  // Monday 08:52: "I fix bikes. I don't do computers." his bubble, no reply; then the question and the answer
  const g = tDue.ts;
  insertAt(E.indexOf(tDue), [turnStart(g, 'Martin', line('Martin', 'I fix bikes.')), endEv(g)], 'I fix bikes');
  ask(tDue, 'Martin', "Can you tell me what's due tomorrow"); lines(tDue, ['Five bikes due tomorrow']);
  // 08:55-08:56: the offer, the key (a1) by click; the order (a2) its own card, by click (the run's own answers)
  ask(tOrder, 'Martin', 'Alright, order ten from Madison'); lines(tOrder, ['Theo built the system a way to order', null, null, null]);
  const orderYes = after(order, e => e.type === 'approval.resolved' && e.data.id === order.data.id);
  if (orderYes.data.via !== 'click') fail(`the run answered ${order.data.id} by ${orderYes.data.via}, not by click`);
  X.nameOrder();

  // the hand-backs (10:41, 11:58, 13:30 on the capture's clock): their requests, the run's cards and clicks
  ask(tSofia, 'Martin', "Barnaby — Sofia's bike's done."); lines(tSofia, [null, null, null, null]);
  ask(tKwame, 'Martin', "Kwame's."); lines(tKwame, [null, null]);
  ask(tJana, 'Martin', "And Jana's."); lines(tJana, [null, "That's three bikes handed back"]);
  lines(tTom, [null, null, null, null]);                                // "Tom's been texted..." and the rest: cut
  // "Can you?" is said as he clicks the shortcut card: the run's "Can you?" turn folds into Jana's
  const janaEnd = before(tTom, e => e.type === 'turn.end');
  if (E.indexOf(janaEnd) < E.indexOf(tJana)) fail('the run has changed shape: no end to Jana\'s turn');
  const cut = E.indexOf(tTom), was = tTom.data.text;
  E.forEach((e, i) => { if (i > cut && !e.added && e.data && e.data.turn != null) e.data.turn -= 1; });
  E.splice(E.indexOf(tTom), 1); E.splice(E.indexOf(janaEnd), 1);
  changes.push(['-', 'Martin', was, '(the run\'s request for Tom, "Can you?" in the film: in D said aloud as he reaches for the shortcut card, so folded into Jana\'s turn)']);
  const compose = after(tJana, e => e.type === 'approval.requested' && e.data.category === 'shortcut');
  const tomAsk = before(tomCard, e => e.type === 'tool.call');          // his step for Tom: "Tom's Brompton." opens it
  const reloaded = before(tomAsk, e => e.type === 'system.reloaded');
  if (E.indexOf(reloaded) < E.indexOf(compose)) fail('the run has changed shape: no reload after the shortcut');
  insertAt(E.indexOf(reloaded) + 1, [endEv(reloaded.ts)], 'the shortcut\'s turn ends');
  insertAt(E.indexOf(tomAsk), [turnStart(tomAsk.ts, 'Martin', line('Martin', "Tom's Brompton."))], "Tom's Brompton");

  // 16:14-16:16: the question; the offer; "You can do that?"; the plan (no "With your say-so..."); "Done..."; his
  // spoken yes on a card that needs a click, and the reminder; then the workload and "Dev's carrying..."
  ask(tBuild, 'Martin', "Okay, who's got too much on this week?");
  lines(tBuild, ['I could write it', 'Done. It only reads', null, "Dev's carrying"]);
  const first = after(tBuild, e => e.type === 'say'), next = after(first, e => e.type !== 'say');
  const tt = k => +(first.ts + (next.ts - first.ts) * k).toFixed(3);
  insertAt(E.indexOf(first) + 1, [endEv(tt(.3)), turnStart(tt(.4), 'Martin', line('Martin', 'You can do that?'))], 'You can do that?');
  // "Mm-hmm. Add it." answers the Build card aloud: no turn (barnaby/policy.py: a spoken yes on a click-only card is
  // refused aloud and starts nothing), so the request stays; his refusal is Barnaby's spoken reply
  insertAt(E.indexOf(buildCard) + 1, [sayEv(buildCard.ts, line('Barnaby', 'That one needs your click'))], 'the reply to a spoken yes on a card that needs a click');
  changes.push([line('Martin', 'Mm-hmm. Add it.').n, 'Martin', '(a spoken answer to the Build card)', 'no turn: refused aloud, the request stays']);
  // 16:21, the proof: once the report is in he asks again, a new turn (the request pinned over the hour bars), and the
  // workload and "Dev's carrying..." answer it
  const bdone = after(buildCard, e => e.type === 'growth.build.done'), wl = after(bdone, e => e.type === 'tool.call');
  const wlReload = before(wl, e => e.type === 'system.reloaded');
  if (E.indexOf(wlReload) < E.indexOf(bdone)) fail('the run has changed shape: no reload before the workload');
  insertAt(E.indexOf(wlReload) + 1, [endEv(wlReload.ts),
    turnStart(+Math.max(wlReload.ts, wl.ts - .6).toFixed(3), 'Martin', line('Martin', 'Go on, then.'))], 'he asks again');
  // "Good idea." answers the reassign's card aloud: a spoken yes on the first change it asks for (give job 4471 to
  // Priya: a write, which a spoken yes approves), no turn: the run's reassign request folds into his question's turn;
  // the key and the second change by click, as the run had them; Barnaby's words there are dropped (none are in D)
  lines(tMove, [null, null, null, null]);
  {
    const moveEnd = before(tMove, e => e.type === 'turn.end'), idea = line('Martin', 'Good idea.');
    const rec1 = after(tMove, e => e.type === 'approval.requested' && e.data.category === 'record' && e.data.voice_ok);
    const rec1Yes = after(rec1, e => e.type === 'approval.resolved' && e.data.id === rec1.data.id);
    if (E.indexOf(moveEnd) < E.indexOf(wl)) fail('the run has changed shape: no end to the workload\'s turn');
    const cut = E.indexOf(tMove), was = tMove.data.text;
    E.forEach((e, i) => { if (i > cut && !e.added && e.data && e.data.turn != null) e.data.turn -= 1; });
    E.splice(E.indexOf(tMove), 1); E.splice(E.indexOf(moveEnd), 1);
    Object.assign(rec1Yes.data, { via: 'voice', d_line: idea.n });
    changes.push(['-', 'Martin', was, '(folded into his question\'s turn: "Good idea." answers the reassign\'s card)'],
      [idea.n, 'Martin', `${rec1.data.id} (${rec1.data.ask}) answered by ${'click'}`, 'by voice ("Good idea.")']);
  }

  // post-credits, later that Monday: his order for 400, "Four hundred, Martin?", the order card for that call, Not now
  const last = E[E.length - 1];
  if (last.type !== 'turn.end') fail('the run no longer ends on the reassign\'s turn.end');
  const p0 = +(last.ts + POST_AFTER).toFixed(3), call0 = before(order, e => e.type === 'tool.call');
  const q = 400, a2 = order.data, each = +(/£([\d.]+) each/.exec(a2.facts.find(f => f[0] === 'Cost')[1]) || [])[1];
  if (!each || !/^10 × /.test(a2.facts[0][1]) || !/"quantity": 10\b/.test(a2.technical)) fail('the order card is not the run\'s 10 x part at a price each');
  const money = v => '£' + v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const item = a2.facts[0][1].replace(/^10 × /, `${q} × `), ids = E.filter(e => e.type === 'approval.requested').map(e => +e.data.id.slice(1));
  const aid = 'a' + (Math.max(...ids) + 1), callId = 'toolu_d_post_order';
  const four = line('Barnaby', 'Four hundred, Martin?');
  const { film_card, ...card } = a2;
  const asked = ev('approval.requested', +(p0 + .91).toFixed(3), { ...card, id: aid, title: a2.title.replace(/10 × /, `${q} × `), detail: four.text,
    technical: a2.technical.replace(/"quantity": 10\b/, `"quantity": ${q}`), ask: a2.ask.replace(/^Order 10 × /, `Order ${q} × `),
    thing: a2.thing.replace(/^10 × /, `${q} × `), facts: [['Item', item], ['From', a2.facts[1][1]], ['Cost', `${money(q * each)} (${money(each)} each)`]],
    d_card: `the run's order card (${a2.id}) for the same call with quantity ${q}, as toolkit._order_card names it`, d_line: four.n });
  const said = turnStart(p0, 'Martin', line('Martin', 'Barnaby. Order four hundred brake pads.'));
  E.push(said, sayEv(+(p0 + .85).toFixed(3), four),
    ev('tool.call', +(p0 + .9).toFixed(3), { turn: 0, id: callId, system: call0.data.system, tool: call0.data.tool, input: { ...call0.data.input, quantity: q }, tier: call0.data.tier, d_line: four.n }),
    asked,
    ev('approval.resolved', +(p0 + 5.05).toFixed(3), { id: aid, approved: false, via: 'click', d_line: four.n }),
    ev('tool.result', +(p0 + 5.06).toFixed(3), { turn: 0, id: callId, ok: false, preview: "The person declined. Don't retry.", d_line: four.n }),
    endEv(+(p0 + 9).toFixed(3)));
  changes.push([said.data.d_line, 'Martin', '(added: post-credits)', said.data.text], [four.n, 'Barnaby', '(added: post-credits)', four.text],
    ['+', 'card', `${aid}: (added: the toolkit's card for the call)`, `${asked.data.ask} ${asked.data.facts.map(f => f[1]).join(', ')}`],
    ['+', 'Martin', `${aid} (added)`, 'Not now (by click); the call\'s result: the gate\'s refusal']);

  // Tuesday 08:35: Priya's held line, "Guilty.", nothing more
  const tue = +(E[E.length - 1].ts - 9 + OVERNIGHT).toFixed(3);
  E.push(turnStart(tue, 'Priya', line('Priya', "So you're why")), sayEv(+(tue + .85).toFixed(3), line('Barnaby', 'Guilty.')), endEv(+(tue + 2.6).toFixed(3)));
  for (const e of E.slice(-3)) if (e.data.d_line) changes.push([e.data.d_line, e.data.who || 'Barnaby', '(added: Tuesday)', e.data.text]);

  return X.finish('d', { source: 'ui/fixtures/demo-run.json', words: 'video/ad/d/cues.json', script: 'video/ad/d/d_fixture.js',
    note: 'The real run with concept D\'s words in the thread; every card, fact, figure, plan step, receipt, sticker and timestamp is the run\'s, the order card named as Martin\'s plan does (video/v2/look/synapse/data/run.js). "Can you?" is said as he clicks, so the run\'s "Can you?" turn is folded into Jana\'s. Added after the run: the post-credits order for 400 (the run\'s order card for that quantity, declined by click; the result is the gate\'s refusal) and Tuesday\'s first line. data.d_line is D\'s line number.' });
}

writeOut(OUT, build(), 'video/ad/d/cues.json', 'd_fixture', 'video/ad/d/d_fixture.js');
