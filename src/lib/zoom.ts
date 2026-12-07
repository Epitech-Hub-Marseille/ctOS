export const ZOOM_STEP = 0.1;
const MIN_ZOOM = 1;

/** One tenth in or out, staying between the whole picture and the device's maximum. */
export function stepZoom(level: number, direction: 1 | -1, maximum: number): number {
  // Rounded: adding 0.1 over and over drifts to values like 1.3000000000000003.
  const next = Math.round((level + direction * ZOOM_STEP) * 100) / 100;
  return Math.min(maximum, Math.max(MIN_ZOOM, next));
}

/** The direction a typed character zooms in, if it does. "=" is the "+" key without Shift. */
export function zoomDirectionOf(key: string): 1 | -1 | undefined {
  if (key === "+" || key === "=") return 1;
  return key === "-" ? -1 : undefined;
}
