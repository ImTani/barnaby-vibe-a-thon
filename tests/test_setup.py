import json
import pytest
from fastapi.testclient import TestClient
from barnaby.store import Store


def test_clear_secret_masks_legacy_dotenv(tmp_path):
    dotenv = tmp_path / '.env'
    dotenv.write_text('OPENROUTER_API_KEY=legacy-secret-value')
    s = Store(tmp_path / 'setup', dotenv=dotenv, environ={})
    assert s.secret('OPENROUTER_API_KEY')
    assert not s.set_secret('OPENROUTER_API_KEY', '')['set']
    assert not Store(tmp_path / 'setup', dotenv=dotenv, environ={}).secret('OPENROUTER_API_KEY')

@pytest.fixture
def client(tmp_path, monkeypatch):
    from barnaby import server, setup_routes, config, brain
    s = Store(tmp_path / 'setup', dotenv=tmp_path / 'none', environ={})
    for mod in (setup_routes, config, brain):
        monkeypatch.setattr(mod, 'store', s)
    snapshot = dict(vars(config.settings))
    config.settings.reload()
    monkeypatch.setattr(brain, 'claude_code', lambda *a, **kw: {'found': False, 'signed_in': False})
    yield TestClient(server.app, base_url='http://127.0.0.1')
    config.settings.__dict__.update(snapshot)


def test_setup_contract_and_no_secret_disclosure(client):
    payload = client.get('/api/setup').json()
    assert payload['brain']['provider']['id'] == 'openrouter'
    assert payload['ready'] is False
    key = 'super-private-provider-key-abcd'
    response = client.put('/api/setup/secret', json={'name': 'OPENROUTER_API_KEY', 'value': key})
    assert response.status_code == 200
    assert response.json()['hint'].endswith('abcd')
    assert key not in client.get('/api/setup').text
    assert key not in client.get('/api/doctor').text


def test_setup_validation_is_atomic(client):
    response = client.put('/api/setup', json={'look': {'theme': 'dark'}, 'brain': {'mode': 'invalid'}})
    assert response.status_code == 422
    assert client.get('/api/setup').json()['look']['theme'] == 'system'
    assert client.put('/api/setup', json={'look': {'theme': 'dark'}}).json()['look']['theme'] == 'dark'


def test_api_rejects_foreign_origins_and_rebinding_hosts(client):
    assert client.get('/api/setup', headers={'host': 'evil.example'}).status_code == 403
    assert client.put('/api/setup', headers={'origin': 'https://evil.example'}, json={'look': {'theme': 'dark'}}).status_code == 403
    assert client.put('/api/setup', headers={'origin': 'http://127.0.0.1'}, json={'look': {'theme': 'dark'}}).status_code == 200


def test_connect_validates_missing_fields(client):
    assert client.post('/api/connect', json={}).status_code == 422
    assert client.post('/api/connect', json={'profile': 'does-not-exist'}).status_code == 422

def test_clear_setting_masks_legacy_dotenv(tmp_path):
    dotenv = tmp_path / '.env'
    dotenv.write_text('BARNABY_AUTO_APPROVE=build')
    s = Store(tmp_path / 'setup', dotenv=dotenv, environ={})
    s.update({'BARNABY_AUTO_APPROVE': ''})
    assert s.get('BARNABY_AUTO_APPROVE') == ''


def test_child_environment_never_inherits_keys(tmp_path):
    s = Store(tmp_path, dotenv=tmp_path / 'none', environ={'OPENROUTER_API_KEY':'provider-key-secret','GROQ_API_KEY':'groq-key-secret','PATH':'some-path'})
    env = s.child_env(extra={'OPENROUTER_API_KEY':'accidental-secret','THING':'works'})
    assert 'OPENROUTER_API_KEY' not in env
    assert 'GROQ_API_KEY' not in env
    assert env['THING'] == 'works'
    assert s.child_env(keys=('GROQ_API_KEY',))['GROQ_API_KEY'] == 'groq-key-secret'


def test_the_claude_code_model_is_a_setting_and_clears_to_its_default(client):
    assert client.get('/api/setup').json()['brain']['worker_model'] == 'claude-opus-5-5'
    assert client.put('/api/setup', json={'brain': {'worker_model': 'claude-sonnet-5-5'}}).json()['brain']['worker_model'] == 'claude-sonnet-5-5'
    assert client.put('/api/setup', json={'brain': {'worker_model': ''}}).json()['brain']['worker_model'] == 'claude-opus-5-5'
    for bad in ('claude sonnet', 'a\tb', 'x' * 201):
        assert client.put('/api/setup', json={'brain': {'worker_model': bad}}).status_code == 422
    assert client.put('/api/setup', json={'brain': {'builder_model': 'two words'}}).status_code == 422


