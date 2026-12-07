import type { OrgUnit } from "@ctos/contract";
import { Lock } from "lucide-react";

/** The name of a unit. A locked one arrives from the server named "Restricted" and gets a lock. */
export function UnitName({ unit }: { unit: OrgUnit }) {
  if (!unit.restricted) return <>{unit.name}</>;
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <Lock className="size-3.5" aria-hidden />
      {unit.name}
    </span>
  );
}

/** What stands in place of the contents of a locked unit, over the ctZNOS backdrop the robots also show. */
export function AccessDenied() {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center gap-4 border bg-[url(/brand/ctznos-network.svg)] bg-cover bg-center p-6 text-center">
      <div className="flex flex-col items-center gap-3 border bg-black/85 px-10 py-8">
        <Lock className="size-14 text-foreground" aria-hidden />
        <p className="font-display text-4xl uppercase">Restricted</p>
        <p className="text-sm text-muted-foreground">Your clearance does not open this. Ask an administrator if you need it.</p>
      </div>
    </div>
  );
}
