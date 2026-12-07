import { describe, expect, it } from "vitest";
import { stepZoom } from "./zoom";

describe("stepZoom", () => {
  it("goes_a_quarter_at_a_time", () => {
    expect(stepZoom(1, 1, 4)).toBe(1.25);
    expect(stepZoom(2, -1, 4)).toBe(1.75);
  });

  it("stops_at_the_whole_picture_and_at_the_maximum", () => {
    expect(stepZoom(1, -1, 4)).toBe(1);
    expect(stepZoom(4, 1, 4)).toBe(4);
  });

  it("lands_on_a_step_from_a_level_in_between", () => {
    expect(stepZoom(1.6, 1, 4)).toBe(1.75);
    expect(stepZoom(1.6, -1, 4)).toBe(1.5);
  });
});
