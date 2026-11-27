/* Derives every figure the title block and the revision table print, and writes them to data/run.js.
 *   node video/v2/look/synapse/data/derive.js           write run.js
 *   node video/v2/look/synapse/data/derive.js --check   exit 1 if run.js is stale (the fixture or Theo's code changed)
 * Sources (nothing else is read, nothing is typed in by hand):
 *   ui/fixtures/demo-run.json        the canonical recorded run: one revision per Synapse rebuild the story shows
 *   systems/spokes-and-sprockets     Theo's code: the files the app is made of (app.py and the local modules it imports)
 * Revisions, in the run's order:
 *   A  the first build (synapse.built, cold: --auto) and the connect (system.connected: the read-only tools exposed)
 *   B  the first growth.unlock.done (scene 4)
 *   C  every other growth.unlock.done before the compose (scene 5: two keys, one row)
 *   D  growth.compose.done (--custom); its chain is checked against the story's three steps
 *   E  growth.build.done and the --discover build that follows the merge
 *   F  every growth.unlock.done after the build (scene 6)
 * "He can use N of M": N is the exposed set (system.connected.exposed, plus each unlock's endpoint, plus each built
 * endpoint), M the things Synapse discovered; both are checked against the synapse.built event of each rebuild.
 * Passages (composed tools) live on their own server, so they're counted beside N, as the real app does.
 * v4, Martin's drawing sheet (worlds2/comps/lib/martin-sheet.js) also reads, all from the same two sources:
 *   revs[].shut, needKey   the dot key's counts (the one endpoint kept shut: state_before.systems[0].denied)
 *   revs[D].steps          the shortcut's steps as the app's card names them (ui/app.js plainTool on the endpoints)
 *   handbacks, composed    scene 5's three texts the long way and Tom's in one step (job, customer, bike, mechanic, text)
 *   order                  scene 4's purchase order (qty, part, supplier, PO number; the price from seed.py)
 *   moves, workload        scene 6's two tickets Dev -> Priya, and each mechanic's week before and after
 *   rail                   each mechanic's open jobs on Monday morning (seed.py), the story's tickets in front
 *   cards                  the asks the plan pins: each approval's own ask, kind line, hint and buttons */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const HERE = __dirname, ROOT = path.resolve(HERE, '../../../../..');
const FIX = path.join(ROOT, 'ui/fixtures/demo-run.json'), CODE = path.join(ROOT, 'systems/spokes-and-sprockets');
const OUT = path.join(HERE, 'run.js');
const fail = m => { console.error('derive: ' + m); process.exit(1); };

const raw = fs.readFileSync(FIX), ev = JSON.parse(raw).events;
const of = t => ev.filter(e => e.type === t);
const after = (t, id) => ev.find(e => e.type === t && e.id > id);
const before = (t, id) => [...ev].reverse().find(e => e.type === t && e.id < id);
const secs = s => s < 1 ? s.toFixed(2) + ' s' : s < 10 ? s.toFixed(1) + ' s' : Math.round(s) + ' s';

// the files Synapse reads: app.py and the local modules it imports, followed through (tests and seed.py aren't the app)
function appFiles() {
  const seen = new Set(), todo = ['app'];
  while (todo.length) {
    const m = todo.pop(), f = path.join(CODE, m + '.py');
    if (seen.has(m) || !fs.existsSync(f)) continue;
    seen.add(m);
    for (const r of fs.readFileSync(f, 'utf8').matchAll(/^\s*(?:import\s+(\w+)|from\s+(\w+)\s+import)/gm)) todo.push(r[1] || r[2]);
  }
  return [...seen].sort().map(m => m + '.py');
}

