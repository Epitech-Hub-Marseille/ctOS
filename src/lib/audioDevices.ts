import { decodePcm, downsample, encodePcm, PieceCollector, SAMPLE_RATE } from "./audio";

/** Sound that would start later than this is skipped, so listening stays close to live. */
const MAX_DELAY_SECONDS = 0.6;
const START_DELAY_SECONDS = 0.15;
const MICROPHONE_WORKLET = "/mic-worklet.js";

/** Plays the pieces a device sends, one behind the other. */
export function createPcmPlayer(): { play: (base64: string) => void; close: () => void } {
  const context = new AudioContext();
  let nextStart = 0;
  return {
    play(base64) {
      const samples = decodePcm(base64);
      if (samples.length === 0) return;
      const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.copyToChannel(samples, 0);
      const delay = nextStart - context.currentTime;
      if (delay < 0 || delay > MAX_DELAY_SECONDS) nextStart = context.currentTime + START_DELAY_SECONDS;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(nextStart);
      nextStart += buffer.duration;
    },
    close: () => void context.close(),
  };
}

/** Browsers give the microphone only to pages served over https or from localhost. */
export const canUseMicrophone = () => window.isSecureContext && navigator.mediaDevices !== undefined;

/** Opens the microphone of the operator. Returns the function that closes it again. */
export async function startMicrophone(onPiece: (base64: string) => void): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const context = new AudioContext();
  const close = () => {
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  };
  try {
    await context.audioWorklet.addModule(MICROPHONE_WORKLET);
  } catch (error) {
    close();
    throw error;
  }
  const collector = new PieceCollector();
  const tap = new AudioWorkletNode(context, "microphone-tap");
  tap.port.onmessage = (event: MessageEvent<Float32Array>) => {
    for (const piece of collector.add(downsample(event.data, context.sampleRate))) onPiece(encodePcm(piece));
  };
  context.createMediaStreamSource(stream).connect(tap);
  return close;
}

/** Turns any sound file the browser can read into base64 PCM for the soundboard. */
export async function prepareSoundClip(file: Blob, maxSeconds: number): Promise<string> {
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error("This file is not a sound the browser can read");
  } finally {
    void context.close();
  }
  if (decoded.duration > maxSeconds) {
    throw new Error(`The sound lasts ${Math.ceil(decoded.duration)} seconds, the limit is ${maxSeconds}`);
  }
  // Rendering into one channel at the target rate mixes and resamples in one step.
  const renderer = new OfflineAudioContext(1, Math.ceil(decoded.duration * SAMPLE_RATE), SAMPLE_RATE);
  const source = renderer.createBufferSource();
  source.buffer = decoded;
  source.connect(renderer.destination);
  source.start();
  return encodePcm((await renderer.startRendering()).getChannelData(0));
}
