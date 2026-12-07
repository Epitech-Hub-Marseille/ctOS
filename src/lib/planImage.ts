const MAX_BYTES = 2 * 1024 * 1024;
const MAX_SIDE = 2400;
const JPEG_QUALITY = 0.85;

const toBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]!);
    reader.onerror = () => reject(new Error("The file could not be read"));
    reader.readAsDataURL(blob);
  });

/** A PNG or JPEG that fits is kept as it is, anything else the browser can read is redrawn as a JPEG. */
export async function preparePlanImage(file: File): Promise<string> {
  if (file.size <= MAX_BYTES && (file.type === "image/png" || file.type === "image/jpeg")) return toBase64(file);
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!blob || blob.size > MAX_BYTES) throw new Error("This picture is too large, use a smaller one");
  return toBase64(blob);
}
