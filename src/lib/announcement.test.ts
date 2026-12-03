import { describe, expect, it } from "vitest";
import { announcementFor, reachedText } from "./announcement";

describe("announcementFor", () => {
  it("names_the_device_only_when_one_robot_is_meant", () => {
    expect(announcementFor("lockdown", "", "this", "dev-1")).toEqual({ kind: "lockdown", deviceId: "dev-1" });
    expect(announcementFor("lockdown", "", "all", "dev-1")).toEqual({ kind: "lockdown" });
  });
  it("leaves_out_a_blank_subject", () => {
    expect(announcementFor("door_override", "  Server room ", "all", "dev-1").subject).toBe("Server room");
    expect(announcementFor("door_override", "   ", "all", "dev-1")).not.toHaveProperty("subject");
  });
});

describe("reachedText", () => {
  it("says_how_many_robots_announce", () => {
    expect(reachedText(0)).toBe("Nothing announced: this was just said, or no connected robot can announce");
    expect(reachedText(1)).toBe("Announcing on 1 robot");
    expect(reachedText(3)).toBe("Announcing on 3 robots");
  });
});
