import type { ApiKey, ClearanceGrant, ClearanceLevel, ClearanceLevelRequest, ClearancePreset, ClearanceScheme, ClearanceSubject, OrgUnit, Person } from "@ctos/contract";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useClearance } from "@/hooks/useClearance";
import { levelOptions } from "@/lib/clearance";
import { useFleet } from "@/state/FleetProvider";
import { ClearanceBadge } from "./ClearanceBadge";
import { ConfirmDialog, type Confirmation } from "./ConfirmDialog";
import { TextField } from "./Fields";
import { LabelledSelect } from "./LabelledSelect";
import { MonoLabel } from "./MonoLabel";

const SUBJECTS: Record<ClearanceSubject, string> = {
  role: "ctOS group",
  site: "Everyone of a site",
  department: "Department",
  person: "Person",
  api_key: "AI (API key)",
};
const GROUPS = [["viewer", "Viewer"], ["operator", "Operator"]];
const NEW_LEVEL = { code: "", name: "", color: "#7f9bff", rank: 0 };

/** The kinds of clearance with their levels, and who holds which where. Admins edit, operators read. */
export function ClearanceView({ units, people }: { units: OrgUnit[]; people: Person[] }) {
  const { client, user } = useFleet();
  const { scheme, problem, reload } = useClearance();
  const [failure, setFailure] = useState<string | null>(null);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const canEdit = user.role === "admin";
  // Only admins read the keys. Operators see a grant to a key as "deleted", which says no more than they may know.
  useEffect(() => {
    if (canEdit) client.listApiKeys().then(setKeys).catch(() => undefined);
  }, [client, canEdit]);

  const run = (work: () => Promise<unknown>) => {
    setFailure(null);
    return work().then(reload).catch((error: unknown) => setFailure(error instanceof Error ? error.message : String(error)));
  };

  return (
    <div className="space-y-8">
      {(problem || failure) && <Alert variant="destructive"><AlertDescription>{failure ?? problem}</AlertDescription></Alert>}
      <p className="max-w-3xl text-sm text-muted-foreground">
        Each kind of clearance has its own scale, and a person can hold a level in several. A site, department or project can require a level, set in its window:
        its contents are then only shown to people holding that level, or a higher one of the same kind. ctOS administrators always see everything, and that cannot be changed.
      </p>

      {canEdit && <NewKind presets={scheme.presets} taken={scheme.kinds.map((kind) => kind.name)} onPreset={(id) => run(() => client.applyClearancePreset(id))} onCreate={(name) => run(() => client.addClearanceKind(name))} />}
      {scheme.kinds.length === 0 && <p className="text-muted-foreground">No kind of clearance yet. Take a preset or create your own.</p>}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {scheme.kinds.map((kind) => {
          const levels = scheme.levels.filter((level) => level.kindId === kind.id);
          return (
            <section key={kind.id} aria-label={kind.name} className="space-y-2 border p-3">
              <KindHeader name={kind.name} canEdit={canEdit}
                onRename={(name) => run(() => client.renameClearanceKind(kind.id, name))} onRemove={() => run(() => client.removeClearanceKind(kind.id))} />
              <ul className="space-y-2">
                {levels.map((level) => (
                  <LevelRow key={level.id} level={level} canEdit={canEdit}
                    onSave={(next) => run(() => client.updateClearanceLevel(level.id, next))} onRemove={() => run(() => client.removeClearanceLevel(level.id))} />
                ))}
              </ul>
              {canEdit && <NewLevel kindId={kind.id} kindName={kind.name} nextRank={Math.max(-1, ...levels.map((l) => l.rank)) + 1} onAdd={(level) => run(() => client.addClearanceLevel(level))} />}
            </section>
          );
        })}
      </div>

      <section className="space-y-3">
        <MonoLabel brackets>Who holds what</MonoLabel>
        <ul className="space-y-2">
          <li className="flex flex-wrap items-center gap-3 border border-dashed p-3 text-sm">
            <span className="font-semibold">ctOS group · Admin</span>
            <span className="text-muted-foreground">sees everything, everywhere. Not editable.</span>
          </li>
          {scheme.grants.map((grant) => (
            <GrantRow key={grant.id} grant={grant} scheme={scheme} units={units} people={people} keys={keys} canEdit={canEdit} onRemove={() => run(() => client.revokeClearance(grant.id))} />
          ))}
        </ul>
        {canEdit && scheme.levels.length > 0 && <NewGrant scheme={scheme} units={units} people={people} keys={keys} onAdd={(grant) => run(() => client.grantClearance(grant))} />}
      </section>
    </div>
  );
}

