# Barnaby

**Every system deserves a butler.** *…even the old ones.*

[![Watch the demo video: That Time I Got Summoned Into a Bike Shop's 2009 Back Office (3:14)](docs/assets/barnaby-ad.jpg)](https://youtu.be/nhG8BF6nd-A)

Barnaby is a voice-first agent you point at any codebase. **Synapse** makes the repo agent-ready, turning its HTTP
endpoints into MCP tools, and Barnaby looks after the system from there. You ask in plain speech; he answers through
the system's own tools. When the system can't do what you asked, Barnaby **grows**, always with your approval:

| Tier | When | What Barnaby does | Synapse feature |
|---|---|---|---|
| **Ask** | The tools he has can answer | Calls the system's read-only tools and answers aloud | `build --auto --local` (MCP server from the repo) |
| **Unlock** | Synapse found an endpoint that would do it | Asks, then exposes that endpoint as a new tool (one click) | the discovery atlas, then a rebuild with `--endpoints` (under a second: 0.3–0.8 s in our runs) |
| **Compose** | You keep asking for the same chain of steps | Fuses the chain into one skill from the system's own functions | `build --custom -q "…"` (hosted Custom mode) |
| **Build** | Nothing in the code can do it | Writes the missing endpoint in a git worktree with tests, tells you in plain words what it does, and adds it when you click (the change is there to read) | `build --discover` picks up the new endpoint |

Track 4 (Open innovation), 2nd Brain Labs × Geek Room Vibe-a-thon. Built on
[Synapse CLI](https://www.npmjs.com/package/@2ndbrainlabs-ai/synapse-cli) 0.1.9.

**The demo video.** [*That Time I Got Summoned Into a Bike Shop's 2009 Back Office*](https://youtu.be/nhG8BF6nd-A) (3:14, on YouTube), a product ad told as an
anime parody: Barnaby is summoned into a 2009 back office and works through Theo's README in four episodes (Ask,
Unlock, Compose, Build). Every screen of the app in it is **the real app**, captured frame by frame from a recorded
real run; the anime and game interfaces around it are our own parody overlays. It's also in the Demo Video folder
linked from the submission form (see [`video/ad/d/`](video/ad/d/) for how it was made).

---

## For judges

| Criterion | Where to look |
|---|---|
| **Originality and real-world value** | Every small business runs on a system nobody has time to rewrite, and the person who wrote it eventually leaves. Barnaby is a handover: point him at the repo, and the system gets a butler who can answer, act, and grow what's missing. Voice-first, bring-your-own-repo, and an agent that writes its own missing endpoint. See [`docs/WRITEUP.md`](docs/WRITEUP.md). |
| **How central Synapse is** | Barnaby has **no tools of his own** except growth. Every system tool is a Synapse-generated MCP server. Connect, Unlock, Compose and Build each *are* a Synapse call (table above). Synapse's surface cache is his map of what the system *could* do. See [`docs/MCP_SETUP.md`](docs/MCP_SETUP.md). |
| **Technical execution** | [`scripts/demo_check.py`](scripts/demo_check.py) drives the whole story against the real stack (no mocks), in the film's order, and checks every outcome against the shop's own API and git history, plus that nothing Barnaby said aloud used the machine's words: **16/16 pass**. The expanded unit suite covers the fix-up pass, the discovery atlas, approval tiers, habit detection, the plain-language cards, conversations and the provider worker, settings, Build writer and voice (`.venv/Scripts/python -m pytest tests`), and a headless UI suite checks the app's cards, live words, conversations and layout (`node tests/ui/check_app.js`). A fix-up pass repairs known Synapse 0.1.9 output issues (disclosed below). Approvals are tiered; code changes land only after the tests pass and you click to approve. |
| **Quality of the demo** | The demo video shows all four tiers in 3:14 on the real app's own screens, with the proof landing in the shop's 2009 system each time. What's real and what's staged is in the table [below](#real-vs-staged). |

### The real run, end to end (`scripts/demo_check.py`, 26 Nov, 18:00 IST)

In the film's order, typed as the voice layer would pass them, with every card approved automatically (as if Martin
clicked). Times are wall-clock per beat, on the local Claude Code login.

| Beat | Request | What happened | Time |
|---|---|---|---|
| 1 Arrival | "Barnaby, this is the shop's system. Look after them for me." | Synapse discovered **23 endpoints** (a cold first build of 9.1 s, then 0.36 s); 6 read-only tools exposed | 26.9 s |
| 2 Ask | "Which repairs are due tomorrow, and are we short on parts for any of them?" | 7 tool calls; five due, and Anika Banerjee's brake job is one pair of pads short | 13.2 s |
| 3 Unlock | "Order ten pairs of those brake pads from the usual supplier." | card "Let Barnaby order parts from your suppliers" → unlock `POST /api/purchase-orders` (rebuild 0.33 s) → write card → order placed (ten pairs from Madison, £65, order no. 3) | 15.4 s |
| 4 Compose | Sofia's (4475), Kwame's (4490) and Jana's (4488) bikes: "Text her it's ready to collect and mark it ready." Then Tom's (4481): "… And make handing back a bike a single step, would you?" | the first hand-back unlocks texting and job status (0.33 s, 0.34 s rebuilds); after the repeats Barnaby offers a single step; Synapse Custom composed `notify_bike_ready_and_update_job` ("Hand back a bike in one step") from the shop's own functions (look up the job, text the customer, mark it ready) in 45 s, and Barnaby used it for Tom: all four texted and marked ready | 98.7 s (all four) |
| 5 Build | "Who's overloaded this week?" | the builder wrote `GET /api/reports/workload/{day}` + service + 4 tests in a worktree (62 s; 3 files, +100 lines) → 23 tests pass (Theo's 19 + 4) → plain-words card approved → merged → restart → `--discover` (24 endpoints) → "Dev … thirty-one hours … against his twenty" (the report reads exactly 31.0 h) | 94.6 s |
| 6 Act | "Move Dev's two wheel builds to Priya, please." | unlocked `assign` (0.36 s); jobs 4471 and 4472 now Priya's in the 2009 system; "that puts Dev on nineteen and a half hours" | 20.7 s |
| Speech | everything Barnaby said in the run | 26 lines, none with endpoint, API, tool, MCP, server, deploy, merge, diff, worktree or Synapse | |

Run it yourself: `.venv/Scripts/python scripts/demo_check.py` (about 4 minutes; it resets the demo world first and
needs `SYNAPSE_API_KEY` for the Compose checks).

---

## How it works

```
 Listening (pluggable)   sherpa streaming ASR (own server), faster-whisper (local) or Groq Whisper
 Voice (pluggable)       Kokoro (George 75% + Fable 25%, misaki G2P, British) or Qwen3-TTS
 Voice pipeline          Pipecat + SmallWebRTC (browser mic, hold-to-talk or hands-free), spoken "yes" for write cards
 ─────────────────────────────── core (the submission; works text-only) ───────────────────────────────
 Systems registry ─► Synapse driver ─► MCP servers (one per system + one per composed skill)
        │                                   │ stdio
        ▼                                   ▼
 Worker agent (Pydantic AI provider, or optional Claude Code login) ◄── growth tools: capabilities, unlock, compose, build, connect
        │  every tool call ─► can_use_tool ─► tier policy ─► approvals (cards on the display)
        ▼
 Event bus (SSE) ─► display (his work inline in plain words, approval cards, What he can do) and the voice bridge
```

- **Synapse driver** ([`barnaby/synapse.py`](barnaby/synapse.py)) runs the pinned local CLI non-interactively, reads
  `.synapse/surface_cache.json` as the capability atlas, moves generated servers out of the target repo (so the repo
  stays clean and diffs never include generated files), and applies the fix-up pass.
- **Optional Claude Code worker** ([`barnaby/worker.py`](barnaby/worker.py)) is the Claude Agent SDK, running on the local Claude Code login
  (or an API key). Each system's server attaches over stdio. After a growth step the servers are reconnected and the
  turn continues, so the new tool is used straight away.
- **Default provider worker** ([`barnaby/worker_byom.py`](barnaby/worker_byom.py)): the worker on Pydantic AI, so
  any provider works (OpenRouter, OpenAI, Anthropic, Gemini, Groq or Ollama, selected in Settings). Both
  workers share one prompt, one tier gate and one set of growth tools ([`barnaby/toolkit.py`](barnaby/toolkit.py)).
  The Build writer uses the same provider by default, with an optional model override.
- **Build** ([`barnaby/build.py`](barnaby/build.py)): a git worktree, a builder agent limited to that worktree, the
  system's own test suite, then a plain-words explanation (what it does, what it reads and changes, the checks, that
  it can be undone), spoken and on the approval card with the diff folded underneath, a fast-forward merge on your
  click, a deterministic restart, and `synapse build --discover`. The README in the repo (the departing developer's notes) outranks the spec.
- **Compose** (`build_custom` in `barnaby/synapse.py`): hosted Synapse Custom mode composes the repo's own internal
  functions into one tool. Barnaby also spots habits (the same chain of calls repeated) and offers to compose them.
- **Display** ([`ui/`](ui/)), round 3, the default: modelled on the Claude and Codex desktop apps, for the person
  who runs the business rather than a developer. One column holds his words, his work and the cards in the order they
  happened. His work shows inline and collapsed, as one grey line in plain words ("Looked at repair jobs due on Tue 24
  Nov, … 7s ›"), with a live line (his mark at work, what he's doing now, a timer) while he works; each step opens to
  its technical record. His words are set in an upright serif; brass is the one brand colour; his mark is a counter
  bell wearing a bow tie. You hold "Hold to talk" (or Space) and the words he hears appear live in the composer. Above
  each answer the request stays pinned ("You asked"), waits are labelled, a Build shows a live checklist, and every
  yes leaves a receipt. A side panel keeps one "Changes" list (what changed, when, and whose yes) and the "Earlier
  conversations" ("New conversation" starts a fresh one; his context for each is kept and restored). "What he can
  do" opens on a floor plan of the system (each area a room with how much of it is open, keys at the doors, the new
  piece marked), lists every ability in plain words with its state, and holds the "Connect a system" form.
  The design is written up in [`DESIGN.md`](DESIGN.md) and [`PRODUCT.md`](PRODUCT.md); the look is
  [`ui/skins/app3.css`](ui/skins/app3.css). `?skin=classic` keeps the old developer look (live trace and capability
  map), `?theme=dark` gives dark, `?overlay=1` the compact window, and `?mock=1` replays the 26 Nov run in the table
  above (`ui/fixtures/demo-run.json`). `?present` and `?film` are the presentation and capture modes (`DESIGN.md`).
- **Voice** ([`voice/`](voice/)): a separate Pipecat process. Without an LLM key, a small bridge acknowledges
  requests, narrates growth steps, and speaks Barnaby's replies; a spoken "yes" resolves write cards. The Claude Haiku
  front desk slots in when a key is present.

### Safety, in plain language

Every card speaks to the household, not a developer: what it does, what it reads and changes, the checks and the
undo. The endpoint, the arguments and the test line travel in each approval event's `technical` field, and the card
keeps them folded under "Technical detail" for whoever wants them; a Build card also folds the change itself under
"See the change". Barnaby's prompt keeps the machine's words out of what he says aloud, and `demo_check` fails the run
if any slip through ([`barnaby/policy.py`](barnaby/policy.py), [`barnaby/toolkit.py`](barnaby/toolkit.py)).

| Action | Gate |
|---|---|
| Read-only tool call | none |
| Data write (POST/PUT/PATCH, composed skills) | a card that names the action ("Yes, order them", "Yes, send it", "Yes, mark it ready"; always "Not now" beside it): click it, or just say "yes" |
| Unlock / Compose | one click ("Give him the key", "Yes, make it"); a spoken yes doesn't count |
| Build (writes code) | Barnaby says what he made, what it reads and changes, that the checks pass and that it can be undone; the card says the same. Approve with a click on "Yes, add it". **Never by voice alone**: a spoken yes is refused ("That one needs a look and a click on the display, I'm afraid." in the thread). Worktree; tests must pass; revertable |
| Deny-list | endpoints that can never be exposed (e.g. `DELETE /api/jobs/{job_id}`) |

---

## Real vs staged

The app is real. The demo video replays a real recorded run on the real app, with the story's words in the thread and
parody overlays around it, like most product films.

| Thing | Status |
|---|---|
| Synapse discovery, MCP servers, Unlock rebuilds, `--discover` after Build | **Real** (every run) |
| Compose via hosted Synapse Custom mode | **Real** (needs a free `SYNAPSE_API_KEY`) |
| Barnaby's answers, tool calls, approvals, the Build diff and its tests | **Real** (`demo_check` runs them; the video's cards, figures and diff come from the recorded run, [`ui/fixtures/demo-run.json`](ui/fixtures/demo-run.json)) |
| Spokes & Sprockets, Theo, Martin, Priya | **Fiction.** The shop, its people and its data are made up: a purpose-built 2009-style app ([`systems/spokes-and-sprockets`](systems/spokes-and-sprockets)) with 29 invented customers, seeded jobs and backdated git history |
| The demo video ([`video/ad/d/`](video/ad/d/)) | **The app's screens are real**: the app in its film mode replays the recorded run with the story's words ([`d_fixture.js`](video/ad/d/d_fixture.js)) and is captured frame by frame on the video's clock; an HTML film engine composites every frame as a pure function of time (1080p, 24 fps, 3:14). Around it, everything is a parody overlay of our own making: the anime and game interfaces (the isekai title, the System window, the scouter, the GBA text box and evolution, Fusion, the trading card, To Be Continued), the VFX layer, and two Blender shots (the summoning circle on the shop's desk, the brass bell). The file is in the submission's Demo Video folder (gitignored) |
| Theo's 2009 pages in the video | An HTML recreation of the demo shop's pages on a recreated Windows 7 desktop, with the shop's data. **One shot is staged**: the Reports page with the workload table. The real Build adds the report as an endpoint (`GET /api/reports/workload/{day}`, which `demo_check` reads and Barnaby answers from); the shop's own HTML Reports page still says "Coming soon!!" |
| The video's voices | Martin: **a real person** (the director, Tani), recorded in DubMate against the picture, with his own vocals for the song; Theo and Priya: **real people** (from the story film's recordings). Barnaby: **ElevenLabs v4** (voice "George"), free plan, credited on the end card |
| Parody | The anime and game references are our own recreations: no art, sprites, fonts or logos from any show or game. The end card says they belong to their owners. The score quotes famous motifs (the Pokémon move and evolution jingles, the "Roundabout" intro) **played on our own instruments** |
| Score and sound | An original J-rock bed and every effect **played by real instrument plugins** (SSD5 drums, Ample Metal Eclipse and Ample Guitar M Lite II, MODO BASS 2, Soundtoys, Valhalla) plus a synthesised GBA-style chip, from code |
| Voice (the app) | **Real** (push-to-talk → sherpa ASR → Barnaby → Kokoro), verified by `scripts/smoke/voice_e2e.py`. The Haiku front desk is built for, and runs when an API key is present |
| Provider worker and Build writer | **Default, with in-app setup.** Tested against a real stdio MCP server and temporary git repos with scripted models, including checks, approval, merge and refusal paths. A live provider run requires your key; the maintained provider packages ship in the core dependencies |
| Not done yet | The Tauri hotkey overlay (the compact display exists), a trained wake word; the longer story film ([`video/v2/`](video/v2/)) is parked |

### Synapse 0.1.9: issues we hit, and the disclosed fix-up pass

| Issue (confirmed in our smoke tests) | What Barnaby does |
|---|---|
| Every generated parameter is `Any = None`: no types, nothing required | `fixup()` restores types and required flags from the discovered signature and payload examples |
| `raise_for_status()` hides the API's error body from the agent | `fixup()` returns the status code and error body instead |
| Writes `~/.synapse` even with telemetry off | Synapse runs with `HOME`/`USERPROFILE` set to a repo-local folder |
| Repeated builds write `_2.py`, `_3.py`…; Custom mode scans its own earlier outputs | Outputs are moved out of the repo after every build |
| Query params, router prefixes and `Literal` body fields are dropped | Our demo app uses full paths in decorators and path params; disclosed for other repos |
| Generated servers need `mcp==1.30` | A separate pinned runtime (`runtime/mcp-servers`) |

Synapse's original output is kept beside each fixed server (`server.synapse.py`), so the fix-up is auditable.

---

## Run it

Everything is repo-local: venvs, `node_modules`, model and package caches, Synapse's home. Delete the folder and
nothing remains (except that, as with any Claude Code session, the Agent SDK's transcripts land in `~/.claude/projects`;
it runs with `setting_sources=[]`, so your own Claude Code settings, plugins and hooks never load). Windows 11, Node.js 26 LTS (24 also works) and [uv](https://docs.astral.sh/uv/) (0.13.6 or later fetches the verified Python 3.14.10). The app runs on Python 3.14, which uv fetches into the repo, so you don't install it yourself. `bash scripts/setup.sh` (PowerShell: `.\scripts\setup.ps1`) does all of the steps below in one go; add `--voice` (`-Voice`) for voice.

**What you need.** Choose a model provider in the app’s **Settings → Brain**. OpenRouter is selected for a new
installation; paste its key and choose a model there. OpenAI, Anthropic, Google Gemini, Groq and local Ollama are
also supported. **Claude Code is optional**: turn on “Use your Claude Code login instead” if you already use it.
The Build writer uses the selected provider too; it does not require a Claude login in provider mode. Keys stay
in the gitignored `.barnaby/secrets.json`; the browser only receives their presence and a masked hint. Synapse’s
local features need no key; **Compose** needs a free `SYNAPSE_API_KEY`, added in **Settings → Synapse**. Voice is optional.

Run these from the repo root in Git Bash:

```bash
source scripts/env.sh                         # (PowerShell: . scripts/env.ps1) keeps every cache inside the repo
npm ci                                        # Synapse CLI 0.1.9 as a local devDependency
uv sync                                       # core (.venv)
(cd runtime/mcp-servers && uv sync)           # mcp==1.30 for Synapse's generated servers
uv venv runtime/legacy/.venv --python 3.14    # the 2009 shop app (it has a requirements.txt, not a pyproject)
uv pip install --python runtime/legacy/.venv/Scripts/python.exe -r systems/spokes-and-sprockets/requirements.txt
# Optional: copy .env.example to .env for environment-based configuration; Settings works without it

.venv/Scripts/python scripts/demo_reset.py    # a fresh copy of the shop in .demo/, with Theo's git history
.venv/Scripts/python -m barnaby serve         # the app + API on http://127.0.0.1:8700
```

Open http://127.0.0.1:8700, finish **Settings → Brain**, then type (or say) *"Barnaby, this is the shop's system."* He starts the shop on
http://127.0.0.1:8101 himself. The selected provider handles the thinking and code writing. **Settings → Status** shows missing runtimes and model files with fixes. A step-by-step demo, with what to say and what appears, is in
[`docs/WALKTHROUGH.md`](docs/WALKTHROUGH.md).

- **Text only:** `.venv/Scripts/python -m barnaby connect shop`, then
  `.venv/Scripts/python -m barnaby ask "Which repairs are due tomorrow?"`. There's no display to click in a
  terminal, so a request that needs a card wants `--auto write,grow,build` (approve every card, as `demo_check` does).
  `demo_reset.py` stops the shop again.
- **Tests:** `.venv/Scripts/python -m pytest tests`, `node tests/ui/check_app.js` (the existing UI suite),
  `node tests/ui/check_settings.js` (onboarding, keys, voice settings, keyboard and mobile layout),
  `node tests/ui/check_settings_live.js` (an isolated real server and browser, without provider calls), and
  `.venv/Scripts/python scripts/demo_check.py` (the whole story, about 4 minutes).
- **Settings:** open the sliders button in the top bar. Brain, Voice, Synapse, Systems, What he can do,
  Approvals, Look and Status can all be managed there. Re-scan or disconnect a system, take back a key, remove a
  shortcut, or undo a Barnaby build after confirmation. Undo uses a separate worktree and runs the system’s checks
  before changing its repo.
- **Voice:** `(cd runtime/voice && uv sync)` installs its separate runtime. Place the Kokoro ONNX and voices files
  in `models/kokoro/` as **Settings → Status** describes. In **Settings → Voice**, select Whisper’s model, language
  and device (Auto chooses CUDA when available, otherwise CPU), a sherpa server, or Groq. Choose a microphone and
  speaker, a Kokoro voice or weighted blend, speaking speed and wake phrase. “Hear his voice” previews it. Start the
  voice bot there, then hold Space or “Hold to talk”. Listening and speaking changes restart a bot started by Barnaby.
  Device selections stay in this browser; browsers without output selection use the computer’s default speaker.
- **Any repo:** start its HTTP API, then use *Connect a system* ("+" in the composer, or the foot of *What he can do*)
  with a name, the repo path and the API's URL; or tell Barnaby the repo path and the URL its API runs at.
- **Environment configuration:** `.env.example` documents the provider, model, keys and voice settings. The
  process environment wins over `.barnaby/` settings, then legacy `.env`, then defaults. A setting exported in the
  shell must be changed there; Settings reports it as locked. Legacy `byom` and `api` backend names still work.
- **Replay a recorded run** (no agent, no shop): `http://127.0.0.1:8700/?mock=1`.
- **The demo video:** `node video/v2/film/render.js --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js
  --audio=video/ad/d/audio/soundtrack.wav --name=barnaby_d` renders it to `video/v2/film/out/` (needs `npm ci` in
  `video/`, the installed Chrome and `ffmpeg` on PATH; the app captures and the score are regenerated by the scripts in
  [`video/ad/d/`](video/ad/d/), see its `SCRIPT.md` and `audio/README.md`).

## Repo map

| Path | What |
|---|---|
| `barnaby/` | the core: Synapse driver, systems registry, workers (Claude Agent SDK and bring-your-own-model, sharing `toolkit.py`), Build tier, policy, events, API server |
| `ui/` | the app (plain HTML/CSS/JS, SSE): the look is `ui/skins/app3.css`, the floor plan `ui/plans.js`, the mark `ui/assets/`, the replay `ui/fixtures/demo-run.json` |
| `DESIGN.md`, `PRODUCT.md` | the app's design system and who it's for |
| `voice/` | the voice layer (Pipecat bot, sherpa STT service, Kokoro voice, bridge) |
| `systems/spokes-and-sprockets/` | the demo world: Theo's 2009 back office (FastAPI, SQLite, Jinja, 19 tests) |
| `tests/` | unit tests (core, display, bring-your-own-model), the headless UI suite (`tests/ui/`), the live-words voice test (`tests/voice/`) |
| `scripts/` | `demo_reset.py`, `demo_check.py`, smoke tests, dev helpers (the replay export, screenshots) |
| `sandbox/smoke_app/` | a small FastAPI app that probes Synapse 0.1.9's pitfalls (the table above) |
| `runtime/` | separate pinned runtimes: MCP servers, the legacy app, voice, audio |
| `video/` | how the demo video is made, from code: see [`video/README.md`](video/README.md) |
| `docs/` | [`WRITEUP.md`](docs/WRITEUP.md), [`WALKTHROUGH.md`](docs/WALKTHROUGH.md) (a guided run, and what's in it for developers), [`MCP_SETUP.md`](docs/MCP_SETUP.md) |
