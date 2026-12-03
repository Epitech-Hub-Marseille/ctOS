/** The telephone of a device, from its "phone" and "phoneDetail" telemetry values. */
export interface PhoneState {
  label: string;
  isFailed: boolean;
  /** There is a call to decline or end. */
  canHangUp: boolean;
}

export function phoneStateOf(state: number | string | undefined, detail: number | string | undefined): PhoneState {
  const about = typeof detail === "string" ? detail : "";
  const result = (label: string, canHangUp = false, isFailed = false) => ({ label, canHangUp, isFailed });
  switch (state) {
    case "off":
      return result("Not registered");
    case "registering":
      return result("Registering with the phone server");
    case "registered":
      return result("Ready to be called");
    case "ringing":
      return result(`Ringing: ${about}`, true);
    case "in call":
      return result(`On a call with ${about}, the caller hears the room`, true);
    case "failed":
      return result(`Not available: ${about}`, false, true);
    default:
      return result("Waiting for the robot");
  }
}

/** True when a password typed into this page would cross the network readable. */
export function isSentInClear(protocol: string, hostname: string): boolean {
  return protocol === "http:" && hostname !== "localhost" && hostname !== "127.0.0.1";
}
