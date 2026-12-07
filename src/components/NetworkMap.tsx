import type { LinkMedium, SiteInfrastructure } from "@ctos/contract";
import { Cable, Trash2 } from "lucide-react";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { layoutGraph } from "@/lib/graph";
import { ASSET_KINDS, MEDIA, newId, STATUS_COLORS, updateAsset } from "@/lib/infrastructure";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";
import { ConnectModal } from "./ConnectModal";
import { MonoLabel } from "./MonoLabel";

const VIEW = { width: 1200, height: 700 };

interface Props {
  doc: SiteInfrastructure;
  canEdit: boolean;
  change: (update: (doc: SiteInfrastructure) => SiteInfrastructure) => void;
  selected: string | null;
  onSelect: (assetId: string) => void;
}

/** What is wired to what. With "Connect", click one piece of equipment and then another. */
export function NetworkMap({ doc, canEdit, change, selected, onSelect }: Props) {
  const { devices } = useFleet();
  const [medium, setMedium] = useState<LinkMedium | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);
  const [dragged, setDragged] = useState<{ id: string; x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const nodes = doc.assets.filter((asset) => asset.kind !== "rack");

  // Equipment never moved by hand is placed automatically.
  const automatic = useMemo(
    () => layoutGraph({ nodes: nodes.map((asset) => ({ id: asset.id, kind: "system", label: asset.name })), links: doc.links.map((link) => ({ source: link.from, target: link.to })) }),
    [nodes.map((asset) => asset.id).join(), doc.links.length],
  );
  const positionOf = (id: string) => {
    if (dragged?.id === id) return dragged;
    const asset = doc.assets.find((candidate) => candidate.id === id);
    if (asset?.netX !== undefined && asset.netY !== undefined) return { x: asset.netX, y: asset.netY };
    return automatic.get(id) ?? { x: 0, y: 0 };
  };

  const connect = (id: string) => {
    if (!from || from === id) return setFrom(from === id ? null : id);
    // Two pieces of equipment may be joined by several cables, each in its own ports.
    setPending({ from, to: id });
    setFrom(null);
  };
  const press = (id: string) => {
    setLinkId(null);
    if (medium) return connect(id);
    onSelect(id);
    if (canEdit) setDragged({ id, ...positionOf(id) });
  };
  const move = (event: PointerEvent) => {
    if (!dragged) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svgRef.current!.getScreenCTM()!.inverse());
    setDragged({ id: dragged.id, x: Math.round(point.x), y: Math.round(point.y) });
  };
  const release = () => {
    if (dragged) change((current) => updateAsset(current, dragged.id, { netX: dragged.x, netY: dragged.y }));
    setDragged(null);
  };
  const link = doc.links.find((candidate) => candidate.id === linkId);
  const assetOf = (id: string) => doc.assets.find((asset) => asset.id === id);
  const nameOf = (id: string) => assetOf(id)?.name ?? id;
  const endName = (id: string, portId?: string) => {
    const port = assetOf(id)?.ports?.find((candidate) => candidate.id === portId);
    return port ? `${nameOf(id)} ${port.name}` : nameOf(id);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && <MonoLabel><Cable className="mr-1 inline size-3" />Connect with</MonoLabel>}
        {canEdit && (Object.keys(MEDIA) as LinkMedium[]).map((id) => (
          <Button key={id} size="sm" variant={medium === id ? "default" : "secondary"} aria-pressed={medium === id}
            onClick={() => { setMedium(medium === id ? null : id); setFrom(null); }}>
            <span className="h-0.5 w-5" style={{ background: MEDIA[id].color }} /> {MEDIA[id].label}
          </Button>
        ))}
        {medium && <span className="text-sm text-muted-foreground" role="status">{from ? `Now click what ${nameOf(from)} connects to` : "Click the first piece of equipment"}</span>}
        {link && canEdit && (
          <Button size="sm" variant="destructive" className="ml-auto" onClick={() => { change((current) => ({ ...current, links: current.links.filter((l) => l.id !== link.id) })); setLinkId(null); }}>
            <Trash2 /> Remove {nameOf(link.from)} to {nameOf(link.to)}
          </Button>
        )}
      </div>
      {nodes.length === 0 ? <p className="text-muted-foreground">No equipment yet. Add it on a plan or in a rack.</p> : (
        <svg ref={svgRef} viewBox={`${-VIEW.width / 2} ${-VIEW.height / 2} ${VIEW.width} ${VIEW.height}`} className="w-full touch-none border bg-[#0b0d12] select-none"
          role="group" aria-label="Network map" onPointerMove={move} onPointerUp={release} onPointerLeave={release}>
          {doc.links.filter((l) => nodes.some((n) => n.id === l.from) && nodes.some((n) => n.id === l.to)).map((l) => {
            const a = positionOf(l.from);
            const b = positionOf(l.to);
            const style = MEDIA[l.medium];
            return (
              <g key={l.id} className="cursor-pointer" onClick={() => setLinkId(l.id)} role="button" tabIndex={0} aria-label={`${style.label} from ${nameOf(l.from)} to ${nameOf(l.to)}`}
                onKeyDown={(event) => event.key === "Enter" && setLinkId(l.id)}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={18} />
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={linkId === l.id ? "#fff" : style.color} strokeWidth={style.width} strokeDasharray={style.dash} />
                <title>{`${endName(l.from, l.fromPort)} ↔ ${endName(l.to, l.toPort)} · ${style.label}${l.label ? ` · ${l.label}` : ""}`}</title>
              </g>
            );
          })}
          {nodes.map((asset) => {
            const { x, y } = positionOf(asset.id);
            const status = devices.find((device) => device.id === asset.deviceId)?.status;
            return (
              <g key={asset.id} transform={`translate(${x} ${y})`} className={cn("cursor-pointer outline-none")} tabIndex={0} role="button" aria-label={`${asset.name} on the network`}
                onPointerDown={() => press(asset.id)} onKeyDown={(event) => event.key === "Enter" && (medium ? connect(asset.id) : onSelect(asset.id))}>
                <circle r={18} fill={ASSET_KINDS[asset.kind].color} stroke={from === asset.id || selected === asset.id ? "#fff" : status ? STATUS_COLORS[status] : "#000"} strokeWidth={from === asset.id || selected === asset.id || status ? 5 : 2} />
                <text y={38} textAnchor="middle" fill="#fff" fontSize={15} className="font-mono">{asset.name}</text>
                {asset.address && <text y={56} textAnchor="middle" fill="#9b9b9b" fontSize={12} className="font-mono">{asset.address}</text>}
              </g>
            );
          })}
        </svg>
      )}
      {doc.links.length > 0 && (
        <ul className="grid gap-2 xl:grid-cols-2" aria-label="Connections">
          {doc.links.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={() => setLinkId(l.id)} className={cn("flex w-full flex-wrap items-center gap-x-3 gap-y-1 border bg-card p-3 text-left text-sm", linkId === l.id && "border-primary")}>
                <span className="h-0.5 w-6" style={{ background: MEDIA[l.medium].color }} />
                <span className="break-all">{endName(l.from, l.fromPort)} ↔ {endName(l.to, l.toPort)}</span>
                <span className="font-mono text-xs text-muted-foreground">{MEDIA[l.medium].label}{l.label ? ` · ${l.label}` : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {pending && assetOf(pending.from) && assetOf(pending.to) && (
        <ConnectModal from={assetOf(pending.from)!} to={assetOf(pending.to)!} links={doc.links} medium={medium ?? "copper"} onClose={() => setPending(null)}
          onConnect={(details) => {
            change((current) => ({ ...current, links: [...current.links, { id: newId("link"), from: pending.from, to: pending.to, ...details }] }));
            setPending(null);
          }} />
      )}
    </div>
  );
}
