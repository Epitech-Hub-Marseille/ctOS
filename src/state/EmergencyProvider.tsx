import type { EmergencyState } from "@ctos/contract";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getEmergency } from "@/api/client";

const POLL_MS = 4_000;
const NONE: EmergencyState = { kind: "none" };
const EmergencyContext = createContext<{ state: EmergencyState }>({ state: NONE });

export const useEmergency = () => useContext(EmergencyContext);

/** Asks the server what emergency is on every few seconds, also before sign-in: a lockdown has to show on the login page. */
export function EmergencyProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<EmergencyState>(NONE);
  useEffect(() => {
    const ask = () => getEmergency().then(setState).catch(() => undefined);
    void ask();
    const timer = setInterval(ask, POLL_MS);
    return () => clearInterval(timer);
  }, []);
  return <EmergencyContext.Provider value={{ state }}>{children}</EmergencyContext.Provider>;
}
