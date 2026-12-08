import { describe, expect, it } from "vitest";
import { centeredSquare } from "./displayPhoto";

describe("display photo", () => {
  it("cuts_a_wide_picture_to_its_middle", () => {
    expect(centeredSquare(1600, 900)).toEqual({ x: 350, y: 0, side: 900 });
  });

  it("cuts_a_tall_picture_to_its_middle", () => {
    expect(centeredSquare(900, 1600)).toEqual({ x: 0, y: 350, side: 900 });
  });
});
