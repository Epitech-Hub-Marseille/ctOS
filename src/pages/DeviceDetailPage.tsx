import type { CommandRecord } from "@ctos/contract";
import { ArrowLeft, Bot, Clock, Gamepad2, LockOpen } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AgentPin } from "@/components/AgentPin";
import { AnnouncementPanel } from "@/components/AnnouncementPanel";
import { BatteryBar } from "@/components/BatteryBar";
import { MonoLabel } from "@/components/MonoLabel";
import { NetworkPanel } from "@/components/NetworkPanel";
import { Panel } from "@/components/Panel";
import { PhonePanel } from "@/components/PhonePanel";
import { ScreenImagePanel } from "@/components/ScreenImagePanel";
import { SoundboardPanel } from "@/components/SoundboardPanel";
import { Sparkline } from "@/components/Sparkline";
import { SpeechPanel } from "@/components/SpeechPanel";
import { StatusBadge } from "@/components/StatusBadge";
import { Tag } from "@/components/Tag";
import { VolumeControl } from "@/components/VolumeControl";
import { VolumeMixPanel } from "@/components/VolumeMixPanel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDevicePanel } from "@/hooks/useDevicePanel";
import { canRelease } from "@/lib/control";
import { parkingStateOf } from "@/lib/parking";
import { timeAgo } from "@/lib/timeAgo";
import { useFleet } from "@/state/FleetProvider";

