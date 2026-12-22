import type { ActionSpec, ParamValue, Sound } from "@ctos/contract";
import {
  Camera, Footprints, Gamepad2, Gauge, House, Keyboard, ListTree, LockOpen, LogOut, Mic, Move, OctagonX, ScanFace, Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AgentPin } from "@/components/AgentPin";
import { BatteryBar } from "@/components/BatteryBar";
import { CommandMenu } from "@/components/CommandMenu";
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
import { useDevicePanel } from "@/hooks/useDevicePanel";
import { useShortcuts } from "@/hooks/useShortcuts";
import { useZoom } from "@/hooks/useZoom";
import { buildCommandMenu, type MenuEntry, type ToolId } from "@/lib/commandMenu";
import { canRelease } from "@/lib/control";
import { parkingStateOf } from "@/lib/parking";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";

/** Orders that send the robot somewhere, asked about before they are sent. */
const CONFIRMED_ORDERS = ["move_to"];
/** The pads float over the picture and can be shown together, every other tool takes the side panel. */
const PAD_TOOLS: ToolId[] = ["drive", "head"];

const SHORTCUT_HELP = [
  ["W A S D", "Drive (Z Q S D on AZERTY)"],
  ["Arrows", "Turn the neck"],
  ["R", "Reset the neck orientation"],
  ["Space", "Stop everything"],
  ["+  -", "Zoom in or out for as long as held"],
  ["C", "Camera on or off"],
  ["N", "ctZNOS recognition on or off"],
  ["H", "Return to base"],
  ["K", "Open the command menu"],
  ["?", "Show or hide this list"],
  ["Esc", "Leave the control page"],
];

const TOOL_ICONS: Record<ToolId, { icon: LucideIcon; label: string }> = {
  drive: { icon: Gamepad2, label: "Drive" },
  head: { icon: Move, label: "Head" },
  camera: { icon: Camera, label: "Camera" },
  talk: { icon: Mic, label: "Talk" },
  people: { icon: Users, label: "People" },
  follow: { icon: Footprints, label: "Follow" },
  identify: { icon: ScanFace, label: "Identify" },
  base: { icon: House, label: "Base" },
  readings: { icon: Gauge, label: "Readings" },
};

/** A finger drives on a screen without a keyboard, so its pad starts open there. */
const hasTouchScreen = () => window.matchMedia("(pointer: coarse)").matches;

