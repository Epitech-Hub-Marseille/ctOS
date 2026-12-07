import type { Person, PersonDetail, PersonRequest, PersonRole, ResourceLink } from "@ctos/contract";

/** The profile as typed: projects and systems are one comma separated line each. */
export interface ProfileDraft {
  name: string;
  email: string;
  role: PersonRole;
  title: string;
  phone: string;
  managerId: string;
  startDate: string;
  endDate: string;
  notes: string;
  departmentIds: string[];
  projects: string;
  systems: string;
  details: PersonDetail[];
  links: ResourceLink[];
}

export const toList = (line: string): string[] => [...new Set(line.split(",").map((part) => part.trim()).filter(Boolean))];

export function draftOf(person?: Person): ProfileDraft {
  return {
    name: person?.name ?? "",
    email: person?.email ?? "",
    role: person?.role ?? "normal",
    title: person?.title ?? "",
    phone: person?.phone ?? "",
    managerId: person?.managerId ?? "",
    startDate: person?.startDate ?? "",
    endDate: person?.endDate ?? "",
    notes: person?.notes ?? "",
    departmentIds: person?.departmentIds ?? [],
    projects: person?.projects.join(", ") ?? "",
    systems: person?.systems.join(", ") ?? "",
    details: person?.details ?? [],
    links: person?.links ?? [],
  };
}

export function toRequest(draft: ProfileDraft): PersonRequest {
  const optional = (value: string) => value.trim() || undefined;
  return {
    name: draft.name.trim(),
    email: draft.email.trim(),
    role: draft.role,
    title: optional(draft.title),
    phone: optional(draft.phone),
    managerId: optional(draft.managerId),
    startDate: optional(draft.startDate),
    endDate: optional(draft.endDate),
    notes: optional(draft.notes),
    departmentIds: draft.departmentIds,
    projects: toList(draft.projects),
    systems: toList(draft.systems),
    // A line left half empty is dropped rather than refused.
    details: draft.details.filter((detail) => detail.label.trim() && detail.value.trim()),
    links: draft.links.filter((link) => link.label.trim() && link.url.trim()),
  };
}
