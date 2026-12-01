import { describe, expect, it } from "vitest";
import { formatFingerprint } from "./fingerprint";

describe("formatFingerprint", () => {
  it("groups_by_four_in_uppercase", () => {
    expect(formatFingerprint("ab12cd34ef")).toBe("AB12 CD34 EF");
  });
});
