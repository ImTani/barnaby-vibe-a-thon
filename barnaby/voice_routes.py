"""Voice discovery, offline health checks and bounded Kokoro previews."""
from __future__ import annotations
import json
import subprocess
import threading
import time
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field, field_validator
from .config import ROOT, VOICE_PY
from .store import store
from voice.settings import DEFAULT_SPEED, DEFAULT_VOICE, VOICES, WHISPER_MODELS, local_whisper_model, parse_voice

router = APIRouter(prefix='/api/voice', tags=['voice'])
_probe_cache = (0.0, {})
_preview_lock = threading.Lock()


def runtime_probe() -> dict:
    global _probe_cache
    if time.monotonic() - _probe_cache[0] < 60 and _probe_cache[1]:
        return _probe_cache[1]
    result = {}
    if VOICE_PY.is_file():
        code = "import importlib.util,json; import ctranslate2; print(json.dumps({'cuda':ctranslate2.get_cuda_device_count()>0,'whisper':importlib.util.find_spec('faster_whisper') is not None,'spacy':importlib.util.find_spec('en_core_web_sm') is not None}))"
        try:
            process = subprocess.run([str(VOICE_PY), '-c', code], capture_output=True, text=True, timeout=15,
                                     cwd=ROOT, env=store.child_env(), creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            if process.returncode == 0:
                result = json.loads(process.stdout)
        except (OSError, subprocess.SubprocessError, ValueError):
            pass
    _probe_cache = (time.monotonic(), result)
    return result


def bot_status() -> dict:
    from .voicebot import voicebot
    return voicebot.status()


def voice_status() -> dict:
    return {'listen': store.get('BARNABY_LISTEN'), 'model': store.get('WHISPER_MODEL'),
            'device': store.get('WHISPER_DEVICE'), 'voice': store.get('BARNABY_KOKORO_VOICE'),
            'speed': store.get('BARNABY_SPEED'), 'wake': store.get('BARNABY_WAKE') == '1'}


_ACCENT = {'a': 'American', 'b': 'British'}
_GENDER = {'f': 'female', 'm': 'male'}


def voice_label(voice_id: str) -> str:
    """A Kokoro voice id as people say it: bm_george -> "George (British, male)"."""
    prefix, _, name = voice_id.partition('_')
    accent, gender = _ACCENT.get(prefix[:1], ''), _GENDER.get(prefix[1:2], '')
    who = ', '.join(x for x in (accent, gender) if x)
    return f"{name.title()} ({who})" if who else name.title()


def voice_checks() -> list[dict]:
    probe = runtime_probe()
    kokoro = ROOT / 'models' / 'kokoro'
    model = store.get('WHISPER_MODEL', 'large-v3-turbo')
    engine = store.get('BARNABY_LISTEN')
    listening = engine == 'whisper'
    rows = [
        ('voice-runtime', 'Voice Python environment', VOICE_PY.is_file(), str(VOICE_PY), 'From the repo root, run `uv sync --directory runtime/voice`.'),
        ('kokoro-model', 'Kokoro model and voices', all((kokoro / f).is_file() for f in ('kokoro-v1.0.onnx', 'voices-v1.0.bin')), 'Local models/kokoro files.', 'Create models/kokoro/ and download https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx and https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin into it, keeping those exact filenames.'),
        ('voice-spacy', 'English language model (spaCy)', probe.get('spacy', False), 'Misaki uses en_core_web_sm for pronunciation.', 'After installing the voice runtime, run `uv pip install --python runtime/voice/.venv https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl`.'),
        ('whisper-package', 'Local Whisper engine', probe.get('whisper', False), 'faster-whisper in the voice environment.', 'From the repo root, run `uv sync --directory runtime/voice`.'),
        ('whisper-model', 'Whisper model', local_whisper_model(model) is not None, model + ' in models/whisper/.', 'Starting Whisper downloads this model into models/whisper/. Use a smaller model for a faster first start.'),
    ]
    checks = [{'id': id, 'label': label, 'state': 'ok' if ok else 'missing', 'detail': detail,
               'fix': '' if ok else fix} for id, label, ok, detail, fix in rows]
    if not listening:
        for check in checks:
            if check['id'].startswith('whisper-'):
                check.update(state='ok', detail='Not needed for the selected listening engine.', fix='')
    if engine == 'groq':
        has_key = bool(store.secret('GROQ_API_KEY'))
        checks.append({'id': 'voice-groq-key', 'label': 'Groq listening key',
                       'state': 'ok' if has_key else 'missing',
                       'detail': 'Groq key is saved; the cloud connection has not been tested.' if has_key else 'Groq listening needs a Groq API key.',
                       'fix': '' if has_key else 'Add your Groq key in Settings / Voice, or choose local Whisper.'})
    if engine == 'sherpa':
        address, source, _ = store.lookup('SHERPA_WS_URL')
        address = address if source else store.get('SHERPA_WS_URL')
        checks.append({'id': 'voice-sherpa-url', 'label': 'sherpa listening server',
                       'state': 'ok' if address else 'missing',
                       'detail': f'sherpa server address: {address}. The server connection has not been tested.' if address else 'sherpa listening needs a server address.',
                       'fix': '' if address else 'Enter your running sherpa server address (ws:// or wss://) in Settings / Voice, or choose local Whisper.'})
    requested = store.get('WHISPER_DEVICE', 'auto')
    checks.append({'id': 'voice-cuda', 'label': 'Whisper acceleration',
                   'state': 'warn' if requested == 'cuda' and not probe.get('cuda') else 'ok',
                   'detail': 'CUDA available.' if probe.get('cuda') else 'CUDA unavailable; Auto uses CPU.',
                   'fix': 'Select Auto or CPU in Settings.' if requested == 'cuda' and not probe.get('cuda') else ''})
    return checks


@router.get('/options')
def options():
    probe = runtime_probe()
    return {'listening_engines': [{'id': 'whisper', 'label': 'Whisper (local)'}, {'id': 'sherpa', 'label': 'sherpa (streaming server)'}, {'id': 'groq', 'label': 'Groq (cloud)'}],
            'whisper_models': [{'id': id, 'label': id + ' (' + size + ')', 'size': size, 'downloaded': local_whisper_model(id) is not None} for id, size in WHISPER_MODELS.items()],
            'devices': [{'id': 'auto', 'label': 'Auto (CUDA when available)', 'available': True}, {'id': 'cpu', 'label': 'CPU', 'available': True}, {'id': 'cuda', 'label': 'CUDA GPU', 'available': bool(probe.get('cuda'))}],
            'voices': [{'id': id, 'label': voice_label(id)} for id in VOICES],
            'default_voice': DEFAULT_VOICE, 'default_speed': DEFAULT_SPEED}


class PreviewRequest(BaseModel):
    voice: str = DEFAULT_VOICE
    speed: float = Field(default=DEFAULT_SPEED, ge=.5, le=2)
    text: str = Field(default="Good morning. I'm Barnaby, at your service.", min_length=1, max_length=400)

    @field_validator('voice')
    @classmethod
    def valid_voice(cls, value):
        parse_voice(value)
        return value

    @field_validator('text')
    @classmethod
    def valid_text(cls, value):
        if not value.strip():
            raise ValueError('Enter some text to preview')
        return value.strip()


def render_preview(voice: str, speed: float, text: str) -> bytes:
    if not VOICE_PY.is_file():
        raise HTTPException(503, 'The voice environment is not installed. Open Settings / Status for setup details.')
    if not _preview_lock.acquire(blocking=False):
        raise HTTPException(409, 'A voice preview is already being prepared.')
    try:
        process = subprocess.run([str(VOICE_PY), str(ROOT / 'voice' / 'preview.py')],
                                 input=json.dumps({'voice': voice, 'speed': speed, 'text': text}).encode(),
                                 capture_output=True, timeout=60, cwd=ROOT, env=store.child_env(),
                                 creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        if process.returncode or not process.stdout.startswith(b'RIFF') or len(process.stdout) > 24000 * 2 * 45 + 1024:
            raise HTTPException(503, 'Speech preview could not be generated. Check the voice environment and pronunciation model in Settings / Status.')
        return process.stdout
    finally:
        _preview_lock.release()


@router.post('/preview')
def preview(request: PreviewRequest):
    try:
        wav = render_preview(request.voice, request.speed, request.text)
    except subprocess.TimeoutExpired:
        raise HTTPException(504, 'Voice preview timed out. Try a shorter sentence.') from None
    except OSError:
        raise HTTPException(503, 'The voice environment could not be started.') from None
    return Response(wav, media_type='audio/wav', headers={'Cache-Control': 'no-store'})
