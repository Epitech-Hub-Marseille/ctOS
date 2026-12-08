import { AlertTriangle, Bot, Clock, Gamepad2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AddCameraForm } from "@/components/AddCameraForm";
import { BatteryBar } from "@/components/BatteryBar";
import { MonoLabel } from "@/components/MonoLabel";
import { Panel } from "@/components/Panel";
import { SectionHeading } from "@/components/SectionHeading";
import { StatusBadge } from "@/components/StatusBadge";
import { Tag } from "@/components/Tag";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/timeAgo";
import { useFleet } from "@/state/FleetProvider";

export function InventoryPage() {
  const { devices, loadError, user } = useFleet();
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      {loadError && (
        <Alert variant="destructive"><AlertTriangle /><AlertTitle>Cannot load devices</AlertTitle><AlertDescription>{loadError}</AlertDescription></Alert>
      )}
      <section>
        <SectionHeading accent="primary" meta={`${devices.length} devices`}>Device inventory</SectionHeading>
        {user.role === "admin" && <div className="mb-4"><AddCameraForm onAdded={(id) => navigate(`/devices/${id}`)} /></div>}
        {devices.length === 0 && <p className="text-muted-foreground">No device yet. Approve one on the Enrollment page once it asks to join.</p>}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {devices.map((device) => (
            <Panel
              key={device.id}
              role="link"
              tabIndex={0}
              className="cursor-pointer px-5 transition-colors hover:border-primary focus-visible:border-primary focus-visible:outline-none"
              onClick={() => navigate(`/devices/${device.id}`)}
              onKeyDown={(event) => event.key === "Enter" && event.target === event.currentTarget && navigate(`/devices/${device.id}`)}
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
              {user.role !== "viewer" && (
                <Button size="sm" className="w-full" onClick={(event) => { event.stopPropagation(); navigate(`/control/${device.id}`); }}>
                  <Gamepad2 /> Take control
                </Button>
              )}
              <div className="flex items-center justify-between pt-1">
                <BatteryBar percent={device.batteryPercent} />
                <MonoLabel className="flex items-center gap-1"><Clock className="size-3" /> {timeAgo(device.lastSeen)}</MonoLabel>
              </div>
            </Panel>
          ))}
        </div>
      </section>
    </div>
  );
}
