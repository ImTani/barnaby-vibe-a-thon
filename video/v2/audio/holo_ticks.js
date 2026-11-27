/* The holograms' own build timelines at the clock's spans, for the sound (one soft tick per route landing, C3's
 * COMP.timeline) -> video/v2/audio/holo_ticks.json, which layout.py reads into the build cues (ticks_at, files_at).
 *
 *   node video/v2/audio/holo_ticks.js          (after layout.py; then layout.py again: the ticks feed no mark)
 *
 * The spans come from video/v2/cues.json: Thursday holo_build -> holo_built (comps/theo-handover.html), Lisbon
 * lis_build -> lis_built and renderbox_build -> renderbox_built (comps/theo-lisbon-holo.html). The schedule is not a
 * linear stretch (its dwell and skim keep their length), so each span is asked of the comp itself. One headless
 * Chrome, two pages, a few seconds. */
const path = require('path'), url = require('url'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
(async () => {
  const cues = JSON.parse(fs.readFileSync(path.join(ROOT, 'video/v2/cues.json'), 'utf8')), M = cues.marks;
  const span = (a, b) => +(M[b] - M[a]).toFixed(3);
  const thu = span('holo_build', 'holo_built'), q = span('lis_build', 'lis_built'), box = span('renderbox_build', 'renderbox_built');
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files'] });
  const p = await b.newPage(), out = { clock: String(cues.version).slice(0, 3) };
  for (const [c, args] of [['theo-handover', [thu]], ['theo-lisbon-holo', [q, box]]]) {
    await p.goto(url.pathToFileURL(path.join(ROOT, 'video/v2/look/worlds2/comps', c + '.html')).href);
    await p.waitForSelector('body[data-ready="1"]');
    const t = await p.evaluate(a => COMP.timeline(...a), args);
    if (c === 'theo-handover') out.thursday = t; else { out.quorum = t.quorum; out.renderbox = t.renderbox; }
  }
  await b.close();
  fs.writeFileSync(path.join(__dirname, 'holo_ticks.json'), JSON.stringify(out, null, 1));
  for (const k of ['thursday', 'quorum', 'renderbox'])
    console.log(`${k}: ${out[k].secs} s, ${out[k].routes.length} routes landing ${out[k].routes[0].land}-${out[k].routes[out[k].routes.length - 1].land}, extracted ${out[k].extracted}`);
})();
