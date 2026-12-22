import type { ActionSpec, Capabilities, Sound } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { buildCommandMenu, filterEntries } from "./commandMenu";

const action = (name: string, mode: ActionSpec["mode"], params: ActionSpec["params"] = []): ActionSpec => ({
  name, label: name.replace("_", " "), description: `does ${name}`, mode, params,
});

const capabilities: Capabilities = {
  deviceId: "buddy",
  protocol: "buddy",
  actions: [
    action("drive", "direct"),
    action("move_head", "order"),
    action("return_to_base", "order"),
    action("speak", "order", [{ name: "text", type: "string", description: "what to say", required: true }]),
    action("identify_people", "order"),
    action("follow_person", "order", [{ name: "personId", type: "string", description: "who", required: true }]),
  ],
  video: { codec: "h264", width: 640, height: 480, maxFps: 30 },
  audio: { maxClipSeconds: 10 } as Capabilities["audio"],
};
const sounds: Sound[] = [{ id: "s1", name: "Airhorn" } as Sound];
const online = { capabilities, sounds, isOnline: true, isControllable: true };

const entryOf = (context: Parameters<typeof buildCommandMenu>[0], id: string) =>
  buildCommandMenu(context).flatMap((group) => group.entries).find((entry) => entry.id === id);

describe("the command menu", () => {
  it("is empty until the capabilities are known", () => {
    expect(buildCommandMenu({ ...online, capabilities: null })).toEqual([]);
  });

  it("opens a form for an order with parameters and sends one without", () => {
    expect(entryOf(online, "order:speak")?.intent.type).toBe("form");
    expect(entryOf(online, "order:identify_people")?.intent).toEqual({ type: "order", action: "identify_people", params: {} });
  });

  it("opens the panel of an order that has one", () => {
    expect(entryOf(online, "order:follow_person")?.intent).toEqual({ type: "openTool", tool: "follow" });
  });

  it("offers return to base and the head only once, as quick actions", () => {
    const ids = buildCommandMenu(online).flatMap((group) => group.entries.map((entry) => entry.id));
    expect(ids).not.toContain("order:return_to_base");
    expect(ids).not.toContain("order:move_head");
    expect(ids).toContain("return");
    expect(ids).toContain("center-head");
  });

  it("falls back to the form of an order whose panel this screen does not have", () => {
    const phone = { ...online, availableTools: ["drive" as const, "readings" as const] };
    expect(entryOf(phone, "order:follow_person")?.intent.type).toBe("form");
    const ids = buildCommandMenu(phone).flatMap((group) => group.entries.map((entry) => entry.id));
    expect(ids).toContain("tool:drive");
    expect(ids).not.toContain("tool:talk");
  });

  it("lists the sounds and leaves out groups with nothing in them", () => {
    expect(entryOf(online, "sound:s1")?.intent).toEqual({ type: "sound", soundId: "s1" });
    const withoutSounds = buildCommandMenu({ ...online, sounds: [] }).map((group) => group.id);
    expect(withoutSounds).not.toContain("sounds");
  });

  it("only keeps the stop available while the robot drives home", () => {
    const returning = { ...online, isControllable: false };
    expect(entryOf(returning, "stop")?.isDisabled).toBe(false);
    expect(entryOf(returning, "order:speak")?.isDisabled).toBe(true);
  });

  it("disables everything but the panels when the robot is offline", () => {
    const offline = { ...online, isOnline: false, isControllable: false };
    expect(entryOf(offline, "stop")?.isDisabled).toBe(true);
    expect(entryOf(offline, "tool:readings")?.isDisabled).toBe(false);
  });

  it("filters by every word of the query, whatever the case", () => {
    const entries = buildCommandMenu(online).flatMap((group) => group.entries);
    expect(filterEntries(entries, "AIR horn").map((entry) => entry.id)).toEqual(["sound:s1"]);
    expect(filterEntries(entries, "  ")).toHaveLength(entries.length);
    expect(filterEntries(entries, "zzzz")).toEqual([]);
  });
});
