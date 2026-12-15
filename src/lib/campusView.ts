import type { CampusMap, MapDoor, MapLevel, Mission, MissionStatus, RobotPose } from "@ctos/contract";

/** What the drawing of a level needs to turn metres into picture points. y grows upwards in the map and downwards on screen. */
export function levelFrame(level: MapLevel) {
  const { minX, minY, maxX, maxY } = level.bounds;
  return {
    width: maxX - minX,
    height: maxY - minY,
    x: (metres: number) => metres - minX,
    y: (metres: number) => maxY - metres,
  };
}

export function polygonPoints(polygon: Array<[number, number]>, level: MapLevel): string {
  const frame = levelFrame(level);
  return polygon.map(([x, y]) => `${frame.x(x)},${frame.y(y)}`).join(" ");
}

/** The picture point of a position in metres, and back. */
export function toMap(level: MapLevel, pictureX: number, pictureY: number): { x: number; y: number } {
  return { x: Math.round((pictureX + level.bounds.minX) * 100) / 100, y: Math.round((level.bounds.maxY - pictureY) * 100) / 100 };
}

export type DoorTone = "open" | "autonomous" | "keycard" | "manual";

/** How a door is drawn and explained: whether a robot may pass it by itself. */
export function doorTone(door: MapDoor): DoorTone {
  if (door.kind === "keycard") return door.autonomous ? "autonomous" : "keycard";
  return door.kind;
}

export const DOOR_EXPLANATION: Record<DoorTone, string> = {
  open: "An opening, the robot drives through",
  autonomous: "Keycard door the robot has opened by itself",
  keycard: "Keycard door, closed to the robot until it is marked autonomous",
  manual: "Door a person has to open",
};

const STATUS_TEXT: Record<MissionStatus, string> = {
  planning: "Planning",
  driving: "Driving",
  opening_door: "Opening a door",
  waiting_lift: "Waiting for help at a lift",
  arrived: "Arrived",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const isMissionRunning = (mission?: Mission): boolean =>
  !!mission && ["planning", "driving", "opening_door", "waiting_lift"].includes(mission.status);

export function describeMission(mission?: Mission): string {
  if (!mission) return "No mission";
  return `${STATUS_TEXT[mission.status]}: ${mission.placeName}${mission.message ? `, ${mission.message}` : ""}`;
}

export function describePose(pose: RobotPose, map: CampusMap): string {
  const level = map.levels.find((candidate) => candidate.id === pose.levelId)?.name ?? pose.levelId;
  const place = map.places.find((candidate) => candidate.id === pose.placeId)?.name;
  return `${place ?? "Between places"}, ${level}, ${Math.round(pose.confidence * 100)} % sure`;
}
