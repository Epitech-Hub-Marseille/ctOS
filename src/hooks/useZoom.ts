import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { useEffect, useRef, useState } from "react";
import { isTypingTarget } from "@/lib/drive";
import { stepZoom, zoomDirectionOf } from "@/lib/zoom";

const INDICATOR_MS = 1500;
/** While held, one tenth this often: the whole range from 1x to 4x takes three seconds. */
const HOLD_TICK_MS = 100;
/** How long a press has to last before it repeats, so that a tap moves by one tenth only. */
const HOLD_DELAY_MS = 250;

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
  if (holdTimer.current === undefined) latest.current.level = level;

  const show = (next: number) => {
    latest.current.level = next;
    setAsked(next);
    setIsChanging(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setIsChanging(false), INDICATOR_MS);
  };
  const set = (next: number) => {
    show(next);
    const { action, onSend } = latest.current;
    if (action) onSend({ action: action.name, params: { level: next } });
  };

  const release = () => {
    window.clearTimeout(holdTimer.current);
    holdTimer.current = undefined;
  };
  const hold = (direction: 1 | -1) => {
    release();
    if (!latest.current.action) return;
    const tick = (delay: number) => {
      const next = stepZoom(latest.current.level, direction, maximum);
      if (!latest.current.isEnabled || next === latest.current.level) return release();
      holdTimer.current = window.setTimeout(() => tick(HOLD_TICK_MS), delay);
      set(next);
    };
    tick(HOLD_DELAY_MS);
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
