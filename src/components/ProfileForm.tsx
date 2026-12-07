import type { Person, PersonRequest, PersonRole } from "@ctos/contract";
import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { draftOf, toRequest, type ProfileDraft } from "@/lib/profileForm";

const ROLE_NAMES: Record<PersonRole, string> = { admin: "Admin", operator: "Operator", normal: "Normal" };

interface Props {
  /** The profile being changed, absent for a new one. */
  person?: Person;
  onSave: (profile: PersonRequest) => Promise<void>;
  onCancel: () => void;
}

export function ProfileForm({ person, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<ProfileDraft>(() => draftOf(person));
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const set = <Key extends keyof ProfileDraft>(key: Key, value: ProfileDraft[Key]) => setDraft((current) => ({ ...current, [key]: value }));
  const setDetail = (index: number, part: "label" | "value", value: string) =>
    set("details", draft.details.map((detail, i) => (i === index ? { ...detail, [part]: value } : detail)));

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

  const field = (key: "name" | "email" | "title" | "departments" | "projects" | "systems", label: string, extra: object = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`profile-${key}`}>{label}</Label>
      <Input id={`profile-${key}`} value={draft[key]} onChange={(event) => set(key, event.target.value)} {...extra} />
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-xs text-muted-foreground">A profile holds no biometric data and needs no consent. Face recognition is activated separately, with the person's consent.</p>
      {field("name", "Name *", { required: true, maxLength: 64 })}
      {field("email", "Email *", { required: true, type: "email", maxLength: 254 })}
      <div className="space-y-1.5">
        <Label htmlFor="profile-role">Role</Label>
        <Select value={draft.role} onValueChange={(value) => set("role", value as PersonRole)} disabled={person?.account !== undefined}>
          <SelectTrigger id="profile-role" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(ROLE_NAMES).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
        </Select>
        {person?.account && <p className="text-xs text-muted-foreground">Taken from the account that signs in with this address.</p>}
      </div>
      {field("title", "Title", { maxLength: 80 })}
      {field("departments", "Departments", { placeholder: "Separated by commas" })}
      {field("projects", "Projects", { placeholder: "Separated by commas" })}
      {field("systems", "Systems", { placeholder: "Separated by commas" })}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Other details</legend>
        {draft.details.map((detail, index) => (
          <div key={index} className="flex gap-2">
            <Input aria-label={`Detail ${index + 1} name`} placeholder="Badge" maxLength={40} value={detail.label} onChange={(event) => setDetail(index, "label", event.target.value)} />
            <Input aria-label={`Detail ${index + 1} value`} placeholder="A-1042" maxLength={200} value={detail.value} onChange={(event) => setDetail(index, "value", event.target.value)} />
            <Button type="button" size="icon" variant="ghost" aria-label={`Remove detail ${index + 1}`} onClick={() => set("details", draft.details.filter((_, i) => i !== index))}><X /></Button>
          </div>
        ))}
        <Button type="button" size="sm" variant="secondary" onClick={() => set("details", [...draft.details, { label: "", value: "" }])}><Plus /> Add a detail</Button>
      </fieldset>

      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSaving}>{isSaving ? "Saving…" : person ? "Save" : "Create profile"}</Button>
      </div>
    </form>
  );
}
