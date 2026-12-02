"""Dependency-free voice settings shared by the server and the isolated voice process."""
from __future__ import annotations
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_VOICE = 'bm_george:75,bm_fable:25'
DEFAULT_SPEED = 1.06
VOICES = ('af_alloy','af_aoede','af_bella','af_heart','af_jessica','af_kore','af_nicole','af_nova','af_river','af_sarah','af_sky','am_adam','am_echo','am_eric','am_fenrir','am_liam','am_michael','am_onyx','am_puck','am_santa','bf_alice','bf_emma','bf_isabella','bf_lily','bm_daniel','bm_fable','bm_george','bm_lewis')
# the languages Whisper transcribes (faster-whisper's codes; Pipecat's Language enum has each), and "auto"
WHISPER_LANGUAGES = frozenset(('auto,af,am,ar,as,az,ba,be,bg,bn,bo,br,bs,ca,cs,cy,da,de,el,en,es,et,eu,fa,fi,fo,fr,gl,gu,ha,'
                               'haw,he,hi,hr,ht,hu,hy,id,is,it,ja,jw,ka,kk,km,kn,ko,la,lb,ln,lo,lt,lv,mg,mi,mk,ml,mn,mr,ms,'
                               'mt,my,ne,nl,nn,no,oc,pa,pl,ps,pt,ro,ru,sa,sd,si,sk,sl,sn,so,sq,sr,su,sv,sw,ta,te,tg,th,tk,'
                               'tl,tr,tt,uk,ur,uz,vi,yi,yo,yue,zh').split(','))
WHISPER_MODELS = {'tiny': '~75 MB', 'tiny.en': '~75 MB', 'base': '~145 MB', 'base.en': '~145 MB', 'small': '~465 MB', 'small.en': '~465 MB', 'medium': '~1.5 GB', 'medium.en': '~1.5 GB', 'large-v2': '~3.1 GB', 'large-v3': '~3.1 GB', 'large-v3-turbo': '~1.6 GB', 'distil-large-v3': '~1.5 GB'}


def parse_voice(value: str) -> str | dict[str, float]:
    value = value.strip()
    if value in VOICES:
        return value
    blend = {}
    try:
        for part in value.split(','):
            name, weight = part.strip().split(':')
            amount = float(weight)
            if name not in VOICES or not math.isfinite(amount) or amount <= 0 or name in blend:
                raise ValueError('Invalid voice or weight')
            blend[name] = amount
    except (ValueError, TypeError):
        raise ValueError('Choose a Kokoro voice ID or a blend such as bm_george:75,bm_fable:25') from None
    total = sum(blend.values())
    if not math.isfinite(total) or total <= 0:
        raise ValueError('Voice weights must have a positive finite total')
    return {name: weight / total for name, weight in blend.items()}


def resolve_device(value: str, *, cuda_available: bool) -> str:
    if value == 'auto':
        return 'cuda' if cuda_available else 'cpu'
    if value not in ('cpu', 'cuda'):
        raise ValueError('Whisper device must be auto, cpu or cuda')
    return value


def local_whisper_model(model: str, directory: Path | None = None) -> Path | None:
    directory = directory or ROOT / 'models' / 'whisper'
    if model not in WHISPER_MODELS:
        return None
    candidates = [directory / model]
    for repo in directory.glob('models--*--*'):
        if (repo.name.endswith('--faster-whisper-' + model) or repo.name.endswith('--faster-distil-whisper-' + model.removeprefix('distil-'))) or repo.name.endswith('--' + model + '-ct2'):
            candidates.extend(sorted((repo / 'snapshots').glob('*'), reverse=True))
    return next((p for p in candidates if all((p / f).is_file() for f in ('model.bin', 'config.json', 'tokenizer.json'))), None)


def ensure_whisper_model(model: str, directory: Path | None = None, downloader=None) -> Path:
    """Resolve locally; first-use downloads stay inside the repository's model cache."""
    directory = directory or ROOT / 'models' / 'whisper'
    if model not in WHISPER_MODELS:
        raise ValueError('Unknown Whisper model')
    local = local_whisper_model(model, directory)
    if local:
        return local
    if downloader is None:
        from faster_whisper.utils import download_model
        downloader = download_model
    directory.mkdir(parents=True, exist_ok=True)
    return Path(downloader(model, cache_dir=str(directory)))
