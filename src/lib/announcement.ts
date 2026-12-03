import type { AnnouncementKind, AnnouncementRequest } from "@ctos/contract";

export const MAX_SUBJECT_LENGTH = 80;

export const ANNOUNCEMENT_KINDS: { kind: AnnouncementKind; label: string }[] = [
  { kind: "door_override", label: "Door control override" },
  { kind: "lockdown", label: "Lockdown" },
  { kind: "system_override", label: "System override" },
  { kind: "security_alert", label: "Security alert" },
];

export type Reach = "this" | "all";

export function announcementFor(kind: AnnouncementKind, subject: string, reach: Reach, deviceId: string): AnnouncementRequest {
  const trimmed = subject.trim();
  return {
    kind,
    ...(trimmed ? { subject: trimmed } : {}),
    ...(reach === "this" ? { deviceId } : {}),
  };
}

export function reachedText(devices: number): string {
  if (devices === 0) return "Nothing announced: this was just said, or no connected robot can announce";
  return devices === 1 ? "Announcing on 1 robot" : `Announcing on ${devices} robots`;
}
