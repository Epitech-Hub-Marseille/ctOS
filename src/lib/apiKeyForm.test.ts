import { describe, expect, it } from "vitest";
import { parseActions, requestFromForm } from "./apiKeyForm";

const form = { name: " assistant ", scopes: ["devices:read" as const], deviceIds: [], actions: "", expiresInDays: 90 };

describe("API key form", () => {
  it("reads_action_names_separated_by_commas_and_spaces", () => {
    expect(parseActions("speak, set_mood  speak\nmove")).toEqual(["speak", "set_mood", "move"]);
  });

  it("leaves_out_what_is_not_limited", () => {
    expect(requestFromForm(form)).toEqual({ name: "assistant", scopes: ["devices:read"], expiresInDays: 90 });
  });

  it("sends_devices_and_actions_when_they_limit_the_key", () => {
    const request = requestFromForm({ ...form, scopes: ["devices:read", "devices:command"], deviceIds: ["dev-1"], actions: "speak" });
    expect(request).toMatchObject({ deviceIds: ["dev-1"], actions: ["speak"] });
  });

  it("drops_actions_for_a_key_that_cannot_send_commands", () => {
    expect(requestFromForm({ ...form, actions: "speak" })).not.toHaveProperty("actions");
  });
});
