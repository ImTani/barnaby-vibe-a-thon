/* The stepped-motion scan of RENDERED frames (node only; render.js steps): finds every stretch where something on
 * screen moves but changes only on some film frames (a picture held for 2+ frames, then a jump: a time-stretched
 * Blender sequence, a capture with held or late frames, a page animating in steps). It reads what the viewer sees, so
 * it also catches what the static lint can't (an over-hook, a page's own timers, the frames themselves).
 *
 *   const { scan } = require('./lib/steps.js');
 *   const runs = await scan({ frames: 'out/frames/%05d.jpg', f0: 0, f1: 7597 })   // or { video: 'out/x.mp4', t0, t1 }
 *   -> [{ t0, t1, f0, f1, period, fps, holds, changes, blocks, box: [x, y, w, h] (1920x1080 px), peak }]
 *
 * How: every frame is read at 320x180 grey (ffmpeg, area scale) and cut into 10 px blocks (60 px of the film); each
 * block's mean absolute change from the frame before is its activity. In a block, a HOLD frame is one with no change
 * (below the block's own floor: the room's grain and the operator's hand stay under it) sandwiched between two real
 * changes within 5 frames; a run is a stretch of changes (no gap over 8 frames, no smooth stretch of 4 changes on
 * consecutive frames) with at least two such holds, and at least a quarter
 * of its frames held (N = 2 holds half, N = 3 two thirds, a late frame every third a third). Smooth
 * motion (a camera move, the pointer, a per-frame scroll) changes on every frame and never shows up; a cut is one
 * change; a pen that pauses now and then is not a step either (a run holds at least a quarter of its frames). Runs
 * of neighbouring blocks that overlap in time are merged; a run needs 2 blocks (or one with 4 holds), and the merged
 * region's own activity must step too (a thin line crossing flat blocks in a smooth move steps block by block, not as
 * a region).
 * Typing shows up too (a letter every few frames is a step by nature): the static lint tells typing from motion. */
'use strict';
const { spawn } = require('child_process');

const GW = 320, GH = 180, B = 10, BX = GW / B, BY = GH / B, NB = BX * BY, FS = GW * GH;

/** The activity of every block for every frame: Float32Array per frame (frame 0 = all zero). */
function activity(o) {
  const args = ['-hide_banner', '-loglevel', 'error'];
  if (o.video) { if (o.t0 != null) args.push('-ss', String(o.t0)); args.push('-i', o.video); if (o.t1 != null) args.push('-t', String(o.t1 - (o.t0 || 0))); }
  else { args.push('-framerate', String(o.fps || 24), '-start_number', String(o.f0 || 0), '-i', o.frames); if (o.f1 != null) args.push('-frames:v', String(o.f1 - (o.f0 || 0))); }
  args.push('-vf', `scale=${GW}:${GH}:flags=area,format=gray`, '-f', 'rawvideo', '-');
  return new Promise((res, rej) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = []; let prev = null, cur = Buffer.alloc(FS), fill = 0, err = '';
    const frame = () => {
      const d = new Float32Array(NB);
      if (prev) {
        for (let y = 0; y < GH; y++) { const row = y * GW, br = ((y / B) | 0) * BX; for (let x = 0; x < GW; x++) { const v = cur[row + x] - prev[row + x]; d[br + ((x / B) | 0)] += v < 0 ? -v : v; } }
        for (let k = 0; k < NB; k++) d[k] /= B * B;
      }
      out.push(d); const t = prev || Buffer.alloc(FS); prev = cur; cur = t; fill = 0;
    };
    p.stdout.on('data', ch => { let i = 0; while (i < ch.length) { const n = Math.min(FS - fill, ch.length - i); ch.copy(cur, fill, i, i + n); fill += n; i += n; if (fill === FS) frame(); } });
    p.stderr.on('data', c => { err += c; });
    p.on('close', code => (code === 0 ? res(out) : rej(new Error('ffmpeg: ' + err.slice(0, 500)))));
  });
}

