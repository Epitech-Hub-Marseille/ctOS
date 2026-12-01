import { describe, expect, it } from "vitest";
import type { TelemetrySample } from "@ctos/contract";
import { appendSample } from "./telemetry";

const sample = (batteryPercent: number): TelemetrySample => ({
  deviceId: "d",
  at: "2026-01-01T00:00:00Z",
  batteryPercent,
  metrics: {},
});

describe("appendSample", () => {
  it("keeps_only_the_latest_samples", () => {
    const history = [sample(1), sample(2), sample(3)];
    expect(appendSample(history, sample(4), 3).map((s) => s.batteryPercent)).toEqual([2, 3, 4]);
  });

  it("does_not_mutate_the_input", () => {
    const history = [sample(1)];
    appendSample(history, sample(2));
    expect(history).toHaveLength(1);
  });
});
