export type HeadDirection = "up" | "down" | "left" | "right";

/** Speeds of the "head" direct action, in degrees a second. Positive looks right and up. */
export interface HeadAxis {
  yawSpeed: number;
  pitchSpeed: number;
}

export interface HeadLimits {
  yawSpeed: number;
  pitchSpeed: number;
}

/** Combines the held directions, opposite ones cancel each other. */
export function headAxisFor(directions: ReadonlySet<HeadDirection>, limits: HeadLimits): HeadAxis {
  const sign = (positive: HeadDirection, negative: HeadDirection) => Number(directions.has(positive)) - Number(directions.has(negative));
  // "+ 0" turns a negative zero into zero.
  return {
    yawSpeed: sign("right", "left") * limits.yawSpeed + 0,
    pitchSpeed: sign("up", "down") * limits.pitchSpeed + 0,
  };
}

export const isHeadMoving = (axis: HeadAxis): boolean => axis.yawSpeed !== 0 || axis.pitchSpeed !== 0;

const HEAD_DIRECTION_BY_CODE: Record<string, HeadDirection> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

export const headDirectionForCode = (code: string): HeadDirection | undefined => HEAD_DIRECTION_BY_CODE[code];
