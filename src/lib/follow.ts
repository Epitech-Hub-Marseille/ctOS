import type { CommandRecord } from "@ctos/contract";

/** Time the camera gets to show a picture before following is given up. */
export const CAMERA_WAIT_MS = 8000;

/** Time the telemetry of the robot gets to show a run it accepted. */
export const SHOW_UP_MS = 5000;

export interface FollowState {
  isActive: boolean;
  label: string;
}

/** Reads the follow telemetry of a robot: "follow" is off, searching or following. */
export function followStateOf(readings: Record<string, number | string>): FollowState {
  const name = readings.followPerson;
  if (readings.follow === "following") return { isActive: true, label: `Following ${name}` };
  if (readings.follow === "searching") return { isActive: true, label: `Looking for ${name}` };
  const ended = readings.followEnded;
  return { isActive: false, label: ended ? `Not following. Last run: ${ended}` : "Not following" };
}

export interface Run {
  session: string;
  startedAt: number;
  /** True once the telemetry showed the robot following. */
  wasSeen: boolean;
}

/** The order that started a run, once the server reported it. */
export function orderOf(run: Run, history: CommandRecord[]): CommandRecord | undefined {
  return history.find((command) => command.action === "follow_person" && command.params.session === run.session);
}

/** Whether the console should stop supervising a run, because the robot refused or ended it. */
export function isRunOver(run: Run, state: FollowState, order: CommandRecord | undefined, now: number): boolean {
  if (refusalOf(order) !== undefined) return true;
  if (state.isActive) return false;
  return run.wasSeen || now - run.startedAt >= SHOW_UP_MS;
}

/** Why the robot did not take an order to follow, or undefined when it did. */
export function refusalOf(order: CommandRecord | undefined): string | undefined {
  if (order?.status !== "failed" && order?.status !== "rejected") return undefined;
  return order.message ?? "The robot refused without giving a reason";
}
