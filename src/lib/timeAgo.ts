const UNITS: Array<[label: string, seconds: number]> = [["d", 86_400], ["h", 3_600], ["min", 60]];

/** "just now", "5 min ago", "3 h ago", "2 d ago". Dates in the future read as "just now". */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.floor((now - Date.parse(iso)) / 1000));
  for (const [label, size] of UNITS) {
    if (seconds >= size) return `${Math.floor(seconds / size)} ${label} ago`;
  }
  return "just now";
}