const firstBuilt = of('synapse.built')[0], connected = of('system.connected')[0];
const unlocks = of('growth.unlock.done'), compose = of('growth.compose.done')[0], build = of('growth.build.done')[0];
if (!firstBuilt || !connected || !compose || !build || unlocks.length < 2) fail('the fixture is missing a step');
const exposed = new Set(connected.data.exposed);
let things = connected.data.discovered, passages = 0;
const revs = [];
// the synapse.built event a step ran (the rebuild just before its done event), checked against our own count
const rebuilt = e => { const b = before('synapse.built', e.id); if (!b) fail('no rebuild before event ' + e.id); return b; };
const verify = (b, r) => {
  if (b.data.exposed !== exposed.size) fail(`rev ${r}: synapse.built #${b.id} exposed ${b.data.exposed}, counted ${exposed.size}`);
  if (b.data.discovered !== things) fail(`rev ${r}: synapse.built #${b.id} discovered ${b.data.discovered}, counted ${things}`);
};
const push = (rev, o) => revs.push(Object.assign({ rev }, o, { open: exposed.size, things, passages }));

// A: the cold first build, then the connect (the read-only tools)
if (firstBuilt.data.discovered !== things) fail('first build and connect disagree on what was discovered');
push('A', { tools: [], seconds: [firstBuilt.data.seconds], time: [secs(firstBuilt.data.seconds)], flag: '--auto',
  events: [firstBuilt.id, connected.id], note: `cold first build #${firstBuilt.id}; read-only rebuild ${connected.data.seconds} s (#${connected.id})` });
const unlockRev = (rev, list) => {
  list.forEach(u => { exposed.add(u.data.endpoint); verify(rebuilt(u), rev); });
  push(rev, { tools: list.map(u => u.data.tool), endpoints: list.map(u => u.data.endpoint), seconds: list.map(u => u.data.seconds),
    time: list.map(u => secs(u.data.seconds)), flag: '--endpoints', events: list.map(u => u.id) });
};
unlockRev('B', [unlocks[0]]);
unlockRev('C', unlocks.filter(u => u.id > unlocks[0].id && u.id < compose.id));
// D: the passage
passages++;
const chain = compose.data.chain.join(' > ');
if (chain !== 'job_detail > notify > update_status') fail('the compose chain is ' + chain);
push('D', { tools: [compose.data.tool], name: compose.data.name, chain: compose.data.chain, server: compose.data.server,
  seconds: [compose.data.seconds], time: [secs(compose.data.seconds)], flag: '--custom', events: [compose.id] });
// E: the new room, found by --discover after the merge
const disc = before('synapse.built', build.id), discRun = before('synapse.run', disc.id);
if (!discRun.data.args.includes('--discover')) fail('the build was not rediscovered with --discover');
build.data.endpoints.forEach(p => exposed.add(p));
things += build.data.endpoints.length;
verify(disc, 'E');
push('E', { tools: build.data.tools, endpoints: build.data.endpoints, seconds: [disc.data.seconds], time: [secs(disc.data.seconds)],
  flag: '--discover', events: [build.id, disc.id], commit: (after('growth.build.merged', 0) || { data: {} }).data.commit });
// F: the keys after the build
unlockRev('F', unlocks.filter(u => u.id > build.id));

const files = appFiles();

