/* The code Theo's holograms are built from -> theo-code.js (checked in, so the comps need nothing else).
 *
 *   node video/v2/look/worlds2/comps/lib/theo-code-export.js
 *
 * Every line is a real line of the real file, with its real line number; nothing is typed here. What is chosen:
 *   shop     systems/spokes-and-sprockets (the back office as it was on Thursday 19 Nov, before the Build; it is the same
 *            code as the shop repo's commit 638aa8c). The files and their order are the real scan's: Synapse's own log of
 *            the 23-endpoint run (.demo/spokes-and-sprockets/.synapse/discover/sess_78cea914_mwxj3qg7_7052b3.jsonl):
 *            app.py, db.py, then the six routes_*.py (services.py is not read: it holds no routes).
 *   quorum   .demo/montage/quorum, the crew's memory. Synapse read edge/api.py (the 13 routes) and edge/store.py: its
 *            session log names store.py and its surface cache says 590 lines scanned (390 + 200).
 *   comfyui  .demo/montage/comfyui, the render box: server.py alone (1608 lines scanned, 28 routes).
 * For each file: a few lines to skim (a file without routes), or its header comment and, for every route, the
 * decorator, the def and the docstring's first line (Theo's shop, read over his whole line); Quorum's decorators with
 * its own section comments ("# ---- state + live stream ----": the rooms its routes are arranged into) and the render
 * box's decorators alone (both are read faster).
 * A line with a middle dot is never chosen (the film's rule). Indentation is trimmed per file (display only). */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../../../..');
const OUT = path.join(__dirname, 'theo-code.js');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');

function scanOrder(sessionRel) {
  const out = [];
  for (const l of fs.readFileSync(path.join(ROOT, sessionRel), 'utf8').split(/\r?\n/)) {
    if (!l.trim()) continue;
    const e = JSON.parse(l);
    if (e.type === 'file_scanned' && e.path) out.push({ name: e.path.replace(/\\/g, '/'), endpoints: (e.endpoints || []).length });
    if (e.type === 'session_done') out.total = e.endpoints_count;
  }
  return out;
}

/* one file -> { name, total (its line count), rows: [{ n, s, m?, p?, sec? }] } */
function pick(src, name, o) {
  const L = rd(path.join(src, name)), rows = [], seen = new Set();
  const add = (n, extra) => { if (n < 1 || n > L.length || seen.has(n)) return; const s = L[n - 1].replace(/\s+$/, '');
    if (!s.trim() || /[·•]/.test(s)) return; seen.add(n); rows.push(Object.assign({ n, s }, extra || {})); };
  if (o.skim) { for (const [a, b] of o.skim) for (let n = a; n <= b; n++) add(n); }
  else {
    for (let n = 1; n <= L.length && /^\s*#/.test(L[n - 1]); n++) add(n, { h: 1 });              // the header comment
    (o.head || []).forEach(n => add(n, { h: 1 }));
    let sec = null;
    for (let n = 1; n <= L.length; n++) {
      const sm = o.section && L[n - 1].match(o.section);
      if (sm) { sec = { n, name: sm[1].trim() }; continue; }
      const m = L[n - 1].match(o.deco); if (!m) continue;
      if (sec) { add(sec.n, { sec: sec.name }); sec = null; }
      add(n, { m: m[1].toUpperCase(), p: m[m.length - 1] });
      if (o.per.includes('def')) {
        let d = n + 1; while (d <= L.length && /^\s*@/.test(L[d - 1])) d++;                           // stacked decorators
        if (/^\s*(async\s+)?def\s/.test(L[d - 1] || '')) { add(d);
          if (o.per.includes('doc') && /^\s*"""/.test(L[d] || '')) add(d + 1); }
      }
    }
  }
  rows.sort((a, b) => a.n - b.n);
  // trimmed per block (the header, then the rest), so a nested route block doesn't start half way across
  for (const blk of [rows.filter(r => r.h), rows.filter(r => !r.h)]) {
    const ind = Math.min(...blk.map(r => r.s.match(/^ */)[0].length));
    blk.forEach(r => { r.s = r.s.slice(ind); delete r.h; });
  }
  return { name, total: L.length, rows };
}

const SYS = {
  shop: () => {
    const src = 'systems/spokes-and-sprockets', order = scanOrder('.demo/spokes-and-sprockets/.synapse/discover/sess_78cea914_mwxj3qg7_7052b3.jsonl');
    const deco = /^\s*@router\.(get|post|put|patch|delete)\("([^"]+)"/, skim = { 'app.py': [[1, 3], [21, 23]], 'db.py': [[1, 2], [9, 14]] };
    const files = order.map(f => pick(src, f.name, f.endpoints ? { deco, per: ['deco', 'def', 'doc'] } : { skim: skim[f.name] }));
    files.forEach((f, i) => { const n = f.rows.filter(r => r.p).length; if (n !== order[i].endpoints) throw new Error(`${f.name}: ${n} routes, the scan says ${order[i].endpoints}`); });
    if (files.reduce((a, f) => a + f.rows.filter(r => r.p).length, 0) !== order.total) throw new Error('shop: the routes do not add up to the scan');
    return { real: src, scan: 'sess_78cea914_mwxj3qg7_7052b3', files };
  },
  quorum: () => {
    const src = '.demo/montage/quorum', cache = JSON.parse(fs.readFileSync(path.join(ROOT, src, '.synapse/surface_cache.json'), 'utf8'));
    const deco = /^\s*@app\.(get|post|put|patch|delete)\("([^"]+)"/;
    const files = [pick(src, 'edge/api.py', { deco, per: ['deco'], head: [1], section: /^\s*# -+ (.+?) -+\s*$/ }),
      pick(src, 'edge/store.py', { skim: [[1, 1], [9, 12], [17, 19]] })];
    if (files.reduce((a, f) => a + f.total, 0) !== cache.lines_scanned) throw new Error('quorum: ' + files.map(f => f.total) + ' lines, the scan says ' + cache.lines_scanned);
    return { real: src, scan: 'sess_e5558c7b_mwv9sup5_b053f8', files };
  },
  comfyui: () => {
    const src = '.demo/montage/comfyui', deco = /^\s*@routes\.(get|post|put|patch|delete)\((['"])([^'"]+)\2/;
    const f = pick(src, 'server.py', { deco, per: ['deco'], head: [328] });
    return { real: src, scan: 'sess_e5558c7b_mwv9sv3u_fcf00e', files: [f] };
  },
};

const data = {};
for (const k of Object.keys(SYS)) {
  data[k] = SYS[k]();
  console.log(k, data[k].files.map(f => `${f.name} ${f.total} lines, ${f.rows.length} rows, ${f.rows.filter(r => r.p).length} routes`).join('; '));
}
fs.writeFileSync(OUT, `/* GENERATED by theo-code-export.js from the real code (do not edit): the lines Theo's holograms are built from. */\n` +
  `window.THEO_CODE = ${JSON.stringify(data)};\n`);
console.log(OUT);
