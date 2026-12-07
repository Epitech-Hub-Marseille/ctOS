import type { ClearanceScheme } from "@ctos/contract";

/** Choices for a select: every level, grouped by kind and named with it, since codes repeat between kinds. */
export function levelOptions({ kinds, levels }: ClearanceScheme, suffix = ""): string[][] {
  return kinds.flatMap((kind) =>
    levels.filter((level) => level.kindId === kind.id).map((level) => [level.id, `${kind.name} · ${level.code} · ${level.name}${suffix}`]));
}