/* v4, the drawing sheet (Martin's page): the record's counts, and the pieces scene 5 and 6 draw on the plan. */
// what stays shut (the one deny-listed endpoint): "he can use N of M", N + need-a-key + shut = M
const denied = (JSON.parse(raw).state_before.systems[0] || {}).denied || [];
if (denied.length !== 1) fail('expected one endpoint kept shut, got ' + denied.join(', '));
revs.forEach(r => Object.assign(r, { shut: denied.length, needKey: r.things - r.open - denied.length }));
// Theo's seed: who each job belongs to, the parts' prices (the run doesn't carry them)
const SEED = fs.readFileSync(path.join(CODE, 'seed.py'), 'utf8');
const seedJob = id => { const m = new RegExp(`\\(${id}, "([^"]+)", "(\\w+)", "([^"]+)", ([\\d.]+)`).exec(SEED); if (!m) fail('no job ' + id + ' in seed.py'); return { customer: m[1], mechanic: m[2], work: m[3], hours: +m[4] }; };
const parse = e => { const d = e.data && e.data.data; if (d) return d; try { return JSON.parse(JSON.parse(e.data.preview)[0].text); } catch (x) { return null; } };
const resultOf = callId => { const r = ev.find(e => e.type === 'tool.result' && e.data.id === callId); return r ? parse(r) : null; };
const calls = tool => ev.filter(e => e.type === 'tool.call' && e.data.tool === tool);
const bikeOf = job => { for (const c of calls('job_detail')) { const r = resultOf(c.data.id); if (r && r.job && r.job.job_id === job) return r.job.bike; } return null; };
// the hand-backs (scene 5): three done the long way (a text, then the status), then Tom's in one step
const handbacks = calls('notify').map(c => {
  const job = c.data.input.job_id, s = seedJob(job), st = calls('update_status').find(u => u.data.input.job_id === job && u.id > c.id);
  if (!st || st.data.input.status !== 'ready') fail('job ' + job + ' was texted but not marked ready');
  return { job, customer: s.customer, first: s.customer.split(' ')[0], bike: bikeOf(job), mechanic: s.mechanic, text: c.data.input.message };
});
const tomCall = calls(compose.data.tool)[0], tom = tomCall && resultOf(tomCall.data.id);
if (!tom || !tom.ok) fail('the composed step was never used');
const ts = seedJob(tom.job_id);
const composed = { job: tom.job_id, customer: tom.customer_texted, first: tom.customer_texted.split(' ')[0], bike: tom.bike, mechanic: ts.mechanic, text: tom.message_sent };
if (handbacks.map(h => h.first).join() !== 'Sofia,Kwame,Jana' || composed.first !== 'Tom') fail('the hand-backs are ' + handbacks.map(h => h.first).join() + ' then ' + composed.first);
// the order (scene 4): what the purchase order the run made says, with the seed's price
const po = resultOf(calls('create_purchase_order')[0].data.id);
if (!po || !po.ok) fail('no purchase order result');
const priceRow = SEED.split('\n').find(l => l.includes(`"${po.part}"`)), each = priceRow ? +priceRow.match(/,\s*([\d.]+)\)\s*,?\s*$/)[1] : null;
if (!each) fail('no price for ' + po.part);
const order = { qty: po.quantity, part: po.part, supplier: po.supplier, po: po.purchase_order_id, each: '£' + each.toFixed(2), total: '£' + (each * po.quantity).toFixed(2) };
// the report's result before and after the two moves (scene 6), and the two moves
const wl = calls('workload').map(c => resultOf(c.data.id));
const ORDER3 = ['Dev', 'Ravi', 'Priya'], rowsOf = r => ORDER3.map(n => r.mechanics.find(m => m.name === n)).map(m => ({ name: m.name, hours: m.workload_hours, capacity: m.weekly_capacity_hours, jobs: m.job_count, over: m.overloaded }));
const moves = calls('assign').map(c => { const r = resultOf(c.data.id), s = seedJob(c.data.input.job_id);
  return { job: r.job_id, customer: s.customer, work: s.work, from: r.from_mechanic, to: r.to_mechanic }; });
// the job rail (scene 5): each mechanic's open jobs on Monday morning, from Theo's seed; the story's tickets hang in front
const OPEN = [...SEED.matchAll(/\((\d{4}), "[^"]+", "(\w+)", "[^"]+", [\d.]+, "([^"]+)"/g)].map(m => ({ job: +m[1], mechanic: m[2], status: m[3] }))
  .filter(j => !/^(ready|collected)$/.test(j.status));
const story = handbacks.map(h => h.job).concat([composed.job], moves.map(m => m.job));
const rail = {};
for (const n of ORDER3) rail[n] = OPEN.filter(j => j.mechanic === n).map(j => j.job).sort((x, y) => (story.includes(x) ? story.indexOf(x) : 99) - (story.includes(y) ? story.indexOf(y) : 99));

// the shortcut's steps as the app's card names them (ui/app.js clause + plainTool, from the endpoints' own descriptions)
const EPS = JSON.parse(raw).state_before.systems[0].endpoints;
const clause = d => String(d || '').replace(/\s*\([^)]*\)/g, '').split(/\.\s|\.$|:\s|,\s|;\s|\s(?:including|e\.g\.)\s/)[0].trim();
const plainTool = tool => {
  const ep = EPS.find(e => e.tool === tool); if (!ep) fail('no endpoint for ' + tool);
  let w = clause(ep.description); const either = /^(\w+) or (\w+) (.+)$/.exec(w); if (either) w = `${either[1]} ${either[3]}`;
  w = w.replace(/^One /, 'Look up the ').replace(/^(\w+) an? /, '$1 the ');
  if (ep.read_only && !/^(Look|Find|Search|List|Show)/i.test(w)) w = 'Look up ' + w[0].toLowerCase() + w.slice(1);
  return w[0].toUpperCase() + w.slice(1);
};
revs.find(r => r.rev === 'D').steps = compose.data.chain.map(plainTool);
/* the asks the plan pins (FIX_PLAN rule 20, D3): each approval's own words and buttons as the app's card shows them
   (ui/app.js CATS, askOf, verbLabel): the ask, the kind line, the hint, the buttons, and what a yes keeps. The order's
   ask names the part the purchase order bought (the run's "part 1" is an id, not a name). */
