import { describe, expect, it } from "vitest";
import { H264Stream, codecNameOf, type PictureDecoder } from "./h264";

const key = new Uint8Array([0, 0, 0, 1, 0x67, 0x42, 0xc0, 0x28, 0, 0, 0, 1, 0x65, 1]);
const delta = new Uint8Array([0, 0, 0, 1, 0x41, 1, 2, 3]);

function setup() {
  const decoders: Array<PictureDecoder & { state: string; decodeQueueSize: number; decoded: string[]; codec: string }> = [];
  const stream = new H264Stream({
    createChunk: (init) => init as unknown as EncodedVideoChunk,
    createDecoder: () => {
      const decoder = {
        state: "configured", decodeQueueSize: 0, decoded: [] as string[], codec: "",
        configure(config: { codec: string }) { this.codec = config.codec; },
        decode(chunk: EncodedVideoChunk) { this.decoded.push((chunk as unknown as EncodedVideoChunkInit).type); },
        close() { this.state = "closed"; },
      };
      decoders.push(decoder);
      return decoder;
    },
  });
  return { stream, decoders };
}

describe("codecNameOf", () => {
  it("reads_profile_and_level_from_the_parameter_set", () => {
    expect(codecNameOf(key)).toBe("avc1.42c028");
    expect(codecNameOf(delta)).toBeNull();
  });
});

describe("H264Stream", () => {
  it("starts_decoding_at_a_key_picture", () => {
    const { stream, decoders } = setup();
    stream.push(delta, false);
    expect(decoders).toHaveLength(0);
    stream.push(key, true);
    stream.push(delta, false);
    expect(decoders[0]!.codec).toBe("avc1.42c028");
    expect(decoders[0]!.decoded).toEqual(["key", "delta"]);
  });

  it("skips_to_the_next_key_picture_when_the_decoder_falls_behind", () => {
    const { stream, decoders } = setup();
    stream.push(key, true);
    decoders[0]!.decodeQueueSize = 100;
    stream.push(delta, false);
    expect(decoders[0]!.state).toBe("closed");
    stream.push(key, true);
    expect(decoders).toHaveLength(2);
  });

  it("starts_over_after_the_decoder_failed", () => {
    const { stream, decoders } = setup();
    stream.push(key, true);
    decoders[0]!.state = "closed";
    stream.push(delta, false);
    stream.push(key, true);
    expect(decoders[1]!.decoded).toEqual(["key"]);
  });
});
