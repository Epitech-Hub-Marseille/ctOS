import type { ApiKeyRequest, ApiScope } from "@ctos/contract";

export const SCOPE_LABELS: Record<ApiScope, { label: string; description: string }> = {
  "devices:read": { label: "Read devices", description: "List devices, their abilities and the state of the commands sent" },
  "devices:command": { label: "Send commands", description: "Make a device act: speak, move, change mood. Takes control of it" },
  "devices:announce": { label: "Announce", description: "Have devices say a text aloud" },
  "campus:screens": { label: "Campus screens", description: "Open a screen on the screens and doors of the campus, and draw on it" },
  "devices:screen": { label: "Screen picture", description: "Show or clear a picture on the screen of a device" },
  "sounds:read": { label: "List sounds", description: "Read the list of sound clips" },
  "sounds:play": { label: "Play sounds", description: "Play a clip on a device or stop its sound" },
  "people:read": { label: "Read ctZNOS people", description: "List profiles, with what an account without clearance may know" },
  "alerts:read": { label: "Read alerts", description: "Read the alerts of the console" },
  "devices:listen": { label: "Listen to devices", description: "Hear what is said near a device, as a text transcript" },
  "doors:override": { label: "Override doors", description: "Open and lock doors, where the clearance granted to the key allows it" },
  "map:read": { label: "Read the map", description: "Read the map of the building, where the robots are and what missions they are on" },
  "map:navigate": { label: "Send robots places", description: "Send a robot to a place of the map, say where it stands and help it at a lift. Needs Send commands too" },
  "ai:messages": { label: "Messages", description: "Be written to by signed-in people and answer them, as an assistant. Needs the control shell" },
  "ai:shell": { label: "Control shell", description: "Use the shell of an AI: its commands run with the other scopes of the key, and its camera pictures are kept for the visual shell" },
};

export interface ApiKeyForm {
  name: string;
  scopes: ApiScope[];
  /** Empty means every device. */
  deviceIds: string[];
  /** Action names separated by commas or spaces. Empty means every action. */
  actions: string;
  expiresInDays: number;
}

/** Action names written by hand, without blanks and doubles. */
export function parseActions(text: string): string[] {
  return [...new Set(text.split(/[\s,]+/).filter(Boolean))];
}

export function requestFromForm(form: ApiKeyForm): ApiKeyRequest {
  const actions = parseActions(form.actions);
  return {
    name: form.name.trim(),
    scopes: form.scopes,
    ...(form.deviceIds.length ? { deviceIds: form.deviceIds } : {}),
    // Actions only limit devices:command, so they are not sent for a key without it.
    ...(actions.length && form.scopes.includes("devices:command") ? { actions } : {}),
    expiresInDays: form.expiresInDays,
  };
}
