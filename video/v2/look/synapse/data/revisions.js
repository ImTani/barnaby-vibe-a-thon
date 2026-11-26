/* SYNAPSE ON THE PLAN: the facts the title block and the revision table print. Loaded after ../../worlds/data/building.js,
   story.js and ../../worlds2/data/canon.js; adds four moments to WORLDS.moments and nothing else.

   Every figure here is a PLACEHOLDER from the current recorded run. When the film run is frozen
   (film/assets/film-run.json) this is the one file to re-derive: times, counts, files, flags.

   The four revisions follow the film's four steps (Ask, Unlock, Compose, Build). Synapse draws each one; the APPROVED
   column is who said yes (Theo commissioned the first survey; Martin gives every key and every change after it). */
(function () {
  const W = window.WORLDS, M = W.moments;

  // what is true on the plan when each revision is stamped (WORLDS.state reads these)
  M.synAsk = { when: 'Mon 23 Nov 2026, 08:54', given: [], built: false, passage: false };
  M.synUnlock = { when: 'Mon 23 Nov 2026, 08:55', given: ['create_purchase_order'], built: false, passage: false };
  M.synCompose = { when: 'Mon 23 Nov 2026, afternoon', given: ['create_purchase_order', 'notify', 'update_status'], built: false, passage: true };
  // the Build uses canon's own 'build' moment (16:16): three keys, the passage, the Workload room new

  W.synapse = {
    // the title block (labelled fields; no separators)
    title: { drawnBy: 'Synapse CLI', from: 'Theo’s code, 9 files', as: 'an MCP server' },
    revs: [
      { rev: 'A', step: 'Ask', kind: 'a survey', change: '23 things, 6 open', flag: '--auto', time: '0.48 s', who: 'Theo', hand: 'theo', when: 'Thu 21:47', moment: 'synAsk' },
      { rev: 'B', step: 'Unlock', kind: 'a key', change: 'Ordering', flag: '--endpoints', time: '0.4 s', who: 'Martin', hand: 'martin', when: 'Mon 08:55', moment: 'synUnlock' },
      { rev: 'C', step: 'Compose', kind: 'a passage', change: 'Hand back a bike', flag: '--custom', time: '45 s', who: 'Martin', hand: 'martin', when: 'Mon pm', moment: 'synCompose' },
      { rev: 'D', step: 'Build', kind: 'a new room', change: 'Workload', flag: '--discover', time: '0.41 s', who: 'Martin', hand: 'martin', when: 'Mon 16:16', moment: 'build' },
    ],
  };

  /* counts at a moment: things found (23, 24 once Workload exists), open (filled dots), by key (rings, the one he's
     asking for included), kept shut */
  W.synapse.counts = momentId => {
    const st = W.state(momentId), c = { open: 0, key: 0, shut: 0, things: 0 };
    st.forEach(a => {
      if (a.state === 'planned') return;
      c.things++;
      if (a.state === 'lit' || a.state === 'new') c.open++;
      else if (a.state === 'shut') c.shut++;
      else c.key++;
    });
    return c;
  };
})();
