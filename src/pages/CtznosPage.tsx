import type { OrgUnit, OrgUnitKind, Person, ProfileRequest } from "@ctos/contract";
import { ArrowLeft, Building2, Inbox, KeyRound, Link2, Network, School, Share2, UserPlus, UserRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CampusView } from "@/components/CampusView";
import { ClearanceView } from "@/components/ClearanceView";
import { InfrastructureView } from "@/components/InfrastructureView";
import { ZnosLogo } from "@/components/Logo";
import { MonoLabel } from "@/components/MonoLabel";
import { NetworkBackdrop } from "@/components/NetworkBackdrop";
import { NODE_COLORS, NodeGraph } from "@/components/NodeGraph";
import { Modal } from "@/components/Modal";
import { OrganisationView } from "@/components/OrganisationView";
import { ProfileModal } from "@/components/ProfileModal";
import { RequestsDrawer } from "@/components/RequestsDrawer";
import { AccessDenied } from "@/components/Restricted";
import { UnitModal } from "@/components/UnitModal";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { useCampus } from "@/hooks/useCampus";
import { useOrganisation } from "@/hooks/useOrganisation";
import { buildGraph, type GraphNode, type NodeKind } from "@/lib/graph";
import { toggleTie, type TieKind } from "@/lib/tie";
import { searchProfiles } from "@/lib/profileSearch";
import { cn } from "@/lib/utils";
import { pictureOf } from "@/lib/personPicture";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 5000;
const KINDS: { id: NodeKind; label: string }[] = [
  { id: "person", label: "People" },
  { id: "department", label: "Departments" },
  { id: "project", label: "Projects" },
  { id: "system", label: "Systems" },
  { id: "robot", label: "Robots" },
  { id: "building", label: "Buildings" },
  { id: "screen", label: "Campus devices" },
];

/** What the drawer shows: a profile, the form of a new one, or nothing. */
type Open = { personId: string } | { unitId: string } | { newUnit: OrgUnitKind } | "new" | "requests" | null;

