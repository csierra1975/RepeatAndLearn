"""Keeps Whisper in memory and reads one request per line from stdin.

Request:  {"id": 1, "lang": "en", "audio": "<base64 WAV>"}
Response: {"id": 1, "text": "What time is it?"} or {"id": 1, "error": "..."}
The recording is only held in memory and is never written to disk.
"""

import base64
import io
import json
import sys

from faster_whisper import WhisperModel

model = None

for line in sys.stdin:
    request = json.loads(line)
    reply = {"id": request["id"]}
    try:
        if model is None:
            model = WhisperModel(sys.argv[1], device="cpu", compute_type="int8")
        audio = io.BytesIO(base64.b64decode(request["audio"]))
        # The voice filter stops the model inventing text out of silence or noise.
        segments, _ = model.transcribe(
            audio, language=request["lang"], vad_filter=True, condition_on_previous_text=False
        )
        reply["text"] = " ".join(segment.text.strip() for segment in segments).strip()
    except Exception as error:  # the server must get an answer for every request
        reply["error"] = f"{type(error).__name__}: {error}"
    print(json.dumps(reply), flush=True)
