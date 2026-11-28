import importlib
import subprocess
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_voice_blend_normalises_weights_and_rejects_invalid_values():
    from voice.settings import parse_voice
    assert parse_voice('bm_george:75,bm_fable:25') == {'bm_george': .75, 'bm_fable': .25}
    assert parse_voice('bm_george') == 'bm_george'
    for value in ('bm_george:-1,bm_fable:2', 'bm_george:0', '../model', 'bm_george:nan', 'unknown'):
        with pytest.raises(ValueError):
            parse_voice(value)


def test_whisper_models_are_local_complete_snapshots_only(tmp_path):
    from voice.settings import local_whisper_model
    snapshot = tmp_path / 'models--Systran--faster-whisper-small' / 'snapshots' / 'abc'
    snapshot.mkdir(parents=True)
    (snapshot / 'config.json').write_text('{}')
    assert local_whisper_model('small', tmp_path) is None
    (snapshot / 'model.bin').write_bytes(b'weights')
    (snapshot / 'tokenizer.json').write_text('{}')
    assert local_whisper_model('small', tmp_path) == snapshot


def test_auto_device_uses_available_cuda_and_falls_back_to_cpu():
    from voice.settings import resolve_device
    assert resolve_device('auto', cuda_available=True) == 'cuda'
    assert resolve_device('auto', cuda_available=False) == 'cpu'
    assert resolve_device('cpu', cuda_available=True) == 'cpu'


def voice_client():
    routes = importlib.import_module('barnaby.voice_routes')
    app = FastAPI()
    app.include_router(routes.router)
    return routes, TestClient(app)


def test_voice_options_describe_models_voices_and_device_availability(monkeypatch):
    routes, client = voice_client()
    monkeypatch.setattr(routes, 'runtime_probe', lambda: {'cuda': False, 'spacy': True, 'whisper': True})
    result = client.get('/api/voice/options')
    assert result.status_code == 200
    body = result.json()
    assert body['default_voice'] == 'bm_george:75,bm_fable:25'
    assert any(m['id'] == 'large-v3-turbo' and 'downloaded' in m for m in body['whisper_models'])
    assert any(v['id'] == 'bm_george' for v in body['voices'])
    assert next(d for d in body['devices'] if d['id'] == 'cuda')['available'] is False


def test_preview_validates_and_returns_wav_from_voice_process(monkeypatch):
    routes, client = voice_client()
    def render(voice, speed, text):
        assert voice == 'bm_george'
        assert speed == 1.1
        return b'RIFFtestWAVE'
    monkeypatch.setattr(routes, 'render_preview', render)
    result = client.post('/api/voice/preview', json={'voice': 'bm_george', 'speed': 1.1})
    assert result.status_code == 200
    assert result.headers['content-type'] == 'audio/wav'
    assert result.content == b'RIFFtestWAVE'
    for body in ({'voice': '../bad'}, {'speed': 0}, {'text': 'x' * 401}, {'text': ''}):
        assert client.post('/api/voice/preview', json=body).status_code == 422


def test_preview_timeout_is_reported_without_leaking_process_details(monkeypatch):
    routes, client = voice_client()
    def timeout(*args):
        raise subprocess.TimeoutExpired(['python'], 60)
    monkeypatch.setattr(routes, 'render_preview', timeout)
    result = client.post('/api/voice/preview', json={})
    assert result.status_code == 504
    assert 'timed out' in result.json()['detail'].lower()


