import type { AssetKind } from "@ctos/contract";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ASSET_KINDS } from "@/lib/infrastructure";
import { LabelledSelect } from "./LabelledSelect";

interface Props {
  title: string;
  kinds?: AssetKind[];
  onAdd: (kind: AssetKind, name: string) => void;
}

export function AddAssetForm({ title, kinds = Object.keys(ASSET_KINDS) as AssetKind[], onAdd }: Props) {
  const [kind, setKind] = useState<AssetKind>(kinds[0]!);
  const [name, setName] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onAdd(kind, name.trim());
    setName("");
  };
  return (
    <form onSubmit={submit} className="space-y-2 border bg-card p-4" aria-label={title}>
      <p className="text-sm font-semibold">{title}</p>
      {kinds.length > 1 && <LabelledSelect label="Kind" value={kind} onChange={(next) => setKind(next as AssetKind)} options={kinds.map((id) => [id, ASSET_KINDS[id].label])} />}
      <div className="space-y-1">
        <Label htmlFor={`new-${title}`}>Name</Label>
        <Input id={`new-${title}`} required maxLength={64} value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <Button type="submit" size="sm" disabled={!name.trim()}><Plus /> Add</Button>
    </form>
  );
}