interface NewKindProps {
  presets: ClearancePreset[];
  taken: string[];
  onPreset: (presetId: string) => void;
  onCreate: (name: string) => Promise<void>;
}

function NewKind({ presets, taken, onPreset, onCreate }: NewKindProps) {
  const [preset, setPreset] = useState<string | undefined>();
  const [name, setName] = useState("");
  return (
    <div className="flex flex-wrap items-end gap-6 border bg-card p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-72">
          <LabelledSelect label="Preset kind" value={preset} onChange={setPreset} options={presets.filter((p) => !taken.includes(p.name)).map((p) => [p.id, p.name])} />
        </div>
        <Button disabled={!preset} onClick={() => { onPreset(preset!); setPreset(undefined); }}><Plus /> Add preset</Button>
      </div>
      <form className="flex flex-wrap items-end gap-2" aria-label="New kind" onSubmit={(event) => { event.preventDefault(); void onCreate(name.trim()).then(() => setName("")); }}>
        <TextField className="w-56" label="Or your own kind" placeholder="General" required maxLength={64} value={name} onChange={setName} />
        <Button type="submit" variant="secondary" disabled={!name.trim()}>Create kind</Button>
      </form>
    </div>
  );
}

function KindHeader({ name, canEdit, onRename, onRemove }: { name: string; canEdit: boolean; onRename: (name: string) => Promise<void>; onRemove: () => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  return (
    <div className="flex items-center gap-2">
      {draft === null ? <h2 className="min-w-0 flex-1 text-2xl break-words">{name}</h2>
        : <TextField className="flex-1" label={`New name of ${name}`} maxLength={64} value={draft} onChange={setDraft} />}
      {canEdit && (draft === null
        ? <Button size="icon" variant="ghost" aria-label={`Rename ${name}`} onClick={() => setDraft(name)}><Pencil /></Button>
        : <Button size="icon" aria-label="Save name" disabled={!draft.trim()} onClick={() => void onRename(draft.trim()).then(() => setDraft(null))}><Check /></Button>)}
      {canEdit && (
        <Button size="icon" variant="ghost" aria-label={`Delete ${name}`}
          onClick={() => setConfirmation({ tone: "red", title: `Delete ${name}`, confirmLabel: "Delete", description: "The kind and its levels are deleted. This is refused while one of them is granted or required.", onConfirm: onRemove })}>
          <Trash2 />
        </Button>
      )}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}

type LevelDraft = Omit<ClearanceLevelRequest, "kindId">;

function LevelFields({ value, onChange }: { value: LevelDraft; onChange: (value: LevelDraft) => void }) {
  return (
    <>
      <TextField className="w-24" label="Code" required maxLength={8} value={value.code} onChange={(code) => onChange({ ...value, code })} />
      <TextField className="min-w-40 flex-1" label="Name" required maxLength={64} value={value.name} onChange={(name) => onChange({ ...value, name })} />
      <TextField className="w-24" label="Rank" type="number" min={0} max={1000} value={String(value.rank)} onChange={(rank) => onChange({ ...value, rank: Number(rank) })} />
      <TextField className="w-20" label="Colour" type="color" value={value.color} onChange={(color) => onChange({ ...value, color })} />
    </>
  );
}

function LevelRow({ level, canEdit, onSave, onRemove }: { level: ClearanceLevel; canEdit: boolean; onSave: (level: ClearanceLevelRequest) => Promise<void>; onRemove: () => void }) {
  const [draft, setDraft] = useState<ClearanceLevelRequest | null>(null);
  if (draft) {
    return (
      <li>
        <form className="flex flex-wrap items-end gap-2 border bg-card p-3" aria-label={`Edit level ${level.code}`}
          onSubmit={(event) => { event.preventDefault(); void onSave(draft).then(() => setDraft(null)); }}>
          <LevelFields value={draft} onChange={(next) => setDraft({ ...next, kindId: level.kindId })} />
          <Button type="submit" size="icon" aria-label="Save level"><Check /></Button>
        </form>
      </li>
    );
  }
  const { id: _id, ...rest } = level;
  return (
    <li className="flex items-center gap-3 border bg-card p-3">
      <span className="w-10 shrink-0 font-mono text-xs text-muted-foreground">{level.rank}</span>
      <ClearanceBadge level={level} />
      {canEdit && (
        <span className="ml-auto flex">
          <Button size="icon" variant="ghost" aria-label={`Edit ${level.code}`} onClick={() => setDraft(rest)}><Pencil /></Button>
          <Button size="icon" variant="ghost" aria-label={`Delete ${level.code}`} onClick={onRemove}><Trash2 /></Button>
        </span>
      )}
    </li>
  );
}

function NewLevel({ kindId, kindName, nextRank, onAdd }: { kindId: string; kindName: string; nextRank: number; onAdd: (level: ClearanceLevelRequest) => Promise<void> }) {
  const [draft, setDraft] = useState(NEW_LEVEL);
  const [rank, setRank] = useState<number | null>(null);
  const value = { ...draft, rank: rank ?? nextRank };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onAdd({ ...value, kindId }).then(() => { setDraft(NEW_LEVEL); setRank(null); });
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2 border p-3" aria-label={`New level of ${kindName}`}>
      <LevelFields value={value} onChange={(next) => { setDraft(next); if (next.rank !== value.rank) setRank(next.rank); }} />
      <Button type="submit" disabled={!value.code.trim() || !value.name.trim()}><Plus /> Add level</Button>
    </form>
  );
}

interface Lookups {
  units: OrgUnit[];
  people: Person[];
  keys: ApiKey[];
}

/** The things of one kind that can be given a level. */
function choices(subject: ClearanceSubject, { units, people, keys }: Lookups): string[][] {
  if (subject === "role") return GROUPS;
  if (subject === "api_key") return keys.filter((key) => key.scopes.includes("ai:shell") && !key.revokedAt).map((key) => [key.id, key.name]);
  if (subject === "person") return people.map((person) => [person.id, person.name]);
  const siteName = (id?: string) => units.find((unit) => unit.id === id)?.name ?? "no site";
  return units.filter((unit) => unit.kind === subject).map((unit) => [unit.id, subject === "department" ? `${unit.name} · ${siteName(unit.parentId)}` : unit.name]);
}

function GrantRow({ grant, scheme, units, people, keys, canEdit, onRemove }: Lookups & { grant: ClearanceGrant; scheme: ClearanceScheme; canEdit: boolean; onRemove: () => void }) {
  const level = scheme.levels.find((candidate) => candidate.id === grant.levelId);
  const kind = scheme.kinds.find((candidate) => candidate.id === level?.kindId);
  const who = choices(grant.subject, { units, people, keys }).find(([id]) => id === grant.subjectId)?.[1] ?? "deleted";
  const where = grant.siteId ? units.find((unit) => unit.id === grant.siteId)?.name ?? "deleted site" : "Intersite (every site)";
  return (
    <li className="flex flex-wrap items-center gap-3 border bg-card p-3 text-sm">
      <span className="font-semibold">{SUBJECTS[grant.subject]} · {who}</span>
      <span className="text-muted-foreground">{kind?.name}</span>
      {level && <ClearanceBadge level={level} />}
      <span className="text-muted-foreground">{where}</span>
      {canEdit && <Button size="icon" variant="ghost" className="ml-auto" aria-label={`Remove the level of ${who}`} onClick={onRemove}><Trash2 /></Button>}
    </li>
  );
}

function NewGrant({ scheme, units, people, keys, onAdd }: Lookups & { scheme: ClearanceScheme; onAdd: (grant: Omit<ClearanceGrant, "id">) => Promise<void> }) {
  const [subject, setSubject] = useState<ClearanceSubject>("role");
  const [subjectId, setSubjectId] = useState<string | undefined>();
  const [levelId, setLevelId] = useState<string | undefined>();
  const [siteId, setSiteId] = useState<string | undefined>();

  const choose = (id: string | undefined) => {
    setSubjectId(id);
    // The people of a site, or of one of its departments, are usually cleared for that site.
    if (subject === "site") setSiteId(id);
    if (subject === "department") setSiteId(units.find((unit) => unit.id === id)?.parentId);
  };
  return (
    <form className="grid items-end gap-2 border p-3 md:grid-cols-5" aria-label="New grant"
      onSubmit={(event) => { event.preventDefault(); void onAdd({ subject, subjectId: subjectId!, levelId: levelId!, siteId }).then(() => setSubjectId(undefined)); }}>
      <LabelledSelect label="Give to" value={subject} onChange={(next) => { setSubject(next as ClearanceSubject); setSubjectId(undefined); setSiteId(undefined); }} options={Object.entries(SUBJECTS)} />
      <LabelledSelect label="Which" value={subjectId} onChange={choose} options={choices(subject, { units, people, keys })} />
      <LabelledSelect label="Level" value={levelId} onChange={setLevelId} options={levelOptions(scheme)} />
      <LabelledSelect label="Where" value={siteId} none="Intersite (every site)" onChange={setSiteId} options={units.filter((unit) => unit.kind === "site").map((unit) => [unit.id, `Only ${unit.name}`])} />
      <Button type="submit" disabled={!subjectId || !levelId}><Plus /> Grant</Button>
    </form>
  );
}
