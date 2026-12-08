import type { Device, OrgUnit, Person, PersonRequest } from "@ctos/contract";
import { Pencil, ScanFace, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { enrolmentSteps, type EnrolmentResult } from "@/lib/enrolment";
import { pictureOf } from "@/lib/personPicture";
import { useFleet } from "@/state/FleetProvider";
import { ConfirmDialog, type Confirmation } from "./ConfirmDialog";
import { EnrolmentTracker } from "./EnrolmentTracker";
import { Modal } from "./Modal";
import { MonoLabel } from "./MonoLabel";
import { ProfileFacts } from "./ProfileFacts";
import { ProfileForm } from "./ProfileForm";

interface Props {
  /** Absent while a new profile is being written. */
  person?: Person;
  people: Person[];
  units: OrgUnit[];
  onClose: () => void;
  onSaved: (person: Person) => void;
  /** Something else about the person changed on the server. */
  onChanged: () => void;
}

/** One profile in a window of ctZNOS: read it, change it, enrol the face or delete it. */
export function ProfileModal({ person, people, units, onClose, onSaved, onChanged }: Props) {
  const { client, user } = useFleet();
  const [isEditing, setIsEditing] = useState(false);
  const isAdmin = user.role === "admin";

  const save = async (profile: PersonRequest) => {
    onSaved(person ? await client.updatePerson(person.id, profile) : await client.createPerson(profile));
    setIsEditing(false);
  };

  return (
    <Modal kind={person ? "Profile" : "New profile"} title={person?.name ?? "New profile"} onClose={onClose}>
      {!person || isEditing ? (
        <ProfileForm person={person} people={people} units={units} onSave={save} onCancel={() => (person ? setIsEditing(false) : onClose())} />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <div className="flex gap-4">
              {pictureOf(person)
                ? <img src={`data:image/jpeg;base64,${pictureOf(person)}`} alt={`Picture of ${person.name}`} className="size-28 shrink-0 border object-cover" />
                : <span className="grid size-28 shrink-0 place-items-center border text-muted-foreground"><UserRound className="size-12" aria-hidden /></span>}
              <div className="min-w-0">
                {person.title && <p className="text-lg">{person.title}</p>}
                {!person.email && <p className="text-sm text-warning">No email address yet, add one to link an account.</p>}
                {isAdmin && <Button className="mt-2" variant="secondary" onClick={() => setIsEditing(true)}><Pencil /> Edit profile</Button>}
              </div>
            </div>
            <ProfileFacts person={person} />
          </div>
          <FaceSection key={person.id} person={person} canManage={isAdmin} onChanged={onChanged} onDeleted={onClose} />
        </div>
      )}
    </Modal>
  );
}

function FaceSection({ person, canManage, onChanged, onDeleted }: { person: Person; canManage: boolean; onChanged: () => void; onDeleted: () => void }) {
  const { client, devices, enrolments } = useFleet();
  const [chosen, setChosen] = useState("");
  const [asked, setAsked] = useState<{ deviceId: string; at: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const online: Device[] = devices.filter((device) => device.status !== "offline");
  const deviceId = online.some((device) => device.id === chosen) ? chosen : (online[0]?.id ?? "");
  const nameOf = (id: string) => devices.find((device) => device.id === id)?.name ?? id;
  // An answer from before this request belongs to an earlier one.
  const answer: EnrolmentResult | undefined = asked && (enrolments[person.id]?.receivedAt ?? 0) >= asked.at ? enrolments[person.id] : undefined;

  const run = (work: () => Promise<unknown>) => {
    setProblem(null);
    work().then(onChanged).catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  };
  const enrol = () => run(async () => {
    const at = Date.now();
    await client.enrolPerson(person.id, deviceId);
    setAsked({ deviceId, at });
  });

  return (
    <section className="space-y-3 border-t pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
      <MonoLabel brackets>Face recognition</MonoLabel>
      <p className="text-sm">
        {person.status === "enrolled"
          ? `Consented ${new Date(person.consentedAt!).toLocaleDateString()}, deleted ${new Date(person.expiresAt!).toLocaleDateString()}. Known by ${person.deviceIds.map(nameOf).join(", ")}.`
          : person.status === "pending" ? "Waiting for consent on the device." : "No face is stored."}
      </p>
      {person.status === "enrolled" && person.hasServerFace === false && (
        <p className="text-sm text-warning">The server has not learned this face, robots recognise it by themselves only. Enrol again to change that.</p>
      )}
      {asked && <EnrolmentTracker name={person.name} steps={enrolmentSteps(person.name, nameOf(asked.deviceId), answer)} onClose={() => setAsked(null)} />}
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      {canManage && (
        <>
          <p className="text-xs text-muted-foreground">Face recognition is biometric data under the GDPR (RGPD) and needs the person's own consent. They stand in front of a robot or qualified station, read what will be stored and press Accept or Decline there.</p>
          <div className="flex gap-2">
            <Select value={deviceId} onValueChange={setChosen}>
              <SelectTrigger className="min-w-0 flex-1" aria-label="Robot or station"><SelectValue placeholder="No robot or station online" /></SelectTrigger>
              <SelectContent>{online.map((device) => <SelectItem key={device.id} value={device.id}>{device.name}</SelectItem>)}</SelectContent>
            </Select>
            <Button disabled={!deviceId} onClick={enrol}><ScanFace /> Ask for consent</Button>
          </div>
          <div className="flex gap-2">
            {person.status !== "profile" && (
              <Button size="sm" variant="outline" onClick={() => setConfirmation({ tone: "amber", title: "Remove the face", confirmLabel: "Remove face",
                description: `The photo and the face of ${person.name} are removed from the server and every robot. The profile stays.`, onConfirm: () => run(() => client.removeFace(person.id)) })}>
                Remove face
              </Button>
            )}
            <Button size="sm" variant="destructive" className="ml-auto" onClick={() => setConfirmation({ tone: "red", title: "Delete the profile", confirmLabel: "Delete",
              description: `Everything about ${person.name} is deleted, here and on every robot. This cannot be undone.`, onConfirm: () => run(async () => { await client.removePerson(person.id); onDeleted(); }) })}>
              <Trash2 /> Delete profile
            </Button>
          </div>
        </>
      )}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </section>
  );
}
