import type { Person, PersonDetail, PersonRequest, PersonRole } from "@ctos/contract";

/** The profile as typed: lists are one comma separated line each. */
export interface ProfileDraft {
  name: string;
  email: string;
  role: PersonRole;
  title: string;
  departments: string;
  projects: string;
  systems: string;
  details: PersonDetail[];
}

export const toList = (line: string): string[] => [...new Set(line.split(",").map((part) => part.trim()).filter(Boolean))];

export function draftOf(person?: Person): ProfileDraft {
  return {
    name: person?.name ?? "",
    email: person?.email ?? "",
    role: person?.role ?? "normal",
    title: person?.title ?? "",
    departments: person?.departments.join(", ") ?? "",
    projects: person?.projects.join(", ") ?? "",
    systems: person?.systems.join(", ") ?? "",
    details: person?.details ?? [],
  };
}

export function toRequest(draft: ProfileDraft): PersonRequest {
  return {
    name: draft.name.trim(),
    email: draft.email.trim(),
    role: draft.role,
    title: draft.title.trim() || undefined,
    departments: toList(draft.departments),
    projects: toList(draft.projects),
    systems: toList(draft.systems),
    // A line left half empty is dropped rather than refused.
    details: draft.details.filter((detail) => detail.label.trim() && detail.value.trim()),
  };
}
