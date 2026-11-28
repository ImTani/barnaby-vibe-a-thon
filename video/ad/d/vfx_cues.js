/* Concept D's VFX cue list: video/ad/d/cues.json (the clock) -> video/ad/d/vfx.json (what the VFX layer,
 * scenes/d_vfx.js, draws and when). A re-laid clock needs only a re-run:
 *
 *   node video/ad/d/vfx_cues.js            writes video/ad/d/vfx.json and prints the list
 *   node video/ad/d/vfx_cues.js --check    exits 1 if vfx.json is not what the clock gives (a stale list)
 *   node video/ad/d/vfx_cues.js --stills [--from=t0 --to=t1] > list.json
 *                                          the review stills for render.js at: each effect at its telling moment
 *
 * The rule (SCRIPT.md, "The VFX pass"): every effect lands on a hit (cues.json -> hits) or a cause (a click, a slam,
 * a reveal, a cut, a line's first words), and the proof beats stay clean and level. So nothing below is a typed time:
 * every entry names its cue ("from": hits.<name>, marks.<name>, voice.<key>, talk.<key>, grid) and its time is read
 * from the clock; the tables here are the design (which effect a cue gets, how strong, how long, where it is drawn).
 *
 * vfx.json
 *   clock    {file, version, duration, fps}: the clock it was made from (d_vfx.js warns when cues.json moves on)
 *   fx       [entry]: one per effect, sorted by time. Every entry has id, fx, from, and either t (an instant, with d its
 *            length in s) or a, b (a span). By fx:
 *     impact    t, frames (2): the anime impact frame (the whole stage posterised to black and white; the first frame
 *               negative)
 *     focus     t, d, tone ('light': black lines | 'dark': white lines), at (an anchor, below), n (how many lines)
 *     shake     t, d, amp (px at its peak): a decaying shake of the whole stage, a new offset every frame
 *     ca        t, d, amp (px): the RGB split, peaking on t, gone by t + d
 *     rays      a, b, at, color, k (strength), blend ('screen' default: light on a dark ground | 'normal': painted on a
 *               light one), mask ('window': not over the anchor's own box; 'box:<name>': not over a
 *               capture box; 'box': the evolution's text box; or a list of these): god rays behind it
 *     bloom     a, b, k, tint [r, g, b] (0-1), peak (the time it is brightest; default a): the bright parts glow
 *     particles a, b, kind ('motes' | 'sparks' | 'glints' | 'flakes'), at, burst (the time of a burst, if any), seed;
 *               sparks: settle (from then the embers slow and drift off the held card); glints: hold (from then twice
 *               the glints, bigger)
 *     ring      t, d, at, color: a shockwave ring (two rings and a flash) out of the anchor
 *     card      a, b, who, line ('|' starts a second brass block), slots [slot names, in order of preference: tl tr ml mr
 *               bl br (above the subtitles) bb rb (low) and bl2 br2 bb2 rb2 (stacked over the card in bl, br, bb, rb)],
 *               enter ('left' | 'right': the side it slides in from; default its own side of the frame), aside (from
 *               then the card steps aside: smaller, into its corner, dimmed, for what opens next)
 *     cutin     a, b, t (the click), hold (the held beat on the pressed frame after t), box (the capture box clicked):
 *               the fighting-game cut-in panel
 *     menacing  a, b, box (the capture box it floats around), seed: the ゴゴゴ
 *     slash     t, d, at, tone: a burst of speed lines on a panel's slash-in (at 'el:<selector>': on that element of the
 *               scene, else the frame's edges)
 *     smear     t, d, din: a whip-pan smear into the cut at t: the stage streaks out to the left over d, the new
 *               picture lands out of the blur over din (2 frames)
 *     spin      t, d, scene: the QUEST CLEARED banner spins in (the System comp's banner iframe, turned from here)
 *     starwipe  a, b, scene: a star iris closes on the QUEST CLEARED eyecatch into the cut at b
 *   anchors (at; 'a|b': the first found): 'centre' | 'el:<css selector>' (an element of the scene on screen) | 'click' (the pointer's click nearest t, in frame px, from the scene's own pointer and
 *            camera) | 'box:<name>' (a box of the capture on screen) | 'comp:<name>' (the window of a D comp on
 *            screen: system, card, evolution ...)
 *   quiet    [{a, b, kind, why}]: the proof beats ('proof') and the lines being said or read ('line'): no shake, no
 *            RGB split, no zoom blur, no impact frame, no smear inside one; an effect that would run into one decays
 *            before it starts (d_vfx.js adds every scene's own o.proof spans at run time)
 *   avoid    [{a, b, rect: [x, y, w, h], why}]: screen regions a character card must stay out of (the title slams)
 *   tones    {row prefix: 'light' | 'dark'}: the ground under each row (the focus lines' colour on a crash zoom)
 *   rules    what d_vfx.js adds from the scenes themselves: a zoom blur and focus lines on every crash zoom
 *            (DS.cam moves with ease 'crash'), centred on the zoom's fixed point.
 */