def test_browser_device_preferences_apply_to_capture_output_and_live_track(tmp_path):
    script = r"""
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const storage = new Map(); let requested, replaced, stopped = 0, failedSink = false, voiceProblems = 0;
const track = () => ({enabled:false, stop(){stopped++}});
const events = {};
const button = {querySelector(){return {textContent:''}},addEventListener(){},classList:{add(){},remove(){}}};
class Audio { async setSinkId(id){if(failedSink)throw new Error('speaker unavailable');this.sinkId=id} async play(){} }
class Peer {
 constructor(){Peer.latest=this;this.connectionState='connected';this.iceGatheringState='complete';}
 close(){this.connectionState='closed';if(this.onconnectionstatechange)this.onconnectionstatechange()}
 addTransceiver(t){this.sender={track:t,replaceTrack:async n=>{replaced=n}}}
 getSenders(){return [this.sender]}
 createDataChannel(){return {}}
 async createOffer(){return {sdp:'offer',type:'offer'}}
 async setLocalDescription(d){this.localDescription=d}
 async setRemoteDescription(){}
}
const context = {window:{Barnaby:{addMsg(){},setStatus(){},voiceProblem(kind,raw){assert.equal(kind,'failed');assert.match(raw,/speaker unavailable/);voiceProblems++}}},location:{search:''},URLSearchParams,
 document:{getElementById(){return button},documentElement:{dataset:{}},addEventListener(name,handler){events[name]=handler}}, Audio,
 navigator:{mediaDevices:{async enumerateDevices(){return [{kind:'audioinput',deviceId:'mic1',label:'Desk mic'},{kind:'audiooutput',deviceId:'out1',label:'Headphones'}]},async getUserMedia(c){requested=c;return {getAudioTracks(){return [track()]},getTracks(){return [track()]}}}}},
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}, RTCPeerConnection:Peer,
 fetch:async()=>({ok:true,json:async()=>({})}),setTimeout,clearTimeout,URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}}, console};
vm.runInNewContext(fs.readFileSync('ui/voice.js','utf8'),context);
(async()=>{
 const voice=context.window.BarnabyVoice;
 assert.equal(typeof voice.enumerateDevices,'function');
 let prevented=false; events.keydown({code:'Space',repeat:false,target:{tagName:'TEXTAREA'},preventDefault(){prevented=true}});
 assert.equal(prevented,false,'Typing a space in preview text must not activate the mic');
 const devices=await voice.enumerateDevices();
 assert.equal(devices.microphones[0].deviceId,'mic1');
 await voice.setMicrophone('mic1'); await voice.setSpeaker('out1');
 await voice.connect();
 assert.equal(requested.audio.deviceId.exact,'mic1');
 await voice.setMicrophone('mic2');
 assert.ok(replaced); assert.equal(requested.audio.deviceId.exact,'mic2');
 assert.equal(voice.getDeviceSettings().speaker,'out1');
 assert.equal(voice.getDeviceSettings().microphone,'mic2');
 assert.equal(voice.supportsSpeakerSelection,true);
 await voice.playPreview({});
 const before=stopped;
 Peer.latest.connectionState='disconnected'; Peer.latest.onconnectionstatechange();
 assert.ok(stopped>before,'Disconnect releases microphone hardware');
 assert.equal(voice.channel,null);
 failedSink=true; const beforeFailure=stopped;
 await voice.connect();
 assert.ok(stopped>beforeFailure,'Speaker error releases acquired microphone');
 assert.equal(voiceProblems,1,'Connection errors use shared deduplicated notice');
})().catch(e=>{console.error(e);process.exitCode=1});
"""
    result = subprocess.run(['node', '-e', script], cwd=Path(__file__).resolve().parents[1], capture_output=True, text=True)
    assert result.returncode == 0, result.stderr


def test_preview_subprocess_uses_only_voice_python_and_bounded_json(monkeypatch):
    routes, _ = voice_client()
    def run(command, **kwargs):
        assert command == [str(routes.VOICE_PY), str(routes.ROOT / 'voice' / 'preview.py')]
        assert kwargs['timeout'] == 60
        assert 'OPENAI_API_KEY' not in kwargs['env']
        import json
        assert json.loads(kwargs['input'])['voice'] == 'bm_george'
        return subprocess.CompletedProcess(command, 0, b'RIFFtestWAVE', b'')
    monkeypatch.setenv('OPENAI_API_KEY', 'shell-key-must-not-reach-voice')
    monkeypatch.setattr(routes.subprocess, 'run', run)
    assert routes.render_preview('bm_george', 1.06, 'Hello.') == b'RIFFtestWAVE'


def test_missing_whisper_download_is_scoped_to_repository_model_directory(tmp_path):
    from voice.settings import ensure_whisper_model
    downloaded = tmp_path / 'chosen'
    def download(model, **options):
        assert model == 'small'
        assert options['cache_dir'] == str(tmp_path)
        return str(downloaded)
    assert ensure_whisper_model('small', directory=tmp_path, downloader=download) == downloaded
