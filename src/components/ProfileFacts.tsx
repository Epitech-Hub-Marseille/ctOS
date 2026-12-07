import type { Person } from "@ctos/contract";
import { ClearanceBadge } from "./ClearanceBadge";
import { LinkList } from "./Fields";
import { Tag } from "./Tag";

const ROLE_NAMES = { admin: "Admin", operator: "Operator", normal: "Normal" } as const;

/** What a ctZNOS profile says about a person, beyond the name and the face. */
export function ProfileFacts({ person }: { person: Person }) {
  const lists = [
    { label: "Departments", values: person.departments, color: "violet" },
    { label: "Projects", values: person.projects, color: "green" },
    { label: "Systems", values: person.systems, color: "yellow" },
  ] as const;
  const lines = [
    { label: "Role", value: ROLE_NAMES[person.role] },
    ...(person.email ? [{ label: "Email", value: person.email }] : []),
    ...(person.account ? [{ label: "Account", value: `${person.account.provider} · ${person.account.role}` }] : []),
    ...(person.account?.groups.length ? [{ label: "Groups", value: person.account.groups.join(", ") }] : []),
    ...(person.phone ? [{ label: "Phone", value: person.phone }] : []),
    ...(person.managerName ? [{ label: "Reports to", value: person.managerName }] : []),
    ...(person.startDate ? [{ label: "Since", value: person.startDate }] : []),
    ...(person.endDate ? [{ label: "Until", value: person.endDate }] : []),
    ...person.details,
  ];

  return (
    <div className="space-y-2 text-sm">
      <dl className="space-y-1">
        {lines.map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {(person.isAdminAccount || person.clearances) && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Clearance</p>
          {person.isAdminAccount && <p className="font-semibold">ctOS administrator: everything, everywhere</p>}
          {person.clearances?.map((clearance) => (
            <div key={`${clearance.kind} ${clearance.site ?? ""}`} className="flex items-center justify-between gap-3">
              <span>{clearance.kind} · {clearance.site ?? "Intersite"}</span>
              <ClearanceBadge level={clearance} />
            </div>
          ))}
        </div>
      )}
      {person.notes && <p className="border-l-2 pl-3 whitespace-pre-wrap">{person.notes}</p>}
      {person.links.length > 0 && <LinkList links={person.links} />}
      {lists.filter((list) => list.values.length > 0).map(({ label, values, color }) => (
        <div key={label} className="space-y-1">
          <p className="text-xs text-muted-foreground">{label}</p>
          <div className="flex flex-wrap gap-1">{values.map((value) => <Tag key={value} color={color}>{value}</Tag>)}</div>
        </div>
      ))}
    </div>
  );
}
