import type { TelemetrySample } from "@ctos/contract";

export const MAX_TELEMETRY_SAMPLES = 60;

/** Returns a new history with the sample appended, dropping the oldest entries beyond the limit. */
export function appendSample(
  history: TelemetrySample[],
  sample: TelemetrySample,
  limit: number = MAX_TELEMETRY_SAMPLES,
): TelemetrySample[] {
  return [...history, sample].slice(-limit);
}
