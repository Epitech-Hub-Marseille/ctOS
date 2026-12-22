import { describe, expect, it } from "vitest";
import { groupedCode } from "./MaintenanceCodeSection";

describe("the maintenance code", () => {
  it("is_shown_in_two_groups_of_four", () => {
    expect(groupedCode("12345678")).toBe("1234 5678");
    expect(groupedCode("00000042")).toBe("0000 0042");
  });
});