'use strict';
const fs = require('fs'), path = require('path');
const HERE = __dirname;
const CUES_FILE = path.join(HERE, 'cues.json'), OUT = path.join(HERE, 'vfx.json');
const C = JSON.parse(fs.readFileSync(CUES_FILE, 'utf8'));
const M = k => { const v = C.marks[k]; if (v == null) throw new Error('vfx_cues: no mark ' + k); return v; };
const has = k => C.marks[k] != null;
const HIT = Object.fromEntries(C.hits.map(h => [h.hit, h]));
const hit = k => { if (!HIT[k]) throw new Error('vfx_cues: no hit ' + k); return HIT[k].t; };
const voice = k => { const v = C.voice.find(x => x.key === k); if (!v) throw new Error('vfx_cues: no voice line ' + k); return v; };
// lines are found by key or by speaker, never by number (a re-laid clock may renumber them); a held line's press and
// bubble are the clock's talk entry for that line
const talkOf = v => { const k = C.talk.find(x => +x.line === +v.line); if (!k) throw new Error('vfx_cues: no talk beat for ' + v.key); return k; };
const firstOf = who => { const v = C.voice.filter(x => x.who === who).sort((a, b) => a.speech[0] - b.speech[0])[0]; if (!v) throw new Error('vfx_cues: no line for ' + who); return v; };
const BEAT = C.grid.beat, BAR = C.grid.bar, T0 = C.grid.t0;
const r3 = x => +(+x).toFixed(3);
const rowOf = t => C.scenes.find(s => t >= s.start - 1e-6 && t < s.end - 1e-6) || C.scenes[C.scenes.length - 1];
const row = p => { const s = C.scenes.find(x => x.prefix === p); if (!s) throw new Error('vfx_cues: no row ' + p); return s; };

/* ---- the design ------------------------------------------------------------------------------------------------ */
// the ground under each row, for the focus lines' colour (black lines on a light picture, white on a dark one)
const TONE = { cold: 'light', summon: 'dark', quest: 'dark', title: 'dark', ep1: 'light', qc1: 'light', ep2: 'light', qc2: 'light',
  ep3: 'light', qc3: 'light', ep4: 'light', evo: 'dark', proof: 'light', qc4: 'light', tue: 'light', next: 'dark', end: 'dark', post: 'light' };
const tone = t => TONE[rowOf(t).prefix] || 'light';
// the strengths: a slam is the top of the scale (the spec's "at most about 14 px")
const SLAM = { impact: 1, focus: .32, shake: [14, .42], ca: [9, .2] };
const PAL = { system: '#7CC8FF', brass: '#E8B860', gold: '#FFC94A', teal: '#5FF0D8', white: '#FFF4DC' };

