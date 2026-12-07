import type { Asset, AssetKind } from "@ctos/contract";
import { Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ASSET_KINDS } from "@/lib/infrastructure";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";
import { LabelledSelect } from "./LabelledSelect";
import { PortsModal } from "./PortsModal";

interface Props {
  asset: Asset;
  racks: Asset[];
  canEdit: boolean;
  onSave: (patch: Partial<Asset>) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** The details of one piece of equipment, wherever it was clicked. */
export function AssetPanel({ asset, racks, canEdit, onSave, onRemove, onClose }: Props) {
  const { devices } = useFleet();
  const [draft, setDraft] = useState(asset);
  const [showPorts, setShowPorts] = useState(false);
  const set = (patch: Partial<Asset>) => setDraft((current) => ({ ...current, ...patch }));
  const device = devices.find((candidate) => candidate.id === asset.deviceId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave({
      name: draft.name.trim() || asset.name,
      kind: draft.kind,
      address: draft.address?.trim() || undefined,
      notes: draft.notes?.trim() || undefined,
      deviceId: draft.deviceId,
      units: draft.units,
      rackId: draft.rackId,
      unit: draft.rackId ? (draft.unit ?? 1) : undefined,
    });
  };
  const number = (key: "unit" | "units", label: string) => (
    <div className="space-y-1">
      <Label htmlFor={`asset-${key}`}>{label}</Label>
      <Input id={`asset-${key}`} type="number" min={1} max={60} value={draft[key] ?? ""} onChange={(event) => set({ [key]: event.target.value ? Number(event.target.value) : undefined })} />
    </div>
  );

  return (
    <div className="space-y-3 border bg-card p-4">
      <div className="flex items-center justify-between">
        <MonoLabel brackets>{ASSET_KINDS[asset.kind].label}</MonoLabel>
        <Button size="icon" variant="ghost" aria-label="Close details" onClick={onClose}><X /></Button>
      </div>
      {device && <p className="text-sm">Live: {device.name} is {device.status}</p>}
      {asset.model && <p className="text-sm text-muted-foreground">{asset.model}</p>}
      {asset.kind !== "rack" && <Button type="button" size="sm" variant="secondary" className="w-full" onClick={() => setShowPorts(true)}>Ports ({asset.ports?.length ?? 0})</Button>}
      {showPorts && <PortsModal asset={asset} canEdit={canEdit} onSave={onSave} onClose={() => setShowPorts(false)} />}
      <form onSubmit={submit} className="space-y-3">
        <fieldset disabled={!canEdit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="asset-name">Name</Label>
            <Input id="asset-name" required maxLength={64} value={draft.name} onChange={(event) => set({ name: event.target.value })} />
          </div>
          <LabelledSelect label="Kind" value={draft.kind} onChange={(kind) => set({ kind: kind as AssetKind })}
            options={Object.entries(ASSET_KINDS).map(([id, { label }]) => [id, label])} />
          <div className="space-y-1">
            <Label htmlFor="asset-address">IP or host name</Label>
            <Input id="asset-address" maxLength={120} value={draft.address ?? ""} onChange={(event) => set({ address: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="asset-notes">Notes</Label>
            <Input id="asset-notes" maxLength={300} value={draft.notes ?? ""} onChange={(event) => set({ notes: event.target.value })} />
          </div>
          <LabelledSelect label="ctOS device" value={draft.deviceId} none="None" onChange={(deviceId) => set({ deviceId })} options={devices.map((d) => [d.id, d.name])} />
          {draft.kind === "rack" ? number("units", "Rack units") : (
            <>
              <LabelledSelect label="Mounted in" value={draft.rackId} none="Not in a rack" onChange={(rackId) => set({ rackId })} options={racks.map((rack) => [rack.id, rack.name])} />
              {draft.rackId && <div className="grid grid-cols-2 gap-2">{number("unit", "Lowest unit")}{number("units", "Height (U)")}</div>}
            </>
          )}
        </fieldset>
        {canEdit && (
          <div className="flex justify-between">
            <Button type="button" size="sm" variant="destructive" onClick={onRemove}><Trash2 /> Remove</Button>
            <Button type="submit" size="sm">Save</Button>
          </div>
        )}
      </form>
    </div>
  );
}
