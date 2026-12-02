"""Setup diagnostics must work without the developer's runtimes, models or keys."""
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from barnaby.store import Store


@pytest.fixture
def fresh_setup(tmp_path, monkeypatch):
    from barnaby import setup_routes, voice_routes
    store = Store(tmp_path / 'setup', dotenv=tmp_path / 'absent', environ={})
    monkeypatch.setattr(setup_routes, 'store', store)
    monkeypatch.setattr(voice_routes, 'store', store)
    monkeypatch.setattr(voice_routes, 'ROOT', tmp_path)
    monkeypatch.setattr(voice_routes, 'VOICE_PY', tmp_path / 'missing-voice-python')
    monkeypatch.setattr(setup_routes, 'LEGACY_PY', tmp_path / 'missing-shop-python')
    monkeypatch.setattr(voice_routes, 'runtime_probe', lambda: {})
    monkeypatch.setattr(voice_routes, 'local_whisper_model', lambda model: None)
    app = FastAPI()
    app.include_router(setup_routes.router)
    return setup_routes, voice_routes, store, TestClient(app)


def test_new_clone_diagnostics_give_runnable_runtime_and_model_setup(fresh_setup):
    setup, voice, store, client = fresh_setup
    rows = {row['id']: row for row in setup.checks()}
    legacy = rows['legacy']['fix']
    assert 'uv venv runtime/legacy/.venv --python 3.14' in legacy
    assert 'uv pip install --python runtime/legacy/.venv' in legacy
    assert '-r systems/spokes-and-sprockets/requirements.txt' in legacy
    assert 'uv sync --directory runtime/voice' in rows['voice-runtime']['fix']
    assert 'uv pip install --python runtime/voice/.venv' in rows['voice-spacy']['fix']
    assert 'en_core_web_sm-3.8.0' in rows['voice-spacy']['fix']
    assert 'kokoro-v1.0.onnx' in rows['kokoro-model']['fix']
    assert 'voices-v1.0.bin' in rows['kokoro-model']['fix']


def ready_voice_files(voice, monkeypatch, tmp_path):
    python = tmp_path / 'voice-python'
    python.touch()
    monkeypatch.setattr(voice, 'VOICE_PY', python)
    kokoro = tmp_path / 'models' / 'kokoro'
    kokoro.mkdir(parents=True)
    for filename in ('kokoro-v1.0.onnx', 'voices-v1.0.bin'):
        (kokoro / filename).touch()
    monkeypatch.setattr(voice, 'runtime_probe', lambda: {'spacy': True, 'whisper': True, 'cuda': False})


def test_groq_voice_test_rejects_missing_key_without_trying_cloud(fresh_setup, monkeypatch, tmp_path):
    setup, voice, store, client = fresh_setup
    ready_voice_files(voice, monkeypatch, tmp_path)
    store.update({'BARNABY_LISTEN': 'groq'})
    response = client.post('/api/setup/test', json={'target': 'voice'}).json()
    assert response['ok'] is False
    assert 'Groq' in response['detail'] and 'key' in response['detail'].lower()
    store.set_secret('GROQ_API_KEY', 'test-only-groq-key')
    response = client.post('/api/setup/test', json={'target': 'voice'}).json()
    assert response['ok'] is True
    assert 'prerequisite' in response['detail'].lower()
    assert 'microphone' in response['detail'].lower()


def test_sherpa_voice_test_rejects_missing_server_address(fresh_setup, monkeypatch, tmp_path):
    setup, voice, store, client = fresh_setup
    ready_voice_files(voice, monkeypatch, tmp_path)
    store.update({'BARNABY_LISTEN': 'sherpa', 'SHERPA_WS_URL': ''})
    response = client.post('/api/setup/test', json={'target': 'voice'}).json()
    assert response['ok'] is False
    assert 'sherpa' in response['detail'].lower()
    assert 'address' in response['detail'].lower()
