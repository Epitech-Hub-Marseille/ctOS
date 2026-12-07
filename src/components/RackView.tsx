import type { Asset, AssetKind, SiteInfrastructure } from "@ctos/contract";
import { useState } from "react";
import { addAsset, ASSET_KINDS, DEFAULT_RACK_UNITS, firstFreeUnit, newId } from "@/lib/infrastructure";
import { cn } from "@/lib/utils";
import { AddAssetForm } from "./AddAssetForm";

const MOUNTABLE: AssetKind[] = ["server", "switch", "router", "firewall", "patch_panel", "ups", "other"];
const UNIT_HEIGHT_PX = 18;

interface Props {
  doc: SiteInfrastructure;
  canEdit: boolean;
  change: (update: (doc: SiteInfrastructure) => SiteInfrastructure) => void;
  selected: string | null;
  onSelect: (assetId: string) => void;
}

/** The server racks of a site, drawn from the top unit down to unit 1. */
export function RackView({ doc, canEdit, change, selected, onSelect }: Props) {
  const racks = doc.assets.filter((asset) => asset.kind === "rack");
  return (
    <div className="flex flex-wrap items-start gap-6">
      {racks.map((rack) => <Rack key={rack.id} rack={rack} doc={doc} canEdit={canEdit} change={change} selected={selected} onSelect={onSelect} />)}
      {canEdit && (
        <div className="w-60">
          <AddAssetForm title="New server rack" kinds={["rack"]} onAdd={(kind, name) => change((current) => addAsset(current, { id: newId("asset"), kind, name, units: DEFAULT_RACK_UNITS }))} />
        </div>
      )}
      {racks.length === 0 && !canEdit && <p className="text-muted-foreground">No server rack is recorded for this site.</p>}
    </div>
  );
}

function Rack({ rack, doc, canEdit, change, selected, onSelect }: Props & { rack: Asset }) {
  const [full, setFull] = useState(false);
  const units = rack.units ?? DEFAULT_RACK_UNITS;
  const mounted = doc.assets.filter((asset) => asset.rackId === rack.id && asset.unit !== undefined);

  const mount = (kind: AssetKind, name: string, extra: Partial<Asset>) => {
    const height = extra.units ?? 1;
    const unit = firstFreeUnit(doc.assets, rack, height);
    setFull(unit === null);
    if (unit !== null) change((current) => addAsset(current, { ...extra, id: newId("asset"), kind, name, rackId: rack.id, unit, units: height }));
  };

  return (
    <section className="w-72 space-y-2" aria-label={`Rack ${rack.name}`}>
      <button type="button" onClick={() => onSelect(rack.id)} className={cn("w-full border bg-card px-3 py-2 text-left font-semibold hover:border-primary", selected === rack.id && "border-primary")}>
        {rack.name} <span className="font-mono text-xs text-muted-foreground">{units}U · {mounted.length} installed</span>
      </button>
      <div className="grid border-4 border-[#3a3a3a] bg-[#0b0d12]" style={{ gridTemplateColumns: "2rem 1fr", gridTemplateRows: `repeat(${units}, ${UNIT_HEIGHT_PX}px)` }}>
        {Array.from({ length: units }, (_, row) => (
          <span key={row} className="border-b border-r border-[#222] pr-1 text-right font-mono text-[9px] leading-[17px] text-muted-foreground" style={{ gridColumn: 1, gridRow: row + 1 }}>{units - row}</span>
        ))}
        {mounted.map((asset) => {
          const height = asset.units ?? 1;
          return (
            <button key={asset.id} type="button" onClick={() => onSelect(asset.id)}
              className={cn("flex items-center gap-2 truncate border border-black px-2 text-left font-mono text-[11px] text-black", selected === asset.id && "outline-2 outline-white")}
              style={{ gridColumn: 2, gridRow: `${units - (asset.unit! + height - 1) + 1} / span ${height}`, background: ASSET_KINDS[asset.kind].color }}>
              <span className="truncate font-bold">{asset.name}</span>
              <span className="truncate">{asset.address}</span>
            </button>
          );
        })}
      </div>
      {full && <p className="text-sm text-destructive">This rack is full.</p>}
      {canEdit && <AddAssetForm title={`Install in ${rack.name}`} kinds={MOUNTABLE} withPrefabs onAdd={mount} />}
    </section>
  );
}
