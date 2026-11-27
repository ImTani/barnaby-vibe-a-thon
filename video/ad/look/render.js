/* The ad's look -> review stills. Run from anywhere:
 *   node video/ad/look/render.js [substring ...]   renders each view (VIEWS below) to review/<name>.jpg at 1920x1080,
 *                                                  then review/<name>_640.png: the same frame scaled to 640x360
 *                                                  (lanczos, as a phone shows the 1080p video), to check legibility
 *   node video/ad/look/render.js list              lists the views
 * A view is a comp (caption, title, any-system, end-card) drawn with a state over a review background (review/bg/*.jpg:
 * frames of the story film's v5 render, the worlds these comps will sit on). Lines are taken from the film's clock
 * (video/v2/cues.json) and words (video/v2/audio/voice/words.json) by their number: {cue: 12}. Uses
 * video/node_modules/puppeteer-core with the installed Chrome (one browser), and ffmpeg for the 640 copies. */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const HERE = __dirname;
const VIDEO = path.resolve(HERE, '../..');
const puppeteer = require(path.join(VIDEO, 'node_modules/puppeteer-core'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = path.join(HERE, 'review');
const CUES = JSON.parse(fs.readFileSync(path.join(VIDEO, 'v2/cues.json'), 'utf8'));
const WORDS = JSON.parse(fs.readFileSync(path.join(VIDEO, 'v2/audio/voice/words.json'), 'utf8'));

/** a caption line from the film's clock: {cue: n, text?, upto?} (upto: keep the words up to this one, e.g. "Guilty.") */
function line(o) {
  const v = CUES.voice[o.cue - 1], w = WORDS[String(o.cue).padStart(2, '0')] || [];
  const words = w.filter(x => typeof x[0] === 'string' && x[0][0] !== '_');
  let a = v.speech[0], b = v.speech[1];
  if (o.from != null) a = v.t + words[o.from][1];
  if (o.upto != null) b = v.t + words[o.upto][2];
  return { who: v.who.toLowerCase(), text: o.text || v.text, a, b, at: v.t, words: w };
}
const L = o => line(o);
// Barnaby's ad lines (F1's ElevenLabs takes) are not on the film's clock: drawn here with times by their characters
const GREET = { who: 'barnaby', text: 'Good morning, Martin. Leave the computer to me.', a: 10, b: 12.6 };
// line 33 as the ad cuts it (AD_PLAN, the director's call): its words come with F1's cut, so timed here by characters
const DONE = { who: 'barnaby', text: 'Done. It only reads, and all of Theo’s checks still pass. Shall I add it?', a: 1, b: 6.2 };

const VIEWS = [
  // ---- captions: each typeface, one and two rows, two pages, the zones, the entrance and a swap ----
  { name: 'cap_martin_mug', comp: 'caption', bg: 'mug', state: { t: 11.3, line: { who: 'martin', text: 'I fix bikes. I don’t do computers.', a: 10, b: 12.4 } } },
  { name: 'cap_theo_hook', comp: 'caption', bg: 'holo-night', state: (() => { const l = L({ cue: 5, from: 7, text: 'I wrote it when I was fourteen, so be kind. Look after them for me.' }); return { t: l.at + 5.0, line: l }; })() },
  { name: 'cap_martin_app_left', comp: 'caption', bg: 'app-composer', state: (() => { const l = L({ cue: 11 }); return { t: l.at + 1.3, line: l, cx: 505, maxW: 860 }; })() },
  { name: 'cap_martin_app_top', comp: 'caption', bg: 'app-composer', state: (() => { const l = L({ cue: 11 }); return { t: l.at + 2.4, line: l, zone: 'top' }; })() },
  { name: 'cap_barnaby_greet', comp: 'caption', bg: 'app-composer', state: { t: 11.2, line: GREET, cx: 590, maxW: 820 } },
  { name: 'cap_barnaby_plan_p1', comp: 'caption', bg: 'sheet-first', state: (() => { const l = L({ cue: 12 }); return { t: l.at + 1.3, line: l }; })() },
  { name: 'cap_barnaby_plan_swap', comp: 'caption', bg: 'sheet-first', state: (() => { const l = L({ cue: 12 }); return { t: l.at + 1.99, line: l }; })() },
  { name: 'cap_barnaby_plan_p2', comp: 'caption', bg: 'sheet-first', state: (() => { const l = L({ cue: 12 }); return { t: l.at + 5.6, line: l }; })() },
  { name: 'cap_barnaby_mid', comp: 'caption', bg: 'build-card', state: (() => { const l = L({ cue: 35 }); return { t: l.at + 1.6, line: l, zone: 'mid', cx: 560, maxW: 900 }; })() },
  { name: 'cap_barnaby_done', comp: 'caption', bg: 'build-card', state: { t: 3.4, line: DONE, cx: 600, maxW: 940 } },
  { name: 'cap_martin_fussy', comp: 'caption', bg: 'build-card', state: (() => { const l = L({ cue: 36 }); return { t: l.at + 1.2, line: l, cx: 560, maxW: 980 }; })() },
  { name: 'cap_barnaby_tom', comp: 'caption', bg: 'sheet-first', state: (() => { const l = L({ cue: 27 }); return { t: l.at + 1.4, line: l }; })() },
  { name: 'cap_in', comp: 'caption', bg: 'app-composer', state: (() => { const l = L({ cue: 13 }); return { t: l.a - .12 + .09, line: l, cx: 505, maxW: 860 }; })() },
  { name: 'cap_phrase', comp: 'caption', bg: 'mug', state: (() => { const l = L({ cue: 13 }); return { t: l.at + .9, line: l, mode: 'phrase' }; })() },
  // ---- the title over Martin's plan at its first sight ----
  { name: 'title_up', comp: 'title', bg: 'sheet-first', state: { t: 2 } },
  { name: 'title_in', comp: 'title', bg: 'sheet-first', state: { t: .7 } },
  { name: 'title_out', comp: 'title', bg: 'sheet-first', state: { t: 2.95 } },
  { name: 'title_dark', comp: 'title', bg: 'sheet-first', state: { t: 2, tone: 'dark' } },
  // ---- Any system: over Theo's Lisbon desk, the Quorum hologram, the render box ----
  { name: 'any_bikeshop_desk', comp: 'any-system', bg: 'lisbon-desk', state: { t: 1.4 } },
  { name: 'any_swap_quorum', comp: 'any-system', bg: 'holo-quorum', state: { t: 2.2 } },
  { name: 'any_crew_quorum', comp: 'any-system', bg: 'holo-quorum', state: { t: 3.2 } },
  { name: 'any_swap2_render', comp: 'any-system', bg: 'holo-render', state: { t: 4.16 } },
  { name: 'any_render_render', comp: 'any-system', bg: 'holo-render', state: { t: 5.2 } },
  // ---- the end card: beat 1 (what he looks after, then the line), beat 2 (the card); over the Monday dusk desk ----
  { name: 'end_b1_open', comp: 'end-card', bg: 'dusk', state: { t: .62 } },
  { name: 'end_b1_bikeshop', comp: 'end-card', bg: 'dusk', state: { t: 1.3 } },
  { name: 'end_b1_swap', comp: 'end-card', bg: 'dusk', state: { t: 1.78 } },
  { name: 'end_b1_renderbox', comp: 'end-card', bg: 'dusk', state: { t: 3.5 } },
  { name: 'end_b1_writing', comp: 'end-card', bg: 'dusk', state: { t: 4.9 } },
  { name: 'end_b1_full', comp: 'end-card', bg: 'dusk', state: { t: 7.3 } },
  { name: 'end_b2_build', comp: 'end-card', bg: 'dusk', state: { t: 8.75 } },
  { name: 'end_b2', comp: 'end-card', bg: 'dusk', state: { t: 10.6 } },
  { name: 'end_desk_b1', comp: 'end-card', bg: 'dusk', state: { t: 7.3, ground: 'desk' } },
];

(async () => {
  const args = process.argv.slice(2);
  if (args[0] === 'list') { for (const v of VIEWS) console.log(v.name.padEnd(28), v.comp, v.bg || ''); return; }
  const views = VIEWS.filter(v => !args.length || args.some(a => v.name.includes(a)));
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  let errors = 0;
  page.on('pageerror', e => { errors++; console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors++; console.error('console:', m.text()); } });
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  let loaded = null;
  for (const v of views) {
    if (loaded !== v.comp) {
      await page.goto(require('url').pathToFileURL(path.join(HERE, v.comp + '.html')).href, { waitUntil: 'load' });
      await page.waitForSelector('body[data-ready="1"]', { timeout: 15000 });
      loaded = v.comp;
    }
    const bg = v.bg ? require('url').pathToFileURL(path.join(OUT, 'bg', v.bg + '.jpg')).href : null;
    const info = await page.evaluate((st, bg) => {
      document.documentElement.style.background = bg ? `#000 url("${bg}") 0 0 / 1920px 1080px no-repeat` : '#000';
      COMP.render(st);
      return COMP.rect ? COMP.rect() : null;
    }, v.state, bg);
    if (bg) await page.evaluate(src => new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = src; }), bg);
    await new Promise(r => setTimeout(r, 60));
    const out = path.join(OUT, v.name + '.jpg'), small = path.join(OUT, v.name + '_640.png');
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1920, height: 1080 } });
    fs.writeFileSync(out + '.tmp.png', png);                 // the 640 copy is scaled from the lossless frame
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out + '.tmp.png', '-vf', 'scale=640:360:flags=lanczos', small]);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out + '.tmp.png', '-q:v', '2', out]);
    fs.unlinkSync(out + '.tmp.png');
    console.log(v.name.padEnd(28), info ? `plate ${Math.round(info.x)},${Math.round(info.y)} ${Math.round(info.w)}x${Math.round(info.h)}` : '');
  }
  await browser.close();
  process.exit(errors ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