const fx = [];
const add = (o) => { fx.push(o); return o; };
const inst = (id, f, t, from, x = {}) => add(Object.assign({ id, fx: f, t: r3(t) }, x, { from }));
const span = (id, f, a, b, from, x = {}) => add(Object.assign({ id, fx: f, a: r3(a), b: r3(b) }, x, { from }));
/** A slam's set: the impact frame, focus lines, the shake, the RGB split (each optional). */
function slam(name, t, from, o = {}) {
  const s = Object.assign({}, SLAM, o);
  if (s.impact) inst(name + '.impact', 'impact', t, from, { frames: 2 });
  if (s.focus) inst(name + '.focus', 'focus', t, from, { d: s.focus, tone: tone(t + .01), at: s.at || 'centre', n: s.n || 96 });
  if (s.shake) inst(name + '.shake', 'shake', t, from, { d: s.shake[1], amp: s.shake[0] });
  if (s.ca) inst(name + '.ca', 'ca', t, from, { d: s.ca[1], amp: s.ca[0] });
}
const kick = (name, t, from, amp, d = .24, ca = null) => {
  inst(name + '.shake', 'shake', t, from, { d, amp });
  if (ca) inst(name + '.ca', 'ca', t, from, { d: .18, amp: ca });
};
const split = (name, t, from, amp, d = .2) => inst(name + '.ca', 'ca', t, from, { d, amp });

/* ---- 1 the cold open: the fill (its crash zoom), the title slam (word by word: the last word on the slam), the two
 * stabs (the summoning ring lands, glows) ---------------------------------------------------------------------- */
split('cold_fill', hit('cold_fill'), 'hits.cold_fill', 5);
slam('cold_slam', hit('cold_slam'), 'hits.cold_slam');
kick('cold_stab1', hit('cold_stab1'), 'hits.cold_stab1', 6, .22, 4);
kick('cold_stab2', hit('cold_stab2'), 'hits.cold_stab2', 5, .22, 3);

/* ---- 2, 3 the summoning, the quest log: the System window opens (rays, bloom, motes), the quests window opens -- */
{
  const a = M('summon_system_in'), out = M('summon_system_out');
  split('summon_chime', hit('summon_chime'), 'hits.summon_chime', 5);
  span('summon_rays', 'rays', a, a + 1.25, 'marks.summon_system_in', { at: 'comp:system', color: PAL.system, k: .75, mask: 'window' });
  span('summon_bloom', 'bloom', a, a + .9, 'marks.summon_system_in', { k: .75, tint: [.55, .8, 1] });
  span('summon_motes', 'particles', a, out, 'marks.summon_system_in..summon_system_out', { kind: 'motes', at: 'comp:system', seed: 11 });
  const q = M('quest_window_in');
  span('quest_bloom', 'bloom', q, q + .6, 'marks.quest_window_in', { k: .45, tint: [.55, .8, 1] });
  split('quest_chime', hit('quest_chime'), 'hits.quest_chime', 3);
}

/* ---- 4 the title: BAR-NA-BY! on the first chorus (score_d.py: the chant on title_slam and the two beats after) -- */
{
  const t = hit('title_slam');
  span('title_bloom', 'bloom', t, t + 1.4, 'hits.title_slam', { k: .55, tint: [1, .82, .5], peak: t + .25 });
  // the brand's lockup: the shake only (no split on the name)
  ['BAR', 'NA', 'BY'].forEach((s, i) => kick('chant1_' + s, t + i * BEAT, `hits.title_slam + ${i} beat${i === 1 ? '' : 's'} (the chant)`, i === 2 ? 12 : 8, .26));
}

