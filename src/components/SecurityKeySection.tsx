import type { SecurityKey } from "@ctos/contract";
import { Eye, EyeOff, RefreshCw, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFleet } from "@/state/FleetProvider";

/** Three groups of four digits, easier to read and to type. */
export function groupedKey(key: string): string {
  return `${key.slice(0, 4)} ${key.slice(4, 8)} ${key.slice(8)}`;
}

/**
 * The Security Execution Key (SEK) of the signed-in admin. It is typed in the window of an emergency
 * procedure to start it or to end it. It stays hidden until asked for.
 */
export function SecurityKeySection() {
  const { client } = useFleet();
  const [key, setKey] = useState<SecurityKey | null>(null);
  const [isShown, setIsShown] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  useEffect(() => {
    client.getSecurityKey().then(setKey).catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  }, [client]);

  const renew = () => client.renewSecurityKey().then((renewed) => { setKey(renewed); setIsShown(true); })
    .catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));

  return (
    <section>
      <SectionHeading accent="hot" meta="Emergency">Security Execution Key</SectionHeading>
      <p className="mb-4 text-sm text-muted-foreground">
        Your SEK starts and ends the emergency procedures: the AI network shutdown and the central lockdown. It is yours alone,
        every use is logged under your name, and three wrong keys lock you out for ten minutes. Keep it to yourself, and renew it if anyone saw it.
      </p>
      {problem && <Alert variant="destructive" className="mb-4"><AlertDescription>{problem}</AlertDescription></Alert>}
      {key && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-3 border bg-card px-4 py-2 font-mono text-3xl tracking-widest" aria-label="Security Execution Key">
            <ShieldAlert className="size-6 text-hot" aria-hidden />
            {isShown ? groupedKey(key.key) : "•••• •••• ••••"}
          </span>
          <Button variant="outline" onClick={() => setIsShown((current) => !current)}>
            {isShown ? <><EyeOff /> Hide</> : <><Eye /> Show</>}
          </Button>
          <Button variant="outline" onClick={() => setConfirmation({ tone: "amber", title: "Renew my SEK", confirmLabel: "Renew it",
            description: "Your current key stops working at once. You get a new one to use from now on.", onConfirm: () => void renew() })}>
            <RefreshCw /> Renew
          </Button>
        </div>
      )}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </section>
  );
}
