import { describe, expect, it } from "vitest";
import { axisFor, directionForCode, isMoving, isTypingTarget, type Direction } from "./drive";
import { headDirectionForCode } from "./head";

const limits = { linear: 0.5, angular: 1 };
const axis = (...directions: Direction[]) => axisFor(new Set(directions), limits);

describe("directionForCode", () => {
  it("maps_the_letter_positions", () => {
    expect(["KeyW", "KeyA", "KeyS", "KeyD"].map(directionForCode)).toEqual(["forward", "left", "backward", "right"]);
  });
  it("leaves_the_arrows_to_the_neck", () => {
    expect(directionForCode("ArrowUp")).toBeUndefined();
    expect(headDirectionForCode("ArrowUp")).toBe("up");
    expect(headDirectionForCode("KeyW")).toBeUndefined();
  });
  it("ignores_other_keys", () => {
    expect(directionForCode("KeyZ")).toBeUndefined();
  });
});

describe("axisFor", () => {
  it("scales_to_the_limits_of_the_device", () => {
    expect(axis("forward")).toEqual({ linear: 0.5, angular: 0 });
    expect(axis("right")).toEqual({ linear: 0, angular: -1 });
  });
  it("combines_forward_with_a_turn", () => {
    expect(axis("forward", "left")).toEqual({ linear: 0.5, angular: 1 });
  });
  it("cancels_opposite_directions", () => {
    expect(axis("forward", "backward", "left", "right")).toEqual({ linear: 0, angular: 0 });
    expect(isMoving(axis("forward", "backward"))).toBe(false);
  });
});

describe("isTypingTarget", () => {
  it("is_false_without_an_element", () => {
    expect(isTypingTarget(null)).toBe(false);
  });
  it("is_true_inside_a_field", () => {
    expect(isTypingTarget({ closest: () => ({}) } as unknown as EventTarget)).toBe(true);
  });
});
