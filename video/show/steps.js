/* The pitch, one entry per press of Next, in the order of .demo/pitch/SHOW_PLAN.md (its 19 steps; a film step whose
 * beats should wait for the presenter is split into one step per beat, so there are more entries than rows).
 *
 * Two kinds of step:
 *   film: [a, b]   plays the pitch film (video/show/scenes/, on Barnaby's film engine) from a to b seconds in real
 *                  time, then holds on b. The scenes register their beats by name (BEATS['F1.code'] = [a, b]), so the
 *                  times live beside the motion. A step that starts where the last one ended continues on the same
 *                  frame, and so does a film step after a live one (the film is under the view); any other jump fades
 *                  through the paper (cut: true skips that fade). Back lands on a step's held end.
 *   live: '<view>' shows one of the live views below, in an iframe loaded (hidden) when the show page opens, so it is
 *                  already connected when it fades in. Consecutive steps on the same view keep it on screen and only
 *                  move the presenter's notes on; a different view crossfades over it. live: true is live: 'app'.
 *                  On entering: a mock view (mock:<name>) is sent {type: 'replay'} and plays from its start (come
 *                  back to, by Back or a jump to an earlier step, {type: 'end'}: its settled last frame at once); the
 *                  replay view is sent {type: 'mock-play'} and plays by itself (ui/mock.js, when framed).
 * Fields, all optional but the kind:
 *   title  the step's name in the presenter view
 *   say    talking points (large in the presenter view; its first line shows as the "next" preview)
 *   do     the presenter's cue for a live step: what to click or say in the app, and when
 *   skip   true for a backup step: Next and Back pass over it; reach it from the presenter view's step list
 *   cut    true: a film step that jumps plays at once instead of fading through
 *
 * The first Next starts the show (step 1 plays) and the presenter view's timer. Before that the show page holds step
 * 1's first frame (Barnaby's title on the paper). Nothing on the show page ever names a step's kind. */

/** the live views, by name. Each loads once, hidden, when the show page opens; ?<name>=<url> on show.html overrides
 *  one for a run.
 *    app      Barnaby, live (`python -m barnaby serve`)
 *    replay   a recorded run (ui/mock.js), held until its step comes up (paused=1), cards approved by themselves
 *             (auto=1), so it plays with no click. fixture=<name> is ui/fixtures/<name>.json: compose-ghar is the
 *             Ghar run, and turn=4 starts it at the replies and resolves (turns 1 to 3 already on screen, as they
 *             will be in the live app by then), so it plays on into the habit and Compose. pace=talk paces it for
 *             the audience to read along: each message 2.5 s and a little a word, each card 3.2 s before it says
 *             yes, the Compose wait short; speed=2 only hurries the steps in between. About 57 s to "Done.".
 *    mock:*   the pages in video/show/mocks/ (1920x1080; {type: 'replay'} or R plays them again, {type: 'end'} or
 *             ?at=end is the settled last frame). One not written yet shows as blank paper. */
window.SHOW_LIVE = {
  app: 'http://127.0.0.1:8700/',
  replay: 'http://127.0.0.1:8700/?mock=1&fixture=compose-ghar&turn=4&paused=1&auto=1&speed=2&pace=talk',
  'mock:fabric': 'mocks/fabric.html',
  'mock:people': 'mocks/people.html',
  'mock:apispec': 'mocks/apispec.html',
  'mock:slack': 'mocks/slack.html',
};

/** the presenter view's timer: the target, amber from `warn`, red from `limit` (seconds) */
window.SHOW_TIMER = { target: 7 * 60, warn: 6 * 60, limit: 6 * 60 + 45 };

