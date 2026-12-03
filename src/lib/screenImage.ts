import type { ScreenSpec } from "@ctos/contract";

/** Longest side of a picture sent to a robot screen. */
export const MAX_IMAGE_SIDE = 800;
const QUALITY_STEPS = [0.85, 0.7, 0.55, 0.4];
const DATA_URL_PREFIX = "data:image/jpeg;base64,";
const GIF_DATA_URL_PREFIX = "data:image/gif;base64,";
const GIF_BASE64_START = "R0lGOD"; // base64 of "GIF8"
/** The longest side a robot screen accepts. */
const MAX_ANIMATION_SIDE = 2048;
const BYTES_PER_BASE64_CHARACTER = 3 / 4;

/** Size of a picture scaled down, never up, so that neither side exceeds the limit. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Whether a file goes to the robot as it is, so that it stays animated. */
export function isSentAsAnimation(file: { type: string }, screen: ScreenSpec): boolean {
  return file.type === "image/gif" && screen.maxAnimationBytes !== undefined;
}

/** The base64 of a GIF, unchanged: drawing it on a canvas would keep the first frame only. */
async function readAnimation(file: Blob, maxBytes: number): Promise<string> {
  if (file.size > maxBytes) {
    throw new Error(`The GIF is ${Math.ceil(file.size / 1024)} KB, this robot takes ${Math.floor(maxBytes / 1024)} KB`);
  }
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This file is not a picture the browser can read");
  });
  const side = Math.max(bitmap.width, bitmap.height);
  bitmap.close();
  if (side > MAX_ANIMATION_SIDE) throw new Error(`The GIF is ${side} pixels wide or high, the limit is ${MAX_ANIMATION_SIDE}`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
}

/** What to upload for a chosen file: a GIF as it is, anything else as a small JPEG. */
export async function prepareScreenImage(file: Blob, screen: ScreenSpec): Promise<string> {
  return isSentAsAnimation(file, screen) ? readAnimation(file, screen.maxAnimationBytes!) : toSmallJpeg(file, screen.maxImageBytes);
}

/** Turns any picture the browser can read into a base64 JPEG no larger than maxBytes. */
async function toSmallJpeg(file: Blob, maxBytes: number): Promise<string> {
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

export const toDataUrl = (base64: string) =>
  (base64.startsWith(GIF_BASE64_START) ? GIF_DATA_URL_PREFIX : DATA_URL_PREFIX) + base64;
