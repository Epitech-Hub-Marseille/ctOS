import type { ClearanceScheme } from "@ctos/contract";
import { useCallback, useEffect, useState } from "react";
import { useFleet } from "@/state/FleetProvider";

const EMPTY: ClearanceScheme = { kinds: [], levels: [], grants: [], presets: [] };

/** The clearance scale and grants, loaded again whenever anyone changes them. */
export function useClearance(): { scheme: ClearanceScheme; problem: string | null; reload: () => void } {
  const { client, znosRevision } = useFleet();
  const [scheme, setScheme] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(() => {
    client.getClearance().then((next) => { setScheme(next); setProblem(null); })
      .catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  }, [client]);
  useEffect(reload, [reload, znosRevision]);

  return { scheme, problem, reload };
}
