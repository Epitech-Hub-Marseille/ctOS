import { describe, expect, it } from "vitest";
import { samplesOf } from "./playSpeech";

describe("samplesOf", () => {
  it("reads_little_endian_16_bit_sound", () => {
    // Silence, then half of full scale, then the lowest value.
    const pcm = btoa(String.fromCharCode(0x00, 0x00, 0x00, 0x40, 0x00, 0x80));
    expect([...samplesOf(pcm)]).toEqual([0, 0.5, -1]);
  });
});
