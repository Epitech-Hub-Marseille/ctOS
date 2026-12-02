import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Square } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useDriveKeys } from "@/hooks/useDriveKeys";
import { axisFor, isMoving, type Direction, type DriveAxis } from "@/lib/drive";
import { cn } from "@/lib/utils";

const SEND_INTERVAL_MS = 100;
const STOPPED: DriveAxis = { linear: 0, angular: 0 };

interface Props {
  /** The "drive" direct action, used to scale the stick to the device limits. */
  action: ActionSpec;
  isOnline: boolean;
  onSend: (command: CommandRequest) => void;
}

function limitOf(action: ActionSpec, name: string): number {
  return action.params.find((p) => p.name === name)?.max ?? 0;
}

/**
 * Press and hold to drive, with the buttons or the keyboard. The movement is resent every 100 ms and a
 * stop is sent when it ends, including when the pad leaves the page.
 * Known limit: if the link drops while a key is held, the device keeps the last command until its own
 * safety timeout, so devices should stop on a missing heartbeat.
 */
export function DrivePad({ action, isOnline, onSend }: Props) {
  const [useKeyboard, setUseKeyboard] = useState(true);
  const [pressed, setPressed] = useState<Direction | null>(null);
  const keys = useDriveKeys(isOnline && useKeyboard);

  const directions = new Set(keys.held);
  if (pressed) directions.add(pressed);
  const axis = axisFor(directions, { linear: limitOf(action, "linear"), angular: limitOf(action, "angular") });
  const axisRef = useRef(axis);
  axisRef.current = axis;
  const isDriving = isOnline && isMoving(axis);

  useEffect(() => {
    if (!isDriving) return;
    const send = (params: DriveAxis) => onSend({ action: action.name, params: { ...params } });
    send(axisRef.current);
    const timer = window.setInterval(() => send(axisRef.current), SEND_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      send(STOPPED);
    };
  }, [isDriving, action.name, onSend]);

  useEffect(() => {
    const release = () => setPressed(null);
    window.addEventListener("blur", release);
    return () => window.removeEventListener("blur", release);
  }, []);

  const stop = () => {
    setPressed(null);
    keys.releaseAll();
    onSend({ action: action.name, params: { ...STOPPED } });
  };

  const button = (direction: Direction, label: string, icon: ReactNode) => (
    <PadButton
      label={label}
      isActive={directions.has(direction)}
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
        {button("forward", "Forward", <ArrowUp />)}
        <div className="flex gap-1.5">
          {button("left", "Turn left", <ArrowLeft />)}
          <PadButton label="Stop" disabled={!isOnline} onPointerDown={stop}><Square /></PadButton>
          {button("right", "Turn right", <ArrowRight />)}
        </div>
        {button("backward", "Backward", <ArrowDown />)}
      </div>
      <span className="font-mono text-xs text-muted-foreground">{axis.linear.toFixed(1)} m/s, {axis.angular.toFixed(1)} rad/s</span>
      <div className="flex items-center gap-2">
        <Switch id="keyboard-control" checked={useKeyboard} onCheckedChange={setUseKeyboard} />
        <Label htmlFor="keyboard-control">Keyboard control</Label>
      </div>
      <p className="max-w-56 text-center text-xs text-muted-foreground">Hold W A S D (Z Q S D on AZERTY) or the arrows. Space stops. Ignored while typing.</p>
    </div>
  );
}

interface PadButtonProps {
  label: string;
  children: ReactNode;
  isActive?: boolean;
  disabled: boolean;
  onPointerDown: () => void;
  onPointerUp?: () => void;
  onPointerLeave?: () => void;
}

function PadButton({ label, isActive = false, ...props }: PadButtonProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon-lg"
      className={cn("size-14 touch-none", isActive && "bg-primary text-primary-foreground hover:bg-primary")}
      aria-label={label}
      aria-pressed={isActive}
      {...props}
    />
  );
}
