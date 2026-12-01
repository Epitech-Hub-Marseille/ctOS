import { CheckCircle2, CircleDot, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/timeAgo";
import type { ActivityEntry } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

const ENTRY_TONE = {
  success: { border: "border-l-success", icon: <CheckCircle2 className="text-success" /> },
  failed: { border: "border-l-destructive", icon: <XCircle className="text-destructive" /> },
  running: { border: "border-l-primary", icon: <CircleDot className="text-primary" /> },
  neutral: { border: "border-l-border", icon: <CircleDot className="text-muted-foreground" /> },
} as const;

function toneOf(entry: ActivityEntry): keyof typeof ENTRY_TONE {
  if (entry.level === "error" || entry.text.endsWith(": failed") || entry.text.endsWith(": rejected")) return "failed";
  if (entry.text.endsWith(": succeeded")) return "success";
  if (entry.text.endsWith(": running") || entry.text.endsWith(": accepted")) return "running";
  return "neutral";
}

export function ActivityCard({ entry }: { entry: ActivityEntry }) {
  const tone = ENTRY_TONE[toneOf(entry)];
  return (
    <div className={cn("flex items-center gap-4 border border-l-4 bg-card p-4", tone.border)}>
      <span className="grid size-10 shrink-0 place-items-center border [&_svg]:size-5">{tone.icon}</span>
      <div className="min-w-0 flex-1">
        <MonoLabel>{timeAgo(entry.at)}</MonoLabel>
        <p className="truncate text-sm">{entry.text}</p>
      </div>
    </div>
  );
}
