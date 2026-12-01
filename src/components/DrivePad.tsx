import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { Group, Stack, Text } from "@mantine/core";
import { IconArrowDown, IconArrowLeft, IconArrowRight, IconArrowUp, IconPlayerStop } from "@tabler/icons-react";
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
    <Stack gap={6} align="center" w="fit-content">
      <PadButton label="Forward" icon={<IconArrowUp />} {...hold({ linear: maxLinear, angular: 0 })} />
      <Group gap={6}>
        <PadButton label="Turn left" icon={<IconArrowLeft />} {...hold({ linear: 0, angular: maxAngular })} />
        <PadButton label="Stop" icon={<IconPlayerStop />} onPointerDown={release} />
        <PadButton label="Turn right" icon={<IconArrowRight />} {...hold({ linear: 0, angular: -maxAngular })} />
      </Group>
      <PadButton label="Backward" icon={<IconArrowDown />} {...hold({ linear: -maxLinear, angular: 0 })} />
      <Text size="xs" c="dimmed" ff="monospace">
        {axis.linear.toFixed(1)} m/s, {axis.angular.toFixed(1)} rad/s
      </Text>
    </Stack>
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
    <button
      type="button"
      aria-label={label}
      className="ctos-panel"
      style={{ width: 56, height: 56, color: "var(--ctos-cyan)", cursor: "pointer", touchAction: "none" }}
      {...handlers}
    >
      {icon}
    </button>
  );
}
