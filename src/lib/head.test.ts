import { describe, expect, it } from "vitest";
import { headAxisFor, isHeadMoving, type HeadDirection } from "./head";

const limits = { yawSpeed: 60, pitchSpeed: 30 };
const axis = (...directions: HeadDirection[]) => headAxisFor(new Set(directions), limits);

describe("headAxisFor", () => {
  it("looks_right_and_up_with_positive_speeds", () => {
    expect(axis("right", "up")).toEqual({ yawSpeed: 60, pitchSpeed: 30 });
    expect(axis("left", "down")).toEqual({ yawSpeed: -60, pitchSpeed: -30 });
  });
  it("cancels_opposite_directions", () => {
    expect(axis("left", "right", "up", "down")).toEqual({ yawSpeed: 0, pitchSpeed: 0 });
    expect(isHeadMoving(axis("up", "down"))).toBe(false);
  });
});
