import type { Person } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { toggleTie } from "./tie";

const ada: Person = { id: "a", name: "Ada", email: "ada@x.org", role: "normal", status: "profile", createdBy: "x", createdAt: "", deviceIds: [], departments: ["Hub"], departmentIds: ["d1"], projects: [], systems: [], details: [], links: [] };

describe("toggleTie", () => {
  it("adds_a_missing_tie_and_removes_an_existing_one_whatever_its_case", () => {
    expect(toggleTie(ada, "project", "ctOS").projects).toEqual(["ctOS"]);
    expect(toggleTie(ada, "department", "d1").departmentIds).toEqual([]);
  });
});
