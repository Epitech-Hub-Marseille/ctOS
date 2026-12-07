import type { ClearanceGrant, ClearanceLevel, ClearanceLevelRequest, ClearanceSubject, OrgUnit, Person } from "@ctos/contract";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useClearance } from "@/hooks/useClearance";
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
};
const GROUPS = [["viewer", "Viewer"], ["operator", "Operator"]];
const NEW_LEVEL: ClearanceLevelRequest = { code: "", name: "", color: "#7f9bff", rank: 0 };

/** The clearance scale, and who holds which level where. Admins edit, operators read. */
export function ClearanceView({ units, people }: { units: OrgUnit[]; people: Person[] }) {
  const { client, user } = useFleet();
  const { scheme, problem, reload } = useClearance();
  const [failure, setFailure] = useState<string | null>(null);
  const [preset, setPreset] = useState<string | undefined>();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const canEdit = user.role === "admin";

  const run = (work: () => Promise<unknown>) => {
    setFailure(null);
    return work().then(reload).catch((error: unknown) => setFailure(error instanceof Error ? error.message : String(error)));
  };
  const applyPreset = () => {
    const chosen = scheme.presets.find((candidate) => candidate.id === preset)!;
    const apply = () => void run(() => client.applyClearancePreset(chosen.id));
    if (scheme.levels.length === 0) return apply();
    setConfirmation({ tone: "amber", title: "Replace the scale", confirmLabel: "Replace", description: `The ${scheme.levels.length} current levels are replaced by "${chosen.name}".`, onConfirm: apply });
  };

  return (
    <div className="space-y-8">
      {(problem || failure) && <Alert variant="destructive"><AlertDescription>{failure ?? problem}</AlertDescription></Alert>}
      <p className="max-w-3xl text-sm text-muted-foreground">
        A site, department or project can require a level, set in its window. Its contents are then only shown to people holding that level or a higher one there.
        ctOS administrators always see everything, and that cannot be changed.
      </p>

      <section className="space-y-3">
        <MonoLabel brackets>Levels, lowest first</MonoLabel>
        {canEdit && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-72"><LabelledSelect label="Preset scale" value={preset} onChange={setPreset} options={scheme.presets.map((p) => [p.id, p.name])} /></div>
            <Button variant="secondary" disabled={!preset} onClick={applyPreset}>Use this preset</Button>
          </div>
        )}
        <ul className="space-y-2">
          {scheme.levels.map((level) => (
            <LevelRow key={level.id} level={level} canEdit={canEdit}
              onSave={(next) => run(() => client.updateClearanceLevel(level.id, next))} onRemove={() => run(() => client.removeClearanceLevel(level.id))} />
          ))}
        </ul>
        {scheme.levels.length === 0 && <p className="text-muted-foreground">No level yet. Take a preset or add your own.</p>}
        {canEdit && <NewLevel nextRank={Math.max(-1, ...scheme.levels.map((l) => l.rank)) + 1} onAdd={(level) => run(() => client.addClearanceLevel(level))} />}
      </section>

      <section className="space-y-3">
        <MonoLabel brackets>Who holds what</MonoLabel>
        <ul className="space-y-2">
          <li className="flex flex-wrap items-center gap-3 border border-dashed p-3 text-sm">
            <span className="font-semibold">ctOS group · Admin</span>
            <span className="text-muted-foreground">sees everything, everywhere. Not editable.</span>
          </li>
          {scheme.grants.map((grant) => (
            <GrantRow key={grant.id} grant={grant} levels={scheme.levels} units={units} people={people} canEdit={canEdit} onRemove={() => run(() => client.revokeClearance(grant.id))} />
          ))}
        </ul>
        {canEdit && scheme.levels.length > 0 && <NewGrant levels={scheme.levels} units={units} people={people} onAdd={(grant) => run(() => client.grantClearance(grant))} />}
      </section>
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}

function LevelFields({ value, onChange }: { value: ClearanceLevelRequest; onChange: (value: ClearanceLevelRequest) => void }) {
  return (
    <>
      <TextField className="w-24" label="Code" required maxLength={8} value={value.code} onChange={(code) => onChange({ ...value, code })} />
      <TextField className="min-w-48 flex-1" label="Name" required maxLength={64} value={value.name} onChange={(name) => onChange({ ...value, name })} />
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
          <LevelFields value={draft} onChange={setDraft} />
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

function NewLevel({ nextRank, onAdd }: { nextRank: number; onAdd: (level: ClearanceLevelRequest) => Promise<void> }) {
  const [draft, setDraft] = useState(NEW_LEVEL);
  const [rank, setRank] = useState<number | null>(null);
  const value = { ...draft, rank: rank ?? nextRank };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onAdd(value).then(() => { setDraft(NEW_LEVEL); setRank(null); });
  };
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2 border p-3" aria-label="New level">
      <LevelFields value={value} onChange={(next) => { setDraft(next); if (next.rank !== value.rank) setRank(next.rank); }} />
      <Button type="submit" disabled={!value.code.trim() || !value.name.trim()}><Plus /> Add level</Button>
    </form>
  );
}

interface Lookups {
  units: OrgUnit[];
  people: Person[];
}

/** The things of one kind that can be given a level. */
function choices(subject: ClearanceSubject, { units, people }: Lookups): string[][] {
  if (subject === "role") return GROUPS;
  if (subject === "person") return people.map((person) => [person.id, person.name]);
  const siteName = (id?: string) => units.find((unit) => unit.id === id)?.name ?? "no site";
  return units.filter((unit) => unit.kind === subject).map((unit) => [unit.id, subject === "department" ? `${unit.name} · ${siteName(unit.parentId)}` : unit.name]);
}

function GrantRow({ grant, levels, units, people, canEdit, onRemove }: Lookups & { grant: ClearanceGrant; levels: ClearanceLevel[]; canEdit: boolean; onRemove: () => void }) {
  const level = levels.find((candidate) => candidate.id === grant.levelId);
  const who = choices(grant.subject, { units, people }).find(([id]) => id === grant.subjectId)?.[1] ?? "deleted";
  const where = grant.siteId ? units.find((unit) => unit.id === grant.siteId)?.name ?? "deleted site" : "Intersite (every site)";
  return (
    <li className="flex flex-wrap items-center gap-3 border bg-card p-3 text-sm">
      <span className="font-semibold">{SUBJECTS[grant.subject]} · {who}</span>
      {level && <ClearanceBadge level={level} />}
      <span className="text-muted-foreground">{where}</span>
      {canEdit && <Button size="icon" variant="ghost" className="ml-auto" aria-label={`Remove the level of ${who}`} onClick={onRemove}><Trash2 /></Button>}
    </li>
  );
}

function NewGrant({ levels, units, people, onAdd }: Lookups & { levels: ClearanceLevel[]; onAdd: (grant: Omit<ClearanceGrant, "id">) => Promise<void> }) {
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
      <LabelledSelect label="Which" value={subjectId} onChange={choose} options={choices(subject, { units, people })} />
      <LabelledSelect label="Level" value={levelId} onChange={setLevelId} options={levels.map((level) => [level.id, `${level.code} · ${level.name}`])} />
      <LabelledSelect label="Where" value={siteId} none="Intersite (every site)" onChange={setSiteId} options={units.filter((unit) => unit.kind === "site").map((unit) => [unit.id, `Only ${unit.name}`])} />
      <Button type="submit" disabled={!subjectId || !levelId}><Plus /> Grant</Button>
    </form>
  );
}
