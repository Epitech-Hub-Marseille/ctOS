import type { Device, Person, PersonRequest, PersonRole } from "@ctos/contract";
import { UserRound } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { EnrolmentTracker } from "@/components/EnrolmentTracker";
import { ZnosLogo } from "@/components/Logo";
import { MonoLabel } from "@/components/MonoLabel";
import { Panel } from "@/components/Panel";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { enrolmentSteps, type EnrolmentResult } from "@/lib/enrolment";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 5000;
const ROLE_NAMES: Record<PersonRole, string> = { admin: "Admin", operator: "Operator", normal: "Normal" };

/** The request this page is following. */
interface Asked {
  personId: string;
  name: string;
  deviceId: string;
  at: number;
}

/** ctZNOS: the people who consented to be recognised by robots. */
export function PeoplePage() {
  const { client, user, devices, enrolments } = useFleet();
  const [people, setPeople] = useState<Person[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const isAdmin = user.role === "admin";
  const onlineDevices = devices.filter((device) => device.status !== "offline");

  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));
  const refresh = useCallback(() => client.listPeople().then(setPeople).catch(report), [client]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const run = (work: () => Promise<unknown>) => {
    setProblem(null);
    work().then(refresh).catch(report);
  };
  const addAndFollow = async (request: PersonRequest) => {
    const at = Date.now();
    const person = await client.addPerson(request);
    setAsked({ personId: person.id, name: person.name, deviceId: request.deviceId, at });
  };
  const askAgainAndFollow = async (person: Person, deviceId: string) => {
    const at = Date.now();
    await client.enrolPerson(person.id, deviceId);
    setAsked({ personId: person.id, name: person.name, deviceId, at });
  };
  // An answer from before this request belongs to an earlier one.
  const answerTo = (request: Asked): EnrolmentResult | undefined => {
    const result = enrolments[request.personId];
    return result && result.receivedAt >= request.at ? result : undefined;
  };
  const nameOf = (deviceId: string) => devices.find((device) => device.id === deviceId)?.name ?? deviceId;

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] space-y-8 bg-[#0d0e0f] bg-[url(/brand/ctznos-network.svg)] bg-cover bg-fixed bg-center p-6">
      <section>
        <h1 className="mb-6"><ZnosLogo className="max-w-full" /></h1>
        <SectionHeading accent="violet" meta={`${people.length} people`}>People</SectionHeading>
        <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
          People who consented, on a robot screen, to be recognised. The role is a label and grants no access. Each robot learns faces for itself.
          A person is deleted everywhere with Delete, or by itself 12 months after consent.
        </p>
        {problem && <Alert variant="destructive" className="mb-4"><AlertDescription>{problem}</AlertDescription></Alert>}
        {asked && (
          <EnrolmentTracker name={asked.name} steps={enrolmentSteps(asked.name, nameOf(asked.deviceId), answerTo(asked))}
            onClose={() => setAsked(null)} />
        )}
        {people.length === 0 ? <p className="text-muted-foreground">Nobody is enrolled.</p> : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {people.map((person) => (
              <li key={person.id}>
                <PersonCard person={person} devices={devices} canManage={isAdmin}
                  lastResult={enrolments[person.id]}
                  onEnrol={(deviceId) => run(() => askAgainAndFollow(person, deviceId))}
                  onDelete={() => window.confirm(`Delete ${person.name}? The photo and the face are removed from the server and every robot.`)
                    && run(() => client.removePerson(person.id))} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {isAdmin && (
        <section>
          <SectionHeading accent="hot">Enrol a person</SectionHeading>
          <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
            The person stands in front of the chosen robot, reads what will be stored on its screen and presses Accept or Decline there. Nothing is taken without that.
          </p>
          <EnrolForm devices={onlineDevices} onSubmit={(request) => run(() => addAndFollow(request))} />
        </section>
      )}
    </div>
  );
}

interface CardProps {
  person: Person;
  devices: Device[];
  canManage: boolean;
  lastResult?: EnrolmentResult;
  onEnrol: (deviceId: string) => void;
  onDelete: () => void;
}

function PersonCard({ person, devices, canManage, lastResult, onEnrol, onDelete }: CardProps) {
  const nameOf = (deviceId: string) => devices.find((device) => device.id === deviceId)?.name ?? deviceId;
  const isPending = person.status === "pending";
  // Enrolled before the server recognised faces: the same robot has to ask again, with the new consent text.
  const isMissingServerFace = !isPending && person.hasServerFace === false;
  const offered = devices.filter((device) => device.status !== "offline"
    && (isMissingServerFace || !person.deviceIds.includes(device.id)));

  return (
    <Panel className="h-full px-5">
      <div className="flex gap-4">
        {person.photo
          ? <img src={`data:image/jpeg;base64,${person.photo}`} alt={`Face of ${person.name}`} className="size-24 shrink-0 border object-cover" />
          : <span className="grid size-24 shrink-0 place-items-center border text-muted-foreground"><UserRound className="size-10" aria-hidden /></span>}
        <div className="min-w-0 space-y-1">
          <p className="truncate text-lg font-semibold">{person.name}</p>
          <Badge variant="outline" className="font-mono uppercase">{ROLE_NAMES[person.role]}</Badge>
          {isPending ? <PendingNote result={lastResult} /> : (
            <>
              <p className="text-xs text-muted-foreground">Consented {new Date(person.consentedAt!).toLocaleDateString()}</p>
              <p className="text-xs text-muted-foreground">Deleted {new Date(person.expiresAt!).toLocaleDateString()}</p>
            </>
          )}
        </div>
      </div>
      {person.deviceIds.length > 0 && <MonoLabel>Known by {person.deviceIds.map(nameOf).join(", ")}</MonoLabel>}
      {isMissingServerFace && (
        <p className="text-sm text-warning">The server has not learned this face, robots recognise it by themselves only. Enrol again to change that.</p>
      )}
      {canManage && (
        <div className="flex flex-wrap items-center gap-2">
          {!isPending && offered.map((device) => (
            <Button key={device.id} size="sm" variant="secondary" onClick={() => onEnrol(device.id)}>
              Enrol {person.deviceIds.includes(device.id) ? "again " : ""}on {device.name}
            </Button>
          ))}
          <Button size="sm" variant="destructive" className="ml-auto" onClick={onDelete}>Delete</Button>
        </div>
      )}
    </Panel>
  );
}

function PendingNote({ result }: { result?: EnrolmentResult }) {
  if (result?.outcome !== "failed") return <p className="text-sm text-warning">Waiting for consent on the robot</p>;
  return <p className="text-sm text-destructive">Not enrolled: {result.message ?? "no reason given"}. This entry goes away by itself.</p>;
}

function EnrolForm({ devices, onSubmit }: { devices: Device[]; onSubmit: (request: PersonRequest) => void }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<PersonRole>("normal");
  const [chosen, setChosen] = useState("");
  const deviceId = devices.some((device) => device.id === chosen) ? chosen : devices[0]?.id ?? "";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ name: name.trim(), role, deviceId });
    setName("");
  };

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-4 border bg-card p-5 sm:grid-cols-3">
      <div className="space-y-2">
        <Label htmlFor="person-name">Name</Label>
        <Input id="person-name" required maxLength={64} value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="person-role">Role</Label>
        <Select value={role} onValueChange={(value) => setRole(value as PersonRole)}>
          <SelectTrigger id="person-role" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(ROLE_NAMES).map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="person-device">Robot</Label>
        <Select value={deviceId} onValueChange={setChosen}>
          <SelectTrigger id="person-device" className="w-full"><SelectValue placeholder="No robot online" /></SelectTrigger>
          <SelectContent>{devices.map((device) => <SelectItem key={device.id} value={device.id}>{device.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Button type="submit" className="sm:col-span-3 sm:justify-self-start" disabled={!deviceId || !name.trim()}>Ask for consent</Button>
    </form>
  );
}
