import type { Device, OrgUnit, Person } from "@ctos/contract";

export type NodeKind = "person" | "department" | "project" | "system" | "robot";

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  /** The site it belongs to. */
  zone?: string;
}

/** A site or a region, drawn around what belongs to it. */
export interface GraphZone {
  id: string;
  kind: "region" | "site";
  label: string;
  regionId?: string;
}

export interface GraphLink {
  source: string;
  target: string;
}

export interface Graph {
  nodes: GraphNode[];
  links: GraphLink[];
  zones?: GraphZone[];
}

export type Positions = Map<string, { x: number; y: number }>;

/** People and everything they are tied to. A department, project or system two people share is one node. */
export function buildGraph(people: Person[], devices: Device[], hidden: ReadonlySet<NodeKind> = new Set(), units: OrgUnit[] = []): Graph {
  const nodes = new Map<string, GraphNode>();
  const links: GraphLink[] = [];
  const tie = (source: string, kind: NodeKind, key: string, label: string) => {
    if (hidden.has(kind)) return;
    const id = `${kind}:${key.toLowerCase()}`;
    if (!nodes.has(id)) nodes.set(id, { id, kind, label });
    links.push({ source, target: id });
  };

  const departments = units.filter((unit) => unit.kind === "department");
  const siteOfDepartment = (name: string) => departments.find((unit) => unit.name.toLowerCase() === name.toLowerCase())?.parentId;
  if (!hidden.has("department")) {
    // Departments show even before anybody is in them.
    for (const { name, parentId } of departments) {
      const id = `department:${name.toLowerCase()}`;
      nodes.set(id, { id, kind: "department", label: name, zone: parentId });
    }
  }

  for (const person of people) {
    const id = `person:${person.id}`;
    nodes.set(id, { id, kind: "person", label: person.name, zone: person.departments.map(siteOfDepartment).find(Boolean) });
    person.departments.forEach((name) => tie(id, "department", name, name));
    person.projects.forEach((name) => tie(id, "project", name, name));
    person.systems.forEach((name) => tie(id, "system", name, name));
    for (const deviceId of person.deviceIds) {
      tie(id, "robot", deviceId, devices.find((device) => device.id === deviceId)?.name ?? deviceId);
    }
  }
  const zones: GraphZone[] = [
    ...units.filter((unit) => unit.kind === "region").map((unit) => ({ id: unit.id, kind: "region" as const, label: unit.name })),
    ...units.filter((unit) => unit.kind === "site").map((unit) => ({ id: unit.id, kind: "site" as const, label: unit.name, regionId: unit.parentId })),
  ];
  return { nodes: [...nodes.values()], links, zones };
}

const ITERATIONS = 300;
const REPULSION = 9000;
const SPRING = 0.02;
const SPRING_LENGTH = 110;
const GRAVITY = 0.008;
/** Members of a site are held much closer to its place, so the sites stay apart. */
const ZONE_GRAVITY = 0.09;
const ZONE_SPACING = 400;
const REGION_GAP = 110;
const MAX_STEP = 20;

/**
 * Force directed placement: nodes push each other away, links pull their ends together and a weak
 * gravity keeps the whole around the origin. Starts from a circle, so the same graph always gives the
 * same picture. Quadratic in the number of nodes, fine for a few hundred.
 */
