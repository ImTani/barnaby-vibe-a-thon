/* Where Synapse's pen touches the paper in each rule-19 landing, measured on Martin's sheet itself (C4's comp), for the
 * pen's sound -> video/v2/audio/pen_strokes.json, which layout.py reads into cues.json -> writing -> pen_down and the
 * `pen` cues.
 *
 *   node video/v2/audio/pen_strokes.js        (then layout.py)
 *
 * The comp plays a hand's moves inside each landing part (the scenes drive pen, cloud, note and file 0..1, linear in
 * time). Its pen is drawn with a shadow whenever it is in the air (drawPen: lift > 0), so rendering each part at fine
 * steps and reading the pen tells the strokes apart from the flights: the cloud scallop by scallop (and the hop between
 * two clouds), the leader, the mark, every word (the pen lifts a hair at each word space), the signature. Runs are
 * kept as fractions of their part, with the part's natural duration (COMP.natural()) beside them, so layout.py can
 * check the clock still sizes the parts to it. Also measured: whether the pen is down while the shortcut's loop is
 * pulled taut and while "Hand back a bike" is lettered (scene 5). One headless Chrome, one page, under a minute. */
const path = require('path'), url = require('url'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files'] });
  const p = await b.newPage();
  await p.goto(url.pathToFileURL(path.join(ROOT, 'video/v2/look/worlds2/comps/martin-sheet.html')).href);
  await p.waitForFunction(() => window.COMP && document.fonts.status === 'loaded');
  await new Promise(r => setTimeout(r, 400));
  const out = await p.evaluate(() => {
    const PR = COMP.presets, NAT = COMP.natural(), res = { natural: NAT, rows: {}, compose: {} };
    const down = () => { const g = document.querySelector('#pen > g'); return g ? (document.querySelector('#pen path.shadow') ? 0 : 1) : -1; };
    const runs = v => { const n = v.length - 1, o = []; let s = null;
      v.forEach((x, i) => { if (x === 1 && s === null) s = i; if (x !== 1 && s !== null) { o.push([+(s / n).toFixed(4), +((i - 1) / n).toFixed(4)]); s = null; } });
      if (s !== null) o.push([+(s / n).toFixed(4), 1]); return o; };
    for (const row of [1, 2, 3, 4, 5]) {
      const base = Object.values(PR).find(s => s.landing && s.landing.row === row && !s.landing.band && s.landing.note != null) ||
                   Object.values(PR).find(s => s.landing && s.landing.row === row && !s.landing.band);
      if (!base) continue;
      const scan = (part, N) => { const v = [];
        for (let i = 0; i <= N; i++) {
          const L = Object.assign({}, base.landing, { row, pen: 1, cloud: part === 'cloud' ? i / N : 1, note: part === 'note' ? i / N : 0, file: 0 });
          COMP.render(Object.assign({}, base, { landing: L })); v.push(down());
        }
        return runs(v); };
      res.rows[row] = { preset: Object.keys(PR).find(k => PR[k] === base), cloud: scan('cloud', 400), note: scan('note', 1200) };
    }
    // scene 5: the pen along the passage as the loop pulls taut, and over the lettering
    const b3 = PR.tautDone || Object.values(PR).find(s => s.landing && s.landing.row === 3);
    if (b3) for (const key of ['taut', 'lettering']) { const v = [];
      for (let i = 0; i <= 200; i++) {
        const st = Object.assign({}, b3, { landing: { row: 3, pen: 1, cloud: 0, note: 0, file: 0 }, taut: key === 'taut' ? i / 200 : 1, lettering: key === 'lettering' ? i / 200 : 0 });
        COMP.render(st); v.push(down());
      }
      res.compose[key] = runs(v); }
    return res;
  });
  fs.writeFileSync(path.join(__dirname, 'pen_strokes.json'), JSON.stringify(out, null, 1));
  for (const [row, r] of Object.entries(out.rows))
    console.log(`row ${row} (${r.preset}): cloud ${r.cloud.length} strokes, note ${r.note.length} strokes; natural cloud ${out.natural[row].cloud} s, note ${out.natural[row].note} s`);
  console.log('compose: taut', JSON.stringify(out.compose.taut), 'lettering', JSON.stringify(out.compose.lettering));
  await b.close();
})();
