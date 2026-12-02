# Barnaby: write-up

## The problem

Most small businesses, and most departments in big ones, run on software nobody has time to rewrite. It was written
years ago by someone who has since moved on, or is about to. It works, but it's locked up:

- the only way in is a dated UI, one page at a time, across nine browser tabs;
- what it *could* do is buried in code nobody reads (often the API is there, and the UI never got a button for it);
- what it *can't* do (a report, a shortcut for something done twelve times a day) waits for a developer who isn't coming.

AI assistants don't help much here, because they can't touch the system. Someone has to write the integration first,
and in this setting that someone doesn't exist.

## The idea

**Point an agent at the repo, and the system gets a butler.** Barnaby is voice-first because the people who run these
systems are on the shop floor, not at a terminal. He starts with what's safe, and grows only with permission:

1. **Ask.** Synapse turns the repo's endpoints into MCP tools. Barnaby starts with the read-only ones and answers
   questions through them ("Which repairs are due tomorrow, and are we short on parts?").
2. **Unlock.** When nothing he has can do the job, he checks Synapse's map of the system. If an endpoint exists that
   would do it, he asks, then takes it ("There's an ordering endpoint I haven't taken. May I?").
3. **Compose.** When you keep asking for the same chain of steps, he fuses them into one skill, composed by Synapse
   from the system's own internal functions, on the same model provider he thinks with.
4. **Build.** When the system genuinely can't do it, he writes the missing endpoint himself, in a git worktree, with
   tests, following the departing developer's notes. Before it lands he tells you, in plain words, what it does,
   what it reads and what it changes, that the checks still pass and that it can be undone. The change itself is
   there for whoever wants to read it, and nothing lands without your click.

The person he works for runs the business, not the code, so every question and every card is in the household's words:
"Let Barnaby order parts from your suppliers", not `POST /api/purchase-orders`. The technical record is kept, folded
under each step and card, for whoever looks after the code.

The demo's story is a handover: Theo wrote his uncle's bike-shop back office in 2009 and leaves on Friday. He
introduces Barnaby to the system, and the knowledge in Theo's code and README stays with the shop.

## Why Synapse fits

Synapse is the reason this is a product and not a consulting job. Each of Barnaby's tiers is a Synapse capability:

| Barnaby needs to… | Synapse provides |
|---|---|
| work with a repo he has never seen, with no integration code | `build --auto --local`: an MCP server straight from the code, in under a second, with no model call |
| know what the system *could* do beyond what he's been given | the surface cache: every endpoint discovered, with descriptions and payloads, before any is exposed |
| take a new ability in the middle of a conversation | `--endpoints` rebuilds in under a second (0.3–0.8 s in our runs), so an unlock is instant |
| turn a repeated chain into one reliable step | Custom mode composes internal functions into a verified tool; its `--local` mode runs on the model provider you bring |
| use the endpoint he just wrote | `--discover` picks it up after the merge |

Without Synapse, each of those is a hand-written integration per system. With it, Barnaby is the same code for every
repo, and the per-system work is zero.

## What we built

- **The core** (`barnaby/`): the Synapse driver, a systems registry and process manager, the worker agent with
  Barnaby's growth tools, a tiered approval policy, the Build tier, and an event stream. There are two workers: the
  Pydantic AI provider worker (OpenRouter selected initially in Settings) and an optional Claude Agent SDK worker
  on a Claude Code login. Build uses the selected provider too (`barnaby/build_writer.py`), through file tools
  confined to its worktree and the system's checks; the Claude Agent SDK writes the code only in Claude Code mode.
  Compose runs Synapse's local Custom mode on the same provider, with no Synapse key. Both workers share one prompt,
  one tier gate and one set of growth tools (`barnaby/toolkit.py`).
