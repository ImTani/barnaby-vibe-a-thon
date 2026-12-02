/* Live words, end to end, on this machine: what Barnaby hears reaches the composer word by word while Hold to talk is
 * held, settles when you let go, and lands as your bubble.
 *
 *   Chrome (a fake microphone playing the actor's line, 11_Martin.wav)
 *     -> WebRTC (the page's peer connection and its data channel, ui/voice.js)
 *     -> the real voice bot (voice/bot.py: Pipecat SmallWebRTC, voice/sherpa_stt.py, voice/bridge.py, Kokoro, RTVI)
 *     -> a stand-in for the home server's streaming recogniser (tests/voice/fake_sherpa.py: the same websocket
 *        protocol, the line's words revealed on their own timings while audio with energy arrives)
 *     <- InterimTranscriptionFrame / TranscriptionFrame -> RTVI "user-transcription" over the data channel
 *     <- the composer (ui/app.js, Barnaby.hear); the final goes to /api/ask (bridge.py), whose turn.start lands the bubble
 *
 * Everything but the recogniser is the real thing. Barnaby's server is stood in for by this script (the repo served
 * statically on 127.0.0.1; /api/voice/offer proxied to the bot as barnaby/server.py does; /api/ask answered with the
 * turn.start the core would send). Nothing leaves the machine; every process is stopped at the end.
 *
 *   node tests/voice/e2e_live_words.js        (puppeteer-core from video/node_modules, the installed Chrome,
 *                                              runtime/voice/.venv for the bot)                                  */
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), net = require('net');
const { spawn, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PY = path.join(ROOT, 'runtime/voice/.venv/Scripts/python.exe');
const LINE = { wav: 'video/v2/audio/voice/11_Martin.wav', key: '11', text: 'Can you tell me what’s due tomorrow, and are we short on anything?' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

// Chrome's fake microphone wants 16-bit PCM (the takes are 24-bit), and plays its file round and round from the start
// of the call: the line's spoken span [from, to] is looped back to back, so the mic only falls silent when the button
// is let go (the track is then disabled), as a speaker would
function wav16(src, dst, from, to) {
  const b = fs.readFileSync(src);
  let o = 12, fmt = null, data = null;
  while (o < b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = b.subarray(o + 8, o + 8 + n); if (id === 'data') data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1); }
  const ch = fmt.readUInt16LE(2), rate = fmt.readUInt32LE(4), bits = fmt.readUInt16LE(14), bps = bits / 8, frames = data.length / (bps * ch);
  const a = Math.max(0, Math.floor(from * rate)), z = Math.min(frames, Math.ceil(to * rate)), span = z - a, n = span * 8;
  const out = Buffer.alloc(44 + n * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const p = (a + (i % span)) * bps * ch; const v = bits === 24 ? data.readIntLE(p, 3) >> 8 : bits === 16 ? data.readInt16LE(p) : 0; out.writeInt16LE(v, 44 + i * 2); }
  fs.writeFileSync(dst, out);
}
function stop(child) { if (!child || child.exitCode != null) return; try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch (_) { child.kill(); } }

(async () => {
  let fails = 0;
  const ok = (what, cond, extra = '') => { if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${extra ? '  (' + extra + ')' : ''}`); };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'barnaby-livewords-'));
  const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'video/v2/audio/voice/words.json'), 'utf8'))[LINE.key];
  const mic = path.join(tmp, 'line16.wav'); wav16(path.join(ROOT, LINE.wav), mic, words[0][1] - 0.05, words[words.length - 1][2] + 0.05);
  const procs = [], logs = { sherpa: '', bot: '' };
  let srv = null, browser = null;
  try {
    // the stand-in recogniser
    const sherpa = spawn(PY, ['-u', path.join(__dirname, 'fake_sherpa.py'), '--port', '0', '--text', LINE.text, '--words', JSON.stringify(words), '--endpoint', '0.8'], { cwd: ROOT });
    procs.push(sherpa);
    const sherpaPort = await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('the stand-in recogniser did not start: ' + logs.sherpa)), 20000);
      const on = d => { logs.sherpa += d; const m = /listening on (\d+)/.exec(logs.sherpa); if (m) { clearTimeout(t); res(+m[1]); } };
      sherpa.stdout.on('data', on); sherpa.stderr.on('data', on);
    });
    // Barnaby's server, stood in for: the page, the offer proxy, /api/ask and the event stream
    const sse = new Set(), asked = [];
    const botPort = await freePort();
    const botToken = require('crypto').randomBytes(24).toString('hex');   // only the core may use the bot (voice/guard.py)
    srv = http.createServer((rq, rs) => {
      let u = decodeURIComponent(new URL(rq.url, 'http://x').pathname);
      let body = ''; rq.on('data', c => (body += c));
      rq.on('end', () => {
        if (u === '/') u = '/ui/index.html';
        const json = (o, code = 200) => { rs.writeHead(code, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify(o)); };
        if (u === '/api/state') return json({ busy: false, systems: [], approvals: [] });
        if (u === '/api/events') { rs.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); rs.write(': hello\n\n'); sse.add(rs); rs.on('close', () => sse.delete(rs)); return; }
        if (u === '/api/ask') {
          const text = JSON.parse(body || '{}').text || ''; asked.push(text);
          const ts = Date.now() / 1000, send = (type, data, k) => { for (const s of sse) s.write(`data: ${JSON.stringify({ id: asked.length * 10 + k, type, ts, data })}\n\n`); };
          send('turn.start', { turn: asked.length, text }, 0);
          setTimeout(() => { send('say', { turn: asked.length, text: 'Let me look.', final: true }, 1); send('turn.end', { turn: asked.length }, 2); }, 300);
          return json({ ok: true });
        }
        if (u === '/api/voice/offer') {        // as barnaby/server.py: the same origin, proxied to the bot
          const p = http.request({ host: '127.0.0.1', port: botPort, path: '/api/offer', method: rq.method, headers: { 'Content-Type': 'application/json', 'X-Barnaby-Voice-Token': botToken } }, r => {
            let b = ''; r.on('data', c => (b += c)); r.on('end', () => { rs.writeHead(r.statusCode, { 'Content-Type': 'application/json' }); rs.end(b); });
          });
          p.on('error', e => json({ error: String(e) }, 502)); p.end(body); return;
        }
        if (u.startsWith('/api/')) return json({}, 404);
        const f = path.join(ROOT, u);
        if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); return rs.end(); }
        rs.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(rs);
      });
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const BASE = `http://127.0.0.1:${srv.address().port}`;
    // the real voice bot, listening through the stand-in, its core this script
    const env = { ...process.env, BARNABY_LISTEN: 'sherpa', SHERPA_WS_URL: `ws://127.0.0.1:${sherpaPort}`, BARNABY_CORE: BASE, BARNABY_WAKE: '0', PYTHONUTF8: '1', BARNABY_VOICE_TOKEN: botToken };
    const bot = spawn(PY, ['-u', path.join(ROOT, 'voice/bot.py'), '-t', 'webrtc', '--host', '127.0.0.1', '--port', String(botPort)], { cwd: ROOT, env });
    procs.push(bot);
    bot.stdout.on('data', d => (logs.bot += d)); bot.stderr.on('data', d => (logs.bot += d));
    for (let i = 0; ; i++) {                   // up when its web server answers
      const up = await new Promise(r => http.get({ host: '127.0.0.1', port: botPort, path: '/' }, s => { s.resume(); r(true); }).on('error', () => r(false)));
      if (up) break;
      if (i > 120 || bot.exitCode != null) throw new Error('the voice bot did not start:\n' + logs.bot.slice(-1500));
      await wait(500);
    }
    console.log(`voice bot up on ${botPort}, the stand-in recogniser on ${sherpaPort}, the page at ${BASE}`);

    browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${mic}`, '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'] });
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width: 460, height: 640 });
    await page.goto(`${BASE}/?present=compact&theme=light`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.Barnaby && window.BarnabyVoice);
    const look = () => page.evaluate(() => ({ words: document.querySelector('.heard-in').textContent, hearing: document.querySelector('.input').classList.contains('hearing'),
      settled: document.querySelector('.heard').classList.contains('settled'), status: document.getElementById('status-text').textContent,
      label: document.querySelector('#talk .label').textContent, bubble: [...document.querySelectorAll('.msg.user .text')].map(n => n.textContent).pop() || '',
      channel: window.BarnabyVoice.channel ? window.BarnabyVoice.channel.readyState : null, grey: getComputedStyle(document.querySelector('.heard')).color }));
    // connect once (the first press asks for the mic and makes the call), then hold for the line
    const talk = await page.$('#talk'), box = await talk.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await wait(300); await page.mouse.up();
    await page.waitForFunction(() => window.BarnabyVoice.channel && window.BarnabyVoice.channel.readyState === 'open', { timeout: 30000 })
      .catch(() => { throw new Error('the data channel never opened:\n' + logs.bot.slice(-1500)); });
    await wait(1500);                          // the stand-in's segment from the tap ends in silence
    const before = asked.length;
    await page.evaluate(() => {                // the composer as each transcription arrives (the settled moment is brief)
      window.__heard = []; const h = window.Barnaby.hear, text = h.text.bind(h);
      h.text = (t, fin) => { text(t, fin); window.__heard.push({ text: t, final: fin, shown: document.querySelector('.heard-in').textContent, settled: document.querySelector('.heard').classList.contains('settled') }); };
    });
    await page.mouse.down();
    const held = [];                           // hold until the whole line is in (as he stops speaking), then let go
    for (let i = 0; i < 80; i++) { await wait(100); held.push({ t: (i + 1) / 10, ...(await look()) }); if (held[held.length - 1].words === LINE.text) break; }
    await wait(250);
    await page.mouse.up();
    const after = [];
    for (let i = 0; i < 40; i++) { await wait(100); after.push({ t: 6 + (i + 1) / 10, ...(await look()) }); }

    const seen = [...new Set(held.map(s => s.words).filter(Boolean))];
    console.log('while held, the composer showed:\n  ' + seen.join('\n  '));
    console.log('then:', [...new Set(after.map(s => `${s.words || '(empty)'}${s.settled ? ' [settled]' : ''} | ${s.status} | bubble: ${s.bubble || '-'}`))].join('\n      '));
    ok('the data channel to the voice bot is open', held[0].channel === 'open');
    ok('pressed: "Listening…" on the button and Listening in the bar', held[0].label === 'Listening…' && held[0].status === 'Listening', `${held[0].label}, ${held[0].status}`);
    ok('while held, the words arrive in the composer a few at a time (at least 4 steps)', seen.length >= 4, String(seen.length));
    ok('…each step the last plus more, in grey', seen.every((w, i) => !i || w.startsWith(seen[i - 1].replace(/\s+\S*$/, ''))) && held.filter(s => s.words).every(s => !s.settled), held.find(s => s.words) && held.find(s => s.words).grey);
    const msgs = await page.evaluate(() => window.__heard), fin = msgs.find(m => m.final);
    ok('let go: the final transcript settles the words (ink)', !!fin && fin.settled && fin.shown === LINE.text, fin && `${fin.shown} [${fin.settled ? 'settled' : 'grey'}]`);
    ok('…after partials only, never a final while held', msgs.indexOf(fin) === msgs.length - 1 && msgs.slice(0, -1).every(m => !m.final && !m.settled), `${msgs.length} messages`);
    ok('the final went to Barnaby (/api/ask, as bridge.py posts it)', asked.length > before && asked[asked.length - 1] === LINE.text, asked.slice(before).join(' | '));
    const landed = after.find(s => s.bubble === LINE.text);
    ok('…and lands as your bubble; the composer is empty again', !!landed && !after[after.length - 1].hearing && !after[after.length - 1].words, landed ? `bubble at +${(landed.t - 6).toFixed(1)} s` : '');
    ok('no script errors', !errors.length, errors.join(' / '));
    const sess = (logs.sherpa.match(/session: (.*)/g) || []).pop();
    if (sess) console.log('the stand-in recogniser sent:', sess.slice(9, 400));
  } catch (e) {
    fails++; console.error('FAIL ', e.message);
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (srv) srv.close();
    procs.forEach(stop);
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log('stopped the bot, the stand-in recogniser and the server');
  }
  console.log(fails ? `${fails} FAILED` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
