import type { Device, Person } from "@ctos/contract";

export type NodeKind = "person" | "department" | "project" | "system" | "robot";

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
}

export interface GraphLink {
  source: string;
  target: string;
}

export interface Graph {
  nodes: GraphNode[];
  links: GraphLink[];
}

export type Positions = Map<string, { x: number; y: number }>;

/** People and everything they are tied to. A department, project or system two people share is one node. */
export function buildGraph(people: Person[], devices: Device[], hidden: ReadonlySet<NodeKind> = new Set()): Graph {
  const nodes = new Map<string, GraphNode>();
  const links: GraphLink[] = [];
  const tie = (source: string, kind: NodeKind, key: string, label: string) => {
    if (hidden.has(kind)) return;
    const id = `${kind}:${key.toLowerCase()}`;
    if (!nodes.has(id)) nodes.set(id, { id, kind, label });
    links.push({ source, target: id });
  };

  for (const person of people) {
    const id = `person:${person.id}`;
    nodes.set(id, { id, kind: "person", label: person.name });
    person.departments.forEach((name) => tie(id, "department", name, name));
    person.projects.forEach((name) => tie(id, "project", name, name));
    person.systems.forEach((name) => tie(id, "system", name, name));
    for (const deviceId of person.deviceIds) {
      tie(id, "robot", deviceId, devices.find((device) => device.id === deviceId)?.name ?? deviceId);
    }
  }
  return { nodes: [...nodes.values()], links };
}

const ITERATIONS = 300;
const REPULSION = 9000;
const SPRING = 0.02;
const SPRING_LENGTH = 110;
const GRAVITY = 0.008;
const MAX_STEP = 20;

/**
 * Force directed placement: nodes push each other away, links pull their ends together and a weak
 * gravity keeps the whole around the origin. Starts from a circle, so the same graph always gives the
 * same picture. Quadratic in the number of nodes, fine for a few hundred.
 */
export function layoutGraph({ nodes, links }: Graph): Positions {
  const radius = 40 + nodes.length * 6;
  const points = nodes.map((node, index) => {
    const angle = (index / nodes.length) * 2 * Math.PI;
    return { id: node.id, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, dx: 0, dy: 0 };
  });
  const byId = new Map(points.map((point) => [point.id, point]));

  for (let step = 0; step < ITERATIONS; step++) {
    const cooling = 1 - step / ITERATIONS;
    for (const point of points) {
      point.dx = -point.x * GRAVITY;
      point.dy = -point.y * GRAVITY;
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

/** The node itself and everything directly tied to it. */
export function neighbourhood({ links }: Graph, nodeId: string): Set<string> {
  const near = new Set([nodeId]);
  for (const { source, target } of links) {
    if (source === nodeId) near.add(target);
    if (target === nodeId) near.add(source);
  }
  return near;
}
