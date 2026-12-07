import type { OrgUnit } from "@ctos/contract";
import { useCallback, useEffect, useState } from "react";
import { useFleet } from "@/state/FleetProvider";

/** Regions, sites and departments, loaded again whenever anyone changes them. */
export function useOrganisation(): { units: OrgUnit[]; problem: string | null; reload: () => void } {
  const { client, znosRevision } = useFleet();
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(() => {
    client.listOrgUnits().then((list) => { setUnits(list); setProblem(null); })
      .catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  }, [client]);
  useEffect(reload, [reload, znosRevision]);

  return { units, problem, reload };
}