/* ---- 5 EP. 1: the slam; the scouter (its lock is a crash zoom; the squeal and the caption) ------------------------ */
slam('ep1_slam', hit('ep1_slam'), 'hits.ep1_slam');
split('ep1_scouter', hit('ep1_scouter'), 'hits.ep1_scouter', 4);
split('ep1_lock', hit('ep1_scouter_16ths'), 'hits.ep1_scouter_16ths', 5);
// the punchline (UNDER TWO!) lands on the squeal: the shake and the focus lines there
{
  const pl = has('ep1_punchline') ? M('ep1_punchline') : hit('ep1_squeal');
  slam('ep1_punchline', pl, has('ep1_punchline') ? 'marks.ep1_punchline (hits.ep1_squeal)' : 'hits.ep1_squeal', { impact: 0, shake: [12, .4], ca: [9, .22] });
}

/* ---- 6, 8, 10, 14 QUEST CLEARED: the eyecatch. The banner spins in, rays and bloom behind it, the System's motes,
 * a star iris out into the cut. ALL QUESTS CLEARED: the impact frame, bigger rays, the brass flakes, BAR-NA-BY! on
 * the final chorus (score_d.py: the bar line after qc4_chime + 0.1 and the two beats after) ------------------------ */
for (const k of [1, 2, 3, 4]) {
  const p = 'qc' + k; if (!has(p + '_in')) continue;
  const a = M(p + '_in'), b = M(p + '_out'), all = k === 4;
  split(p + '_chime', hit(p + '_chime'), `hits.${p}_chime`, all ? 7 : 5);
  inst(p + '_spin', 'spin', a, `marks.${p}_in`, { d: .46, scene: p });
  span(p + '_rays', 'rays', a, b, `marks.${p}_in..${p}_out`, { at: 'comp:system', color: all ? PAL.brass : PAL.system, k: all ? 1.1 : .8, mask: 'window' });
  span(p + '_bloom', 'bloom', a, Math.min(b, a + (all ? 1.1 : .7)), `marks.${p}_in`, { k: all ? .8 : .55, tint: all ? [1, .85, .55] : [.6, .82, 1] });
  span(p + '_motes', 'particles', a, b, `marks.${p}_in..${p}_out`, { kind: 'motes', at: 'comp:system', seed: 20 + k });
  span(p + '_wipe', 'starwipe', b - .3, b, `marks.${p}_out (the cut)`, { scene: p });
  if (all) {
    inst(p + '.impact', 'impact', a, `hits.${p}_chime`, { frames: 2 });
    span(p + '_flakes', 'particles', a, b, `marks.${p}_in..${p}_out`, { kind: 'flakes', at: 'comp:system', burst: r3(a), seed: 44 });
    const kc = T0 + Math.ceil((hit(p + '_chime') + .1 - T0) / BAR - 1e-9) * BAR;      // score_d.py bar_line_after
    ['BAR', 'NA', 'BY'].forEach((s, i) => kick('chant2_' + s, kc + i * BEAT, `grid: the bar line after hits.${p}_chime + ${i} beat${i === 1 ? '' : 's'} (the chant)`, i === 2 ? 12 : 8, .26, i === 2 ? 6 : 4));
  }
}

/* ---- 7 EP. 2: the slam; "Give him the key" (the cut-in) ---------------------------------------------------------- */
slam('ep2_slam', hit('ep2_slam'), 'hits.ep2_slam');
{
  // the click, then the held beat on the pressed frame (ep2_hold: the clock's click_hold), then out
  const c = M('ep2_key_click'), h0 = has('ep2_hold') ? M('ep2_hold') : c, hold = h0 - c + (C.beats.click_hold || 0);
  span('ep2_cutin', 'cutin', c - .26, c + hold + .3, 'marks.ep2_key_click, ep2_hold', { t: r3(c), hold: r3(hold), box: 'primary', label: 'Give him the key' });
  split('ep2_key_click', c, 'marks.ep2_key_click', 4, .16);
}

/* ---- 9 EP. 3: the slam; the hand-backs' manga panels (their slash-ins are the scene's); FU... SION... HA!, the
 * fused card held (the aura and the sparks settle over it) --------------------------------------------------------- */
