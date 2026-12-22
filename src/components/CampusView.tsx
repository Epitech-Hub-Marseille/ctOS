import { CAMPUS_EMERGENCY_KINDS, type CampusBuilding, type CampusDevice, type CampusEmergencyKind, type CampusMap, type CampusScreenKind, type CampusSnapshot, type OrgUnit } from "@ctos/contract";
import { MonitorUp, Power, RefreshCw, ScreenShareOff, ShieldAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { CampusPopups, PlaceSelect } from "@/components/CampusPopups";
import { Modal } from "@/components/Modal";
import { MonoLabel } from "@/components/MonoLabel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCampusState } from "@/hooks/useCampus";
import { useFleet } from "@/state/FleetProvider";
import { cn } from "@/lib/utils";

const EMERGENCY_LABELS: Record<CampusEmergencyKind, string> = {
  fire: "Fire", biohazard: "Biohazard", nuclear: "Radiation leak", bomb: "Bomb threat", seismic: "Earthquake", power: "Power cut",
};

type Action =
  | { kind: "screen"; device: CampusDevice }
  | { kind: "restart"; device: CampusDevice }
  | { kind: "start" }
  | { kind: "link" }
  | { kind: "lift"; emergencyId: string; title: string };

const cleanKey = (value: string) => value.replace(/\s/g, "");
const selectClass = "h-9 border bg-background px-2 text-sm";

/** The campus of SmartCampus inside ctZNOS: its buildings and devices, what they show, and what ctOS may ask of them. */
export function CampusView({ units }: { units: OrgUnit[] }) {
  const { client, user } = useFleet();
  const { campus, problem, reload, replace } = useCampusState();
  const [action, setAction] = useState<Action | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const isAdmin = user.role === "admin";
  // The places of the map, for marking where a screen hangs and for the route of a navigation note.
  const [map, setMap] = useState<CampusMap | null>(null);
  useEffect(() => {
    let live = true;
    void client.getCampusMap().then((next) => live && setMap(next)).catch(() => undefined);
    return () => { live = false; };
  }, [client]);

  const run = async (work: () => Promise<CampusSnapshot | void>) => {
    setMessage(null);
    try {
      const next = await work();
      if (next) replace(next);
      else await reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  if (!campus) return <p className="text-muted-foreground">{problem ?? "Reading the campus…"}</p>;
  const { status } = campus;
  const loose = campus.devices.filter((device) => !device.buildingId);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center gap-3 border bg-card/80 p-4">
        <span className={cn("size-3 rounded-full", status.connected ? "bg-success" : "bg-warning")} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {!status.configured ? "ctOS is not linked to a campus" : status.connected ? "Linked to SmartCampus" : "SmartCampus does not answer"}
          </p>
          <p className="font-mono text-xs break-words text-muted-foreground">
            {status.configured ? `${status.url}${status.lastSyncAt ? ` · read ${new Date(status.lastSyncAt).toLocaleTimeString()}` : ""}` : "Link it with the address of SmartCampus and a token made in its console, under ctOS links."}
          </p>
          {status.error && <p className="text-sm text-destructive">{status.error}</p>}
        </div>
        {isAdmin && <Button size="sm" variant={status.configured ? "outline" : "default"} onClick={() => setAction({ kind: "link" })}>{status.configured ? "Link" : "Link a campus"}</Button>}
        <Button size="sm" variant="outline" disabled={!status.configured} onClick={() => void run(() => client.refreshCampus())}><RefreshCw /> Read now</Button>
        {isAdmin && <Button size="sm" variant="destructive" disabled={!status.connected} onClick={() => setAction({ kind: "start" })}><ShieldAlert /> Campus emergency</Button>}
      </section>

      {isAdmin && status.connected && Object.keys(campus.alarmVolumes).length > 0 && (
        <AlarmVolumes campus={campus} onChange={(type, percent) => void run(() => client.setCampusAlarmVolume(type, percent))} />
      )}

      {status.connected && <CampusPopups campus={campus} map={map} run={run} />}

      {message && <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>}

      {campus.emergencies.map((emergency) => (
        <Alert key={emergency.id} variant="destructive" className="flex items-center gap-3">
          <ShieldAlert aria-hidden />
          <AlertDescription className="flex-1">
            <strong>{emergency.title}</strong>{emergency.testMode ? " (test)" : ""} · started by {emergency.startedBy} · {emergency.deviceCount} screens
          </AlertDescription>
          {isAdmin && <Button size="sm" variant="outline" onClick={() => setAction({ kind: "lift", emergencyId: emergency.id, title: emergency.title })}>End it</Button>}
        </Alert>
      ))}

      {campus.buildings.map((building) => (
        <BuildingCard key={building.id} building={building} campus={campus} units={units} isAdmin={isAdmin}
          onTie={(tie) => void run(() => client.tieBuilding(building.id, tie))}
          devices={campus.devices.filter((device) => device.buildingId === building.id)} run={run} setAction={setAction} map={map} />
      ))}
      {loose.length > 0 && (
        <section className="space-y-2">
          <MonoLabel>Not in a building</MonoLabel>
          <DeviceList devices={loose} campus={campus} run={run} setAction={setAction} isAdmin={isAdmin} map={map} />
        </section>
      )}
      {status.configured && campus.buildings.length === 0 && loose.length === 0 && status.connected && <p className="text-muted-foreground">The campus has no building or device yet.</p>}

      {action?.kind === "link" && <LinkWindow status={status} onClose={() => setAction(null)} onDone={(next) => { replace(next); setAction(null); }} />}
      {action?.kind === "screen" && <ScreenWindow device={action.device} onClose={() => setAction(null)} onDone={() => { setAction(null); void reload(); }} />}
      {action?.kind === "restart" && <RestartWindow device={action.device} onClose={() => setAction(null)} onDone={() => setAction(null)} />}
      {action?.kind === "start" && <EmergencyWindowCampus onClose={() => setAction(null)} onDone={(next) => { replace(next); setAction(null); }} />}
      {action?.kind === "lift" && <LiftWindowCampus emergencyId={action.emergencyId} title={action.title} onClose={() => setAction(null)} onDone={(next) => { replace(next); setAction(null); }} />}
    </div>
  );
}

function BuildingCard({ building, campus, units, isAdmin, onTie, devices, run, setAction, map }: {
  map: CampusMap | null;
  building: CampusBuilding; campus: CampusSnapshot; units: OrgUnit[]; isAdmin: boolean; onTie: (tie: { siteId?: string; departmentIds: string[] }) => void;
  devices: CampusDevice[]; run: (work: () => Promise<CampusSnapshot | void>) => Promise<void>; setAction: (action: Action) => void;
}) {
  const sites = units.filter((unit) => unit.kind === "site");
  const departments = units.filter((unit) => unit.kind === "department");
  return (
    <section className="space-y-3 border bg-card/80 p-4">
      <header className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <MonoLabel>{building.code}</MonoLabel>
          <h2 className="text-2xl leading-tight break-words">{building.name}</h2>
          {building.address && <p className="text-sm text-muted-foreground">{building.address}</p>}
        </div>
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <div className="space-y-1">
            <Label htmlFor={`site-${building.id}`}>Site</Label>
            <select id={`site-${building.id}`} className={selectClass} disabled={!isAdmin} value={building.siteId ?? ""}
              onChange={(event) => onTie({ ...(event.target.value ? { siteId: event.target.value } : {}), departmentIds: building.departmentIds })}>
              <option value="">No site</option>
              {sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`dept-${building.id}`}>Add a department</Label>
            <select id={`dept-${building.id}`} className={selectClass} disabled={!isAdmin} value=""
              onChange={(event) => event.target.value && onTie({ ...(building.siteId ? { siteId: building.siteId } : {}), departmentIds: [...building.departmentIds, event.target.value] })}>
              <option value="">Choose…</option>
              {departments.filter((unit) => !building.departmentIds.includes(unit.id)).map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
            </select>
          </div>
        </div>
      </header>
      {building.departmentIds.length > 0 && (
        <p className="flex flex-wrap gap-2 text-sm">
          {building.departmentIds.map((id) => (
            <span key={id} className="flex items-center gap-1 border px-2 py-0.5 font-mono text-xs">
              {departments.find((unit) => unit.id === id)?.name ?? id}
              {isAdmin && <button type="button" aria-label="Remove this department" className="text-muted-foreground hover:text-foreground"
                onClick={() => onTie({ ...(building.siteId ? { siteId: building.siteId } : {}), departmentIds: building.departmentIds.filter((other) => other !== id) })}>×</button>}
            </span>
          ))}
        </p>
      )}
      {devices.length > 0 ? <DeviceList devices={devices} campus={campus} run={run} setAction={setAction} isAdmin={isAdmin} map={map} /> : <p className="text-sm text-muted-foreground">No device in this building.</p>}
    </section>
  );
}

function DeviceList({ devices, campus, run, setAction, isAdmin, map }: {
  map: CampusMap | null; devices: CampusDevice[]; campus: CampusSnapshot; run: (work: () => Promise<CampusSnapshot | void>) => Promise<void>; setAction: (action: Action) => void; isAdmin: boolean;
}) {
  const { client } = useFleet();
  return (
    <ul className="divide-y border">
      {devices.map((device) => {
        const room = campus.rooms.find((candidate) => candidate.id === device.roomId);
        return (
          <li key={device.id} className="flex flex-wrap items-center gap-3 p-3">
            <span className={cn("size-2.5 rounded-full", device.online ? "bg-success" : "bg-muted-foreground")} role="img" aria-label={device.online ? "Online" : "Offline"} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-words">{device.name}</p>
              <p className="font-mono text-xs break-words text-muted-foreground">
                {device.typeLabel}{room ? ` · ${room.code}` : ""}{device.type === "door" ? ` · ${device.mode}` : ""}{device.emergency ? " · EMERGENCY" : ""}
                {device.screen ? ` · screen: ${device.screen.tab}` : ""}
              </p>
            </div>
            {room && device.type === "door" && (
              <select aria-label={`Status of ${room.code}`} className={selectClass} value={room.status}
                onChange={(event) => void run(() => client.setCampusRoomStatus(device.id, event.target.value))}>
                {campus.roomStatuses.map((status) => <option key={status.key} value={status.key}>{status.label}</option>)}
              </select>
            )}
            {isAdmin && device.type === "door" && (
              <select aria-label={`Mode of ${device.name}`} className={selectClass} value={device.mode}
                onChange={(event) => void run(() => client.setCampusDoorMode(device.id, event.target.value as "display" | "access"))}>
                <option value="display">Shows the room</option>
                <option value="access">Controls access</option>
              </select>
            )}
            {device.canShowScreens && <PlaceSelect device={device} map={map} onChange={(placeId) => void run(() => client.placeCampusDevice(device.id, placeId))} />}
            {device.canShowScreens && (
              <Button size="sm" variant="outline" disabled={!device.online} onClick={() => setAction({ kind: "screen", device })}><MonitorUp /> Open a screen</Button>
            )}
            {device.screen && <Button size="sm" variant="ghost" onClick={() => void run(async () => { await client.closeCampusScreen(device.id); })}><ScreenShareOff /> Close it</Button>}
            {isAdmin && <Button size="sm" variant="outline" disabled={!device.online} onClick={() => setAction({ kind: "restart", device })}><Power /> Restart</Button>}
          </li>
        );
      })}
    </ul>
  );
}

function ScreenWindow({ device, onClose, onDone }: { device: CampusDevice; onClose: () => void; onDone: () => void }) {
  const { client } = useFleet();
  const [tab, setTab] = useState("");
  const [kind, setKind] = useState<CampusScreenKind>("canvas");
  const [title, setTitle] = useState("");
  const [lines, setLines] = useState("");
  const [minutes, setMinutes] = useState("10");
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await client.openCampusScreen(device.id, {
        tab: tab.trim(), kind, ...(title.trim() ? { title: title.trim() } : {}),
        lines: lines.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 12),
        ...(Number(minutes) > 0 ? { expiresInSeconds: Math.round(Number(minutes) * 60) } : {}),
      });
      onDone();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <Modal kind="Campus screen" title={device.name} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {device.type === "door" ? "A door unit shows it over its whole screen." : "A Faculty screen shows it in a box over the board, with the name of the tab at the top right."} An AI can then draw on it.
        </p>
        <div className="space-y-2"><Label htmlFor="cs-tab">Name of the tab</Label><Input id="cs-tab" required maxLength={40} value={tab} onChange={(event) => setTab(event.target.value)} /></div>
        <div className="space-y-2">
          <Label htmlFor="cs-kind">What it is</Label>
          <select id="cs-kind" className={selectClass} value={kind} onChange={(event) => setKind(event.target.value as CampusScreenKind)}>
            <option value="canvas">A page to draw on</option><option value="text">A note</option><option value="emergency">An emergency notice (red)</option>
          </select>
        </div>
        <div className="space-y-2"><Label htmlFor="cs-title">Title</Label><Input id="cs-title" maxLength={60} value={title} onChange={(event) => setTitle(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="cs-lines">Lines of text, one per line</Label>
          <textarea id="cs-lines" rows={4} className="w-full border bg-background p-2 text-sm" value={lines} onChange={(event) => setLines(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="cs-min">Closes by itself after (minutes, 0 for never)</Label><Input id="cs-min" type="number" min={0} max={1440} className="max-w-32" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></div>
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <div className="flex gap-3"><Button type="submit" disabled={!tab.trim()}>Open it</Button><Button type="button" variant="outline" onClick={onClose}>Cancel</Button></div>
      </form>
    </Modal>
  );
}

/**
 * How loud the alarms of ctOS (the central lockdown and the isolation of the AI network) are on each kind of device of the
 * campus. The level goes to the devices with the screen of the emergency and they keep it, so it changes without a new app.
 * It is saved when the slider is let go, and heard at once on a device that is sounding.
 */
function AlarmVolumes({ campus, onChange }: { campus: CampusSnapshot; onChange: (type: string, percent: number) => void }) {
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const labels = new Map<string, string>(campus.devices.map((device) => [device.type, device.typeLabel]));
  return (
    <section className="space-y-3 border bg-card/80 p-4">
      <MonoLabel>Alarm volume</MonoLabel>
      <p className="text-sm text-muted-foreground">How loud the alarms of the central lockdown and the AI network isolation are on each kind of device. 0 is silent.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(campus.alarmVolumes).map(([type, saved]) => {
          const value = drafts[type] ?? saved;
          const commit = () => {
            if (drafts[type] !== undefined && drafts[type] !== saved) onChange(type, drafts[type]);
            setDrafts((current) => { const { [type]: _done, ...rest } = current; return rest; });
          };
          return (
            <div key={type} className="space-y-1">
              <Label htmlFor={`alarm-${type}`} className="flex justify-between">
                <span>{labels.get(type) ?? type}</span>
                <span className="font-mono">{value}%</span>
              </Label>
              <input id={`alarm-${type}`} type="range" min={0} max={100} step={5} value={value} className="w-full accent-[var(--color-primary)]"
                onChange={(event) => setDrafts((current) => ({ ...current, [type]: Number(event.target.value) }))}
                onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Where an admin links ctOS to a campus. The token is sent once, kept by the server and never shown again. */
function LinkWindow({ status, onClose, onDone }: { status: CampusSnapshot["status"]; onClose: () => void; onDone: (next: CampusSnapshot) => void }) {
  const { client } = useFleet();
  const [url, setUrl] = useState(status.url ?? "");
  const [token, setToken] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fixed = status.source === "environment";
  const attempt = async (work: () => Promise<CampusSnapshot>) => {
    setBusy(true);
    setProblem(null);
    try {
      onDone(await work());
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };
  return (
    <Modal kind="SmartCampus" title="Link a campus" onClose={onClose}>
      <form className="space-y-4" onSubmit={(event: FormEvent) => { event.preventDefault(); void attempt(() => client.linkCampus(url.trim(), token.trim())); }}>
        <p className="text-sm text-muted-foreground">
          In the SmartCampus console, open <strong>ctOS links</strong>, make a link and copy its token. It is shown there once. Here the link is tried before it is kept, so a wrong address or token is told at once.
        </p>
        {fixed && <Alert><AlertDescription>This link is set in the environment of the server (SMARTCAMPUS_URL), so it can only be changed there.</AlertDescription></Alert>}
        <div className="space-y-1">
          <Label htmlFor="campus-url">Address of SmartCampus</Label>
          <Input id="campus-url" required disabled={fixed} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://smartcampus.example.org" autoComplete="off" />
          <p className="text-xs text-muted-foreground">It must be reachable from the server of ctOS, which in Docker is not always the address you use in the browser.</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="campus-token">Token of the link</Label>
          <Input id="campus-token" required disabled={fixed} type="password" value={token} onChange={(event) => setToken(event.target.value)} placeholder="sctl_…" autoComplete="off" className="font-mono" />
        </div>
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy || fixed || !url.trim() || token.trim().length < 10}>{busy ? "Trying…" : status.configured ? "Replace the link" : "Link"}</Button>
          {status.configured && !fixed && <Button type="button" variant="destructive" disabled={busy} onClick={() => void attempt(() => client.unlinkCampus())}>Unlink</Button>}
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

function RestartWindow({ device, onClose, onDone }: { device: CampusDevice; onClose: () => void; onDone: () => void }) {
  const { client } = useFleet();
  const [problem, setProblem] = useState<string | null>(null);
  const go = async (mode: "app" | "system") => {
    try {
      await client.restartCampusDevice(device.id, { mode });
      onDone();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <Modal kind="Restart" title={device.name} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">The program restarts by itself and is back in a few seconds. Restarting the machine needs the device to have a command for it; one that has none refuses, and nothing happens. The restart is logged under your name in SmartCampus.</p>
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <div className="flex gap-3">
          <Button onClick={() => void go("app")}>Restart the program</Button>
          <Button variant="destructive" onClick={() => void go("system")}>Restart the machine</Button>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  );
}

function EmergencyWindowCampus({ onClose, onDone }: { onClose: () => void; onDone: (next: CampusSnapshot) => void }) {
  const { client } = useFleet();
  const [kind, setKind] = useState<CampusEmergencyKind>("fire");
  const [key, setKey] = useState("");
  const [isTest, setIsTest] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      onDone(await client.startCampusEmergency(kind, cleanKey(key), isTest));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setKey("");
    }
  };
  return (
    <Modal kind="Emergency procedure" title="Campus emergency" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <Alert variant="destructive"><AlertDescription>Every screen of the campus shows the alert and sounds its alarm until somebody ends it. A test sounds at a low volume and says so on the screens.</AlertDescription></Alert>
        <div className="space-y-2">
          <Label htmlFor="ce-kind">Kind</Label>
          <select id="ce-kind" className={selectClass} value={kind} onChange={(event) => setKind(event.target.value as CampusEmergencyKind)}>
            {CAMPUS_EMERGENCY_KINDS.map((id) => <option key={id} value={id}>{EMERGENCY_LABELS[id]}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isTest} onChange={(event) => setIsTest(event.target.checked)} /> This is a test</label>
        <div className="space-y-2">
          <Label htmlFor="ce-sek">Security Execution Key</Label>
          <Input id="ce-sek" type="password" inputMode="numeric" autoComplete="off" autoFocus value={key} onChange={(event) => setKey(event.target.value)} className="max-w-xs font-mono text-xl tracking-widest" placeholder="•••• •••• ••••" />
          <p className="text-xs text-muted-foreground">Your own key, from your profile. Three wrong keys lock you out for ten minutes.</p>
        </div>
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <div className="flex gap-3"><Button type="submit" variant="destructive" disabled={cleanKey(key).length < 12}>{isTest ? "Start the test" : "Sound the alarm"}</Button><Button type="button" variant="outline" onClick={onClose}>Cancel</Button></div>
      </form>
    </Modal>
  );
}

function LiftWindowCampus({ emergencyId, title, onClose, onDone }: { emergencyId: string; title: string; onClose: () => void; onDone: (next: CampusSnapshot) => void }) {
  const { client } = useFleet();
  const [key, setKey] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      onDone(await client.liftCampusEmergency(emergencyId, cleanKey(key)));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setKey("");
    }
  };
  return (
    <Modal kind="Emergency procedure" title={`End: ${title}`} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cl-sek">Security Execution Key</Label>
          <Input id="cl-sek" type="password" inputMode="numeric" autoComplete="off" autoFocus value={key} onChange={(event) => setKey(event.target.value)} className="max-w-xs font-mono text-xl tracking-widest" placeholder="•••• •••• ••••" />
        </div>
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <div className="flex gap-3"><Button type="submit" disabled={cleanKey(key).length < 12}>End the emergency</Button><Button type="button" variant="outline" onClick={onClose}>Cancel</Button></div>
      </form>
    </Modal>
  );
}
