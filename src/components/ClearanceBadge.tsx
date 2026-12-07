import { Lock } from "lucide-react";

interface Props {
  level: { code: string; name: string; color: string };
  /** Adds a padlock, for a level something requires. */
  isRequirement?: boolean;
}

/** A level as a coloured mark with its code and name. */
export function ClearanceBadge({ level, isRequirement = false }: Props) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 border px-2 py-0.5 font-mono text-xs" style={{ borderColor: level.color }}>
      {isRequirement && <Lock className="size-3" aria-label="Requires" />}
      <span className="font-bold" style={{ color: level.color }}>{level.code}</span>
      <span className="truncate text-muted-foreground">{level.name}</span>
    </span>
  );
}
