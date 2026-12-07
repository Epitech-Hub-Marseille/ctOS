import type { ActionSpec, CommandRequest } from "@ctos/contract";
import { useEffect, useRef, useState } from "react";
import { stepZoom } from "@/lib/zoom";

const INDICATOR_MS = 1500;
/** A held key repeats about 30 times a second, which would cross the whole range in half a second. */
const MIN_STEP_INTERVAL_MS = 120;

/**
 * The zoom as the operator is setting it. The device reports its level only now and then, so what was
 * just asked is shown until the next report that differs.
 */
export function useZoom(action: ActionSpec | undefined, reported: number | string | undefined, onSend: (command: CommandRequest) => void) {
  const [asked, setAsked] = useState<number | null>(null);
  const [isChanging, setIsChanging] = useState(false);
  const lastStepAt = useRef(0);
  const hideTimer = useRef<number | undefined>(undefined);
  const maximum = action?.params.find((p) => p.name === "level")?.max ?? 1;
  const level = asked ?? Number(reported ?? 1);

  useEffect(() => setAsked(null), [reported]);
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  const set = (next: number) => {
    if (!action) return;
    setAsked(next);
    setIsChanging(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setIsChanging(false), INDICATOR_MS);
    onSend({ action: action.name, params: { level: next } });
  };
  const step = (direction: 1 | -1) => {
    if (Date.now() - lastStepAt.current < MIN_STEP_INTERVAL_MS) return;
    lastStepAt.current = Date.now();
    set(stepZoom(level, direction, maximum));
  };

  return { level, maximum, isChanging, set, step };
}
