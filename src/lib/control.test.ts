import type { Device } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { canRelease } from "./control";

const held = { controller: { username: "ada", displayName: "Ada" } } as Device;

describe("canRelease", () => {
  it("allows_the_holder_and_an_admin", () => {
    expect(canRelease(held, { username: "ada", role: "operator" })).toBe(true);
    expect(canRelease(held, { username: "bob", role: "admin" })).toBe(true);
    expect(canRelease(held, { username: "bob", role: "operator" })).toBe(false);
  });
  it("offers_nothing_while_nobody_is_in_control", () => {
    expect(canRelease({} as Device, { username: "ada", role: "admin" })).toBe(false);
  });
});
