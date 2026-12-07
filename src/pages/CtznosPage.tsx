import type { Person, ProfileRequest } from "@ctos/contract";
import { ArrowLeft, Inbox, Share2, UserPlus, UserRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ZnosLogo } from "@/components/Logo";
import { MonoLabel } from "@/components/MonoLabel";
import { NetworkBackdrop } from "@/components/NetworkBackdrop";
import { NODE_COLORS, NodeGraph } from "@/components/NodeGraph";
import { ProfileDrawer } from "@/components/ProfileDrawer";
import { RequestsDrawer } from "@/components/RequestsDrawer";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { buildGraph, type NodeKind } from "@/lib/graph";
import { searchProfiles } from "@/lib/profileSearch";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 5000;
const KINDS: { id: NodeKind; label: string }[] = [
  { id: "person", label: "People" },
  { id: "department", label: "Departments" },
  { id: "project", label: "Projects" },
  { id: "system", label: "Systems" },
  { id: "robot", label: "Robots" },
];

/** What the drawer shows: a profile, the form of a new one, or nothing. */
type Open = { personId: string } | "new" | "requests" | null;

/** ctZNOS: find a person, write a new profile, or see who is tied to what. */
export function CtznosPage() {
  const { client, user, devices } = useFleet();
  const [people, setPeople] = useState<Person[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [view, setView] = useState<"home" | "graph">("home");
  const [open, setOpen] = useState<Open>(null);
  const [requests, setRequests] = useState<ProfileRequest[]>([]);
  const isAdmin = user.role === "admin";

  const refresh = useCallback(async () => {
    try {
      setPeople(await client.listPeople());
      if (isAdmin) setRequests(await client.listProfileRequests());
      setProblem(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, [client, isAdmin]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const waiting = requests.filter((request) => request.status === "open").length;
  const selected = open && typeof open === "object" ? people.find((person) => person.id === open.personId) : undefined;

  return (
    <div className="relative -m-6 h-[calc(100vh-3.5rem)] overflow-hidden bg-[#0a0b10]">
      <NetworkBackdrop />
      {problem && <Alert variant="destructive" className="absolute top-3 left-3 z-20 max-w-md"><AlertDescription>{problem}</AlertDescription></Alert>}

      {view === "home" ? (
        <div className="relative flex h-full flex-col items-center overflow-y-auto px-4 pt-[12vh]">
          <ZnosLogo className="h-24 max-w-full" />
          <ProfileSearch people={people} onOpen={(personId) => setOpen({ personId })} />
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            {isAdmin && <Button size="lg" onClick={() => setOpen("new")}><UserPlus /> Create a profile</Button>}
            <Button size="lg" variant="outline" onClick={() => setView("graph")}><Share2 /> Node visualizer</Button>
            {isAdmin && (
              <Button size="lg" variant="outline" className={cn(waiting > 0 && "border-warning text-warning")} onClick={() => setOpen("requests")}>
                <Inbox /> Requests{waiting > 0 && ` (${waiting})`}
              </Button>
            )}
          </div>
          <MonoLabel className="mt-6">{people.length} profiles · Faces enrolled: {people.filter((person) => person.status === "enrolled").length}</MonoLabel>
        </div>
      ) : (
        <GraphView people={people} devices={devices} onBack={() => setView("home")} onOpenPerson={(personId) => setOpen({ personId })} />
      )}

      {open === "requests" && <RequestsDrawer requests={requests} onClose={() => setOpen(null)} onOpenPerson={(personId) => setOpen({ personId })} onChanged={() => void refresh()} />}
      {open === "new" && <ProfileDrawer key="new" onClose={() => setOpen(null)} onSaved={(person) => { void refresh(); setOpen({ personId: person.id }); }} onChanged={refresh} />}
      {selected && <ProfileDrawer key={selected.id} person={selected} onClose={() => setOpen(null)} onSaved={() => void refresh()} onChanged={refresh} />}
    </div>
  );
}

function ProfileSearch({ people, onOpen }: { people: Person[]; onOpen: (personId: string) => void }) {
  const [query, setQuery] = useState("");
  return (
    <Command label="Browse profiles" loop shouldFilter={false} className="mt-10 h-auto w-full max-w-2xl shrink-0 border border-primary/50 bg-card/90 backdrop-blur">
      <CommandInput placeholder="Search a name, email, department, project or system…" value={query} onValueChange={setQuery} />
      <CommandList className="max-h-72">
        <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No profile matches.</CommandEmpty>
        {searchProfiles(people, query).map((person) => (
          <CommandItem key={person.id} value={person.id} className="cursor-pointer gap-3 py-2" onSelect={() => onOpen(person.id)}>
            {person.photo
              ? <img src={`data:image/jpeg;base64,${person.photo}`} alt="" className="size-9 border object-cover" />
              : <span className="grid size-9 place-items-center border"><UserRound className="size-4" aria-hidden /></span>}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{person.name}</span>
              <span className="block truncate font-mono text-xs text-muted-foreground">{[person.email, ...person.departments, ...person.projects].filter(Boolean).join(" · ")}</span>
            </span>
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}

interface GraphViewProps {
  people: Person[];
  devices: ReturnType<typeof useFleet>["devices"];
  onBack: () => void;
  onOpenPerson: (personId: string) => void;
}

function GraphView({ people, devices, onBack, onOpenPerson }: GraphViewProps) {
  const [hidden, setHidden] = useState<ReadonlySet<NodeKind>>(new Set());
  // Refreshes bring new objects every few seconds. The layout is only worked out again when a tie changes.
  const signature = JSON.stringify(buildGraph(people, devices, hidden));
  const graph = useMemo(() => JSON.parse(signature) as ReturnType<typeof buildGraph>, [signature]);
  const toggle = (kind: NodeKind) =>
    setHidden((current) => {
      const next = new Set(current);
      if (!next.delete(kind)) next.add(kind);
      return next;
    });

  return (
    <div className="relative h-full">
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={onBack}><ArrowLeft /> ctZNOS</Button>
        {KINDS.map(({ id, label }) => (
          <Button key={id} size="sm" variant="outline" aria-pressed={!hidden.has(id)} disabled={id === "person"}
            className={cn("disabled:opacity-100", hidden.has(id) && "opacity-40")} onClick={() => toggle(id)}>
            <span className="size-2.5" style={{ background: NODE_COLORS[id] }} /> {label}
          </Button>
        ))}
      </div>
      {graph.nodes.length === 0
        ? <p className="grid h-full place-items-center text-muted-foreground">No profile to show yet.</p>
        : <NodeGraph graph={graph} onOpenPerson={onOpenPerson} />}
    </div>
  );
}