slam('ep3_slam', hit('ep3_slam'), 'hits.ep3_slam');
for (const m of ['ep3_cut2', 'ep3_cut3']) if (has(m)) inst(m + '_smear', 'smear', M(m), 'marks.' + m, { d: .21, din: r3(2 / 24) });
// (the panels' slash-ins carry their own burst of focus lines in the scene (d4.js mangaPage): no second burst here)
{
  const fu = hit('ep3_fu'), sion = hit('ep3_sion'), ha = hit('ep3_ha'), out = M('ep3_fusion_out'), held = has('ep3_fused_hold') ? M('ep3_fused_hold') : ha;
  kick('ep3_fu', fu, 'hits.ep3_fu', 6, .26, 5);
  kick('ep3_sion', sion, 'hits.ep3_sion', 9, .3, 7);
  slam('ep3_ha', ha, 'hits.ep3_ha', { at: 'click', shake: [14, .45], ca: [12, .22] });
  inst('ep3_ha_ring', 'ring', ha, 'hits.ep3_ha', { d: .62, at: 'click', color: PAL.gold });
  span('ep3_ha_bloom', 'bloom', ha, Math.max(ha + .6, out), 'hits.ep3_ha..marks.ep3_fusion_out', { k: .3, tint: [1, .85, .45] });
  // the sparks: embers from FU, the burst on HA!, and through the held fused card a slow settle of embers off it
  span('ep3_sparks', 'particles', fu, out, 'hits.ep3_fu..marks.ep3_fusion_out', { kind: 'sparks', at: 'box:card|box:kept', burst: r3(ha), settle: r3(held), seed: 33 });
}

/* ---- 11 EP. 4: the slam; the menacing through "That one needs your click, Martin..."; the card's swell, the
 * activation on the click ("Yes, add it": the cut-in, the ring, the impact) --------------------------------------- */
slam('ep4_slam', hit('ep4_slam'), 'hits.ep4_slam');
{
  const v = voice('ep4_needs');
  span('ep4_menacing', 'menacing', v.speech[0] - .25, M('ep4_spell_in') - .04, 'voice.ep4_needs..marks.ep4_spell_in', { box: 'card', seed: 7 });
  const sw = hit('ep4_swell'), c = M('ep4_add_click'), so = M('ep4_spell_out');
  const act = has('ep4_activated') ? M('ep4_activated') : c + (C.beats.click_hold || 0), hold = act - c;
  // the spell card: glints on it from the draw; the activation's burst on the click and, across its held beat to the
  // evolution, twice the glints and its own rays (teal, from behind it, not over the real Build card); the bloom
  // swells into the click and stays up through the hold
  span('ep4_glints', 'particles', M('ep4_spell_in'), so, 'marks.ep4_spell_in..ep4_spell_out', { kind: 'glints', at: 'comp:card', burst: r3(c), hold: r3(c), seed: 55 });
  span('ep4_activation_rays', 'rays', c, so, 'marks.ep4_add_click..ep4_spell_out (the activation held)', { at: 'comp:card', color: '#12B79E', k: .9, mask: ['window', 'box:card'], blend: 'normal' });
  span('ep4_swell_bloom', 'bloom', sw, so, 'hits.ep4_swell..marks.ep4_spell_out', { k: .7, tint: [.7, 1, .95], peak: r3(c) });
  slam('ep4_stab', c, 'marks.ep4_add_click (hits.ep4_stab)', { at: 'click', shake: [14, .42], ca: [12, .22] });
  inst('ep4_ring', 'ring', c, 'marks.ep4_add_click', { d: .6, at: 'click', color: PAL.teal });
  span('ep4_cutin', 'cutin', c - .26, act + .3, 'marks.ep4_add_click, ep4_hold..ep4_activated', { t: r3(c), hold: r3(hold), box: 'primary', label: 'Yes, add it' });
}

