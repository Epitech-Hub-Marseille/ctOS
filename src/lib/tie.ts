import type { Person, PersonRequest } from "@ctos/contract";
import { draftOf, toRequest } from "./profileForm";

export type TieKind = "department" | "project" | "system";

const LIST_OF = { department: "departments", project: "projects", system: "systems" } as const;

/** The profile with the tie added, or removed when it was already there. */
export function toggleTie(person: Person, kind: TieKind, name: string): PersonRequest {
  const request = toRequest(draftOf(person));
  const list = person[LIST_OF[kind]];
  const without = list.filter((entry) => entry.toLowerCase() !== name.toLowerCase());
  return { ...request, [LIST_OF[kind]]: without.length < list.length ? without : [...list, name] };
}
