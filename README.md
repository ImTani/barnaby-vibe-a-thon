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
| **Compose** | You keep asking for the same chain of steps | Fuses the chain into one skill from the system's own functions | `build --custom --local -q "…"` (Custom mode, on Barnaby's own model provider) |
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
| **Technical execution** | [`scripts/demo_check.py`](scripts/demo_check.py) drives the whole story against the real stack (no mocks), in the film's order, and checks every outcome against the shop's own API and git history, plus that nothing Barnaby said aloud used the machine's words: **16/16 pass** on 26 Nov (the run below) and again on 28 Nov, on the Claude Code login; on 3 Dec, on Python 3.14,
14/16, every check but Compose's (see below). 198 Python tests cover the fix-up pass, the discovery atlas, approval tiers, habit detection, the plain-language cards, conversations, the provider worker, Settings, the Build writer and undo, Compose's routes, the local API's guard, key handling and voice (`.venv/Scripts/python -m pytest -q`), and two headless UI suites check the app's cards, live words, conversations and layout, and Settings (`node tests/ui/check_app.js`, `node tests/ui/check_settings.js`). A fix-up pass repairs known Synapse 0.1.9 output issues (disclosed below). Approvals are tiered; code changes land only after the tests pass and you click to approve. |
| **Quality of the demo** | The demo video shows all four tiers in 3:14 on the real app's own screens, with the proof landing in the shop's 2009 system each time. What's real and what's staged is in the table [below](#real-vs-staged). |

### The real run, end to end (`scripts/demo_check.py`, 26 Nov, 18:00 IST)

In the film's order, typed as the voice layer would pass them, with every card approved automatically (as if Martin
clicked). Times are wall-clock per beat, on the local Claude Code login.

