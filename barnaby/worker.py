"""The worker: Barnaby's heavy thinking. Claude Agent SDK on the local Claude Code login (or an API key).

- Every connected system's Synapse-generated MCP server is attached over stdio.
- Barnaby's own growth tools (capabilities / unlock / build) are an in-process MCP server.
- Every tool call passes through can_use_tool -> the tier policy -> approvals.
- After a turn in which Barnaby grew (unlock/build), the affected servers are reconnected and the turn
  continues automatically, so the new tool is used straight away.

The prompt, the tier gate and the growth tools live in toolkit.py, shared with the any-model worker (worker_byom.py).
"""
from __future__ import annotations

import asyncio
import contextlib
from typing import Any

from claude_agent_sdk import (
    AssistantMessage,
    ClaudeAgentOptions,
    ClaudeSDKClient,
    PermissionResultAllow,
    PermissionResultDeny,
    ResultMessage,
    SystemMessage,
    TextBlock,
    ToolResultBlock,
    ToolUseBlock,
    UserMessage,
    create_sdk_mcp_server,
    tool,
)

from .brain import SetupError, apology
from .config import STATE, demo_today, settings
from .events import bus, redact
from .toolkit import (
    MAX_CONTINUATIONS,
    SYSTEM_PROMPT,
    GrowthTool,
    WorkerState,
    continuation,
    gate,
    growth_tools,
    system_servers,
)


def _text(s: str) -> dict:
    return {"content": [{"type": "text", "text": s}]}


