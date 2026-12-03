/** Pictures waiting in the decoder before the view is considered behind and skips to a key picture. */
const MAX_QUEUED_PICTURES = 30;
const SEQUENCE_PARAMETER_SET = 7;
const NAL_TYPE_MASK = 0x1f;
/** Only has to increase from picture to picture, the view shows each one as soon as it is decoded. */
const TIMESTAMP_STEP_US = 33_333;

export function bytesFromBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

/**
 * The WebCodecs codec name ("avc1.42c028") of an Annex B access unit, read from the three bytes
 * after the header of its sequence parameter set. Null when it has none, as in a delta picture.
 */
export function codecNameOf(accessUnit: Uint8Array): string | null {
  for (let index = 0; index + 6 < accessUnit.length; index++) {
    const isStartCode = accessUnit[index] === 0 && accessUnit[index + 1] === 0 && accessUnit[index + 2] === 1;
    if (!isStartCode || (accessUnit[index + 3]! & NAL_TYPE_MASK) !== SEQUENCE_PARAMETER_SET) continue;
    const profile = accessUnit.subarray(index + 4, index + 7);
    return `avc1.${Array.from(profile, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  }
  return null;
}

/** The part of VideoDecoder that is used, so tests can stand in for the browser. */
export interface PictureDecoder {
  readonly state: string;
  readonly decodeQueueSize: number;
  configure(config: { codec: string; optimizeForLatency: boolean }): void;
  decode(chunk: EncodedVideoChunk): void;
  close(): void;
}

interface StreamOptions {
  createDecoder: () => PictureDecoder;
  createChunk: (init: EncodedVideoChunkInit) => EncodedVideoChunk;
}

/**
 * Feeds a live H.264 stream to a decoder. Decoding starts at a key picture, and starts over at the
 * next one after a decoder error or when the decoder falls behind, so the delay cannot grow.
 */
export class H264Stream {
  private decoder: PictureDecoder | null = null;
  private timestamp = 0;

  constructor(private readonly options: StreamOptions) {}

  push(accessUnit: Uint8Array, isKey: boolean): void {
    if (this.decoder && this.decoder.state === "closed") this.decoder = null; // closed itself after an error
    if (this.decoder && this.decoder.decodeQueueSize > MAX_QUEUED_PICTURES) this.close();
    if (!this.decoder && !(isKey && this.start(accessUnit))) return;
    this.timestamp += TIMESTAMP_STEP_US;
    this.decoder!.decode(this.options.createChunk({ type: isKey ? "key" : "delta", timestamp: this.timestamp, data: accessUnit }));
  }

  close(): void {
    if (this.decoder && this.decoder.state !== "closed") this.decoder.close();
    this.decoder = null;
  }

  private start(keyPicture: Uint8Array): boolean {
    const codec = codecNameOf(keyPicture);
    if (!codec) return false;
    this.decoder = this.options.createDecoder();
    // Without a description in the configuration the decoder expects Annex B, which is what arrives.
    this.decoder.configure({ codec, optimizeForLatency: true });
    return true;
  }
}
