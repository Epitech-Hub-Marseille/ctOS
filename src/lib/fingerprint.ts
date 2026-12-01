/** "ab12cd34..." to "AB12 CD34 ..." so a person can compare it with the one on the device. */
export function formatFingerprint(hex: string): string {
  return (hex.toUpperCase().match(/.{1,4}/g) ?? []).join(" ");
}
