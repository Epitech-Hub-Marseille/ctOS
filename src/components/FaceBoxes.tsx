import type { Person } from "@ctos/contract";
import { Lock } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CODE_MARK_WIDTH, GAP, HEADER_ROW, PHOTO_SIZE, TEXT_COLUMN,
  cardPlace, cardRows, cardScale, cardSize, unregisteredRows, type CardRow,
} from "@/lib/profilerCard";
import { pictureOf } from "@/lib/personPicture";
import { useFleet } from "@/state/FleetProvider";

/** Marks older than this are taken away: the robot looks about twice a second while it recognises. */
const SHOWN_MS = 2000;
const KNOWN_COLOR = "#f2cc2f";
const UNKNOWN_COLOR = "#ffffff";
const MISSING_COLOR = "#e5393d";
const ALERT_COLOR = MISSING_COLOR;
const TEXT_SHARE_OF_ROW = 0.7;
/** The static is a mosaic of this many cells a side, made again this often. */
const STATIC_CELLS = 8;
const STATIC_STEP_MS = 150;
const MAX_STATIC_GRAY = 200; // kept dark so the red lock stands out

type Face = { box: [number, number, number, number]; personId?: string };

/**
 * The faces the server found, drawn over the live video the way the robot shows them: a box and the
 * profiler card of whoever is known. The picture is fitted into its box the same way as the video
 * (object-contain), so the shares of the picture line up.
 */
export function FaceBoxes({ deviceId, width, height }: { deviceId: string; width: number; height: number }) {
  const { client, seen } = useFleet();
  const [people, setPeople] = useState<Person[]>([]);
  const [isFresh, setIsFresh] = useState(false);
  const latest = seen[deviceId];
  const hasFaces = Boolean(latest?.faces?.length);

  useEffect(() => {
    if (!hasFaces) return;
    client.listPeople().then(setPeople).catch(() => undefined); // boxes are still drawn, without cards
  }, [client, hasFaces, latest?.personIds.join()]);
  useEffect(() => {
    setIsFresh(hasFaces);
    const timer = window.setTimeout(() => setIsFresh(false), SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [latest, hasFaces]);

  if (!isFresh || !latest?.faces) return null;
  const scale = cardScale(latest.faces.length);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
      {latest.faces.map((face, index) => {
        const person = people.find((candidate) => candidate.id === face.personId);
        return <FaceMark key={index} face={face} person={person} scale={scale} width={width} height={height} />;
      })}
    </svg>
  );
}

function FaceMark({ face, person, scale, width, height }: { face: Face; person?: Person; scale: number; width: number; height: number }) {
  const [left, top, right, bottom] = face.box;
  const color = person ? KNOWN_COLOR : UNKNOWN_COLOR;
  const box = { left: left * width, top: top * height, bottom: bottom * height };
  return (
    <g>
      <rect x={box.left} y={box.top} width={(right - left) * width} height={(bottom - top) * height} fill="none" stroke={color} strokeWidth={height / 200} />
      {(person || !face.personId) && <ProfilerCard person={person} face={box} scale={scale} width={width} height={height} />}
    </g>
  );
}

/** The Watch Dogs profiler: strips of text as wide as their words, white for who, black for the facts. */
function ProfilerCard({ person, face, scale, width, height }: { person?: Person; face: { left: number; top: number; bottom: number }; scale: number; width: number; height: number }) {
  const unit = height * scale;
  const rows = person ? cardRows(person) : unregisteredRows();
  const size = cardSize(rows);
  const place = cardPlace(face, { width: size.width * unit, height: size.height * unit }, { width, height });
  const photoSize = PHOTO_SIZE * unit;
  return (
    <foreignObject x={place.left} y={place.top} width={size.width * unit} height={size.height * unit}>
      <div style={{ width: "100%", height: "100%", position: "relative", fontFamily: "system-ui, sans-serif" }}>
        <Strip text="ctOS_Profiler" isWhite={false} height={HEADER_ROW * unit} />
        <div style={{ position: "absolute", top: (HEADER_ROW + GAP) * unit, left: 0, width: photoSize, height: photoSize }}>
          <Photo person={person} size={photoSize} />
        </div>
        <div style={{ position: "absolute", top: (HEADER_ROW + GAP) * unit, left: (PHOTO_SIZE + GAP) * unit, width: TEXT_COLUMN * unit }}>
          {rows.map((row, index) => <RowStrip key={index} row={row} unit={unit} />)}
        </div>
      </div>
    </foreignObject>
  );
}

function RowStrip({ row, unit }: { row: CardRow; unit: number }) {
  return <Strip text={row.text} isWhite={row.isWhite} height={row.height * unit} markColor={row.markColor} markWidth={CODE_MARK_WIDTH * unit} isRed={row.isRed} textShare={row.textShare} />;
}

function Strip({ text, isWhite, height, markColor, markWidth = 0, isRed = false, textShare = TEXT_SHARE_OF_ROW }: { text: string; isWhite: boolean; height: number; markColor?: string; markWidth?: number; isRed?: boolean; textShare?: number }) {
  const inset = height * 0.2;
  return (
    <div style={{ display: "flex", width: "fit-content", maxWidth: "100%", height, background: isRed ? ALERT_COLOR : isWhite ? "#f4f4f5" : "#0d0e0f", color: isWhite && !isRed ? "#0d0e0f" : "#f4f4f5" }}>
      {markColor && <span style={{ width: markWidth, background: markColor, flex: "none" }} />}
      <span style={{ padding: `0 ${inset}px`, fontSize: height * textShare, lineHeight: `${height}px`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: markColor ?? undefined }}>{text}</span>
    </div>
  );
}

function Photo({ person, size }: { person?: Person; size: number }) {
  const frame = size * (0.008 / PHOTO_SIZE);
  if (!person) return <StaticLock size={size} hasLock={false} />;
  if (person.restricted) return <StaticLock size={size} hasLock />;
  return (
    <div style={{ width: size, height: size, boxSizing: "border-box", background: "#0d0e0f", padding: frame }}>
      {pictureOf(person)
        ? <img src={`data:image/jpeg;base64,${pictureOf(person)}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        : <svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M20 20L80 80M80 20L20 80" stroke={MISSING_COLOR} strokeWidth={8} /></svg>}
    </div>
  );
}

/** A lock over coarse television static, in place of the face of somebody the reader may not know. */
function StaticLock({ size, hasLock }: { size: number; hasLock: boolean }) {
  const [grays, setGrays] = useState(randomGrays);
  useEffect(() => {
    const timer = window.setInterval(() => setGrays(randomGrays()), STATIC_STEP_MS);
    return () => window.clearInterval(timer);
  }, []);
  const cell = 100 / STATIC_CELLS;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: "block", background: "#0d0e0f" }}>
      {grays.map((gray, index) => (
        <rect key={index} x={(index % STATIC_CELLS) * cell} y={Math.floor(index / STATIC_CELLS) * cell} width={cell + 0.2} height={cell + 0.2} fill={`rgb(${gray},${gray},${gray})`} />
      ))}
      {/* The same lock twice: a dark outline under the red one keeps it readable over any static. */}
      {hasLock && <Lock x="25" y="25" width="50" height="50" color="#000" strokeWidth={3.6} opacity={0.75} aria-hidden />}
      {hasLock && <Lock x="25" y="25" width="50" height="50" color={ALERT_COLOR} strokeWidth={1.8} aria-hidden />}
    </svg>
  );
}

function randomGrays(): number[] {
  return Array.from({ length: STATIC_CELLS * STATIC_CELLS }, () => Math.floor(Math.random() * MAX_STATIC_GRAY));
}
