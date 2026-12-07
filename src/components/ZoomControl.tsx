import { Minus, Plus } from "lucide-react";
import type { MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";

const PRESETS = [1, 1.5, 2, 3, 4];

interface Props {
  isOnline: boolean;
  level: number;
  maximum: number;
  onSet: (level: number) => void;
  /** Zooms for as long as it is held, until onRelease. */
  onHold: (direction: 1 | -1) => void;
  onRelease: () => void;
}

export function ZoomControl({ isOnline, level, maximum, onSet, onHold, onRelease }: Props) {
  const holding = (direction: 1 | -1) => ({
    onPointerDown: () => onHold(direction),
    onPointerUp: onRelease,
    onPointerLeave: onRelease,
    onPointerCancel: onRelease,
    // A click without a pointer comes from Enter on the focused button: one hundredth.
    onClick: (event: MouseEvent) => {
      if (event.detail !== 0) return;
      onHold(direction);
      onRelease();
    },
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <MonoLabel>Zoom {level}×</MonoLabel>
      <Button type="button" size="icon-sm" variant="secondary" aria-label="Zoom out" disabled={!isOnline || level <= 1} {...holding(-1)}>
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
      <Button type="button" size="icon-sm" variant="secondary" aria-label="Zoom in" disabled={!isOnline || level >= maximum} {...holding(1)}>
        <Plus />
      </Button>
    </div>
  );
}
