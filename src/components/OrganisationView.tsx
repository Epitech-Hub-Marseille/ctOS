import type { OrgUnit, OrgUnitKind, Person } from "@ctos/contract";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOrganisation } from "@/hooks/useOrganisation";
import { useFleet } from "@/state/FleetProvider";
import { ConfirmDialog, type Confirmation } from "./ConfirmDialog";
import { MonoLabel } from "./MonoLabel";
import { LabelledSelect } from "./LabelledSelect";

const KINDS: Record<OrgUnitKind, { label: string; parent?: OrgUnitKind; deleted: string }> = {
  region: { label: "Regional area", deleted: "Its sites stay, without a region." },
  site: { label: "Site or branch", parent: "region", deleted: "Its building plans, racks and network map are deleted with it. Departments stay." },
  department: { label: "Department", parent: "site", deleted: "It is also removed from the profiles that name it." },
};

/** Regional areas, their sites or branches, and the departments of those. */
export function OrganisationView({ people }: { people: Person[] }) {
  const { user } = useFleet();
  const { units, problem, reload } = useOrganisation();
  const canEdit = user.role === "admin";
  // Departments named on profiles that were never created here.
  const known = new Set(units.filter((u) => u.kind === "department").map((u) => u.name.toLowerCase()));
  const loose = [...new Set(people.flatMap((person) => person.departments))].filter((name) => !known.has(name.toLowerCase()));

  return (
    <div className="space-y-4">
      {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
      {canEdit && <NewUnit units={units} suggestions={loose} onCreated={reload} />}
      <div className="grid gap-4 lg:grid-cols-3">
        {(Object.keys(KINDS) as OrgUnitKind[]).map((kind) => (
          <section key={kind} aria-label={`${KINDS[kind].label}s`}>
            <MonoLabel brackets>{KINDS[kind].label}s</MonoLabel>
            <ul className="mt-2 space-y-2">
              {units.filter((unit) => unit.kind === kind).map((unit) => <UnitRow key={unit.id} unit={unit} units={units} canEdit={canEdit} onChanged={reload} />)}
            </ul>
          </section>
        ))}
      </div>
      {loose.length > 0 && <p className="text-sm text-muted-foreground">Named on profiles but not created yet: {loose.join(", ")}.</p>}
    </div>
  );
}

function NewUnit({ units, suggestions, onCreated }: { units: OrgUnit[]; suggestions: string[]; onCreated: () => void }) {
  const { client } = useFleet();
  const [kind, setKind] = useState<OrgUnitKind>("region");
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState<string | undefined>();
  const [address, setAddress] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const parentKind = KINDS[kind].parent;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    client.createOrgUnit({ kind, name: name.trim(), parentId: parentKind ? parentId : undefined, address: kind === "site" ? address.trim() || undefined : undefined })
      .then(() => { setName(""); setAddress(""); onCreated(); })
      .catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  };

  return (
    <form onSubmit={submit} className="grid items-end gap-3 border bg-card p-4 md:grid-cols-5" aria-label="Create">
      <LabelledSelect label="Create a" value={kind} onChange={(next) => { setKind(next as OrgUnitKind); setParentId(undefined); }} options={Object.entries(KINDS).map(([id, { label }]) => [id, label])} />
      <div className="space-y-1">
        <Label htmlFor="unit-name">Name</Label>
        <Input id="unit-name" required maxLength={48} list="unit-suggestions" value={name} onChange={(event) => setName(event.target.value)} />
        <datalist id="unit-suggestions">{kind === "department" && suggestions.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      {parentKind ? <LabelledSelect label={`In ${KINDS[parentKind].label.toLowerCase()}`} value={parentId} none="None" onChange={setParentId} options={units.filter((u) => u.kind === parentKind).map((u) => [u.id, u.name])} /> : <span />}
      {kind === "site" ? (
        <div className="space-y-1"><Label htmlFor="unit-address">Address</Label><Input id="unit-address" maxLength={200} value={address} onChange={(event) => setAddress(event.target.value)} /></div>
      ) : <span />}
      <Button type="submit" disabled={!name.trim()}><Plus /> Create</Button>
      {problem && <p role="alert" className="text-sm text-destructive md:col-span-5">{problem}</p>}
    </form>
  );
}

function UnitRow({ unit, units, canEdit, onChanged }: { unit: OrgUnit; units: OrgUnit[]; canEdit: boolean; onChanged: () => void }) {
  const { client } = useFleet();
  const [name, setName] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { parent: parentKind, deleted } = KINDS[unit.kind];

  const run = (work: () => Promise<unknown>) => {
    setProblem(null);
    work().then(() => { setName(null); onChanged(); }).catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  };
  const save = (patch: Partial<OrgUnit>) => {
    const { id, ...current } = unit;
    run(() => client.updateOrgUnit(id, { ...current, ...patch }));
  };

  return (
    <li className="space-y-2 border bg-card p-3">
      <div className="flex items-center gap-2">
        {name === null ? <p className="min-w-0 flex-1 truncate font-semibold">{unit.name}</p>
          : <Input aria-label={`New name of ${unit.name}`} autoFocus maxLength={48} value={name} onChange={(event) => setName(event.target.value)} />}
        {canEdit && (name === null
          ? <Button size="icon" variant="ghost" aria-label={`Rename ${unit.name}`} onClick={() => setName(unit.name)}><Pencil /></Button>
          : <Button size="icon" aria-label="Save name" disabled={!name.trim()} onClick={() => save({ name: name.trim() })}><Check /></Button>)}
        {canEdit && (
          <Button size="icon" variant="ghost" aria-label={`Delete ${unit.name}`}
            onClick={() => setConfirmation({ tone: "red", title: `Delete ${unit.name}`, confirmLabel: "Delete", description: deleted, onConfirm: () => run(() => client.removeOrgUnit(unit.id)) })}>
            <Trash2 />
          </Button>
        )}
      </div>
      {unit.address && <p className="text-xs text-muted-foreground">{unit.address}</p>}
      {parentKind && (canEdit
        ? <LabelledSelect label={KINDS[parentKind].label} value={unit.parentId} none="None" onChange={(parentId) => save({ parentId })} options={units.filter((u) => u.kind === parentKind).map((u) => [u.id, u.name])} />
        : <MonoLabel>{units.find((u) => u.id === unit.parentId)?.name ?? "Not placed"}</MonoLabel>)}
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </li>
  );
}