/** One block's runs over its activity series a[0..n). */
function blockRuns(a, o = {}) {
  const n = a.length, W = 24, runs = [];
  const floor = new Float32Array(n), tmp = [];
  for (let j = 0; j < n; j += 4) {                  // the 25th percentile over +-24 frames: the block's grain and hand
    tmp.length = 0; for (let k = Math.max(1, j - W); k < Math.min(n, j + W + 1); k++) tmp.push(a[k]);
    tmp.sort((x, y) => x - y); const v = tmp.length ? tmp[(tmp.length * .25) | 0] : 0;
    for (let q = j; q < Math.min(n, j + 4); q++) floor[q] = v;
  }
  const C = j => a[j] >= Math.max(o.change || .9, 3 * floor[j]);            // a real change
  const Hd = j => a[j] <= Math.max(o.hold || .15, 1.3 * floor[j]);          // no change
  const cs = []; for (let j = 1; j < n; j++) if (C(j)) cs.push(j);
  // the rule of lint.js runsOfChanges (keep the two alike): a gap over 8 frames ends a run, so does smooth motion (4
  // changes on consecutive frames); holds are the frames between two changes at most 5 apart that show no change
  let cur = [];
  const flush = () => {
    if (cur.length >= 3) {
      let holds = 0; const gaps = [];
      for (let i = 1; i < cur.length; i++) {
        const g = cur[i] - cur[i - 1]; gaps.push(g);
        if (g > 1 && g <= 5) { let all = true; for (let q = cur[i - 1] + 1; q < cur[i]; q++) if (!Hd(q)) all = false; if (all) holds += g - 1; }
      }
      const f0 = cur[0], f1 = cur[cur.length - 1];
      if (holds >= 2 && holds / (f1 - f0 + 1) >= (o.holdFrac || .25)) {
        let peak = 0; for (let k = f0; k <= f1; k++) if (a[k] > peak) peak = a[k];
        runs.push({ f0, f1, holds, changes: cur.length, gaps, peak });
      }
    }
    cur = [];
  };
  for (const c of cs) {
    if (cur.length && c - cur[cur.length - 1] > 8) flush();
    cur.push(c);
    const L = cur.length;
    if (L >= 4 && cur[L - 1] - cur[L - 4] === 3) { const tail = cur.slice(L - 3); cur = cur.slice(0, L - 3); flush(); cur = tail; }
  }
  flush();
  return runs;
}

/** The scan: merged runs over the frames or the video. o.fps (24), o.f0 (the first frame's index, for times). */
async function scan(o) {
  const fps = o.fps || 24, A = await activity(o), n = A.length, base = o.video ? Math.round((o.t0 || 0) * fps) : (o.f0 || 0);
  const all = [];
  const series = new Float32Array(n);
  for (let k = 0; k < NB; k++) {
    for (let j = 0; j < n; j++) series[j] = A[j][k];
    for (const r of blockRuns(series, o)) all.push(Object.assign(r, { k }));
  }
  all.sort((p, q) => p.f0 - q.f0);
  const merged = [];
  for (const r of all) {
    const m = merged.find(x => r.f0 <= x.f1 + 6 && r.f1 >= x.f0 - 6);
    if (m) { m.f0 = Math.min(m.f0, r.f0); m.f1 = Math.max(m.f1, r.f1); m.blocks.add(r.k); m.holds = Math.max(m.holds, r.holds); m.changes = Math.max(m.changes, r.changes); m.gaps.push(...r.gaps); m.peak = Math.max(m.peak, r.peak); }
    else merged.push({ f0: r.f0, f1: r.f1, blocks: new Set([r.k]), holds: r.holds, changes: r.changes, gaps: r.gaps.slice(), peak: r.peak });
  }
  // the region as a whole must step too: real stepping holds every block of the moving thing on the same frames; a
  // thin line crossing a flat block during a smooth move only changes it on some (each block alone looks stepped,
  // the region does not). The run reported is the region's own (its frames, cadence and holds).
  const out = [];
  for (const m of merged) {
    if (!(m.blocks.size >= 2 || m.holds >= 4)) continue;
    const ks = [...m.blocks], a = Math.max(0, m.f0 - 24), b = Math.min(n - 1, m.f1 + 24), u = new Float32Array(b - a + 1);
    for (let j = a; j <= b; j++) { let s = 0; for (const k of ks) s += A[j][k]; u[j - a] = s / ks.length; }
    const rs = blockRuns(u, o).filter(r => r.f0 + a <= m.f1 && r.f1 + a >= m.f0);
    if (!rs.length) continue;
    const r = rs.reduce((p, q) => (q.holds > p.holds ? q : p)), f0 = r.f0 + a, f1 = r.f1 + a;
    const xs = ks.map(k => k % BX), ys = ks.map(k => (k / BX) | 0), S = 1920 / GW;
    const g = r.gaps.slice().sort((x, y) => x - y), span = f1 - f0 + 1;
    out.push({ f0: base + f0, f1: base + f1, t0: +((base + f0) / fps).toFixed(3), t1: +((base + f1 + 1) / fps).toFixed(3),
      period: g.length ? g[g.length >> 1] : 1, fps: +(fps * Math.min(1, r.changes / span)).toFixed(1), holds: r.holds, changes: r.changes,
      blocks: ks.length, peak: +r.peak.toFixed(1),
      box: [Math.min(...xs) * B * S, Math.min(...ys) * B * S, (Math.max(...xs) - Math.min(...xs) + 1) * B * S, (Math.max(...ys) - Math.min(...ys) + 1) * B * S] });
  }
  return out;
}

module.exports = { scan, activity, blockRuns, GRID: { w: GW, h: GH, block: B } };
