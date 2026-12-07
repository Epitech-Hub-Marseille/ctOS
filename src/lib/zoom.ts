export const ZOOM_STEP = 0.25;
const MIN_ZOOM = 1;

/** One step in or out, staying between the whole picture and the device's maximum. */
export function stepZoom(level: number, direction: 1 | -1, maximum: number): number {
  // Counted in whole steps, so a level that is between two lands on the next one.
  const steps = level / ZOOM_STEP;
  const next = direction === 1 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1;
  return Math.min(maximum, Math.max(MIN_ZOOM, next * ZOOM_STEP));
}
