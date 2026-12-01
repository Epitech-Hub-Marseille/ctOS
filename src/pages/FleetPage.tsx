import type { CommandRecord } from "@ctos/contract";
import { AlertTriangle, ArrowRight, BatteryLow, Bot, Camera, Clock } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ActivityCard } from "@/components/ActivityCard";
import { BatteryBar } from "@/components/BatteryBar";
import { MonoLabel } from "@/components/MonoLabel";
import { Panel } from "@/components/Panel";
import { SectionHeading } from "@/components/SectionHeading";
import { StatusBadge } from "@/components/StatusBadge";
import { Tag } from "@/components/Tag";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/timeAgo";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";

const LOW_BATTERY_PERCENT = 20;
const PENDING_REFRESH_MS = 10_000;
const RECENT_ACTIVITY_COUNT = 6;

export function FleetPage() {
  const { devices, loadError, user, activity, commands, client } = useFleet();
  const navigate = useNavigate();
  const [pendingEnrollments, setPendingEnrollments] = useState(0);

  useEffect(() => {
    if (user.role !== "admin") return;
    const refresh = () => client.listEnrollments().then((all) => setPendingEnrollments(all.filter((e) => e.status === "pending").length)).catch(() => undefined);
    void refresh();
    const timer = window.setInterval(refresh, PENDING_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [client, user.role]);

  const online = devices.filter((d) => d.status !== "offline");
  const lowBattery = online.filter((d) => d.batteryPercent < LOW_BATTERY_PERCENT);
  const openOrders = Object.values(commands).flat().filter((c: CommandRecord) => c.status === "accepted" || c.status === "running");
  const needsAttention = devices.filter((d) => d.status !== "online");

  return (
    <div className="space-y-10">
      <Hero name={user.displayName} online={online.length} total={devices.length} lowBattery={lowBattery.length} openOrders={openOrders.length} isAdmin={user.role === "admin"} />

      {loadError && (
        <Alert variant="destructive"><AlertTriangle /><AlertTitle>Cannot load devices</AlertTitle><AlertDescription>{loadError}</AlertDescription></Alert>
      )}

      <section>
        <SectionHeading accent="primary" meta={`${devices.length} devices`}>Your devices</SectionHeading>
        {devices.length === 0 && <p className="text-muted-foreground">No device yet. Approve one on the Enrollment page once it asks to join.</p>}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {devices.map((device) => (
            <Panel
              key={device.id}
              role="link"
              tabIndex={0}
              className="cursor-pointer px-5 transition-colors hover:border-primary focus-visible:border-primary focus-visible:outline-none"
              onClick={() => navigate(`/devices/${device.id}`)}
              onKeyDown={(event) => event.key === "Enter" && navigate(`/devices/${device.id}`)}
            >
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center border border-primary/50 text-primary"><Bot className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{device.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{device.id}</p>
                </div>
                <StatusBadge status={device.status} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Tag color={device.protocol === "direct" ? "yellow" : "green"}>{device.protocol}</Tag>
                <Tag color="violet">{device.model}</Tag>
              </div>
              <div className="flex items-center justify-between pt-1">
                <BatteryBar percent={device.batteryPercent} />
                <MonoLabel className="flex items-center gap-1"><Clock className="size-3" /> {timeAgo(device.lastSeen)}</MonoLabel>
              </div>
            </Panel>
          ))}
        </div>
      </section>

      <div className="grid gap-10 xl:grid-cols-2">
        <section>
          <SectionHeading accent="hot">Recent activity</SectionHeading>
          {activity.length === 0 && <p className="text-muted-foreground">Command updates and errors show up here.</p>}
          <div className="space-y-3">
            {activity.slice(0, RECENT_ACTIVITY_COUNT).map((entry) => <ActivityCard key={entry.id} entry={entry} />)}
          </div>
        </section>

        <section>
          <SectionHeading accent="violet" meta="Right now">Needs attention</SectionHeading>
          <div className="space-y-3">
            {pendingEnrollments > 0 && (
              <AttentionRow tone="hot" kicker="Enrollment" title={`${pendingEnrollments} device${pendingEnrollments > 1 ? "s" : ""} waiting for approval`} detail="Compare the fingerprint before you approve" onOpen={() => navigate("/enrollment")} />
            )}
            {needsAttention.map((device) => (
              <AttentionRow
                key={device.id}
                tone={device.status === "offline" ? "muted" : "warn"}
                kicker={device.status === "offline" ? "Offline" : "Low battery"}
                title={device.name}
                detail={`${device.protocol} · last seen ${timeAgo(device.lastSeen)}`}
                onOpen={() => navigate(`/devices/${device.id}`)}
              />
            ))}
            {pendingEnrollments === 0 && needsAttention.length === 0 && <p className="text-muted-foreground">Everything is online.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

function Hero(props: { name: string; online: number; total: number; lowBattery: number; openOrders: number; isAdmin: boolean }) {
  const navigate = useNavigate();
  return (
    <section className="relative overflow-hidden bg-primary p-8 text-primary-foreground">
      <div className="pointer-events-none absolute top-0 right-0 flex" aria-hidden>
        <span className="h-12 w-12 bg-white/25" /><span className="h-12 w-24 bg-white/15" />
      </div>
      <div className="pointer-events-none absolute top-12 right-12 size-10 bg-cyan-300/60" aria-hidden />
      <MonoLabel brackets className="text-primary-foreground/80">Control console · {props.total} devices</MonoLabel>
      <h1 className="mt-2 text-7xl leading-none text-white">Hello, {props.name}</h1>
      <p className="mt-3 max-w-2xl text-lg text-primary-foreground/90">
        Keep an eye on your fleet, send orders to your robots and watch their cameras. Open a device to take control.
      </p>
      <Button className="mt-5 bg-white text-black hover:bg-white/90" onClick={() => navigate(props.isAdmin ? "/enrollment" : "/activity")}>
        {props.isAdmin ? "Enrollment" : "Activity"} <ArrowRight />
      </Button>
      <div className="mt-8 grid divide-y divide-white/20 bg-black/20 md:grid-cols-3 md:divide-x md:divide-y-0">
        <Stat label="Devices online" value={`${props.online}/${props.total}`} hint="Connected to the server right now" />
        <Stat label="Low battery" value={String(props.lowBattery)} hint={`Below ${LOW_BATTERY_PERCENT}%`} />
        <Stat label="Open orders" value={String(props.openOrders)} hint="Waiting for a device to finish" />
      </div>
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="p-4">
      <MonoLabel className="text-primary-foreground/70">{label}_</MonoLabel>
      <p className="font-display text-4xl leading-tight text-white">{value}</p>
      <MonoLabel className="text-primary-foreground/70 normal-case">{hint}</MonoLabel>
    </div>
  );
}

const ATTENTION_BORDER = { hot: "border-l-hot", warn: "border-l-warning", muted: "border-l-border" } as const;

function AttentionRow(props: { tone: keyof typeof ATTENTION_BORDER; kicker: string; title: string; detail: string; onOpen: () => void }): ReactNode {
  return (
    <button type="button" onClick={props.onOpen} className={cn("flex w-full items-center gap-4 border border-l-4 bg-card p-4 text-left transition-colors hover:border-primary", ATTENTION_BORDER[props.tone])}>
      <span className="grid size-10 shrink-0 place-items-center border text-muted-foreground">
        {props.kicker === "Low battery" ? <BatteryLow className="size-5" /> : props.kicker === "Enrollment" ? <Camera className="size-5" /> : <Bot className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <MonoLabel className="text-hot">{props.kicker}_</MonoLabel>
        <p className="truncate font-semibold">{props.title}</p>
        <p className="font-mono text-xs text-muted-foreground">{props.detail}</p>
      </div>
      <ArrowRight className="size-4 text-hot" />
    </button>
  );
}
