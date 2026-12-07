import type { ActionSpec } from "@ctos/contract";
import { Footprints, House, Keyboard, LockOpen, LogOut, OctagonX, ScanFace } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { BatteryBar } from "@/components/BatteryBar";
import { CommandForm } from "@/components/CommandForm";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";
import { DrivePad } from "@/components/DrivePad";
import { FollowPanel } from "@/components/FollowPanel";
import { HeadPad } from "@/components/HeadPad";
import { IdentifyPanel } from "@/components/IdentifyPanel";
import { Logo } from "@/components/Logo";
import { MonoLabel } from "@/components/MonoLabel";
import { ParkingControl } from "@/components/ParkingControl";
import { RecognisedPeople } from "@/components/RecognisedPeople";
import { RecognitionToggle } from "@/components/RecognitionToggle";
import { StatusBadge } from "@/components/StatusBadge";
import { TalkButton } from "@/components/TalkButton";
import { VideoPanel } from "@/components/VideoPanel";
import { ZoomControl } from "@/components/ZoomControl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDevicePanel } from "@/hooks/useDevicePanel";
import { useShortcuts } from "@/hooks/useShortcuts";
import { useZoom } from "@/hooks/useZoom";
import { canRelease } from "@/lib/control";
import { parkingStateOf } from "@/lib/parking";
import { useFleet } from "@/state/FleetProvider";

/** Orders with their own button or panel, the rest go through the generic form. */
const PANEL_ORDERS = ["set_volume", "return_to_base", "set_autopark", "identify_people", "follow_person", "speak"];
/** Orders that send the robot somewhere, asked about before they are sent. */
const CONFIRMED_ORDERS = ["move_to"];

const SHORTCUT_HELP = [
  ["W A S D", "Drive (Z Q S D on AZERTY)"],
  ["Arrows", "Turn the neck"],
  ["R", "Reset the neck orientation"],
  ["Space", "Stop everything"],
  ["+  -", "Zoom in or out, hold to keep going"],
  ["C", "Camera on or off"],
  ["N", "ctZNOS recognition on or off"],
  ["H", "Return to base"],
  ["?", "Show or hide this list"],
  ["Esc", "Leave the control page"],
];

