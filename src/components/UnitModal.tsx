import { requirementOf, type ClearanceScheme, type OrgUnit, type OrgUnitKind, type OrgUnitRequest, type Person, type SiteInfrastructure, type FloorPlan } from "@ctos/contract";
import { Lock, MapPin, Network, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useClearance } from "@/hooks/useClearance";
import { ASSET_KINDS } from "@/lib/infrastructure";
import { KINDS } from "@/lib/orgKinds";
import { useFleet } from "@/state/FleetProvider";
import { ClearanceBadge } from "./ClearanceBadge";
import { ConfirmDialog, type Confirmation } from "./ConfirmDialog";
import { DocumentsEditor, LinkList, LinksEditor, TextArea, TextField } from "./Fields";
import { LabelledSelect } from "./LabelledSelect";
import { Modal } from "./Modal";
import { MonoLabel } from "./MonoLabel";
import { RequirementFields } from "./RequirementFields";
import { AccessDenied, UnitName } from "./Restricted";

interface Props {
  /** Absent while a new unit is being written. */
  unit?: OrgUnit;
  kind: OrgUnitKind;
  units: OrgUnit[];
  people: Person[];
  onClose: () => void;
  onChanged: () => void;
  onOpenUnit: (unitId: string) => void;
  onOpenPerson: (personId: string) => void;
  onOpenInfrastructure: (siteId: string) => void;
}

