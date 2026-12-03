import type { ActionSpec } from "@ctos/contract";
import { Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";

const PRESETS = [50, 100, 200, 300];
const SLIDER_STEP = 5;

interface Props {
  action: ActionSpec;
  isOnline: boolean;
  /** The volume the robot reports in its telemetry. */
  volume?: number | string;
  onSend: (params: { percent: number }) => void;
}

/** Speech volume. The slider sends when it is let go, not on every step of the drag. */
export function VolumeControl({ action, isOnline, volume, onSend }: Props) {
  const maximum = action.params.find((p) => p.name === "percent")?.max ?? 100;
  const [dragged, setDragged] = useState<number | null>(null);
  const reported = typeof volume === "number" ? volume : undefined;
  const shown = dragged ?? reported ?? 0;

  const send = (percent: number) => {
    setDragged(null);
    onSend({ percent });
  };
  const sendDragged = () => {
    if (dragged !== null) send(dragged);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <MonoLabel brackets>Speech volume</MonoLabel>
        <span className="font-mono text-sm">{reported === undefined && dragged === null ? "-" : `${shown} %`}</span>
      </div>
      <input
        type="range"
        aria-label="Speech volume in percent"
        className="w-full accent-primary disabled:opacity-50"
        min={0}
        max={maximum}
        step={SLIDER_STEP}
        value={shown}
        disabled={!isOnline}
        onChange={(event) => setDragged(Number(event.target.value))}
        onPointerUp={sendDragged}
        onKeyUp={sendDragged}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={reported === 0 ? "default" : "secondary"} disabled={!isOnline} onClick={() => send(0)}>
          <VolumeX /> Mute
        </Button>
        {PRESETS.filter((preset) => preset <= maximum).map((preset) => (
          <Button key={preset} type="button" size="sm" variant={reported === preset ? "default" : "secondary"} disabled={!isOnline} onClick={() => send(preset)}>
            <Volume2 /> {preset} %
          </Button>
        ))}
      </div>
    </div>
  );
}
