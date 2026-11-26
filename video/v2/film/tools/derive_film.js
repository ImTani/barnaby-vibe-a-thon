/* Every figure the film puts on screen, derived from the canonical recorded run, written to data/film-run.js
 * (window.FILM_RUN) and data/film-run.json. Nothing numeric is typed into a scene: s4/s5/s6/s9 and the worlds2
 * comps read these (the comps read look/synapse/data/run.js, which look/synapse/data/derive.js derives the same way).
 *   node video/v2/film/tools/derive_film.js           write the two files
 *   node video/v2/film/tools/derive_film.js --check   exit 1 if they are stale (the fixture or the seed changed)
 * Sources (read only): ui/fixtures/demo-run.json (the 26 Nov run, 16 of 16 approvals) and, for the one price the run
 * doesn't carry, systems/spokes-and-sprockets/seed.py (the part's unit price). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '../../../..');
const FIX = path.join(ROOT, 'ui/fixtures/demo-run.json'), SEED = path.join(ROOT, 'systems/spokes-and-sprockets/seed.py');
const OUT_JS = path.resolve(__dirname, '../data/film-run.js'), OUT_JSON = path.resolve(__dirname, '../data/film-run.json');
const fail = m => { console.error('derive_film: ' + m); process.exit(1); };

const raw = fs.readFileSync(FIX), run = JSON.parse(raw), ev = run.events;
const of = t => ev.filter(e => e.type === t), one = t => { const e = of(t)[0]; if (!e) fail('no ' + t); return e; };
const before = (t, id) => [...ev].reverse().find(e => e.type === t && e.id < id);
const secs = s => s < 1 ? s.toFixed(2) + ' s' : s < 10 ? s.toFixed(1) + ' s' : Math.round(s) + ' s';
const parse = e => { const d = e.data && e.data.data; if (d) return d; try { return JSON.parse(JSON.parse(e.data.preview)[0].text); } catch (x) { return null; } };
const resultOf = callId => { const r = ev.find(e => e.type === 'tool.result' && e.data.id === callId); return r ? parse(r) : null; };

// the survey (scene 2): the cold first build, the connect, the one endpoint kept shut
const first = of('synapse.built')[0], connected = one('system.connected'), sys = run.state_before.systems[0];
const SHUT_WORDS = { 'DELETE /api/jobs/{job_id}': 'deleting a job' };                  // the story's words for the shut one
const denied = sys.denied || [];
if (denied.length !== 1 || !SHUT_WORDS[denied[0]]) fail('expected one endpoint kept shut, got ' + denied.join(', '));
const survey = { discovered: connected.data.discovered, exposed: connected.data.exposed.length, keptShut: denied.length,
  keptShutWhat: SHUT_WORDS[denied[0]], needKey: connected.data.discovered - connected.data.exposed.length - denied.length,
  seconds: first.data.seconds, time: secs(first.data.seconds), cmd: 'synapse ' + one('synapse.run').data.args.slice(0, 3).join(' ') };

// the order (scene 4): the records card's figures and the PO it made
const orderCall = ev.find(e => e.type === 'tool.call' && e.data.tool === 'create_purchase_order'), order = resultOf(orderCall.data.id);
if (!order || !order.ok) fail('no purchase order result');
const seedRow = fs.readFileSync(SEED, 'utf8').split('\n').find(l => l.includes(`"${order.part}"`));
const each = seedRow ? +seedRow.match(/,\s*([\d.]+)\)\s*,?\s*$/)[1] : null;
if (!each) fail('no price for ' + order.part + ' in seed.py');
const money = v => '£' + v.toFixed(2);

// the keys and the passage (scenes 4, 5, 6)
const unlocks = of('growth.unlock.done').map(u => ({ id: u.id, tool: u.data.tool, endpoint: u.data.endpoint, seconds: u.data.seconds, time: secs(u.data.seconds) }));
const compose = one('growth.compose.done');

// the build (scene 6)
const baseline = one('growth.build.baseline').data, tested = one('growth.build.tested').data, explained = one('growth.build.explained').data;
const written = one('growth.build.written').data, done = one('growth.build.done'), merged = one('growth.build.merged').data;
const disc = before('synapse.built', done.id);
if (tested.theirs !== baseline.total) fail(`Theo's checks: baseline ${baseline.total}, tested says ${tested.theirs}`);
if (tested.theirs + tested.new !== tested.total || explained.checks.total !== tested.total) fail('the check counts disagree');
const files = explained.files.map(f => ({ path: f.path, added: f.added, removed: f.removed }));
const wlCall = ev.find(e => e.type === 'tool.call' && e.data.tool === 'workload'), wl = resultOf(wlCall.data.id);
const wlCalls = ev.filter(e => e.type === 'tool.call' && e.data.tool === 'workload'), wlAfter = resultOf(wlCalls[wlCalls.length - 1].data.id);
const rows = r => r.mechanics.map(m => ({ name: m.name, hours: m.workload_hours, capacity: m.weekly_capacity_hours, jobs: m.job_count, over: m.overloaded }));
const ORDER = ['Dev', 'Ravi', 'Priya'];                   // the plan's order, as Theo's notes list them
const byName = list => ORDER.map(n => list.find(m => m.name === n)).filter(Boolean);
const moves = of('approval.requested').filter(e => e.data.kind === 'call' && /^Give a job/.test(e.data.title)).map(e => {
  const job = e.data.facts.find(f => f[0] === 'Job')[1], m = e.data.facts.find(f => f[0] === 'Mechanic')[1].split(' → ');
  return { job: +job.split(',')[0], what: job.split(', ').slice(1).join(', '), from: m[0], to: m[1] };
});

const out = {
  source: { fixture: 'ui/fixtures/demo-run.json', sha1: crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12), events: ev.length,
    approvals: of('approval.resolved').filter(e => e.data.approved).length + ' of ' + of('approval.requested').length },
  survey,
  order: { qty: order.quantity, part: order.part, supplier: order.supplier, po: order.purchase_order_id, each: money(each), total: money(each * order.quantity) },
  unlocks,
  compose: { name: compose.data.name, chain: compose.data.chain, seconds: compose.data.seconds, time: secs(compose.data.seconds) },
  build: {
    endpoint: done.data.endpoints[0], tool: done.data.tools[0], name: explained.name,
    checks: { total: tested.total, theirs: tested.theirs, new: tested.new, result: tested.result, baseline: baseline.result },
    files, added: files.reduce((s, f) => s + f.added, 0), removed: files.reduce((s, f) => s + f.removed, 0),
    written: secs(written.seconds), commit: merged.commit.short,
    discover: { seconds: disc.data.seconds, time: secs(disc.data.seconds), things: disc.data.discovered, open: disc.data.exposed },
  },
  workload: { week: [wl.week_start, wl.week_end], rows: byName(rows(wl)), after: byName(rows(wlAfter)) },
  moves,
};
const js = `/* GENERATED by video/v2/film/tools/derive_film.js from ${out.source.fixture} (${out.source.sha1}). Do not edit:
   re-run it after the run changes (--check says if this is stale). */