const CATS = { key: ['A new key', 'A new key needs a click, not a spoken yes.'], shortcut: ['A shortcut', 'A new step like this needs a click, not a spoken yes.'],
  order: ['An order to a supplier', ''], build: ['A new piece for the system', 'A change like this needs a click, not a spoken yes.'] };
const appr = of('approval.requested').map(e => e.data), up = s => s[0].toUpperCase() + s.slice(1);
const card = (a, over) => { const c = CATS[a.category]; if (!c) fail('no card kind for ' + a.id);
  return Object.assign({ id: a.id, kind: a.category, ask: a.ask, tier: c[0], detail: a.detail || '', hint: a.voice_ok ? 'Or just say “yes”.' : c[1],
    yes: a.category === 'key' ? up(a.verb) : 'Yes, ' + a.verb, no: 'Not now', opens: a.opens || null, voice: !!a.voice_ok }, over || {}); };
const keyCard = tool => card(appr.find(a => a.kind === 'unlock' && a.technical.includes(`(tool ${tool})`)));
const orderA = appr.find(a => a.category === 'order');
const cards = {
  ordering: keyCard('create_purchase_order'), texting: keyCard('notify'), marking: keyCard('update_status'), assign: keyCard('assign'),
  order: card(orderA, { ask: `Order ${order.qty} × ${order.part}?`, item: `${order.qty} × ${order.part}`, from: order.supplier, total: order.total, each: order.each + ' each' }),
  shortcut: card(appr.find(a => a.kind === 'compose'), { title: compose.data.name }),
};

const out = {
  source: { fixture: 'ui/fixtures/demo-run.json', sha1: crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12), events: ev.length,
    approvals: of('approval.resolved').filter(e => e.data.approved).length + ' of ' + of('approval.requested').length },
  code: { dir: 'systems/spokes-and-sprockets', files: files.length, list: files },
  revs,
  handbacks, composed, order, moves, rail, cards,
  workload: { week: [wl[0].week_start, wl[0].week_end], rows: rowsOf(wl[0]), after: rowsOf(wl[wl.length - 1]) },
};
const js = `/* GENERATED by derive.js. Do not edit: run  node video/v2/look/synapse/data/derive.js  after the run or Theo's code
   changes (--check tells you if this file is stale). Every figure here comes from the fixture's events (ids listed). */
window.SYNAPSE_RUN = ${JSON.stringify(out, null, 1)};
`;
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur.replace(/\r\n/g, '\n') !== js) fail('run.js is stale: run derive.js');
  console.log('run.js is current');
} else {
  fs.writeFileSync(OUT, js);
  for (const r of revs) console.log(r.rev.padEnd(2), (r.tools.join(', ') || '(survey)').padEnd(40), r.time.join(' + ').padEnd(16), r.flag.padEnd(12), `${r.open} of ${r.things}` + (r.passages ? ` + ${r.passages} passage` : ''), ' #' + r.events.join(' #'));
  console.log(`files: ${files.length} (${files.join(' ')})  approvals ${out.source.approvals}  fixture ${out.source.sha1}`);
}
