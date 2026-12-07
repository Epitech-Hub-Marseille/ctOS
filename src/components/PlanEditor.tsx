import type { FloorPlan, SiteInfrastructure } from "@ctos/contract";
import { Plus, SquareDashed, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addAsset, ASSET_KINDS, newId, STATUS_COLORS, updateAsset } from "@/lib/infrastructure";
import { preparePlanImage } from "@/lib/planImage";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";
import { AddAssetForm } from "./AddAssetForm";
import { MonoLabel } from "./MonoLabel";

const WIDTH = 1000;
const GRID_HEIGHT = 640;
const MIN_ZONE = 0.02;

type Point = { x: number; y: number };

interface Props {
  siteId: string;
  doc: SiteInfrastructure;
  canEdit: boolean;
  change: (update: (doc: SiteInfrastructure) => SiteInfrastructure) => void;
  selected: string | null;
  onSelect: (assetId: string) => void;
}

/** Building plans of a site: equipment is dragged to its place and zones are drawn over them. */
export function PlanEditor({ siteId, doc, canEdit, change, selected, onSelect }: Props) {
  const { client, devices, znosRevision } = useFleet();
  const [plans, setPlans] = useState<FloorPlan[]>([]);
  const [chosen, setChosen] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const plan = plans.find((candidate) => candidate.id === chosen) ?? plans[0];
  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));

  const reload = useCallback(() => client.listPlans(siteId).then(setPlans).catch(report), [client, siteId]);
  useEffect(() => void reload(), [reload, znosRevision]);

  const upload = async (name: string, file?: File) => {
    setProblem(null);
    try {
      const added = await client.addPlan(siteId, { name, image: file ? await preparePlanImage(file) : undefined });
      await reload();
      setChosen(added.id);
    } catch (error) {
      report(error);
    }
  };
  const remove = (target: FloorPlan) => {
    if (!window.confirm(`Delete the plan "${target.name}" and its zones? The equipment stays in the site.`)) return;
    client.removePlan(target.id).then(reload).catch(report);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {plans.map((candidate) => (
          <Button key={candidate.id} size="sm" variant={candidate.id === plan?.id ? "default" : "secondary"} onClick={() => setChosen(candidate.id)}>{candidate.name}</Button>
        ))}
        {plan && canEdit && <Button size="sm" variant="ghost" onClick={() => remove(plan)}><Trash2 /> Delete plan</Button>}
      </div>
      {canEdit && <NewPlan onAdd={upload} />}
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      {plan ? (
        <PlanCanvas key={plan.id} plan={plan} doc={doc} canEdit={canEdit} change={change} selected={selected} onSelect={onSelect}
          statusOf={(deviceId) => devices.find((device) => device.id === deviceId)?.status} />
      ) : <p className="text-muted-foreground">No building plan yet. Add one with a picture of the floor, or an empty grid to draw on.</p>}
    </div>
  );
}

function NewPlan({ onAdd }: { onAdd: (name: string, file?: File) => Promise<void> }) {
  const [name, setName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <form className="flex flex-wrap items-center gap-2" aria-label="New building plan"
      onSubmit={(event) => {
        event.preventDefault();
        void onAdd(name.trim(), fileRef.current?.files?.[0]).then(() => {
          setName("");
          if (fileRef.current) fileRef.current.value = "";
        });
      }}>
      <Input className="w-52" aria-label="Plan name" placeholder="Ground floor" required maxLength={64} value={name} onChange={(event) => setName(event.target.value)} />
      <Input ref={fileRef} className="w-64" type="file" accept="image/*" aria-label="Picture of the floor (optional)" />
      <Button type="submit" size="sm" disabled={!name.trim()}><Plus /> Add plan</Button>
    </form>
  );
}

interface CanvasProps extends Omit<Props, "siteId"> {
  plan: FloorPlan;
  statusOf: (deviceId: string) => keyof typeof STATUS_COLORS | undefined;
}

