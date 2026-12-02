# Walkthrough: Barnaby on the real app

## What this is

Barnaby is a voice-first agent you point at any codebase: Synapse turns the repo's HTTP API into tools, and Barnaby
answers, acts with your say-so, and grows what the system is missing. This page is the tour for developers, then the
script for recording a walkthrough of the real app, live, on Theo's 2009 bike-shop back office.

Barnaby is a real agent, so his wording changes from run to run. His lines quoted here come from a real run on 28 Nov
(`scripts/demo_check.py`, 16/16). Labels in "quotes" are the app's exact text (`ui/index.html`, `ui/app.js`,
`ui/settings.js`).

## What's in it for developers

| What | How it works | Where |
|---|---|---|
| **Bring your own repo** | Give him a repo path and the URL its API runs at ("Connect a system", or just tell him). Synapse reads the code and generates an MCP server for that system. Barnaby has no system tools of his own: only Synapse-made ones, plus his growth tools. | `barnaby/synapse.py`, `barnaby/systems.py` |
| **Ask** | To start, he gets only the read-only tools (6 of the shop's 23). | `barnaby/systems.py` (`connect`) |
| **Unlock** | Synapse already found an endpoint that would do it: he asks for the key, then rebuilds the server with `--endpoints`. Under a second. | `barnaby/systems.py` (`expose`) |
| **Compose** | Synapse's local Custom mode (`build --custom --local -q`) fuses a chain of the repo's own functions into one skill, served as its own MCP server. It runs on Barnaby's own model provider and model, with no Synapse key and no `synapse init`; Synapse's hosted Custom mode is the other choice in Settings, and fails upstream for now. When the same chain repeats, he offers it (habit detection). | `compose_route` and `build_custom` in `barnaby/synapse.py`; `habits` in `barnaby/toolkit.py` |
| **Build** | Nothing in the code can do it: a git worktree on a new branch, the repo's own tests first (the baseline), then a builder agent confined to the worktree (pytest is the only command it may run) writes the endpoint and new tests. Every test runs again, he explains it in plain words, and it merges (`--ff-only`) only on your click. Then a restart and `synapse build --discover`. The receipt says how to undo it: "Revert commit …". | `barnaby/build.py` |
| **The approval policy** | Tiers, below. Every card is plain words first, with the endpoint and arguments folded under "Technical detail". A card's wording is worked out from the endpoint, its docstring and the records he has seen, never by a model. | `barnaby/policy.py`, `barnaby/toolkit.py`, the cards in `ui/app.js` |
| **The Synapse 0.1.9 fix-up pass** | Restores parameter types and required flags, returns the API's error body instead of hiding it, redirects Synapse's home into this repo, moves the generated servers out of the repo it reads, and runs them on a pinned runtime (`mcp==1.30`). Auditable: Synapse's original output is kept beside each fixed server (`server.synapse.py`). | `fixup` in `barnaby/synapse.py`; `runtime/mcp-servers` |
| **Voice** | A Pipecat bot that listens with local Whisper by default (or a sherpa streaming server, or Groq) and speaks with a Kokoro British voice. Only the core may use it: a per-launch token and a loopback Host. While you hold to talk, your words appear in the composer: word by word as he hears them with sherpa (partial transcripts travel as RTVI messages over the WebRTC data channel), a phrase at a time with Whisper or Groq. The core works text-only too. | `voice/bot.py`, `voice/guard.py`, `voice/sherpa_stt.py`, `voice/bridge.py`, `ui/voice.js` |
| **Bring your own model** | OpenRouter is selected in Settings on a new install; the Pydantic AI worker, the Build writer and Compose use the chosen provider. OpenAI, Anthropic, Gemini, Groq and Ollama are also available. A Claude Code login is an optional alternative. Keys stay in the gitignored `.barnaby/secrets.json`; the browser sees only whether each is saved and, at most, its last four characters. Scripted-model tests exercise real MCP and git boundaries; a live provider run needs your key. | `barnaby/worker.py`, `barnaby/worker_byom.py`, `barnaby/build_writer.py`, `barnaby/toolkit.py`, `barnaby/store.py` |
| **Everything is an event** | Every step goes on an event bus, streamed over SSE to the display and the voice bridge. So the app shows the request pinned above its answer ("You asked"), labelled waits, the build as a live checklist, receipts, result stickers, and **Changes**: every change to what he can do, with when and whose yes. | `barnaby/events.py`, `barnaby/server.py` (`/api/events`), `ui/app.js` |
| **"What he can do"** | Opens on a floor plan of the system: each area a room with an open-of-total count, locked rooms hatched with a padlock, a key at the door of each room you gave him a key to, "New" on a piece he built, a dashed passage for a shortcut. The shop has a hand-drawn plan; any other system is laid out automatically, one room per area. | `ui/plans.js`, `floorPlan` in `ui/app.js` |
| **Conversations** | "New conversation" keeps the chat context of the one you leave and restores one you reopen (`POST /api/conversation`); keys, shortcuts and Changes stay. | `barnaby/server.py`, `ui/app.js` |
| **Replay and film modes** | `?mock=1` replays a recorded real run with no agent and no shop; `?film` is the deterministic frame-by-frame mode the demo video was captured in. | `ui/mock.js`, `ui/fixtures/demo-run.json`, `ui/app.js` |
| **Tests** | 198 Python tests for core, providers, Settings, Build and undo, Compose, keys, the guards and voice, plus headless UI suites for the app and Settings, a live-words end-to-end check, and `scripts/demo_check.py`: the whole story on the real stack, no mocks, checked against the shop's own API and git history, plus that nothing he said aloud used the machine's words. 16/16 on 28 Nov, on the Claude Code login. | `tests/`, `tests/ui/check_app.js`, `tests/ui/check_settings.js`, `tests/voice/e2e_live_words.js`, `scripts/demo_check.py` |

**The tiers** (`barnaby/policy.py`):

| Tier | What | Gate |
|---|---|---|
| read | any GET | none |
| write | an order, a text, a change to a record, using a shortcut | a card: a spoken "yes" or a click |
| grow | a key (Unlock), a shortcut (Compose) | a click; a spoken yes doesn't count |
| build | code he wrote | a click, after the tests pass |
| denied | the deny-list (`DELETE /api/jobs/{job_id}` on the shop) | never |

**The numbers, from two real runs** (`demo_check`, every card approved automatically):

| | 26 Nov (the README's run table) | 28 Nov (quoted on this page) |
|---|---|---|
| Endpoints found / open to start | 23 / 6 | 23 / 6 |
| Unlock rebuilds | 0.33 to 0.36 s | 0.37 to 0.50 s |
| Compose (Synapse's hosted Custom mode, before its model was retired on 30 Nov) | 45 s | 15 s |
| Build: checks | 23 pass: Theo's 19 and 4 new | 23 pass: Theo's 19 and 4 new |
| Build: the change | 3 files, +100 lines | 3 files, +135 lines |
| Build beat, end to end | 94.6 s | 103.0 s |

The builder writes the code afresh each time, so the line counts and the number of new tests vary.

## Setup

Install everything once with `bash scripts/setup.sh --voice` (PowerShell: `.\scripts\setup.ps1 -Voice`), or by hand
as in the README's [Run it](../README.md#run-it). You need Windows 11 with Git, Node.js 26 LTS (24 is the floor) and
uv 0.13.6 or later, which fetches Python 3.14.10 for the app into the repo. `--voice` adds the voice runtime, spaCy's
English model and Kokoro's files; `--dry-run` shows what would run, and `--reset` recreates the demo world. Everything
stays inside the repo.

**In-app setup:** open the sliders button in the top bar. A new install opens Settings automatically.

- **Brain:** choose a provider (OpenRouter is selected initially), paste your key and choose a model. Test sends a
  short question. A Claude Code login is available as an optional alternative.
- **Synapse:** nothing to add for the Compose beat: "Compose with" is "Barnaby’s model provider (no Synapse key
  needed)", on the brain's model unless you set a "Compose model". Its "Test" checks that Compose can run without
  composing anything. If it says "Not ready", hand Tom’s bike back the long way and skip “make it a single step”.
  Compose on a provider is tested only up to the provider request, so rehearse this beat before you record.
- **Voice:** choose the "Listening engine" ("Whisper on this computer", "A sherpa server", or "Groq in the cloud"),
  and for Whisper its model, device (Auto, CUDA or CPU) and language. Pick the microphone ("Test the microphone"
  shows its level), echo cancellation and noise suppression, the speaker ("Play a test sound"), "Hands-free" and the
  "Wake phrase", his voice by name (or "Custom blend…") and his speed. "Hear his voice" previews it; then, under
  "Voice service", "Start" (the "Check" row's "Test" says whether everything voice needs is installed). Local Whisper
  downloads the selected model into the repo on first use.
- **Approvals:** leave “Approve without asking” off while recording. Orders and records can accept a spoken yes;
  keys, shortcuts and code still require a click.
- **Status:** resolve any missing runtime or voice files before recording ("Check again" re-runs the checks).
  Settings also lets you "Re-scan" or "Disconnect" a system (Systems), and "Take the key back", "Remove" a shortcut
  or "Undo" something he built (What he can do). All but Re-scan ask for a confirm; an undo runs the system's checks
  first.

An optional `.env` can still configure everything; exported process variables override in-app settings.

**Terminal 1**, the app, from the repo root in Git Bash (in PowerShell, `. scripts/env.ps1` instead of the first line):

```bash
source scripts/env.sh                                          # keeps every cache inside the repo
.venv/Scripts/python scripts/demo_reset.py --today 2026-11-23  # fresh shop, Theo's history; Barnaby forgets it all
.venv/Scripts/python -m barnaby serve                          # the app on http://127.0.0.1:8700
```

`--today 2026-11-23` makes the shop's "today" the story's Monday, so "tomorrow" is Tue 24 Nov, as in the film and the
28 Nov run. Without it, "today" is the Monday of the current week. You don't start the shop: Barnaby starts it on
http://127.0.0.1:8101 when you introduce it (beat 1).

**Voice is optional.** Start it with **Settings → Voice → Start** after installing its separate runtime and
Kokoro files. Without it, type; the app still works. You can also start the bot by hand in another terminal
(`runtime/voice/.venv/Scripts/python voice/bot.py -t webrtc --port 7860`): it makes its own token and writes it to
`.demo/barnaby/voicebot-hand.json`, where the core finds it. Barnaby uses that bot but never stops or restarts it,
so stop and restart it there when voice settings change.

## Recording plan

About 10 to 12 minutes raw, about 4 minutes once the waits are cut.

### The screen

Record at 1920 × 1080, Windows display scaling at 100%, light theme (the default).

| Where | What | Size and zoom |
|---|---|---|
| Right | Barnaby, http://127.0.0.1:8700 | about 1120 px wide, browser zoom 100%. Keep the page at least 960 px wide: below that the side panel (with Changes) folds away. |
| Left | Theo's back office, http://127.0.0.1:8101 (load it after beat 1) | about 800 px wide, browser zoom 80%, so his 980 px page fits |
| A corner | your face cam (optional) | small, bottom left over the shop; record it as its own source if you can, so the edit can move it |

The shop's tables are small at that size: punch in on the row that changed in the edit (1080p holds up to about
150%). If your screen is bigger than 1080p, record at its full size and export at 1080p, so the punch-ins stay sharp.
Use a browser profile with no bookmarks bar or extensions, and turn notifications off. Don't record `?mock=1`, `?film`
or `?skin=classic`: those aren't the live app.

**Mic and sound:** a close mic, headphones on (so his voice doesn't reach your mic), and record your mic and the
system audio, on separate tracks if your recorder can. His voice comes out of the browser tab.

### Before you roll

1. **Sound check first**, because anything you say to him lands in the thread: reload the app, hold Space and say
   "Barnaby, are you there?". The first hold asks for the microphone and the button reads "Connecting…".
2. **Reset:** Ctrl+C `serve`, run `demo_reset.py --today 2026-11-23`, start `serve` again. A voice bot Barnaby
   started stops with `serve`: start it again in **Settings → Voice**. One started by hand can keep running.
3. **Reload** http://127.0.0.1:8700. You should see his mark, "Good day. What can I look into?", "Hold the button
   below, or the space bar, and ask out loud.", "Or type your question and press Enter." and "Connect a system". The
   top bar says "No system yet" and "At your service"; the side panel is closed.
4. **Hold Space for a second without speaking**, so the voice connects off camera (the button reads "Connecting…",
   then "Listening…", then "Hold to talk" when you let go). Nothing is sent.
5. **Left window:** a blank tab with http://127.0.0.1:8101 typed in, not loaded yet.

### On camera: the intro (about 20 to 30 s)

In your own words, to camera:
- who you are, in a line;
- the problem: every small business runs on a system someone wrote years ago, and that person eventually leaves;
- what Barnaby is: a butler for that system. Point him at the repo; he answers, acts with your say-so, and builds
  what's missing, by voice;
- what we're about to see: a real run, nothing scripted on his side, on a made-up bike shop's 2009-style back office
  (a real, running app); the waits are cut;
- then turn to the app: "Let's hand him the keys."

### The live run, beat by beat

Say the lines below, or your own words: keep the names and job numbers. Hold Space (or the "Hold to talk" button) for
the whole sentence: the button reads "Listening…", and your words appear in grey in the composer as he hears them
(word by word with a sherpa server, a phrase at a time with Whisper or Groq; show this off once, in beat 2); let go
and they land as your bubble. On voice he acknowledges at once ("Let me look.", "Right away." and so on). Times are
his work time on 28 Nov; your answers and his speech add to them.

#### Beat 1: Arrive (about 20 s)

- **Say:** "Barnaby, this is the shop's system. Look after them for me."
- **In the app:** the welcome gives way to a live plan, "Connecting the shop's back office": "Start it", "Read its
  code" ("Found 23 things it can do"), "Open what only looks things up" ("6 of 23, to start"). It ends as "Connected
  the shop's back office": "It can do 23 things. To start, Barnaby may use the 6 that only look something up." The top
  bar now names "The shop's back office", and the side panel opens: System, "He can use 6 of 23", and under Changes,
  "Connected the shop's back office".
- **He said:** "I've taken on Spokes and Sprockets, the back office Theo wrote when he was fourteen, and he left some
  rather candid notes for whoever came after him." Then what he can look up, and that he'll ask before doing more.
- **In Theo's system:** load http://127.0.0.1:8101. Let it breathe: the marquee, the tabs, "Reports (coming soon!!)",
  "Best viewed in Internet Explorer 7".

#### Beat 2: Ask (about 13 s)

- **Say:** "Which repairs are due tomorrow, and are we short on parts for any of them?"
- **In the app:** a live line says what he's doing now ("Looking at repair jobs due on Tue 24 Nov" or similar) with a
  timer, and the top bar's status says the same. Then his work folds into one grey line with its time, and a sticker
  usually shows the jobs: "Due Tue 24 Nov", "5 jobs", with Anika's row flagged "Needs 2 brake pads (Shimano resin,
  pair), only 1 in stock". **For developers:** click the grey line to open his steps, then one step's chevron for its technical
  record (the tool, the endpoint, the arguments).
- **He said:** "Five repairs are due tomorrow, and only one is short of parts. Anika Banerjee's brake job needs two
  pairs of pads, and we have just the one."
- **In Theo's system:** on the Jobs page, Anika Banerjee's "Brake bleed + new pads", due 2026-11-24; then the Parts
  tab, where the brake pads are in red.

#### Beat 3: Unlock, order the pads (about 15 s, plus two answers)

- **Say:** "Order ten pairs of those brake pads from the usual supplier."
- **He said:** "I can't place orders myself yet, but Theo built the system a way to order from suppliers. Shall I
  take that on?"
- **Click:** a card, "A new key": "May I have the key to ordering parts from your suppliers?", with his reason,
  **Opens**, **Stays locked** ("Adding or removing stock for a part and marking a purchase order as delivered") and
  **Each time** ("I’ll still ask you first."). It says "A new key needs a click, not a spoken yes." Click **"Give him
  the key"**. The card becomes one kept line, "Key given: ordering parts from your suppliers"; the wait is labelled "Fitting the new key"; Changes
  gains the key.
- **Answer:** a second card, "An order to a supplier": "Order 10 pairs of brake pads from Madison?", Item "10 × Brake
  pads (Shimano resin, pair)", From "Madison". **For developers:** open "Technical detail" once, to show the endpoint
  and the arguments under the plain words. Then say **"Yes"** (the card says "Or just say “yes”."), or click **"Yes,
  order them"**. It becomes a receipt: "Order no. 3 placed", "With your spoken yes".
- **He said:** "The order's gone in, ten pairs of brake pads from Madison, costing about sixty-five pounds."
- **In Theo's system:** the Purchase Orders tab: a new row, 10 Brake pads (Shimano resin, pair) from Madison,
  "ordered". The page refreshes itself every few seconds.

**Then the floor plan, once:** click **"What he can do"** in the top bar. The sheet reads "He can use 7 of the 23
things it can do." Over the plan: Counter, Office, Workshop, Stockroom, Back door, and the dashed space kept for a new
piece. Point at the key now hanging at the Back door, the Office hatched with a padlock ("0 of 1"), and the foot:
"Just now" and the rooms he went into, and "Key given". Click the Back door: the list below scrolls to it, each
ability with its word ("Can use", "Asks first", "Kept shut", "Key given today"). Click **"Close"**. (About 20 s.)

#### Beat 4: Compose, hand back the bikes (about 75 s of work across four requests)

**4a, Sofia** (about 20 s):
- **Say:** "Barnaby, Sofia's bike's done, job 4475. Text her it's ready to collect and mark it ready."
- **He said:** "I can't text customers or change a job's status myself yet, but Theo built the system ways to do
  both. Shall I take those on?"
- **Click:** two key cards, one after the other (texting customers; changing where a repair is up to). **"Give him
  the key"** on each. Changes shows them as one row, "Keys given: …", "your clicks".
- **Answer:** "Send Sofia this text?" ("A text to a customer": To Sofia Ferreira, and the whole message). Say
  **"Yes"** or click **"Yes, send it"**. Then "Mark job 4475 ready?" (Job, and Status "booked → ready"): **"Yes"** or
  **"Yes, mark it ready"**. Each becomes a kept line, with "(by voice)" when you said it.
- **In Theo's system:** the Jobs page: job 4475's status turns "ready"; scroll down to "Last texts sent" for the text
  to Sofia.

**4b, Kwame and Jana** (about 10 s each; cut most of this):
- **Say:** "Kwame's bike's done too, job 4490. Text him it's ready to collect and mark it ready." Then "And Jana's,
  job 4488. Text her it's ready to collect and mark it ready."
- **Answer:** no keys this time, just the text and the status for each: **"Yes"** to each.
- He may offer to make it one step (on 28 Nov: "That's the second time today we've done the same two steps, so shall
  I make it a single step for next time?"). Carry on with the next bike; you'll ask for it with Tom's.

**4c, Tom, in one step** (about 35 s on 28 Nov, including 15 s while Synapse's hosted service made it; on your model
provider the making time depends on the model):
- **Say:** "Tom's bike is done, job 4481. Hand it back: text him it's ready and mark it ready. And make handing back a
  bike a single step, would you? I do it a dozen times a day."
- **Click:** a card, "A shortcut": "Make “Hand back a bike in one step” a shortcut?", "One step instead of several,
  made from things the shop's back office already does.", its steps as nodes joined by arrows, and "A new step like
  this needs a click, not a spoken yes." Click **"Yes, make it"**. The wait is labelled "Joining the steps into one",
  made from the shop's own code (this is Synapse's Custom mode, on your model provider); let it run.
- **Answer:** "Hand back a bike in one step for job 4481?": **"Yes"** or **"Yes, go ahead"**.
- **He said:** "I've texted Tom that his Brompton is ready to collect, and marked it ready. From now on a job number
  is all I need to hand a bike back."
- **In Theo's system:** job 4481 "ready", and Tom's text under "Last texts sent". Changes: "A shortcut: hand back a
  bike in one step".

#### Beat 5: Build, "Who's overloaded this week?" (about 90 s to the card, cut in the edit; about 15 s after)

- **Before you ask (optional):** in Theo's system, the Mechanics tab: "TODO (Theo, 2012): show how busy everyone is
  this week. need to add up the job hours somehow".
- **Say:** "Who's overloaded this week?"
- **He said:** "The system can't tell me that yet, Theo's workload report has been "coming soon" since twenty-eleven,
  so I'll make it one."
- **In the app, while it runs:** let it run, don't talk. The build is a live plan, "Making a weekly workload report",
  "on a copy of the shop's back office", with a stopwatch, "Step 3 of 9" and so on, and a checklist that ticks off:
  "Make a copy" (Yours stays as it is), "Run Theo’s checks on the copy" (19 of 19 pass), "Read how it stores things",
  "Write the new piece", "Write new checks", "Run every check", "Wait for your yes", "Add it and restart", "Find it
  again". Your question stays pinned at the top: "You asked".
- **Click:** the card, "A new piece for the system": "Add a weekly workload report to the shop's back office?", what
  it does, a tally ("23 of 23 checks pass", "Theo’s 19 and 4 new, run on a copy"), What it reads, What it changes
  ("Nothing."), If you change your mind ("It can be undone."). Open **"See the change"** (its counts, such as "3 files
  +135 −0"; it becomes "Hide the change"), scroll a little through the diff, then click **"Yes, add it"**. ("A change
  like this needs a click, not a spoken yes.")
- **Then:** the plan ticks "Add it and restart" and "Find it again" ("It can do 24 things now"). The card becomes a
  receipt, "Added to the shop's back office", "A weekly workload report, with your click", with Reads, Changes, Files
  (each with its +/− counts) and **To undo**: "Revert commit `1ab9ae4` “Add GET /api/reports/workload/{day}”" (a new
  commit each run). Point at it: beside the instruction, "Undo" opens Settings on What he can do, where a confirm
  reverts the commit and runs the checks (don't click it in this take). Then a sticker, "Booked this week,
  Mon 23 Nov to Sat 28 Nov": a bar per mechanic, Dev's over his capacity in red, "31 h of 20, 11 h over".
- **He said:** "Dev's overloaded, with thirty-one hours booked against his twenty, so he's eleven over. Ravi has
  nineteen and a half hours spare, and Priya has nothing booked at all."
- **In Theo's system:** the new piece is a report Barnaby reads, not a page: the Reports tab still says "Coming
  soon!!". Show the shop answering it instead, in a new tab: http://127.0.0.1:8101/api/reports/workload/today (Dev's
  hours against his 20). For developers, Theo's history in a terminal:
  `git -C .demo/spokes-and-sprockets log --oneline` shows Barnaby's commit on top of Theo's, 2009 to last week.
- **The side panel's Changes** now reads: connected, three keys, a shortcut, "A new piece: a weekly workload report",
  each with when and whose yes. Point at it.

#### Beat 6: Act, move the wheel builds (about 16 s, plus three answers)

- **Say:** "Move Dev's two wheel builds to Priya, please."
- **He said:** "I can't hand jobs to another mechanic myself yet, but Theo built the system a way to do it. Shall I
  take that on?"
- **Click:** "May I have the key to giving a job to a different mechanic?": **"Give him the key"**.
- **Answer:** "Give job 4471 to Priya?" and "Give job 4472 to Priya?" (Job, and Mechanic "Dev → Priya"; they may
  arrive together). **"Yes"** to each, or **"Yes, give it to Priya"**.
- **He said:** "Both wheel builds are Priya's now, which brings Dev down to nineteen and a half hours, just inside his
  twenty."
- **In Theo's system:** the Jobs page: 4471 and 4472 flip from Dev to Priya.

#### Optional: point it at your own repo (about 60 s)

To show it isn't a one-shop demo, connect a second system. Use a copy of the small FastAPI app in `sandbox/smoke_app`
(connecting writes Synapse's working files into the repo you point it at, so don't connect the folder in this repo).
Before recording, in a third terminal:

```bash
cp -r sandbox/smoke_app ../smoke_app
.venv/Scripts/python -m uvicorn main:app --app-dir ../smoke_app --port 8765
```

- **Click:** "+" in the composer (or the foot of "What he can do"). The sheet opens on "Connect a system": "Barnaby
  reads its code and lists everything it can do. To begin, he only uses the things that look something up." Fill in
  **Its name** (`smoke`), **Its code (folder)** (the copy's full path) and **Where it runs (web address)**
  (`http://127.0.0.1:8765`), then click **"Connect"**.
- **In the app:** under the form, "Reading smoke…", then "Reading smoke… found 6 things", then "Connected. Smoke can
  do 6 things; to start, he may use the 5 that only look something up." "What he can do" now lists both systems; the new one
  gets an automatic floor plan.
- **Say:** "What's out of stock in smoke?" He answers from that app's own tools.
- By voice instead: "Barnaby, this is our smoke test app, in (the folder), running at http://127.0.0.1:8765."

#### Optional coda: New conversation (about 10 s)

Click **New conversation** (the pen-on-a-page icon in the top bar). The thread moves into "Earlier conversations" and
the welcome returns: "Ask me anything about the shop's back office. If it can’t do what you need yet, I’ll see what
can be done." The side panel's Changes stays: what he can do belongs to no conversation.

### Closing (to camera, about 15 s)

- What just happened: four tiers in one sitting, asked, unlocked, composed and built, each with your say-so.
- Every change landed in Theo's 2009 system, and the code he wrote is one commit you can revert.
- It's yours to try: bring your own repo.
- Sign off with the line: "Every system deserves a butler. Even the old ones."

### Tips

- **Don't fill the waits.** They're cut. Stay quiet and keep the cursor still while he works, so the cuts are clean.
- **Re-take freely.** If a beat goes sideways, keep rolling: click "Not now", then ask again. A clean start is a
  reset (about a minute).
- **Keep the cursor visible.** Move it to what you mention and let it rest there.
- **Speak naturally.** He hears your live words; there's no need for a dictation voice. If a name or number lands
  wrong, correct him in your next line, as you would a person.
- **Hold for the whole sentence.** A long pause sends the first part on its own.
- **While a card is open, say only "yes" or "not now".** Anything else goes as a new request, and he replies "One
  moment, I'm still on the last request."
- **Keys, the shortcut and the new piece need a click.** A spoken yes answers orders, texts and changes to records.
- **React to what he actually says.** His wording varies; the quotes above are one run.
- Space doesn't work while the cursor is in the text box. If it misbehaves, click an empty part of the page, or hold
  the "Hold to talk" button with the mouse.

## If something goes wrong

| What you see | What to do |
|---|---|
| A note: "Voice needs setting up" | The voice bot isn't answering: it isn't running on port 7860, or something it needs is missing. Click "Open Settings": under Voice, "Start" the voice service, or use the "Check" row's "Test" to see what's missing. Or type. |
| A note: "Voice isn’t available just now" | The browser was refused the microphone. Allow it for http://127.0.0.1:8700 and reload the page, or type. |
| You hold to talk but no words appear | Check the microphone in **Settings → Voice** ("Test the microphone"). With a sherpa server, the bot may not reach it: choose "Whisper on this computer" as the "Listening engine" (a voice service Barnaby started restarts by itself). With Whisper or Groq, your words appear a phrase at a time, not word by word. |
| Space types a space, or does nothing | The cursor is in the text box. Click an empty part of the page first. |
| A card didn't appear | He may still be working (the live line and timer are running): wait. If he answered with a question instead, answer him. If kept lines say "Allowed by your settings", `BARNABY_AUTO_APPROVE` is set in `.env`: remove it and restart `serve`. |
| A spoken "yes" didn't answer a card | Keys, shortcuts and new pieces need a click ("That one needs a look and a click on the display, I'm afraid." in the thread). Typing "yes" doesn't answer a card either: click the button. |
| "One moment, I am still on the last request." | A card is waiting or he's mid-request. Answer the card first. |
| No shortcut is made in beat 4c | Compose isn't ready, or it failed: he says why in plain words, and **Settings → Synapse** shows where it runs and the fix ("Test" checks it). Hand Tom's bike back the long way, or fix it and start over. If "Compose with" is Synapse's hosted service, it fails upstream for now: choose "Barnaby’s model provider (no Synapse key needed)". |
| The build stops ("Stopped: some checks didn’t pass", or "Stopped: he couldn’t write it") | Ask again, or start over. |
| "Something went wrong" | Its Details holds the raw message. Ask again, or start over. |
| http://127.0.0.1:8101 doesn't load | The shop starts when you introduce it in beat 1. |
| "New conversation" is greyed out | He's working or a card is waiting ("New conversation (once he has finished)"). |
| The last take's thread comes back after a reload | Reloading replays the session's recent events. Restart `serve` for a clean page. |
| **Start over** | Ctrl+C `serve`; `.venv/Scripts/python scripts/demo_reset.py --today 2026-11-23` (it stops a shop left running on :8101, clears Barnaby's registry and generated servers, makes a fresh copy of Theo's repo with its history and reseeds the shop); start `serve` (and the voice service, if Barnaby started it); reload the page; hold Space once without speaking. Run the reset while `serve` is stopped, because `serve` keeps the registry in memory. |

The shop, its people and its data are fictional (see the README's [Real vs staged](../README.md#real-vs-staged)).
