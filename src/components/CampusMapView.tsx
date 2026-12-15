import type { CampusMap, MapLevel, MapPlace } from "@ctos/contract";
import type { PointerEvent } from "react";
import type { CampusRobot } from "@/api/client";
import { doorTone, levelFrame, polygonPoints, toMap, type DoorTone } from "@/lib/campusView";

const DOOR_FILL: Record<DoorTone, string> = {
  open: "#3b82f6",
  autonomous: "#16a34a",
  keycard: "#f59e0b",
  manual: "#6b7280",
};

/** Lifts, stairs and toilets stand out from rooms, so that a person finds them without reading names. */
const KIND_STYLE: Record<string, { fill: string; stroke: string; tag: string }> = {
  lift: { fill: "rgba(168,85,247,.45)", stroke: "#a855f7", tag: "ASC" },
  stairs: { fill: "rgba(20,184,166,.35)", stroke: "#14b8a6", tag: "ESC" },
  toilets: { fill: "rgba(234,179,8,.30)", stroke: "#eab308", tag: "WC" },
};

interface Props {
  map: CampusMap;
  level: MapLevel;
  robots: CampusRobot[];
  selectedPlaceId?: string;
  selectedDoorId?: string;
  showGraph: boolean;
  onPlace: (place: MapPlace) => void;
  onDoor: (doorId: string) => void;
  /** A click on empty plan, in metres. Used to say where a robot stands. */
  onPoint?: (point: { x: number; y: number }) => void;
}

/** One level of the building: the plan picture, the places, the doors by whether a robot may pass them, and the robots. */
export function CampusMapView({ map, level, robots, selectedPlaceId, selectedDoorId, showGraph, onPlace, onDoor, onPoint }: Props) {
  const frame = levelFrame(level);
  const nodes = new Map(map.nodes.map((node) => [node.id, node]));
  const here = robots.filter((robot) => robot.pose.levelId === level.id);

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    if (!onPoint) return;
    const svg = event.currentTarget;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const inPicture = point.matrixTransform(svg.getScreenCTM()!.inverse());
    onPoint(toMap(level, inPicture.x, inPicture.y));
  };

  return (
    <svg viewBox={`0 0 ${frame.width} ${frame.height}`} className="w-full border bg-card" role="img" aria-label={`Map of ${level.name}`} onPointerDown={pick}>
      {level.image && <image href={level.image} x={0} y={0} width={frame.width} height={frame.height} preserveAspectRatio="none" opacity={0.85} />}
      {map.places.filter((place) => place.levelId === level.id).map((place) => (
        <polygon
          key={place.id}
          points={polygonPoints(place.polygon, level)}
          fill={place.id === selectedPlaceId ? "rgba(236,72,153,.35)" : KIND_STYLE[place.kind]?.fill ?? "rgba(59,130,246,.10)"}
          stroke={place.id === selectedPlaceId ? "#ec4899" : KIND_STYLE[place.kind]?.stroke ?? "rgba(59,130,246,.55)"}
          strokeWidth={KIND_STYLE[place.kind] ? 0.3 : 0.15}
          strokeDasharray={place.approximate ? "0.6 0.4" : undefined}
          className="cursor-pointer"
          onPointerDown={(event) => { event.stopPropagation(); onPlace(place); }}
        >
          <title>{place.name}</title>
        </polygon>
      ))}
      {map.places.filter((place) => place.levelId === level.id).map((place) => {
        const xs = place.polygon.map((p) => frame.x(p[0])), ys = place.polygon.map((p) => frame.y(p[1]));
        const wide = Math.max(...xs) - Math.min(...xs);
        const special = KIND_STYLE[place.kind];
        if (!special && wide < 7) return null;
        const label = special ? special.tag : place.name.length > 22 ? `${place.name.slice(0, 21)}…` : place.name;
        return (
          <text key={`label-${place.id}`} x={(Math.min(...xs) + Math.max(...xs)) / 2} y={(Math.min(...ys) + Math.max(...ys)) / 2} textAnchor="middle" dominantBaseline="middle"
            fontSize={special ? 1.5 : 1.1} fontWeight={special ? 700 : 500} fill={special ? special.stroke : "#1e3a8a"} stroke="#fff" strokeWidth={0.25} paintOrder="stroke" pointerEvents="none">
            {label}
          </text>
        );
      })}
      {showGraph && map.edges.map((edge, index) => {
        const a = nodes.get(edge.a)!;
        const b = nodes.get(edge.b)!;
        if (a.levelId !== level.id) return null;
        return <line key={index} x1={frame.x(a.x)} y1={frame.y(a.y)} x2={frame.x(b.x)} y2={frame.y(b.y)} stroke="#f97316" strokeWidth={0.2} />;
      })}
      {map.doors.filter((door) => door.levelId === level.id).map((door) => (
        <circle
          key={door.id}
          cx={frame.x(door.x)}
          cy={frame.y(door.y)}
          r={door.id === selectedDoorId ? 0.9 : 0.6}
          fill={DOOR_FILL[doorTone(door)]}
          stroke="#fff"
          strokeWidth={0.15}
          className="cursor-pointer"
          onPointerDown={(event) => { event.stopPropagation(); onDoor(door.id); }}
        >
          <title>{door.name}</title>
        </circle>
      ))}
      {here.map((robot) => (
        <g key={robot.deviceId} transform={`translate(${frame.x(robot.pose.x)} ${frame.y(robot.pose.y)}) rotate(${-robot.pose.headingDeg})`}>
          <circle r={1.6 + (1 - robot.pose.confidence) * 3} fill="rgba(236,72,153,.15)" />
          <polygon points="1.4,0 -1,0.9 -1,-0.9" fill="#ec4899" stroke="#fff" strokeWidth={0.2} />
          <title>{robot.name}</title>
        </g>
      ))}
    </svg>
  );
}