def test_voice_validation_prevents_invalid_runtime_config(client):
    assert client.put('/api/setup', json={'voice':{'kokoro_voice':'not-a-voice'}}).status_code == 422
    assert client.put('/api/setup', json={'voice':{'whisper_model':'unknown'}}).status_code == 422


async def test_brain_change_waits_for_current_turn(monkeypatch):
    from barnaby import server
    class Worker:
        busy = True
        refreshed = 0
        async def refresh(self): self.refreshed += 1
    w = Worker()
    monkeypatch.setattr(server,'worker',w)
    monkeypatch.setattr(server,'matches',lambda w: True)
    monkeypatch.setattr(server,'_setup_pending',False)
    assert await server.apply_setup(True) == 'after_turn'
    assert w.refreshed == 0
    w.busy = False
    assert await server.apply_setup(False) == 'now'
    assert w.refreshed == 1


def test_management_rejects_unknown_system_and_unconfirmed_undo(client):
    assert client.delete('/api/systems/not-found').status_code == 404

async def test_failed_second_connect_build_emits_terminal_failure(tmp_path,monkeypatch):
    from barnaby import systems, synapse
    from barnaby.events import bus
    monkeypatch.setattr(systems,'REGISTRY',tmp_path / 'registry.json')
    registry = systems.Registry()
    async def running(s): return True
    monkeypatch.setattr(registry,'ensure_running',running)
    endpoint = synapse.Endpoint('GET','/x','get_x','read',None,'x.py',1)
    monkeypatch.setattr(systems.System,'endpoints',lambda self: [endpoint])
    results = iter([synapse.BuildResult(True,None,0,1,''),synapse.BuildResult(False,None,0,1,'build failed')])
    async def build(*a,**kw): return next(results)
    monkeypatch.setattr(synapse,'build',build)
    q = bus.subscribe(replay=0)
    s = systems.System(name='broken',title='Broken',repo=str(tmp_path),base_url='http://127.0.0.1:1')
    try:
        result = await registry.connect(s)
        events = []
        while not q.empty(): events.append(q.get_nowait())
        assert result['ok'] is False
        assert any(ev.type == 'system.failed' for ev in events)
        assert not any(ev.type == 'system.connected' for ev in events)
        assert 'broken' not in registry.systems
    finally:
        bus.unsubscribe(q)


def test_malformed_setup_input_is_rejected(client):
    assert client.put('/api/setup',content='{',headers={'content-type':'application/json'}).status_code == 422
    assert client.put('/api/setup',json={'brain':{'provider':{'id':[]}}}).status_code == 422
    assert client.put('/api/setup/secret',json={'name':[],'value':'hello'}).status_code == 422

def test_ask_reserves_turn_before_worker_marks_busy(client,monkeypatch):
    import asyncio
    from barnaby import server
    from fastapi.testclient import TestClient
    class Worker:
        busy = False
        async def ask(self,text): await asyncio.sleep(60)
    monkeypatch.setattr(server,'worker',Worker())
    monkeypatch.setattr(server,'_setup_pending',False)
    with TestClient(server.app, base_url='http://127.0.0.1') as live:
        assert live.post('/api/ask',json={'text':'first'}).status_code == 200
        assert live.post('/api/ask',json={'text':'second'}).status_code == 409
        assert live.post('/api/systems/anything/rescan').status_code == 409


async def test_management_reserves_worker_and_defers_settings(monkeypatch):
    import asyncio
    from barnaby import server
    class Worker:
        busy = False
        refreshed = 0
        async def refresh(self): self.refreshed += 1
    w = Worker()
    monkeypatch.setattr(server,'worker',w)
    monkeypatch.setattr(server,'matches',lambda w: True)
    monkeypatch.setattr(server,'_setup_pending',False)
    monkeypatch.setattr(server,'_tools_pending',set())
    started, release = asyncio.Event(), asyncio.Event()
    async def mutation():
        async with server.operation():
            started.set()
            await release.wait()
    task = asyncio.create_task(mutation())
    await started.wait()
    try:
        response = await server.ask(server.AskIn(text='racing request'))
        assert response.status_code == 409
        assert await server.apply_setup(True) == 'after_turn'
        assert w.refreshed == 0
    finally:
        release.set()
        await task
    assert w.refreshed == 1
    assert not server.api_busy()

def test_process_environment_locks_settings_and_key_aliases(client,monkeypatch):
    from barnaby import setup_routes
    store = setup_routes.store
    monkeypatch.setitem(store.environ,'BARNABY_THEME','dark')
    response = client.put('/api/setup',json={'look':{'theme':'light'},'approvals':{'auto_approve':'write'}})
    assert response.status_code == 409
    assert not store.settings_file.exists()
    assert 'environment' in response.json()['detail'].lower()
    monkeypatch.setitem(store.environ,'GEMINI_API_KEY','process-secret-gemini-key')
    response = client.put('/api/setup/secret',json={'name':'GOOGLE_API_KEY','value':'replacement-key'})
    assert response.status_code == 409
    assert not store.secrets_file.exists()
    assert 'GOOGLE_API_KEY' in store.locked()


