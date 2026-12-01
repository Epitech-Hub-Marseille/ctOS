import type { DeviceStatus } from "@ctos/contract";
import { cn } from "@/lib/utils";

const STYLES: Record<DeviceStatus, string> = {
  online: "border-success/70 bg-success/10 text-success",
  degraded: "border-warning/70 bg-warning/10 text-warning",
  offline: "border-border bg-secondary text-muted-foreground",
};

/** Outlined monospace pill, like the "ACTIF" badge on a project card. */
export function StatusBadge({ status }: { status: DeviceStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest", STYLES[status])}>
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