window.FILM_RUN = ${JSON.stringify(out, null, 1)};
`;
const json = JSON.stringify(out, null, 1) + '\n';
if (process.argv.includes('--check')) {
  const cur = p => fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : '';
  if (cur(OUT_JS) !== js || cur(OUT_JSON) !== json) fail('film-run.js is stale: run derive_film.js');
  console.log('film-run.js is current');
} else {
  fs.writeFileSync(OUT_JS, js); fs.writeFileSync(OUT_JSON, json);
  const b = out.build;
  console.log(`survey ${survey.discovered} things, ${survey.exposed} open, ${survey.keptShut} kept shut (${survey.keptShutWhat}), ${survey.time}`);
  console.log(`order ${out.order.qty} x ${out.order.part} from ${out.order.supplier}, ${out.order.each} each, ${out.order.total}, PO ${out.order.po}`);
  console.log(`keys ${unlocks.map(u => u.tool + ' ' + u.time).join(', ')}; compose ${out.compose.time}`);
  console.log(`build ${b.checks.total} checks (${b.checks.theirs} + ${b.checks.new}), files ${b.files.map(f => f.path + ' +' + f.added).join(', ')} (+${b.added}), discover ${b.discover.time}, ${b.discover.things} things`);
  console.log(`workload ${out.workload.rows.map(r => `${r.name} ${r.hours}/${r.capacity}`).join(', ')}; moves ${moves.map(m => m.job + ' ' + m.from + '>' + m.to).join(', ')}`);
}
