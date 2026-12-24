"""Small HTTP service for the voice models. Run as `server.py whisper` or `server.py piper`.

whisper  POST /transcribe?lang=en   body: WAV      -> {"text": "..."}
piper    POST /synthesize           body: {"lang": "es", "text": "Hola"} -> WAV
         POST /phonemize            body: {"lang": "en", "texts": ["Hello"]} -> {"ipa": ["həlˈəʊ"]}
Both     GET  /health

Models are downloaded into MODELS_DIR the first time. Recordings are only held in memory.
"""

import io
import json
import os
import sys
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

MODE = sys.argv[1]
MODELS = os.environ.get("MODELS_DIR", "/models")
PORT = int(os.environ.get("PORT", "8000"))
MAX_BYTES = 2 * 1024 * 1024
VOICES = {
    "es": os.environ.get("VOICE_ES", "es_ES-davefx-medium"),
    "en": os.environ.get("VOICE_EN", "en_GB-cori-medium"),
    "de": os.environ.get("VOICE_DE", "de_DE-thorsten-medium"),
    "fr": os.environ.get("VOICE_FR", "fr_FR-siwis-medium"),
}
lock = threading.Lock()  # one phrase at a time: the models use every core


def load_whisper():
    from faster_whisper import WhisperModel, download_model

    folder = os.path.join(MODELS, "whisper")
    if not os.path.exists(os.path.join(folder, "model.bin")):
        download_model(os.environ.get("WHISPER_MODEL", "small"), output_dir=folder)
    return WhisperModel(folder, device="cpu", compute_type="int8")


def load_piper():
    from pathlib import Path

    from piper_tts import PiperVoice
    from piper_tts.download_voices import download_voice

    folder = Path(MODELS)
    folder.mkdir(parents=True, exist_ok=True)
    voices = {}
    for lang, name in VOICES.items():
        if not (folder / f"{name}.onnx").exists():
            download_voice(name, folder)
        voices[lang] = PiperVoice.load(folder / f"{name}.onnx")
    return voices


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body, content_type="application/json"):
        if content_type == "application/json":
            body = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.reply(200 if self.path == "/health" else 404, {})

    def do_POST(self):
        url = urlparse(self.path)
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length <= MAX_BYTES:
            return self.reply(413, {"error": "size"})
        body = self.rfile.read(length)
        try:
            if MODE == "whisper" and url.path == "/transcribe":
                lang = parse_qs(url.query)["lang"][0]
                with lock:
                    # The voice filter stops the model inventing text out of silence or noise.
                    segments, _ = model.transcribe(
                        io.BytesIO(body), language=lang, vad_filter=True, condition_on_previous_text=False
                    )
                    text = " ".join(segment.text.strip() for segment in segments).strip()
                return self.reply(200, {"text": text})
            if MODE == "piper" and url.path == "/phonemize":
                request = json.loads(body)
                voice = model.get(request["lang"])
                if voice is None:
                    return self.reply(404, {"error": "no voice"})
                # The same pronunciation the voice reads with. It gives back a list of sounds per sentence.
                with lock:
                    ipa = [" ".join("".join(part) for part in voice.phonemize(text)) for text in request["texts"]]
                return self.reply(200, {"ipa": ipa})
            if MODE == "piper" and url.path == "/synthesize":
                request = json.loads(body)
                voice = model.get(request["lang"])
                if voice is None:
                    return self.reply(404, {"error": "no voice"})
                audio = io.BytesIO()
                with lock, wave.open(audio, "wb") as wav:
                    voice.synthesize_wav(request["text"], wav)
                return self.reply(200, audio.getvalue(), "audio/wav")
            self.reply(404, {"error": "not found"})
        except Exception as error:  # always answer
            print(f"{type(error).__name__}: {error}", file=sys.stderr, flush=True)
            self.reply(500, {"error": "failed"})


model = {"whisper": load_whisper, "piper": load_piper}[MODE]()
print(f"{MODE} listo en el puerto {PORT}", flush=True)
ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
