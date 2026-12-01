import type { ActionSpec, ParamValue } from "@ctos/contract";

/** Raw form state: text inputs give strings, switches give booleans. */
export type RawFormValues = Record<string, string | boolean | undefined>;

export interface ParsedParams {
  params: Record<string, ParamValue>;
  /** Message per parameter name, empty when the form can be sent. */
  errors: Record<string, string>;
}

/**
 * Turns form values into typed command parameters.
 * Range and enum checks are left to the server (validateCommand), only the type conversion happens here.
 */
export function parseFormValues(action: ActionSpec, raw: RawFormValues): ParsedParams {
  const params: Record<string, ParamValue> = {};
  const errors: Record<string, string> = {};

  for (const spec of action.params) {
    const value = raw[spec.name];
    const isEmpty = value === undefined || value === "";
    if (isEmpty) {
      if (spec.type === "boolean") params[spec.name] = false;
      else if (spec.required) errors[spec.name] = "Required";
      continue;
    }
    if (spec.type === "number") {
      const parsed = Number(value);
      if (Number.isNaN(parsed)) errors[spec.name] = "Must be a number";
      else params[spec.name] = parsed;
    } else if (spec.type === "boolean") {
      params[spec.name] = value === true || value === "true";
    } else {
      params[spec.name] = String(value);
    }
  }
  return { params, errors };
}
