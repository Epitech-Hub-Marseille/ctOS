import { cn } from "@/lib/utils";

const LOW_BATTERY_PERCENT = 20;
const MEDIUM_BATTERY_PERCENT = 50;

function batteryColor(percent: number): string {
  if (percent < LOW_BATTERY_PERCENT) return "bg-destructive";
  if (percent < MEDIUM_BATTERY_PERCENT) return "bg-warning";
  return "bg-success";
}

export function BatteryBar({ percent }: { percent: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 bg-secondary" role="progressbar" aria-label="Battery level" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full", batteryColor(percent))} style={{ width: `${percent}%` }} />
      </div>
      <span className="font-mono text-xs text-muted-foreground">{Math.round(percent)}%</span>
    </div>
  );
}
