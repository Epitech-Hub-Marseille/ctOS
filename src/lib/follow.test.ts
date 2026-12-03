import type { CommandRecord } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { followStateOf, isRunOver, refusalOf, SHOW_UP_MS } from "./follow";

const run = { session: "s1", startedAt: 0, wasSeen: false };
const refused = { status: "failed" } as CommandRecord;

describe("followStateOf", () => {
  it("names_who_is_followed", () => {
    expect(followStateOf({ follow: "following", followPerson: "Ada" })).toEqual({ isActive: true, label: "Following Ada" });
    expect(followStateOf({ follow: "searching", followPerson: "Ada" }).label).toBe("Looking for Ada");
  });
  it("shows_why_the_last_run_ended", () => {
    expect(followStateOf({ follow: "off", followEnded: "Lost sight of Ada" }).label).toBe("Not following. Last run: Lost sight of Ada");
  });
});

describe("isRunOver", () => {
  const off = followStateOf({ follow: "off" });
  const on = followStateOf({ follow: "searching", followPerson: "Ada" });

  it("waits_for_the_telemetry_to_show_a_new_run", () => {
    expect(isRunOver(run, off, undefined, SHOW_UP_MS - 1)).toBe(false);
    expect(isRunOver(run, off, undefined, SHOW_UP_MS)).toBe(true);
  });
  it("ends_when_the_robot_stops_after_following", () => {
    expect(isRunOver({ ...run, wasSeen: true }, off, undefined, 1)).toBe(true);
    expect(isRunOver({ ...run, wasSeen: true }, on, undefined, 1)).toBe(false);
  });
  it("ends_when_the_robot_refuses", () => {
    expect(isRunOver(run, off, refused, 1)).toBe(true);
  });
});

describe("refusalOf", () => {
  it("gives_the_reason_the_robot_gave", () => {
    expect(refusalOf({ ...refused, message: "The robot is charging" })).toBe("The robot is charging");
    expect(refusalOf(refused)).toBe("The robot refused without giving a reason");
  });
  it("is_empty_for_an_order_that_was_taken", () => {
    expect(refusalOf({ status: "succeeded" } as CommandRecord)).toBeUndefined();
    expect(refusalOf(undefined)).toBeUndefined();
  });
});
