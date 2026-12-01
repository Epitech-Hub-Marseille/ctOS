import { describe, expect, it } from "vitest";
import { timeAgo } from "./timeAgo";

const NOW = Date.parse("2026-12-01T12:00:00Z");

describe("timeAgo", () => {
  it("says_just_now_under_a_minute", () => {
    expect(timeAgo("2026-12-01T11:59:30Z", NOW)).toBe("just now");
  });
  it("uses_minutes_hours_and_days", () => {
    expect(timeAgo("2026-12-01T11:55:00Z", NOW)).toBe("5 min ago");
    expect(timeAgo("2026-12-01T09:00:00Z", NOW)).toBe("3 h ago");
    expect(timeAgo("2026-11-29T12:00:00Z", NOW)).toBe("2 d ago");
  });
  it("treats_a_future_time_as_just_now", () => {
    expect(timeAgo("2026-12-01T13:00:00Z", NOW)).toBe("just now");
  });
});
