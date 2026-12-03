import { describe, expect, it } from "vitest";
import { isSentInClear, phoneStateOf } from "./phone";

describe("phoneStateOf", () => {
  it("offers_to_hang_up_while_ringing_or_in_a_call", () => {
    expect(phoneStateOf("ringing", "Reception (6002)")).toMatchObject({ canHangUp: true, label: "Ringing: Reception (6002)" });
    expect(phoneStateOf("in call", "6002").canHangUp).toBe(true);
    expect(phoneStateOf("registered", undefined).canHangUp).toBe(false);
  });
  it("shows_why_the_phone_is_not_available", () => {
    expect(phoneStateOf("failed", "wrong password")).toMatchObject({ isFailed: true, label: "Not available: wrong password" });
  });
});

describe("isSentInClear", () => {
  it("warns_on_plain_http_to_another_machine_only", () => {
    expect(isSentInClear("http:", "10.0.0.5")).toBe(true);
    expect(isSentInClear("http:", "localhost")).toBe(false);
    expect(isSentInClear("https:", "ctos.example.org")).toBe(false);
  });
});
