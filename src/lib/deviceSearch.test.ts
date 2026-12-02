import type { Device } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { rankDevices } from "./deviceSearch";

const device = (id: string, name: string, model: string): Device => ({ id, name, model, protocol: "buddy.v1", status: "online", batteryPercent: 50, lastSeen: "2026-01-01T00:00:00Z" });
const devices = [device("dev-aaa111", "Buddy Lobby", "Buddy"), device("dev-bbb222", "Rover Yard", "Generic rover"), device("dev-ccc333", "Buddy Lab", "Buddy")];
const names = (query: string) => rankDevices(devices, query).map((found) => found.name);

describe("rankDevices", () => {
  it("lists_everything_for_an_empty_query", () => {
    expect(names("  ")).toEqual(["Buddy Lobby", "Rover Yard", "Buddy Lab"]);
  });
  it("puts_the_closest_match_first", () => {
    expect(names("lab")[0]).toBe("Buddy Lab");
  });
  it("finds_a_device_by_id_or_model", () => {
    expect(names("bbb222")).toEqual(["Rover Yard"]);
    expect(names("generic")).toEqual(["Rover Yard"]);
  });
  it("returns_nothing_when_no_device_matches", () => {
    expect(names("zzzz")).toEqual([]);
  });
});