/* ---- 12 the evolution: the reveal ------------------------------------------------------------------------------ */
{
  const rv = hit('evo_reveal'), out = M('evo_out');
  slam('evo_reveal', rv, 'hits.evo_reveal', { focus: 0, shake: [10, .34], ca: [8, .2] });
  span('evo_rays', 'rays', rv, out, 'hits.evo_reveal..marks.evo_out', { at: 'comp:evolution', color: PAL.white, k: .7, mask: 'box' });
  span('evo_bloom', 'bloom', rv, rv + .8, 'hits.evo_reveal', { k: .45, tint: [1, .95, .8] });
}

/* ---- 15 Tuesday: the freeze (the harmonics); 16 Next time: its title slam -------------------------------------- */
kick('tue_freeze', hit('tue_harmonics'), 'hits.tue_harmonics', 7, .24, 7);
slam('next', hit('next_chime'), 'hits.next_chime');

/* ---- the character cards, at each one's first words ----------------------------------------------------------- */
{
  // a fast reader's time for the name and the line (0.25 s a word and 0.6 s, at least 1.8 s); one card at a time: a
  // card is gone (its slide out included) before the next comes in, and says so when that cuts its reading time
  const words = (who, line) => 1 + line.replace(/[|]/g, ' ').split(/\s+/).filter(Boolean).length;
  const read = (who, line) => Math.max(1.8, .25 * words(who, line) + .6);
  const cards = [];
  const card = (who, line, a, from, slots, x = {}) => cards.push(Object.assign({ who, line, a, from, slots, want: read(who, line) }, x));
  const theo = firstOf('Theo'), martin = firstOf('Martin'), priya = firstOf('Priya');
  // the opening, one thing at a time: Theo's card has the frame to itself until the System window opens; then it
  // slides aside (smaller, into the corner, dimmed) and stays readable until Barnaby's card comes in
  card('THEO', 'Wrote it at 14.|Off to Lisbon.', has('summon_card_theo') ? M('summon_card_theo') : talkOf(theo).bubble,
    has('summon_card_theo') ? 'marks.summon_card_theo' : `talk.${theo.key}.bubble (his first bubble)`, ['bs', 'bb', 'bl', 'ml'],
    has('summon_system_in') ? { aside: r3(M('summon_system_in')) } : {});
  // Barnaby's card slides out from the System window's side: the window is what announces him
  card('BARNABY', 'Butler. Just summoned.', has('summon_card_barnaby') ? M('summon_card_barnaby') : M('summon_summoned'),
    has('summon_card_barnaby') ? 'marks.summon_card_barnaby' : 'marks.summon_summoned (the summoning)', ['bs', 'bb', 'bl', 'tl'], { enter: 'right' });
  card('MARTIN', 'Owner. Does not do computers.', talkOf(martin).press, `talk.${martin.key}.press (his first press)`, ['mr', 'ml', 'tr']);
  card('PRIYA', 'Day one. Two wheel builds.', talkOf(priya).press, `talk.${priya.key}.press (her first press)`, ['tr', 'mr', 'tl', 'ml']);
  cards.sort((p, q) => p.a - q.a).forEach((k, i) => {
    const nx = cards[i + 1], b = Math.min(k.a + k.want, nx ? nx.a - .04 : Infinity, C.duration);
    if (b - k.a < k.want - .01) console.warn(`  note: ${k.who}'s card has ${(b - k.a).toFixed(2)} s before the next card, under its reading time ${k.want.toFixed(2)} s (${words(k.who, k.line)} words)`);
    const x = { who: k.who, line: k.line, slots: k.slots, read: r3(k.want) }; if (k.enter) x.enter = k.enter; if (k.aside != null) x.aside = k.aside;
    span('card_' + k.who.toLowerCase(), 'card', k.a, b, k.from, x);
  });
}

