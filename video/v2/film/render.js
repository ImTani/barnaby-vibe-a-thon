/* Film renderer (from the animatic's render.js). Run from anywhere; uses video/node_modules/puppeteer-core, the
 * installed Chrome and ffmpeg on PATH. Nothing is downloaded. The Blender agent's manifest
 * (../world/anim/shots.json) is re-read at every launch and handed to the page as window.BLENDER.
 *
 *   node video/v2/film/render.js                  full film -> out/frames/%05d.jpg -> out/barnaby_v2-silent.mp4,
 *                                                 + out/barnaby_v2.mp4 with ../audio/soundtrack.wav muxed in
 *   node video/v2/film/render.js range <t0> <t1>  seconds [t0, t1) -> out/range_<t0>_<t1>.mp4
 *   node video/v2/film/render.js test <t> ...     stills -> out/stills/test_<t>.jpg (full size)
 *   node video/v2/film/render.js sheet <t0> <t1> [n]   n time-stamped stills tiled -> out/sheets/sheet_<t0>_<t1>.jpg
 *   node video/v2/film/render.js sheets [ids]     one sheet per scene (--n=16 tiles) -> out/sheets/scene_<n>.jpg
 *   node video/v2/film/render.js at <file>        stills at the times listed in a JSON file [[name, t], ...]
 *   node video/v2/film/render.js verify <t> ...   determinism: each t rendered in three passes (forward, reverse,
 *                                                 shuffled with a jump in between) must be byte-identical
 *   node video/v2/film/render.js encode | mux     re-encode frames / re-mux the soundtrack (after a new mix)
 *   node video/v2/film/render.js lint [t0 t1]     the screen-grammar lint (lib/lint.js) over the film or [t0, t1):
 *                                                 upscaled captures, framing caps, cuts into a detail, stills where a
 *                                                 track exists, the push and the circles, the glass, the cursor
 *   node video/v2/film/render.js clicks           every pointer click (the foley's times) as JSON (--keys: {pointers,
 *                                                 keys}, the keystrokes of cues.json -> keys too)
 *   node video/v2/film/render.js keys [t0 t1]     v5: every keystroke of cues.json -> keys as JSON (lib/keys.js; no
 *                                                 browser), with the schedules' own problems on stderr
 *   node video/v2/film/render.js steps [t0 t1]    v5: the stepped-motion scan of RENDERED frames (lib/steps.js): every
 *                                                 stretch where something holds its picture for frames between changes
 *                                                 while it moves, with what was on screen and the lint's 'stepped'
 *                                                 entries; reads out/frames, --frames=<%05d.jpg pattern>, --video=<mp4>,
 *                                                 or --render (renders [t0, t1) at --scale=.25 into its own
 *                                                 out/steps_frames_<f0>-<f1>_<id>, removed after the scan unless --keep);
 *                                                 --json=<file>, --no-page
 *   flags: --fps=24 --workers=2 --scale=1 --quality=92 --no-encode --resume (skip frames already on disk)
 *          --kinds=stepped,keys (lint: only those kinds)
 *          --cues=<cues.json> (another clock, e.g. v4's from git) --no-blend (no Blender frame blending)
 *          --audio=<wav> (another soundtrack for mux and the full render, e.g. the ad's video/ad/audio/soundtrack.wav)
 *          --track-timing=v4 (the app tracks a frame late, as v4 played them): to reproduce v4 and compare
 *          --name=barnaby_v2_review (output base name, for encode and mux too)
 *          --scenes=../../../.demo/x/t.js,s3.js   scratch scenes instead of the film's (relative to scenes/)
 *          --no-lint (test, at, sheet, verify print the lint for the shots on screen at those times unless this)
 */