/**
 * The whole window given to driving one robot. The picture takes the stage, a dock lists the tools and
 * only the ones asked for are opened: the pads float over the picture, the others use a side panel on a
 * wide screen and a sheet above the dock on a tablet or phone. The command menu holds everything else.
 */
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
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [panel, setPanel] = useState<ToolId | null>(null);
  const [pads, setPads] = useState<ToolId[]>(() => (hasTouchScreen() ? ["drive"] : []));
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [sounds, setSounds] = useState<Sound[]>([]);

  const action = (name: string, mode: ActionSpec["mode"]) => capabilities?.actions.find((a) => a.name === name && a.mode === mode);
  const driveAction = action("drive", "direct");
  const headAction = action("head", "direct");
  const zoomAction = action("zoom", "direct");
  const recognitionAction = action("recognition_view", "direct");
  const canCenterHead = action("move_head", "order") !== undefined;
  const canPark = action("return_to_base", "order") !== undefined;
  const canFollow = action("follow_person", "order") !== undefined && action("follow", "direct") !== undefined;
  const video = capabilities?.video;
  const isReturning = isOnline && parkingStateOf(readings.parking).isReturning;
  // While the robot drives itself home it only takes the order to stop.
  const isControllable = isOnline && !isReturning;
  const isRecognising = readings.recognition === "on";
  const zoom = useZoom(zoomAction, readings.cameraZoom, isControllable, sendLive);

  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));
  const stopAll = () => {
    if (action("stop", "direct")) sendLive({ action: "stop", params: {} });
  };
  const centerHead = () => sendOrder("move_head", { yawDeg: 0, pitchDeg: 0 });
  const toggleCamera = () => video && isOnline && !isReturning && setIsWatching((current) => !current);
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
  const sendOrAsk = (name: string, params: Record<string, ParamValue>) => {
    if (!CONFIRMED_ORDERS.includes(name)) return sendOrder(name, params);
    setConfirmation({
      tone: "amber", title: "Move the robot", confirmLabel: "Move",
      description: `The robot moves by itself: ${JSON.stringify(params)}. Check that the way is clear.`,
      onConfirm: () => sendOrder(name, params),
    });
  };
  const release = () => {
    setProblem(null);
    setReleases((count) => count + 1); // ends what this page keeps alive, which would take control again
    client.releaseControl(deviceId).catch(report);
  };
  const leave = () => navigate(`/devices/${deviceId}`);

  const toggleTool = (tool: ToolId) => {
    if (PAD_TOOLS.includes(tool)) setPads((current) => (current.includes(tool) ? current.filter((t) => t !== tool) : [...current, tool]));
    else setPanel((current) => (current === tool ? null : tool));
  };
  const runEntry = ({ intent }: MenuEntry) => {
    if (intent.type === "order") sendOrAsk(intent.action, intent.params);
    else if (intent.type === "sound") client.playSound(deviceId, intent.soundId).catch(report);
    else if (intent.type === "stopSound") client.stopAudio(deviceId).catch(report);
    else if (intent.type === "stopAll") stopAll();
    else if (intent.type === "centerHead") centerHead();
    else if (intent.type === "toggleCamera") toggleCamera();
    else if (intent.type === "toggleRecognition") toggleRecognition();
    else if (intent.type === "returnToBase") askReturnHome();
    else if (intent.type === "openTool") toggleTool(intent.tool);
  };

  // The sounds are fetched when the menu opens, so a sound added a minute ago is in the list.
  const hasAudio = capabilities?.audio !== undefined;
  useEffect(() => {
    if (!isMenuOpen || !hasAudio) return;
    client.listSounds().then(setSounds).catch((error: unknown) => setProblem(error instanceof Error ? error.message : String(error)));
  }, [isMenuOpen, hasAudio, client]);
  const menuGroups = useMemo(
    () => buildCommandMenu({ capabilities, sounds, isOnline, isControllable }),
    [capabilities, sounds, isOnline, isControllable],
  );

  useShortcuts({
    Space: stopAll,
    KeyR: () => canCenterHead && isControllable && centerHead(),
    KeyC: toggleCamera,
    KeyN: toggleRecognition,
    KeyH: askReturnHome,
    KeyK: () => setIsMenuOpen((current) => !current),
    // The "?" key of QWERTY and its neighbour on AZERTY.
    Slash: () => setShowHelp((current) => !current),
    KeyM: () => setShowHelp((current) => !current),
    Escape: () => (showHelp ? setShowHelp(false) : leave()),
  });

  if (!canControl) return <Navigate to={`/devices/${deviceId}`} replace />;
  if (!device) return <p className="p-6 text-muted-foreground">Device "{deviceId}" not found. It may still be loading.</p>;

  const offeredTools = (menuGroups.find((group) => group.id === "tools")?.entries ?? [])
    .map((entry) => entry.id.replace("tool:", "") as ToolId);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0b0d12]">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-sidebar px-3 lg:gap-4 lg:px-4">
        <Logo className="hidden h-6 sm:block" />
        <h1 className="truncate text-xl leading-none lg:text-2xl">{device.name}</h1>
        <StatusBadge status={device.status} />
        <BatteryBar percent={device.batteryPercent} isCharging={isOnline && readings.charging === "yes"} />
        {device.controller?.isAgent && <AgentPin name={device.controller.displayName} className="hidden sm:inline-flex" />}
        {device.controller && !device.controller.isAgent && (
          <MonoLabel className="hidden xl:block">In control: {device.controller.displayName}</MonoLabel>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="secondary" className="h-11 gap-2 px-4 lg:h-9" aria-haspopup="menu" onClick={() => setIsMenuOpen(true)}>
            <ListTree /> Commands <kbd className="hidden border bg-background px-1 font-mono text-[10px] lg:inline">K</kbd>
          </Button>
          <Button variant="destructive" className="h-11 gap-2 px-4 lg:h-9" disabled={!isOnline} onClick={stopAll}>
            <OctagonX /> Stop<span className="hidden lg:inline"> (Space)</span>
          </Button>
          <Button size="icon" variant="ghost" className="hidden size-9 lg:inline-flex" aria-label="Keyboard shortcuts" aria-expanded={showHelp} onClick={() => setShowHelp((current) => !current)}><Keyboard /></Button>
          {canRelease(device, user) && <Button size="icon" variant="outline" className="size-11 lg:size-9" aria-label="Release control" onClick={release}><LockOpen /></Button>}
          <Button size="icon" variant="outline" className="size-11 lg:size-9" aria-label="Leave the control page" onClick={leave}><LogOut /></Button>
        </div>
      </header>

      <div className="space-y-2 px-3 pt-2 empty:hidden">
        {capabilityError && <Alert variant="destructive"><AlertDescription>{capabilityError}</AlertDescription></Alert>}
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        {!isOnline && <Alert><AlertDescription>The robot is offline, commands will be rejected.</AlertDescription></Alert>}
        {isReturning && <Alert><AlertDescription>The robot is returning to its base. Camera and controls come back once it is parked. Space stops the return.</AlertDescription></Alert>}
      </div>

      {/* The dock comes first in the markup and is reversed under the stage on a small screen. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse lg:flex-row">
        <nav aria-label="Tools" className="flex shrink-0 gap-1 overflow-x-auto border-t bg-sidebar p-1.5 lg:w-[4.5rem] lg:flex-col lg:overflow-y-auto lg:border-t-0 lg:border-r">
          {offeredTools.map((tool) => (
            <DockButton key={tool} tool={tool} isOpen={PAD_TOOLS.includes(tool) ? pads.includes(tool) : panel === tool} onClick={() => toggleTool(tool)} />
          ))}
        </nav>

        <div className="relative flex min-h-0 min-w-0 flex-1 lg:flex-row">
          <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-2 lg:p-3">
            {video ? (
              <VideoPanel deviceId={deviceId} video={video} isOnline={isOnline} isPaused={isReturning} isLarge
                isWatching={isWatching} onWatchingChange={setIsWatching} onLiveChange={setIsCameraLive}
                indicator={zoom.isChanging ? `${zoom.level.toFixed(1)}×` : undefined}
                hasMicrophone={capabilities.audio !== undefined} isSoundHeld={isTalking} />
            ) : <p className="text-muted-foreground">This device has no camera.</p>}

            {pads.includes("drive") && driveAction && (
              <FloatingPad side="left" label="Drive">
                <DrivePad key={deviceId} action={driveAction} isOnline={isControllable} onSend={sendLive} />
              </FloatingPad>
            )}
            {pads.includes("head") && headAction && (
              <FloatingPad side="right" label="Head">
                <HeadPad key={`head-${deviceId}`} action={headAction} isOnline={isControllable} onSend={sendLive}
                  onCenter={canCenterHead ? centerHead : undefined} headYawDeg={readings.headYawDeg} headPitchDeg={readings.headPitchDeg} />
              </FloatingPad>
            )}
          </main>

          <aside aria-label="Tool panel" hidden={panel === null}
            className={cn(
              "absolute inset-x-0 bottom-0 z-20 max-h-[60%] overflow-y-auto border-t-2 border-primary/60 bg-card p-4 shadow-2xl",
              "lg:static lg:max-h-none lg:w-[22rem] lg:shrink-0 lg:border-t-0 lg:border-l lg:shadow-none",
            )}>
            {panel && <PanelTitle tool={panel} onClose={() => setPanel(null)} />}
            {panel === "camera" && (
              <div className="space-y-4">
                {zoomAction && <ZoomControl isOnline={isControllable} level={zoom.level} maximum={zoom.maximum} onSet={zoom.set} onHold={zoom.hold} onRelease={zoom.release} />}
                {recognitionAction && <RecognitionToggle isOn={isRecognising} isEnabled={isControllable} onChange={toggleRecognition} />}
              </div>
            )}
            {panel === "talk" && capabilities?.audio && <TalkButton deviceId={deviceId} isEnabled={isControllable} onTalkingChange={setIsTalking} />}
            {panel === "people" && <RecognisedPeople deviceId={deviceId} isRecognising={isRecognising} />}
            {panel === "identify" && <IdentifyPanel isEnabled={isControllable} history={history} onIdentify={() => sendOrder("identify_people")} />}
            {panel === "base" && canPark && (
              <ParkingControl isOnline={isOnline} readings={readings} onReturn={askReturnHome} onCancel={stopAll} onConfigure={(params) => sendOrder("set_autopark", params)} />
            )}
            {panel === "readings" && (
              <div className="space-y-1">
                {Object.entries(readings).map(([name, value]) => (
                  <div key={name} className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{name}</span><span className="truncate font-mono">{value}</span></div>
                ))}
              </div>
            )}
            {/* Kept mounted: the panel supervises a running follow, closing it must not end it. */}
            {canFollow && (
              <div hidden={panel !== "follow"}>
                <FollowPanel key={deviceId} releases={releases} deviceId={deviceId} isEnabled={isControllable} readings={isOnline ? readings : {}} history={history}
                  onStart={askFollow} onDirect={sendLive} isCameraLive={isCameraLive} onStartCamera={() => setIsWatching(true)} />
              </div>
            )}
          </aside>
        </div>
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

      {isMenuOpen && (
        <CommandMenu groups={menuGroups} onClose={() => setIsMenuOpen(false)} onPick={runEntry}
          onSubmitForm={async (spec, params) => sendOrAsk(spec.name, params)} />
      )}
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}

function DockButton({ tool, isOpen, onClick }: { tool: ToolId; isOpen: boolean; onClick: () => void }) {
  const { icon: Icon, label } = TOOL_ICONS[tool];
  return (
    <button type="button" aria-pressed={isOpen} onClick={onClick}
      className={cn(
        "flex size-16 shrink-0 flex-col items-center justify-center gap-1 transition-[background-color,transform] duration-150 active:scale-[0.97]",
        isOpen ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}>
      <Icon className="size-5" aria-hidden />
      <span className="font-mono text-[10px] tracking-wider uppercase">{label}</span>
    </button>
  );
}

function PanelTitle({ tool, onClose }: { tool: ToolId; onClose: () => void }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <MonoLabel brackets>{TOOL_ICONS[tool].label}</MonoLabel>
      <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
    </div>
  );
}

/** A pad over a lower corner of the picture, on a darkened plate so it can be read on any image. */
function FloatingPad({ side, label, children }: { side: "left" | "right"; label: string; children: ReactNode }) {
  return (
    <section aria-label={`${label} pad`}
      className={cn("absolute bottom-16 z-10 rounded-[1.25rem] border bg-black/65 p-3 backdrop-blur-xl", side === "left" ? "left-4" : "right-4")}>
      {children}
    </section>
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
