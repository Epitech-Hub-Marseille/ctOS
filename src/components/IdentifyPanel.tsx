import type { CommandRecord } from "@ctos/contract";
import { ScanFace } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";

interface Props {
  isEnabled: boolean;
  /** Orders of the device, newest first. */
  history: CommandRecord[];
  onIdentify: () => void;
}

/** Asks the robot who is in front of it. Only people enrolled in ctZNOS are named. */
export function IdentifyPanel({ isEnabled, history, onIdentify }: Props) {
  const last = history.find((command) => command.action === "identify_people");
  const isLooking = last?.status === "accepted" || last?.status === "running";

  return (
    <div className="space-y-3">
      <MonoLabel brackets>Recognition</MonoLabel>
      <Button type="button" disabled={!isEnabled || isLooking} onClick={onIdentify}><ScanFace /> Who is there?</Button>
      {last && (
        <p className={last.status === "failed" || last.status === "rejected" ? "text-sm text-destructive" : "text-sm"} role="status">
          {isLooking ? "Looking" : `${new Date(last.createdAt).toLocaleTimeString()}: ${last.message ?? last.status}`}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        The video pauses for a few seconds. Only people who consented in <Link to="/ctznos" className="underline">ctZNOS</Link> are named, and a match can be wrong.
      </p>
    </div>
  );
}