/* ---- the quiet: proof beats and lines ------------------------------------------------------------------------- */
const quiet = [];
const Q = (a, b, kind, why) => { if (b > a) quiet.push({ a: r3(a), b: r3(b), kind, why }); };
const qm = (x, y, why) => { if (has(x) && has(y)) Q(M(x), M(y), 'proof', why); };
qm('ep1_jobs', 'ep1_scouter_in', 'the answer (the jobs due)');
qm('ep2_key_card', 'ep2_key_click', 'the key card');
qm('ep2_key_fitted', 'ep2_order_card', 'the key fitted');
qm('ep2_order_card', 'ep2_order_click', 'the order card');
qm('ep2_receipt', 'ep2_box_out', 'the receipt');
for (const k of [1, 2, 3]) qm(`ep3_hb${k}_card`, `ep3_hb${k}_ready`, `hand-back ${k}: the card and its steps`);
qm('ep3_tickets', 'ep3_offer_card', 'the tickets');
if (has('ep3_offer_card') && has('ep3_fu')) Q(M('ep3_offer_card'), M('ep3_fu') - .02, 'proof', 'the offer card');
qm('ep3_tom_card', 'ep3_tom_click', "Tom's card");
qm('ep3_cafe', 'qc3_in', 'the cafe phone');
if (has('ep4_soon_zoom')) Q(M('ep4_soon_zoom') + .3, talkOf(voice('ep4_can_do')).press, 'proof', 'the coming-soon page');
qm('ep4_offer', 'ep4_card', 'the plan ticks (on a copy)');
qm('ep4_card', 'ep4_spell_in', 'the Build card');
qm('proof_in', 'proof_out', 'the hour bars, the reassign, the Reports page');
qm('ep3_fused_hold', 'ep3_fusion_out', 'the fused card, held');
qm('ep4_activated', 'ep4_spell_out', 'the spell card, activated and held');
qm('end_in', 'end_out', 'the end card (in silence)');
for (const v of C.voice) Q(v.speech[0] - .15, v.speech[1] + .2, 'line', `${v.who}'s line ${v.key}`);
quiet.sort((x, y) => x.a - y.a);

/* ---- the regions the cards stay out of ------------------------------------------------------------------------ */
const avoid = [];
for (const o of C.overlays) {
  if (o.kind !== 'title' || o.id === 'title') continue;
  // the episode titles slam over the top left (DS.slam anchor 'tl' at 70, 34); the cold title and Next time low left
  const rect = /^ep\d_title$/.test(o.id) ? [30, 0, 1330, 360] : [0, 520, 1560, 560];
  avoid.push({ a: r3(o.in), b: r3(o.out), rect, why: 'overlays.' + o.id });
}
for (const o of C.overlays) if (o.kind === 'window' && o.id === 'summon_system') avoid.push({ a: r3(o.in), b: r3(o.out), rect: [880, 450, 1000, 560], why: 'overlays.summon_system (its status window)' });
// the quest log's own windows (readme.html's Notepad at [170, 150, 1580]; the quests window at x 52, y 64, w 1060)
for (const o of C.overlays) if (o.id === 'quest_readme') avoid.push({ a: r3(o.in), b: r3(o.out), rect: [160, 140, 1610, 615], why: 'overlays.quest_readme (the Notepad)' });
for (const o of C.overlays) if (o.id === 'quest_window') avoid.push({ a: r3(o.in), b: r3(o.out), rect: [40, 50, 1090, 520], why: 'overlays.quest_window (the quests)' });

