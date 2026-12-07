import type { Asset, Port, PortType } from "@ctos/contract";
import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fromPrefab, makePorts, MAX_PORTS, nextNumber, PORT_TYPES } from "@/lib/ports";
import { TextField } from "./Fields";
import { LabelledSelect } from "./LabelledSelect";
import { Modal } from "./Modal";
import { MonoLabel } from "./MonoLabel";
import { PrefabSearch } from "./PrefabSearch";

const TYPE_OPTIONS = Object.entries(PORT_TYPES).map(([id, { label }]) => [id, label]);

interface Props {
  asset: Asset;
  canEdit: boolean;
  onSave: (patch: Partial<Asset>) => void;
  onClose: () => void;
}

/** The ports of one piece of equipment: their designation, type and what they are for. */
export function PortsModal({ asset, canEdit, onSave, onClose }: Props) {
  const [ports, setPorts] = useState<Port[]>(asset.ports ?? []);
  const [model, setModel] = useState(asset.model ?? "");
  const set = (id: string, patch: Partial<Port>) => setPorts((current) => current.map((port) => (port.id === id ? { ...port, ...patch } : port)));
  const summary = Object.entries(PORT_TYPES)
    .map(([type, { label }]) => [label, ports.filter((port) => port.type === type).length] as const)
    .filter(([, count]) => count > 0);

  return (
    <Modal kind="Ports" title={asset.name} onClose={onClose}>
      <div className="space-y-5">
        <p className="text-sm">
          {ports.length} ports{summary.length > 0 && `: ${summary.map(([label, count]) => `${count}× ${label}`).join(", ")}`}
        </p>
        {canEdit && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 border p-3">
              <MonoLabel brackets>Start from a UniFi model</MonoLabel>
              <PrefabSearch onChoose={(prefab) => { const next = fromPrefab(prefab); setPorts(next.ports ?? []); setModel(prefab.name); }} />
              <p className="text-xs text-muted-foreground">Replaces the ports below. Check them against the data sheet.</p>
            </div>
            <AddPorts ports={ports} onAdd={(added) => setPorts((current) => [...current, ...added].slice(0, MAX_PORTS))} />
          </div>
        )}
        <TextField label="Model" maxLength={80} value={model} onChange={setModel} disabled={!canEdit} />
        <ul className="space-y-1">
          {ports.map((port) => (
            <li key={port.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
              <Input aria-label={`Designation of ${port.name}`} disabled={!canEdit} maxLength={40} className="font-mono" value={port.name} onChange={(event) => set(port.id, { name: event.target.value })} />
              <select aria-label={`Type of ${port.name}`} disabled={!canEdit} value={port.type} onChange={(event) => set(port.id, { type: event.target.value as PortType })}
                className="h-9 rounded-md border bg-popover px-2 text-sm">
                {TYPE_OPTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
              <Input aria-label={`Role of ${port.name}`} disabled={!canEdit} maxLength={40} placeholder="WAN, VLAN 10…" value={port.role ?? ""} onChange={(event) => set(port.id, { role: event.target.value || undefined })} />
              {canEdit && <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${port.name}`} onClick={() => setPorts((current) => current.filter((p) => p.id !== port.id))}><X /></Button>}
            </li>
          ))}
        </ul>
        {canEdit && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button disabled={ports.some((port) => !port.name.trim())}
              onClick={() => { onSave({ ports, model: model.trim() || undefined }); onClose(); }}>Save ports</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function AddPorts({ ports, onAdd }: { ports: Port[]; onAdd: (ports: Port[]) => void }) {
  const [type, setType] = useState<PortType>("gbe");
  const [count, setCount] = useState("24");
  const [prefix, setPrefix] = useState(PORT_TYPES.gbe.prefix);
  const add = (event: FormEvent) => {
    event.preventDefault();
    onAdd(makePorts(type, Number(count), prefix, nextNumber(ports, prefix)));
  };
  return (
    <form onSubmit={add} className="space-y-2 border p-3" aria-label="Add ports">
      <MonoLabel brackets>Add numbered ports</MonoLabel>
      <LabelledSelect label="Port type" value={type} onChange={(next) => { setType(next as PortType); setPrefix(PORT_TYPES[next as PortType].prefix); }} options={TYPE_OPTIONS} />
      <div className="grid grid-cols-[5rem_1fr] gap-2">
        <TextField label="How many" type="number" min={1} max={MAX_PORTS} value={count} onChange={setCount} />
        <TextField label="Designation prefix" maxLength={36} value={prefix} onChange={setPrefix} />
      </div>
      <Button type="submit" size="sm" disabled={!(Number(count) > 0)}><Plus /> Add ports</Button>
    </form>
  );
}
