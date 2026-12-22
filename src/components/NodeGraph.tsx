import { Lock } from "lucide-react";
import { useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { LINE_OPACITY, LINE_RGB } from "@/lib/lineTone";
import { layoutGraph, neighbourhood, zoneBoxes, type Graph, type GraphNode, type NodeKind } from "@/lib/graph";

export const NODE_COLORS: Record<NodeKind, string> = {
  person: "#7f9bff",
  department: "#a24bff",
  project: "#3ddc97",
  system: "#ffb020",
  robot: "#ff5a3c",
  building: "#35c4e8",
  screen: "#e84fa3",
};

const NODE_RADIUS: Record<NodeKind, number> = { person: 12, department: 10, project: 10, system: 10, robot: 11, building: 11, screen: 9 };
const ZOOM_STEP = 1.15;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;
const VIEW = 900;
const LINE_COLOR = `rgb(${LINE_RGB})`;
const LOCKED_COLOR = "#a1a1aa";

interface Props {
  graph: Graph;
  onOpenPerson: (personId: string) => void;
  /** A department or project node, or the title of a zone. */
  onOpenUnit?: (nodeOrZoneId: string) => void;
  /** While linking, a click picks a node instead of opening it. */
  onPick?: (node: GraphNode) => void;
  picked?: string | null;
}

/** Centred on everything, zoomed out far enough to hold it. */
function fit(positions: ReturnType<typeof layoutGraph>, boxes: ReturnType<typeof zoneBoxes>) {
  const xs = [...positions.values()].map((p) => p.x).concat(boxes.flatMap((b) => [b.x, b.x + b.width]));
  const ys = [...positions.values()].map((p) => p.y).concat(boxes.flatMap((b) => [b.y, b.y + b.height]));
  if (boxes.length === 0 || xs.length === 0) return { x: 0, y: 0, zoom: 1 };
  // The picture is wider than it is high, so width counts for less when fitting.
  const span = Math.max((Math.max(...xs) - Math.min(...xs)) / 1.35, Math.max(...ys) - Math.min(...ys)) + 100;
  return { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2, zoom: Math.min(1, Math.max(MIN_ZOOM, VIEW / span)) };
}

/** Drag to move, scroll to zoom. Pointing at or focusing a node keeps only what is tied to it lit. */
export function NodeGraph({ graph, onOpenPerson, onOpenUnit, onPick, picked }: Props) {
  const positions = useMemo(() => layoutGraph(graph), [graph]);
  const boxes = useMemo(() => zoneBoxes(graph, positions), [graph, positions]);
  const [view, setView] = useState(() => fit(positions, zoneBoxes(graph, positions)));
  const [focus, setFocus] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const near = focus ? neighbourhood(graph, focus) : null;
  const isLit = (id: string) => near === null || near.has(id);
  const size = VIEW / view.zoom;

  const zoom = (event: WheelEvent) => {
    const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
    setView((current) => ({ ...current, zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current.zoom * factor)) }));
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const unitsPerPixel = size / Math.min(event.currentTarget.clientWidth, event.currentTarget.clientHeight);
    const dx = (event.clientX - drag.current.x) * unitsPerPixel;
    const dy = (event.clientY - drag.current.y) * unitsPerPixel;
    drag.current = { x: event.clientX, y: event.clientY };
    setView((current) => ({ ...current, x: current.x - dx, y: current.y - dy }));
  };

  return (
    <svg
      className="size-full cursor-grab touch-none select-none active:cursor-grabbing"
      viewBox={`${view.x - size / 2} ${view.y - size / 2} ${size} ${size}`}
      role="group"
      aria-label="Who is tied to what"
      onWheel={zoom}
      onPointerDown={(event) => (drag.current = { x: event.clientX, y: event.clientY })}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerLeave={() => (drag.current = null)}
    >
      {boxes.map(({ zone, x, y, width, height }) => {
        const isRegion = zone.kind === "region";
        const titleColor = zone.isRestricted ? LOCKED_COLOR : isRegion ? "#ffb020" : "#7f9bff";
        const titleY = isRegion ? y + 26 : y + 22;
        return (
          <g key={zone.id} aria-label={`${zone.kind} ${zone.label}`}>
            <rect x={x} y={y} width={width} height={height} rx={8} fill={LINE_COLOR} fillOpacity={0.04} stroke={LINE_COLOR} strokeOpacity={LINE_OPACITY}
              strokeWidth={isRegion ? 3 : 2} strokeDasharray={isRegion ? "18 10" : "2 8"} strokeLinecap="round" />
            {zone.isRestricted && <Lock x={x + 12} y={titleY - 18} size={19} color={titleColor} aria-hidden />}
            <text x={x + (zone.isRestricted ? 36 : 12)} y={titleY} fill={titleColor} fontSize={isRegion ? 28 : 22} className="cursor-pointer font-display uppercase underline"
              role="button" tabIndex={0} onClick={() => onOpenUnit?.(zone.id)} onKeyDown={(event) => event.key === "Enter" && onOpenUnit?.(zone.id)}>{zone.label}</text>
          </g>
        );
      })}
      {graph.links.map(({ source, target }) => {
        const from = positions.get(source)!;
        const to = positions.get(target)!;
        // At rest the links look like those of the backdrop. Those of the node pointed at stand out.
        const isPointedAt = source === focus || target === focus;
        const opacity = focus === null ? LINE_OPACITY : isPointedAt ? 0.8 : 0.1;
        return <line key={`${source} ${target}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={LINE_COLOR} strokeOpacity={opacity} strokeWidth={isPointedAt ? 2 : 1} />;
      })}
      {graph.nodes.map((node) => {
        const { x, y } = positions.get(node.id)!;
        const open = () => {
          if (onPick) return onPick(node);
          if (node.kind === "person") onOpenPerson(node.id.slice("person:".length));
          if (node.kind === "department" || node.kind === "project") onOpenUnit?.(node.id);
        };
        return (
          <g
            key={node.id}
            transform={`translate(${x} ${y})`}
            opacity={isLit(node.id) ? 1 : 0.2}
            className={node.kind === "system" || node.kind === "robot" || node.kind === "building" || node.kind === "screen" ? "outline-none" : "cursor-pointer outline-none"}
            tabIndex={0}
            role={node.kind === "system" || node.kind === "robot" || node.kind === "building" || node.kind === "screen" ? "img" : "button"}
            aria-label={`${node.kind} ${node.label}`}
            onPointerEnter={() => setFocus(node.id)}
            onPointerLeave={() => setFocus(null)}
            onFocus={() => setFocus(node.id)}
            onBlur={() => setFocus(null)}
            onClick={open}
            onKeyDown={(event) => event.key === "Enter" && open()}
          >
            {picked === node.id && <circle r={NODE_RADIUS[node.kind] + 9} fill="none" stroke="#fff" strokeWidth={2} />}
            {node.isRestricted ? (
              <Lock x={-12} y={-12} size={24} color={LOCKED_COLOR} aria-hidden />
            ) : node.kind === "person" ? (
              <circle r={NODE_RADIUS[node.kind]} fill="#0d0e0f" stroke={NODE_COLORS[node.kind]} strokeWidth={3} />
            ) : (
              <rect x={-NODE_RADIUS[node.kind]} y={-NODE_RADIUS[node.kind]} width={NODE_RADIUS[node.kind] * 2} height={NODE_RADIUS[node.kind] * 2} fill={NODE_COLORS[node.kind]} transform="rotate(45)" />
            )}
            <text y={NODE_RADIUS[node.kind] + 18} textAnchor="middle" fill={node.isRestricted ? LOCKED_COLOR : "#f4f4f5"} fontSize={16} className="font-mono">{node.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
