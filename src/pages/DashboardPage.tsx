import type { Alert as SystemAlert, AlertCategory, Role } from "@ctos/contract";
import { Activity, Bot, Info, OctagonAlert, ScanFace, ShieldCheck, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ActivityCard } from "@/components/ActivityCard";
import { AgentPin } from "@/components/AgentPin";
import { BatteryBar } from "@/components/BatteryBar";
import { MonoLabel } from "@/components/MonoLabel";
import { SectionHeading } from "@/components/SectionHeading";
import { StatusBadge } from "@/components/StatusBadge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/timeAgo";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";

const LOW_BATTERY_PERCENT = 20;
const PENDING_REFRESH_MS = 10_000;
const SHOWN_ALERTS = 30;
const SHOWN_ACTIVITY = 5;

const EVERYONE: Role[] = ["viewer", "operator", "admin"];
const SHORTCUTS: { to: string; label: string; hint: string; icon: LucideIcon; color: string; roles: Role[] }[] = [
  { to: "/devices", label: "Device inventory", hint: "Robots and their state", icon: Bot, color: "text-primary", roles: EVERYONE },
  { to: "/ctznos", label: "ctZNOS", hint: "People and what they are tied to", icon: ScanFace, color: "text-violet", roles: ["operator", "admin"] },
  { to: "/activity", label: "Activity", hint: "Orders of this session", icon: Activity, color: "text-success", roles: EVERYONE },
  { to: "/enrollment", label: "Enrollment", hint: "Devices asking to join", icon: ShieldCheck, color: "text-warning", roles: ["admin"] },
  { to: "/access", label: "Access", hint: "Groups that may sign in", icon: Users, color: "text-hot", roles: ["admin"] },
];

const SEVERITY = {
  info: { icon: Info, style: "border-l-primary", tint: "text-primary" },
  warning: { icon: TriangleAlert, style: "border-l-warning", tint: "text-warning" },
  critical: { icon: OctagonAlert, style: "border-l-destructive bg-destructive/10", tint: "text-destructive" },
} as const;

const FILTERS: { id: AlertCategory | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "override", label: "Overrides" },
  { id: "robot", label: "Robots" },
  { id: "people", label: "People" },
];

/** What is going on right now, and the ways into the rest of the console. */
export function DashboardPage() {
  const { client, user, devices, commands, activity, alerts, loadError } = useFleet();
  const [pendingEnrollments, setPendingEnrollments] = useState(0);
  const [filter, setFilter] = useState<AlertCategory | "all">("all");

  useEffect(() => {
    if (user.role !== "admin") return;
    const refresh = () => client.listEnrollments()
      .then((all) => setPendingEnrollments(all.filter((e) => e.status === "pending").length)).catch(() => undefined);
    void refresh();
    const timer = window.setInterval(refresh, PENDING_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [client, user.role]);

  const online = devices.filter((d) => d.status !== "offline");
  const controlled = devices.filter((d) => d.controller);
  const openOrders = Object.values(commands).flat().filter((c) => c.status === "accepted" || c.status === "running");
  const shownAlerts = alerts.filter((alert) => filter === "all" || alert.category === filter).slice(0, SHOWN_ALERTS);
  const filters = FILTERS.filter((entry) => entry.id !== "people" || user.role !== "viewer");

  return (
    <div className="space-y-8">
      {loadError && <Alert variant="destructive"><AlertDescription>{loadError}</AlertDescription></Alert>}

      <section aria-label="Status" className="grid border bg-card sm:grid-cols-2 xl:grid-cols-4 xl:divide-x">
        <Figure label="Robots online" value={`${online.length}/${devices.length}`} tone="text-success" />
        <Figure label="Under control" value={String(controlled.length)} tone={controlled.length ? "text-violet" : undefined} />
        <Figure label="Low battery" value={String(online.filter((d) => d.batteryPercent < LOW_BATTERY_PERCENT).length)} tone="text-warning" />
        <Figure label="Open orders" value={String(openOrders.length)} tone="text-primary" />
      </section>

      <nav aria-label="Shortcuts" className="flex flex-wrap gap-3">
        {SHORTCUTS.filter((item) => item.roles.includes(user.role)).map(({ to, label, hint, icon: Icon, color }) => (
          <Link key={to} to={to} className="group relative flex min-w-44 flex-1 flex-col items-center gap-2 border bg-card p-5 text-center transition-colors hover:border-primary focus-visible:border-primary focus-visible:outline-none">
            <Icon className={cn("size-9 transition-transform group-hover:scale-110", color)} aria-hidden />
            <span className="font-display text-xl tracking-wide uppercase">{label}</span>
            <span className="text-xs text-muted-foreground">{hint}</span>
            {to === "/enrollment" && pendingEnrollments > 0 && (
              <span className="absolute top-2 right-2 bg-hot px-2 py-0.5 font-mono text-xs font-bold text-black">{pendingEnrollments} waiting</span>
            )}
          </Link>
        ))}
      </nav>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <SectionHeading accent="hot" meta={`${alerts.length} kept`}>ZN alerts</SectionHeading>
          <div className="mb-3 flex gap-2">
            {filters.map(({ id, label }) => (
              <Button key={id} size="sm" variant={filter === id ? "default" : "secondary"} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>
            ))}
          </div>
          {shownAlerts.length === 0 && <p className="text-muted-foreground">Nothing to report.</p>}
          <ul className="max-h-[34rem] space-y-2 overflow-y-auto" aria-live="polite">
            {shownAlerts.map((alert) => <AlertRow key={alert.id} alert={alert} />)}
          </ul>
        </section>

        <section className="space-y-8">
          <div>
            <SectionHeading accent="violet" meta="Right now">Activity status</SectionHeading>
            {devices.length === 0 && <p className="text-muted-foreground">No robot yet.</p>}
            <ul className="space-y-2">
              {devices.map((device) => (
                <li key={device.id}>
                  <Link to={`/devices/${device.id}`} className="flex items-center gap-3 border bg-card p-3 hover:border-primary">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{device.name}</p>
                      {device.controller?.isAgent
                        ? <AgentPin name={device.controller.displayName} />
                        : <MonoLabel>{device.controller ? `Controlled by ${device.controller.displayName}` : device.status === "offline" ? `Last seen ${timeAgo(device.lastSeen)}` : "Idle"}</MonoLabel>}
                    </div>
                    <BatteryBar percent={device.batteryPercent} />
                    <StatusBadge status={device.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {activity.length > 0 && (
            <div>
              <SectionHeading accent="primary">Your session</SectionHeading>
              <div className="space-y-2">{activity.slice(0, SHOWN_ACTIVITY).map((entry) => <ActivityCard key={entry.id} entry={entry} />)}</div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="p-4">
      <MonoLabel>{label}_</MonoLabel>
      <p className={cn("font-display text-5xl leading-tight", tone)}>{value}</p>
    </div>
  );
}

function AlertRow({ alert }: { alert: SystemAlert }) {
  const { icon: Icon, style, tint } = SEVERITY[alert.severity];
  const body = (
    <>
      <Icon className={cn("size-5 shrink-0", tint)} aria-label={alert.severity} />
      <p className="min-w-0 flex-1 text-sm">{alert.text}</p>
      <MonoLabel className="shrink-0" >{timeAgo(alert.at)}</MonoLabel>
    </>
  );
  const className = cn("flex items-center gap-3 border border-l-4 bg-card p-3", style);
  return <li>{alert.deviceId ? <Link to={`/devices/${alert.deviceId}`} className={cn(className, "hover:border-primary")}>{body}</Link> : <div className={className}>{body}</div>}</li>;
}