- **Plain-language approvals** (`barnaby/policy.py`, `barnaby/build.py`): every card leads with plain words; the
  endpoint, arguments and test line travel separately in the approval event's `technical` field. A Build is explained
  (does, reads, changes, checks, undo) before it can be approved. Writes take a click or a spoken "yes"; new keys,
  shortcuts and code changes take a click, never a spoken yes. Barnaby's prompt keeps "endpoint", "API", "tool",
  "server", "diff" and the rest out of what he says, and `demo_check` checks it.
- **The app** (`ui/`, round 3, approved and now the default): modelled on the Claude and Codex desktop apps. His work
  shows inline and collapsed as plain-words lines, with one live line (his mark at work, what he's doing, a timer)
  while he works. His words are set in an upright serif, brass is the one brand colour, and his mark is a counter bell
  wearing a bow tie. A side panel shows the keys you gave him and what he made with your say-so; "What he can do"
  lists every ability in plain words. The design is documented in `DESIGN.md` and `PRODUCT.md`; `?skin=classic`
  keeps the first, developer-facing display.
- **Settings** (`ui/settings.js`, `barnaby/setup_routes.py`), in eight sections: Brain (the provider, its key and
  model, or the Claude Code login), Voice (the listening engine, the microphone with a live level, echo cancellation
  and noise suppression, the speaker and a test sound, hands-free, the wake phrase, his voice by name or a custom
  blend, his speed and a preview, and the voice service), Synapse (the CLI, and where Compose runs), Systems, What he
  can do, Approvals, Look and Status (the setup doctor). What he can do is where you take a key back (the shortcuts
  that use it stop too), remove a shortcut or undo a build (its checks run first), each after a confirm. Keys stay
  in the gitignored `.barnaby/secrets.json`: the browser sees only whether each is saved and, at most, its last four
  characters; the event log replaces any key with "[a key]"; and each child process gets only the key it needs.
- **Local safety** (`barnaby/server.py`, `voice/guard.py`): the API answers only local, same-origin requests (a Host
  and Origin guard against other sites and DNS rebinding), and the voice bot answers only the core, which holds its
  per-launch token.
- **The voice layer** (`voice/`): Pipecat over WebRTC, speech recognition (local Whisper by default, streaming
  sherpa on our own server, or Groq), and Barnaby's voice (Kokoro, a George/Fable blend, with misaki phonemes and
  question intonation).
- **The demo world** (`systems/spokes-and-sprockets/`): a purpose-built 2009-style back office with 23 endpoints,
  29 made-up customers and their jobs, 19 tests, a README full of Theo's notes, and git history going back to 2009.
- **Proof** (`scripts/demo_check.py`): the whole story in the demo's order, run against the real stack and checked
  against the shop's own API and git history, plus a check that nothing Barnaby said used the machine's words.
  16 of 16 checks passed in its full run of 26 Nov, on the Claude Code login. 198 Python tests cover the core,
  Settings, provider Build and undo, Compose, keys, the guards, voice and management, with headless UI suites for
  the app and Settings (`tests/ui/check_app.js`, `tests/ui/check_settings.js`). The 16/16 run is the recorded
  Claude Code benchmark; a live run on another provider needs its key.
