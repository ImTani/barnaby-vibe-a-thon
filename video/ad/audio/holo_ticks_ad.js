/* The holograms' own build timelines at the ad's spans (as video/v2/audio/holo_ticks.js does for the film): one soft
 * tick per route landing, C3's COMP.timeline -> video/ad/audio/holo_ticks_ad.json, which layout_ad.py reads.
 *
 *   node video/ad/audio/holo_ticks_ad.js          (after layout_ad.py; then layout_ad.py again: the ticks feed no mark)
 *
 * The spans come from video/ad/cues.json -> beats: the hook's build (comps/theo-handover.html) and Any system's Quorum
 * and render box (comps/theo-lisbon-holo.html), whether or not Any system is in the current cut. One headless Chrome,
 * two pages, a few seconds. */
const path = require('path'), url = require('url'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
(async () => {
  const cues = JSON.parse(fs.readFileSync(path.join(ROOT, 'video/ad/cues.json'), 'utf8')), B = cues.beats;
  const thu = B.hook_build, q = B.quorum_build, box = B.box_build;
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files'] });
  const p = await b.newPage(), out = { clock: String(cues.version).slice(0, 6) };
  for (const [c, args] of [['theo-handover', [thu]], ['theo-lisbon-holo', [q, box]]]) {
    await p.goto(url.pathToFileURL(path.join(ROOT, 'video/v2/look/worlds2/comps', c + '.html')).href);
    await p.waitForSelector('body[data-ready="1"]');
    const t = await p.evaluate(a => COMP.timeline(...a), args);
    if (c === 'theo-handover') out.thursday = t; else { out.quorum = t.quorum; out.renderbox = t.renderbox; }
  }
  await b.close();
  fs.writeFileSync(path.join(__dirname, 'holo_ticks_ad.json'), JSON.stringify(out, null, 1));
  for (const k of ['thursday', 'quorum', 'renderbox'])
    console.log(`${k}: ${out[k].secs} s, ${out[k].routes.length} routes landing ${out[k].routes[0].land}-${out[k].routes[out[k].routes.length - 1].land}, extracted ${out[k].extracted}`);
})();
