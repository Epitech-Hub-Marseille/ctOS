import type { ActionSpec, Capabilities, CommandRecord } from "@ctos/contract";
import { ArrowLeft, Bot, Clock } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BatteryBar } from "@/components/BatteryBar";
import { CommandForm } from "@/components/CommandForm";
import { DrivePad } from "@/components/DrivePad";
import { MonoLabel } from "@/components/MonoLabel";
import { Panel } from "@/components/Panel";
import { Sparkline } from "@/components/Sparkline";
import { StatusBadge } from "@/components/StatusBadge";
import { Tag } from "@/components/Tag";
import { VideoPanel } from "@/components/VideoPanel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { timeAgo } from "@/lib/timeAgo";
import { useFleet } from "@/state/FleetProvider";

const EMPTY_COMMANDS: CommandRecord[] = [];

export function DeviceDetailPage() {
  const { deviceId = "" } = useParams();
  const navigate = useNavigate();
  const { client, user, devices, telemetry, commands, sendCommand, sendDirect } = useFleet();
  const canControl = user.role !== "viewer";
  const device = devices.find((d) => d.id === deviceId);

  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [capabilityError, setCapabilityError] = useState<string | null>(null);
  const [seeded, setSeeded] = useState<CommandRecord[]>(EMPTY_COMMANDS);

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
  const driveAction = capabilities?.actions.find((a) => a.mode === "direct" && a.name === "drive");
  const video = capabilities?.video;

  const sendDriveCommand = useCallback(
    (command: Parameters<typeof sendDirect>[1]) => sendDirect(deviceId, command),
    [deviceId, sendDirect],
  );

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
        <StatusBadge status={device.status} />
        <Tag color="green">{device.protocol}</Tag>
        <Tag color="violet">{device.model}</Tag>
        {video && <Tag color="blue">camera</Tag>}
        <Button variant="outline" asChild><Link to="/" onClick={(event) => { event.preventDefault(); navigate(-1); }}><ArrowLeft /> Back</Link></Button>
      </div>

      <Panel className="px-5">
        <div className="flex flex-wrap gap-3">
          <Chip><BatteryBar percent={device.batteryPercent} /></Chip>
          <Chip><Clock className="size-3.5" /> Last seen {timeAgo(device.lastSeen)}</Chip>
          <Chip>{history.length} recent orders</Chip>
        </div>
      </Panel>

      <Tabs defaultValue="overview">
        <TabsList variant="line" className="w-full justify-start border-b bg-transparent">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="control">Control</TabsTrigger>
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
        </TabsContent>

        <TabsContent value="control" className="space-y-4 pt-4">
          {capabilityError && <Alert variant="destructive"><AlertDescription>{capabilityError}</AlertDescription></Alert>}
          {device.status === "offline" && <Alert><AlertDescription>The device is offline, commands will be rejected.</AlertDescription></Alert>}
          {!canControl ? (
            <Alert><AlertDescription>Your role is view only. Sending commands and watching the camera need the operator role.</AlertDescription></Alert>
          ) : (
            <>
              <Panel className="px-5">
                <MonoLabel brackets>{video ? "Camera and direct control" : "Direct control"}</MonoLabel>
                <div className="flex flex-col items-center gap-6 lg:flex-row lg:items-start">
                  {video && (
                    <div className="w-full min-w-0 flex-1">
                      <VideoPanel deviceId={deviceId} width={video.width} height={video.height} isOnline={device.status !== "offline"} />
                    </div>
                  )}
                  <div className={video ? "shrink-0" : "mx-auto"}>
                    {driveAction
                      ? <DrivePad key={deviceId} action={driveAction} isOnline={device.status !== "offline"} onSend={sendDriveCommand} />
                      : <p className="text-sm text-muted-foreground">This device has no drive action.</p>}
                  </div>
                </div>
              </Panel>
              <Panel className="px-5">
                <MonoLabel brackets>Orders · {device.protocol}</MonoLabel>
                <OrderPanel actions={orderActions} onSend={(action, params) => sendCommand(deviceId, { action, params })} />
              </Panel>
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
