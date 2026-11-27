"""A stand-in for the home server's streaming speech recogniser, for tests/voice/e2e_live_words.js.

It speaks the sherpa-onnx online websocket server's protocol, which voice/sherpa_stt.py talks: the client sends binary
frames of float32 little-endian mono PCM at 16 kHz and the text frame "Done" at the end; after each decode step the
server sends JSON {"text": <the current segment so far>, "segment": n, "is_final": bool, ...}. It doesn't recognise
anything: while audio with some energy arrives (the browser's mic is on only while Hold to talk is held; otherwise
the track sends silence), it reveals the words of a known sentence on that sentence's own timings (the actor's
words.json), each `--latency` seconds after it starts, as a streaming recogniser would; after `--endpoint` seconds of
silence it sends the segment as final and starts the next.

  runtime/voice/.venv/Scripts/python tests/voice/fake_sherpa.py --port 0 --text "..." --words '[["what\'s", 0.8, 1.02], ...]'

Prints "listening on <port>" once ready. Only 127.0.0.1.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re

import numpy as np
import websockets

RATE = 16000


def starts_for(tokens: list[str], timed: list[list]) -> list[float]:
    """Each written word's start, from the spoken words in order (the app's own alignment, in Python)."""
    plain = lambda s: re.sub(r"[^a-z0-9']", "", str(s).lower().replace("’", "'"))
    W = [(plain(w[0]), float(w[1]), float(w[2])) for w in timed if not str(w[0]).startswith("_") and plain(w[0])]
    at: list[float | None] = [None] * len(tokens)
    j = 0
    for i, tok in enumerate(tokens):
        t = plain(tok)
        for k in range(j, min(len(W), j + 4)):
            if W[k][0] == t:
                at[i], j = W[k][1], k + 1
                break
            if k + 1 < len(W) and W[k][0] + W[k + 1][0] == t:
                at[i], j = W[k][1], k + 2
                break
    end = W[-1][2] if W else 0.0
    for i in range(len(at)):
        if at[i] is None:
            a = i - 1
            while a >= 0 and at[a] is None:
                a -= 1
            b = i + 1
            while b < len(at) and at[b] is None:
                b += 1
            t0 = at[a] if a >= 0 else 0.0
            t1 = at[b] if b < len(at) else max(end, t0 + 0.3)
            at[i] = t0 + (t1 - t0) * (i - a) / (b - a)
    return [float(x) for x in at]


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=0)
    ap.add_argument("--text", required=True)
    ap.add_argument("--words", required=True, help="JSON list of [word, start, end]")
    ap.add_argument("--latency", type=float, default=0.35)
    ap.add_argument("--endpoint", type=float, default=0.6)
    ap.add_argument("--energy", type=float, default=2e-3)
    a = ap.parse_args()
    tokens = a.text.split()
    starts = starts_for(tokens, json.loads(a.words))
    log: list[dict] = []

    async def handle(ws):
        segment, speaking, speech_t, silent, shown = 0, False, 0.0, 0.0, 0
        async for msg in ws:
            if isinstance(msg, str):
                if msg == "Done":
                    await ws.send("Done!")
                    break
                continue
            pcm = np.frombuffer(msg, dtype="<f4")
            if not len(pcm):
                continue
            dur, rms = len(pcm) / RATE, float(np.sqrt(np.mean(pcm.astype(np.float64) ** 2)))
            if rms > a.energy:
                if not speaking:
                    speaking, speech_t, shown = True, 0.0, 0
                silent = 0.0
            elif speaking:
                silent += dur
            if not speaking:
                continue
            speech_t += dur
            n = sum(1 for s in starts if s + a.latency <= speech_t)
            if n > shown:                                      # a decode step with new words: the segment so far
                shown = n
                out = {"text": " ".join(tokens[:n]), "segment": segment, "is_final": False}
                log.append(out)
                await ws.send(json.dumps(out))
            if silent >= a.endpoint:                           # an endpoint: the segment, final
                if shown:
                    out = {"text": " ".join(tokens[:shown]), "segment": segment, "is_final": True}
                    log.append(out)
                    await ws.send(json.dumps(out))
                    segment += 1
                speaking, shown = False, 0
        print("session:", json.dumps(log), flush=True)

    async with websockets.serve(handle, "127.0.0.1", a.port, max_size=None) as srv:
        port = srv.sockets[0].getsockname()[1]
        print(f"listening on {port}", flush=True)
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
