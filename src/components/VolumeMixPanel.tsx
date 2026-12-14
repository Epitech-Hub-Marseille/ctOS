import { useEffect, useState } from "react";
import type { Volumes } from "@/api/client";
import { Label } from "@/components/ui/label";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

const SLIDER_STEP = 5;
/** The server refuses anything outside these ranges. */
const CHANNELS: { id: keyof Volumes; label: string; min: number; max: number }[] = [
  { id: "critical", label: "Critical announcements", min: 200, max: 300 },
  { id: "normal", label: "Normal announcements", min: 10, max: 300 },
  { id: "monika", label: "AI (Monika) announcements", min: 10, max: 300 },
  { id: "soundboard", label: "Soundboard", min: 10, max: 300 },
];

/** How loud each kind of sound is on this device. A slider is saved when it is let go. */
export function VolumeMixPanel({ deviceId }: { deviceId: string }) {
  const { client } = useFleet();
  const [volumes, setVolumes] = useState<Volumes | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));

  useEffect(() => {
    client.volumes(deviceId).then(setVolumes).catch(report);
  }, [client, deviceId]);

  const save = (channel: keyof Volumes) => {
    if (!volumes) return;
    setProblem(null);
    client.setVolumes(deviceId, { [channel]: volumes[channel] }).catch(report);
  };

  return (
    <div className="space-y-3">
      <MonoLabel brackets>Volumes on this device</MonoLabel>
      {CHANNELS.map(({ id, label, min, max }) => (
        <div key={id} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor={`volume-${id}`}>{label}</Label>
            <span className="font-mono text-sm">{volumes ? `${volumes[id]} %` : "-"}</span>
          </div>
          <input
            id={`volume-${id}`}
            type="range"
            className="w-full accent-primary disabled:opacity-50"
            min={min}
            max={max}
            step={SLIDER_STEP}
            value={volumes?.[id] ?? min}
            disabled={!volumes}
            onChange={(event) => volumes && setVolumes({ ...volumes, [id]: Number(event.target.value) })}
            onPointerUp={() => save(id)}
            onKeyUp={() => save(id)}
          />
        </div>
      ))}
      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}
    </div>
  );
}
