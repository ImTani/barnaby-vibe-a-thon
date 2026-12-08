"""Local setup API. Payloads contain key presence only, never key contents."""
from __future__ import annotations
import asyncio
import importlib.util
import json
import shutil
import time
from urllib.parse import urlsplit
import httpx
from fastapi import APIRouter, HTTPException, Request
from . import brain, synapse
from .config import settings, saved_brain, ROOT, MCP_RUNTIME_PY, LEGACY_PY
from .events import bus
from .store import store, PROVIDERS, SECRET_NAMES

router = APIRouter()


async def json_body(request):
    try:
        return await request.json()
    except (ValueError, UnicodeDecodeError) as exc:
        raise HTTPException(422, 'A valid JSON body is required.') from exc

VOICE_FIELDS = {'listen':'BARNABY_LISTEN','sherpa_url':'SHERPA_WS_URL','whisper_device':'WHISPER_DEVICE',
 'voice':'BARNABY_VOICE','whisper_model':'WHISPER_MODEL','whisper_language':'WHISPER_LANGUAGE',
 'groq_model':'GROQ_STT_MODEL','kokoro_voice':'BARNABY_KOKORO_VOICE','speed':'BARNABY_SPEED','wake':'BARNABY_WAKE','speak':'BARNABY_SPEAK'}


def cli_state():
    return {'found': not bool(synapse.missing()), 'path': str(synapse.CLI), 'version': _synapse_version()}


def _synapse_version():
    try:
        return json.loads((synapse.CLI.parents[1] / 'package.json').read_text())['version']
    except (OSError, ValueError, KeyError):
        return ''


def checks():
    b = brain.brain_state()
    rows = [{'id':'brain', 'label':'Brain', **{k:b[k] for k in ('state','detail','fix')}}]
    why = synapse.missing()
    rows.append({'id':'synapse','label':'Synapse CLI','state':'missing' if why else 'ok',
                 'detail':why or 'Local Synapse CLI is installed.','fix':'npm ci' if why else ''})
    c = synapse.compose_route()     # optional, so never worse than "warn": nothing else waits on it
    rows.append({'id':'compose','label':'Compose','state':c.state,'detail':c.detail,'fix':'' if c.state == 'ok' else c.fix})
    for ident, label, path, fix in [('mcp','MCP runtime',MCP_RUNTIME_PY,'uv sync --directory runtime/mcp-servers'),
                                  ('legacy','Example systems runtime',LEGACY_PY,
                                   'From the repo root, run `uv venv runtime/legacy/.venv --python 3.14`, then '
                                   '`uv pip install --python runtime/legacy/.venv -r systems/spokes-and-sprockets/requirements.txt`.')]:
        rows.append({'id':ident,'label':label,'state':'ok' if path.exists() else 'missing',
                     'detail':str(path),'fix':'' if path.exists() else fix})
    for ident, label, command, fix in [('git','Git','git','Install Git.'),('node','Node.js','node','Install Node.js 24 or later (26 LTS recommended).')]:
        found = shutil.which(command)
        rows.append({'id':ident,'label':label,'state':'ok' if found else 'missing','detail':found or f'{label} is missing.', 'fix':'' if found else fix})
    from .voice_routes import voice_checks
    rows.extend(voice_checks())
    return rows


def claude_code_state():
    """Claude Code for Settings, whichever brain is chosen: brain.claude_code()'s probe, cached for a minute (it runs
    a process; payload() runs in the threadpool, never on the event loop)."""
    try:
        cc = brain.claude_code()
    except Exception:  # noqa: BLE001 - Settings still opens; the group shows Claude Code as not found
        cc = {}
    return {'found':bool(cc.get('found')),'signed_in':bool(cc.get('signed_in')),
            'version':str(cc.get('version') or ''),'auth_method':str(cc.get('auth_method') or '')}


