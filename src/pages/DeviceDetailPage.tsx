import type { ActionSpec, Capabilities, CommandRecord } from "@ctos/contract";
import { ArrowLeft, Bot, Clock, LockOpen, OctagonX } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnnouncementPanel } from "@/components/AnnouncementPanel";
import { BatteryBar } from "@/components/BatteryBar";
import { CommandForm } from "@/components/CommandForm";
import { DrivePad } from "@/components/DrivePad";
import { FollowPanel } from "@/components/FollowPanel";
import { HeadPad } from "@/components/HeadPad";
import { IdentifyPanel } from "@/components/IdentifyPanel";
import { RecognitionToggle } from "@/components/RecognitionToggle";
import { PhonePanel } from "@/components/PhonePanel";
import { MonoLabel } from "@/components/MonoLabel";
import { NetworkPanel } from "@/components/NetworkPanel";
import { ScreenImagePanel } from "@/components/ScreenImagePanel";
import { SoundboardPanel } from "@/components/SoundboardPanel";
import { SpeechPanel } from "@/components/SpeechPanel";
import { TalkButton } from "@/components/TalkButton";
import { Panel } from "@/components/Panel";
import { Sparkline } from "@/components/Sparkline";
import { StatusBadge } from "@/components/StatusBadge";
import { Tag } from "@/components/Tag";
import { VideoPanel } from "@/components/VideoPanel";
import { ZoomControl } from "@/components/ZoomControl";
import { VolumeControl } from "@/components/VolumeControl";
import { ParkingControl } from "@/components/ParkingControl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { canRelease } from "@/lib/control";
import { parkingStateOf } from "@/lib/parking";
import { timeAgo } from "@/lib/timeAgo";
import { useFleet } from "@/state/FleetProvider";

const EMPTY_COMMANDS: CommandRecord[] = [];

const PANEL_ORDERS = ["set_volume", "return_to_base", "set_autopark", "identify_people", "follow_person"];

