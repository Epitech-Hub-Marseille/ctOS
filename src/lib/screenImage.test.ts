import { describe, expect, it } from "vitest";
import { fitWithin } from "./screenImage";

describe("fitWithin", () => {
  it("scales_a_large_picture_down_and_keeps_its_shape", () => {
    expect(fitWithin(4000, 3000, 800)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(600, 1200, 800)).toEqual({ width: 400, height: 800 });
  });
  it("leaves_a_small_picture_alone", () => {
    expect(fitWithin(320, 200, 800)).toEqual({ width: 320, height: 200 });
  });
});
