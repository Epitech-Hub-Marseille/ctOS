import type { ActionSpec, Capabilities, ParamValue, Sound } from "@ctos/contract";

/** Panels of the control page that the menu can open. */
export type ToolId = "drive" | "head" | "camera" | "talk" | "people" | "follow" | "identify" | "base" | "readings";

/** What picking an entry does. The page decides how, the menu only says what. */
export type Intent =
  | { type: "order"; action: string; params: Record<string, ParamValue> }
  | { type: "form"; action: ActionSpec }
  | { type: "sound"; soundId: string }
  | { type: "stopSound" }
  | { type: "stopAll" }
  | { type: "centerHead" }
  | { type: "toggleCamera" }
  | { type: "toggleRecognition" }
  | { type: "returnToBase" }
  | { type: "openTool"; tool: ToolId };

export interface MenuEntry {
  id: string;
  label: string;
  description: string;
  intent: Intent;
  /** True when the entry would be refused right now. It stays listed so the operator sees why it is missing. */
  isDisabled: boolean;
}

export interface MenuGroup {
  id: string;
  label: string;
  entries: MenuEntry[];
}

export interface MenuContext {
  capabilities: Capabilities | null;
  sounds: Sound[];
  isOnline: boolean;
  /** False while the robot drives itself home: only the stop is accepted. */
  isControllable: boolean;
  /** The panels this screen has. Left out, all of them. An order whose panel is missing falls back to its form. */
  availableTools?: ToolId[];
}

/** Orders that have a panel of their own: the menu opens the panel instead of a generic form. */
const PANEL_FOR_ORDER: Record<string, ToolId> = { follow_person: "follow", set_autopark: "base" };
/** Orders the quick group already offers as a single entry. */
const ORDERS_IN_QUICK_GROUP = ["return_to_base", "move_head"];

const TOOL_ENTRIES: { tool: ToolId; label: string; description: string; isOffered: (c: Capabilities) => boolean }[] = [
  { tool: "drive", label: "Drive pad", description: "Show the pad that drives the robot.", isOffered: (c) => hasAction(c, "drive", "direct") },
  { tool: "head", label: "Head pad", description: "Show the pad that turns the neck.", isOffered: (c) => hasAction(c, "head", "direct") },
  { tool: "camera", label: "Camera", description: "Zoom and recognition.", isOffered: (c) => c.video !== undefined },
  { tool: "talk", label: "Talk", description: "Speak through the robot.", isOffered: (c) => c.audio !== undefined },
  { tool: "people", label: "Recognised people", description: "Who the robot sees.", isOffered: (c) => c.people !== undefined },
  { tool: "follow", label: "Follow a person", description: "Make the robot follow someone.", isOffered: (c) => hasAction(c, "follow_person", "order") },
  { tool: "identify", label: "Identify people", description: "Ask who is in front of the robot.", isOffered: (c) => hasAction(c, "identify_people", "order") },
  { tool: "base", label: "Charging base", description: "Return to base and auto-park settings.", isOffered: (c) => hasAction(c, "return_to_base", "order") },
  { tool: "readings", label: "Readings", description: "Every value the robot reports.", isOffered: () => true },
];

function hasAction(capabilities: Capabilities, name: string, mode: ActionSpec["mode"]): boolean {
  return capabilities.actions.some((action) => action.name === name && action.mode === mode);
}

function entryForOrder(action: ActionSpec, isDisabled: boolean, availableTools?: ToolId[]): MenuEntry {
  const panel = PANEL_FOR_ORDER[action.name];
  let intent: Intent;
  if (panel && (availableTools?.includes(panel) ?? true)) intent = { type: "openTool", tool: panel };
  else if (action.params.length > 0) intent = { type: "form", action };
  else intent = { type: "order", action: action.name, params: {} };
  return { id: `order:${action.name}`, label: action.label, description: action.description, intent, isDisabled };
}

function quickEntries(capabilities: Capabilities, isOnline: boolean, isBlocked: boolean): MenuEntry[] {
  const entries: MenuEntry[] = [
    { id: "stop", label: "Stop everything", description: "Halts the movement at once.", intent: { type: "stopAll" }, isDisabled: !isOnline },
  ];
  if (hasAction(capabilities, "move_head", "order")) {
    entries.push({ id: "center-head", label: "Center the head", description: "Neck back to the middle.", intent: { type: "centerHead" }, isDisabled: isBlocked });
  }
  if (capabilities.video) {
    entries.push({ id: "camera", label: "Camera on or off", description: "Starts or stops the picture.", intent: { type: "toggleCamera" }, isDisabled: isBlocked });
  }
  if (hasAction(capabilities, "recognition_view", "direct")) {
    entries.push({ id: "recognition", label: "Recognition on or off", description: "Names the people in the picture.", intent: { type: "toggleRecognition" }, isDisabled: isBlocked });
  }
  if (hasAction(capabilities, "return_to_base", "order")) {
    entries.push({ id: "return", label: "Return to base", description: "The robot drives home on its own.", intent: { type: "returnToBase" }, isDisabled: isBlocked });
  }
  if (capabilities.audio) {
    entries.push({ id: "stop-sound", label: "Stop the sound", description: "Ends the sound playing now.", intent: { type: "stopSound" }, isDisabled: !isOnline });
  }
  return entries;
}

/** The groups of the command menu for what this robot can do right now. Empty groups are left out. */
export function buildCommandMenu({ capabilities, sounds, isOnline, isControllable, availableTools }: MenuContext): MenuGroup[] {
  if (!capabilities) return [];
  const isBlocked = !isControllable;
  const orders = capabilities.actions
    .filter((action) => action.mode === "order" && !ORDERS_IN_QUICK_GROUP.includes(action.name))
    .map((action) => entryForOrder(action, isBlocked, availableTools));
  const soundEntries: MenuEntry[] = sounds.map((sound) => ({
    id: `sound:${sound.id}`, label: sound.name, description: "Plays on the robot.", intent: { type: "sound", soundId: sound.id }, isDisabled: isBlocked,
  }));
  const tools: MenuEntry[] = TOOL_ENTRIES.filter((tool) => (availableTools?.includes(tool.tool) ?? true) && tool.isOffered(capabilities)).map((tool) => ({
    id: `tool:${tool.tool}`, label: tool.label, description: tool.description, intent: { type: "openTool", tool: tool.tool }, isDisabled: false,
  }));

  const groups: MenuGroup[] = [
    { id: "quick", label: "Quick actions", entries: quickEntries(capabilities, isOnline, isBlocked) },
    { id: "orders", label: "Orders", entries: orders },
    { id: "sounds", label: "Sounds", entries: soundEntries },
    { id: "tools", label: "Panels", entries: tools },
  ];
  return groups.filter((group) => group.entries.length > 0);
}

/** Entries whose label or description holds every word of the query, in any case. */
export function filterEntries(entries: MenuEntry[], query: string): MenuEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries;
  return entries.filter((entry) => {
    const text = `${entry.label} ${entry.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
