import type { Person } from "@ctos/contract";

const textOf = (person: Person): string =>
  [person.name, person.email, person.title, ...person.departments, ...person.projects, ...person.systems].join(" ").toLowerCase();

/**
 * Profiles containing every word of the query somewhere. Plain substrings on purpose: matching
 * scattered letters returned people who had nothing to do with what was typed. Names that match come first.
 */
export function searchProfiles(people: Person[], query: string): Person[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = people.filter((person) => !person.restricted && words.every((word) => textOf(person).includes(word)));
  const isByName = (person: Person) => words.every((word) => person.name.toLowerCase().includes(word));
  return [...matches.filter(isByName), ...matches.filter((person) => !isByName(person))];
}
