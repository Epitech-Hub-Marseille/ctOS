import { RESTRICTED_NAME, requirementOf, type OrgUnit, type OrgUnitKind, type Person } from "@ctos/contract";
import { Lock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KINDS } from "@/lib/orgKinds";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";
import { UnitName } from "./Restricted";

interface Props {
  units: OrgUnit[];
  people: Person[];
  onOpen: (unitId: string) => void;
  onCreate: (kind: OrgUnitKind) => void;
}

/** Regions, sites, departments and projects. Each opens its own window. */
export function OrganisationView({ units, people, onOpen, onCreate }: Props) {
  const { user } = useFleet();
  const nameOf = (id?: string) => units.find((unit) => unit.id === id)?.name;
  // Projects named on profiles that have no record of their own yet.
  const known = new Set(units.filter((u) => u.kind === "project").map((u) => u.name.toLowerCase()));
  const loose = [...new Set(people.flatMap((person) => person.projects))].filter((name) => name !== RESTRICTED_NAME && !known.has(name.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(KINDS) as OrgUnitKind[]).map((kind) => (
          <section key={kind} aria-label={KINDS[kind].plural} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <MonoLabel brackets>{KINDS[kind].plural}</MonoLabel>
              {user.role === "admin" && <Button size="sm" variant="secondary" aria-label={`New ${KINDS[kind].label.toLowerCase()}`} onClick={() => onCreate(kind)}><Plus /> New</Button>}
            </div>
            <ul className="space-y-2">
              {units.filter((unit) => unit.kind === kind).map((unit) => (
                <li key={unit.id}>
                  <button type="button" onClick={() => onOpen(unit.id)} className="w-full border bg-card p-4 text-left hover:border-primary focus-visible:border-primary focus-visible:outline-none">
                    <span className="block font-semibold break-words">
                      {requirementOf(unit, units) && !unit.restricted ? <Lock className="mr-1 inline size-3 text-warning" aria-label="Needs clearance" /> : null}
                      <UnitName unit={unit} />
                    </span>
                    <span className="block text-xs break-words text-muted-foreground">{[nameOf(unit.parentId), unit.city, unit.description].filter(Boolean).join(" · ")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {loose.length > 0 && <p className="text-sm text-muted-foreground">Projects named on profiles without a record yet: {loose.join(", ")}. Create one with the same name to document it.</p>}
    </div>
  );
}
