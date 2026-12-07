import type { Person } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { searchProfiles } from "./profileSearch";

const person = (name: string, extra: Partial<Person> = {}): Person => ({
  id: name, name, role: "normal", status: "profile", createdBy: "a", createdAt: "", deviceIds: [], departments: [], departmentIds: [], projects: [], systems: [], details: [], links: [], ...extra,
});
const people = [person("Noah", { departments: ["Hub", "Robotics"] }), person("Ada", { systems: ["Door control"] }), person("Dora")];
const names = (query: string) => searchProfiles(people, query).map((found) => found.name);

describe("searchProfiles", () => {
  it("finds_by_any_field_without_loose_letter_matches", () => {
    expect(names("door")).toEqual(["Ada"]);
  });
  it("needs_every_word", () => {
    expect(names("hub robot")).toEqual(["Noah"]);
    expect(names("hub door")).toEqual([]);
  });
  it("puts_name_matches_first", () => {
    expect(names("do")).toEqual(["Dora", "Ada"]);
  });
});
