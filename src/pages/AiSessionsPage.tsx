import type { AiSessionSummary } from "@ctos/contract";
import { Eye, EyeOff, Video } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DoorsPanel } from "@/components/DoorsPanel";
import { MonoLabel } from "@/components/MonoLabel";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { describeAge, openAiView } from "@/lib/aiView";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 3000;

/** For admins: which AIs act now, what they have open, and a way to look over their shoulder. */
export function AiSessionsPage() {
  const { client } = useFleet();
  const [sessions, setSessions] = useState<AiSessionSummary[]>([]);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState<string | null>(null);

  const showError = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
  const refresh = useCallback(() => client.listAiSessions().then((list) => {
    setSessions(list);
    setNow(Date.now());
  }).catch(showError), [client]);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const open = (id: string, mode: "human" | "humanified") => {
    setError(null);
    openAiView(client, id, mode).catch(showError);
  };
  const onlineCount = sessions.filter((session) => session.isOnline).length;

  return (
    <div className="space-y-6">
      <section>
        <SectionHeading accent="violet" meta={`${onlineCount} online · ${sessions.length} AIs`}>AI sessions</SectionHeading>
        <p className="mb-4 text-sm text-muted-foreground">
          Every API key with the control shell scope is an AI. It is online while it acted in the last two minutes.
          Watch shows what it sees. Tap shows that and everything it types and is answered, and the AI is not told you look.
          Both are written in the server log.
        </p>
        {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}
        {sessions.length === 0 ? (
          <p className="text-muted-foreground">No AI yet. Create a key with the Control shell scope on the Access page.</p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {sessions.map((session) => (
              <li key={session.id} className={cn("space-y-3 border-l-4 bg-card p-4", session.isOnline ? "border-l-success" : "border-l-border")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-semibold">{session.name}</p>
                    <MonoLabel>{session.id.slice(0, 8)} · by {session.createdBy}</MonoLabel>
                  </div>
                  <span className={cn("shrink-0 font-mono text-[10px] tracking-widest uppercase", session.isOnline ? "text-success" : "text-muted-foreground")}>
                    {session.isOnline ? "Online" : "Idle"} · {describeAge(session.lastActivityAt, now)}
                  </span>
                </div>
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Devices open</dt>
                    <dd className="text-right">{session.openedDevices.length ? session.openedDevices.map((device) => device.name).join(", ") : "none"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Cameras</dt>
                    <dd className="flex items-center gap-1 text-right">
                      {session.cameras.length > 0 && <Video className="size-3.5 text-success" aria-hidden />}
                      {session.cameras.length ? `${session.cameras.length} on` : "off"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Last line</dt>
                    <dd className="min-w-0 truncate text-right font-mono text-xs">{session.lastCommand ?? "none"}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => open(session.id, "human")}><Eye /> Watch</Button>
                  <Button size="sm" onClick={() => open(session.id, "humanified")}><EyeOff /> Tap the humanified shell</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <DoorsPanel />
    </div>
  );
}