function PlanCanvas({ plan, doc, canEdit, change, selected, onSelect, statusOf }: CanvasProps) {
  const { client } = useFleet();
  const [picture, setPicture] = useState<{ url: string; height: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [dragged, setDragged] = useState<(Point & { id: string }) | null>(null);
  const [drawn, setDrawn] = useState<{ from: Point; to: Point } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const height = picture?.height ?? GRID_HEIGHT;

  useEffect(() => {
    if (!plan.hasImage) return;
    client.getPlanImage(plan.id).then(({ image }) => {
      const url = `data:image/${image.startsWith("/9j/") ? "jpeg" : "png"};base64,${image}`;
      const probe = new Image();
      probe.onload = () => setPicture({ url, height: (WIDTH * probe.height) / probe.width });
      probe.src = url;
    }).catch(() => undefined); // the grid stays, the equipment is still usable
  }, [client, plan.id, plan.hasImage]);

  /** Where the pointer is, as shares of the plan. */
  const at = (event: PointerEvent): Point => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svgRef.current!.getScreenCTM()!.inverse());
    const share = (value: number) => Math.min(1, Math.max(0, value));
    return { x: share(point.x / WIDTH), y: share(point.y / height) };
  };
  const move = (event: PointerEvent) => {
    if (dragged) setDragged({ id: dragged.id, ...at(event) });
    if (drawn) setDrawn({ from: drawn.from, to: at(event) });
  };
  const release = () => {
    if (dragged) change((current) => updateAsset(current, dragged.id, { x: dragged.x, y: dragged.y }));
    if (drawn) {
      const zone = rectOf(drawn.from, drawn.to);
      if (zone.width > MIN_ZONE && zone.height > MIN_ZONE) {
        change((current) => ({ ...current, zones: [...current.zones, { id: newId("zone"), planId: plan.id, name: `Zone ${current.zones.length + 1}`, line: "dashed", ...zone }] }));
        setIsDrawing(false);
      }
    }
    setDragged(null);
    setDrawn(null);
  };

  const placed = doc.assets.filter((asset) => asset.planId === plan.id);
  const unplaced = doc.assets.filter((asset) => !asset.planId && !asset.rackId);
  const zones = doc.zones.filter((zone) => zone.planId === plan.id);
  const place = (id: string) => change((current) => updateAsset(current, id, { planId: plan.id, x: 0.5, y: 0.5 }));

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_16rem]">
      <svg ref={svgRef} viewBox={`0 0 ${WIDTH} ${height}`} className={cn("w-full touch-none border bg-[#0b0d12] select-none", isDrawing && "cursor-crosshair")}
        role="group" aria-label={`Plan ${plan.name}`}
        onPointerDown={(event) => isDrawing && setDrawn({ from: at(event), to: at(event) })}
        onPointerMove={move} onPointerUp={release} onPointerLeave={release}>
        <defs>
          <pattern id="plan-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#2a2f3d" /></pattern>
        </defs>
        <rect width={WIDTH} height={height} fill="url(#plan-grid)" />
        {picture && <image href={picture.url} width={WIDTH} height={height} />}
        {zones.map((zone) => (
          <g key={zone.id}>
            <rect x={zone.x * WIDTH} y={zone.y * height} width={zone.width * WIDTH} height={zone.height * height} fill="#7f9bff" fillOpacity={0.08}
              stroke="#7f9bff" strokeWidth={3} strokeDasharray={zone.line === "dashed" ? "14 8" : "2 7"} strokeLinecap="round" />
            <text x={zone.x * WIDTH + 8} y={zone.y * height + 22} fill="#7f9bff" fontSize={18} className="font-mono">{zone.name}</text>
          </g>
        ))}
        {drawn && <rect {...scaled(rectOf(drawn.from, drawn.to), height)} fill="none" stroke="#ffb020" strokeWidth={3} strokeDasharray="14 8" />}
        {placed.map((asset) => {
          const position = dragged?.id === asset.id ? dragged : { x: asset.x ?? 0.5, y: asset.y ?? 0.5 };
          const status = asset.deviceId ? statusOf(asset.deviceId) : undefined;
          return (
            <g key={asset.id} transform={`translate(${position.x * WIDTH} ${position.y * height})`} className="cursor-pointer" tabIndex={0} role="button" aria-label={`${asset.name} on the plan`}
              onPointerDown={() => {
                if (isDrawing) return;
                onSelect(asset.id);
                if (canEdit) setDragged({ id: asset.id, ...position });
              }}
              onKeyDown={(event) => event.key === "Enter" && onSelect(asset.id)}>
              <rect x={-13} y={-13} width={26} height={26} rx={asset.kind === "rack" ? 2 : 13} fill={ASSET_KINDS[asset.kind].color}
                stroke={selected === asset.id ? "#fff" : status ? STATUS_COLORS[status] : "#000"} strokeWidth={selected === asset.id || status ? 5 : 2} />
              <text y={32} textAnchor="middle" fill="#fff" stroke="#000" strokeWidth={4} paintOrder="stroke" fontSize={16} className="font-mono">{asset.name}</text>
            </g>
          );
        })}
      </svg>

      <div className="space-y-3">
        {canEdit && (
          <>
            <Button size="sm" className="w-full" variant={isDrawing ? "default" : "secondary"} aria-pressed={isDrawing} onClick={() => setIsDrawing((current) => !current)}>
              <SquareDashed /> {isDrawing ? "Drag over the plan" : "Draw a zone"}
            </Button>
            <AddAssetForm title="Add to this plan" withPrefabs onAdd={(kind, name, extra) => change((current) => addAsset(current, { ...extra, id: newId("asset"), kind, name, planId: plan.id, x: 0.5, y: 0.5 }))} />
            {unplaced.length > 0 && (
              <div className="space-y-1">
                <MonoLabel>Not placed yet</MonoLabel>
                {unplaced.map((asset) => <Button key={asset.id} size="sm" variant="ghost" className="w-full justify-start" onClick={() => place(asset.id)}><Plus /> {asset.name}</Button>)}
              </div>
            )}
          </>
        )}
        {zones.length > 0 && <MonoLabel>Zones</MonoLabel>}
        {zones.map((zone) => (
          <div key={zone.id} className="flex gap-1">
            <Input aria-label={`Name of ${zone.name}`} disabled={!canEdit} maxLength={64} defaultValue={zone.name} key={zone.name}
              onBlur={(event) => {
                const name = event.target.value.trim();
                if (name && name !== zone.name) change((current) => ({ ...current, zones: current.zones.map((z) => (z.id === zone.id ? { ...z, name } : z)) }));
              }} />
            {canEdit && (
              <>
                <Button size="sm" variant="outline" aria-label={`Line of ${zone.name}`}
                  onClick={() => change((current) => ({ ...current, zones: current.zones.map((z) => (z.id === zone.id ? { ...z, line: z.line === "dashed" ? "dotted" : "dashed" } : z)) }))}>
                  {zone.line === "dashed" ? "- -" : "···"}
                </Button>
                <Button size="icon" variant="ghost" aria-label={`Delete ${zone.name}`} onClick={() => change((current) => ({ ...current, zones: current.zones.filter((z) => z.id !== zone.id) }))}><Trash2 /></Button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const rectOf = (a: Point, b: Point) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });
const scaled = (rect: ReturnType<typeof rectOf>, height: number) => ({ x: rect.x * WIDTH, y: rect.y * height, width: rect.width * WIDTH, height: rect.height * height });
