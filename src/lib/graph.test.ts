import type { OrgUnit, Person } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { buildGraph, layoutGraph, neighbourhood, zoneBoxes } from "./graph";

const person = (id: string, extra: Partial<Person>): Person => ({
  id, name: id, role: "normal", status: "profile", createdBy: "a", createdAt: "", deviceIds: [], departments: [], projects: [], systems: [], details: [], ...extra,
});
const people = [
  person("ada", { departments: ["Hub"], projects: ["ctOS"], deviceIds: ["dev-1"] }),
  person("bob", { departments: ["hub"], systems: ["Door"] }),
];
const devices = [{ id: "dev-1", name: "Buddy", model: "Buddy", protocol: "buddy.v1", status: "online" as const, batteryPercent: 1, lastSeen: "" }];

describe("buildGraph", () => {
  it("makes_one_node_of_a_shared_department_whatever_its_case", () => {
    const graph = buildGraph(people, devices);
    expect(graph.nodes.filter((node) => node.kind === "department")).toHaveLength(1);
    expect(neighbourhood(graph, "department:hub")).toEqual(new Set(["department:hub", "person:ada", "person:bob"]));
  });
  it("ties_a_person_to_the_robots_that_know_their_face", () => {
    expect(buildGraph(people, devices).nodes).toContainEqual({ id: "robot:dev-1", kind: "robot", label: "Buddy" });
  });
  it("leaves_out_hidden_kinds_and_their_links", () => {
    const graph = buildGraph(people, devices, new Set(["department"]));
    expect(graph.links.some((link) => link.target.startsWith("department:"))).toBe(false);
  });
});

describe("layoutGraph", () => {
  it("places_every_node_apart_and_always_the_same_way", () => {
    const graph = buildGraph(people, devices);
    const first = layoutGraph(graph);
    expect(first.size).toBe(graph.nodes.length);
    expect(new Set([...first.values()].map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`)).size).toBe(graph.nodes.length);
    expect(layoutGraph(graph)).toEqual(first);
  });
});

describe("zones", () => {
  const units: OrgUnit[] = [
    { id: "south", kind: "region", name: "South" },
    { id: "mrs", kind: "site", name: "Marseille", parentId: "south" },
    { id: "nce", kind: "site", name: "Nice", parentId: "south" },
    { id: "d1", kind: "department", name: "Hub", parentId: "mrs" },
    { id: "d2", kind: "department", name: "Lab", parentId: "nce" },
  ];
  const graph = buildGraph([person("ada", { departments: ["hub"] }), person("bob", { departments: ["Lab"] })], [], new Set(), units);
  const boxes = zoneBoxes(graph, layoutGraph(graph));
  const box = (id: string) => boxes.find((candidate) => candidate.zone.id === id)!;

  it("keeps_two_sites_apart_inside_their_region", () => {
    const [left, right] = [box("mrs"), box("nce")].sort((a, b) => a.x - b.x);
    expect(left!.x + left!.width).toBeLessThan(right!.x);
    expect(box("south").x).toBeLessThan(left!.x);
    expect(box("south").x + box("south").width).toBeGreaterThan(right!.x + right!.width);
  });
  it("puts_a_person_in_the_site_of_their_department", () => {
    expect(graph.nodes.find((node) => node.id === "person:ada")!.zone).toBe("mrs");
  });
});
