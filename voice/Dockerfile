# One image for the two voice services: Whisper (listens) and Piper (speaks).
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py monitor.py ./
RUN useradd --system --user-group speech && mkdir /models && chown speech /models
USER speech
# ONNX Runtime, used by both models, would otherwise send usage data to Microsoft.
ENV PYTHONUNBUFFERED=1 HF_HOME=/models/cache ORT_DISABLE_TELEMETRY=1 HF_HUB_DISABLE_TELEMETRY=1
EXPOSE 8000
ENTRYPOINT ["python", "server.py"]
