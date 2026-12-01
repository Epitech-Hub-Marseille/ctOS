import { describe, expect, it } from "vitest";
import type { ActionSpec } from "@ctos/contract";
import { parseFormValues } from "./commandParams";

const action: ActionSpec = {
  name: "move_to",
  label: "Move to",
  description: "",
  mode: "order",
  params: [
    { name: "forwardM", type: "number", required: true, description: "" },
    { name: "turnDeg", type: "number", required: false, description: "" },
    { name: "fast", type: "boolean", required: false, description: "" },
  ],
};

describe("parseFormValues", () => {
  it("converts_numeric_text_to_numbers", () => {
    const { params, errors } = parseFormValues(action, { forwardM: "1.5", turnDeg: "90" });
    expect(params).toMatchObject({ forwardM: 1.5, turnDeg: 90 });
    expect(errors).toEqual({});
  });

  it("flags_missing_required_parameter", () => {
    expect(parseFormValues(action, {}).errors).toHaveProperty("forwardM");
  });

  it("skips_empty_optional_parameter", () => {
    expect(parseFormValues(action, { forwardM: "1" }).params).not.toHaveProperty("turnDeg");
  });

  it("flags_text_in_numeric_field", () => {
    expect(parseFormValues(action, { forwardM: "abc" }).errors.forwardM).toBe("Must be a number");
  });

  it("defaults_unset_boolean_to_false", () => {
    expect(parseFormValues(action, { forwardM: "1" }).params.fast).toBe(false);
  });
});