export function DeviceDetailPage() {
  const { deviceId = "" } = useParams();
  const navigate = useNavigate();
  const { client, user, devices, telemetry, commands, sendCommand, sendDirect } = useFleet();
  const canControl = user.role !== "viewer";
  const device = devices.find((d) => d.id === deviceId);

  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [capabilityError, setCapabilityError] = useState<string | null>(null);
  const [seeded, setSeeded] = useState<CommandRecord[]>(EMPTY_COMMANDS);
  const [isTalking, setIsTalking] = useState(false);
  const [isWatching, setIsWatching] = useState(false);
  const [isCameraLive, setIsCameraLive] = useState(false);
  const [releases, setReleases] = useState(0);
  const [releaseProblem, setReleaseProblem] = useState<string | null>(null);

  useEffect(() => {
    setCapabilities(null);
    client.getCapabilities(deviceId).then((result) => { setCapabilities(result); setCapabilityError(null); })
      .catch((error: unknown) => setCapabilityError(error instanceof Error ? error.message : String(error)));
    // History from before this session. Live updates in the fleet state take over once one arrives.
    client.listCommands(deviceId).then(setSeeded).catch(() => setSeeded(EMPTY_COMMANDS));
  }, [client, deviceId]);

  const history = commands[deviceId] ?? seeded;
  const samples = telemetry[deviceId] ?? [];
  const orderActions = capabilities?.actions.filter((a) => a.mode === "order") ?? [];
  const directAction = (name: string) => capabilities?.actions.find((a) => a.mode === "direct" && a.name === name);
  const driveAction = directAction("drive");
  const headAction = directAction("head");
  const zoomAction = directAction("zoom");
  const recognitionAction = directAction("recognition_view");
  const stopAction = directAction("stop");
  const canMoveHeadTo = orderActions.some((a) => a.name === "move_head");
  const readings = samples.at(-1)?.metrics ?? {};
  const volumeAction = orderActions.find((a) => a.name === "set_volume");
  const canPark = orderActions.some((a) => a.name === "return_to_base");
  // These have their own panels, the rest are filled in through the generic order form.
  const hasDeviceVoice = orderActions.some((a) => a.name === "speak");
  const formActions = orderActions.filter((a) => !PANEL_ORDERS.includes(a.name) && a.name !== "speak");
  const isOnline = device !== undefined && device.status !== "offline";
  const video = capabilities?.video;
  const screen = capabilities?.screen;
  const audio = capabilities?.audio;
  const phone = capabilities?.phone;
  const canIdentify = orderActions.some((a) => a.name === "identify_people");
  const canFollow = orderActions.some((a) => a.name === "follow_person") && directAction("follow") !== undefined;
  const isReturning = isOnline && parkingStateOf(readings.parking).isReturning;
  // While the robot drives itself home it only takes the order to stop.
  const isControllable = isOnline && !isReturning;
  const isCharging = isOnline && readings.charging === "yes";

  const sendLiveCommand = useCallback(
    (command: Parameters<typeof sendDirect>[1]) => sendDirect(deviceId, command),
    [deviceId, sendDirect],
  );

  const sendOrder = (action: string, params: Record<string, string | number | boolean> = {}) => {
    sendCommand(deviceId, { action, params }).catch(() => undefined); // the failure is already in the activity log
  };

  const release = () => {
    setReleaseProblem(null);
    setReleases((count) => count + 1); // ends what this page keeps alive, which would take control again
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
        {device.controller && <Tag color="violet">controlled by {device.controller.displayName}</Tag>}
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
          <TabsTrigger value="control">Control</TabsTrigger>
          <TabsTrigger value="media">Sound, screen and phone</TabsTrigger>
          <TabsTrigger value="commands">Commands</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 pt-4 md:grid-cols-2">
          <Panel className="px-5"><MonoLabel brackets>Battery trend</MonoLabel><Sparkline values={samples.map((s) => s.batteryPercent)} width={420} /></Panel>
          <Panel className="px-5">
            <MonoLabel brackets>Latest readings</MonoLabel>
            {Object.entries(samples.at(-1)?.metrics ?? {}).map(([name, value]) => (
              <div key={name} className="flex justify-between text-sm"><span className="text-muted-foreground">{name}</span><span className="font-mono">{value}</span></div>
            ))}
            {samples.length === 0 && <p className="text-sm text-muted-foreground">Waiting for telemetry.</p>}
          </Panel>
          <Panel className="px-5"><NetworkPanel device={device} samples={samples} /></Panel>
        </TabsContent>

        <TabsContent value="control" className="space-y-4 pt-4">
          {capabilityError && <Alert variant="destructive"><AlertDescription>{capabilityError}</AlertDescription></Alert>}
          {device.status === "offline" && <Alert><AlertDescription>The device is offline, commands will be rejected.</AlertDescription></Alert>}
          {isReturning && <Alert><AlertDescription>The robot is returning to its base. Camera and controls come back once it is parked. Stop all ends the return.</AlertDescription></Alert>}
          {!canControl ? (
            <Alert><AlertDescription>Your role is view only. Sending commands and watching the camera need the operator role.</AlertDescription></Alert>
          ) : (
            <>
              <Panel className="px-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <MonoLabel brackets>{video ? "Camera and direct control" : "Direct control"}</MonoLabel>
                  {stopAction && (
                    <Button variant="destructive" disabled={!isOnline} onClick={() => sendLiveCommand({ action: stopAction.name, params: {} })}>
                      <OctagonX /> Stop all
                    </Button>
                  )}
                </div>
                <div className="flex flex-col items-center gap-6 lg:flex-row lg:items-start">
                  {video && (
                    <div className="w-full min-w-0 flex-1 space-y-3">
                      <VideoPanel deviceId={deviceId} video={video} isOnline={isOnline} isPaused={isReturning}
                        isWatching={isWatching} onWatchingChange={setIsWatching} onLiveChange={setIsCameraLive}
                        hasMicrophone={audio !== undefined} isSoundHeld={isTalking}>
                        {recognitionAction && (
                          <RecognitionToggle isOn={readings.recognition === "on"} isEnabled={isControllable}
                            onChange={(mode) => sendLiveCommand({ action: recognitionAction.name, params: { mode } })} />
                        )}
                      </VideoPanel>
                      {audio && <TalkButton deviceId={deviceId} isEnabled={isControllable} onTalkingChange={setIsTalking} />}
                      {zoomAction && <ZoomControl action={zoomAction} isOnline={isControllable} level={readings.cameraZoom} onSend={sendLiveCommand} />}
                    </div>
                  )}
                  <div className={video ? "flex shrink-0 flex-col gap-8" : "mx-auto flex flex-wrap justify-center gap-10"}>
                    {driveAction
                      ? <DrivePad key={deviceId} action={driveAction} isOnline={isControllable} onSend={sendLiveCommand} />
                      : <p className="text-sm text-muted-foreground">This device has no drive action.</p>}
                    {headAction && (
                      <HeadPad
                        key={`head-${deviceId}`}
                        action={headAction}
                        isOnline={isControllable}
                        onSend={sendLiveCommand}
                        onCenter={canMoveHeadTo ? () => void sendCommand(deviceId, { action: "move_head", params: { yawDeg: 0, pitchDeg: 0 } }) : undefined}
                        headYawDeg={readings.headYawDeg}
                        headPitchDeg={readings.headPitchDeg}
                      />
                    )}
                  </div>
                </div>
              </Panel>
              {canPark && (
                <Panel className="px-5">
                  <ParkingControl isOnline={isOnline} readings={readings}
                    onReturn={() => sendOrder("return_to_base")}
                    onCancel={() => sendLiveCommand({ action: "stop", params: {} })}
                    onConfigure={(params) => sendOrder("set_autopark", params)} />
                </Panel>
              )}
              {canFollow && (
                <Panel className="px-5">
                  <FollowPanel key={deviceId} releases={releases} deviceId={deviceId} isEnabled={isControllable} readings={isOnline ? readings : {}} history={history}
                    onStart={(params) => sendOrder("follow_person", params)} onDirect={sendLiveCommand}
                    isCameraLive={isCameraLive} onStartCamera={() => setIsWatching(true)} />
                </Panel>
              )}
              {canIdentify && (
                <Panel className="px-5">
                  <IdentifyPanel isEnabled={isControllable} history={history} onIdentify={() => sendOrder("identify_people")} />
                </Panel>
              )}
              <Panel className="px-5">
                <MonoLabel brackets>Orders · {device.protocol}</MonoLabel>
                <fieldset disabled={isReturning}>
                  <OrderPanel actions={formActions} onSend={(action, params) => sendCommand(deviceId, { action, params })} />
                </fieldset>
              </Panel>
            </>
          )}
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
                    onHangUp={() => sendLiveCommand({ action: "hang_up", params: {} })} />
                </Panel>
              )}
              {(hasDeviceVoice || audio?.announcements) && (
                <Panel className="px-5">
                  <SpeechPanel key={deviceId} deviceId={deviceId} isEnabled={isControllable} hasDeviceVoice={hasDeviceVoice}
                    hasAnnouncer={audio?.announcements === true} sounds={readings.sounds} onOrder={(command) => sendCommand(deviceId, command)} />
                </Panel>
              )}
              {audio && <Panel className="px-5"><SoundboardPanel deviceId={deviceId} audio={audio} isEnabled={isControllable} /></Panel>}
              {audio?.announcements && (
                <Panel className="px-5"><AnnouncementPanel key={deviceId} deviceId={deviceId} isOnline={isOnline} /></Panel>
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

interface OrderPanelProps {
  actions: ActionSpec[];
  onSend: (action: string, params: Record<string, string | number | boolean>) => Promise<void>;
}

function OrderPanel({ actions, onSend }: OrderPanelProps) {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const selected = useMemo(() => actions.find((a) => a.name === selectedName) ?? actions[0], [actions, selectedName]);
  if (!selected) return <p className="text-sm text-muted-foreground">No orders available.</p>;

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="order">Order</Label>
        <Select value={selected.name} onValueChange={setSelectedName}>
          <SelectTrigger id="order" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{actions.map((a) => <SelectItem key={a.name} value={a.name}>{a.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <CommandForm key={selected.name} action={selected} onSubmit={(params) => onSend(selected.name, params)} />
    </div>
  );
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
