import { Siren } from "lucide-react";
import { useEmergency } from "@/state/EmergencyProvider";

/** The message of an emergency, for everybody who is not shut out entirely. */
export function EmergencyBanner() {
  const { state } = useEmergency();
  if (state.kind === "none") return null;
  const isLockdown = state.kind === "lockdown";
  return (
    <div role="alert" className="sticky top-0 z-50 flex items-center gap-4 bg-destructive px-5 py-3 text-destructive-foreground">
      <Siren className="size-7 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="font-display text-3xl leading-none tracking-widest uppercase">{isLockdown ? "Lockdown" : "Emergency"}</p>
        <p className="mt-1 text-lg font-semibold tracking-wider uppercase">{isLockdown ? "Activity interrupted" : "AI network isolation"}</p>
        {!isLockdown && <p className="text-sm">Contact administration for further notice</p>}
      </div>
    </div>
  );
}
