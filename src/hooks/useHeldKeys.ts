import { useEffect, useState } from "react";
import { isTypingTarget, STOP_CODE } from "@/lib/drive";

/**
 * The directions currently held on the keyboard, for the keys directionFor knows. A robot moves on the
 * other side, so everything that could lose a key release lets go of all keys: the window losing focus,
 * the page being hidden, a shortcut with Ctrl, Alt or Meta, or the focus moving into a field or a
 * dialog. Space lets go too.
 *
 * @param directionFor must be stable, a function defined outside the component
 */
export function useHeldKeys<Direction>(
  isEnabled: boolean,
  directionFor: (code: string) => Direction | undefined,
): { held: ReadonlySet<Direction>; releaseAll: () => void } {
  const [held, setHeld] = useState<ReadonlySet<Direction>>(new Set<Direction>());
  const releaseAll = () => setHeld((current) => (current.size === 0 ? current : new Set<Direction>()));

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
      const direction = directionFor(event.code);
      if (direction === undefined && event.code !== STOP_CODE) return;
      // Taken before the page sees it, otherwise arrows would scroll and Space would press a button.
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (direction !== undefined) change(direction, event.type === "keydown");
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
  }, [isEnabled, directionFor]);

  return { held, releaseAll };
}
