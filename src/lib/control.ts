import type { Device, SessionUser } from "@ctos/contract";

/** Control can be given up early by who holds it, and taken away by an admin. */
export function canRelease(device: Device, user: Pick<SessionUser, "username" | "role">): boolean {
  if (!device.controller) return false;
  return device.controller.username === user.username || user.role === "admin";
}