def compose_state():
    """Compose for Settings: what's chosen (via, and the model override: "" is the brain's model) and the route it
    would take now (synapse.compose_route), with key presence only."""
    c = synapse.compose_route()
    via = store.get('BARNABY_COMPOSE_VIA').strip().lower()
    return {'via':via if via in synapse.COMPOSE_VIA else 'provider','model':store.get('BARNABY_COMPOSE_MODEL'),
            'ready':c.ready,'detail':c.detail,'state':c.state,'fix':c.fix,'route':c.via,'fallback':c.fallback,
            'provider':c.provider,'uses_model':c.model}


def payload():
    from .voice_routes import bot_status
    b = brain.brain_state()
    saved = saved_brain()           # what Settings saved; a brain change runs from the next turn on
    voice = {field:store.get(name) for field,name in VOICE_FIELDS.items()}
    voice['wake'] = voice['wake'].lower() not in ('0','false','no','off','')
    voice['speak'] = voice['speak'].lower() not in ('0','false','no','off')
    voice['bot'] = bot_status()
    return {'ready': b['ready'], 'brain':{'mode':saved['mode'],
      'provider':{'id':saved['provider'],'model':saved['model'],'base_url':saved['base_url']},
      'providers':[{'id':pid,**meta,'needs_key':bool(meta['key_name']),'installed':brain.installed(pid)} for pid,meta in PROVIDERS.items()],
      'worker_model':saved['worker_model'],'builder_model':saved['builder_model'],'claude_code':claude_code_state()},
      'synapse':{'cli':cli_state(),'compose_key':store.secret_state('SYNAPSE_API_KEY'),'compose':compose_state()},
      'voice':voice,'approvals':{'voice_yes_for_writes':settings.voice_yes,'auto_approve':','.join(sorted(settings.auto_approve))},
      'look':{'theme':settings.theme},'keys':{name:store.secret_state(name) for name in SECRET_NAMES},
      'locked':store.locked(),'checks':checks()}


@router.get('/api/setup')
def setup():
    return payload()


@router.get('/api/doctor')
def doctor():
    return {'checks': checks()}


