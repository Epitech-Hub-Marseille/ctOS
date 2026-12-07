import type { ClearanceMatch, ClearanceScheme, OrgUnitRequest } from "@ctos/contract";
import { LabelledSelect } from "./LabelledSelect";
import { MonoLabel } from "./MonoLabel";

interface Props {
  scheme: ClearanceScheme;
  levelIds: string[];
  match: ClearanceMatch;
  onChange: (patch: Pick<OrgUnitRequest, "requiredLevelIds" | "requiredLevelMatch">) => void;
}

/** One choice per kind of clearance, so that a unit never names two levels of the same kind. */
export function RequirementFields({ scheme, levelIds, match, onChange }: Props) {
  const kinds = scheme.kinds.filter((kind) => scheme.levels.some((level) => level.kindId === kind.id));
  if (kinds.length === 0) return null;

  return (
    <fieldset className="space-y-3">
      <legend><MonoLabel brackets>Clearance needed to see inside</MonoLabel></legend>
      <p className="text-sm text-muted-foreground">Choose a level in each kind that matters. With none chosen, every operator sees inside.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {kinds.map((kind) => {
          const levels = scheme.levels.filter((level) => level.kindId === kind.id);
          const chosen = levels.find((level) => levelIds.includes(level.id));
          const others = levelIds.filter((id) => id !== chosen?.id);
          return (
            <LabelledSelect key={kind.id} label={kind.name} value={chosen?.id} none="Not asked"
              onChange={(id) => onChange({ requiredLevelIds: id ? [...others, id] : others })}
              options={levels.map((level) => [level.id, `${level.code} · ${level.name} and above`])} />
          );
        })}
      </div>
      {levelIds.length > 1 && (
        <LabelledSelect label="To see inside, a person needs" value={match}
          onChange={(next) => onChange({ requiredLevelMatch: next as ClearanceMatch })}
          options={[["any", "Any one of these levels"], ["all", "All of these levels"]]} />
      )}
    </fieldset>
  );
}