fx.sort((x, y) => (x.t != null ? x.t : x.a) - (y.t != null ? y.t : y.a) || x.id.localeCompare(y.id));
const out = {
  about: 'Concept D VFX cue list, generated by video/ad/d/vfx_cues.js from video/ad/d/cues.json: do not edit by hand (re-run the script). Format: the script\'s top comment and scenes/d_vfx.js.',
  clock: { file: 'video/ad/d/cues.json', version: C.version, duration: C.duration, fps: C.fps || 24 },
  rules: {
    zoomblur: 'every crash zoom in the scenes (DS.cam moves with ease crash): a radial blur over its length, centred on the zoom\'s fixed point, as strong as the zoom is fast',
    crashfocus: 'focus lines on every crash zoom (0.3 s), unless a slam already draws them within 0.08 s',
    proof: 'every scene\'s own o.proof spans are quiet spans too (kind proof)',
  },
  tones: TONE, fx, quiet, avoid,
};
const text = JSON.stringify(out, null, 1) + '\n';
if (process.argv.includes('--stills')) {
  // the review list for render.js at: one still at each effect's telling moment, on the film's frames, named by the
  // effect (the cues the stills land on are the clock's, so a re-laid clock re-times them too)
  const F = x => Math.round(x * 24) / 24, seen = new Map();
  const at = (name, t) => { const k = F(t).toFixed(6); if (!seen.has(k)) seen.set(k, [name, +k]); };
  for (const e of fx) {
    const T = e.t != null ? e.t : e.a;
    const first = Math.ceil(T * 24 - 1e-4) / 24;
    if (e.fx === 'impact') { at(e.id + '_neg', first); at(e.id + '_pos', first + 1 / 24); }
    else if (e.fx === 'focus' || e.fx === 'ca' || e.fx === 'shake') at(e.id, first + 1 / 24);
    else if (e.fx === 'smear') { at(e.id + '_out', e.t - .05); at(e.id + '_land', e.t + .01); }
    else if (e.fx === 'cutin') { at(e.id + '_in', e.a + .06); at(e.id + '_click', e.t + .03); if (e.hold) at(e.id + '_hold', e.t + e.hold * .6); at(e.id + '_out', e.b - .05); }
    else if (e.fx === 'slash') { at(e.id, e.t + .05); at(e.id + '_b', e.t + .16); }
    else if (e.fx === 'card') { at(e.id + '_in', e.a + .1); at(e.id, e.a + .8); }
    else if (e.fx === 'spin') { at(e.id, e.t + .12); }
    else if (e.fx === 'starwipe') { at(e.id + '_a', e.a + .15); at(e.id + '_b', e.b - .06); }
    else if (e.fx === 'ring') at(e.id, e.t + .15);
    else if (e.fx === 'menacing') { at(e.id + '_in', e.a + .4); at(e.id, (e.a + e.b) / 2); }
    else if (e.fx === 'particles') at(e.id, e.burst != null ? e.burst + .2 : (e.a + e.b) / 2);
    else if (e.fx === 'rays' || e.fx === 'bloom') at(e.id, e.a + .35);
  }
  const lo = +(process.argv.find(a => a.startsWith('--from=')) || '--from=0').slice(7), hi = +(process.argv.find(a => a.startsWith('--to=')) || '--to=1e9').slice(5);
  const list = [...seen.values()].filter(x => x[1] >= lo && x[1] < hi).sort((a, b) => a[1] - b[1]).map((x, i) => [String(i + 1).padStart(3, '0') + '_' + x[0].replace(/[^a-z0-9_]+/gi, '_'), x[1]]);
  process.stdout.write(JSON.stringify(list) + '\n'); process.exit(0);
}
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== text) { console.error('vfx.json is stale: re-run node video/ad/d/vfx_cues.js'); process.exit(1); }
  console.log('vfx.json matches the clock (' + C.version + ')'); process.exit(0);
}
fs.writeFileSync(OUT, text);
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
for (const e of fx) console.log(`${(e.t != null ? fmt(e.t) : fmt(e.a) + '-' + fmt(e.b)).padEnd(17)} ${e.fx.padEnd(10)} ${e.id.padEnd(22)} ${e.from}`);
console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${fx.length} effects, ${quiet.length} quiet spans, ${avoid.length} avoid regions (clock ${C.version})`);