def validate_patch(body):
    if not isinstance(body,dict):
        raise HTTPException(422,'Settings must be an object.')
    out = {}
    mapping = {'brain':{'mode':'BARNABY_WORKER_BACKEND','worker_model':'BARNABY_WORKER_MODEL','builder_model':'BARNABY_BUILDER_MODEL'},
      'voice':VOICE_FIELDS,'approvals':{'voice_yes_for_writes':'BARNABY_VOICE_YES','auto_approve':'BARNABY_AUTO_APPROVE'},'look':{'theme':'BARNABY_THEME'},
      'synapse':{}}
    choices = {'brain.mode':('provider','claude-code'),'voice.listen':('whisper','sherpa','groq'),
      'voice.whisper_device':('auto','cuda','cpu'),'voice.voice':('kokoro',),'look.theme':('light','dark','system')}
    for section,values in body.items():
        if section not in mapping or not isinstance(values,dict):
            raise HTTPException(422,f'Unknown settings section: {section}')
        for field,value in values.items():
            path = f'{section}.{field}'
            if path == 'brain.provider':
                if not isinstance(value,dict) or set(value)-{'id','model','base_url'}:
                    raise HTTPException(422,'Unknown provider field.')
                if 'id' in value:
                    if not isinstance(value['id'],str) or value['id'] not in PROVIDERS: raise HTTPException(422,'Unknown provider.')
                    out['BARNABY_PROVIDER'] = value['id']
                    if value['id'] != saved_brain()['provider']:
                        out.update(BARNABY_PROVIDER_MODEL='',BARNABY_PROVIDER_BASE_URL='')
                for sub,name in [('model','BARNABY_PROVIDER_MODEL'),('base_url','BARNABY_PROVIDER_BASE_URL')]:
                    if sub in value:
                        if not isinstance(value[sub],str): raise HTTPException(422,f'{sub} must be text.')
                        if sub == 'base_url' and value[sub]: validate_url(value[sub],('http','https'))
                        out[name] = value[sub]
                continue
            if path == 'synapse.compose':
                if not isinstance(value,dict) or set(value)-{'via','model'}:
                    raise HTTPException(422,'Unknown Compose field.')
                if 'via' in value:
                    if value['via'] not in synapse.COMPOSE_VIA: raise HTTPException(422,'Compose runs on "provider" or "hosted".')
                    out['BARNABY_COMPOSE_VIA'] = value['via']
                if 'model' in value:
                    model = value['model'].strip() if isinstance(value['model'],str) else None
                    if model is None or len(model) > 200 or any(c.isspace() or not c.isprintable() for c in model):
                        raise HTTPException(422,'A model id is text with no spaces, such as anthropic/claude-sonnet-5.5.')
                    out['BARNABY_COMPOSE_MODEL'] = model
                continue
            if field not in mapping[section]: raise HTTPException(422,f'Unknown setting: {path}')
            if path in choices and value not in choices[path]: raise HTTPException(422,f'Invalid {path}.')
            if path in ('voice.wake','voice.speak','approvals.voice_yes_for_writes'):
                if not isinstance(value,bool): raise HTTPException(422,f'{path} must be true or false.')
                value = '1' if value else '0'
            elif path == 'voice.speed':
                try: number = float(value)
                except (ValueError,TypeError): raise HTTPException(422,'Invalid voice speed.')
                if not 0.5 <= number <= 2: raise HTTPException(422,'Voice speed must be between 0.5 and 2.')
                value = str(number)
            elif not isinstance(value,str): raise HTTPException(422,f'{path} must be text.')
            if path == 'approvals.auto_approve' and set(filter(None,value.split(',')))-{'write','grow','build'}:
                raise HTTPException(422,'Unknown approval tier.')
            if path == 'voice.sherpa_url' and value: validate_url(value,('ws','wss'))
            if path == 'voice.kokoro_voice':
                from voice.settings import parse_voice
                try: parse_voice(value)
                except ValueError as exc: raise HTTPException(422,str(exc)) from exc
            if path == 'voice.whisper_language':
                from voice.settings import WHISPER_LANGUAGES
                value = value.strip().lower()
                if value and value not in WHISPER_LANGUAGES:
                    raise HTTPException(422,'Use a language code Whisper knows, such as en, hi or fr, or auto.')
            if path == 'voice.whisper_model':
                from voice.settings import WHISPER_MODELS
                if value not in WHISPER_MODELS: raise HTTPException(422,'Unknown Whisper model.')
            if path in ('brain.worker_model','brain.builder_model'):     # empty: back to the default
                if len(value) > 200 or any(c.isspace() or not c.isprintable() for c in value.strip()):
                    raise HTTPException(422,'A model id is text with no spaces, such as claude-sonnet-5-5.')
            out[mapping[section][field]] = value
    return out


def validate_url(value, schemes):
    try:
        parsed = urlsplit(value)
        if parsed.scheme not in schemes or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
            raise ValueError()
        parsed.port
    except ValueError:
        raise HTTPException(422,'Use a valid server URL without credentials, query or fragment.')


@router.put('/api/setup')
async def update_setup(request: Request):
    from . import server
    body = await json_body(request)
    values = validate_patch(body)
    locked = sorted(set(values) & set(store.locked()))
    if locked:
        raise HTTPException(409, 'The process environment controls ' + ', '.join(locked) + '. Remove the exported variable and restart Barnaby to change it here.')
    changed = [f'{s}.{f}' for s,fields in body.items() for f in fields]
    store.update(values)
    settings.reload(brain=False)    # the brain's settings take effect between turns (server._drain)
    brain.forget()
    if any(x in VOICE_FIELDS.values() for x in values):
        server.restart_voice()
    brain_names = ('BARNABY_WORKER_BACKEND','BARNABY_WORKER_MODEL','BARNABY_BUILDER_MODEL')
    applied = await server.apply_setup(any(x.startswith('BARNABY_PROVIDER') or x in brain_names for x in values))
    bus.emit('setup.changed',changed=changed,applied=applied)
    return await asyncio.to_thread(payload)


