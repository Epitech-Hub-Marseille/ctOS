import { useEffect, useRef } from "react";
import { isTypingTarget } from "@/lib/drive";

/**
 * Single key shortcuts, by physical position, or by the character typed for keys like "+" that sit in
 * different places from one layout to another. Ignored while typing, in dialogs, with modifiers and on
 * key repeat, so holding a key never fires an order twice, unless it is listed as repeatable.
 */
export function useShortcuts(shortcuts: Record<string, () => void>, repeatable: readonly string[] = []): void {
  const latest = useRef({ shortcuts, repeatable });
  latest.current = { shortcuts, repeatable };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || isTypingTarget(event.target)) return;
      const { shortcuts, repeatable } = latest.current;
      const name = shortcuts[event.code] ? event.code : event.key;
      const run = shortcuts[name];
      if (!run || (event.repeat && !repeatable.includes(name))) return;
      event.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}
