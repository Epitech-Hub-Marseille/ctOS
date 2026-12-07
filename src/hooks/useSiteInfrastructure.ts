import type { SiteInfrastructure } from "@ctos/contract";
import { useCallback, useEffect, useRef, useState } from "react";
import { SaveQueue } from "@/lib/saveQueue";
import { useFleet } from "@/state/FleetProvider";

/**
 * The equipment of one site. A change shows at once and is saved right away. Changes made elsewhere
 * are loaded as the server announces them.
 */
export function useSiteInfrastructure(siteId: string) {
  const { client, znosRevision } = useFleet();
  const [doc, setDoc] = useState<SiteInfrastructure | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const queue = useRef<SaveQueue<SiteInfrastructure> | null>(null);

  const load = useCallback(async () => {
    try {
      const loaded = await client.getInfrastructure(siteId);
      // A change made while loading is newer than what was loaded.
      if (queue.current && !queue.current.isIdle) return;
      queue.current = new SaveQueue(loaded, (next) => client.saveInfrastructure(siteId, next), (error) => {
        setProblem(error instanceof Error ? error.message : String(error));
        queue.current = null;
        void load();
      });
      setDoc(loaded);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, [client, siteId]);

  useEffect(() => {
    queue.current = null;
    setDoc(null);
    setProblem(null);
  }, [siteId]);
  useEffect(() => {
    void load();
  }, [load, znosRevision]);

  const change = useCallback((update: (current: SiteInfrastructure) => SiteInfrastructure) => {
    if (!queue.current) return;
    setProblem(null);
    setDoc(queue.current.change(update));
  }, []);

  return { doc: doc?.siteId === siteId ? doc : null, problem, change };
}
