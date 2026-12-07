import { useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { layoutGraph, neighbourhood, type Graph, type NodeKind } from "@/lib/graph";

export const NODE_COLORS: Record<NodeKind, string> = {
  person: "#7f9bff",
  department: "#a24bff",
  project: "#3ddc97",
  system: "#ffb020",
  robot: "#ff5a3c",
};

const NODE_RADIUS: Record<NodeKind, number> = { person: 12, department: 10, project: 10, system: 10, robot: 11 };
const ZOOM_STEP = 1.15;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;
const VIEW = 900;

interface Props {
  graph: Graph;
  onOpenPerson: (personId: string) => void;
}

/** Drag to move, scroll to zoom. Pointing at or focusing a node keeps only what is tied to it lit. */
export function NodeGraph({ graph, onOpenPerson }: Props) {
  const positions = useMemo(() => layoutGraph(graph), [graph]);
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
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
      {graph.links.map(({ source, target }) => {
        const from = positions.get(source)!;
        const to = positions.get(target)!;
        const lit = focus === null || source === focus || target === focus;
        return <line key={`${source} ${target}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={lit ? "#7f9bff" : "#3a3a3a"} strokeOpacity={lit ? 0.6 : 0.3} strokeWidth={lit && focus ? 2 : 1} />;
      })}
      {graph.nodes.map((node) => {
        const { x, y } = positions.get(node.id)!;
        const open = () => {
          if (node.kind === "person") onOpenPerson(node.id.slice("person:".length));
        };
        return (
          <g
            key={node.id}
            transform={`translate(${x} ${y})`}
            opacity={isLit(node.id) ? 1 : 0.2}
            className={node.kind === "person" ? "cursor-pointer outline-none" : "outline-none"}
            tabIndex={0}
            role={node.kind === "person" ? "button" : "img"}
            aria-label={`${node.kind} ${node.label}`}
            onPointerEnter={() => setFocus(node.id)}
            onPointerLeave={() => setFocus(null)}
            onFocus={() => setFocus(node.id)}
            onBlur={() => setFocus(null)}
            onClick={open}
            onKeyDown={(event) => event.key === "Enter" && open()}
          >
            {node.kind === "person"
              ? <circle r={NODE_RADIUS[node.kind]} fill="#0d0e0f" stroke={NODE_COLORS[node.kind]} strokeWidth={3} />
              : <rect x={-NODE_RADIUS[node.kind]} y={-NODE_RADIUS[node.kind]} width={NODE_RADIUS[node.kind] * 2} height={NODE_RADIUS[node.kind] * 2} fill={NODE_COLORS[node.kind]} transform="rotate(45)" />}
            <text y={NODE_RADIUS[node.kind] + 18} textAnchor="middle" fill="#f4f4f5" fontSize={14} className="font-mono">{node.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