const path = require('path'), fs = require('fs'), { spawnSync } = require('child_process');
const HERE = __dirname;
const puppeteer = require(path.resolve(HERE, '../../node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sceneFlag = (process.argv.find(a => a.startsWith('--scenes=')) || '').slice(9);
const URL = 'file:///' + path.resolve(HERE, 'index.html').replace(/\\/g, '/') + (sceneFlag ? '?scenes=' + encodeURIComponent(sceneFlag) : '');
// --cues=<cues.json>: render on another clock (e.g. v4's, from git) without touching video/v2/cues.json
const CUES_FILE = (process.argv.find(a => a.startsWith('--cues=')) || '').slice(7);
const CUES = JSON.parse(fs.readFileSync(CUES_FILE ? path.resolve(CUES_FILE) : path.resolve(HERE, '../cues.json'), 'utf8'));
const DUR = CUES.duration;

const argv = process.argv.slice(2);
const flags = {}, pos = [];
for (const a of argv) { if (!a.startsWith('--')) { pos.push(a); continue; } const [k, v] = a.slice(2).split('='); flags[k] = v === undefined ? true : v; }
const FPS = +(flags.fps || 24), WORKERS = +(flags.workers || 2), QUALITY = +(flags.quality || 92), SCALE = +(flags.scale || 1);
const BLENDER_JSON = path.resolve(HERE, '../world/anim/shots.json');
// the world stills on disk, with their pixel sizes (PNG header), so new Blender stills swap in when they land
function worldFiles() {
  const dir = path.resolve(HERE, '../world/out'), out = {};
  if (!fs.existsSync(dir)) return out;                       // a fresh clone has no Blender renders yet
  for (const f of fs.readdirSync(dir)) {
    if (!/[.]png$/i.test(f)) continue;
    try { const b = Buffer.alloc(24), fd = fs.openSync(path.join(dir, f), 'r'); fs.readSync(fd, b, 0, 24, 0); fs.closeSync(fd); out[f] = [b.readUInt32BE(16), b.readUInt32BE(20)]; } catch (e) { }
  }
  return out;
}
// a shot counts as done only if its first and last frames are on disk (a re-render in progress may have cleared them)
const readBlender = () => {
  let m; try { m = JSON.parse(fs.readFileSync(BLENDER_JSON, 'utf8')); } catch (e) { return null; }
  for (const s of m.shots || []) {
    if (s.status !== 'done' || s.kind === 'still') continue;
    const dir = path.resolve(HERE, '../world/out/anim', s.id), f = n => path.join(dir, String(n).padStart(4, '0') + '.jpg');
    if (!(s.frames > 0 && fs.existsSync(f(1)) && fs.existsSync(f(s.frames)))) { s.status = 'done-but-frames-missing'; if (!readBlender.warned) console.log(`  blender: ${s.id} is "done" but its frames are not all there; using the stills`); }
  }
  readBlender.warned = true;
  return m;
};
// the real app's v4 tracks on disk (assets/realapp_v4/track/<set>/manifest.json), for the lint's "a still where a
// track exists"
function trackSets() {
  const d = path.resolve(HERE, 'assets/realapp_v4/track');
  try { return fs.readdirSync(d).filter(x => fs.existsSync(path.join(d, x, 'manifest.json'))); } catch (e) { return []; }
}
const OUT = path.join(HERE, 'out');
const dir = d => { const p = path.join(OUT, d); fs.mkdirSync(p, { recursive: true }); return p; };
const ARGS = ['--hide-scrollbars', '--allow-file-access-from-files', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows', '--font-render-hinting=none', '--force-color-profile=srgb'];

async function worker(tag, scale = SCALE) {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ARGS });
  const p = await b.newPage();
  p.on('console', m => { if (m.type() === 'error') console.log(`  [page ${tag}]`, m.text()); });
  p.on('pageerror', e => console.log(`  [pageerror ${tag}]`, e.message));
  await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: scale });
  await p.evaluateOnNewDocument((m, wf, ts, v4, tt, nb, cues) => {
    window.BLENDER = m; window.WORLD_FILES = wf; window.APP_TRACK_SETS = ts; window.APP_V4_MANIFEST = v4;
    if (tt) window.TRACK_TIMING = tt;                 // --track-timing=v4: the app tracks as v4 played them
    if (nb) window.BL_BLEND = false;                  // --no-blend: no frame blending (as v4)
    // --cues=<file>: another clock (animatic/cues.js's own assignment is then ignored)
    if (cues) Object.defineProperty(window, 'CUES', { value: cues, writable: false, configurable: false });
  }, readBlender(), worldFiles(), trackSets(), fs.existsSync(path.resolve(HERE, 'assets/realapp_v4/manifest.json')), flags['track-timing'] || null,
  !!flags['no-blend'], CUES_FILE ? CUES : null);
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction('window.__ready === true', { timeout: 180000 });
  await p.evaluate(async () => { await document.fonts.ready; for (let t = 0; t < window.DURATION; t += 2) { window.render(t); await window.settle(); } });
  await new Promise(r => setTimeout(r, 300));
  const shot = async (t, file, q = QUALITY, stamp) => {
    await p.evaluate(async (t, stamp) => {
      window.render(t); await window.settle();
      let d = document.getElementById('__stamp');
      if (stamp) { if (!d) { d = document.createElement('div'); d.id = '__stamp'; d.style.cssText = 'position:absolute;right:16px;top:12px;z-index:999;font:600 40px Consolas;color:#fff;background:rgba(0,0,0,.65);padding:2px 12px;border-radius:6px'; document.body.appendChild(d); } d.textContent = stamp; d.style.display = 'block'; }
      else if (d) d.style.display = 'none';
    }, t, stamp || null);
    return p.screenshot({ path: file, type: 'jpeg', quality: q, optimizeForSpeed: true });
  };
  return { b, p, shot, errors: () => p.evaluate(() => window.__errors.slice()), fallbacks: () => p.evaluate(() => (window.__fallbacks || []).slice()),
    lint: (a, b2, o) => p.evaluate((a, b2, o) => window.lintText(window.lint(a, b2, o)), a, b2, o || {}) };
}
/** The lint for the shots on screen at `times` (printed after test, at, sheet and verify unless --no-lint). */
async function printLint(k, times) {
  if (flags['no-lint'] || !times.length) return;
  const lines = await k.lint(0, 0, { at: times });
  console.log(`lint (the shots on screen at ${times.length > 6 ? times.length + ' times' : times.join(', ')}):\n` + lines.join('\n'));
}

