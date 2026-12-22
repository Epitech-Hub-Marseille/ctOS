import type { CampusSnapshot } from "@ctos/contract";
import { useCallback, useEffect, useState } from "react";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 5000;

/** The campus as ctOS last read it. Null while nothing was read, or when this person may not see it. */
export function useCampus(): CampusSnapshot | null {
  return useCampusState().campus;
}

/** The same with a way to take what a call answered, and the reason a read failed. */
export function useCampusState() {
  const { client, user } = useFleet();
  const [campus, setCampus] = useState<CampusSnapshot | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const canRead = user.role !== "viewer";

  const reload = useCallback(async () => {
    if (!canRead) return;
    try {
      setCampus(await client.getCampus());
      setProblem(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, [client, canRead]);

  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => void reload(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  return { campus, problem, reload, replace: setCampus };
}