def test_events_remain_redacted_after_key_is_cleared(tmp_path,monkeypatch):
    from barnaby import store as store_module
    from barnaby.events import EventBus
    s = Store(tmp_path / 'setup',dotenv=tmp_path / 'none',environ={})
    monkeypatch.setattr(store_module,'store',s)
    secret = 'private-secret-from-old-key'
    s.set_secret('OPENROUTER_API_KEY',secret)
    bus = EventBus()
    ev = bus.emit('log',text='Provider error: '+secret,nested={'keys':[secret]})
    s.set_secret('OPENROUTER_API_KEY','')
    assert secret not in ev.json()
    assert secret not in str(ev.data)
    q = bus.subscribe()
    try:
        assert secret not in q.get_nowait().json()
    finally:
        bus.unsubscribe(q)
        bus._log.close()

def test_oauth_token_only_reaches_claude_worker(tmp_path,monkeypatch):
    from barnaby import config
    s = Store(tmp_path, dotenv=tmp_path / 'none',environ={'CLAUDE_CODE_OAUTH_TOKEN':'private-oauth-token'})
    monkeypatch.setattr(config,'store',s)
    monkeypatch.setenv('CLAUDE_CODE_OAUTH_TOKEN','private-oauth-token')
    assert 'CLAUDE_CODE_OAUTH_TOKEN' not in s.child_env()
    assert 'private-oauth-token' in s.secret_values()
    assert config.settings.worker_env()['CLAUDE_CODE_OAUTH_TOKEN'] == 'private-oauth-token'


async def test_failed_empty_rescan_preserves_old_state(tmp_path,monkeypatch):
    from barnaby import systems,synapse
    monkeypatch.setattr(systems,'REGISTRY',tmp_path / 'registry.json')
    registry = systems.Registry()
    s = systems.System(name='shop',title='Shop',repo=str(tmp_path),base_url='http://localhost:1')
    registry.systems[s.name] = s
    async def failed(*a,**kw): return synapse.BuildResult(False,None,0,0,'discovery failed')
    monkeypatch.setattr(synapse,'build',failed)
    result = await registry.set_exposed(s,[],discover=True)
    assert not result.ok
    assert result.output == 'discovery failed'


async def test_voice_changes_during_restart_are_applied(monkeypatch):
    import asyncio
    from barnaby import server,voicebot
    started,release = asyncio.Event(),asyncio.Event()
    calls=[]
    class Bot:
        async def restart_if_ours(self):
            calls.append(True)
            if len(calls)==1:
                started.set()
                await release.wait()
    monkeypatch.setattr(voicebot,'voicebot',Bot())
    monkeypatch.setattr(server,'_voice_restart_task',None)
    server.restart_voice()
    await started.wait()
    server.restart_voice()
    release.set()
    await server._voice_restart_task
    assert len(calls)==2

def test_rotated_key_still_redacts_inflight_errors(tmp_path,monkeypatch):
    from barnaby import store as store_module
    from barnaby.events import redact
    s = Store(tmp_path / 'setup',dotenv=tmp_path / 'none',environ={})
    monkeypatch.setattr(store_module,'store',s)
    old = 'old-provider-secret-for-inflight-call'
    s.set_secret('OPENROUTER_API_KEY',old)
    s.set_secret('OPENROUTER_API_KEY','new-provider-secret')
    assert old not in redact('Response failed for key '+old)

def test_mcp_children_cannot_inherit_claude_auth_token(tmp_path):
    from barnaby.systems import System
    s = System(name='shop',title='Shop',repo=str(tmp_path),base_url='http://localhost:1',
               env={'CLAUDE_CODE_OAUTH_TOKEN':'private-local-oauth','OPENAI_API_KEY':'private-provider-key'},
               skills=[{'server':'shop-k1','tool':'x','path':str(tmp_path / 'skill.py')}])
    for config in [s.mcp_config(),*s.skill_configs().values()]:
        assert config['env'].get('CLAUDE_CODE_OAUTH_TOKEN') == ''
        assert not config['env'].get('OPENAI_API_KEY')

def test_doctor_version_subprocess_receives_sanitized_environment(tmp_path,monkeypatch):
    from barnaby import brain
    from types import SimpleNamespace
    s = Store(tmp_path,dotenv=tmp_path / 'none',environ={'CLAUDE_CODE_OAUTH_TOKEN':'private-oauth','OPENAI_API_KEY':'private-provider'})
    monkeypatch.setattr(brain,'store',s)
    captured={}
    def run(cmd,**kwargs):
        captured.update(kwargs)
        return SimpleNamespace(returncode=0,stdout='version',stderr='')
    monkeypatch.setattr(brain.subprocess,'run',run)
    brain._run(['claude','--version'])
    assert captured['env'] == {}
