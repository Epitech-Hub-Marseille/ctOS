import type { ClearanceScheme, Door, OrgUnit } from "@ctos/contract";
import { DoorClosed, DoorOpen, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { TextField } from "@/components/Fields";
import { LabelledSelect } from "@/components/LabelledSelect";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFleet } from "@/state/FleetProvider";

/** The pseudo doors AIs can override, each guarded by a clearance level. */
export function DoorsPanel() {
  const { client } = useFleet();
  const [doors, setDoors] = useState<Door[]>([]);
  const [sites, setSites] = useState<OrgUnit[]>([]);
  const [scheme, setScheme] = useState<ClearanceScheme | null>(null);
  const [name, setName] = useState("");
  const [siteId, setSiteId] = useState<string | undefined>();
  const [levelId, setLevelId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const showError = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
  const refresh = useCallback(() => client.listDoors().then(setDoors).catch(showError), [client]);
  useEffect(() => {
    void refresh();
    client.listOrgUnits().then((units) => setSites(units.filter((unit) => unit.kind === "site"))).catch(showError);
    client.getClearance().then(setScheme).catch(showError);
  }, [client, refresh]);

  const levelName = (id: string) => {
    const level = scheme?.levels.find((candidate) => candidate.id === id);
    const kind = scheme?.kinds.find((candidate) => candidate.id === level?.kindId);
    return level ? `${kind?.name}: ${level.code} ${level.name}` : "deleted level";
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    client.addDoor({ name, siteId, requiredLevelIds: levelId ? [levelId] : undefined }).then(() => { setName(""); return refresh(); }).catch(showError);
  };

  return (
    <section className="space-y-3">
      <SectionHeading accent="primary" meta={`${doors.length} doors`}>Doors</SectionHeading>
      <p className="text-sm text-muted-foreground">
        Doors an AI can open or lock from its shell, with the Override doors scope and the clearance the door asks for.
        No hardware is behind them.
      </p>
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <ul className="space-y-2">
        {doors.map((door) => (
          <li key={door.id} className="flex flex-wrap items-center gap-3 border bg-card p-3 text-sm">
            {door.state === "open" ? <DoorOpen className="size-4 text-success" /> : <DoorClosed className="size-4" />}
            <span className="font-semibold">{door.name}</span>
            <span className="text-muted-foreground">{door.requiredLevelIds?.length ? door.requiredLevelIds.map(levelName).join(", ") : "no level of its own"}</span>
            <span className="text-muted-foreground">{door.state}{door.changedBy ? ` by ${door.changedBy}` : ""}</span>
            <Button size="icon" variant="ghost" className="ml-auto" aria-label={`Remove ${door.name}`} onClick={() => client.removeDoor(door.id).then(refresh).catch(showError)}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <form className="grid items-end gap-2 border p-3 md:grid-cols-4" aria-label="New door" onSubmit={add}>
        <TextField label="Name" value={name} onChange={setName} maxLength={64} required />
        <LabelledSelect label="Site" value={siteId} none="No site" onChange={setSiteId} options={sites.map((site) => [site.id, site.name])} />
        <LabelledSelect label="Required level" value={levelId} none="None of its own" onChange={setLevelId} options={(scheme?.levels ?? []).map((level) => [level.id, levelName(level.id)])} />
        <Button type="submit" disabled={!name.trim()}><Plus /> Add door</Button>
      </form>
    </section>
  );
}
