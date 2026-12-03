import type { CommandRecord, CommandRequest, Person } from "@ctos/contract";
import { Footprints, OctagonX } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFollowSupervision } from "@/hooks/useFollowSupervision";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

const REFRESH_MS = 5000;

interface Props {
  deviceId: string;
  isEnabled: boolean;
  readings: Record<string, number | string>;
  /** Orders of the device, newest first. */
  history: CommandRecord[];
  onStart: (params: { personId: string; session: string }) => void;
  onDirect: (command: CommandRequest) => void;
  /** Counts how often control was released from this page. */
  releases: number;
}

/** Has the robot follow someone enrolled on it, for as long as this panel supervises it. */
export function FollowPanel({ deviceId, isEnabled, readings, history, onStart, onDirect, releases }: Props) {
  const people = useEnrolledOn(deviceId);
  const [chosen, setChosen] = useState("");
  const { state, isSupervising, order, start, stop } = useFollowSupervision({ readings, history, onStart, onDirect, releases });
  const personId = people.some((person) => person.id === chosen) ? chosen : (people[0]?.id ?? "");
  const refusal = !isSupervising && order?.status === "failed" ? order.message : undefined;

  return (
    <div className="space-y-3">
      <MonoLabel brackets>Follow a person</MonoLabel>
      <p className="text-sm" role="status">{state.label}</p>
      {refusal && <p className="text-sm text-destructive" role="alert">{refusal}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={personId} onValueChange={setChosen} disabled={people.length === 0 || state.isActive}>
          <SelectTrigger className="w-56" aria-label="Person to follow"><SelectValue placeholder="Nobody enrolled here" /></SelectTrigger>
          <SelectContent>{people.map((person) => <SelectItem key={person.id} value={person.id}>{person.name}</SelectItem>)}</SelectContent>
        </Select>
        {isSupervising || state.isActive
          ? <Button type="button" variant="destructive" onClick={stop}><OctagonX /> Stop following</Button>
          : <Button type="button" disabled={!isEnabled || !personId} onClick={() => start(personId)}><Footprints /> Follow</Button>}
      </div>
      <p className="text-xs text-muted-foreground">
        The robot drives on its own. Start the camera first and keep watching: it stops when you leave or hide this page, when it loses
        the person, when something is in the way, on low battery and after 3 minutes. Do not use it near stairs or ledges. Only people
        enrolled on this robot in <Link to="/ctznos" className="underline">ctZNOS</Link> can be followed.
      </p>
    </div>
  );
}

function useEnrolledOn(deviceId: string): Person[] {
  const { client } = useFleet();
  const [people, setPeople] = useState<Person[]>([]);

  useEffect(() => {
    const refresh = () => client.listPeople().then(setPeople).catch(() => setPeople([])); // the empty list says so
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [client]);

  return people.filter((person) => person.status === "enrolled" && person.deviceIds.includes(deviceId));
}
