import { describe, expect, it } from "vitest";
import { enrolmentSteps } from "./enrolment";

const states = (...args: Parameters<typeof enrolmentSteps>) => enrolmentSteps(...args).map((step) => step.state);

describe("enrolmentSteps", () => {
  it("waits_for_the_person_at_the_robot_after_the_request", () => {
    expect(states("Ada", "Lobby")).toEqual(["done", "now", "later"]);
  });
  it("is_complete_once_accepted", () => {
    expect(states("Ada", "Lobby", { outcome: "accepted", receivedAt: 0 })).toEqual(["done", "done", "done"]);
  });
  it("shows_why_it_failed", () => {
    const steps = enrolmentSteps("Ada", "Lobby", { outcome: "failed", message: "Time ran out", receivedAt: 0 });
    expect(steps[1]).toMatchObject({ state: "failed", detail: "Time ran out. No face was saved." });
  });
});
