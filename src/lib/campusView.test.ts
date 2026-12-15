import type { CampusMap, MapDoor, MapLevel } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { describeMission, doorTone, isMissionRunning, polygonPoints, toMap } from "./campusView";

const level: MapLevel = { id: "G", name: "Ground", order: 0, bounds: { minX: 0, minY: 0, maxX: 50, maxY: 30 } };
const door = (kind: MapDoor["kind"], autonomous = false): MapDoor => ({ id: "d", name: "Door", levelId: "G", x: 1, y: 1, kind, autonomous });

describe("the drawing of a level", () => {
  it("turns y upwards in the map into y downwards in the picture", () => {
    expect(polygonPoints([[0, 0], [10, 30]], level)).toBe("0,30 10,0");
  });

  it("turns a click on the picture back into metres of the map", () => {
    expect(toMap(level, 12.345, 10)).toEqual({ x: 12.35, y: 20 });
  });
});

describe("doors", () => {
  it("are drawn by whether a robot may pass them by itself", () => {
    expect(doorTone(door("open"))).toBe("open");
    expect(doorTone(door("keycard"))).toBe("keycard");
    expect(doorTone(door("keycard", true))).toBe("autonomous");
    expect(doorTone(door("manual"))).toBe("manual");
  });
});

describe("missions", () => {
  const mission = { id: "m", deviceId: "b", placeId: "p", placeName: "Hall", status: "waiting_lift", message: "needs help", requestedBy: "x", startedAt: "", updatedAt: "" } as const;

  it("runs until it arrives, fails or is cancelled", () => {
    expect(isMissionRunning(mission)).toBe(true);
    expect(isMissionRunning({ ...mission, status: "arrived" })).toBe(false);
    expect(isMissionRunning(undefined)).toBe(false);
  });

  it("is told in a line", () => {
    expect(describeMission(mission)).toBe("Waiting for help at a lift: Hall, needs help");
    expect(describeMission(undefined)).toBe("No mission");
  });
});

export type { CampusMap };
