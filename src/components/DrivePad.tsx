import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";

const SEND_INTERVAL_MS = 100;

interface Props {
  /** The "drive" direct action, used to scale the stick to the device limits. */
  action: ActionSpec;
  onSend: (command: CommandRequest) => void;
}

type Axis = { linear: number; angular: number };
const STOPPED: Axis = { linear: 0, angular: 0 };

function limitOf(action: ActionSpec, name: string): number {
  return action.params.find((p) => p.name === name)?.max ?? 0;
}

/**
 * Press and hold to drive. The held direction is resent every 100 ms and a zero
 * command is sent on release, when the window loses focus and when the pad unmounts.
 * Known limit: if the link drops while a key is held, the device keeps the last
 * command until its own safety timeout, so devices should stop on a missing heartbeat.
 */
export function DrivePad({ action, onSend }: Props) {
  const [axis, setAxis] = useState<Axis>(STOPPED);
  const axisRef = useRef(axis);
  axisRef.current = axis;

  const maxLinear = limitOf(action, "linear");
  const maxAngular = limitOf(action, "angular");

  useEffect(() => {
    if (axis === STOPPED) return;
    const timer = window.setInterval(() => onSend({ action: action.name, params: axisRef.current }), SEND_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [axis, action.name, onSend]);

  useEffect(() => {
    const stopOnBlur = () => release();
    window.addEventListener("blur", stopOnBlur);
    return () => {
      window.removeEventListener("blur", stopOnBlur);
      release();
    };
    // release only reads refs and stable props, re-running on each render would send extra stops
  }, []);

  const hold = (next: Axis) => ({
    onPointerDown: () => setAxis(next),
    onPointerUp: () => release(),
    onPointerLeave: () => release(),
  });
  const release = () => {
    if (axisRef.current === STOPPED) return;
    setAxis(STOPPED);
    onSend({ action: action.name, params: STOPPED });
  };

  return (
    <div className="flex w-fit flex-col items-center gap-1.5">
      <PadButton label="Forward" icon={<ArrowUp />} {...hold({ linear: maxLinear, angular: 0 })} />
      <div className="flex gap-1.5">
        <PadButton label="Turn left" icon={<ArrowLeft />} {...hold({ linear: 0, angular: maxAngular })} />
        <PadButton label="Stop" icon={<Square />} onPointerDown={release} />
        <PadButton label="Turn right" icon={<ArrowRight />} {...hold({ linear: 0, angular: -maxAngular })} />
      </div>
      <PadButton label="Backward" icon={<ArrowDown />} {...hold({ linear: -maxLinear, angular: 0 })} />
      <span className="font-mono text-xs text-muted-foreground">{axis.linear.toFixed(1)} m/s, {axis.angular.toFixed(1)} rad/s</span>
    </div>
  );
}

interface PadButtonProps {
  label: string;
  icon: React.ReactNode;
  onPointerDown: () => void;
  onPointerUp?: () => void;
  onPointerLeave?: () => void;
}

function PadButton({ label, icon, ...handlers }: PadButtonProps) {
  return (
    <Button type="button" variant="secondary" size="icon-lg" className="size-14 touch-none" aria-label={label} {...handlers}>
      {icon}
    </Button>
  );
}