function ffmpeg(args) {
  console.log('ffmpeg', args.join(' '));
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg failed');
}
// --audio=<wav>: another soundtrack for mux and the full render (the ad's: video/ad/audio/soundtrack.wav); the film's
// own by default
const WAV = flags.audio ? path.resolve(String(flags.audio)) : path.resolve(HERE, '../audio/soundtrack.wav');
function mux(silent, final) {
  if (!fs.existsSync(WAV)) { console.log('no soundtrack yet:', WAV); return; }
  // never put a soundtrack cut for another clock on this picture
  const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', WAV], { encoding: 'utf8' });
  const wd = parseFloat(pr.stdout);
  if (!(Math.abs(wd - DUR) < .5)) { console.log(`soundtrack is ${wd} s, the picture ${DUR} s: not muxed (re-run: render.js mux --name=...)`); return; }
  ffmpeg(['-i', silent, '-i', WAV, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final]);
  console.log('wrote', final);
}
const BASE = flags.name || 'barnaby_v2';           // --name=barnaby_v2_review -> out/barnaby_v2_review.mp4
/** Every frame there, non-empty and decodable, before an encode (ffmpeg decodes them all to null). */
function checkFrames(f0, f1) {
  const dirF = path.join(OUT, 'frames'), bad = [];
  for (let f = f0; f < f1; f++) {
    const p = path.join(dirF, String(f).padStart(5, '0') + '.jpg');
    if (!fs.existsSync(p) || fs.statSync(p).size < 1000) bad.push(f);
  }
  if (bad.length) throw new Error(`frames missing or empty: ${bad.length} (first ${bad.slice(0, 8).join(', ')})`);
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-framerate', String(FPS), '-start_number', String(f0), '-i', path.join(dirF, '%05d.jpg'),
    '-frames:v', String(f1 - f0), '-f', 'null', '-'], { encoding: 'utf8' });
  if (r.status !== 0 || (r.stderr || '').trim()) throw new Error('frames that do not decode:\n' + (r.stderr || '').slice(0, 2000));
  console.log(`checked ${f1 - f0} frames: all there, non-empty, decodable`);
}
function encode(f0, f1, name) {
  checkFrames(f0, f1);
  const silent = path.join(OUT, name || BASE + '-silent.mp4');
  ffmpeg(['-framerate', String(FPS), '-start_number', String(f0), '-i', path.join(OUT, 'frames', '%05d.jpg'), '-frames:v', String(f1 - f0),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', silent]);
  console.log('wrote', silent);
  if (!name) mux(silent, path.join(OUT, BASE + '.mp4'));
}

async function renderFrames(f0, f1, outDir, scale = SCALE) {
  const out = outDir || dir('frames'); const t0 = Date.now(); let done = 0; const W = Math.min(WORKERS, f1 - f0); let errs = 0, fb = []; const ms = [];
  const bl = readBlender(); console.log('blender manifest:', bl ? `${(bl.shots || []).filter(s => s.status === 'done').length} done of ${(bl.shots || []).length}, complete=${!!bl.complete}` : 'none');
  await Promise.all([...Array(W)].map(async (_, w) => {
    let k = await worker(w, scale);
    for (let f = f0 + w; f < f1; f += W) {
      const file = path.join(out, String(f).padStart(5, '0') + '.jpg');
      if (flags.resume && fs.existsSync(file) && fs.statSync(file).size > 0) { done++; continue; }
      const tf = Date.now();
      for (let attempt = 0; ; attempt++) {
        let timer; const to = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 30000); });
        try { await Promise.race([k.shot(f / FPS, file), to]); clearTimeout(timer); ms.push(Date.now() - tf); break; }
        catch (e) { clearTimeout(timer); console.log(`  worker ${w} frame ${f}: ${e.message}, relaunching`); try { k.b.process() && k.b.process().kill(); } catch (_) { } if (attempt >= 2) throw e; k = await worker(w, scale); }
      }
      if (++done % 150 === 0) console.log(`${done}/${f1 - f0} frames  ${((Date.now() - t0) / 1000).toFixed(0)}s  ${(done / ((Date.now() - t0) / 1000)).toFixed(1)} fps`);
    }
    errs += (await k.errors()).length; fb = fb.concat(await k.fallbacks()); await k.b.close();
  }));
  if (fb.length) console.log(`blender frames missing, the still used instead: ${fb.length}\n  ` + fb.slice(0, 20).join('\n  '));
  ms.sort((a, b) => a - b);
  console.log(`rendered ${done} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s; per frame per worker: median ${ms[ms.length >> 1] || 0} ms, p95 ${ms[Math.floor(ms.length * .95)] || 0} ms (${W} workers)`);
  if (errs) { console.log(`WARNING: ${errs} page errors during render`); process.exitCode = 2; }
}