/** ctZNOS: people, the organisation they belong to, and the infrastructure of its sites. */
export function CtznosPage() {
  const { client, user, devices } = useFleet();
  const [people, setPeople] = useState<Person[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [view, setView] = useState<"home" | "graph" | "organisation" | "infrastructure" | "clearance" | "campus">("home");
  const [open, setOpen] = useState<Open>(null);
  const [requests, setRequests] = useState<ProfileRequest[]>([]);
  const isAdmin = user.role === "admin";
  const { units, reload: reloadUnits } = useOrganisation();
  const [siteId, setSiteId] = useState<string | undefined>();

  const refresh = useCallback(async () => {
    try {
      setPeople(await client.listPeople());
      if (isAdmin) setRequests(await client.listProfileRequests());
      setProblem(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, [client, isAdmin]);
  const { znosRevision } = useFleet();
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh, znosRevision]);

  const waiting = requests.filter((request) => request.status === "open").length;
  const selected = open && typeof open === "object" && "personId" in open ? people.find((person) => person.id === open.personId) : undefined;
  const openedUnit = open && typeof open === "object" && "unitId" in open ? units.find((unit) => unit.id === open.unitId) : undefined;
  const newKind = open && typeof open === "object" && "newUnit" in open ? open.newUnit : undefined;
  /** A node of the graph carries the name of a project, everything else the id of a unit. */
  const openFromGraph = (id: string) => {
    const [kind, ...rest] = id.split(":");
    const key = rest.join(":").toLowerCase();
    const unit = units.find((candidate) =>
      kind === "project" ? candidate.kind === "project" && candidate.name.toLowerCase() === key : candidate.id.toLowerCase() === (key || kind!.toLowerCase()));
    if (unit) setOpen({ unitId: unit.id });
    else if (kind === "project" && isAdmin) setOpen({ newUnit: "project" });
  };
  const showInfrastructure = (id: string) => {
    setSiteId(id);
    setOpen(null);
    setView("infrastructure");
  };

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
            <Button size="lg" variant="outline" onClick={() => setView("organisation")}><Building2 /> Organisation</Button>
            <Button size="lg" variant="outline" onClick={() => setView("infrastructure")}><Network /> Infrastructure</Button>
            <Button size="lg" variant="outline" onClick={() => setView("clearance")}><KeyRound /> Clearance</Button>
            <Button size="lg" variant="outline" onClick={() => setView("campus")}><School /> Campus</Button>
            {isAdmin && (
              <Button size="lg" variant="outline" className={cn(waiting > 0 && "border-warning text-warning")} onClick={() => setOpen("requests")}>
                <Inbox /> Requests{waiting > 0 && ` (${waiting})`}
              </Button>
            )}
          </div>
          <MonoLabel className="mt-6">{people.length} profiles · Faces enrolled: {people.filter((person) => person.status === "enrolled").length}</MonoLabel>
        </div>
      ) : view === "graph" ? (
        <GraphView people={people} units={units} devices={devices} onBack={() => setView("home")} onOpenPerson={(personId) => setOpen({ personId })} onOpenUnit={openFromGraph} onChanged={() => { void refresh(); reloadUnits(); }} />
      ) : (
        <div className="relative h-full space-y-4 overflow-y-auto bg-[#0a0b10]/85 p-4">
          <div className="flex items-center gap-3">
            <Button size="sm" variant="secondary" onClick={() => setView("home")}><ArrowLeft /> ctZNOS</Button>
            <h1 className="text-3xl leading-none">{view === "organisation" ? "Organisation" : view === "clearance" ? "Clearance" : view === "campus" ? "Campus" : "Infrastructure"}</h1>
          </div>
          {view === "clearance" ? <ClearanceView units={units} people={people} /> : view === "campus" ? <CampusView units={units} /> : view === "organisation"
            ? <OrganisationView units={units} people={people} onOpen={(unitId) => setOpen({ unitId })} onCreate={(kind) => setOpen({ newUnit: kind })} />
            : <InfrastructureView initialSiteId={siteId} onManageSites={() => setView("organisation")} />}
        </div>
      )}

      {open === "requests" && <RequestsDrawer requests={requests} onClose={() => setOpen(null)} onOpenPerson={(personId) => setOpen({ personId })} onChanged={() => void refresh()} />}
      {selected?.restricted && (
        <Modal kind="Profile" title={selected.name} onClose={() => setOpen(null)}><AccessDenied /></Modal>
      )}
      {(open === "new" || (selected && !selected.restricted)) && (
        <ProfileModal key={selected?.id ?? "new"} person={selected} people={people} units={units} onClose={() => setOpen(null)}
          onSaved={(person) => { void refresh(); setOpen({ personId: person.id }); }} onChanged={refresh} />
      )}
      {(openedUnit || newKind) && (
        <UnitModal key={openedUnit?.id ?? newKind} unit={openedUnit} kind={openedUnit?.kind ?? newKind!} units={units} people={people} onClose={() => setOpen(null)}
          onChanged={() => { reloadUnits(); void refresh(); }} onOpenUnit={(unitId) => setOpen({ unitId })} onOpenPerson={(personId) => setOpen({ personId })} onOpenInfrastructure={showInfrastructure} />
      )}
    </div>
  );
}

function ProfileSearch({ people, onOpen }: { people: Person[]; onOpen: (personId: string) => void }) {
  const [query, setQuery] = useState("");
  return (
    <Command label="Browse profiles" loop shouldFilter={false} className="mt-10 h-auto w-full max-w-2xl shrink-0 border border-primary/50 bg-card/90 backdrop-blur">
      <CommandInput placeholder="Search a name, email, department, project or system…" value={query} onValueChange={setQuery} />
      {query.trim() && <CommandList className="max-h-72">
        <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No profile matches.</CommandEmpty>
        {searchProfiles(people, query).map((person) => (
          <CommandItem key={person.id} value={person.id} className="cursor-pointer gap-3 py-2" onSelect={() => onOpen(person.id)}>
            {pictureOf(person)
              ? <img src={`data:image/jpeg;base64,${pictureOf(person)}`} alt="" className="size-9 border object-cover" />
              : <span className="grid size-9 place-items-center border"><UserRound className="size-4" aria-hidden /></span>}
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words">{person.name}</span>
              <span className="block font-mono text-xs break-words text-muted-foreground">{[person.email, ...person.departments, ...person.projects].filter(Boolean).join(" · ")}</span>
            </span>
          </CommandItem>
        ))}
      </CommandList>}
    </Command>
  );
}

