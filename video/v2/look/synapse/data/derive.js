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
 * Passages (composed tools) live on their own server, so they're counted beside N, as the real app does. */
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
const out = {
  source: { fixture: 'ui/fixtures/demo-run.json', sha1: crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12), events: ev.length,
    approvals: of('approval.resolved').filter(e => e.data.approved).length + ' of ' + of('approval.requested').length },
  code: { dir: 'systems/spokes-and-sprockets', files: files.length, list: files },
  revs,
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
