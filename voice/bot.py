"""Barnaby's voice: a Pipecat bot. Browser mic (WebRTC) -> listening layer -> Barnaby's core -> Kokoro -> speaker.

  runtime/voice/.venv/Scripts/python voice/bot.py -t webrtc --port 7860
  (runtime/voice/.venv/bin/python on macOS and Linux)

Layers are picked by env (see .env.example):
  BARNABY_LISTEN = whisper (local faster-whisper, default) | sherpa (a streaming server at SHERPA_WS_URL) | groq (free tier)
  BARNABY_VOICE  = kokoro (local, CPU, British male 'bm_george')
  BARNABY_WAKE   = 1 to require "hey Barnaby" (otherwise push-to-talk in the display gates the mic)
Model files live in models/ inside the repo (nothing goes to ~/.cache).

Only Barnaby's core may use it (voice/guard.py): every request must reach a loopback host name and carry the token
the core gave it (BARNABY_VOICE_TOKEN); started by hand, it makes one and leaves it in the state folder for the core.
"""
from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
for _stream in (sys.stdout, sys.stderr):        # Pipecat prints a Unicode banner; Windows redirects default to cp1252
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except AttributeError:
        pass

from barnaby.store import store  # noqa: E402
from voice.settings import DEFAULT_VOICE, DEFAULT_SPEED, ensure_whisper_model, parse_voice, resolve_device  # noqa: E402

store.load_env()

from loguru import logger  # noqa: E402
from pipecat.pipeline.pipeline import Pipeline  # noqa: E402
from pipecat.pipeline.worker import PipelineParams, PipelineWorker  # noqa: E402
from pipecat.runner.types import RunnerArguments  # noqa: E402
from pipecat.runner.utils import create_transport  # noqa: E402
from pipecat.services.kokoro.tts import KokoroTTSService  # noqa: E402
from pipecat.transcriptions.language import Language  # noqa: E402
from pipecat.transports.base_transport import BaseTransport, TransportParams  # noqa: E402
from pipecat.workers.runner import WorkerRunner  # noqa: E402

from voice.barnaby_tts import BarnabyKokoroTTS  # noqa: E402
from voice.bridge import BarnabyBridge  # noqa: E402
from voice.sherpa_stt import SherpaSTTService  # noqa: E402
from voice.talk import TALK  # noqa: E402

MODELS = ROOT / "models"
CORE = os.environ.get("BARNABY_CORE", "http://127.0.0.1:8700")

transport_params = {
    "webrtc": lambda: TransportParams(audio_in_enabled=True, audio_out_enabled=True, audio_in_sample_rate=16000),
}


def make_stt():
    kind = store.get("BARNABY_LISTEN")
    language = store.get("WHISPER_LANGUAGE", "en")
    language = None if language == "auto" else Language(language)
    if kind == "whisper":
        import ctranslate2
        from pipecat.services.whisper.stt import WhisperSTTService
        model = store.get("WHISPER_MODEL", "large-v3-turbo")
        local = ensure_whisper_model(model)
        device = resolve_device(store.get("WHISPER_DEVICE", "auto"), cuda_available=ctranslate2.get_cuda_device_count() > 0)
        return WhisperSTTService(settings=WhisperSTTService.Settings(model=str(local), language=language),
                                 device=device, compute_type="int8" if device == "cpu" else "float16")
    if kind == "groq":
        from pipecat.services.groq.stt import GroqSTTService
        return GroqSTTService(api_key=store.secret("GROQ_API_KEY"),
                              settings=GroqSTTService.Settings(model=store.get("GROQ_STT_MODEL", "whisper-large-v3-turbo"), language=language))
    if kind == "sherpa":
        return SherpaSTTService(url=store.get("SHERPA_WS_URL", "ws://127.0.0.1:6007"), user_id="martin")
    raise ValueError(f"Unknown listening engine: {kind}")


def make_tts():
    voice = parse_voice(store.get("BARNABY_KOKORO_VOICE", DEFAULT_VOICE))
    speed = float(store.get("BARNABY_SPEED", str(DEFAULT_SPEED)))
    return BarnabyKokoroTTS(
        model_path=str(MODELS / "kokoro" / "kokoro-v1.0.onnx"),
        voices_path=str(MODELS / "kokoro" / "voices-v1.0.bin"),
        blend=voice, speed=speed,
        settings=KokoroTTSService.Settings(voice="bm_george", language=Language.EN_GB, speed=speed),
    )


async def run_bot(transport: BaseTransport, runner_args: RunnerArguments):
    stt, tts = make_stt(), make_tts()
    bridge = BarnabyBridge(core=CORE, require_wake=store.get("BARNABY_WAKE", "0") == "1",
                           speak=store.get("BARNABY_SPEAK", "1").lower() not in ("0", "false", "no", "off"))
    processors = [transport.input()]
    if store.get("BARNABY_LISTEN") in ("whisper", "groq"):
        from pipecat.audio.vad.silero import SileroVADAnalyzer
        from pipecat.processors.audio.vad_processor import VADProcessor
        processors.append(VADProcessor(vad_analyzer=SileroVADAnalyzer(sample_rate=16000)))
    pipeline = Pipeline([*processors, stt, bridge, tts, transport.output()])
    worker = PipelineWorker(pipeline, params=PipelineParams(enable_metrics=False),
                            idle_timeout_secs=runner_args.pipeline_idle_timeout_secs)

    @transport.event_handler("on_client_connected")
    async def on_client_connected(transport, client):
        logger.info("voice client connected")

    finishing: set[asyncio.Task] = set()

    @transport.event_handler("on_app_message")
    async def on_app_message(transport, message, sender):
        """Hold-to-talk (voice/talk.py): pressing keeps what he hears, and letting go sends it as one request. Only
        sherpa can finish a sentence on demand; with Whisper or Groq a pause still ends it, as before."""
        if not (isinstance(message, dict) and message.get("type") == TALK and isinstance(stt, SherpaSTTService)):
            return
        if message.get("state") == "down":
            bridge.hold()
        elif message.get("state") == "up":
            task = asyncio.create_task(stt.finish())
            finishing.add(task)
            task.add_done_callback(finishing.discard)

    @transport.event_handler("on_client_disconnected")
    async def on_client_disconnected(transport, client):
        await worker.cancel()

    runner = WorkerRunner(handle_sigint=runner_args.handle_sigint)
    await runner.add_workers(worker)
    await runner.run()


async def bot(runner_args: RunnerArguments):
    transport = await create_transport(runner_args, transport_params)
    await run_bot(transport, runner_args)


def _port() -> int:
    for flag, value in zip(sys.argv, sys.argv[1:]):
        if flag == "--port" and value.isdigit():
            return int(value)
    return 7860


def guard() -> None:
    """Put voice/guard.py in front of the runner's app before it starts: the core's token, else one made here and
    written where the core looks for it. Pipecat's CORS list is the core's origin, never "*"."""
    import secrets
    from pipecat.runner.run import app
    from voice.guard import HAND, VoiceGuard, core_origins, state_dir, write_record
    token = os.environ.pop("BARNABY_VOICE_TOKEN", "").strip()
    if not token:
        token = secrets.token_urlsafe(32)
        write_record(state_dir(ROOT) / HAND, {"pid": os.getpid(), "token": token, "port": _port()})
    os.environ.setdefault("PIPECAT_ALLOWED_ORIGINS", core_origins(CORE))
    app.add_middleware(VoiceGuard, token=token)


if __name__ == "__main__":
    from pipecat.runner.run import main
    guard()
    main()