export function DeviceDetailPage() {
  const { deviceId = "" } = useParams();
  const navigate = useNavigate();
  const { client } = useFleet();
  const { device, user, capabilities, samples, readings, history, isOnline, canControl, sendLive, sendOrder } = useDevicePanel(deviceId);
  const [releaseProblem, setReleaseProblem] = useState<string | null>(null);

  const orderActions = capabilities?.actions.filter((a) => a.mode === "order") ?? [];
  const volumeAction = orderActions.find((a) => a.name === "set_volume");
  const hasDeviceVoice = orderActions.some((a) => a.name === "speak");
  const video = capabilities?.video;
  const screen = capabilities?.screen;
  const audio = capabilities?.audio;
  const phone = capabilities?.phone;
  // While the robot drives itself home it only takes the order to stop.
  const isControllable = isOnline && !parkingStateOf(readings.parking).isReturning;
  const isCharging = isOnline && readings.charging === "yes";
  const sendCommandFor = useFleet().sendCommand;

  const release = () => {
    setReleaseProblem(null);
    client.releaseControl(deviceId).catch((error: unknown) => setReleaseProblem(error instanceof Error ? error.message : String(error)));
  };

  if (!device) return <p className="text-muted-foreground">Device "{deviceId}" not found. It may still be loading.</p>;

  return (
    <div className="space-y-4">
      <div className="relative flex h-44 items-center justify-center overflow-hidden rounded-md border bg-gradient-to-r from-primary/30 via-card to-violet/30">
        <Bot className="size-24 text-primary/80" aria-hidden />
        <MonoLabel className="absolute bottom-3 left-4">{device.id}</MonoLabel>
        <MonoLabel brackets className="absolute top-3 left-4">{device.protocol}</MonoLabel>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center border border-primary/50 text-primary"><Bot className="size-5" /></span>
        <h1 className="mr-auto text-4xl leading-none">{device.name}</h1>
        {device.controller?.isAgent && <AgentPin name={device.controller.displayName} />}
        {device.controller && !device.controller.isAgent && <Tag color="violet">controlled by {device.controller.displayName}</Tag>}
        {canControl && (
          <Button size="lg" asChild><Link to={`/control/${device.id}`}><Gamepad2 /> Take control</Link></Button>
        )}
        {canControl && canRelease(device, user) && <Button variant="outline" onClick={release}><LockOpen /> Release control</Button>}
        <StatusBadge status={device.status} />
        <Tag color="green">{device.protocol}</Tag>
        <Tag color="violet">{device.model}</Tag>
        {video && <Tag color="blue">camera</Tag>}
        <Button variant="outline" asChild><Link to="/" onClick={(event) => { event.preventDefault(); navigate(-1); }}><ArrowLeft /> Back</Link></Button>
      </div>

      {releaseProblem && <Alert variant="destructive"><AlertDescription>{releaseProblem}</AlertDescription></Alert>}

      <Panel className="px-5">
        <div className="flex flex-wrap gap-3">
          <Chip><BatteryBar percent={device.batteryPercent} isCharging={isCharging} /></Chip>
          <Chip><Clock className="size-3.5" /> Last seen {timeAgo(device.lastSeen)}</Chip>
          <Chip>{history.length} recent orders</Chip>
        </div>
      </Panel>

      <Tabs defaultValue="overview">
        <TabsList variant="line" className="w-full justify-start border-b bg-transparent">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="media">Sound, screen and phone</TabsTrigger>
          <TabsTrigger value="commands">Commands</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 pt-4 md:grid-cols-2">
          <Panel className="px-5"><MonoLabel brackets>Battery trend</MonoLabel><Sparkline values={samples.map((s) => s.batteryPercent)} width={420} /></Panel>
          <Panel className="px-5">
            <MonoLabel brackets>Latest readings</MonoLabel>
            {Object.entries(readings).map(([name, value]) => (
              <div key={name} className="flex justify-between text-sm"><span className="text-muted-foreground">{name}</span><span className="font-mono">{value}</span></div>
            ))}
            {samples.length === 0 && <p className="text-sm text-muted-foreground">Waiting for telemetry.</p>}
          </Panel>
          <Panel className="px-5"><NetworkPanel device={device} samples={samples} /></Panel>
        </TabsContent>

        <TabsContent value="media" className="space-y-4 pt-4">
          {device.status === "offline" && <Alert><AlertDescription>The device is offline, sounds and pictures cannot be sent.</AlertDescription></Alert>}
          {!canControl ? (
            <Alert><AlertDescription>Your role is view only. Playing sounds and showing pictures need the operator role.</AlertDescription></Alert>
          ) : (
            <>
              {phone && (
                <Panel className="px-5">
                  <PhonePanel deviceId={deviceId} isOnline={isOnline} readings={readings}
                    onHangUp={() => sendLive({ action: "hang_up", params: {} })} />
                </Panel>
              )}
              {(hasDeviceVoice || audio?.announcements) && (
                <Panel className="px-5">
                  <SpeechPanel key={deviceId} deviceId={deviceId} isEnabled={isControllable} hasDeviceVoice={hasDeviceVoice}
                    hasAnnouncer={audio?.announcements === true} sounds={readings.sounds} onOrder={(command) => sendCommandFor(deviceId, command)} />
                </Panel>
              )}
              {audio && <Panel className="px-5"><SoundboardPanel deviceId={deviceId} audio={audio} isEnabled={isControllable} /></Panel>}
              {audio?.announcements && (
                <Panel className="px-5"><AnnouncementPanel key={deviceId} deviceId={deviceId} isOnline={isOnline} /></Panel>
              )}
              {audio?.announcements && (
                <Panel className="px-5"><VolumeMixPanel key={deviceId} deviceId={deviceId} /></Panel>
              )}
              {volumeAction && (
                <Panel className="px-5">
                  <VolumeControl key={deviceId} action={volumeAction} isOnline={isControllable} volume={readings.volumePercent}
                    onSend={(params) => sendOrder(volumeAction.name, params)} />
                </Panel>
              )}
              {screen && <Panel className="px-5"><ScreenImagePanel key={deviceId} deviceId={deviceId} screen={screen} isEnabled={isControllable} /></Panel>}
              {!audio && !screen && !volumeAction && !phone && !hasDeviceVoice && <p className="text-sm text-muted-foreground">This device has no speaker or screen to use.</p>}
            </>
          )}
        </TabsContent>

        <TabsContent value="commands" className="pt-4"><CommandTable commands={history} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-2 border px-3 py-1.5 font-mono text-xs">{children}</span>;
}

const STATUS_STYLE: Record<CommandRecord["status"], string> = {
  accepted: "border-border text-muted-foreground",
  running: "border-primary text-primary",
  succeeded: "border-success text-success",
  failed: "border-destructive text-destructive",
  rejected: "border-destructive text-destructive",
};

function CommandTable({ commands }: { commands: CommandRecord[] }) {
  if (commands.length === 0) return <p className="text-muted-foreground">No orders sent yet.</p>;
  return (
    <div className="border bg-card">
      <Table>
        <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Action</TableHead><TableHead>Parameters</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
        <TableBody>
          {commands.map((command) => (
            <TableRow key={command.id}>
              <TableCell className="text-muted-foreground">{new Date(command.createdAt).toLocaleTimeString()}</TableCell>
              <TableCell className="font-mono">{command.action}</TableCell>
              <TableCell className="font-mono text-xs">{JSON.stringify(command.params)}</TableCell>
              <TableCell><Badge variant="outline" className={`font-mono uppercase ${STATUS_STYLE[command.status]}`} title={command.message}>{command.status}</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
