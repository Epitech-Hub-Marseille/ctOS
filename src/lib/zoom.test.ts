import { describe, expect, it } from "vitest";
import { stepZoom, zoomDirectionOf } from "./zoom";

describe("stepZoom", () => {
  it("goes_a_hundredth_at_a_time_without_drifting", () => {
    let level = 1;
    for (let i = 0; i < 37; i++) level = stepZoom(level, 1, 4);
    expect(level).toBe(1.37);
    expect(stepZoom(level, -1, 4)).toBe(1.36);
  });

  it("stops_at_the_whole_picture_and_at_the_maximum", () => {
    expect(stepZoom(1, -1, 4)).toBe(1);
    expect(stepZoom(4, 1, 4)).toBe(4);
  });
});

describe("zoomDirectionOf", () => {
  it("reads_plus_equals_and_minus", () => {
    expect(["+", "=", "-", "a"].map(zoomDirectionOf)).toEqual([1, 1, -1, undefined]);
  });
});
