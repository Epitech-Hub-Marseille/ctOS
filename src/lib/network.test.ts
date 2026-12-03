import { describe, expect, it } from "vitest";
import { isStale, numberReadings, signalQualityOf } from "./network";

const sample = (metrics: Record<string, number | string>) => ({ deviceId: "d", at: "2026-12-03T12:00:00Z", batteryPercent: 50, metrics });

describe("network readings", () => {
  it("rates_a_signal_by_its_strength", () => {
    expect(signalQualityOf(-48).label).toBe("Excellent");
    expect(signalQualityOf(-67).label).toBe("Good");
    expect(signalQualityOf(-72)).toEqual({ label: "Weak", isPoor: true });
    expect(signalQualityOf(-88).label).toBe("Very weak");
  });
  it("skips_samples_without_the_reading", () => {
    expect(numberReadings([sample({ wifiSignalDbm: -60 }), sample({}), sample({ wifiSignalDbm: -62 })], "wifiSignalDbm")).toEqual([-60, -62]);
  });
  it("calls_telemetry_stale_after_a_few_seconds", () => {
    const at = "2026-12-03T12:00:00Z";
    expect(isStale(at, Date.parse(at) + 2000)).toBe(false);
    expect(isStale(at, Date.parse(at) + 9000)).toBe(true);
    expect(isStale(undefined, 0)).toBe(false);
  });
});
