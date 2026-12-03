const FAILURE_PREFIX = "failed: ";

export interface ParkingState {
  isReturning: boolean;
  isFailed: boolean;
  label: string;
}

/** Reads the "parking" telemetry value of a robot: away, returning, parked or "failed: reason". */
export function parkingStateOf(value: number | string | undefined): ParkingState {
  const text = typeof value === "string" ? value : "";
  if (text === "returning") return { isReturning: true, isFailed: false, label: "Returning to base" };
  if (text === "parked") return { isReturning: false, isFailed: false, label: "Parked on the base" };
  if (text === "away") return { isReturning: false, isFailed: false, label: "Away from the base" };
  if (text.startsWith(FAILURE_PREFIX)) {
    return { isReturning: false, isFailed: true, label: `Could not park: ${text.slice(FAILURE_PREFIX.length)}` };
  }
  return { isReturning: false, isFailed: false, label: "Waiting for the robot" };
}
