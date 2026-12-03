import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, LocateFixed } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { PadButton } from "@/components/PadButton";
import { useRepeatedCommand } from "@/hooks/useRepeatedCommand";
import { headAxisFor, isHeadMoving, type HeadAxis, type HeadDirection } from "@/lib/head";

const STILL: HeadAxis = { yawSpeed: 0, pitchSpeed: 0 };

interface Props {
  /** The "head" direct action, used to scale to the device limits. */
  action: ActionSpec;
  isOnline: boolean;
  onSend: (command: CommandRequest) => void;
  /** Set when the device can also be sent to an angle. */
  onCenter?: () => void;
  headYawDeg?: number | string;
  headPitchDeg?: number | string;
}

const limitOf = (action: ActionSpec, name: string): number => action.params.find((p) => p.name === name)?.max ?? 0;

/** Press and hold to turn the neck. The head stops when the button is released. */
export function HeadPad({ action, isOnline, onSend, onCenter, headYawDeg, headPitchDeg }: Props) {
  const [pressed, setPressed] = useState<HeadDirection | null>(null);
  const axis = headAxisFor(new Set(pressed ? [pressed] : []), { yawSpeed: limitOf(action, "yawSpeed"), pitchSpeed: limitOf(action, "pitchSpeed") });
  useRepeatedCommand(isOnline && isHeadMoving(axis), action.name, axis, STILL, onSend);

  useEffect(() => {
    const release = () => setPressed(null);
    window.addEventListener("blur", release);
    return () => window.removeEventListener("blur", release);
  }, []);

  const button = (direction: HeadDirection, label: string, icon: ReactNode) => (
    <PadButton
      label={label}
      isActive={pressed === direction}
      disabled={!isOnline}
      onPointerDown={() => setPressed(direction)}
      onPointerUp={() => setPressed(null)}
      onPointerLeave={() => setPressed(null)}
    >
      {icon}
    </PadButton>
  );

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-col items-center gap-1.5">
        {button("up", "Look up", <ChevronUp />)}
        <div className="flex gap-1.5">
          {button("left", "Look left", <ChevronLeft />)}
          <PadButton label="Center head" disabled={!isOnline || !onCenter} onPointerDown={() => onCenter?.()}><LocateFixed /></PadButton>
          {button("right", "Look right", <ChevronRight />)}
        </div>
        {button("down", "Look down", <ChevronDown />)}
      </div>
      <span className="font-mono text-xs text-muted-foreground">
        Neck {headYawDeg ?? "-"}°, {headPitchDeg ?? "-"}°
      </span>
    </div>
  );
}
