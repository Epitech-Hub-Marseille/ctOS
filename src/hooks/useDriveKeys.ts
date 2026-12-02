import { useEffect, useState } from "react";
import { directionForCode, isTypingTarget, STOP_CODE, type Direction } from "@/lib/drive";

const NONE: ReadonlySet<Direction> = new Set();

/**
 * The directions currently held on the keyboard. A robot moves on the other side, so everything that
 * could lose a key release lets go of all keys: the window losing focus, the page being hidden, a
 * shortcut with Ctrl, Alt or Meta, or the focus moving into a field. Space stops.
 */
export function useDriveKeys(isEnabled: boolean): { held: ReadonlySet<Direction>; releaseAll: () => void } {
  const [held, setHeld] = useState(NONE);
  const releaseAll = () => setHeld((current) => (current.size === 0 ? current : NONE));

  useEffect(() => {
    if (!isEnabled) return;
    const change = (direction: Direction, isDown: boolean) =>
      setHeld((current) => {
        if (current.has(direction) === isDown) return current;
        const next = new Set(current);
        if (isDown) next.add(direction);
        else next.delete(direction);
        return next;
      });

    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return releaseAll();
      if (isTypingTarget(event.target)) return;
      const direction = directionForCode(event.code);
      if (!direction && event.code !== STOP_CODE) return;
      // Taken before the page sees it, otherwise arrows would scroll or switch tabs and Space would press a button.
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (direction) change(direction, event.type === "keydown");
      else releaseAll();
    };
    const onFocus = (event: FocusEvent) => {
      if (isTypingTarget(event.target)) releaseAll();
    };

    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    window.addEventListener("focusin", onFocus);
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", releaseAll);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      window.removeEventListener("focusin", onFocus);
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", releaseAll);
      releaseAll();
    };
  }, [isEnabled]);

  return { held, releaseAll };
}