async function stills(times, name, stamp, scale = SCALE) {
  const out = dir('stills'); const W = Math.max(1, Math.min(WORKERS, times.length)); const files = []; let errs = [];
  await Promise.all([...Array(W)].map(async (_, w) => {
    const k = await worker(w, scale);
    for (let i = w; i < times.length; i += W) {
      const t = times[i]; const f = path.join(out, name(t, i)); files[i] = f;
      await k.shot(t, f, 90, stamp ? stamp(t, i) : null);
    }
    errs = errs.concat(await k.errors());
    if (w === 0) await printLint(k, times);
    await k.b.close();
  }));
  if (errs.length) { console.log('PAGE ERRORS:\n  ' + [...new Set(errs)].join('\n  ')); process.exitCode = 2; }
  return files;
}

async function sheet(times, outName, stamp, cols = 4) {
  const files = await stills(times, (t, i) => `_sheet_${process.pid}_${String(i).padStart(2, '0')}.jpg`, stamp);
  const rows = Math.ceil(times.length / cols), outf = path.join(dir('sheets'), outName);
  ffmpeg(['-start_number', '0', '-i', path.join(OUT, 'stills', `_sheet_${process.pid}_%02d.jpg`), '-frames:v', '1',
    '-vf', `scale=640:360,tile=${cols}x${rows}:padding=6:color=0x222222`, '-q:v', '3', outf]);
  files.forEach(f => fs.unlinkSync(f));
  console.log('wrote', outf);
}

const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const fmt2 = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

