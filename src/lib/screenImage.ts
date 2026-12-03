/** Longest side of a picture sent to a robot screen. */
export const MAX_IMAGE_SIDE = 800;
const QUALITY_STEPS = [0.85, 0.7, 0.55, 0.4];
const DATA_URL_PREFIX = "data:image/jpeg;base64,";
const BYTES_PER_BASE64_CHARACTER = 3 / 4;

/** Size of a picture scaled down, never up, so that neither side exceeds the limit. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Turns any picture the browser can read into a base64 JPEG no larger than maxBytes. */
export async function prepareScreenImage(file: Blob, maxBytes: number): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This file is not a picture the browser can read");
  });
  const size = fitWithin(bitmap.width, bitmap.height, MAX_IMAGE_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#000"; // JPEG has no transparency, the robot window is black
  context.fillRect(0, 0, size.width, size.height);
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  for (const quality of QUALITY_STEPS) {
    const data = canvas.toDataURL("image/jpeg", quality).slice(DATA_URL_PREFIX.length);
    if (data.length * BYTES_PER_BASE64_CHARACTER <= maxBytes) return data;
  }
  throw new Error("The picture is still too large after compressing, use a simpler one");
}

export const toDataUrl = (base64: string) => DATA_URL_PREFIX + base64;
