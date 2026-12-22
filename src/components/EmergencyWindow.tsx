import type { EmergencyKind } from "@ctos/contract";
import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFleet } from "@/state/FleetProvider";

/** The window says again that it is open this often, which has to be well under the time the server waits. */
const HEARTBEAT_MS = 20_000;

export const PROCEDURES: Record<EmergencyKind, { title: string; effect: string; confirm: string }> = {
  "ai-shutdown": {
    title: "Emergency AI Network Shutdown",
    effect: "Cuts access for every AI and every API key, closes what they have open and stops what they started on the robots. Every robot plays an alarm for 30 seconds and shows the isolation message. People keep their access.",
    confirm: "Isolate the AI network",
  },
  lockdown: {
    title: "Central Lockdown",
    effect: "Cuts access to everything. Only administrators can sign in, everybody else is signed out. Every robot plays a faint alarm without end and shows the lockdown message, until an administrator lifts it.",
    confirm: "Start the lockdown",
  },
};

/**
 * The window of one emergency procedure. Opening it already warns the robots (an announcement and an alarm)
 * that somebody is about to enter an emergency code, and closing it without using the key takes that back.
 */
export function EmergencyWindow({ kind, onClose }: { kind: EmergencyKind; onClose: () => void }) {
  const { client } = useFleet();
  const [key, setKey] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const procedure = PROCEDURES[kind];

  useEffect(() => {
    const warn = () => void client.armEmergency(kind).catch(() => undefined);
    warn();
    const timer = setInterval(warn, HEARTBEAT_MS);
    return () => {
      clearInterval(timer);
      void client.disarmEmergency(kind).catch(() => undefined);
    };
  }, [client, kind]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    setProblem(null);
    try {
      await client.startEmergency(kind, key.replace(/\s/g, ""));
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setKey("");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal kind="Emergency procedure" title={procedure.title} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <Alert variant="destructive"><AlertDescription>
          The robots have been warned that somebody is about to enter an emergency code. {procedure.effect}
        </AlertDescription></Alert>
        <div className="space-y-2">
          <Label htmlFor="sek">Security Execution Key</Label>
          <Input id="sek" type="password" inputMode="numeric" autoComplete="off" autoFocus value={key}
            onChange={(event) => setKey(event.target.value)} className="max-w-xs font-mono text-xl tracking-widest" placeholder="•••• •••• ••••" />
          <p className="text-xs text-muted-foreground">Your own key, from your profile. Three wrong keys lock you out for ten minutes.</p>
        </div>
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <div className="flex gap-3">
          <Button type="submit" variant="destructive" disabled={isBusy || key.replace(/\s/g, "").length < 12}>{procedure.confirm}</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Ends whatever emergency is on, with the key of the signed-in admin. */
export function LiftWindow({ onClose }: { onClose: () => void }) {
  const { client } = useFleet();
  const [key, setKey] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await client.liftEmergency(key.replace(/\s/g, ""));
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setKey("");
    }
  };

  return (
    <Modal kind="Emergency procedure" title="End the emergency" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="sek-lift">Security Execution Key</Label>
          <Input id="sek-lift" type="password" inputMode="numeric" autoComplete="off" autoFocus value={key}
            onChange={(event) => setKey(event.target.value)} className="max-w-xs font-mono text-xl tracking-widest" placeholder="•••• •••• ••••" />
        </div>
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <div className="flex gap-3">
          <Button type="submit" disabled={key.replace(/\s/g, "").length < 12}>End the emergency</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}