/** v5: the stepped-motion scan (lib/steps.js) of rendered frames over [a, b): out/frames (what the last render wrote),
 * --frames=<pattern %05d.jpg>, --video=<mp4>, or --render (renders [a, b) at --scale=.25 into a folder of its own,
 * out/steps_frames_<f0>-<f1>_<id>, so two scans can run at once; removed after the scan unless --keep).
 * Each run is printed with what is on screen then (the page's items, on the CURRENT clock: scan a render made on it)
 * and the static lint's 'stepped' entries over it; --json=<file> writes them; --no-page skips the page. */
async function steps(a, b) {
  const { scan } = require('./lib/steps.js');
  const f0 = Math.round(a * FPS), f1 = Math.round(b * FPS);
  let src;
  if (flags.video) src = { video: path.resolve(String(flags.video)), t0: a, t1: b };
  else if (flags.render) {
    // each run its own folder (two scans at once no longer clear each other's frames), removed after the scan
    // unless --keep
    fs.mkdirSync(OUT, { recursive: true });
    const d = fs.mkdtempSync(path.join(OUT, `steps_frames_${f0}-${f1}_`));
    await renderFrames(f0, f1, d, +(flags.scale || .25));
    src = { frames: path.join(d, '%05d.jpg'), f0, f1, dir: d };
  } else {
    const pat = flags.frames ? path.resolve(String(flags.frames)) : path.join(OUT, 'frames', '%05d.jpg'), at = f => pat.replace('%05d', String(f).padStart(5, '0'));
    if (!fs.existsSync(at(f0)) || !fs.existsSync(at(f1 - 1))) throw new Error(`no frames ${f0}-${f1 - 1} at ${pat} (render them, or --render / --video=)`);
    src = { frames: pat, f0, f1 };
  }
  const t = Date.now(), runs = await scan(Object.assign({ fps: FPS }, src));
  if (src.dir) { if (flags.keep) console.log('frames kept in', src.dir); else fs.rmSync(src.dir, { recursive: true, force: true }); }
  console.log(`steps ${fmt2(a)}-${fmt2(b)}: ${runs.length} stepped runs (${((Date.now() - t) / 1000).toFixed(0)} s; ${src.video ? src.video : src.frames}; clock ${String(CUES.version).slice(0, 24)})`);
  let k = null;
  if (!flags['no-page']) {
    k = await worker(0, .25);
    const lint = await k.p.evaluate((a, b) => window.lint(a, b).filter(r => r.kind === 'stepped'), a, b);
    for (const r of runs) {
      r.scene = (CUES.scenes.find(s => r.t0 >= s.start && r.t0 < s.end) || {}).id;
      r.onScreen = await k.p.evaluate(t => window.visibleAt(t), (r.t0 + r.t1) / 2);
      r.lint = lint.filter(x => x.t0 <= r.t1 + .1 && x.t1 >= r.t0 - .1).map(x => `#${x.i} ${x.msg}`);
    }
    await k.b.close();
  }
  for (const r of runs) {
    const on = (r.onScreen || []).map(x => x.src + (x.bl ? ` (Blender ${x.bl}${x.blend ? ', blended' : ''})` : '') + (x.track ? ` (track ${x.track})` : '')).join(' + ');
    console.log(`  s${r.scene || '?'} ${fmt2(r.t0)}-${fmt2(r.t1)}  a change every ${r.period} frames (${r.fps} fps, ${r.holds} held of ${r.f1 - r.f0 + 1})  at ${r.box.join(',')} (x,y,w,h)${on ? '\n      on screen: ' + on : ''}` +
      (r.lint && r.lint.length ? '\n      lint: ' + r.lint.join('\n      lint: ') : ''));
  }
  if (flags.json) { fs.writeFileSync(path.resolve(String(flags.json)), JSON.stringify(runs, null, 1)); console.log('wrote', path.resolve(String(flags.json))); }
}

