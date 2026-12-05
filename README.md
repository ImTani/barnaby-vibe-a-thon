# Barnaby

**Every system deserves a butler.** *…even the old ones.*

[![Watch the demo video: That Time I Got Summoned Into a Bike Shop's 2009 Back Office (3:14)](docs/assets/barnaby-ad.jpg)](https://youtu.be/nhG8BF6nd-A)

*The demo video (3:14) is a product ad told as an anime parody. Every screen of the app in it is the real app,
replaying a recorded real run; the anime around it is ours.*

Barnaby is a voice-first agent for the software a business already runs on. Point him at a repo and **Synapse** reads
the code and turns its HTTP API into tools; Barnaby looks after the system from there. You ask in plain speech, and
he answers through the system's own tools. When the system can't do what you asked, he grows it, and nothing changes
without your yes:

| | When | What Barnaby does | The Synapse call |
|---|---|---|---|
| **Ask** | His tools can answer | Answers aloud, using the read-only tools he starts with | `build --auto --local`: an MCP server made from the repo |
| **Unlock** | The code can already do it, but he hasn't been given that ability | Asks, then adds it as a new tool when you click | a rebuild with `--endpoints`, choosing from every endpoint Synapse found (0.3 to 0.8 s) |
| **Compose** | You keep asking for the same steps | Offers to make them one step, built from the system's own functions | `build --custom --local`: Custom mode, on your own model provider |
| **Build** | Nothing in the code can do it | Writes the missing endpoint and its tests on a branch, says in plain words what it does, and adds it when you click | `build --discover` picks up the new endpoint |

**Shown on a real system.** On a 2009 bike-shop back office, [`scripts/demo_check.py`](scripts/demo_check.py) runs
the whole story against the real stack, with no mocks. Synapse found 23 endpoints, and Barnaby started with the 6
read-only ones. An unlock rebuilt his tools in 0.33 s. The Build wrote a workload report with 4 tests, all 23 of the
shop's tests passed, and Synapse discovered the new endpoint. All 16 checks passed on 26 and 28 Nov
([the run](#how-we-know-it-works)). Along the way we hit 7 issues in Synapse 0.1.9 and patched each one in the open
([the list](#synapse-019-issues-we-hit-and-the-disclosed-fix-up-pass)).

**Try it.** Tested on Windows 11; macOS and Linux are untested. With Git, Node.js 24 or later and
[uv](https://docs.astral.sh/uv/), run `bash scripts/setup.sh` (a couple of minutes), then
`.venv/Scripts/python -m barnaby serve` and open http://127.0.0.1:8700. Bring your own model: a free
[Google AI Studio](https://aistudio.google.com/apikey) key works (choose Gemini 3.5 Flash-Lite), or run one on your
own computer with Ollama. More in [Run it](#run-it).

Made for the 2nd Brain Labs × Geek Room Vibe-a-thon (Track 4, Open innovation), on
[Synapse CLI](https://www.npmjs.com/package/@2ndbrainlabs-ai/synapse-cli) 0.1.9.

---

## Why

Every small business runs on a system nobody has time to rewrite, and the person who wrote it eventually leaves.
Barnaby is the handover: point him at the repo, and the people who use the system every day get someone who can
answer, act and grow what's missing, in their words rather than a developer's. He reads the departing developer's
notes too, and they outrank the spec. More in [`docs/WRITEUP.md`](docs/WRITEUP.md).

## Synapse at the centre

Barnaby has **no tools of his own** apart from the ones that grow the system. Every tool he uses on a system comes
from a Synapse-generated MCP server, and each tier above is a Synapse call. Synapse's list of every endpoint it found
(`.synapse/surface_cache.json`) is his map of what the system *could* do, so he knows what to ask for before he
unlocks it. [`docs/MCP_SETUP.md`](docs/MCP_SETUP.md) has every command he runs.

### Synapse 0.1.9: issues we hit, and the disclosed fix-up pass

| Issue (confirmed in our smoke tests and runs) | What Barnaby does |
|---|---|
| Every generated parameter is `Any = None`: no types, nothing required | `fixup()` restores types and required flags from the discovered signature and payload examples |
| `raise_for_status()` hides the API's error body from the agent | `fixup()` returns the status code and error body instead |
| Writes `~/.synapse` even with telemetry off | Synapse runs with `HOME`/`USERPROFILE` set to a repo-local folder |
| Repeated builds write `_2.py`, `_3.py`…; Custom mode scans its own earlier outputs | Outputs are moved out of the repo after every build |
| Query params, router prefixes and `Literal` body fields are dropped | Our demo app uses full paths in decorators and path params; other repos need the same until Synapse fixes it |
| Generated servers need `mcp==1.30`: they import `mcp.server.fastmcp`, which mcp 2.x removed | A separate pinned runtime (`runtime/mcp-servers`, `mcp==1.30.0`) |
| Hosted Custom mode (Compose) runs on `claude-sonnet-4-5-20250929`, retired on 30 Nov 2026, so it fails for everyone (`LLM_UNAVAILABLE`, a 404); 0.1.9 is still the latest release on npm | Compose runs Synapse's local Custom mode (`--custom --local`) on Barnaby's own model provider; if hosted is chosen, the failure is explained in plain words with the switch to make |

Synapse's original output is kept beside each fixed server (`server.synapse.py`), so the fix-up is auditable.

---

## How we know it works

### The real run, end to end (`scripts/demo_check.py`, 26 Nov, 18:00 IST)

The story's requests in the film's order, typed as the voice layer would pass them, with every card approved
automatically (as if Martin clicked). Each outcome is checked against the shop's own API and git history. Times are
wall-clock per beat.

| Beat | Request | What happened | Time |
|---|---|---|---|
| 1 Arrival | "Barnaby, this is the shop's system. Look after them for me." | Synapse discovered **23 endpoints** (a cold first build of 9.1 s, then 0.36 s); 6 read-only tools exposed | 26.9 s |
| 2 Ask | "Which repairs are due tomorrow, and are we short on parts for any of them?" | 7 tool calls; five due, and Anika Banerjee's brake job is one pair of pads short | 13.2 s |
| 3 Unlock | "Order ten pairs of those brake pads from the usual supplier." | card "Let Barnaby order parts from your suppliers" → unlock `POST /api/purchase-orders` (rebuild 0.33 s) → write card → order placed (ten pairs from Madison, £65, order no. 3) | 15.4 s |
| 4 Compose | Sofia's (4475), Kwame's (4490) and Jana's (4488) bikes: "Text her it's ready to collect and mark it ready." Then Tom's (4481): "… And make handing back a bike a single step, would you?" | the first hand-back unlocks texting and job status (0.33 s, 0.34 s rebuilds); after the repeats Barnaby offers a single step; Synapse's Custom mode composed `notify_bike_ready_and_update_job` ("Hand back a bike in one step") from the shop's own functions (look up the job, text the customer, mark it ready) in 45 s, and Barnaby used it for Tom: all four texted and marked ready | 98.7 s (all four) |
| 5 Build | "Who's overloaded this week?" | the builder wrote `GET /api/reports/workload/{day}` + service + 4 tests in a worktree (62 s; 3 files, +100 lines) → 23 tests pass (Theo's 19 + 4) → plain-words card approved → merged → restart → `--discover` (24 endpoints) → "Dev … thirty-one hours … against his twenty" (the report reads exactly 31.0 h) | 94.6 s |
| 6 Act | "Move Dev's two wheel builds to Priya, please." | unlocked `assign` (0.36 s); jobs 4471 and 4472 now Priya's in the 2009 system; "that puts Dev on nineteen and a half hours" | 20.7 s |
| Speech | everything Barnaby said in the run | 26 lines, none with endpoint, API, tool, MCP, server, deploy, merge, diff, worktree or Synapse | |

That run thought on the Claude Code login and composed on Synapse's hosted Custom mode. Two things have changed
since: Synapse's hosted model was retired on 30 Nov, so Compose now runs Synapse's local Custom mode on Barnaby's own
model provider, and a model provider is now the default brain. On 3 Dec, on the current code, 14 of 16 checks passed;
the two Compose checks failed because the local model this computer had saved (Ollama) wasn't running. The first
full run on a provider is next.

**Run it yourself:** `.venv/Scripts/python scripts/demo_check.py` (about 4 minutes on a fast model; slower on a free
tier, which allows fewer requests a minute). It resets the demo world, then runs on the brain chosen in
**Settings → Brain**; `--claude-code` runs it on the Claude Code login instead, as on 26 Nov.

**Tests:** 228 Python tests cover the fix-up pass, the endpoint map, approval tiers, habit detection, the
plain-language cards, conversations, the provider worker, Settings, the Build writer and undo, Compose's routes, the
local API's guard, key handling, the provider's limits and voice. Two headless UI suites check the app's cards, live words, conversations,
layout and Settings. Commands are in [Run it](#run-it).

---

## Real vs staged

The app is real. The demo video replays a real recorded run on the real app, with the story's words in the thread and
parody overlays around it, like most product films.

| Thing | Status |
|---|---|
| Synapse discovery, MCP servers, Unlock rebuilds, `--discover` after Build | **Real** (every run) |
| Barnaby's answers, tool calls, approvals, the Build diff and its tests | **Real** (`demo_check` runs them; the video's cards, figures and diff come from the recorded run, [`ui/fixtures/demo-run.json`](ui/fixtures/demo-run.json)) |
| Compose in the 26 Nov run and the video | **Real**, on Synapse's hosted Custom mode with a free `SYNAPSE_API_KEY`, before the model behind it was retired on 30 Nov |
| Compose today: Synapse's local Custom mode on Barnaby's model provider | **Tested up to the provider request; not yet run live.** [`tests/test_compose.py`](tests/test_compose.py) runs the real Synapse CLI in `--custom --local` mode on a copy of the shop and checks that the request reaches a stub provider with the right model and key |
| Provider worker and Build writer | **The default.** Tested against a real MCP server and temporary git repos with scripted models, including checks, approval, merge and refusal paths. The recorded end-to-end runs used the Claude Code login |
| Voice (the app) | **Real** (push-to-talk → speech recognition → Barnaby → Kokoro), verified by `scripts/smoke/voice_e2e.py`. The voice layer has no model of its own: Barnaby's words come from the core |
| Spokes & Sprockets, Theo, Martin, Priya | **Fiction.** The shop, its people and its data are made up: a purpose-built 2009-style app ([`systems/spokes-and-sprockets`](systems/spokes-and-sprockets)) with 29 invented customers, seeded jobs and backdated git history |
| The demo video ([`video/ad/d/`](video/ad/d/)) | **The app's screens are real**: the app's film mode replays the recorded run with the story's words, captured frame by frame. Everything around it is a parody overlay of our own making (the anime and game interfaces, the VFX, two Blender shots) |
| Theo's 2009 pages in the video | An HTML recreation of the shop's pages with the shop's data. **One shot is staged**: the Reports page with the workload table. The real Build adds the report as an endpoint, which `demo_check` reads and Barnaby answers from; the shop's own Reports page still says "Coming soon!!" |
| The video's voices | Martin: **a real person** (the director, Tani); Theo and Priya: **real people**. Barnaby: **ElevenLabs v4** (voice "George"), free plan, credited on the end card. The app itself speaks with Kokoro |
| Parody, score and sound | The anime and game references are our own recreations: no art, sprites, fonts or logos from any show or game, and the end card says they belong to their owners. The score is an original J-rock bed played on real instrument plugins; the famous motifs it quotes (the Pokémon move and evolution jingles, the "Roundabout" intro) are **played on our own instruments** |
| Not done yet | A full rehearsal of the story on a model provider with a live key (Compose included); the hotkey overlay (the compact display exists); a trained wake word |

---

## How it works

```
 Listening (pluggable)   sherpa streaming ASR (own server), faster-whisper (local) or Groq Whisper
 Voice (pluggable)       Kokoro (George 75% + Fable 25%, misaki G2P, British) or Qwen3-TTS
 Voice pipeline          Pipecat + SmallWebRTC (browser mic, hold-to-talk or hands-free), spoken "yes" for write cards
 ─────────────────────────────── core (works text-only) ───────────────────────────────
 Systems registry ─► Synapse driver ─► MCP servers (one per system + one per composed skill)
        │                                   │ stdio
        ▼                                   ▼
 Worker agent (Pydantic AI provider, or optional Claude Code login) ◄── growth tools: capabilities, unlock, compose, build, connect
        │  every tool call ─► can_use_tool ─► tier policy ─► approvals (cards on the display)
        ▼
 Event bus (SSE) ─► display (his work inline in plain words, approval cards, What he can do) and the voice bridge
```

- **Synapse driver** ([`barnaby/synapse.py`](barnaby/synapse.py)) runs the pinned local CLI non-interactively, reads
  Synapse's endpoint list, moves generated servers out of the target repo (so the repo stays clean and diffs never
  include generated files), and applies the fix-up pass.
- **The brain** ([`barnaby/worker_byom.py`](barnaby/worker_byom.py)) runs on Pydantic AI, so any provider works:
  OpenRouter, OpenAI, Anthropic, Gemini, Groq or Ollama, chosen in Settings. A Claude Code login is an optional
  alternative ([`barnaby/worker.py`](barnaby/worker.py), the Claude Agent SDK). Both share one prompt, one tier gate
  and one set of growth tools ([`barnaby/toolkit.py`](barnaby/toolkit.py)).
- **Build** ([`barnaby/build.py`](barnaby/build.py)): a git worktree, a builder agent limited to that worktree
  ([`barnaby/build_writer.py`](barnaby/build_writer.py), on the same provider), the system's own test suite, then a
  plain-words explanation (what it does, what it reads and changes, the checks, that it can be undone), spoken and
  on the approval card with the diff folded underneath. Then a fast-forward merge on your click, a restart, and
  `synapse build --discover`.
- **Compose** (`compose_route` and `build_custom` in [`barnaby/synapse.py`](barnaby/synapse.py)): Synapse's local
  Custom mode composes the repo's own functions into one tool, on Barnaby's own model provider (or a Compose model
  set in **Settings → Synapse**), with no Synapse key. Barnaby also spots habits (the same chain of calls repeated)
  and offers to compose them.

<details>
<summary>The display and the voice, in detail</summary>

- **Display** ([`ui/`](ui/)): made for the person who runs the business rather than a developer. One column holds
  his words, his work and the cards in the order they happened. His work shows inline and collapsed, as one grey line
  in plain words ("Looked at repair jobs due on Tue 24 Nov, … 7s ›"), with a live line while he works; each step
  opens to its technical record. Above each answer the request stays pinned ("You asked"), waits are labelled, a
  Build shows a live checklist, and every yes leaves a receipt. A side panel keeps one "Changes" list (what changed,
  when, and whose yes) and the earlier conversations. "What he can do" opens on a floor plan of the system (each area
  a room with how much of it is open, keys at the doors, the new piece marked). The design is written up in
  [`DESIGN.md`](DESIGN.md) and [`PRODUCT.md`](PRODUCT.md). `?theme=dark` gives dark, `?overlay=1` the compact
  window, `?skin=classic` the old developer look, and `?mock=1` replays the 26 Nov run with no agent and no shop.
- **Voice** ([`voice/`](voice/)): a separate Pipecat process that only the core may use. It has no model of its own:
  a small bridge passes what it hears to the core, acknowledges requests, narrates growth steps and speaks Barnaby's
  replies; a spoken "yes" resolves write cards. Hold "Hold to talk" (or Space) and the words he hears appear in the
  composer as you speak.

</details>

### Safety, in plain language

Every card speaks to the household, not a developer: what it does, what it reads and changes, the checks and the
undo. The endpoint and arguments are folded under "Technical detail" for whoever wants them, and a Build card folds
the change itself under "See the change". Barnaby's prompt keeps the machine's words out of what he says aloud, and
`demo_check` fails the run if any slip through ([`barnaby/policy.py`](barnaby/policy.py),
[`barnaby/toolkit.py`](barnaby/toolkit.py)).

| Action | Gate |
|---|---|
| Read-only tool call | none |
| Data write (POST/PUT/PATCH, composed skills) | a card that names the action ("Yes, order them", "Yes, send it"; always "Not now" beside it): click it, or just say "yes" |
| Unlock / Compose | one click ("Give him the key", "Yes, make it"); a spoken yes doesn't count |
| Build (writes code) | Barnaby says what he made, what it reads and changes, that the checks pass and that it can be undone. Approve with a click on "Yes, add it", **never by voice alone**. Worktree; tests must pass; revertable |
| Deny-list | endpoints that can never be exposed (e.g. `DELETE /api/jobs/{job_id}`) |

<details>
<summary>On this computer: the local API, the voice bot and your keys</summary>

The app's API has no login, so it answers only local, same-origin requests: it refuses a request whose Host isn't
`localhost`, `127.0.0.1` or `::1` (DNS rebinding), whose Origin isn't the app's own, or that the browser marks as
cross-site (`guard` in [`barnaby/server.py`](barnaby/server.py)). The voice bot answers only the core: each launch
gets its own token, and every request must come to a loopback host name ([`voice/guard.py`](voice/guard.py)). Keys
stay in the gitignored `.barnaby/secrets.json`. The browser sees only whether a key is saved and, at most, its last
four characters; the event log replaces any key it would carry with "[a key]"; and each child process gets only the
key it needs, if any, with credential-named variables stripped ([`barnaby/store.py`](barnaby/store.py),
[`barnaby/events.py`](barnaby/events.py)). None of this is a sandbox: a Build runs the system's own tests, which is
ordinary local code execution.

</details>

---

## Run it

Everything is repo-local: venvs, `node_modules`, model and package caches, Synapse's home. Delete the folder and
nothing remains (except that, on the Claude Code login, the Agent SDK's transcripts land in `~/.claude/projects`, as
with any Claude Code session).

**What you need.** Git, Node.js 24 or later (26 LTS recommended) and [uv](https://docs.astral.sh/uv/) (0.13.6 or
later fetches the exact Python 3.14.10 we verified, into the repo, so you don't install Python yourself). Tested on
Windows 11. The setup script and the app handle macOS and Linux paths, but we haven't run them there.

**Set up and serve**, from the repo root:

```bash
bash scripts/setup.sh                         # PowerShell: .\scripts\setup.ps1
.venv/Scripts/python -m barnaby serve         # macOS/Linux: .venv/bin/python -m barnaby serve
```

The commands below use the Windows path; on macOS and Linux use `.venv/bin/python`. The setup script checks Git, Node
and uv, has uv fetch Python into the repo, installs the Synapse CLI and the Python environments, and creates the demo
world. A second run changes nothing. `--voice` (`-Voice`) also installs voice (about 1.5 GB), `--dry-run` (`-DryRun`)
prints what would run, and `--reset` (`-Reset`) recreates the demo world.

**Choose a brain.** Open http://127.0.0.1:8700; **Settings → Brain** opens first. Pick a provider (OpenRouter,
OpenAI, Anthropic, Google Gemini, Groq, or Ollama on your own computer), paste its key and choose a model. No key
yet? [Google AI Studio](https://aistudio.google.com/apikey) gives one free. On its free tier, Gemini 3.5 Flash-Lite
allows about 15 requests a minute and 500 a day, while Gemini 3.8 Flash allows only 20 a day; check your own limits
on AI Studio's rate-limit page. Barnaby waits out a per-minute limit and tells you plainly when the day's allowance
is used up. Keys stay on your computer, in the gitignored `.barnaby/secrets.json`. **Claude Code is optional**: turn
on "Use your Claude Code login instead" if you already use it.

**Then say hello.** Type (or say) *"Barnaby, this is the shop's system."* He starts the demo shop on
http://127.0.0.1:8101 himself. **Settings → Status** is the doctor: it shows anything missing, each with its fix. A
step-by-step tour, with what to say and what appears, is in [`docs/WALKTHROUGH.md`](docs/WALKTHROUGH.md).

**Your own system.** Start its HTTP API, then use *Connect a system* ("+" in the composer, or the foot of *What he can
do*) with a name, the repo path and the API's URL, or tell Barnaby the repo path and the URL its API runs at. Synapse
0.1.9 drops query parameters and router prefixes, so routes written with full paths work best (see
[the issues we hit](#synapse-019-issues-we-hit-and-the-disclosed-fix-up-pass)).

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

<details>
<summary>More: tests, text only, Settings, voice, environment, the video</summary>

- **Tests:** `.venv/Scripts/python -m pytest -q` (228 tests), `node tests/ui/check_app.js` (the app's UI suite),
  `node tests/ui/check_settings.js` (onboarding, keys, voice settings, keyboard and mobile layout),
  `node tests/ui/check_settings_live.js` (an isolated real server and browser, without provider calls), and
  `.venv/Scripts/python scripts/demo_check.py` (the whole story). The UI suites drive the installed Chrome through
  `puppeteer-core`, from `npm ci` in `video/`.
- **Text only:** `.venv/Scripts/python -m barnaby connect shop`, then
  `.venv/Scripts/python -m barnaby ask "Which repairs are due tomorrow?"`. There's no display to click in a
  terminal, so a request that needs a card wants `--auto write,grow,build` (approve every card, as `demo_check` does).
  `demo_reset.py` stops the shop again.
- **Settings:** the sliders button in the top bar. Its sections are Brain, Voice, Synapse, Systems, What he can do,
  Approvals, Look and Status. In Systems, "Re-scan" or "Disconnect" a system; in What he can do, "Take the key back"
  (the shortcuts that use it stop too), "Remove" a shortcut, or "Undo" something he built. All but Re-scan ask to be
  confirmed first. Undo reverts his commit on a separate worktree and runs the system's checks before changing its
  repo.
- **Voice:** `bash scripts/setup.sh --voice` installs its runtime and models; **Settings → Status** says what is
  missing. In **Settings → Voice**, choose the "Listening engine" ("Whisper on this computer", "A sherpa server", or
  "Groq in the cloud"), the microphone ("Test the microphone" shows its level), echo cancellation and noise
  suppression, the speaker ("Play a test sound"), "Hands-free" and the "Wake phrase", his voice and his speed ("Hear
  his voice" previews it). "Voice service" starts and stops the voice bot. Then hold Space or "Hold to talk".
- **Voice started by hand:** `runtime/voice/.venv/Scripts/python voice/bot.py -t webrtc --port 7860` also works. The
  bot writes its own token to `.demo/barnaby/voicebot-hand.json`, where the core finds it; Barnaby uses that bot but
  never stops or restarts it.
- **Environment configuration:** `.env.example` documents the provider, model, keys, Compose and voice settings. The
  process environment wins over `.barnaby/` settings, then `.env`, then defaults. A setting exported in the shell must
  be changed there; Settings reports it as locked.
- **Replay a recorded run** (no agent, no shop): `http://127.0.0.1:8700/?mock=1`.
- **The demo video:** `node video/v2/film/render.js --cues=video/ad/d/cues.json --scenes=../../ad/d/scenes/manifest.js
  --audio=video/ad/d/audio/soundtrack.wav --name=barnaby_d` renders it to `video/v2/film/out/` (needs `npm ci` in
  `video/`, the installed Chrome and `ffmpeg` on PATH; see [`video/ad/d/`](video/ad/d/)).

</details>

## Repo map

| Path | What |
|---|---|
| `barnaby/` | the core: Synapse driver, systems registry, the brain (any provider, or the optional Claude Code login, sharing `toolkit.py`), Build and its writer, policy, events, settings and keys (`store.py`), API server |
| `ui/` | the app (plain HTML/CSS/JS, SSE): the look is `ui/skins/app3.css`, the floor plan `ui/plans.js`, the replay `ui/fixtures/demo-run.json` |
| `DESIGN.md`, `PRODUCT.md` | the app's design system and who it's for |
| `voice/` | the voice layer (Pipecat bot, sherpa STT service, Kokoro voice, bridge) |
| `systems/spokes-and-sprockets/` | the demo world: Theo's 2009 back office (FastAPI, SQLite, Jinja, 19 tests) |
| `tests/` | unit tests, the headless UI suites (`tests/ui/`), the live-words voice test (`tests/voice/`) |
| `scripts/` | `setup.sh` and `setup.ps1`, `demo_reset.py`, `demo_check.py`, smoke tests, dev helpers |
| `sandbox/smoke_app/` | a small FastAPI app that probes Synapse 0.1.9's pitfalls (the table above) |
| `runtime/` | separate pinned runtimes: MCP servers, the legacy app and voice (Python 3.14), audio for the video (3.12) |
| `docs/` | [`WRITEUP.md`](docs/WRITEUP.md), [`WALKTHROUGH.md`](docs/WALKTHROUGH.md) (a guided tour, and what's in it for developers), [`MCP_SETUP.md`](docs/MCP_SETUP.md) |
| `video/` | how the demo video is made, from code (about half the repo's files; not needed to run the app): [`video/README.md`](video/README.md) |
