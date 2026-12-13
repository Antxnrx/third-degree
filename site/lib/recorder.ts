"use client";

const RATE = 16_000;
/** Gnani accepts at most 30 seconds. */
const MAX_SECONDS = 28;
const TICK_MS = 100;

export interface Recording {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

/**
 * Calls back once the person has spoken and then gone quiet, or if they never speak.
 * The quiet level is learned from the room, so a fan or traffic doesn't count as speech.
 */
function watchForSilence(stream: MediaStream, quietMs: number, onDone: () => void, onLevel: (level: number) => void): () => void {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let floor = 0.01;
  let spoke = 0;
  let quiet = 0;
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
    onLevel(Math.min(1, level * 7));
    if (level > Math.max(0.012, floor * 3)) {
      spoke += TICK_MS;
      quiet = 0;
    } else {
      floor = floor * 0.95 + level * 0.05;
      quiet += TICK_MS;
    }
    if (quiet >= (spoke >= 200 ? quietMs : 8_000)) onDone();
  }, TICK_MS);
  return () => {
    clearInterval(timer);
    void context.close();
  };
}

/** Records the microphone and returns 16 kHz mono WAV, because Gnani doesn't accept Chrome's WebM. */
export async function startRecording(onDone: () => void, quietMs: number, onLevel: (level: number) => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => chunks.push(event.data);
  const stopped = new Promise<void>((resolve) => recorder.addEventListener("stop", () => resolve(), { once: true }));
  const limit = setTimeout(onDone, MAX_SECONDS * 1000);
  const stopWatching = watchForSilence(stream, quietMs, onDone, onLevel);
  let ended = false;

  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(limit);
    stopWatching();
    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
  };
  recorder.start();

  return {
    cancel: end,
    stop: async () => {
      end();
      await stopped;
      return toWav(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer());
    },
  };
}

async function toWav(encoded: ArrayBuffer): Promise<Blob> {
  const context = new AudioContext();
  const decoded = await context.decodeAudioData(encoded).finally(() => context.close());
  const frames = Math.max(1, Math.ceil(Math.min(decoded.duration, MAX_SECONDS + 1) * RATE));
  const offline = new OfflineAudioContext(1, frames, RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  return encodeWav((await offline.startRendering()).getChannelData(0));
}

function encodeWav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view.buffer as ArrayBuffer], { type: "audio/wav" });
}