- **The demo video** ([on YouTube](https://youtu.be/nhG8BF6nd-A), 3:14; source in `video/ad/d/`): *That Time I Got Summoned Into a Bike Shop's 2009 Back Office*, a
  product ad told as an anime parody, rendered from code. Every app screen in it is the real app in its film mode,
  replaying the recorded run with the story's words and captured frame by frame on the video's clock. Around it sit
  our own parody overlays (an isekai title, a System window, a scouter, a GBA text box and evolution, Fusion, a trading
  card, To Be Continued), a VFX layer keyed to the music's hits, and two Blender shots. The score is an original J-rock
  bed played by real instrument plugins, with every effect a motif the band plays. Martin is voiced by a real person
  (who also sings the crowd vocals), Theo and Priya by real people, Barnaby by ElevenLabs v4. An HTML film engine draws
  every frame as a pure function of time, and ffmpeg encodes them. A longer story film (`video/v2/`) is parked.

## Results (one real run, 26 Nov, 18:00 IST)

`demo_check`, in the demo's order, every card approved automatically:

| Beat | Time | Notes |
|---|---|---|
| Connect | 26.9 s | 23 endpoints discovered; Synapse's cold first build took 9.1 s, then 0.36 s |
| Ask | 13.2 s | correct shortfall (Anika's brake job, one pair of pads short) |
| Unlock + order | 15.4 s | rebuild 0.33 s; ten pairs ordered from Madison (order no. 3, £65) |
| Four hand-backs + Compose | 98.7 s | texting and job status unlocked on the first (0.33 s, 0.34 s); Barnaby offered a single step after the repeats; Synapse's hosted Custom mode composed it in 45 s from three of the shop's own functions (look up the job, text the customer, mark it ready); Tom's bike handed back with it; all four customers texted and jobs marked ready |
| Build + answer | 94.6 s | endpoint, service and 4 tests written in 62 s (3 files, +100 lines); the shop's 19 tests plus the builder's 4 pass (23); explained, approved, merged, restarted, rediscovered; exact answer (Dev 31 h against 20) |
| Act | 20.7 s | unlocked `assign` (0.36 s); both wheel builds moved to Priya; Dev down to 19.5 h |
| Speech | | 26 lines said, none in the machine's words |

The Build answer is exact because of a rule we learned the hard way: early on, Barnaby added up the hours himself from
raw listings and got it subtly wrong (he counted finished jobs). Now totals are the system's job. If no report exists,
he builds one, and the departing developer's README outranks his own spec, so "workload" means what the shop means.

## What we learned about Synapse 0.1.9

We hit and confirmed a handful of issues, all worked around in the driver and disclosed in the README: untyped
optional parameters (`Any = None` everywhere), error bodies hidden by `raise_for_status`, writes to `~/.synapse` even
with telemetry off, `_2.py` files on rebuild, Custom mode scanning its own earlier outputs, and dropped query params,
router prefixes and `Literal` fields. Barnaby's fix-up pass keeps Synapse's original output beside the fixed one.
Its generated servers import `mcp.server.fastmcp`, which mcp 2.x removed, so they run on a runtime pinned to
`mcp==1.30.0`. And hosted Custom mode runs on `claude-sonnet-4-5-20250929`, which was retired on 30 Nov 2026, so
hosted Compose now fails for everyone; 0.1.9 is still the latest release on npm. Barnaby composes with Synapse's
local Custom mode on his own model provider instead.

## Limits, honestly

- The recorded end-to-end runs (16/16) used the Claude Code login. The provider worker, the provider Build writer
  and Compose on a provider are tested with scripted models and a stub provider; a full rehearsal of the story on a
  live provider is still to do.
- Synapse sends no auth headers in local Auto mode, so systems behind auth need a proxy or a token-aware fix-up.
- Compose now runs Synapse's local Custom mode on Barnaby's own model provider, and that route is tested only up to
  the request reaching a stub provider with the right model (`tests/test_compose.py`); a live compose on a real
  provider hasn't been run since the switch on 3 Dec. The 26 Nov run and the demo video composed on Synapse's hosted
  service, before its model was retired. Hosted Compose stays a choice in Settings and fails upstream for now.
- The voice layer has no model of its own: it passes what it hears to the core and speaks what Barnaby says. In the
  demo video, Martin, Theo and Priya are voiced by real people (recorded in DubMate); Barnaby is ElevenLabs v4,
  credited on the end card.
- The demo video replays a real recorded run with the story's words, like most product films; its anime and game
  references are parodies of our own making (no art, fonts or logos from any show or game). One shot is staged: Theo's
  Reports page with the workload table (the real Build adds the report as an endpoint, not an HTML page). The shop, its
  people and its data are fictional, and no real brand logos are used.

## What's next

A trained wake word (our own Rust library), the hotkey overlay as a real always-on-top window, a live run of the
bring-your-own-model worker on an open model, a live compose on a model provider, and tuning when Barnaby offers to
compose (today he offers once a chain of calls has repeated three times in a session).
