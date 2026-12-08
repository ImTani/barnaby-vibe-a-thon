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
 *   at     the clock time (m:ss) to be at when the step starts; the presenter view shows it beside the timer
 *
 * The first Next starts the show (step 1 plays) and the presenter view's timer. Before that the show page holds step
 * 1's first frame (Barnaby's title on the paper). Nothing on the show page ever names a step's kind. */

/** the live views, by name. Each loads once, hidden, when the show page opens; ?<name>=<url> on show.html overrides
 *  one for a run.
 *    app      Barnaby, live (`python -m barnaby serve`)
 *    replay   a recorded run (ui/mock.js), held until its step comes up (paused=1), cards approved by themselves
 *             (auto=1), so it plays with no click. fixture=<name> is ui/fixtures/<name>.json: compose-ghar is the
 *             Ghar run, and turn=4 starts it at the replies and resolves (turns 1 to 3 already on screen, as they
 *             will be in the live app by then), so it plays on into the habit and Compose. pace=talk keeps it
 *             brisk up to the "make it one step" card (about 21 s; other cards say yes after 1.5 s), holds that card
 *             until the presenter clicks its yes (or presses Y in the replay), then reads along: about 10 s to "Done.".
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
  // The notes are in Tani's own words from the rehearsals, cut to what sells Barnaby: the live run gets the time.
  // at: where the clock should be when the step starts (the presenter view shows it). A line starting "→" is the
  // segue: say it, then press Next.

  // 1. F0, who and what
  { title: 'Who and what', film: B['F0.intro'], at: '0:00',
    say: 'Hello everybody, I\'m Tani, and this is Barnaby.\nHe\'s a voice-first agent that looks after the software a business already runs, and grows it. And he actually listens to you.\nBuilt on Synapse, for Track 4.\n→ Here\'s why Track 4.' },

  // 2 to 5b. F3, the four tracks, one at a time, then connected: a phrase each, no more
  { title: 'Track 1', film: B['F3.track1'],
    say: 'Track 1: make a legacy app agent-ready.' },
  { title: 'Track 2', film: B['F3.track2'],
    say: 'Track 2: fuse small functions into one smart tool.' },
  { title: 'Track 3', film: B['F3.track3'],
    say: 'Track 3: a copilot across two systems, updated live.' },
  { title: 'Track 4, all four', film: B['F3.track4'],
    say: 'Track 4: something new.\nEach of these is a real job, and a real business needs all of them, again and again.' },
  // 5b. the four drawn together, and the line, only when the presenter says it
  { title: 'All four, connected', film: B['F3.connected'], at: '0:30',
    say: 'So Barnaby does all four, connected, by himself, when the system needs it. And he asks first.\n→ Why does that matter?' },

  // 6a to 6d. F1 and F2 as one: the problem, a step per beat, each held while it's said
  { title: 'The problem: old code', film: B['F1.code'], at: '0:40',
    say: 'Because software outlives the people who wrote it.' },
  { title: 'The problem: three systems', film: B['F1.panels'],
    say: 'COBOL in bank ATMs, a retailer\'s orders service, your own side project from a few years back.' },
  { title: 'The problem: Synapse', film: B['F1.synapse'],
    say: 'Synapse makes it agent-ready. Someone still has to use it.' },
  { title: 'The problem: Barnaby', film: B['F1.barnaby'],
    say: 'That\'s Barnaby.\n→ Let\'s see him live.' },

  // 7 to 11, live
  { title: 'Connect', live: 'app', at: '1:00',
    do: 'Click into Barnaby, hold Space: "Barnaby, these are our orders service and our helpdesk. Can you look after them?" Let go and it sends. (Not "Ghar and Co.": the listener mishears it.)',
    say: 'His brain is whatever model you give him. Today it\'s Claude, through my Claude Code login.\nWhile he connects: two separate codebases, Ghar & Co.\'s orders service and its helpdesk. Synapse is reading both right now.\nAt first he can only look things up. Anything that changes something needs a key from me.\n→ So let\'s ask him something that needs both.' },
  { title: 'Ask, across both', live: 'app', at: '1:35',
    do: 'Hold Space: "The Delhivery shipment to Bengaluru is three days late. Which customers are affected, and have any of them raised a ticket?"',
    say: 'That\'s the example question from the Track 3 problem statement.\nThe late shipments, the three customers on them, who has written in, and whose desk each ticket is on. One answer, from both systems.\n→ They\'re owed something. Let\'s refund them.' },
  { title: 'Unlock', live: 'app', at: '2:10',
    do: 'Hold Space: "Barnaby, can we refund their shipping charges, please?" Click "Yes, allow it". Then say "yes" to each refund, or click each.',
    say: 'He can\'t refund yet, but Synapse listed every endpoint, so he knows the orders service can.\nHe asks me for that one key, in plain words. I allow it, and the rebuild takes under a second.\nMoney still moves only with a yes, every time.\nNow look at the end: he hasn\'t told the customers yet, and Rahul\'s ticket has nobody on it. That\'s context across both systems. A butler, not an API wrapper.\n→ So let\'s have him tell the customers.' },
  { title: 'Compose', live: 'replay', at: '3:10',
    do: 'It plays by itself, then stops at the "make it one step" card: click its yes yourself. It finishes on its own.',
    say: 'This part is a replay of a real run. I\'ll say why in a second.\nHe can\'t reply or close tickets yet, so he asks for those keys. Then he notices the habit: every reply is followed by a resolve.\nSynapse\'s Custom mode fuses a system\'s own functions into one new tool. Compose is Barnaby asking for that tool, himself. That\'s Track 2.\nWhy a replay: hosted Custom mode is down since the 30th of November, its model was retired. The local one needs a model API key, and today his brain is my Claude Code login.\nAt the card: a new tool needs a click, not just a spoken yes. Yes, make it one step.\n→ Back to live, with something the system can\'t answer at all.' },
  { title: 'Build, the ask', live: 'app', at: '3:50',
    do: 'Click into Barnaby, hold Space: "Barnaby, which carrier has been late most often this month?"',
    say: 'The system can\'t answer that. Nothing in its code can.\nSo he writes the code himself. He doesn\'t just use what Synapse gives him, he builds on it.\n→ That takes a minute, so here\'s how it works.' },

  // 12. F4, while the build runs
  { title: 'Build explainer', film: B['F4.build'],
    do: 'Next: Settings while he\'s still working. If his card is already up, press Next twice.',
    say: 'He works on a copy, so yours stays as it is.\nThe old tests run first, then he writes the code and its tests, and every test runs again.\nHe tells you in plain words. And code needs a click, never a spoken yes. One click undoes it.' },

  // 12b. live, while the build still runs: it's an app, not a demo. Pass it if the card is already up.
  { title: 'A real app', live: 'app',
    do: 'Only while he\'s still working: open Settings (the sliders, top right), click Brain, Voice, What he can do, Approvals. Close it.',
    say: 'While he works: this is a real app you can install today.\nBrain: Claude Code, an API key, or a model on your own machine.\nVoice: how he listens and speaks, run locally.\nWhat he can do: every key he holds, and you can take any of it back.\nApprovals: what a spoken yes may do.' },

  // 13. live
  { title: 'Build, the card', live: 'app', at: '5:00',
    do: 'Open "See the change", then click "Yes, add it".',
    say: 'A monthly courier lateness report. The old tests pass, his new ones pass, and the diff is right here.\nYes, add it.\nMerged, restarted, and Synapse\'s --discover picked up the new tool by itself. That\'s Track 3\'s live update.\nAnd there\'s our answer.\n→ So where does Synapse sit in all this?' },

  // 14. F5, Synapse at the centre (two beats, a step each)
  { title: 'Synapse at the centre', film: B['F5.rungs'], at: '5:30',
    say: 'Barnaby has no tools of his own. Every one comes from Synapse: Auto, endpoints, Custom mode, and --discover.\n→ And building on it this deep, we learned a few things.' },
  { title: 'What we learned on 0.1.9', film: B['F5.learned'],
    say: 'Seven edges in Synapse 0.1.9, each worked around with Synapse\'s own options.\nOne is live today: that hosted Custom mode 404. We filed it on the Synapse repo this afternoon.\n→ That\'s today. Here\'s what\'s next.' },

  // 15 to 18, the roadmap (mocks): a line each
  { title: 'One front door', live: 'mock:fabric', at: '6:00',
    say: 'Next, he\'s the front door to every system a company runs.' },
  { title: 'Keys per person', live: 'mock:people',
    say: 'People get their own keys: Rohan refunds up to ₹500, above that Asha decides.' },
  { title: 'Any API', live: 'mock:apispec',
    say: 'Systems you don\'t have the code for, from just their API description.' },
  { title: 'Where teams talk', live: 'mock:slack',
    say: 'And in the chat your team already uses.\n→ So, to wrap up.' },

  // 19. F6, the close
  { title: 'Close', film: B['F6.close'], at: '6:35',
    say: 'Synapse makes your systems agent-ready. Barnaby is the agent it makes them ready for.\nEvery system deserves a butler. Even the old ones.\nThank you.' },
])(window.BEATS || {});
