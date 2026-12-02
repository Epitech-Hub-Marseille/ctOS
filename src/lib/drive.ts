export type Direction = "forward" | "backward" | "left" | "right";

export interface DriveAxis {
  linear: number;
  angular: number;
}

export interface DriveLimits {
  linear: number;
  angular: number;
}

/**
 * Keys by physical position (KeyboardEvent.code), so the same four keys under the left hand work on
 * every layout: WASD on QWERTY is ZQSD on AZERTY. The arrows work too.
 */
const DIRECTION_BY_CODE: Record<string, Direction> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "backward",
  ArrowDown: "backward",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};

export const STOP_CODE = "Space";

export const directionForCode = (code: string): Direction | undefined => DIRECTION_BY_CODE[code];

/** Combines the held directions. Opposite ones cancel each other, forward with a turn makes an arc. */
export function axisFor(directions: ReadonlySet<Direction>, limits: DriveLimits): DriveAxis {
  const sign = (positive: Direction, negative: Direction) => Number(directions.has(positive)) - Number(directions.has(negative));
  // "+ 0" turns a negative zero into zero.
  return {
    linear: sign("forward", "backward") * limits.linear + 0,
    angular: sign("left", "right") * limits.angular + 0,
  };
}

export const isMoving = (axis: DriveAxis): boolean => axis.linear !== 0 || axis.angular !== 0;

/** Elements where letters and arrows belong to what the person is typing or choosing, never to the robot. */
const TYPING_SELECTOR = "input, textarea, select, [contenteditable=true], [role=combobox], [role=listbox], [role=menu], [role=dialog]";

export function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as Element | null;
  return typeof element?.closest === "function" && element.closest(TYPING_SELECTOR) !== null;
}
