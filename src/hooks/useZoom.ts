import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { useEffect, useRef, useState } from "react";
import { isTypingTarget } from "@/lib/drive";
import { stepZoom, zoomDirectionOf } from "@/lib/zoom";

const INDICATOR_MS = 1500;
/** While held, one hundredth every 20 ms at best: crossing the range from 1x to 4x takes six seconds or a little more. */
const HOLD_TICK_MS = 20;
/** The picture on screen follows every tick, the device is told as often as other direct controls. */
const SEND_INTERVAL_MS = 100;

/**
 * The zoom as the operator is setting it, from presets, held buttons or held + and - keys. The device
 * reports its level only now and then, so what was just asked is shown until the next report that differs.
 */
export function useZoom(action: ActionSpec | undefined, reported: number | string | undefined, isEnabled: boolean, onSend: (command: CommandRequest) => void) {
  const [asked, setAsked] = useState<number | null>(null);
  const [isChanging, setIsChanging] = useState(false);
  const maximum = action?.params.find((p) => p.name === "level")?.max ?? 1;
  const level = asked ?? Number(reported ?? 1);

  // Read by the timer, which outlives the render that started it.
  const latest = useRef({ level, action, onSend, isEnabled });
  latest.current = { ...latest.current, action, onSend, isEnabled };
  const holdTimer = useRef<number | undefined>(undefined);
  const hideTimer = useRef<number | undefined>(undefined);
  const lastSent = useRef({ level: 1, at: 0 });
  if (holdTimer.current === undefined) latest.current.level = level;

  const send = (next: number) => {
    const { action, onSend } = latest.current;
    lastSent.current = { level: next, at: Date.now() };
    if (action) onSend({ action: action.name, params: { level: next } });
  };
  const show = (next: number) => {
    latest.current.level = next;
    setAsked(next);
    setIsChanging(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setIsChanging(false), INDICATOR_MS);
  };
  const set = (next: number) => {
    show(next);
    send(next);
  };

  const release = () => {
    if (holdTimer.current === undefined) return;
    window.clearInterval(holdTimer.current);
    holdTimer.current = undefined;
    if (lastSent.current.level !== latest.current.level) send(latest.current.level);
  };
  const hold = (direction: 1 | -1) => {
    release();
    if (!latest.current.action || !latest.current.isEnabled) return;
    const tick = () => {
      const next = stepZoom(latest.current.level, direction, maximum);
      if (!latest.current.isEnabled || next === latest.current.level) return release();
      show(next);
      if (Date.now() - lastSent.current.at >= SEND_INTERVAL_MS) send(next);
    };
    holdTimer.current = window.setInterval(tick, HOLD_TICK_MS);
    tick(); // a short press still moves by one
  };
  const controls = useRef({ hold, release });
  controls.current = { hold, release };

  useEffect(() => setAsked(null), [reported]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = zoomDirectionOf(event.key);
      if (!direction || event.repeat || event.ctrlKey || event.altKey || event.metaKey || isTypingTarget(event.target)) return;
      event.preventDefault();
      controls.current.hold(direction);
    };
    // Any release ends it: after letting go of Shift first, the same key reports another character.
    const stop = () => controls.current.release();
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", stop, true);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", stop, true);
      window.removeEventListener("blur", stop);
      stop();
      window.clearTimeout(hideTimer.current);
    };
  }, []);

  return { level, maximum, isChanging, set, hold, release };
}
