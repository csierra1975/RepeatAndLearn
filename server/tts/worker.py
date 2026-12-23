"""Keeps the Piper voices in memory and reads one request per line from stdin.

Request:  {"id": 1, "voice": "es_ES-davefx-medium", "text": "Hola", "output": "/path/file.wav"}
Response: {"id": 1} or {"id": 1, "error": "..."}
"""

import json
import os
import sys
import wave

from piper_tts import PiperVoice

voices_dir = sys.argv[1]
loaded = {}

for line in sys.stdin:
    request = json.loads(line)
    reply = {"id": request["id"]}
    try:
        name = request["voice"]
        if name not in loaded:
            loaded[name] = PiperVoice.load(os.path.join(voices_dir, name + ".onnx"))
        partial = request["output"] + ".part"
        with wave.open(partial, "wb") as wav:
            loaded[name].synthesize_wav(request["text"], wav)
        os.replace(partial, request["output"])
    except Exception as error:  # the server must get an answer for every request
        reply["error"] = f"{type(error).__name__}: {error}"
    print(json.dumps(reply), flush=True)
