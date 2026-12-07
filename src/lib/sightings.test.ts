import { describe, expect, it } from "vitest";
import { mergeSightings } from "./sightings";

describe("mergeSightings", () => {
  it("moves_who_was_just_seen_to_the_front_without_repeating_them", () => {
    const first = mergeSightings([], ["a", "b"], 1);
    expect(mergeSightings(first, ["b", "b"], 2)).toEqual([{ personId: "b", lastSeenAt: 2 }, { personId: "a", lastSeenAt: 1 }]);
  });
  it("keeps_the_list_when_nobody_is_seen", () => {
    const first = mergeSightings([], ["a"], 1);
    expect(mergeSightings(first, [], 2)).toBe(first);
  });
});
