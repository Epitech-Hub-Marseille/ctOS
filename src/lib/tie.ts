import type { Person, PersonRequest } from "@ctos/contract";
import { draftOf, toRequest } from "./profileForm";

export type TieKind = "department" | "project" | "system";

/**
 * The profile with the tie added, or removed when it was already there.
 *
 * @param value the id of a department, or the name of a project or system
 */
export function toggleTie(person: Person, kind: TieKind, value: string): PersonRequest {
  const request = toRequest(draftOf(person));
  const key = kind === "department" ? "departmentIds" : kind === "project" ? "projects" : "systems";
  const list = request[key];
  const without = list.filter((entry) => entry.toLowerCase() !== value.toLowerCase());
  return { ...request, [key]: without.length < list.length ? without : [...list, value] };
}
