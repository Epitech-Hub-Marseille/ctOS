export interface Sighting {
  personId: string;
  lastSeenAt: number;
}

const MAX_SIGHTINGS = 12;

/** Adds who was just seen. The most recently seen come first, the oldest are dropped. */
export function mergeSightings(previous: Sighting[], personIds: string[], at: number): Sighting[] {
  if (personIds.length === 0) return previous;
  const seenNow = [...new Set(personIds)].map((personId) => ({ personId, lastSeenAt: at }));
  const others = previous.filter((sighting) => !personIds.includes(sighting.personId));
  return [...seenNow, ...others].slice(0, MAX_SIGHTINGS);
}
