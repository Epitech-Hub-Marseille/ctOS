import type { Person } from "@ctos/contract";
import { Lock, ScanFace, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { mergeSightings, type Sighting } from "@/lib/sightings";
import { cn } from "@/lib/utils";
import { pictureOf } from "@/lib/personPicture";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";
import { ProfileFacts } from "./ProfileFacts";

const REFRESH_PEOPLE_MS = 15_000;
const CLOCK_MS = 1000;
/** Someone not seen for this long is no longer "in view". */
const IN_VIEW_MS = 5000;

/** Everyone the server recognised through this robot while the page is open, the ones in view first. */
export function RecognisedPeople({ deviceId, isRecognising }: { deviceId: string; isRecognising: boolean }) {
  const { client, seen } = useFleet();
  const [people, setPeople] = useState<Person[]>([]);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [now, setNow] = useState(Date.now);
  const latest = seen[deviceId];

  useEffect(() => {
    const refresh = () => client.listPeople().then(setPeople).catch(() => undefined); // the last list stays
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_PEOPLE_MS);
    return () => window.clearInterval(timer);
  }, [client]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (latest) setSightings((current) => mergeSightings(current, latest.personIds, latest.receivedAt));
  }, [latest]);

  const isFresh = latest !== undefined && now - latest.receivedAt < IN_VIEW_MS;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <MonoLabel brackets>ctZNOS</MonoLabel>
        <span className={cn("font-mono text-[10px] tracking-widest uppercase", isRecognising ? "text-success" : "text-muted-foreground")}>
          {isRecognising ? "Recognising" : "Off · press N"}
        </span>
      </div>
      {isFresh && latest.unknown > 0 && (
        <p className="border border-warning p-2 text-sm text-warning">{latest.unknown} unknown face{latest.unknown > 1 ? "s" : ""} in view</p>
      )}
      {sightings.length === 0 && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ScanFace className="mt-0.5 size-4 shrink-0" />
          Nobody recognised yet. Naming people here needs the camera, recognition switched on and the server's vision service.
        </p>
      )}
      <ul className="space-y-3">
        {sightings.map(({ personId, lastSeenAt }) => {
          const person = people.find((candidate) => candidate.id === personId);
          if (!person) return null;
          const isInView = now - lastSeenAt < IN_VIEW_MS;
          return (
            <li key={personId} className={cn("space-y-3 border-l-4 bg-card p-3", isInView ? "border-l-success" : "border-l-border opacity-70")}>
              <div className="flex gap-3">
                {pictureOf(person)
                  ? <img src={`data:image/jpeg;base64,${pictureOf(person)}`} alt={`Picture of ${person.name}`} className="size-20 shrink-0 border object-cover" />
                  : <span className="grid size-20 shrink-0 place-items-center border">{person.restricted ? <Lock aria-hidden /> : <UserRound aria-hidden />}</span>}
                <div className="min-w-0">
                  <p className="truncate font-semibold">{person.name}</p>
                  {person.title && <p className="truncate text-sm text-muted-foreground">{person.title}</p>}
                  <MonoLabel>{isInView ? "In view" : `Seen ${new Date(lastSeenAt).toLocaleTimeString()}`}</MonoLabel>
                </div>
              </div>
              {!person.restricted && <ProfileFacts person={person} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
