import type { TelemetrySample } from "@ctos/contract";

const EXCELLENT_DBM = -55;
const GOOD_DBM = -67;
const WEAK_DBM = -75;
/** Telemetry arrives every second, this long without it means the link is struggling. */
export const STALE_AFTER_MS = 5000;

export interface SignalQuality {
  label: "Excellent" | "Good" | "Weak" | "Very weak";
  isPoor: boolean;
}

/** Rates a Wi-Fi signal strength, closer to zero is stronger. */
export function signalQualityOf(dbm: number): SignalQuality {
  if (dbm >= EXCELLENT_DBM) return { label: "Excellent", isPoor: false };
  if (dbm >= GOOD_DBM) return { label: "Good", isPoor: false };
  if (dbm >= WEAK_DBM) return { label: "Weak", isPoor: true };
  return { label: "Very weak", isPoor: true };
}

export function numberReadings(samples: TelemetrySample[], name: string): number[] {
  return samples.map((sample) => sample.metrics[name]).filter((value): value is number => typeof value === "number");
}

export function isStale(lastSampleAt: string | undefined, now: number): boolean {
  return lastSampleAt !== undefined && now - Date.parse(lastSampleAt) > STALE_AFTER_MS;
}
