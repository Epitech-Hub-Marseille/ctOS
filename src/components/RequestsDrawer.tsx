import type { ProfileRequest } from "@ctos/contract";
import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useFleet } from "@/state/FleetProvider";
import { ConfirmDialog, type Confirmation } from "./ConfirmDialog";
import { MonoLabel } from "./MonoLabel";
import { RequestLine } from "./RequestLine";

interface Props {
  requests: ProfileRequest[];
  onClose: () => void;
  onOpenPerson: (personId: string) => void;
  onChanged: () => void;
}

/** For admins: what is waiting for an answer, and the record of what happened. */
export function RequestsDrawer({ requests, onClose, onOpenPerson, onChanged }: Props) {
  const { client } = useFleet();
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const open = requests.filter((request) => request.status === "open");
  const closed = requests.filter((request) => request.status !== "open");

  const run = (work: () => Promise<unknown>) => {
    setProblem(null);
    work().then(onChanged).catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  };

  return (
    <aside className="absolute inset-y-0 right-0 z-10 w-full max-w-md space-y-4 overflow-y-auto border-l bg-card/95 p-5 backdrop-blur" aria-label="Requests">
      <div className="flex items-center justify-between">
        <MonoLabel brackets>Waiting · {open.length}</MonoLabel>
        <Button size="icon" variant="ghost" aria-label="Close requests" onClick={onClose}><X /></Button>
      </div>
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      {open.length === 0 && <p className="text-sm text-muted-foreground">Nothing is waiting.</p>}
      <ul className="space-y-2">
        {open.map((request) => (
          <RequestLine key={request.id} request={request} showName>
            <div className="flex flex-wrap gap-2">
              {request.kind === "deletion" ? (
                <Button size="sm" variant="destructive" onClick={() => setConfirmation({ tone: "red", title: "Delete the profile", confirmLabel: "Delete",
                  description: `Everything about ${request.personName} is deleted, here and on every robot. This cannot be undone.`, onConfirm: () => run(() => client.acceptProfileRequest(request.id)) })}>
                  Delete profile
                </Button>
              ) : <Button size="sm" onClick={() => onOpenPerson(request.personId)}>Open profile to ask for consent</Button>}
              <Button size="sm" variant="ghost" onClick={() => run(() => client.declineProfileRequest(request.id))}>Decline</Button>
            </div>
          </RequestLine>
        ))}
      </ul>
      <MonoLabel brackets className="block pt-2">Record</MonoLabel>
      <ul className="space-y-2">{closed.map((request) => <RequestLine key={request.id} request={request} showName />)}</ul>
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </aside>
  );
}
