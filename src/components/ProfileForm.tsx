import type { OrgUnit, Person, PersonRequest, PersonRole } from "@ctos/contract";
import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { draftOf, toRequest, type ProfileDraft } from "@/lib/profileForm";
import { LinksEditor, TextArea, TextField } from "./Fields";
import { LabelledSelect } from "./LabelledSelect";

const ROLE_NAMES: Record<PersonRole, string> = { admin: "Admin", operator: "Operator", normal: "Normal" };

interface Props {
  /** The profile being changed, absent for a new one. */
  person?: Person;
  /** To choose a manager from. */
  people: Person[];
  units: OrgUnit[];
  onSave: (profile: PersonRequest) => Promise<void>;
  onCancel: () => void;
}

export function ProfileForm({ person, people, units, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<ProfileDraft>(() => draftOf(person));
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const set = <Key extends keyof ProfileDraft>(key: Key, value: ProfileDraft[Key]) => setDraft((current) => ({ ...current, [key]: value }));
  const setDetail = (index: number, part: "label" | "value", value: string) =>
    set("details", draft.details.map((detail, i) => (i === index ? { ...detail, [part]: value } : detail)));
  const departments = units.filter((unit) => unit.kind === "department");
  const siteName = (id?: string) => units.find((unit) => unit.id === id)?.name ?? "No site";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setProblem(null);
    try {
      await onSave(toRequest(draft));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setIsSaving(false);
    }
  };
  const text = (key: "name" | "email" | "title" | "phone" | "startDate" | "endDate" | "projects" | "systems", label: string, extra: object = {}) => (
    <TextField label={label} value={draft[key]} onChange={(value) => set(key, value)} {...extra} />
  );

  return (
    <form onSubmit={submit} className="space-y-6">
      <p className="text-xs text-muted-foreground">A profile holds no biometric data and needs no consent. Face recognition is activated separately, with the person's consent. The person can read everything written here.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {text("name", "Name *", { required: true, maxLength: 64 })}
        {text("email", "Email *", { required: true, type: "email", maxLength: 254 })}
        {text("title", "Title", { maxLength: 80 })}
        {text("phone", "Phone", { type: "tel", maxLength: 40 })}
        <div>
          {person?.account
            ? <TextField label="Role (from the account)" value={ROLE_NAMES[draft.role]} onChange={() => undefined} disabled />
            : <LabelledSelect label="Role" value={draft.role} onChange={(value) => set("role", value as PersonRole)} options={Object.entries(ROLE_NAMES)} />}
        </div>
        <LabelledSelect label="Reports to" value={draft.managerId || undefined} none="Nobody" onChange={(id) => set("managerId", id ?? "")}
          options={people.filter((p) => p.id !== person?.id).map((p) => [p.id, p.name])} />
        {text("startDate", "Start date", { type: "date" })}
        {text("endDate", "End date", { type: "date" })}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Departments</legend>
        {departments.length === 0 && <p className="text-sm text-muted-foreground">Create departments under Organisation first.</p>}
        <div className="flex flex-wrap gap-2">
          {departments.map((department) => {
            const isIn = draft.departmentIds.includes(department.id);
            return (
              <Button key={department.id} type="button" size="sm" variant={isIn ? "default" : "outline"} aria-pressed={isIn}
                onClick={() => set("departmentIds", isIn ? draft.departmentIds.filter((id) => id !== department.id) : [...draft.departmentIds, department.id])}>
                {department.name} <span className="opacity-70">· {siteName(department.parentId)}</span>
              </Button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        {text("projects", "Projects", { placeholder: "Separated by commas" })}
        {text("systems", "Systems", { placeholder: "Separated by commas" })}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Other details</legend>
        {draft.details.map((detail, index) => (
          <div key={index} className="flex gap-2">
            <Input className="w-1/3" aria-label={`Detail ${index + 1} name`} placeholder="Badge" maxLength={40} value={detail.label} onChange={(event) => setDetail(index, "label", event.target.value)} />
            <Input aria-label={`Detail ${index + 1} value`} placeholder="A-1042" maxLength={200} value={detail.value} onChange={(event) => setDetail(index, "value", event.target.value)} />
            <Button type="button" size="icon" variant="ghost" aria-label={`Remove detail ${index + 1}`} onClick={() => set("details", draft.details.filter((_, i) => i !== index))}><X /></Button>
          </div>
        ))}
        <Button type="button" size="sm" variant="secondary" onClick={() => set("details", [...draft.details, { label: "", value: "" }])}><Plus /> Add a detail</Button>
      </fieldset>

      <LinksEditor links={draft.links} onChange={(links) => set("links", links)} />
      <TextArea label="Notes" value={draft.notes} onChange={(notes) => set("notes", notes)} />

      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSaving}>{isSaving ? "Saving…" : person ? "Save" : "Create profile"}</Button>
      </div>
    </form>
  );
}
