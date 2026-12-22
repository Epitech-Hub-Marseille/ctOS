import type { MaintenanceCode } from "@ctos/contract";
import { Eye, EyeOff, KeyRound, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFleet } from "@/state/FleetProvider";

/** Four digits, a space, four digits: easier to read out and to type on the keypad of a robot. */
export function groupedCode(code: string): string {
  return `${code.slice(0, 4)} ${code.slice(4)}`;
}

/**
 * The maintenance code of the signed-in operator or admin. Typing it on the keypad of a robot opens
 * its preferences and tells the robot, and the server log, who did it. It stays hidden until asked for.
 */
export function MaintenanceCodeSection() {
  const { client } = useFleet();
  const [code, setCode] = useState<MaintenanceCode | null>(null);
  const [isShown, setIsShown] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  useEffect(() => {
    client.getMaintenanceCode().then(setCode).catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  }, [client]);

  const renew = () => client.renewMaintenanceCode().then((renewed) => { setCode(renewed); setIsShown(true); })
    .catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));

  return (
    <section>
      <SectionHeading accent="primary" meta="Robots">Maintenance code</SectionHeading>
      <p className="mb-4 text-sm text-muted-foreground">
        Type this code on the keypad of a robot to open its preferences. It names you: the robot greets you with it and the
        server logs who opened what. Keep it to yourself, and renew it if anyone saw it.
      </p>
      {problem && <Alert variant="destructive" className="mb-4"><AlertDescription>{problem}</AlertDescription></Alert>}
      {code && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-3 border bg-card px-4 py-2 font-mono text-3xl tracking-widest" aria-label="Maintenance code">
            <KeyRound className="size-6 text-muted-foreground" aria-hidden />
            {isShown ? groupedCode(code.code) : "•••• ••••"}
          </span>
          <Button variant="outline" onClick={() => setIsShown((current) => !current)}>
            {isShown ? <><EyeOff /> Hide</> : <><Eye /> Show</>}
          </Button>
          <Button variant="outline" onClick={() => setConfirmation({ tone: "amber", title: "Renew my code", confirmLabel: "Renew it",
            description: "Your current code stops working at once, on every robot. You get a new one to use from now on.", onConfirm: () => void renew() })}>
            <RefreshCw /> Renew
          </Button>
        </div>
      )}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </section>
  );
}