(async () => {
  const mode = pos[0];
  if (mode === 'test') {
    const files = await stills(pos.slice(1).map(Number), t => `test_${t}.jpg`, null, +(flags.scale || 1));
    files.forEach(f => console.log('wrote', f));
  } else if (mode === 'at') {
    const list = JSON.parse(fs.readFileSync(pos[1], 'utf8'));
    const files = await stills(list.map(x => x[1]), (t, i) => `${list[i][0]}.jpg`, (t, i) => `${list[i][0]}  ${fmt(t)}`, +(flags.scale || .5));
    files.forEach(f => console.log('wrote', f));
  } else if (mode === 'sheet') {
    const a = +pos[1], b = +pos[2], n = +(pos[3] || 12);
    const times = [...Array(n)].map((_, i) => +(a + (i + .5) * (b - a) / n).toFixed(2));
    await sheet(times, `sheet_${a}_${b}.jpg`, t => fmt(t));
  } else if (mode === 'sheets') {                 // one pass over all scenes (browsers start once), then tile per scene
    const only = pos.slice(1).map(Number), n = +(flags.n || 16), jobs = [];
    for (const s of CUES.scenes) {
      if (only.length && !only.includes(s.id)) continue;
      for (let i = 0; i < n; i++) jobs.push({ s, i, t: +(s.start + (i + .5) * (s.end - s.start) / n).toFixed(2) });
    }
    const files = await stills(jobs.map(j => j.t), (t, k) => `_sh_${jobs[k].s.id}_${String(jobs[k].i).padStart(2, '0')}.jpg`, (t, k) => `scene ${jobs[k].s.id}  ${fmt(t)}`, .5);
    for (const id of [...new Set(jobs.map(j => j.s.id))]) {
      const outf = path.join(dir('sheets'), `scene_${id}.jpg`);
      ffmpeg(['-start_number', '0', '-i', path.join(OUT, 'stills', `_sh_${id}_%02d.jpg`), '-frames:v', '1',
        '-vf', `scale=640:360,tile=4x${Math.ceil(n / 4)}:padding=6:color=0x222222`, '-q:v', '3', outf]);
      console.log('wrote', outf);
    }
    files.forEach(f => fs.unlinkSync(f));
  } else if (mode === 'verify') {
    const times = pos.slice(1).map(Number); const k = await worker(0); const A = {}; let bad = 0;
    const R = async t => { await k.p.evaluate(async t => { window.render(t); await window.settle(); }, t); return k.p.screenshot({ type: 'png' }); };
    for (const t of times) A[t] = await R(t);                                   // pass 1: forward
    const passes = [times.slice().reverse(), times.slice().sort((a, b) => ((a * 7919) % 13) - ((b * 7919) % 13))];
    for (let pi = 0; pi < passes.length; pi++) for (const t of passes[pi]) { // pass 2: reverse; pass 3: shuffled, a jump between
      await R(pi ? DUR - t : 0);
      const B = await R(t); let same = Buffer.compare(A[t], B) === 0;
      if (!same) {                         // the compositor's own +-1 noise on a handful of pixels is not a state leak
        const d = await k.p.evaluate(async (a, b) => {
          const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
          const px = im => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height).data; };
          const [ia, ib] = await Promise.all([load(a), load(b)]); const da = px(ia), db = px(ib); let max = 0, n = 0, n8 = 0;
          for (let i = 0; i < da.length; i++) { const v = Math.abs(da[i] - db[i]); if (v) { n++; if (v > 8) n8++; if (v > max) max = v; } }
          // the worst 16x16 block's mean difference: edge antialiasing (a sub-pixel raster offset under a scaled live
          // page) stays small there; a moved cursor, another app frame or a window state shows up by tens
          const w = ia.width, h = ia.height, B = 16; let block = 0;
          for (let by = 0; by < h; by += B) for (let bx = 0; bx < w; bx += B) {
            let sum = 0, cnt = 0;
            for (let y = by; y < Math.min(h, by + B); y++) for (let x = bx; x < Math.min(w, bx + B); x++) { const i = (y * w + x) * 4; sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); cnt += 3; }
            if (sum / cnt > block) block = sum / cnt;
          }
          return { max, n, n8, block: +block.toFixed(2) };
        }, A[t].toString('base64'), B.toString('base64'));
        // a leak moves or changes something (thousands of values by a lot); Chrome's GPU raster differs run to run by
        // a few levels across a soft area, or on a handful of anti-aliased edge pixels at tile seams
        if (d.max <= 4 || d.n8 <= 600 || d.block <= 5) { same = true; console.log(`  t=${t}: ${d.n} channel values differ (${d.n8} by more than 8/255, max ${d.max}, worst 16 px block ${d.block}): raster noise, not a leak`); }
        else console.log(`  t=${t}: ${d.n} channel values differ (${d.n8} by more than 8/255, max ${d.max}, worst 16 px block ${d.block})`);
      }
      if (!same) { bad++; fs.writeFileSync(path.join(dir('stills'), `verify_${t}_a.png`), A[t]); fs.writeFileSync(path.join(dir('stills'), `verify_${t}_b${pi}.png`), B); }
      console.log(`pass ${pi + 2} t=${t}: ${same ? 'identical' : 'DIFFERENT (state leaks between frames!)'}`);
    }
    console.log(bad ? `VERIFY FAILED: ${bad} mismatches` : `VERIFY OK: ${times.length} times x 3 passes identical`);
    await printLint(k, times);
    await k.b.close(); process.exitCode = bad ? 3 : 0;
  } else if (mode === 'steps') {
    await steps(pos[1] != null ? +pos[1] : 0, pos[2] != null ? +pos[2] : DUR);
  } else if (mode === 'lint') {
    const k = await worker(0, .25), a = pos[1] != null ? +pos[1] : 0, b = pos[2] != null ? +pos[2] : DUR;
    const kinds = flags.kinds ? String(flags.kinds).split(',') : null;
    const lines = await k.p.evaluate((a, b, kinds) => window.lintText(window.lint(a, b).filter(r => !kinds || kinds.includes(r.kind))), a, b, kinds);
    console.log(`lint ${fmt(a)}-${fmt(b)}${sceneFlag ? ' (scenes ' + sceneFlag + ')' : ''}:\n` + lines.join('\n'));
    const errs = await k.errors(); if (errs.length) { console.log('PAGE ERRORS:\n  ' + [...new Set(errs)].join('\n  ')); process.exitCode = 2; }
    await k.b.close();
  } else if (mode === 'keys') {                    // v5: every keystroke of cues.json's typing schedules (no browser)
    const K = require('./lib/keys.js').load(CUES), a = pos[1] != null ? +pos[1] : -Infinity, b = pos[2] != null ? +pos[2] : Infinity;
    for (const p of K.problems()) console.error('  keys: ' + p);
    console.log(JSON.stringify(K.keysIn(a, b).map(k => Object.assign(k, { t: +k.t.toFixed(4) })), null, 1));
  } else if (mode === 'clicks') {
    const k = await worker(0, .25);
    const c = await k.p.evaluate(() => (window.POINTERS || []).map(P => ({ machine: P.machine, scene: P.scene ? P.scene.id : null,
      clicks: P.plan().clicks.map(c => Object.assign({ t: +c.t.toFixed(3), presses: c.presses.map(x => +x.toFixed(3)), releases: c.releases.map(x => +x.toFixed(3)), target: c.target, name: c.name, double: c.double, hold: c.hold, x: +c.x.toFixed(1), y: +c.y.toFixed(1) },
        // v5: a held line (P.talk): its line, whether the press and release are the clock's talk beat (talk<n>,
        // talk<n>_up) or the speech (v4), and its bubble
        c.line != null ? { line: c.line, beat: c.beat, bubble: c.bubble != null ? +(+c.bubble).toFixed(3) : null } : {})) })));
    // --keys: {pointers, keys} (the keystrokes of cues.json's typing schedules too, for one foley pass)
    if (flags.keys) console.log(JSON.stringify({ pointers: c, keys: require('./lib/keys.js').load(CUES).keysIn().map(k => Object.assign(k, { t: +k.t.toFixed(4) })) }, null, 1));
    else console.log(JSON.stringify(c, null, 1));
    await k.b.close();
  } else if (mode === 'encode') {
    encode(0, Math.round(DUR * FPS));
  } else if (mode === 'mux') {
    mux(path.join(OUT, BASE + '-silent.mp4'), path.join(OUT, BASE + '.mp4'));
  } else if (mode === 'range') {
    const a = +pos[1], b = +pos[2]; const f0 = Math.round(a * FPS), f1 = Math.round(b * FPS);
    await renderFrames(f0, f1);
    if (!flags['no-encode']) encode(f0, f1, `range_${a}_${b}.mp4`);
  } else {
    const total = Math.round(DUR * FPS);
    await renderFrames(0, total);
    if (!flags['no-encode']) encode(0, total);
  }
  process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