/** The whole window given to driving one robot. */
export function ControlPage() {
  const { deviceId = "" } = useParams();
  const navigate = useNavigate();
  const { client } = useFleet();
  const { device, user, capabilities, capabilityError, readings, history, isOnline, canControl, sendLive, sendOrder } = useDevicePanel(deviceId);
  const [isWatching, setIsWatching] = useState(false);
  const [isCameraLive, setIsCameraLive] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [releases, setReleases] = useState(0);
  const [releaseProblem, setReleaseProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const action = (name: string, mode: ActionSpec["mode"]) => capabilities?.actions.find((a) => a.name === name && a.mode === mode);
  const driveAction = action("drive", "direct");
  const headAction = action("head", "direct");
  const zoomAction = action("zoom", "direct");
  const recognitionAction = action("recognition_view", "direct");
  const canCenterHead = action("move_head", "order") !== undefined;
  const canPark = action("return_to_base", "order") !== undefined;
  const canIdentify = action("identify_people", "order") !== undefined;
  const canFollow = action("follow_person", "order") !== undefined && action("follow", "direct") !== undefined;
  const orders = capabilities?.actions.filter((a) => a.mode === "order" && !PANEL_ORDERS.includes(a.name)) ?? [];
  const video = capabilities?.video;
  const isReturning = isOnline && parkingStateOf(readings.parking).isReturning;
  // While the robot drives itself home it only takes the order to stop.
  const isControllable = isOnline && !isReturning;
  const isRecognising = readings.recognition === "on";

  const zoom = useZoom(zoomAction, readings.cameraZoom, sendLive);
  const stepZoomBy = (direction: 1 | -1) => zoomAction && isControllable && zoom.step(direction);

  const stopAll = () => {
    if (action("stop", "direct")) sendLive({ action: "stop", params: {} });
  };
  const centerHead = () => sendOrder("move_head", { yawDeg: 0, pitchDeg: 0 });
  const toggleRecognition = () => {
    if (!recognitionAction || !isControllable) return;
    if (!isRecognising) setIsWatching(true); // the picture is what gets recognised
    sendLive({ action: recognitionAction.name, params: { mode: isRecognising ? "off" : "on" } });
  };
  const askReturnHome = () => {
    if (!canPark || !isControllable || readings.parking === "parked") return;
    setConfirmation({
      tone: "amber", title: "Return to base", confirmLabel: "Send it home",
      description: "The robot drives to its charging base on its own. Camera and controls are off until it is parked, only stop works. Check that the way is clear.",
      onConfirm: () => sendOrder("return_to_base"),
    });
  };
  const askFollow = (params: { personId: string; session: string }) =>
    setConfirmation({
      tone: "violet", title: "Follow this person", confirmLabel: "Start following",
      description: "The robot drives on its own and does not stop for obstacles. Do not use it near stairs or ledges, and keep watching the camera.",
      onConfirm: () => sendOrder("follow_person", params),
    });
  const release = () => {
    setReleaseProblem(null);
    setReleases((count) => count + 1); // ends what this page keeps alive, which would take control again
    client.releaseControl(deviceId).catch((error: unknown) => setReleaseProblem(error instanceof Error ? error.message : String(error)));
  };
  const leave = () => navigate(`/devices/${deviceId}`);

  useShortcuts({
    "+": () => stepZoomBy(1),
    "=": () => stepZoomBy(1), // the "+" key without Shift
    "-": () => stepZoomBy(-1),
    Space: stopAll,
    KeyR: () => canCenterHead && isControllable && centerHead(),
    KeyC: () => video && isOnline && !isReturning && setIsWatching((current) => !current),
    KeyN: toggleRecognition,
    KeyH: askReturnHome,
    // The "?" key of QWERTY and its neighbour on AZERTY.
    Slash: () => setShowHelp((current) => !current),
    KeyM: () => setShowHelp((current) => !current),
    Escape: () => (showHelp ? setShowHelp(false) : leave()),
  }, ["+", "=", "-"]);

  if (!canControl) return <Navigate to={`/devices/${deviceId}`} replace />;
  if (!device) return <p className="p-6 text-muted-foreground">Device "{deviceId}" not found. It may still be loading.</p>;

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0b0d12]">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b bg-sidebar px-4">
        <Logo className="h-6" />
        <h1 className="truncate text-2xl leading-none">{device.name}</h1>
        <StatusBadge status={device.status} />
        <BatteryBar percent={device.batteryPercent} isCharging={isOnline && readings.charging === "yes"} />
        {device.controller && <MonoLabel>In control: {device.controller.displayName}</MonoLabel>}
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="ghost" aria-expanded={showHelp} onClick={() => setShowHelp((current) => !current)}><Keyboard /> Shortcuts (?)</Button>
          {canRelease(device, user) && <Button size="sm" variant="outline" onClick={release}><LockOpen /> Release control</Button>}
          <Button size="sm" variant="secondary" onClick={leave}><LogOut /> Exit (Esc)</Button>
        </div>
      </header>

      <div className="space-y-2 px-4 pt-2 empty:hidden">
        {capabilityError && <Alert variant="destructive"><AlertDescription>{capabilityError}</AlertDescription></Alert>}
        {releaseProblem && <Alert variant="destructive"><AlertDescription>{releaseProblem}</AlertDescription></Alert>}
        {!isOnline && <Alert><AlertDescription>The robot is offline, commands will be rejected.</AlertDescription></Alert>}
        {isReturning && <Alert><AlertDescription>The robot is returning to its base. Camera and controls come back once it is parked. Space stops the return.</AlertDescription></Alert>}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[18rem_minmax(0,1fr)_17rem] lg:overflow-hidden">
        <aside className="min-h-0 overflow-y-auto pr-1" aria-label="Recognised people">
          <RecognisedPeople deviceId={deviceId} isRecognising={isRecognising} />
        </aside>

        <main className="min-h-0 space-y-3 overflow-y-auto">
          {video ? (
            <VideoPanel deviceId={deviceId} video={video} isOnline={isOnline} isPaused={isReturning} isLarge
              isWatching={isWatching} onWatchingChange={setIsWatching} onLiveChange={setIsCameraLive}
              indicator={zoom.isChanging ? `${zoom.level}×` : undefined}
              hasMicrophone={capabilities.audio !== undefined} isSoundHeld={isTalking}>
              {recognitionAction && <RecognitionToggle isOn={isRecognising} isEnabled={isControllable} onChange={toggleRecognition} />}
            </VideoPanel>
          ) : <p className="text-muted-foreground">This device has no camera.</p>}
          <div className="flex flex-wrap items-center gap-4">
            {zoomAction && <ZoomControl isOnline={isControllable} level={zoom.level} maximum={zoom.maximum} onSet={zoom.set} onStep={zoom.step} />}
            {capabilities?.audio && <TalkButton deviceId={deviceId} isEnabled={isControllable} onTalkingChange={setIsTalking} />}
          </div>

          <Tabs defaultValue="orders" className="border-t pt-2">
            <TabsList variant="line" className="justify-start bg-transparent">
              <TabsTrigger value="orders">Orders</TabsTrigger>
              {canFollow && <TabsTrigger value="follow"><Footprints /> Follow</TabsTrigger>}
              {canPark && <TabsTrigger value="base">Charging base</TabsTrigger>}
              {canIdentify && <TabsTrigger value="identify"><ScanFace /> Identify</TabsTrigger>}
              <TabsTrigger value="readings">Readings</TabsTrigger>
            </TabsList>
            <TabsContent value="orders">
              <fieldset disabled={isReturning}>
                <Orders actions={orders} onSend={(name, params) => {
                  if (!CONFIRMED_ORDERS.includes(name)) return sendOrder(name, params);
                  setConfirmation({ tone: "amber", title: "Move the robot", confirmLabel: "Move", description: `The robot moves by itself: ${JSON.stringify(params)}. Check that the way is clear.`, onConfirm: () => sendOrder(name, params) });
                }} />
              </fieldset>
            </TabsContent>
            {canFollow && (
              // Kept mounted: the panel supervises a running follow, switching tabs must not end it.
              <TabsContent value="follow" forceMount className="data-[state=inactive]:hidden">
                <FollowPanel key={deviceId} releases={releases} deviceId={deviceId} isEnabled={isControllable} readings={isOnline ? readings : {}} history={history}
                  onStart={askFollow} onDirect={sendLive} isCameraLive={isCameraLive} onStartCamera={() => setIsWatching(true)} />
              </TabsContent>
            )}
            {canPark && (
              <TabsContent value="base">
                <ParkingControl isOnline={isOnline} readings={readings} onReturn={askReturnHome} onCancel={stopAll} onConfigure={(params) => sendOrder("set_autopark", params)} />
              </TabsContent>
            )}
            {canIdentify && (
              <TabsContent value="identify"><IdentifyPanel isEnabled={isControllable} history={history} onIdentify={() => sendOrder("identify_people")} /></TabsContent>
            )}
            <TabsContent value="readings" className="grid gap-x-8 sm:grid-cols-2">
              {Object.entries(readings).map(([name, value]) => (
                <div key={name} className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{name}</span><span className="truncate font-mono">{value}</span></div>
              ))}
            </TabsContent>
          </Tabs>
        </main>

        <aside className="flex min-h-0 flex-col items-center gap-5 overflow-y-auto" aria-label="Controls">
          <Button size="lg" variant="destructive" className="h-14 w-full text-base" disabled={!isOnline} onClick={stopAll}><OctagonX /> Stop all (Space)</Button>
          {driveAction && <DrivePad key={deviceId} action={driveAction} isOnline={isControllable} onSend={sendLive} />}
          {headAction && (
            <HeadPad key={`head-${deviceId}`} action={headAction} isOnline={isControllable} onSend={sendLive}
              onCenter={canCenterHead ? centerHead : undefined} headYawDeg={readings.headYawDeg} headPitchDeg={readings.headPitchDeg} />
          )}
          {canPark && (
            <Button size="lg" className="w-full bg-warning text-black hover:bg-warning/90" disabled={!isControllable || readings.parking === "parked"} onClick={askReturnHome}>
              <House /> Return to base (H)
            </Button>
          )}
        </aside>
      </div>

      {showHelp && (
        <div className="absolute top-16 right-4 z-40 w-80 border-2 border-primary bg-card p-4 shadow-2xl">
          <MonoLabel brackets>Keyboard</MonoLabel>
          <dl className="mt-2 space-y-1.5 text-sm">
            {SHORTCUT_HELP.map(([keys, what]) => (
              <HelpRow key={keys} keys={keys!}>{what}</HelpRow>
            ))}
          </dl>
        </div>
      )}

      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}

function HelpRow({ keys, children }: { keys: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt><kbd className="border bg-secondary px-1.5 py-0.5 font-mono text-xs">{keys}</kbd></dt>
      <dd className="text-right text-muted-foreground">{children}</dd>
    </div>
  );
}

function Orders({ actions, onSend }: { actions: ActionSpec[]; onSend: (action: string, params: Record<string, string | number | boolean>) => void }) {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const selected = actions.find((a) => a.name === selectedName) ?? actions[0];
  if (!selected) return <p className="text-sm text-muted-foreground">No orders available.</p>;

  return (
    <div className="max-w-xl space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="order">Order</Label>
        <Select value={selected.name} onValueChange={setSelectedName}>
          <SelectTrigger id="order" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>{actions.map((a) => <SelectItem key={a.name} value={a.name}>{a.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <CommandForm key={selected.name} action={selected} onSubmit={async (params) => onSend(selected.name, params)} />
    </div>
  );
}