class Worker(WorkerState):
    def __init__(self):
        super().__init__()
        self.client: ClaudeSDKClient | None = None
        self._servers_key: tuple = ()
        self.session_id: str | None = None

    # ── Barnaby's own tools (toolkit.py), as an in-process MCP server ──
    def _meta_server(self):
        def sdk_tool(t: GrowthTool):
            async def handler(args: dict[str, Any]) -> dict:
                return _text(await t.run(self, args))
            return tool(t.name, t.description, t.json_schema())(handler)

        return create_sdk_mcp_server("barnaby", tools=[sdk_tool(t) for t in growth_tools()])

    # ── permission gate: the shared tier policy ──
    async def _can_use_tool(self, tool_name: str, tool_input: dict, context) -> PermissionResultAllow | PermissionResultDeny:
        refusal = await gate(tool_name, tool_input)
        return PermissionResultAllow() if refusal is None else PermissionResultDeny(message=refusal)

    # ── client lifecycle ──
    def _servers(self) -> dict:
        servers = system_servers()
        servers["barnaby"] = self._meta
        return servers

    async def _ensure_client(self) -> ClaudeSDKClient:
        if not hasattr(self, "_meta"):
            self._meta = self._meta_server()
        servers = self._servers()
        key = tuple(sorted(servers))
        if self.client and key == self._servers_key:
            return self.client
        if self.client:
            await self.client.disconnect()
        opts = ClaudeAgentOptions(
            model=settings.worker_model,
            system_prompt=SYSTEM_PROMPT.format(today=demo_today() or "today"),
            mcp_servers=servers, strict_mcp_config=True,
            tools=[], setting_sources=[], permission_mode="default", can_use_tool=self._can_use_tool,
            env=settings.worker_env(), cwd=str(STATE), max_turns=40, effort="medium",
            resume=self.session_id,
        )
        self.client = ClaudeSDKClient(opts)
        await self.client.connect()
        self._servers_key = key
        return self.client

    async def close(self) -> None:
        client, self.client, self._servers_key = self.client, None, ()
        if client:
            await client.disconnect()

    async def refresh(self) -> None:
        """Settings changed the brain (its model or login): the next turn connects afresh, resuming the same chat."""
        await self.close()

    async def reload_servers(self, names: set[str] | frozenset[str] = frozenset()) -> None:
        """A system's tools changed outside a turn (a key taken back, a shortcut removed, a build undone): reconnect
        on the next turn, resuming the same chat."""
        await self.close()

    # ── conversations: New conversation starts a fresh context; an earlier one can be reopened ──
    def context(self) -> str | None:
        return self.session_id

    async def set_context(self, ctx: str | None) -> None:
        """Switch the chat context (None = a fresh conversation). What he can do and every change stay: they live in
        the systems and the approvals, not in the chat. The client resumes the chosen session on its next turn."""
        if ctx == self.session_id:
            return
        self.session_id = ctx
        if self.client:
            await self.client.disconnect()
            self.client = None
            self._servers_key = ()

    # ── a turn ──
    async def ask(self, text: str) -> str:
        async with self.lock:
            self.busy = True
            self.turn += 1
            turn = self.turn
            bus.emit("turn.start", turn=turn, text=text)
            final = ""
            try:
                client = await self._ensure_client()
                prompt = text
                for _round in range(1 + MAX_CONTINUATIONS):    # the original ask + up to two growth continuations
                    self.reload.clear()
                    self.grown.clear()
                    await client.query(prompt)
                    final = await self._drain(client, turn)
                    if not self.reload:
                        break
                    old_key = self._servers_key
                    client = await self._ensure_client()          # a newly connected system: new client, same session
                    for name in self.reload:
                        if self._servers_key == old_key:
                            await client.reconnect_mcp_server(name)
                        bus.emit("system.reloaded", system=name)
                    if not self.grown:                            # a system connected: he has said what he took on
                        break
                    prompt = continuation(self.grown)
                nudge = self.habit_nudge()                        # a repeated chain: offer to compose it
                if nudge:
                    await client.query(nudge)
                    final = await self._drain(client, turn) or final
            except Exception as e:  # noqa: BLE001 - surface every failure to the display
                # the next turn starts a new client (resuming the session): whatever failed, nothing of this
                # response can be left in the old one's stream for the next turn to read as its own
                with contextlib.suppress(Exception):
                    await self.close()
                # a setup cause is named (kind='setup', its check); finding it may run `claude auth status`
                final, why = await asyncio.to_thread(apology, e)
                bus.emit("log", level="error", text=f"{type(e).__name__}: {e}", **why)
                bus.emit("say", turn=turn, text=final, final=True, **why)
            finally:
                self.busy = False
                bus.emit("turn.end", turn=turn)
            return final

    async def _drain(self, client: ClaudeSDKClient, turn: int) -> str:
        """Read one response to its ResultMessage. An error the CLI reports (529, a rate limit, billing, signed out)
        is kept and raised only once the response has ended: raising at once would leave its ResultMessage in the
        connection's stream, and the next turn would read that as its own answer (then answer the turn before)."""
        said = ""
        error: Exception | None = None
        async for msg in client.receive_response():
            if isinstance(msg, AssistantMessage) and msg.error:
                # the CLI's own error ("Not logged in ... /login") arrives as a message: it is not Barnaby's reply
                if error is None:
                    text = " ".join(b.text for b in msg.content if isinstance(b, TextBlock)).strip()
                    if msg.error == "authentication_failed":
                        error = SetupError("brain", "I'm not signed in to Claude. Open Settings to fix it.",
                                           text or "authentication_failed")
                    else:
                        error = RuntimeError(redact(f"Claude Code: {msg.error}: {text}")[:400])
                continue
            if isinstance(msg, AssistantMessage):
                for b in msg.content:
                    if isinstance(b, ToolUseBlock):
                        self.note_call(turn, b.id, b.name, b.input)
                    elif isinstance(b, TextBlock) and b.text.strip():
                        said = b.text.strip()
                        bus.emit("say", turn=turn, text=said, final=False)
            elif isinstance(msg, UserMessage) and isinstance(msg.content, list):
                for b in msg.content:
                    if isinstance(b, ToolResultBlock):
                        self.note_result(turn, b.tool_use_id, not b.is_error, b.content)
            elif isinstance(msg, SystemMessage) and getattr(msg, "subtype", "") == "init":
                self.session_id = (msg.data or {}).get("session_id", self.session_id)
            elif isinstance(msg, ResultMessage):
                self.session_id = msg.session_id or self.session_id
                bus.emit("turn.result", turn=turn, ok=not msg.is_error and error is None, ms=msg.duration_ms,
                         turns=msg.num_turns, cost=msg.total_cost_usd)
        if error is not None:
            raise error
        if said:
            bus.emit("say", turn=turn, text=said, final=True)
        return said


worker = Worker()
