import type { ClearanceMatch, ClearanceScheme, OrgUnit, OrgUnitRequest } from "@ctos/contract";
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LabelledSelect } from "./LabelledSelect";
import { MonoLabel } from "./MonoLabel";

interface Props {
  scheme: ClearanceScheme;
  draft: OrgUnitRequest;
  /** The unit above whose requirement applies while this one sets none. */
  inheritsFrom?: OrgUnit;
  onChange: (patch: Pick<OrgUnitRequest, "requiredLevelIds" | "requiredLevelMatch" | "isOpenToAll">) => void;
}

/** One choice per kind of clearance, so that a unit never names two levels of the same kind. */
export function RequirementFields({ scheme, draft, inheritsFrom, onChange }: Props) {
  const openId = useId();
  const kinds = scheme.kinds.filter((kind) => scheme.levels.some((level) => level.kindId === kind.id));
  if (kinds.length === 0) return null;
  const levelIds = draft.requiredLevelIds ?? [];
  const nothingChosen = inheritsFrom
    ? `With none chosen, what ${inheritsFrom.name} asks for applies.`
    : "With none chosen, every operator sees inside.";

  return (
    <fieldset className="space-y-3">
      <legend><MonoLabel brackets>Clearance needed to see inside</MonoLabel></legend>
      <p className="text-sm text-muted-foreground">Choose a level in each kind that matters. {nothingChosen} What is set here also applies to everything below.</p>
      {inheritsFrom && (
        <div className="flex items-center gap-2">
          <Switch id={openId} checked={draft.isOpenToAll ?? false}
            onCheckedChange={(isOpenToAll) => onChange({ isOpenToAll, ...(isOpenToAll ? { requiredLevelIds: [] } : {}) })} />
          <Label htmlFor={openId}>Open to every operator, although {inheritsFrom.name} is restricted</Label>
        </div>
      )}
      {!(inheritsFrom && draft.isOpenToAll) && (
        <div className="grid gap-4 md:grid-cols-2">
          {kinds.map((kind) => {
            const levels = scheme.levels.filter((level) => level.kindId === kind.id);
            const chosen = levels.find((level) => levelIds.includes(level.id));
            const others = levelIds.filter((id) => id !== chosen?.id);
            return (
              <LabelledSelect key={kind.id} label={kind.name} value={chosen?.id} none="Not asked"
                onChange={(id) => onChange({ requiredLevelIds: id ? [...others, id] : others, isOpenToAll: false })}
                options={levels.map((level) => [level.id, `${level.code} · ${level.name} and above`])} />
            );
          })}
        </div>
      )}
      {levelIds.length > 1 && (
        <LabelledSelect label="To see inside, a person needs" value={draft.requiredLevelMatch ?? "any"}
          onChange={(next) => onChange({ requiredLevelMatch: next as ClearanceMatch })}
          options={[["any", "Any one of these levels"], ["all", "All of these levels"]]} />
      )}
    </fieldset>
  );
}
