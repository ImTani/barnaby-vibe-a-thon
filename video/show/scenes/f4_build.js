/* F4, the Build explainer (SHOW_PLAN.md), on screen while the live build runs. One beat, one step (F4.build):
 * the seven steps of a build come in, quiet, then each is ticked in turn, about 40 s in all; then it holds.
 * The current step is in full ink, the ones to come are quieter. A side note joins when he starts writing code:
 * "The builder can only edit the copy and run the tests." A pure function of t. */
(function () {
  const START = 30, END = 72;
  const T = { head: 30.6, items: 30.9, itemGap: .08, first: 33.0, every: 5.8, note: 0, hold: 0 };
  const ITEMS = [
    'A copy of the orders service <span class="i3">(yours stays as it is)</span>',
    'Its own tests run first',
    'He writes the report and its tests',
    'Every test runs again',
    'Plain words, and he waits for your yes',
    'Merged and restarted',
    'Synapse <span class="mono">--discover</span> finds it',
  ];
  const TICK = ITEMS.map((_, i) => T.first + T.every * i);
  T.note = TICK[1];                                    // as he starts writing (item 3 comes up)
  T.hold = TICK[TICK.length - 1] + .8;
  LOOK.beat('F4.build', START + .3, T.hold);

  let caps, head, rows, rule, note;

  Scene({
    id: 'f4-build', start: START, end: END, drift: 0, fadeIn: .6, fadeOut: .6,

    build(root) {
      const g = LOOK.ground(root);
      caps = el('div', { cls: 'caps', text: 'Build', style: 'left:160px;top:118px' }, g);
      head = el('div', { cls: 'read b', text: 'What happens while he builds', style: 'left:160px;top:160px;white-space:nowrap' }, g);
      rows = ITEMS.map((html, i) => {
        const y = 316 + 84 * i;
        const row = el('div', { cls: 'abs', style: `left:160px;top:${y}px;width:1100px;height:60px` }, g);
        const box = LOOK.tickBox(row, 0, 4);
        const tx = el('div', { cls: 'body abs', html, style: 'left:76px;top:0;white-space:nowrap' }, row);
        return { row, box, tx };
      });
      rule = el('div', { cls: 'rl v', style: 'left:1320px;top:326px;height:150px' }, g);
      note = el('div', { cls: 'fact i2', text: 'The builder can only edit the copy and run the tests.', style: 'left:1356px;top:316px;width:404px' }, g);
    },

    render(t) {
      LOOK.settle(caps, t, T.head);
      LOOK.settle(head, t, T.head + .12);
      rows.forEach((r, i) => {
        LOOK.settle(r.row, t, T.items + i * T.itemGap);
        // quiet until its turn (from the tick before it), then full ink; ticked at its time
        const from = i ? TICK[i - 1] + .5 : T.first - 1.2;
        const on = easeInOutSine(P(t, from, .5));
        r.tx.style.opacity = LOOK.f4(.42 + .58 * on);
        r.box.style.opacity = LOOK.f4(.42 + .58 * on);
        LOOK.tickAt(r.box, t, TICK[i]);
      });
      LOOK.draw(rule, t, T.note, .6);
      LOOK.settle(note, t, T.note + .2);
    },
  });
})();