export function layoutGraph(graph: Graph): Positions {
  const { nodes, links } = graph;
  const anchors = siteAnchors(graph.zones ?? []);
  // With sites, what belongs to none gathers below them.
  const free = anchors.size > 0 ? { x: ((Math.max(...[...anchors.values()].map((a) => a.x))) / 2), y: ZONE_SPACING } : { x: 0, y: 0 };
  const radius = 40 + nodes.length * 6;
  const points = nodes.map((node, index) => {
    const angle = (index / nodes.length) * 2 * Math.PI;
    const anchor = anchors.get(node.zone ?? "");
    const home = anchor ?? free;
    const spread = anchors.size > 0 ? 120 : radius;
    return { id: node.id, x: home.x + Math.cos(angle) * spread, y: home.y + Math.sin(angle) * spread, home, gravity: anchor ? ZONE_GRAVITY : GRAVITY, dx: 0, dy: 0 };
  });
  const byId = new Map(points.map((point) => [point.id, point]));

  for (let step = 0; step < ITERATIONS; step++) {
    const cooling = 1 - step / ITERATIONS;
    for (const point of points) {
      point.dx = (point.home.x - point.x) * point.gravity;
      point.dy = (point.home.y - point.y) * point.gravity;
      for (const other of points) {
        if (other === point) continue;
        const x = point.x - other.x;
        const y = point.y - other.y;
        const squared = Math.max(x * x + y * y, 25);
        point.dx += (x * REPULSION) / (squared * Math.sqrt(squared));
        point.dy += (y * REPULSION) / (squared * Math.sqrt(squared));
      }
    }
    for (const link of links) {
      const from = byId.get(link.source)!;
      const to = byId.get(link.target)!;
      const x = to.x - from.x;
      const y = to.y - from.y;
      const distance = Math.max(Math.hypot(x, y), 1);
      const pull = (SPRING * (distance - SPRING_LENGTH)) / distance;
      from.dx += x * pull;
      from.dy += y * pull;
      to.dx -= x * pull;
      to.dy -= y * pull;
    }
    for (const point of points) {
      const length = Math.hypot(point.dx, point.dy);
      const scale = length > 0 ? Math.min(length, MAX_STEP * cooling) / length : 0;
      point.x += point.dx * scale;
      point.y += point.dy * scale;
    }
  }
  return new Map(points.map(({ id, x, y }) => [id, { x, y }]));
}

/** A place in a row for each site, those of one region next to each other with a gap between regions. */
function siteAnchors(zones: GraphZone[]): Map<string, { x: number; y: number }> {
  const sites = zones.filter((zone) => zone.kind === "site").sort((a, b) => (a.regionId ?? "~").localeCompare(b.regionId ?? "~"));
  const anchors = new Map<string, { x: number; y: number }>();
  let x = 0;
  sites.forEach((site, index) => {
    if (index > 0) x += ZONE_SPACING + (site.regionId !== sites[index - 1]!.regionId ? REGION_GAP : 0);
    anchors.set(site.id, { x, y: 0 });
  });
  return anchors;
}

export interface ZoneBox {
  zone: GraphZone;
  x: number;
  y: number;
  width: number;
  height: number;
}

const SITE_PADDING = 60;
const REGION_PADDING = 40;
const EMPTY_SITE = { width: 260, height: 180 };

/** Rectangles around the members of each site, and around the sites of each region. Regions come first. */
export function zoneBoxes(graph: Graph, positions: Positions): ZoneBox[] {
  const zones = graph.zones ?? [];
  const anchors = siteAnchors(zones);
  const around = (points: { x: number; y: number }[], padding: number) => {
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const x = Math.min(...xs) - padding;
    const y = Math.min(...ys) - padding;
    return { x, y, width: Math.max(...xs) + padding - x, height: Math.max(...ys) + padding - y };
  };

  const sites = zones.filter((zone) => zone.kind === "site").map((zone): ZoneBox => {
    const members = graph.nodes.filter((node) => node.zone === zone.id).map((node) => positions.get(node.id)!);
    const anchor = anchors.get(zone.id)!;
    const box = members.length > 0 ? around(members, SITE_PADDING) : { x: anchor.x - EMPTY_SITE.width / 2, y: anchor.y - EMPTY_SITE.height / 2, ...EMPTY_SITE };
    return { zone, ...box };
  });
  const regions = zones.filter((zone) => zone.kind === "region").flatMap((zone): ZoneBox[] => {
    const corners = sites.filter((site) => site.zone.regionId === zone.id)
      .flatMap((site) => [{ x: site.x, y: site.y }, { x: site.x + site.width, y: site.y + site.height }]);
    return corners.length > 0 ? [{ zone, ...around(corners, REGION_PADDING) }] : [];
  });
  return [...regions, ...sites];
}

/** The node itself and everything directly tied to it. */
export function neighbourhood({ links }: Graph, nodeId: string): Set<string> {
  const near = new Set([nodeId]);
  for (const { source, target } of links) {
    if (source === nodeId) near.add(target);
    if (target === nodeId) near.add(source);
  }
  return near;
}
