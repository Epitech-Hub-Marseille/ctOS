import type { EmergencyKind } from "@ctos/contract";
import { Siren } from "lucide-react";
import { useState } from "react";
import { EmergencyWindow, LiftWindow, PROCEDURES } from "@/components/EmergencyWindow";
import { SectionHeading } from "@/components/SectionHeading";
import { Button } from "@/components/ui/button";
import { useEmergency } from "@/state/EmergencyProvider";

/** The two emergency procedures of ctOS. Each opens a window where the admin enters their Security Execution Key. */
export function EmergencyPage() {
  const { state } = useEmergency();
  const [opened, setOpened] = useState<EmergencyKind | "lift" | null>(null);
  const isOn = state.kind !== "none";

  return (
    <div className="space-y-8">
      <SectionHeading accent="hot" meta="Administrators only">Emergency procedures</SectionHeading>
      {isOn && (
        <div className="flex flex-wrap items-center gap-4 border-2 border-destructive bg-destructive/15 p-4">
          <Siren className="size-8 text-destructive" aria-hidden />
          <p className="min-w-0 flex-1 text-lg">
            <strong>{state.kind === "lockdown" ? "Central lockdown" : "AI network isolation"}</strong> is on
            {state.by ? <>, started by {state.by}</> : null}.
          </p>
          <Button onClick={() => setOpened("lift")}>End it</Button>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {(Object.keys(PROCEDURES) as EmergencyKind[]).map((kind) => (
          <section key={kind} className="flex flex-col gap-3 border bg-card p-5">
            <h3 className="font-display text-2xl uppercase">{PROCEDURES[kind].title}</h3>
            <p className="flex-1 text-sm text-muted-foreground">{PROCEDURES[kind].effect}</p>
            <p className="text-xs text-muted-foreground">Opening the window warns every robot with an announcement and an alarm.</p>
            <Button variant="destructive" disabled={isOn} onClick={() => setOpened(kind)}>Open the procedure</Button>
          </section>
        ))}
      </div>
      {opened === "lift" ? <LiftWindow onClose={() => setOpened(null)} /> : opened && <EmergencyWindow kind={opened} onClose={() => setOpened(null)} />}
    </div>
  );
}
