"""Short, offline speech preview, executed only in Barnaby's voice virtual environment."""
from __future__ import annotations
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

if __name__ == '__main__':
    import importlib.util
    if importlib.util.find_spec('en_core_web_sm') is None:
        raise RuntimeError('Install en_core_web_sm in the voice environment before previewing speech.')
    from voice.settings import parse_voice
    from voice.tts import speak
    import numpy as np
    import io
    import wave
    request = json.loads(sys.stdin.read())
    samples, sr = speak(request['text'], parse_voice(request['voice']), float(request['speed']))
    if len(samples) / sr > 45:
        raise ValueError('Preview exceeds 45 seconds')
    output = io.BytesIO()
    with wave.open(output, 'wb') as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sr)
        wav.writeframes((np.clip(samples, -1, 1) * 32767).astype('<i2').tobytes())
    sys.stdout.buffer.write(output.getvalue())
