import type { Person } from "@ctos/contract";

/** The picture the person chose, or else the one taken when they accepted recognition. Base64 JPEG. */
export function pictureOf(person: Pick<Person, "displayPhoto" | "photo">): string | undefined {
  return person.displayPhoto ?? person.photo;
}
