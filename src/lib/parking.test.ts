import { describe, expect, it } from "vitest";
import { parkingStateOf } from "./parking";

describe("parkingStateOf", () => {
  it("tells_when_the_robot_is_on_its_way", () => {
    expect(parkingStateOf("returning")).toMatchObject({ isReturning: true, label: "Returning to base" });
  });
  it("shows_why_parking_failed", () => {
    expect(parkingStateOf("failed: no station")).toMatchObject({ isFailed: true, label: "Could not park: no station" });
  });
  it("waits_when_there_is_no_reading_yet", () => {
    expect(parkingStateOf(undefined).label).toBe("Waiting for the robot");
  });
});
