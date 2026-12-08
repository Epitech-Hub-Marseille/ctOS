import type { Person } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { cardPlace, cardRows, cardScale, cardSize, surnameFirst, unregisteredRows } from "./profilerCard";

const person = {
  id: "p1", name: "Liam Colle", role: "admin", title: "Hub Director", departments: ["EDU Marseille"],
  clearances: [{ kind: "Access", site: "Marseille", code: "DIR", name: "Directeur", color: "#e03", rank: 3 }],
  links: [], departmentIds: [], projects: [], systems: [], details: [], status: "enrolled", createdBy: "x", createdAt: "", deviceIds: [],
} as unknown as Person;

describe("profiler card", () => {
  it("writes the surname first", () => {
    expect(surnameFirst("Ada Martin")).toBe("Martin, Ada");
    expect(surnameFirst("Madonna")).toBe("Madonna");
  });

  it("lists name, title, role, departments and colored clearances", () => {
    const rows = cardRows(person);
    expect(rows.map((row) => row.text)).toEqual(["Colle, Liam", "Hub Director", "Role: admin", "EDU Marseille", "DIR Directeur · Marseille"]);
    expect(rows[4].markColor).toBe("#e03");
  });

  it("shows nothing but Restricted for a restricted person", () => {
    const rows = cardRows({ ...person, restricted: true, name: "Restricted", title: undefined });
    expect(rows.map((row) => row.text)).toEqual(["Restricted, Restricted", "RESTRICTED"]);
  });

  it("says the profile is not registered for an unknown face", () => {
    expect(unregisteredRows().map((row) => row.text)).toEqual(["Profile not registered in ctZNOS", "FACIAL RECOGNITION FAILED"]);
  });

  it("sizes the card after the face, within what stays readable", () => {
    expect([0.02, 0.12, 0.8].map(cardScale)).toEqual([0.38, 0.48, 0.6]);
  });

  it("puts the card under the face, or above it when the picture ends", () => {
    const size = cardSize(cardRows(person));
    const card = { width: size.width * 960, height: size.height * 960 };
    const picture = { width: 1280, height: 960 };
    expect(cardPlace({ left: 100, top: 100, bottom: 200 }, card, picture).top).toBeGreaterThan(200);
    expect(cardPlace({ left: 100, top: 800, bottom: 900 }, card, picture).top).toBeLessThan(800);
  });

  it("keeps the card inside the picture sideways", () => {
    const card = { width: 0.668 * 960, height: 400 };
    expect(cardPlace({ left: 1200, top: 0, bottom: 50 }, card, { width: 1280, height: 960 }).left).toBe(1280 - card.width);
  });
});
