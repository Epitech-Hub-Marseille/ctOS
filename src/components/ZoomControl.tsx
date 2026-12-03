import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";

const PRESETS = [1, 1.5, 2, 3, 4];

interface Props {
  action: ActionSpec;
  isOnline: boolean;
  /** The level the device reports in its telemetry, so every console shows the same one. */
  level?: number | string;
  onSend: (command: CommandRequest) => void;
}

export function ZoomControl({ action, isOnline, level, onSend }: Props) {
  const maximum = action.params.find((p) => p.name === "level")?.max ?? 1;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <MonoLabel>Zoom</MonoLabel>
      {PRESETS.filter((preset) => preset <= maximum).map((preset) => (
        <Button
          key={preset}
          type="button"
          size="sm"
          variant={level === preset ? "default" : "secondary"}
          disabled={!isOnline}
          aria-pressed={level === preset}
          onClick={() => onSend({ action: action.name, params: { level: preset } })}
        >
          {preset}×
        </Button>
      ))}
    </div>
  );
}
