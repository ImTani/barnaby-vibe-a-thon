# MCP setup

Barnaby has no hand-written tools for the systems he looks after. Every system tool is an MCP server that **Synapse
generates from the system's own code**, and Barnaby grows by asking Synapse for more. This page lists the servers, how
they're built and attached, and how to use the same servers from Claude Code, Claude Desktop or Cursor.

## The servers

| Server (MCP name) | What it is | Built by | Runs in |
|---|---|---|---|
| `<system>` (e.g. `shop`) | One passthrough HTTP tool per exposed endpoint of the system | `synapse build --auto --local --endpoints "…"` | `runtime/mcp-servers/.venv` (`mcp==1.30`), stdio |
| `<system>-k<N>` (e.g. `shop-k1`) | One composed skill: several of the system's internal functions fused into one tool | `synapse build --custom --local -q "…"` (Custom mode on Barnaby's model provider; or hosted, below) | same runtime, stdio, with the repo on `PYTHONPATH` |
| `barnaby` | Barnaby's growth tools: `capabilities`, `unlock`, `compose`, `build`, `connect` | hand-written ([`barnaby/toolkit.py`](../barnaby/toolkit.py)) | in-process (Agent SDK `create_sdk_mcp_server`, or Pydantic AI function tools) |

Tools are addressed as `mcp__<server>__<tool>`, for example `mcp__shop__jobs_due` or
`mcp__shop-k1__hand_back_finished_bike`. A composed skill's tool name is Synapse's and varies from run to run (the
25 Nov evening run made `notify_bike_ready_and_update_job`); the person sees the plain name Barnaby gave it ("Hand
back a bike in one step").

Where they live (all generated files stay out of the target repo, so its diffs stay clean):

```
.demo/barnaby/
  systems.json                         the registry: each system's repo, base URL, exposed endpoints, deny-list, skills
  servers/shop/server.py               Synapse's server after Barnaby's fix-up pass (what actually runs)
  servers/shop/server.synapse.py       Synapse's original output, kept for audit
  servers/shop/skills/<tool>_server.py composed skills (Synapse Custom output, unmodified)
<repo>/.synapse/surface_cache.json     Synapse's list of every endpoint it found (Barnaby's map)
```

## How Barnaby drives Synapse

All calls go through [`barnaby/synapse.py`](../barnaby/synapse.py). It runs the pinned local CLI
(`node_modules/@2ndbrainlabs-ai/synapse-cli`, 0.1.9) with `HOME`/`USERPROFILE` redirected to `.cache/synapse-home`
(Synapse otherwise writes `~/.synapse`), `SYNAPSE_TELEMETRY=0`, and no stdin. Of Barnaby's keys, a run gets only
Synapse's own key, if one is saved (Auto, hosted Compose), or, for Compose on a provider, that provider's key.

| Moment | Command (run in the target repo) | Then |
|---|---|---|
| **Connect** | `synapse build --auto --local --all-endpoints`, then `--endpoints "<starter set>"` | read `.synapse/surface_cache.json`; expose the read-only starters |
| **Unlock** | `synapse build --auto --local --endpoints "<exposed>,<new>"` (under a second: 0.3–0.8 s in our runs) | reconnect the `<system>` server; the turn continues with the new tool |
| **Compose** | `synapse build --custom --local -q "<one-sentence job>"`, with `SYNAPSE_LLM_PROVIDER`, `SYNAPSE_LLM_MODEL` (the brain's model, or the Compose model from Settings), `SYNAPSE_LLM_BASE_URL` when one applies, and that provider's key in its environment; no `synapse init` and no Synapse key. Hosted instead (a choice in Settings, failing upstream for now): `synapse init` once per repo, then `synapse build --custom -q "…"` with `SYNAPSE_API_KEY` (15 to 45 s in our hosted runs) | register `<system>-k<N>`; the turn continues with the skill |
| **Build** | after Barnaby's code is merged and the system restarted: `synapse build --auto --local --endpoints "…,<new>" --discover` | the new endpoint appears in Synapse's endpoint list and as a tool |

After every Auto build Barnaby applies a small, disclosed fix-up pass (`fixup()`), for issues we confirmed in
Synapse 0.1.9:

```diff
-def create_purchase_order(part_id: Any = None, quantity: Any = None, supplier: Any = None) -> dict:
+def create_purchase_order(part_id: float, quantity: float, supplier: Any = None) -> dict:
     ...
     resp = requests.post(url, headers=headers, json=payload)
-    resp.raise_for_status()
+    if resp.status_code >= 400:
+        try:
+            return {"ok": False, "status_code": resp.status_code, "error": resp.json()}
+        except ValueError:
+            return {"ok": False, "status_code": resp.status_code, "error": resp.text[:2000]}
```

1. Types and required flags come back (Synapse emits every parameter as `Any = None`). Path parameters become
   `str | int`, body fields take the type of their example, and fields with a null example stay optional.
2. Error bodies reach the agent instead of a bare exception, so Barnaby can say *why* something failed.

## How the worker attaches them

The optional Claude Code worker, [`barnaby/worker.py`](../barnaby/worker.py), builds the Claude Agent SDK options from
the registry:

```python
ClaudeAgentOptions(
    mcp_servers={
        "shop":    {"type": "stdio", "command": "runtime/mcp-servers/.venv/Scripts/python",
                    "args": [".demo/barnaby/servers/shop/server.py"],
                    "env": {"ENDPOINT_BASE_URL": "http://127.0.0.1:8101"}},
        "shop-k1": {"type": "stdio", "command": "runtime/mcp-servers/.venv/Scripts/python",
                    "args": [".demo/barnaby/servers/shop/skills/hand_back_finished_bike_server.py"],
                    "env": {"PYTHONPATH": ".demo/spokes-and-sprockets", "SPOKES_DB": "…/shop.db"}},
        "barnaby": <in-process SDK server>,
    },
    strict_mcp_config=True, tools=[],            # MCP tools only: no shell, no files
    setting_sources=[],                           # never load the user's ~/.claude settings or plugins
    can_use_tool=worker._can_use_tool,            # every call -> tier policy -> approvals
)
```

- `can_use_tool` hands each call to the shared tier gate (`gate()` in [`barnaby/toolkit.py`](../barnaby/toolkit.py)):
  reads pass; writes and composed skills raise a confirmation card (a click or a spoken "yes"); Unlock and Compose
  raise a one-click "grow" card; Build raises a card that explains the change in plain words, with the diff folded
  underneath, and takes a click only. Deny-listed endpoints never pass.
- Every card is written for the person, not a developer. Its `title` and `detail` are plain words ("Let Barnaby order
  parts from your suppliers"); the endpoint, tool name and arguments travel in the approval event's `technical` field,
  which the app keeps folded under "Technical detail" ([`barnaby/policy.py`](../barnaby/policy.py)).
- When a growth step changes a server, the worker reconnects it (`reconnect_mcp_server`), or starts a new client on
  the same session when the set of servers changes (a new system or a new skill), and continues the turn.

The default provider worker ([`barnaby/worker_byom.py`](../barnaby/worker_byom.py), `BARNABY_WORKER_BACKEND=provider`,
on the provider chosen in Settings → Brain) attaches the very same stdio servers as Pydantic AI `MCPToolset`s, names
their tools `mcp__<server>__<tool>` the same way, and puts every call through the same `gate()`. The growth tools
are plain function tools wrapping the same functions, so the prompt, the cards and the events are identical whichever
model is thinking.

## Use the same servers from your own MCP client

The generated servers are ordinary stdio MCP servers. With the system running (for the shop:
`.venv/Scripts/python scripts/demo_reset.py`, then `.venv/Scripts/python -m barnaby connect shop`, which also starts
the shop on port 8101), add them to any client. Use absolute paths: below, `<barnaby>` stands for the absolute path of
your clone of this repo, with forward slashes.

**Claude Code**

```bash
claude mcp add shop --env ENDPOINT_BASE_URL=http://127.0.0.1:8101 -- \
  <barnaby>/runtime/mcp-servers/.venv/Scripts/python.exe \
  <barnaby>/.demo/barnaby/servers/shop/server.py
```

**Claude Desktop / Cursor** (`claude_desktop_config.json` / `.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "shop": {
      "command": "<barnaby>/runtime/mcp-servers/.venv/Scripts/python.exe",
      "args": ["<barnaby>/.demo/barnaby/servers/shop/server.py"],
      "env": { "ENDPOINT_BASE_URL": "http://127.0.0.1:8101" }
    },
    "shop-k1": {
      "command": "<barnaby>/runtime/mcp-servers/.venv/Scripts/python.exe",
      "args": ["<barnaby>/.demo/barnaby/servers/shop/skills/hand_back_finished_bike_server.py"],
      "env": {
        "PYTHONPATH": "<barnaby>/.demo/spokes-and-sprockets",
        "SPOKES_DB": "<barnaby>/.demo/spokes-and-sprockets/shop.db"
      }
    }
  }
}
```

You get the tools Barnaby has grown so far, but not his approvals, voice, or growth. Those live in Barnaby's own
loop, which is the point of the project.

## Connect your own repo

Barnaby works on any repo Synapse can scan (Python FastAPI/Flask/aiohttp and Node routes; see the pitfalls in the
[README](../README.md#synapse-019-issues-we-hit-and-the-disclosed-fix-up-pass)). Start its HTTP API, then:

- in the app: *Connect a system* ("+" in the composer, or the foot of *What he can do*), with a name, the repo path
  and the API's URL; or
- by voice or text: *"Barnaby, this is our inventory service, in D:/code/inventory, running on port 9000."*

Compose needs no Synapse account: it runs Synapse's local Custom mode on the model provider chosen in **Settings →
Brain** (**Settings → Synapse** can give it a model of its own, and its "Test" checks the route without composing
anything). Synapse's hosted Compose, with a Synapse key, is the other choice there; it fails upstream for now, because
the model behind it was retired on 30 Nov 2026. Nothing else in Synapse needs an account.
