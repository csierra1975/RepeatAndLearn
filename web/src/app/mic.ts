// Records your turn from the microphone.
import { TurnLimits, turnDetector } from './turn';
import { track } from './telemetry';

const RATE = 16000;
const BLOCK = 0.05;
/** Kept from before you start speaking, so the first sound is not lost. */
const LEAD = 0.3;

export interface Recording {
  /** Null when nothing was said. */
  audio: Blob | null;
  endedBySilence: boolean;
}

function wav(samples: Float32Array, rate: number): Blob {
  // Averaging down to 16 kHz is all speech recognition needs.
  const ratio = rate / RATE;
  const length = Math.floor(samples.length / ratio);
  const view = new DataView(new ArrayBuffer(44 + length * 2));
  const tag = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  tag(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) {
    const from = Math.floor(i * ratio);
    const to = Math.max(from + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = from; j < to; j++) sum += samples[j]!;
    const value = Math.max(-1, Math.min(1, sum / (to - from)));
    view.setInt16(44 + i * 2, value * 0x7fff, true);
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}

export function microphone() {
  let session: Promise<{ context: AudioContext; stream: MediaStream; node: AudioWorkletNode }> | null = null;

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const context = new AudioContext();
    await context.audioWorklet.addModule('recorder-worklet.js');
    const node = new AudioWorkletNode(context, 'recorder');
    context.createMediaStreamSource(stream).connect(node);
    // The node is silent; connecting it keeps it processing in every browser.
    node.connect(context.destination);
    await context.resume();
    return { context, stream, node };
  }

  /** Asks for permission the first time; stays open while a page is being practised. */
  function open() {
    if (!session) {
      session = start();
      session.catch((error) => {
        session = null;
        track('microfono_fallido', { motivo: (error as Error)?.name });
      });
    }
    return session;
  }

  function close() {
    const closing = session;
    session = null;
    void closing?.then(({ context, stream }) => {
      stream.getTracks().forEach((track) => track.stop());
      return context.close();
    }, () => {});
  }

  /** Listens during one turn. Nothing before or after it is kept. */
  async function listen(limits: TurnLimits, signal: AbortSignal): Promise<Recording> {
    const { context, node } = await open();
    signal.throwIfAborted();
    const rate = context.sampleRate;
    const detector = turnDetector(limits);
    const chunks: Float32Array[] = [];
    let block: Float32Array[] = [];
    let samples = 0;
    let floor = 0.01;
    let first = -1;

    return new Promise((resolve, reject) => {
      const stop = () => {
        node.port.onmessage = null;
        clearTimeout(watchdog);
        signal.removeEventListener('abort', abort);
      };
      const abort = () => {
        stop();
        reject(signal.reason);
      };
      signal.addEventListener('abort', abort, { once: true });
      // If the microphone stops sending, the practice must not freeze.
      const watchdog = setTimeout(() => {
        stop();
        reject(new Error('El micrófono no responde.'));
      }, (limits.seconds + 5) * 1000);

      node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
        block.push(data);
        samples += data.length;
        if (samples < rate * BLOCK) return;
        let energy = 0;
        for (const chunk of block) {
          for (const value of chunk) energy += value * value;
          chunks.push(chunk);
        }
        const level = Math.sqrt(energy / samples);
        // The background noise is the quietest level heard; speech stands clearly above it.
        floor = Math.min(floor * 1.02, Math.max(level, 0.001));
        const speaking = level > Math.max(0.015, floor * 3);
        if (speaking && first < 0) first = Math.max(0, chunks.length - block.length - Math.ceil((LEAD * rate) / data.length));
        const end = detector.push(samples / rate, speaking);
        block = [];
        samples = 0;
        if (!end) return;
        stop();
        let audio: Blob | null = null;
        if (first >= 0) {
          const said = chunks.slice(first);
          const all = new Float32Array(said.reduce((total, chunk) => total + chunk.length, 0));
          let at = 0;
          for (const chunk of said) {
            all.set(chunk, at);
            at += chunk.length;
          }
          audio = wav(all, rate);
        }
        resolve({ audio, endedBySilence: end === 'silence' });
      };
    });
  }

  return { open, close, listen };
}