@router.put('/api/setup/secret')
async def update_secret(request: Request):
    from . import server
    body = await json_body(request)
    if not isinstance(body,dict) or not isinstance(body.get('name'),str) or body.get('name') not in SECRET_NAMES or not isinstance(body.get('value'),str):
        raise HTTPException(422,'Provide a supported key name and a text value.')
    if body['name'] in store.locked():
        raise HTTPException(409, 'The process environment controls this key. Remove the exported variable and restart Barnaby to change it here.')
    try:
        result = store.set_secret(body['name'],body['value'])
    except ValueError as exc:       # under 8 characters, or with spaces or control characters
        raise HTTPException(422, str(exc)) from exc
    if body['name'] == 'GROQ_API_KEY' and store.get('BARNABY_LISTEN') == 'groq':
        server.restart_voice()
    brain.forget()
    applied = await server.apply_setup(body['name'] != 'SYNAPSE_API_KEY')
    bus.emit('setup.changed',changed=['keys.'+body['name']],applied=applied)
    return result


@router.get('/api/setup/models')
async def models(provider: str = 'openrouter'):
    if provider not in PROVIDERS: raise HTTPException(422,'Unknown provider.')
    meta = PROVIDERS[provider]
    if provider != 'openrouter': return {'models':[meta['default_model']]}
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get('https://openrouter.ai/api/v1/models')
            response.raise_for_status()
            return {'models':[m['id'] for m in response.json().get('data',[]) if 'tools' in m.get('supported_parameters',[])]}
    except (httpx.HTTPError,ValueError,KeyError):
        return {'models':[meta['default_model']]}


@router.post('/api/setup/test')
async def test_setup(request: Request):
    body = await json_body(request)
    target = body.get('target') if isinstance(body,dict) else None
    start = time.monotonic()
    try:
        if target == 'brain':
            state = await asyncio.to_thread(brain.brain_state,True)
            if not state['ready']: return {'ok':False,'ms':round((time.monotonic()-start)*1000),'detail':state['detail']}
            if settings.worker_backend == 'provider':
                from pydantic_ai import Agent
                result = await asyncio.wait_for(Agent(brain.build_model()).run('Reply with OK.'),30)
                detail = str(result.output)
            else:
                detail = state['detail']
        elif target == 'synapse':
            code,detail = await synapse._run(['--version'],ROOT,timeout=10)
            if code: raise RuntimeError(detail)
        elif target == 'compose':       # readiness, not a compose: no model is called
            route = await asyncio.to_thread(synapse.compose_route)
            ok, detail = route.state == 'ok', f'{route.detail} {route.fix}'.strip()
            if ok:
                ok, detail = await synapse.check_route(route)
            return {'ok':ok,'ms':round((time.monotonic()-start)*1000),'detail':detail[:500]}
        elif target == 'voice':
            from .voice_routes import voice_checks
            rows = await asyncio.to_thread(voice_checks)    # it may run the voice runtime's probe
            bad = [c['detail'] + (' ' + c['fix'] if c.get('fix') else '') for c in rows if c['state'] != 'ok']
            return {'ok':not bad,'ms':round((time.monotonic()-start)*1000),
                    'detail':'; '.join(bad) or 'Voice prerequisites are ready. Start the voice bot and try the microphone to verify listening and speech; this check does not test audio or the selected service connection.'}
        else: raise HTTPException(422,'Unknown test target.')
        return {'ok':True,'ms':round((time.monotonic()-start)*1000),'detail':detail[:500]}
    except HTTPException: raise
    except Exception as exc:
        if target == 'brain' and settings.worker_backend == 'provider':     # a limit or a busy provider, in plain words
            from .ratelimit import words_for_test
            said = words_for_test(exc, brain.label(settings.provider))
            if said: return {'ok':False,'ms':round((time.monotonic()-start)*1000),'detail':said}
        detail = str(exc)
        for key in store.secret_values(): detail = detail.replace(key,'[redacted]')
        return {'ok':False,'ms':round((time.monotonic()-start)*1000),'detail':detail[:500] or type(exc).__name__}
