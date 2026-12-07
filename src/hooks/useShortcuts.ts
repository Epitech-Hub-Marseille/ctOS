import { useEffect, useRef } from "react";
import { isTypingTarget } from "@/lib/drive";

/**
 * Single key shortcuts, by physical position. Ignored while typing, in dialogs, with modifiers and on
 * key repeat, so holding a key never fires an order twice.
 */
export function useShortcuts(shortcuts: Record<string, () => void>): void {
  const latest = useRef(shortcuts);
  latest.current = shortcuts;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || isTypingTarget(event.target)) return;
      const run = latest.current[event.code];
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
