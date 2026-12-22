import type { OrgUnit, Person } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { buildGraph, LABEL_HEIGHT, labelWidth, layoutGraph, neighbourhood, zoneBoxes, type NodeKind } from "./graph";

const person = (id: string, extra: Partial<Person>): Person => ({
  id, name: id, role: "normal", status: "profile", createdBy: "a", createdAt: "", deviceIds: [], departments: [], departmentIds: [], projects: [], systems: [], details: [], links: [], ...extra,
});
const units: OrgUnit[] = [{ id: "d1", kind: "department", name: "Hub" }];
const people = [
  person("ada", { departmentIds: ["d1"], projects: ["ctOS"], deviceIds: ["dev-1"] }),
  person("bob", { departmentIds: ["d1"], systems: ["Door"] }),
];
const devices = [{ id: "dev-1", name: "Buddy", model: "Buddy", protocol: "buddy.v1", status: "online" as const, batteryPercent: 1, lastSeen: "" }];
const build = (hidden?: ReadonlySet<NodeKind>) => buildGraph(people, devices, hidden, units);

describe("buildGraph", () => {
  it("makes_one_node_of_a_shared_department", () => {
    expect(build().nodes.filter((node) => node.kind === "department")).toHaveLength(1);
    expect(neighbourhood(build(), "department:d1")).toEqual(new Set(["department:d1", "person:ada", "person:bob"]));
  });
  it("ties_a_person_to_the_robots_that_know_their_face", () => {
    expect(build().nodes).toContainEqual({ id: "robot:dev-1", kind: "robot", label: "Buddy" });
  });
  it("leaves_out_hidden_kinds_and_their_links", () => {
    expect(build(new Set(["department"])).links.some((link) => link.target.startsWith("department:"))).toBe(false);
  });
});

describe("layoutGraph", () => {
  it("places_every_node_and_always_the_same_way", () => {
    const first = layoutGraph(build());
    expect(first.size).toBe(build().nodes.length);
    expect(layoutGraph(build())).toEqual(first);
  });
  it("leaves_room_for_long_names", () => {
    const names = ["Alexandra Constantinopoulos-Beauregard", "Bartholomew Featherstonehaugh", "Christophine Vandenberghe", "Dominique"];
    const graph = buildGraph(names.map((name) => person(name, { projects: ["A rather long project name indeed"] })), []);
    const positions = layoutGraph(graph);
    for (const a of graph.nodes) {
      for (const b of graph.nodes) {
        if (a === b) continue;
        const [from, to] = [positions.get(a.id)!, positions.get(b.id)!];
        const isApart = Math.abs(from.x - to.x) >= (labelWidth(a.label) + labelWidth(b.label)) / 2 - 1 || Math.abs(from.y - to.y) >= LABEL_HEIGHT - 1;
        expect(isApart, `${a.label} / ${b.label}`).toBe(true);
      }
    }
  });
});

describe("zones", () => {
  const units: OrgUnit[] = [
    { id: "south", kind: "region", name: "South" },
    { id: "mrs", kind: "site", name: "Marseille", parentId: "south" },
    { id: "nce", kind: "site", name: "Nice", parentId: "south" },
    { id: "d1", kind: "department", name: "Hub", parentId: "mrs" },
    { id: "d2", kind: "department", name: "Hub", parentId: "nce" },
  ];
  const graph = buildGraph([person("ada", { departmentIds: ["d1"] }), person("bob", { departmentIds: ["d2"] })], [], new Set(), units);
  const boxes = zoneBoxes(graph, layoutGraph(graph));
  const box = (id: string) => boxes.find((candidate) => candidate.zone.id === id)!;

  it("keeps_two_sites_apart_inside_their_region", () => {
    const [left, right] = [box("mrs"), box("nce")].sort((a, b) => a.x - b.x);
    expect(left!.x + left!.width).toBeLessThan(right!.x);
    expect(box("south").x).toBeLessThan(left!.x);
    expect(box("south").x + box("south").width).toBeGreaterThan(right!.x + right!.width);
  });
  it("keeps_departments_of_the_same_name_apart", () => {
    expect(graph.nodes.filter((node) => node.label === "Hub").map((node) => node.zone)).toEqual(["mrs", "nce"]);
  });
});

describe("the campus in the graph", () => {
  const campus = {
    status: { configured: true, connected: true, mayStartEmergencies: true },
    buildings: [
      { id: "b1", code: "A", name: "Building A", address: "", siteId: "site-1", departmentIds: ["dep-1"] },
      { id: "b2", code: "B", name: "Building B", address: "", departmentIds: [] },
    ],
    rooms: [], roomStatuses: [], emergencies: [], alarmVolumes: {},
    devices: [
      { id: "sc:d1", campusId: "d1", type: "door" as const, typeLabel: "Door unit", name: "A.1 door", mode: "display", buildingId: "b1", groups: [], online: true, canShowScreens: true, emergency: false, telemetry: {} },
      { id: "sc:d2", campusId: "d2", type: "display" as const, typeLabel: "Faculty screen", name: "Lobby", mode: "display", groups: [], online: false, canShowScreens: true, emergency: false, telemetry: {} },
    ],
  };
  const withCampus = (hidden?: ReadonlySet<NodeKind>) => buildGraph(people, devices, hidden, units, campus);

  it("hangs the buildings from SmartCampus and each device from its building, in the site the building was tied to", () => {
    const graph = withCampus();
    expect(graph.nodes).toContainEqual({ id: "system:smartcampus", kind: "system", label: "SmartCampus" });
    expect(graph.nodes).toContainEqual({ id: "building:b1", kind: "building", label: "Building A", zone: "site-1" });
    expect(graph.links).toContainEqual({ source: "system:smartcampus", target: "building:b2" });
    expect(graph.links).toContainEqual({ source: "building:b1", target: "screen:sc:d1" });
    expect(graph.nodes.find((node) => node.id === "screen:sc:d1")?.zone).toBe("site-1");
  });

  it("hangs a device that is in no building from SmartCampus itself", () => {
    expect(withCampus().links).toContainEqual({ source: "system:smartcampus", target: "screen:sc:d2" });
  });

  it("leaves the campus out when its kinds are hidden", () => {
    const graph = withCampus(new Set<NodeKind>(["building", "screen"]));
    expect(graph.nodes.some((node) => node.kind === "building" || node.kind === "screen")).toBe(false);
  });

  it("leaves a graph without a campus as it was", () => {
    expect(buildGraph(people, devices, undefined, units).nodes.some((node) => node.id === "system:smartcampus")).toBe(false);
  });
});
