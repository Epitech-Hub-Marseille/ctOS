import { describe, expect, it } from "vitest";
import { decodePcm, downsample, encodePcm, PieceCollector } from "./audio";

describe("audio", () => {
  it("keeps_samples_through_encoding", () => {
    const decoded = decodePcm(encodePcm(Float32Array.from([0, 0.5, -0.5, 1, -1])));
    [0, 0.5, -0.5, 1, -1].forEach((sample, index) => expect(decoded[index]).toBeCloseTo(sample, 3));
  });

  it("clips_what_is_too_loud", () => {
    expect(decodePcm(encodePcm(Float32Array.from([3, -3])))).toEqual(Float32Array.from([1, -1]));
  });

  it("lowers_the_rate_of_the_microphone", () => {
    const output = downsample(new Float32Array(4800).fill(0.25), 48_000);
    expect(output).toHaveLength(1600);
    expect(output[800]).toBeCloseTo(0.25);
  });

  it("collects_small_blocks_into_pieces", () => {
    const collector = new PieceCollector(4);
    expect(collector.add(new Float32Array(3))).toHaveLength(0);
    expect(collector.add(new Float32Array(6))).toHaveLength(2);
    expect(collector.add(new Float32Array(3))).toHaveLength(1);
  });
});
