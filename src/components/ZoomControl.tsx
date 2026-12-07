import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";

const PRESETS = [1, 1.5, 2, 3, 4];

interface Props {
  isOnline: boolean;
  level: number;
  maximum: number;
  onSet: (level: number) => void;
  onStep: (direction: 1 | -1) => void;
}

export function ZoomControl({ isOnline, level, maximum, onSet, onStep }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <MonoLabel>Zoom {level}×</MonoLabel>
      <Button type="button" size="icon-sm" variant="secondary" aria-label="Zoom out" disabled={!isOnline || level <= 1} onClick={() => onStep(-1)}>
        <Minus />
      </Button>
      {PRESETS.filter((preset) => preset <= maximum).map((preset) => (
        <Button
          key={preset}
          type="button"
          size="sm"
          variant={level === preset ? "default" : "secondary"}
          disabled={!isOnline}
          aria-pressed={level === preset}
          onClick={() => onSet(preset)}
        >
          {preset}×
        </Button>
      ))}
      <Button type="button" size="icon-sm" variant="secondary" aria-label="Zoom in" disabled={!isOnline || level >= maximum} onClick={() => onStep(1)}>
        <Plus />
      </Button>
    </div>
  );
}
