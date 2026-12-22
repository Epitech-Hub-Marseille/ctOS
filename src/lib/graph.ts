import { RESTRICTED_NAME, type CampusSnapshot, type Device, type OrgUnit, type Person } from "@ctos/contract";

export type NodeKind = "person" | "department" | "project" | "system" | "robot" | "building" | "screen";

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  isRestricted?: boolean;
  /** The site it belongs to. */
  zone?: string;
}

/** A site or a region, drawn around what belongs to it. */
export interface GraphZone {
  id: string;
  kind: "region" | "site";
  label: string;
  isRestricted?: boolean;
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
export function buildGraph(people: Person[], devices: Device[], hidden: ReadonlySet<NodeKind> = new Set(), units: OrgUnit[] = [], campus?: CampusSnapshot): Graph {
  const nodes = new Map<string, GraphNode>();
  const links: GraphLink[] = [];
  const tie = (source: string, kind: NodeKind, key: string, label: string) => {
    if (hidden.has(kind)) return;
    const id = `${kind}:${key.toLowerCase()}`;
    if (!nodes.has(id)) nodes.set(id, { id, kind, label });
    links.push({ source, target: id });
  };

  const departments = units.filter((unit) => unit.kind === "department");
  const addUnit = (kind: "department" | "project", key: string, unit: OrgUnit) => {
    const id = `${kind}:${key.toLowerCase()}`;
    const zone = kind === "department" ? unit.parentId : undefined;
    if (!hidden.has(kind)) nodes.set(id, { id, kind, label: unit.name, ...(zone ? { zone } : {}), ...(unit.restricted ? { isRestricted: true } : {}) });
  };
  // Departments and projects show even before anybody is in them.
  departments.forEach((unit) => addUnit("department", unit.id, unit));
  // Projects are keyed by name, which locked ones all share.
  units.filter((unit) => unit.kind === "project").forEach((unit) => addUnit("project", unit.restricted ? unit.id : unit.name, unit));

  for (const person of people) {
    const id = `person:${person.id}`;
    const zone = person.departmentIds.map((departmentId) => departments.find((unit) => unit.id === departmentId)?.parentId).find(Boolean);
    nodes.set(id, { id, kind: "person", label: person.name, ...(zone ? { zone } : {}), ...(person.restricted ? { isRestricted: true } : {}) });
    for (const departmentId of person.departmentIds) {
      const target = `department:${departmentId.toLowerCase()}`;
      if (nodes.has(target)) links.push({ source: id, target });
    }
    // Which locked project a profile means is not known, so none is tied.
    person.projects.filter((name) => name !== RESTRICTED_NAME).forEach((name) => tie(id, "project", name, name));
    person.systems.forEach((name) => tie(id, "system", name, name));
    for (const deviceId of person.deviceIds) {
      tie(id, "robot", deviceId, devices.find((device) => device.id === deviceId)?.name ?? deviceId);
    }
  }
  if (campus) addCampus(nodes, links, campus, hidden, departments);
  const zones: GraphZone[] = [
    ...units.filter((unit) => unit.kind === "region").map((unit) => ({ id: unit.id, kind: "region" as const, label: unit.name, ...(unit.restricted ? { isRestricted: true } : {}) })),
    ...units.filter((unit) => unit.kind === "site").map((unit) => ({ id: unit.id, kind: "site" as const, label: unit.name, regionId: unit.parentId, ...(unit.restricted ? { isRestricted: true } : {}) })),
  ];
  return { nodes: [...nodes.values()], links, zones };
}

/**
 * The campus: SmartCampus is one system, each of its buildings hangs from it, and each device hangs from its building. A
 * building that was tied to a site sits in that site, and one tied to departments is linked to them, which is how a screen of
 * the campus ends up under the department that uses it.
 */
function addCampus(nodes: Map<string, GraphNode>, links: GraphLink[], campus: CampusSnapshot, hidden: ReadonlySet<NodeKind>, departments: OrgUnit[]) {
  if (campus.buildings.length === 0) return;
  const rootId = "system:smartcampus";
  if (!hidden.has("system")) nodes.set(rootId, { id: rootId, kind: "system", label: "SmartCampus" });
  if (!hidden.has("building")) {
    for (const building of campus.buildings) {
      const id = `building:${building.id}`;
      nodes.set(id, { id, kind: "building", label: building.name || building.code, ...(building.siteId ? { zone: building.siteId } : {}) });
      if (!hidden.has("system")) links.push({ source: rootId, target: id });
      for (const departmentId of building.departmentIds) {
        const target = `department:${departmentId.toLowerCase()}`;
        if (nodes.has(target) || departments.some((unit) => unit.id === departmentId)) links.push({ source: id, target });
      }
    }
  }
  if (hidden.has("screen")) return;
  for (const device of campus.devices) {
    const id = `screen:${device.id}`;
    const building = device.buildingId && !hidden.has("building") ? `building:${device.buildingId}` : undefined;
    const zone = building ? campus.buildings.find((candidate) => candidate.id === device.buildingId)?.siteId : undefined;
    nodes.set(id, { id, kind: "screen", label: device.name, ...(zone ? { zone } : {}) });
    if (building && nodes.has(building)) links.push({ source: building, target: id });
    else if (!hidden.has("system")) links.push({ source: rootId, target: id });
  }
}

const ITERATIONS = 300;
const REPULSION = 9000;
const SPRING = 0.02;
const SPRING_LENGTH = 110;
const GRAVITY = 0.008;
/** Members of a site are held much closer to its place. */
const ZONE_GRAVITY = 0.09;
const ZONE_SPACING = 400;
const SITE_GAP = 70;
const REGION_GAP = 110;
const MAX_STEP = 20;
const SEPARATION_PASSES = 200;
/** Room under and around a node for its name, in graph units. */
export const LABEL_HEIGHT = 56;
const CHARACTER_WIDTH = 10;
const MIN_LABEL_WIDTH = 60;

export const labelWidth = (label: string): number => Math.max(MIN_LABEL_WIDTH, label.length * CHARACTER_WIDTH + 16);

interface Body {
  id: string;
  zone?: string;
  width: number;
  x: number;
  y: number;
}

/**
 * Places the nodes: forces first (nodes push each other away, links pull), then names that still
 * overlap are pushed apart, then each site is moved to its own stretch of a row so zones never cross.
 * The longer the names, the more room everything takes. The same graph always gives the same picture.
 * Quadratic in the number of nodes, fine for a few hundred.
 */
export function layoutGraph(graph: Graph): Positions {
  const bodies = settle(graph);
  separate(bodies);
  const positions: Positions = new Map();
  if ((graph.zones ?? []).some((zone) => zone.kind === "site")) arrangeSites(graph.zones!, bodies, positions);
  bodies.forEach(({ id, x, y }) => positions.set(id, { x, y }));
  return positions;
}

function settle({ nodes, links, zones = [] }: Graph): Body[] {
  const sites = zones.filter((zone) => zone.kind === "site");
  const anchors = new Map(sites.map((site, index) => [site.id, { x: index * ZONE_SPACING, y: 0 }]));
  const free = anchors.size > 0 ? { x: ((sites.length - 1) * ZONE_SPACING) / 2, y: ZONE_SPACING } : { x: 0, y: 0 };
  const radius = 40 + nodes.length * 6;
  const points = nodes.map((node, index) => {
    const angle = (index / nodes.length) * 2 * Math.PI;
    const anchor = anchors.get(node.zone ?? "");
    const home = anchor ?? free;
    const spread = anchors.size > 0 ? 120 : radius;
    return {
      id: node.id, zone: anchor ? node.zone : undefined, width: labelWidth(node.label),
      x: home.x + Math.cos(angle) * spread, y: home.y + Math.sin(angle) * spread, home, gravity: anchor ? ZONE_GRAVITY : GRAVITY, dx: 0, dy: 0,
    };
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
  return points;
}

/** Pushes apart names that overlap, along whichever direction needs the smaller move. */
function separate(bodies: Body[]): void {
  for (let pass = 0; pass < SEPARATION_PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]!;
        const b = bodies[j]!;
        const overlapX = (a.width + b.width) / 2 - Math.abs(a.x - b.x);
        const overlapY = LABEL_HEIGHT - Math.abs(a.y - b.y);
        if (overlapX <= 0.5 || overlapY <= 0.5) continue;
        moved = true;
        if (overlapX < overlapY * 2) {
          const push = (a.x <= b.x ? -overlapX : overlapX) / 2;
          a.x += push;
          b.x -= push;
        } else {
          const push = (a.y <= b.y ? -overlapY : overlapY) / 2;
          a.y += push;
          b.y -= push;
        }
      }
    }
    if (!moved) return;
  }
}

