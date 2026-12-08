import { describe, expect, it } from "vitest";
import { describeAge } from "./aiView";

const NOW = Date.parse("2026-12-08T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();

describe("describeAge", () => {
  it("says_never_without_a_time", () => {
    expect(describeAge(undefined, NOW)).toBe("never");
  });

  it("counts_in_seconds_minutes_and_hours", () => {
    expect(describeAge(ago(1000), NOW)).toBe("just now");
    expect(describeAge(ago(42_000), NOW)).toBe("42 s ago");
    expect(describeAge(ago(5 * 60_000), NOW)).toBe("5 min ago");
    expect(describeAge(ago(3 * 3600_000), NOW)).toBe("3 h ago");
  });
});