window.SHOW_STEPS = (B => [
  // 1. F0, who and what
  { title: 'Who and what', film: B['F0.intro'],
    say: '"I\'m Tani, and this is Barnaby."\nHe\'s a voice-first agent that looks after the software a business already runs and grows it, with your yes.\nBuilt on Synapse, for Track 4, open innovation.' },

  // 2 to 5b. F3, the four tracks, one at a time, then connected
  { title: 'Track 1', film: B['F3.track1'],
    say: 'Track 1: make a legacy app agent-ready, with Synapse\'s Auto mode.' },
  { title: 'Track 2', film: B['F3.track2'],
    say: 'Track 2: fuse many small functions into one smart tool, with Custom mode.' },
  { title: 'Track 3', film: B['F3.track3'],
    say: 'Track 3: a copilot across two systems, updated live with --discover.' },
  { title: 'Track 4, all four', film: B['F3.track4'],
    say: 'Track 4: open innovation, something new on Synapse.\nEach of these is a real job. A real business needs all of them, again and again: every time the system changes or someone asks for something new.' },
  // 5b. the four drawn together, and the line, only when the presenter says it
  { title: 'All four, connected', film: B['F3.connected'],
    say: '"So I built Barnaby to do all four, connected, by himself, when the system needs it, and he asks first."' },

  // 6a to 6d. F1 and F2 as one: the problem, a step per beat, each held while it's said
  { title: 'The problem: old code', film: B['F1.code'],
    say: 'Software outlives the people who wrote it.' },
  { title: 'The problem: three systems', film: B['F1.panels'],
    say: 'COBOL in bank ATMs, a retailer\'s orders service, your own side project from 2019.' },
  { title: 'The problem: Synapse', film: B['F1.synapse'],
    say: 'Synapse makes it agent-ready; someone still has to work it.' },
  { title: 'The problem: Barnaby', film: B['F1.barnaby'],
    say: '"Synapse makes your systems agent-ready. Barnaby is the agent. Let me show you."' },

  // 7 to 11, live
  { title: 'Connect', live: 'app',
    do: 'Click into Barnaby, then hold Space: "Barnaby, these are our orders service and our helpdesk. Look after them." (Not "Ghar and Co.": the listener mishears it.)',
    say: 'While he connects: Ghar & Co., two separate codebases. Synapse is reading both right now.\nHe starts with only what looks something up.' },
  { title: 'Ask, across both', live: 'app',
    do: 'Hold Space: "The Delhivery shipment to Bengaluru is three days late. Which customers are affected, and have any of them raised a ticket?"',
    say: 'That\'s the example question from your Track 3 problem statement.\nOne answer, from both systems.' },
  { title: 'Unlock', live: 'app',
    do: 'Hold Space: "Refund their shipping charges." Click "Yes, allow it". Say "yes" to each refund, or click each.',
    say: 'He knew a refund endpoint existed because Synapse had listed every endpoint.\nHe asks for that one key, and the rebuild takes under a second.\nMoney moves only with a yes.' },
  { title: 'Compose', live: 'replay',
    do: 'Nothing: it plays. About a minute, slow enough to read along.',
    say: '"This one\'s mocked: I can\'t run Compose on this machine today, and I\'ll tell you why in a minute."\nTwo replies, two resolves, and he notices the habit.\nSynapse\'s Custom mode fuses the helpdesk\'s own functions into one tool. That\'s Track 2, started by the agent.' },
  { title: 'Build, the ask', live: 'app',
    do: 'Click into Barnaby, then hold Space: "Which carrier has been late most often this month?"',
    say: 'The system can\'t answer that; nothing in its code can.\nSo he writes it.' },

  // 12. F4, while the build runs
  { title: 'Build explainer', film: B['F4.build'],
    do: 'Back to live when ready.',
    say: 'He works on a copy, so yours stays as it is.\nThe system\'s own tests run first, then he writes the code and its tests, then every test runs again.\nPlain words, and code needs a click, never a spoken yes.\nIt\'s one commit, and one click undoes it.' },

  // 12b. live, while the build still runs: it's an app, not a demo
  { title: 'A real app', live: 'app',
    do: 'Open Settings (the sliders, top right). Click Brain, Voice, What he can do, Approvals, Status. Close it.',
    say: 'While he works: this is an app you can install and use today, not a demo.\nBrain: your Claude Code login, an API key, or a model on your own machine.\nVoice: your mic and speaker, how he listens, and his own voice, run locally.\nWhat he can do: every key he\'s been given, and you can take any of it back.\nApprovals: what a spoken yes may do. Code always needs a click.\nStatus checks everything he needs. One command sets him up, and he\'s on GitHub.' },

  // 13. live
  { title: 'Build, the card', live: 'app',
    do: 'Open "See the change", then click "Yes, add it".',
    say: 'Merged, restarted, and Synapse\'s --discover found it.\nThat\'s Track 3\'s live update, and nobody pressed rebuild.\nThen the answer: Delhivery, with its late count.' },

  // 14. F5, Synapse at the centre (two beats, a step each)
  { title: 'Synapse at the centre', film: B['F5.rungs'],
    say: 'He has no tools of his own; every one comes from Synapse.' },
  { title: 'What we learned on 0.1.9', film: B['F5.learned'],
    say: 'Building this deep, we found seven edges in 0.1.9, each with a workaround that uses Synapse\'s own options.\nOne is live today: hosted Custom mode has returned a 404 since 30 Nov because its model was retired.\n"We filed it this afternoon."\nBarnaby can send Compose to Synapse\'s local Custom mode on your own model instead: same Synapse, your model. "That\'s your design doing its job."' },

  // 15 to 18, what's next (mocks)
  { title: 'One front door', live: 'mock:fabric',
    say: 'Today it\'s two systems for one person.\nNext, he\'s the front door to every system a company runs.' },
  { title: 'Keys per person', live: 'mock:people',
    say: 'Rohan can refund up to ₹500; above that, Asha decides.' },
  { title: 'Any API', live: 'mock:apispec',
    say: 'Systems you don\'t have the code for, with just their API description.\nIt grows as you use it.' },
  { title: 'Where teams talk', live: 'mock:slack',
    say: 'And in the chat your team already uses.' },

  // 19. F6, the close
  { title: 'Close', film: B['F6.close'],
    say: '"Synapse makes your systems agent-ready. Barnaby is the agent."\n"Every system deserves a butler. Even the old ones."\n"Thank you."' },
])(window.BEATS || {});
