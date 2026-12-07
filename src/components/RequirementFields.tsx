import type { ClearanceScheme } from "@ctos/contract";
import { LabelledSelect } from "./LabelledSelect";
import { MonoLabel } from "./MonoLabel";

interface Props {
  scheme: ClearanceScheme;
  levelIds: string[];
  onChange: (levelIds: string[]) => void;
}

/** One choice per kind of clearance, so that a unit never names two levels of the same kind. */
export function RequirementFields({ scheme, levelIds, onChange }: Props) {
  const kinds = scheme.kinds.filter((kind) => scheme.levels.some((level) => level.kindId === kind.id));
  if (kinds.length === 0) return null;

  return (
    <fieldset className="space-y-3">
      <legend><MonoLabel brackets>Clearance needed to see inside</MonoLabel></legend>
      <p className="text-sm text-muted-foreground">Holding any one of the chosen levels is enough. With none chosen, every operator sees inside.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {kinds.map((kind) => {
          const levels = scheme.levels.filter((level) => level.kindId === kind.id);
          const chosen = levels.find((level) => levelIds.includes(level.id));
          const others = levelIds.filter((id) => id !== chosen?.id);
          return (
            <LabelledSelect key={kind.id} label={kind.name} value={chosen?.id} none="Not accepted"
              onChange={(id) => onChange(id ? [...others, id] : others)}
              options={levels.map((level) => [level.id, `${level.code} · ${level.name} and above`])} />
          );
        })}
      </div>
    </fieldset>
  );
}
