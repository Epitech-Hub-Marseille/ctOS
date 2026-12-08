import type { ApiClient } from "@/api/client";

/**
 * Opens the page that shows what an AI sees in a new tab. The tab is opened by the click itself,
 * a tab opened after the answer of the server arrives is often blocked, and then pointed at the ticket.
 */
export async function openAiView(client: Pick<ApiClient, "openAiView">, aiId: string, mode: "human" | "humanified"): Promise<void> {
  const tab = window.open("about:blank", "_blank");
  try {
    const { url } = await client.openAiView(aiId, mode);
    if (!tab) throw new Error("The browser blocked the new tab, allow pop-ups for the console");
    tab.opener = null; // the page carries a view token, nothing else should reach it
    tab.location.href = url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

/** "just now", "42 s ago", "5 min ago", for the time an AI last acted. */
export function describeAge(iso: string | undefined, now: number): string {
  if (!iso) return "never";
  const age = Math.max(0, now - Date.parse(iso));
  if (age < 5 * SECOND_MS) return "just now";
  if (age < MINUTE_MS) return `${Math.floor(age / SECOND_MS)} s ago`;
  if (age < HOUR_MS) return `${Math.floor(age / MINUTE_MS)} min ago`;
  return `${Math.floor(age / HOUR_MS)} h ago`;
}
