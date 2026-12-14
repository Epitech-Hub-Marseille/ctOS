/** Raw sound as the speech service makes it: 16 bit little endian PCM, mono. */
export interface Speech {
  pcm: string;
  sampleRate: number;
}

/** The samples of base64 PCM, as the -1 to 1 numbers the browser plays. */
export function samplesOf(pcm: string): Float32Array<ArrayBuffer> {
  const bytes = Uint8Array.from(atob(pcm), (character) => character.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from({ length: bytes.length / 2 }, (_, index) => view.getInt16(index * 2, true) / 32768);
}

/**
 * Plays the sound in this browser. Web Audio rather than an audio element, which the security policy of the
 * console would refuse to load from memory. The context is made by the caller, during the click: browsers
 * keep one made later silent.
 */
export function playSpeech(context: AudioContext, { pcm, sampleRate }: Speech): void {
  const samples = samplesOf(pcm);
  const buffer = context.createBuffer(1, samples.length, sampleRate);
  buffer.copyToChannel(samples, 0);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.onended = () => void context.close();
  source.start();
}