/** The window of one region, site, department or project: everything about it and what is tied to it. */
export function UnitModal(props: Props) {
  const { unit, kind, units, onClose, onChanged } = props;
  const { client, user } = useFleet();
  const [isEditing, setIsEditing] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const isAdmin = user.role === "admin";
  const { scheme } = useClearance();
  const requirement = unit && requirementOf(unit, units);
  const required = scheme.levels.filter((level) => requirement?.levelIds.includes(level.id));
  const { label, deleted } = KINDS[kind];

  const save = async (request: OrgUnitRequest) => {
    if (unit) await client.updateOrgUnit(unit.id, request);
    else await client.createOrgUnit(request);
    onChanged();
    if (unit) setIsEditing(false);
    else onClose();
  };
  const remove = () => {
    client.removeOrgUnit(unit!.id).then(() => { onChanged(); onClose(); })
      .catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  };

  return (
    <Modal kind={unit ? label : `New ${label.toLowerCase()}`} title={unit?.name ?? `New ${label.toLowerCase()}`} onClose={onClose}>
      {!unit || isEditing ? (
        <UnitForm unit={unit} kind={kind} units={units} scheme={scheme} onSave={save} onCancel={() => (unit ? setIsEditing(false) : onClose())} />
      ) : (
        <div className="space-y-6">
          {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
          {required.length > 0 && (
            <ul className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-label={requirement?.match === "all" ? "Needs all of" : "Opens to any of"}>
              {required.map((level, index) => (
                <li key={level.id} className="flex items-center gap-2">
                  {index > 0 && <span className="text-muted-foreground">{requirement?.match === "all" ? "and" : "or"}</span>}
                  {scheme.kinds.find((k) => k.id === level.kindId)?.name}<ClearanceBadge level={level} isRequirement />
                </li>
              ))}
            </ul>
          )}
          {requirement && requirement.from.id !== unit.id && (
            <p className="text-sm text-muted-foreground">Asked by the {KINDS[requirement.from.kind].label.toLowerCase()} above: <UnitName unit={requirement.from} /></p>
          )}
          {unit.restricted
            ? <AccessDenied />
            : <UnitDetails {...props} unit={unit} />}
          {isAdmin && (
            <div className="flex justify-between border-t pt-4">
              <Button variant="destructive" onClick={() => setConfirmation({ tone: "red", title: `Delete ${unit.name}`, confirmLabel: "Delete", description: deleted, onConfirm: remove })}>
                <Trash2 /> Delete
              </Button>
              <Button onClick={() => setIsEditing(true)}><Pencil /> Edit</Button>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </Modal>
  );
}

function UnitDetails({ unit, units, people, onOpenUnit, onOpenPerson, onOpenInfrastructure }: Props & { unit: OrgUnit }) {
  const parent = units.find((candidate) => candidate.id === unit.parentId);
  const children = units.filter((candidate) => candidate.parentId === unit.id);
  const departmentIds = new Set(unit.kind === "site" ? children.map((child) => child.id) : [unit.id]);
  const members = people.filter((person) =>
    unit.kind === "project" ? person.projects.some((name) => name.toLowerCase() === unit.name.toLowerCase())
      : person.departmentIds.some((id) => departmentIds.has(id)));
  const projects = unit.kind === "project" ? [] : [...new Set(members.flatMap((person) => person.projects))];
  const place = [unit.address, [unit.postalCode, unit.city].filter(Boolean).join(" "), unit.country].filter(Boolean).join(", ");
  const facts = [
    ["Address", place], ["Phone", unit.phone], ["Email", unit.email], ["Opening hours", unit.openingHours],
    ["Coordinates", unit.latitude !== undefined && unit.longitude !== undefined ? `${unit.latitude}, ${unit.longitude}` : ""],
  ].filter(([, value]) => value);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        {parent && <Button variant="outline" size="sm" onClick={() => onOpenUnit(parent.id)}>{KINDS[parent.kind].label}: <UnitName unit={parent} /></Button>}
        {unit.description && <p className="whitespace-pre-wrap">{unit.description}</p>}
        <dl className="space-y-2 text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6"><dt className="shrink-0 text-muted-foreground">{label}</dt><dd className="text-right break-words">{value}</dd></div>
          ))}
        </dl>
        {unit.latitude !== undefined && unit.longitude !== undefined && (
          <a className="inline-flex items-center gap-1 text-sm text-primary underline" target="_blank" rel="noreferrer noopener"
            href={`https://www.openstreetmap.org/?mlat=${unit.latitude}&mlon=${unit.longitude}#map=17/${unit.latitude}/${unit.longitude}`}>
            <MapPin className="size-4" /> Open on OpenStreetMap
          </a>
        )}
        <Section title="Links and files"><LinkList links={unit.links ?? []} /></Section>
        {(unit.documents?.length ?? 0) > 0 && (
          <Section title="Documentation">
            {unit.documents!.map((page, index) => (
              <details key={index} className="border bg-background p-3" open={unit.documents!.length === 1}>
                <summary className="cursor-pointer font-semibold">{page.title}</summary>
                <p className="mt-2 text-sm whitespace-pre-wrap">{page.body}</p>
              </details>
            ))}
          </Section>
        )}
      </div>

      <div className="space-y-4">
        {unit.kind === "site" && <SiteInfrastructureSummary siteId={unit.id} onOpen={() => onOpenInfrastructure(unit.id)} />}
        {children.length > 0 && (
          <Section title={unit.kind === "region" ? "Sites" : "Departments"}>
            <div className="flex flex-wrap gap-2">{children.map((child) => <Button key={child.id} size="sm" variant="secondary" onClick={() => onOpenUnit(child.id)}><UnitName unit={child} /></Button>)}</div>
          </Section>
        )}
        {unit.kind !== "region" && (
          <Section title={`People (${members.length})`}>
            <div className="flex flex-wrap gap-2">{members.map((person) => <Button key={person.id} size="sm" variant="outline" onClick={() => onOpenPerson(person.id)}>{person.restricted && <Lock />}{person.name}</Button>)}</div>
          </Section>
        )}
        {projects.length > 0 && (
          <Section title="Projects of these people">
            <div className="flex flex-wrap gap-2">
              {projects.map((name) => {
                const project = units.find((candidate) => candidate.kind === "project" && candidate.name.toLowerCase() === name.toLowerCase());
                return <Button key={name} size="sm" variant="secondary" disabled={!project} onClick={() => project && onOpenUnit(project.id)}>{name}</Button>;
              })}
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

function SiteInfrastructureSummary({ siteId, onOpen }: { siteId: string; onOpen: () => void }) {
  const { client } = useFleet();
  const [content, setContent] = useState<{ doc: SiteInfrastructure; plans: FloorPlan[] } | null>(null);
  useEffect(() => {
    Promise.all([client.getInfrastructure(siteId), client.listPlans(siteId)]).then(([doc, plans]) => setContent({ doc, plans })).catch(() => undefined);
  }, [client, siteId]);
  const counts = Object.entries(ASSET_KINDS)
    .map(([kind, { label }]) => [label, content?.doc.assets.filter((asset) => asset.kind === kind).length ?? 0] as const)
    .filter(([, count]) => count > 0);

  return (
    <Section title="Infrastructure">
      <p className="text-sm text-muted-foreground">
        {content ? `${content.plans.length} building plans · ${content.doc.links.length} connections` : "Loading…"}
        {counts.map(([label, count]) => ` · ${count} ${label.toLowerCase()}`)}
      </p>
      <Button size="sm" variant="secondary" onClick={onOpen}><Network /> Open plans, racks and network</Button>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <MonoLabel brackets>{title}</MonoLabel>
      {children}
    </section>
  );
}

interface FormProps {
  unit?: OrgUnit;
  kind: OrgUnitKind;
  units: OrgUnit[];
  scheme: ClearanceScheme;
  onSave: (request: OrgUnitRequest) => Promise<void>;
  onCancel: () => void;
}

/** What a unit placed under this parent would be asked for if it set nothing itself. */
function inheritedRequirement(parentId: string | undefined, units: OrgUnit[]) {
  const parent = units.find((candidate) => candidate.id === parentId);
  return parent && requirementOf(parent, units);
}

function UnitForm({ unit, kind, units, scheme, onSave, onCancel }: FormProps) {
  const [draft, setDraft] = useState<OrgUnitRequest>(() => {
    if (!unit) return { kind, name: "", links: [], documents: [] };
    const { id: _id, restricted: _restricted, ...rest } = unit;
    return { links: [], documents: [], ...rest };
  });
  const [latitude, setLatitude] = useState(String(unit?.latitude ?? ""));
  const [longitude, setLongitude] = useState(String(unit?.longitude ?? ""));
  const [problem, setProblem] = useState<string | null>(null);
  const set = (patch: Partial<OrgUnitRequest>) => setDraft((current) => ({ ...current, ...patch }));
  const parentKind = KINDS[kind].parent;
  const text = (key: "address" | "city" | "postalCode" | "country" | "phone" | "email" | "openingHours", label: string, extra: object = {}) => (
    <TextField label={label} value={draft[key] ?? ""} onChange={(value) => set({ [key]: value })} {...extra} />
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    const number = (value: string) => (value.trim() === "" ? undefined : Number(value));
    onSave({
      ...draft,
      name: draft.name.trim(),
      latitude: number(latitude),
      longitude: number(longitude),
      links: draft.links?.filter((link) => link.label.trim() && link.url.trim()),
      documents: draft.documents?.filter((page) => page.title.trim()),
    }).catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  };

  return (
    <form onSubmit={submit} className="space-y-6" aria-label={`${KINDS[kind].label} details`}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField label="Name *" required maxLength={48} value={draft.name} onChange={(name) => set({ name })} />
        {parentKind && (
          <LabelledSelect label={`In ${KINDS[parentKind].label.toLowerCase()}`} value={draft.parentId} none="None" onChange={(parentId) => set({ parentId })}
            options={units.filter((u) => u.kind === parentKind).map((u) => [u.id, u.name])} />
        )}
      </div>
      <RequirementFields scheme={scheme} draft={draft} inheritsFrom={inheritedRequirement(draft.parentId, units)?.from} onChange={set} />
      <TextArea label="Description" value={draft.description ?? ""} onChange={(description) => set({ description })} />
      {kind === "site" && (
        <div className="grid gap-4 md:grid-cols-2">
          {text("address", "Street address", { maxLength: 200 })}
          {text("city", "City", { maxLength: 80 })}
          {text("postalCode", "Postal code", { maxLength: 20 })}
          {text("country", "Country", { maxLength: 80 })}
          <TextField label="Latitude" type="number" step="any" min={-90} max={90} value={latitude} onChange={setLatitude} />
          <TextField label="Longitude" type="number" step="any" min={-180} max={180} value={longitude} onChange={setLongitude} />
          {text("phone", "Phone", { type: "tel", maxLength: 40 })}
          {text("email", "Email", { type: "email", maxLength: 254 })}
          {text("openingHours", "Opening hours", { maxLength: 200 })}
        </div>
      )}
      <LinksEditor links={draft.links ?? []} onChange={(links) => set({ links })} />
      <DocumentsEditor documents={draft.documents ?? []} onChange={(documents) => set({ documents })} />
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={!draft.name.trim()}>{unit ? "Save" : "Create"}</Button>
      </div>
    </form>
  );
}