interface GraphViewProps {
  people: Person[];
  devices: ReturnType<typeof useFleet>["devices"];
  onBack: () => void;
  units: OrgUnit[];
  onOpenPerson: (personId: string) => void;
  onOpenUnit: (nodeOrZoneId: string) => void;
  onChanged: () => void;
}

function GraphView({ people, units, devices, onBack, onOpenPerson, onOpenUnit, onChanged }: GraphViewProps) {
  const { client, user } = useFleet();
  const [isLinking, setIsLinking] = useState(false);
  const [picked, setPicked] = useState<GraphNode | null>(null);
  const [fresh, setFresh] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  /** One person and one thing make a tie, in whichever order they are clicked. */
  const pick = (node: GraphNode) => {
    setMessage(null);
    const other = picked;
    const isPair = other !== null && (other.kind === "person") !== (node.kind === "person");
    if (!isPair) return setPicked(other?.id === node.id ? null : node);
    const [personNode, thing] = node.kind === "person" ? [node, other] : [other, node];
    const person = people.find((candidate) => `person:${candidate.id}` === personNode.id);
    if (thing.kind === "building" || thing.kind === "screen") return setMessage("The buildings and screens of the campus are tied to sites and departments from the Campus page.");
    if (!person || thing.kind === "robot") return setMessage("Robots are tied by enrolling a face, from the profile.");
    const tieIt = async () => {
      // A department is tied by id. One typed here does not exist yet, so it is created first, without a site.
      const key = thing.id.slice(thing.id.indexOf(":") + 1);
      const department = units.find((unit) => unit.kind === "department" && unit.id.toLowerCase() === key);
      const value = thing.kind !== "department" ? thing.label : department?.id ?? (await client.createOrgUnit({ kind: "department", name: thing.label })).id;
      await client.updatePerson(person.id, toggleTie(person, thing.kind as TieKind, value));
    };
    tieIt()
      .then(() => { setPicked(null); onChanged(); })
      .catch((error: unknown) => setMessage(error instanceof Error ? error.message : String(error)));
  };
  const [hidden, setHidden] = useState<ReadonlySet<NodeKind>>(new Set());
  // Refreshes bring new objects every few seconds. The layout is only worked out again when a tie changes.
  const campus = useCampus();
  const signature = JSON.stringify(buildGraph(people, devices, hidden, units, campus ?? undefined));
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
        {user.role === "admin" && (
          <Button size="sm" variant={isLinking ? "default" : "secondary"} aria-pressed={isLinking}
            onClick={() => { setIsLinking((current) => !current); setPicked(null); setMessage(null); }}>
            <Link2 /> Link
          </Button>
        )}
      </div>
      {isLinking && (
        <div className="absolute top-14 left-3 z-10 max-w-md space-y-2 border bg-card/95 p-3 text-sm">
          <p role="status">{message ?? (picked ? `${picked.label}: now click ${picked.kind === "person" ? "a department, project or system" : "a person"}. A tie that exists is removed.` : "Click a person and what to tie them to.")}</p>
          {picked?.kind === "person" && (
            <form className="flex gap-2" onSubmit={(event) => {
              event.preventDefault();
              const [kind, ...rest] = fresh.split(":");
              const name = (rest.join(":") || kind!).trim();
              const tieKind: TieKind = rest.length && (kind === "system" || kind === "department") ? kind : "project";
              if (name) pick({ id: `${tieKind}:${name.toLowerCase()}`, kind: tieKind, label: name });
              setFresh("");
            }}>
              <Input aria-label="Tie to something new" placeholder="New: project name, system:name or department:name" value={fresh} onChange={(event) => setFresh(event.target.value)} />
              <Button type="submit" size="sm">Tie</Button>
            </form>
          )}
        </div>
      )}
      {graph.nodes.length === 0 && !graph.zones?.length
        ? <p className="grid h-full place-items-center text-muted-foreground">No profile to show yet.</p>
        : <NodeGraph key={units.length} graph={graph} onOpenPerson={onOpenPerson} onOpenUnit={onOpenUnit} onPick={isLinking ? pick : undefined} picked={picked?.id} />}
    </div>
  );
}