/** Moves each site's members into a row, regions kept together, and what belongs to no site below. */
function arrangeSites(zones: GraphZone[], bodies: Body[], positions: Positions): void {
  const sites = zones.filter((zone) => zone.kind === "site").sort((a, b) => (a.regionId ?? "~").localeCompare(b.regionId ?? "~"));
  let left = 0;
  let bottom = EMPTY_SITE.height / 2;
  sites.forEach((site, index) => {
    if (index > 0) left += SITE_GAP + (site.regionId !== sites[index - 1]!.regionId ? REGION_GAP : 0);
    const members = bodies.filter((body) => body.zone === site.id);
    const minX = Math.min(...members.map((m) => m.x - m.width / 2));
    const width = members.length ? Math.max(...members.map((m) => m.x + m.width / 2)) - minX : Math.max(EMPTY_SITE.width, labelWidth(site.label) * 2);
    const middleY = members.length ? (Math.min(...members.map((m) => m.y)) + Math.max(...members.map((m) => m.y))) / 2 : 0;
    for (const member of members) {
      member.x += left + SITE_PADDING - minX;
      member.y -= middleY;
      bottom = Math.max(bottom, member.y);
    }
    positions.set(`zone:${site.id}`, { x: left + SITE_PADDING + width / 2, y: 0 });
    left += width + SITE_PADDING * 2;
  });
  const loose = bodies.filter((body) => !body.zone);
  if (loose.length === 0) return;
  const top = Math.min(...loose.map((body) => body.y));
  const centre = (Math.min(...loose.map((b) => b.x)) + Math.max(...loose.map((b) => b.x))) / 2;
  for (const body of loose) {
    body.y += bottom + SITE_PADDING * 3 - top;
    body.x += left / 2 - centre;
  }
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

/** Rectangles around the members of each site and their names, and around the sites of each region. Regions come first. */
export function zoneBoxes(graph: Graph, positions: Positions): ZoneBox[] {
  const zones = graph.zones ?? [];
  const around = (corners: { x: number; y: number }[], padding: number) => {
    const xs = corners.map((point) => point.x);
    const ys = corners.map((point) => point.y);
    const x = Math.min(...xs) - padding;
    const y = Math.min(...ys) - padding;
    return { x, y, width: Math.max(...xs) + padding - x, height: Math.max(...ys) + padding - y };
  };

  const sites = zones.filter((zone) => zone.kind === "site").map((zone): ZoneBox => {
    const corners = graph.nodes.filter((node) => node.zone === zone.id).flatMap((node) => {
      const { x, y } = positions.get(node.id)!;
      return [{ x: x - labelWidth(node.label) / 2, y }, { x: x + labelWidth(node.label) / 2, y }];
    });
    const centre = positions.get(`zone:${zone.id}`)!;
    const box = corners.length > 0
      ? around(corners, SITE_PADDING)
      : { x: centre.x - EMPTY_SITE.width / 2, y: centre.y - EMPTY_SITE.height / 2, ...EMPTY_SITE };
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
