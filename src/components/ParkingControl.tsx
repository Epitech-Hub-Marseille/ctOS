import { House, OctagonX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { parkingStateOf } from "@/lib/parking";
import { MonoLabel } from "./MonoLabel";

const THRESHOLDS = [10, 15, 20, 30, 40, 50];
const FALLBACK_THRESHOLD = 20;

interface Props {
  isOnline: boolean;
  /** Telemetry values of the robot: parking, autoPark and autoParkBelowPercent. */
  readings: Record<string, number | string>;
  onReturn: () => void;
  onCancel: () => void;
  onConfigure: (params: { mode: "on" | "off"; batteryPercent: number }) => void;
}

export function ParkingControl({ isOnline, readings, onReturn, onCancel, onConfigure }: Props) {
  const state = parkingStateOf(readings.parking);
  const isAutomatic = readings.autoPark === "on";
  const threshold = typeof readings.autoParkBelowPercent === "number" ? readings.autoParkBelowPercent : FALLBACK_THRESHOLD;
  const configure = (automatic: boolean, batteryPercent: number) => onConfigure({ mode: automatic ? "on" : "off", batteryPercent });

  return (
    <div className="space-y-3">
      <MonoLabel brackets>Charging base</MonoLabel>
      <p className={state.isFailed ? "text-sm text-destructive" : "text-sm"} role="status">{state.label}</p>
      {state.isReturning
        ? <Button type="button" variant="destructive" disabled={!isOnline} onClick={onCancel}><OctagonX /> Cancel return</Button>
        : <Button type="button" disabled={!isOnline || readings.parking === "parked"} onClick={onReturn}><House /> Return to base</Button>}
      <label className="flex items-center gap-2 text-sm">
        <Switch checked={isAutomatic} disabled={!isOnline || state.isReturning} onCheckedChange={(checked) => configure(checked, threshold)} />
        Return by itself when idle and low on battery
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <MonoLabel>Below</MonoLabel>
        {THRESHOLDS.map((percent) => (
          <Button key={percent} type="button" size="sm" variant={percent === threshold ? "default" : "secondary"}
            disabled={!isOnline || !isAutomatic || state.isReturning} aria-pressed={percent === threshold} onClick={() => configure(true, percent)}>
            {percent} %
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">The robot drives on its own while returning. Camera and controls are off until it is parked, except stop.</p>
    </div>
  );
}
