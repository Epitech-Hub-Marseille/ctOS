import type { Asset, AssetKind } from "@ctos/contract";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ASSET_KINDS } from "@/lib/infrastructure";
import { fromPrefab, type Prefab } from "@/lib/ports";
import { LabelledSelect } from "./LabelledSelect";
import { PrefabSearch } from "./PrefabSearch";

interface Props {
  title: string;
  kinds?: AssetKind[];
  /** Offers to start from a UniFi model. */
  withPrefabs?: boolean;
  /** extra holds what a chosen model brings: model name, ports and rack height. */
  onAdd: (kind: AssetKind, name: string, extra: Partial<Asset>) => void;
}

export function AddAssetForm({ title, kinds = Object.keys(ASSET_KINDS) as AssetKind[], withPrefabs = false, onAdd }: Props) {
  const [kind, setKind] = useState<AssetKind>(kinds[0]!);
  const [name, setName] = useState("");
  const [prefab, setPrefab] = useState<Prefab | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const extra: Partial<Asset> = prefab ? fromPrefab(prefab) : {};
    onAdd(extra.kind ?? kind, name.trim(), extra);
    setName("");
    setPrefab(null);
  };
  return (
    <form onSubmit={submit} className="space-y-2 border bg-card p-4" aria-label={title}>
      <p className="text-sm font-semibold">{title}</p>
      {withPrefabs && (prefab
        ? <p className="flex items-center justify-between gap-2 text-sm">{prefab.name}<Button type="button" size="sm" variant="ghost" onClick={() => setPrefab(null)}>Change</Button></p>
        : <PrefabSearch onChoose={(chosen) => { setPrefab(chosen); setName((current) => current || chosen.name); }} />)}
      {!prefab && kinds.length > 1 && <LabelledSelect label="Kind" value={kind} onChange={(next) => setKind(next as AssetKind)} options={kinds.map((id) => [id, ASSET_KINDS[id].label])} />}
      <div className="space-y-1">
        <Label htmlFor={`new-${title}`}>Name</Label>
        <Input id={`new-${title}`} required maxLength={64} value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <Button type="submit" size="sm" disabled={!name.trim()}><Plus /> Add</Button>
    </form>
  );
}
