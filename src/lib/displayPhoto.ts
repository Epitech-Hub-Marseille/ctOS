/** The server keeps a display picture below this many base64 characters, as the card of a robot does. */
const MAX_PHOTO_CHARS = 40_000;
const SIDES = [256, 192, 128];
const QUALITIES = [0.85, 0.7, 0.55, 0.4];
const BASE64_PREFIX = "data:image/jpeg;base64,";

/** The largest centered square of a picture, so a wide photo is cut and not squeezed. */
export function centeredSquare(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side };
}

/**
 * A picture chosen by the person, as the small square JPEG the server accepts. It is made smaller
 * and less sharp until it fits, a face on a card does not need more.
 */
export async function displayPhotoFromFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This file is not a picture the browser can read");
  });
  const { x, y, side } = centeredSquare(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  for (const size of SIDES) {
    canvas.width = size;
    canvas.height = size;
    canvas.getContext("2d")?.drawImage(bitmap, x, y, side, side, 0, 0, size, size);
    for (const quality of QUALITIES) {
      const data = canvas.toDataURL("image/jpeg", quality).slice(BASE64_PREFIX.length);
      if (data.length <= MAX_PHOTO_CHARS) {
        bitmap.close();
        return data;
      }
    }
  }
  bitmap.close();
  throw new Error("This picture is too detailed to shrink enough, try another one");
}
