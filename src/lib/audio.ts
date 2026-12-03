/** Sound to and from a device is raw PCM, 16 kHz, 16 bit little endian, mono, base64 on the wire. */
export const SAMPLE_RATE = 16_000;
/** A tenth of a second, the piece speech is sent in. */
export const PIECE_SAMPLES = SAMPLE_RATE / 10;
const MAX_SAMPLE = 32_767;
/** Longest string passed to String.fromCharCode at once, larger ones overflow the call stack. */
const CHARACTERS_PER_CHUNK = 8_192;

/** Lowers the rate by averaging the input samples that fall into each output sample. Never raises it. */
export function downsample(input: Float32Array, fromRate: number, toRate: number = SAMPLE_RATE): Float32Array {
  if (fromRate <= toRate) return input;
  const step = fromRate / toRate;
  const output = new Float32Array(Math.floor(input.length / step));
  for (let index = 0; index < output.length; index++) {
    const window = input.subarray(Math.floor(index * step), Math.floor((index + 1) * step));
    output[index] = window.reduce((sum, sample) => sum + sample, 0) / window.length;
  }
  return output;
}

/** Samples between -1 and 1 as base64 PCM. Louder samples are clipped. */
export function encodePcm(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  samples.forEach((sample, index) => {
    view.setInt16(index * 2, Math.round(Math.max(-1, Math.min(1, sample)) * MAX_SAMPLE), true);
  });
  let binary = "";
  for (let start = 0; start < bytes.length; start += CHARACTERS_PER_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHARACTERS_PER_CHUNK));
  }
  return btoa(binary);
}

export function decodePcm(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const samples = new Float32Array(Math.floor(binary.length / 2));
  for (let index = 0; index < samples.length; index++) {
    const value = binary.charCodeAt(index * 2) | (binary.charCodeAt(index * 2 + 1) << 8);
    samples[index] = ((value << 16) >> 16) / MAX_SAMPLE; // the shifts restore the sign
  }
  return samples;
}

/** Joins the small blocks of the microphone into pieces of a fixed size, keeping the rest for later. */
export class PieceCollector {
  private pending: number[] = [];

  constructor(private readonly pieceSamples: number = PIECE_SAMPLES) {}

  add(block: Float32Array): Float32Array[] {
    for (const sample of block) this.pending.push(sample);
    const pieces: Float32Array[] = [];
    while (this.pending.length >= this.pieceSamples) pieces.push(Float32Array.from(this.pending.splice(0, this.pieceSamples)));
    return pieces;
  }
}