| Beat | Request | What happened | Time |
|---|---|---|---|
| 1 Arrival | "Barnaby, this is the shop's system. Look after them for me." | Synapse discovered **23 endpoints** (a cold first build of 9.1 s, then 0.36 s); 6 read-only tools exposed | 26.9 s |
| 2 Ask | "Which repairs are due tomorrow, and are we short on parts for any of them?" | 7 tool calls; five due, and Anika Banerjee's brake job is one pair of pads short | 13.2 s |
| 3 Unlock | "Order ten pairs of those brake pads from the usual supplier." | card "Let Barnaby order parts from your suppliers" → unlock `POST /api/purchase-orders` (rebuild 0.33 s) → write card → order placed (ten pairs from Madison, £65, order no. 3) | 15.4 s |
| 4 Compose | Sofia's (4475), Kwame's (4490) and Jana's (4488) bikes: "Text her it's ready to collect and mark it ready." Then Tom's (4481): "… And make handing back a bike a single step, would you?" | the first hand-back unlocks texting and job status (0.33 s, 0.34 s rebuilds); after the repeats Barnaby offers a single step; Synapse's hosted Custom mode composed `notify_bike_ready_and_update_job` ("Hand back a bike in one step") from the shop's own functions (look up the job, text the customer, mark it ready) in 45 s, and Barnaby used it for Tom: all four texted and marked ready | 98.7 s (all four) |
| 5 Build | "Who's overloaded this week?" | the builder wrote `GET /api/reports/workload/{day}` + service + 4 tests in a worktree (62 s; 3 files, +100 lines) → 23 tests pass (Theo's 19 + 4) → plain-words card approved → merged → restart → `--discover` (24 endpoints) → "Dev … thirty-one hours … against his twenty" (the report reads exactly 31.0 h) | 94.6 s |
| 6 Act | "Move Dev's two wheel builds to Priya, please." | unlocked `assign` (0.36 s); jobs 4471 and 4472 now Priya's in the 2009 system; "that puts Dev on nineteen and a half hours" | 20.7 s |
| Speech | everything Barnaby said in the run | 26 lines, none with endpoint, API, tool, MCP, server, deploy, merge, diff, worktree or Synapse | |

This run composed on Synapse's hosted service, before the model behind it was retired on 30 Nov. Compose now runs
Synapse's local Custom mode on Barnaby's own model provider instead ([Real vs staged](#real-vs-staged) says how far
that is tested).

Run it yourself: `.venv/Scripts/python scripts/demo_check.py` (about 4 minutes). It resets the demo world first and
runs on the Claude Code login. The login can't compose, so the Compose step runs only when Compose is ready: with a
model provider set up in **Settings → Brain**, whose key Compose borrows, or else with a Synapse key, which takes the
hosted route and, while that fails upstream, fails the Compose checks. Otherwise the run hands Tom's bike back the
long way and reports the step as skipped, with the reason, out of 15 checks instead of 16.

**3 Dec, on Python 3.14.10 and the current stack: 14 of 16.** Every check passed except Compose's two. Compose was
ready to take the local route on the model this computer had saved (Ollama's `llama3.2`), but Ollama wasn't
running, so Synapse couldn't reach it; Barnaby handed the four bikes back the long way and said he couldn't make
it one step. A run with a model provider key, to compose live on the new route, is still to do.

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
- **Optional Claude Code worker** ([`barnaby/worker.py`](barnaby/worker.py)) is the Claude Agent SDK, running on
  the local Claude Code login (Barnaby's API keys are kept out of it). Each system's server attaches over stdio. After
  a growth step the servers are reconnected and the turn continues, so the new tool is used straight away.
- **Default provider worker** ([`barnaby/worker_byom.py`](barnaby/worker_byom.py)): the worker on Pydantic AI, so
  any provider works (OpenRouter, OpenAI, Anthropic, Gemini, Groq or Ollama, selected in Settings). Both
  workers share one prompt, one tier gate and one set of growth tools ([`barnaby/toolkit.py`](barnaby/toolkit.py)).
  The Build writer ([`barnaby/build_writer.py`](barnaby/build_writer.py)) uses the same provider, with an optional
  model override; the Claude Agent SDK writes the code only in Claude Code mode.
- **Build** ([`barnaby/build.py`](barnaby/build.py)): a git worktree, a builder agent limited to that worktree, the
  system's own test suite, then a plain-words explanation (what it does, what it reads and changes, the checks, that
  it can be undone), spoken and on the approval card with the diff folded underneath, a fast-forward merge on your
  click, a deterministic restart, and `synapse build --discover`. The README in the repo (the departing developer's notes) outranks the spec.
- **Compose** (`compose_route` and `build_custom` in [`barnaby/synapse.py`](barnaby/synapse.py)): Synapse's local
  Custom mode (`build --custom --local`) composes the repo's own internal functions into one tool, on Barnaby's own
  model provider and model (or a Compose model set in **Settings → Synapse**), with no Synapse key and no
  `synapse init`. On the Claude Code login, which can't compose, it borrows a saved provider key. Synapse's hosted
  Custom mode, with `SYNAPSE_API_KEY`, stays a choice in **Settings → Synapse**, but it is failing upstream (see
  [the issues we hit](#synapse-019-issues-we-hit-and-the-disclosed-fix-up-pass)). Barnaby also spots habits (the same
  chain of calls repeated) and offers to compose them.
- **Display** ([`ui/`](ui/)), round 3, the default: modelled on the Claude and Codex desktop apps, for the person
  who runs the business rather than a developer. One column holds his words, his work and the cards in the order they
  happened. His work shows inline and collapsed, as one grey line in plain words ("Looked at repair jobs due on Tue 24
  Nov, … 7s ›"), with a live line (his mark at work, what he's doing now, a timer) while he works; each step opens to
  its technical record. His words are set in an upright serif; brass is the one brand colour; his mark is a counter
  bell wearing a bow tie. You hold "Hold to talk" (or Space) and the words he hears appear in the composer (live,
  word by word, with a sherpa server; a phrase at a time with Whisper or Groq). Above each answer the request stays
  pinned ("You asked"), waits are labelled, a Build shows a live checklist, and every
  yes leaves a receipt. A side panel keeps one "Changes" list (what changed, when, and whose yes) and the "Earlier
  conversations" ("New conversation" starts a fresh one; his context for each is kept and restored). "What he can
  do" opens on a floor plan of the system (each area a room with how much of it is open, keys at the doors, the new
  piece marked), lists every ability in plain words with its state, and holds the "Connect a system" form.
  The design is written up in [`DESIGN.md`](DESIGN.md) and [`PRODUCT.md`](PRODUCT.md); the look is
  [`ui/skins/app3.css`](ui/skins/app3.css). `?skin=classic` keeps the old developer look (live trace and capability
  map), `?theme=dark` gives dark, `?overlay=1` the compact window, and `?mock=1` replays the 26 Nov run in the table
  above (`ui/fixtures/demo-run.json`). `?present` and `?film` are the presentation and capture modes (`DESIGN.md`).
- **Voice** ([`voice/`](voice/)): a separate Pipecat process that only the core may use (below). It has no model
  of its own: a small bridge passes what it hears to the core, acknowledges requests, narrates growth steps and speaks
  Barnaby's replies; a spoken "yes" resolves write cards.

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

**On this computer.** The app's API has no login, so it answers only local, same-origin requests: it refuses a
request whose Host isn't `localhost`, `127.0.0.1` or `::1` (DNS rebinding), whose Origin isn't the app's own, or that
the browser marks as cross-site; a link from another site may still open the display page itself (`guard` in
[`barnaby/server.py`](barnaby/server.py)). The voice bot answers only the core: each launch gets its own token,
which the core's same-origin proxy adds, and every request must come to a loopback host name
([`voice/guard.py`](voice/guard.py)). Keys stay in the gitignored `.barnaby/secrets.json`. The browser sees only
whether a key is saved and, at most, its last four characters; the event log replaces any key it would carry with
"[a key]"; and each child process gets only the key it needs, if any (Synapse its own key or Compose's provider key,
the voice bot the Groq key only when it listens with Groq), with credential-named variables stripped
([`barnaby/store.py`](barnaby/store.py), [`barnaby/events.py`](barnaby/events.py)). None of this is a sandbox: a
Build runs the system's own tests, which is ordinary local code execution.

---

## Real vs staged

The app is real. The demo video replays a real recorded run on the real app, with the story's words in the thread and
parody overlays around it, like most product films.

| Thing | Status |
|---|---|
| Synapse discovery, MCP servers, Unlock rebuilds, `--discover` after Build | **Real** (every run) |
| Compose in the 26 Nov run and the video | **Real**, on Synapse's hosted Custom mode with a free `SYNAPSE_API_KEY`, before the model behind it was retired on 30 Nov |
| Compose today: Synapse's local Custom mode on Barnaby's model provider | **Tested up to the provider request; not yet run live.** [`tests/test_compose.py`](tests/test_compose.py) runs the real Synapse CLI in `--custom --local` mode on a copy of the demo shop and checks that the request reaches a stub provider with the right model and key (on the Gemini route; each other provider's arguments and environment are checked without running the CLI). A live compose on a real provider hasn't been run since the switch on 3 Dec. Hosted Compose stays a choice in **Settings → Synapse** and fails upstream for now |
| Barnaby's answers, tool calls, approvals, the Build diff and its tests | **Real** (`demo_check` runs them; the video's cards, figures and diff come from the recorded run, [`ui/fixtures/demo-run.json`](ui/fixtures/demo-run.json)) |
| Spokes & Sprockets, Theo, Martin, Priya | **Fiction.** The shop, its people and its data are made up: a purpose-built 2009-style app ([`systems/spokes-and-sprockets`](systems/spokes-and-sprockets)) with 29 invented customers, seeded jobs and backdated git history |
| The demo video ([`video/ad/d/`](video/ad/d/)) | **The app's screens are real**: the app in its film mode replays the recorded run with the story's words ([`d_fixture.js`](video/ad/d/d_fixture.js)) and is captured frame by frame on the video's clock; an HTML film engine composites every frame as a pure function of time (1080p, 24 fps, 3:14). Around it, everything is a parody overlay of our own making: the anime and game interfaces (the isekai title, the System window, the scouter, the GBA text box and evolution, Fusion, the trading card, To Be Continued), the VFX layer, and two Blender shots (the summoning circle on the shop's desk, the brass bell). The file is in the submission's Demo Video folder (gitignored) |
| Theo's 2009 pages in the video | An HTML recreation of the demo shop's pages on a recreated Windows 7 desktop, with the shop's data. **One shot is staged**: the Reports page with the workload table. The real Build adds the report as an endpoint (`GET /api/reports/workload/{day}`, which `demo_check` reads and Barnaby answers from); the shop's own HTML Reports page still says "Coming soon!!" |
| The video's voices | Martin: **a real person** (the director, Tani), recorded in DubMate against the picture, with his own vocals for the song; Theo and Priya: **real people** (from the story film's recordings). Barnaby: **ElevenLabs v4** (voice "George"), free plan, credited on the end card |
| Parody | The anime and game references are our own recreations: no art, sprites, fonts or logos from any show or game. The end card says they belong to their owners. The score quotes famous motifs (the Pokémon move and evolution jingles, the "Roundabout" intro) **played on our own instruments** |
| Score and sound | An original J-rock bed and every effect **played by real instrument plugins** (SSD5 drums, Ample Metal Eclipse and Ample Guitar M Lite II, MODO BASS 2, Soundtoys, Valhalla) plus a synthesised GBA-style chip, from code |
| Voice (the app) | **Real** (push-to-talk → sherpa ASR → Barnaby → Kokoro), verified by `scripts/smoke/voice_e2e.py`. The voice layer has no model of its own: Barnaby's words come from the core |
| Provider worker and Build writer | **Default, with in-app setup.** Tested against a real stdio MCP server and temporary git repos with scripted models, including checks, approval, merge and refusal paths. A live provider run requires your key; the maintained provider packages ship in the core dependencies. The recorded end-to-end runs used the Claude Code login |
| Not done yet | A full rehearsal of the story on a model provider with a live key (Compose included); the Tauri hotkey overlay (the compact display exists); a trained wake word. The longer story film ([`video/v2/`](video/v2/)) is parked |

### Synapse 0.1.9: issues we hit, and the disclosed fix-up pass

| Issue (confirmed in our smoke tests and runs) | What Barnaby does |
|---|---|
| Every generated parameter is `Any = None`: no types, nothing required | `fixup()` restores types and required flags from the discovered signature and payload examples |
| `raise_for_status()` hides the API's error body from the agent | `fixup()` returns the status code and error body instead |
| Writes `~/.synapse` even with telemetry off | Synapse runs with `HOME`/`USERPROFILE` set to a repo-local folder |
| Repeated builds write `_2.py`, `_3.py`…; Custom mode scans its own earlier outputs | Outputs are moved out of the repo after every build |
| Query params, router prefixes and `Literal` body fields are dropped | Our demo app uses full paths in decorators and path params; disclosed for other repos |
| Generated servers need `mcp==1.30`: they import `mcp.server.fastmcp`, which mcp 2.x removed | A separate pinned runtime (`runtime/mcp-servers`, `mcp==1.30.0`) |
| Hosted Custom mode (Compose) runs on `claude-sonnet-4-5-20250929`, retired on 30 Nov 2026, so it fails for everyone (`LLM_UNAVAILABLE`, a 404); 0.1.9 is still the latest release on npm | Compose runs Synapse's local Custom mode (`--custom --local`) on Barnaby's own model provider; if hosted is chosen, the failure is explained in plain words with the switch to make |

Synapse's original output is kept beside each fixed server (`server.synapse.py`), so the fix-up is auditable.

---

## Run it

Everything is repo-local: venvs, `node_modules`, model and package caches, Synapse's home. Delete the folder and
nothing remains (except that, on the Claude Code login, the Agent SDK's transcripts land in `~/.claude/projects`, as
with any Claude Code session; it runs with `setting_sources=[]`, so your own Claude Code settings, plugins and hooks
never load).

**What you need.** Windows 11 with Git, Node.js 26 LTS (24 is the floor: `package.json`'s engines; `.nvmrc` says 26)
and [uv](https://docs.astral.sh/uv/) 0.13.6 or later, which fetches the verified Python 3.14.10 into
`.cache/uv-python`, so you don't install Python yourself. The app (the core, the MCP runtime, the demo shop and
voice) runs on Python 3.14; only the video tooling (`runtime/audio`) stays on 3.12. `mcp==1.30.0` stays pinned
because Synapse 0.1.9's generated servers import `mcp.server.fastmcp`, which mcp 2.x removed.

Choose a model provider in the app's **Settings → Brain**. OpenRouter is selected for a new installation; paste its
key and choose a model there. OpenAI, Anthropic, Google Gemini, Groq and local Ollama are also supported. **Claude
Code is optional**: turn on "Use your Claude Code login instead" if you already use it. The Build writer uses the
selected provider too; it does not require a Claude login in provider mode. Keys stay in the gitignored
`.barnaby/secrets.json`; the browser only learns whether each is saved and, at most, its last four characters.
Synapse needs no key: **Compose** runs on the same provider (on the Claude Code login, on a provider key saved in
Brain). Voice is optional.

**Set up and serve**, from the repo root:

```bash
bash scripts/setup.sh                         # PowerShell: .\scripts\setup.ps1
.venv/Scripts/python -m barnaby serve         # the app + API on http://127.0.0.1:8700
```

The setup script checks Git, Node and uv, has uv fetch Python 3.14 into the repo, then runs `npm ci` (the Synapse
CLI), syncs the core and the MCP runtime, makes the demo shop's venv and creates the demo world. Each step checks
first and skips what is already in place, so a second run changes nothing. It takes three options:

| Git Bash | PowerShell | What it does |
|---|---|---|
| `--voice` | `-Voice` | also installs the voice runtime, spaCy's English model and Kokoro's model files (about 1.5 GB in all) |
| `--dry-run` | `-DryRun` | checks the prerequisites and prints what would run, changing nothing |
| `--reset` | `-Reset` | recreates the demo world even if it exists (stop `serve` first) |

<details>
<summary>The same steps by hand</summary>

Run these from the repo root in Git Bash:

```bash
source scripts/env.sh                         # (PowerShell: . scripts/env.ps1) keeps every cache inside the repo
npm ci                                        # Synapse CLI 0.1.9 as a local devDependency
uv sync --locked                              # core (.venv); uv fetches Python 3.14 if it's missing
(cd runtime/mcp-servers && uv sync --locked)  # mcp==1.30.0 for Synapse's generated servers
uv venv runtime/legacy/.venv --python 3.14    # the 2009 shop app (it has a requirements.txt, not a pyproject)
uv pip install --python runtime/legacy/.venv -r systems/spokes-and-sprockets/requirements.txt
# Optional: copy .env.example to .env for environment-based configuration; Settings works without it

.venv/Scripts/python scripts/demo_reset.py    # a fresh copy of the shop in .demo/, with Theo's git history
.venv/Scripts/python -m barnaby serve         # the app + API on http://127.0.0.1:8700
```

For voice, also:

```bash
(cd runtime/voice && uv sync --locked --inexact)   # --inexact keeps spaCy's model, which isn't in the lock
uv pip install --python runtime/voice/.venv https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
# then kokoro-v1.0.onnx and voices-v1.0.bin from the kokoro-onnx release model-files-v1.0, into models/kokoro/
```

</details>

Open http://127.0.0.1:8700, finish **Settings → Brain**, then type (or say) *"Barnaby, this is the shop's system."*
He starts the shop on http://127.0.0.1:8101 himself. The selected provider handles the thinking and code writing.
**Settings → Status** is the doctor: it shows missing runtimes and model files, each with its fix. A step-by-step
demo, with what to say and what appears, is in [`docs/WALKTHROUGH.md`](docs/WALKTHROUGH.md).

- **Text only:** `.venv/Scripts/python -m barnaby connect shop`, then
  `.venv/Scripts/python -m barnaby ask "Which repairs are due tomorrow?"`. There's no display to click in a
  terminal, so a request that needs a card wants `--auto write,grow,build` (approve every card, as `demo_check` does).
  `demo_reset.py` stops the shop again.
- **Tests:** `.venv/Scripts/python -m pytest -q` (198 tests), `node tests/ui/check_app.js` (the app's UI suite),
  `node tests/ui/check_settings.js` (onboarding, keys, voice settings, keyboard and mobile layout),
  `node tests/ui/check_settings_live.js` (an isolated real server and browser, without provider calls), and
  `.venv/Scripts/python scripts/demo_check.py` (the whole story, about 4 minutes). The UI suites drive the installed
  Chrome through `puppeteer-core`, from `npm ci` in `video/`.
- **Settings:** open the sliders button in the top bar. Its sections are Brain, Voice, Synapse, Systems, What he
  can do, Approvals, Look and Status. In Systems, "Re-scan" or "Disconnect" a system; in What he can do, "Take the
  key back" (the shortcuts that use it stop too), "Remove" a shortcut, or "Undo" something he built. All but
  Re-scan ask to be confirmed first. Undo reverts his commit on a separate worktree and runs the system's checks before changing
  its repo.
- **Voice:** `bash scripts/setup.sh --voice` (`-Voice`) installs its separate runtime, spaCy's English model and
  Kokoro's files in `models/kokoro/`; **Settings → Status** says what is missing. In **Settings → Voice**, choose the
  "Listening engine": "Whisper on this computer" (its model, device and language; Auto uses CUDA when available,
  otherwise the processor), "A sherpa server", or "Groq in the cloud". Choose the microphone ("Test the microphone"
  shows its level), echo cancellation and noise suppression, the speaker ("Play a test sound"), "Hands-free" and the
  "Wake phrase", his voice by name (or "Custom blend…") and his speed; "Hear his voice" previews it. Under "Voice
  service", "Start" and "Stop" run the voice bot, and the "Check" row's "Test" checks that everything voice needs is
  installed. Then hold Space or "Hold to talk". Changes to listening or to his voice restart the
  voice service if Barnaby started it. The microphone, the speaker and their switches are saved in this browser;
  browsers without output selection use the computer's default speaker.
- **Voice started by hand:** `runtime/voice/.venv/Scripts/python voice/bot.py -t webrtc --port 7860` in a terminal
  also works. The bot makes its own token and writes it to `.demo/barnaby/voicebot-hand.json`, where the core finds
  it; Barnaby uses that bot but never stops or restarts it, so restart it yourself after changing voice settings.
- **Any repo:** start its HTTP API, then use *Connect a system* ("+" in the composer, or the foot of *What he can do*)
  with a name, the repo path and the API's URL; or tell Barnaby the repo path and the URL its API runs at.
- **Environment configuration:** `.env.example` documents the provider, model, keys, Compose and voice settings. The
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
| `barnaby/` | the core: Synapse driver, systems registry, workers (Claude Agent SDK and bring-your-own-model, sharing `toolkit.py`), Build tier and its provider writer, policy, events, settings and keys (`store.py`), API server |
| `ui/` | the app (plain HTML/CSS/JS, SSE): the look is `ui/skins/app3.css`, the floor plan `ui/plans.js`, the mark `ui/assets/`, the replay `ui/fixtures/demo-run.json` |
| `DESIGN.md`, `PRODUCT.md` | the app's design system and who it's for |
| `voice/` | the voice layer (Pipecat bot, sherpa STT service, Kokoro voice, bridge) |
| `systems/spokes-and-sprockets/` | the demo world: Theo's 2009 back office (FastAPI, SQLite, Jinja, 19 tests) |
| `tests/` | unit tests (core, display, bring-your-own-model, Compose, Settings, Build and undo, keys, the guards, voice), the headless UI suites (`tests/ui/`), the live-words voice test (`tests/voice/`) |
| `scripts/` | `setup.sh` and `setup.ps1`, `demo_reset.py`, `demo_check.py`, smoke tests, dev helpers (the replay export, screenshots) |
| `sandbox/smoke_app/` | a small FastAPI app that probes Synapse 0.1.9's pitfalls (the table above) |
| `runtime/` | separate pinned runtimes: MCP servers, the legacy app and voice (Python 3.14), audio for the video (3.12) |
| `video/` | how the demo video is made, from code: see [`video/README.md`](video/README.md) |
| `docs/` | [`WRITEUP.md`](docs/WRITEUP.md), [`WALKTHROUGH.md`](docs/WALKTHROUGH.md) (a guided run, and what's in it for developers), [`MCP_SETUP.md`](docs/MCP_SETUP.md) |
