import type { CampusDevice, CampusMap, CampusSnapshot, CastInfo, CastRefusal, CastRequest, CastTransport } from "@ctos/contract";
import { Cast, MapPinned, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ApiClient } from "@/api/client";
import { Modal } from "@/components/Modal";
import { MonoLabel } from "@/components/MonoLabel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFleet } from "@/state/FleetProvider";
import { cn } from "@/lib/utils";

const selectClass = "h-9 border bg-background px-2 text-sm";
const FRAME_GAP_MS = 125;
/** The channel to a screen carries a base64 text of 44,000 characters, which is about this many bytes of JPEG. */
const FRAME_BYTES = 31_000;

/** "2 direct, 1 frames": how the screens of a cast are fed. */
function linkSummary(cast: CastInfo): string {
  const counts = { video: 0, webrtc: 0, connecting: 0, frames: 0 };
  for (const link of Object.values(cast.links)) counts[link]++;
  return [counts.video && `${counts.video} video`, counts.webrtc && `${counts.webrtc} direct pictures`, counts.connecting && `${counts.connecting} connecting`, counts.frames && `${counts.frames} by frames`].filter(Boolean).join(", ");
}

type Window = "cast" | "navigation" | null;
type Source = "device" | "screenshare" | "file";

/**
 * A running share of this person's screen: the browser picture is cut to a small JPEG four times a second and sent to
 * the server, which hands it to every screen of the cast. The size follows what fits the channel, so a busy screen
 * gets less detail rather than fewer pictures.
 */
async function sendPictures(client: ApiClient, castId: string, stream: MediaStream): Promise<() => void> {
  const video = document.createElement("video");
  video.srcObject = stream;
  video.muted = true;
  await video.play();
  const canvas = document.createElement("canvas");
  let width = 640;
  let quality = 0.6;
  let busy = false;
  const timer = window.setInterval(() => {
    if (busy || video.videoWidth === 0) return;
    busy = true;
    canvas.width = width;
    canvas.height = Math.round((width * video.videoHeight) / video.videoWidth);
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) { busy = false; return; }
      if (blob.size > FRAME_BYTES) {
        if (quality > 0.35) quality -= 0.1;
        else width = Math.max(320, width - 80);
      } else if (blob.size < FRAME_BYTES / 2 && quality < 0.7) quality += 0.05;
      client.sendCastFrame(castId, blob).catch(() => undefined).finally(() => { busy = false; });
    }, "image/jpeg", quality);
  }, FRAME_GAP_MS);
  return () => window.clearInterval(timer);
}

/**
 * A share of this person's screen. The video goes to the screens that have a direct link; the pictures go to the others (a door
 * unit, or a Faculty screen whose link did not come up), and are only sent while some screen needs them.
 */
interface Share {
  stream: MediaStream;
  stopVideo: (() => void) | null;
  stopPictures: (() => void) | null;
}

function endShare(share: Share): void {
  share.stopVideo?.();
  share.stopPictures?.();
  share.stream.getTracks().forEach((track) => track.stop());
}

/**
 * Sends the screen as real video: the browser records it as WebM (VP8) and the pieces are posted to the ctOS server in order, which
 * makes VP8 packets of them for the screens. It is plain HTTP, so it works from any computer whatever the network between it and the
 * server lets through (WebRTC from here would need the UDP ports of the server to be reachable). Returns how to stop it, or null when the
 * browser cannot record this.
 */
function sendVideo(client: ApiClient, castId: string, stream: MediaStream): (() => void) | null {
  const type = ["video/webm;codecs=vp8", "video/webm"].find((candidate) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(candidate));
  const track = stream.getVideoTracks()[0];
  if (!type || !track) return null;
  track.contentHint = "detail";
  let stopped = false;
  let recorder: MediaRecorder | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let backlog = 0;
  /** Each recording has a number; the pieces of one that was given up are dropped instead of being sent late. */
  let recording = 0;

  const begin = () => {
    const mine = ++recording;
    const next = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
    next.ondataavailable = (event) => {
      if (event.data.size === 0) return;
      backlog++;
      queue = queue
        .then(() => (mine === recording && !stopped ? client.sendCastVideo(castId, event.data) : undefined))
        .catch(() => undefined)
        .finally(() => { backlog--; });
    };
    next.start(100);
    recorder = next;
  };

  // A network that cannot keep up falls behind more and more. After about three seconds of pieces waiting, the recording is given up and
  // a new one starts: it begins with a key picture, so the screens jump to the present instead of watching the past.
  const watch = window.setInterval(() => {
    if (backlog <= 30 || stopped) return;
    const old = recorder;
    begin();
    if (old && old.state !== "inactive") old.stop();
  }, 1000);

  begin();
  return () => {
    stopped = true;
    window.clearInterval(watch);
    if (recorder && recorder.state !== "inactive") recorder.stop();
  };
}

/** What is on the pop-up screens of the campus, and the ways to put something there: pictures, videos, a robot, a camera, your screen, a route. */
export function CampusPopups({ campus, map, run }: { campus: CampusSnapshot; map: CampusMap | null; run: (work: () => Promise<CampusSnapshot | void>) => Promise<void> }) {
  const { client } = useFleet();
  const [casts, setCasts] = useState<CastInfo[]>([]);
  const [window_, setWindow] = useState<Window>(null);
  const shares = useRef(new Map<string, Share>());

  useEffect(() => {
    let live = true;
    const read = () => void client.listCasts().then((list) => live && setCasts(list)).catch(() => undefined);
    read();
    const timer = setInterval(read, 3000);
    return () => { live = false; clearInterval(timer); };
  }, [client]);

  // Leaving the page ends the screen shares: nothing would feed them any more.
  useEffect(() => {
    const own = shares.current;
    return () => {
      for (const [id, share] of own) { endShare(share); void client.stopCast(id).catch(() => undefined); }
      own.clear();
    };
  }, [client]);

  // Pictures are sent for the screens that have no video link, and stop when every screen has one.
  useEffect(() => {
    for (const cast of casts) {
      const share = shares.current.get(cast.id);
      if (!share) continue;
      const needed = !share.stopVideo || Object.values(cast.links).some((link) => link !== "video");
      if (needed && !share.stopPictures) {
        share.stopPictures = () => undefined; // claimed, so the next read does not start a second sender
        void sendPictures(client, cast.id, share.stream).then((stopSending) => { share.stopPictures = stopSending; });
      } else if (!needed && share.stopPictures) {
        share.stopPictures();
        share.stopPictures = null;
      }
    }
  }, [casts, client]);

  const stop = async (id: string) => {
    const share = shares.current.get(id);
    if (share) endShare(share);
    shares.current.delete(id);
    await client.stopCast(id).catch(() => undefined);
    setCasts((list) => list.filter((cast) => cast.id !== id));
  };

  const screens = campus.devices.filter((device) => device.canShowScreens && device.online);
  if (screens.length === 0) return null;

  return (
    <section className="space-y-3 border bg-card/80 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <MonoLabel>Pop-up screens</MonoLabel>
          <p className="text-sm text-muted-foreground">Show a picture, a video, a robot, a camera or your own screen on the screens of the campus, or send a route from where a screen hangs.</p>
        </div>
        <Button size="sm" onClick={() => setWindow("cast")}><Cast /> Show on screens</Button>
        <Button size="sm" variant="outline" onClick={() => setWindow("navigation")}><MapPinned /> Navigation note</Button>
      </div>
      {casts.length > 0 && (
        <ul className="divide-y border">
          {casts.map((cast) => (
            <li key={cast.id} className="flex flex-wrap items-center gap-3 p-2 text-sm">
              <span className="size-2 rounded-full bg-success" aria-hidden />
              <span className="min-w-0 flex-1 break-words"><strong>{cast.title}</strong> · {cast.source.kind === "device" ? "device" : cast.source.kind === "screenshare" ? "screen share" : cast.source.type} · {cast.targets.length} screen{cast.targets.length === 1 ? "" : "s"} · {cast.by}{cast.source.kind !== "media" ? ` · ${cast.fps} pictures/s · ${linkSummary(cast)}` : ""}</span>
              <Button size="sm" variant="outline" onClick={() => void stop(cast.id)}><Square /> Stop</Button>
            </li>
          ))}
        </ul>
      )}
      {window_ === "cast" && (
        <CastWindow screens={screens} onClose={() => setWindow(null)}
          onStarted={(cast, share) => { setCasts((list) => (list.some((one) => one.id === cast.id) ? list.map((one) => (one.id === cast.id ? cast : one)) : [...list, cast])); if (share) shares.current.set(cast.id, share); }}
          onEnded={(id) => void stop(id)} />
      )}
      {window_ === "navigation" && <NavigationWindow screens={screens} map={map} onClose={() => setWindow(null)} run={run} />}
    </section>
  );
}

function TargetList({ screens, chosen, onChange, note }: { screens: CampusDevice[]; chosen: Set<string>; onChange: (next: Set<string>) => void; note?: (device: CampusDevice) => string | null }) {
  return (
    <fieldset className="space-y-1">
      <legend className="text-sm font-medium">Screens</legend>
      <ul className="max-h-48 space-y-1 overflow-auto border p-2">
        {screens.map((device) => (
          <li key={device.id}>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={chosen.has(device.id)} onChange={(event) => { const next = new Set(chosen); if (event.target.checked) next.add(device.id); else next.delete(device.id); onChange(next); }} />
              <span className="break-words">{device.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{device.typeLabel}{note?.(device) ? ` · ${note(device)}` : ""}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function Refusals({ refused }: { refused: CastRefusal[] }) {
  if (refused.length === 0) return null;
  return (
    <Alert variant="destructive"><AlertDescription>
      <ul className="space-y-1">{refused.map((entry) => <li key={entry.deviceId}><span className="font-mono">{entry.deviceId.replace(/^sc:/, "")}</span>: {entry.reason}</li>)}</ul>
    </AlertDescription></Alert>
  );
}

function CastWindow({ screens, onClose, onStarted, onEnded }: { screens: CampusDevice[]; onClose: () => void; onStarted: (cast: CastInfo, share?: Share) => void; onEnded: (id: string) => void }) {
  const { client, devices } = useFleet();
  const [source, setSource] = useState<Source>("device");
  const [deviceId, setDeviceId] = useState(devices[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("60");
  const [fullscreen, setFullscreen] = useState(false);
  const [transport, setTransport] = useState<CastTransport>("webrtc");
  const [problem, setProblem] = useState<string | null>(null);
  const [refused, setRefused] = useState<CastRefusal[]>([]);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    setBusy(true);
    try {
      const common = { targets: [...chosen], transport, ...(fullscreen ? { fullscreen: true } : {}), ...(title.trim() ? { title: title.trim() } : {}), ...(Number(minutes) > 0 ? { expiresInSeconds: Math.round(Number(minutes) * 60) } : {}) };
      let request: CastRequest;
      let stream: MediaStream | null = null;
      if (source === "device") request = { ...common, source: { kind: "device", deviceId } };
      else if (source === "screenshare") {
        // The browser only offers its picker inside the click that asked for it, so it comes before anything is sent.
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 }, width: { max: 1920 }, height: { max: 1080 } }, audio: false });
        request = { ...common, source: { kind: "screenshare" } };
      } else {
        if (!file) throw new Error("Choose a picture or a video");
        const media = await client.uploadCampusMedia(file);
        request = { ...common, source: { kind: "media", type: file.type.startsWith("video/") ? "video" : "image", media } };
      }
      let answer;
      try {
        answer = await client.startCast(request);
      } catch (error) {
        stream?.getTracks().forEach((track) => track.stop());
        throw error;
      }
      // Real video first (when asked for). The pictures start from the next read of the cast, if a screen has no video link.
      let share: Share | undefined;
      if (stream) {
        const stopVideo = transport === "webrtc" ? sendVideo(client, answer.cast.id, stream) : null;
        share = { stream, stopVideo, stopPictures: stopVideo ? null : await sendPictures(client, answer.cast.id, stream) };
        stream.getVideoTracks()[0]?.addEventListener("ended", () => onEnded(answer.cast.id));
      }
      onStarted(answer.cast, share);
      if (answer.refused.length === 0) onClose();
      else { setRefused(answer.refused); setBusy(false); }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };

  return (
    <Modal kind="Pop-up screens" title="Show on screens" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cast-source">What to show</Label>
          <select id="cast-source" className={selectClass} value={source} onChange={(event) => setSource(event.target.value as Source)}>
            <option value="device">The camera of a robot or a network camera, live</option>
            <option value="screenshare">My screen, live</option>
            <option value="file">A picture or a video</option>
          </select>
        </div>
        {source === "device" && (
          <div className="space-y-2">
            <Label htmlFor="cast-device">Device</Label>
            <select id="cast-device" className={selectClass} value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
              {devices.map((device) => <option key={device.id} value={device.id}>{device.name}</option>)}
            </select>
            <p className="text-xs text-muted-foreground">The screen shows its name and where it is on the map, at the upper left.</p>
          </div>
        )}
        {source === "file" && (
          <div className="space-y-2">
            <Label htmlFor="cast-file">File</Label>
            <Input id="cast-file" type="file" accept="image/*,video/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </div>
        )}
        {source === "screenshare" && <p className="text-sm text-muted-foreground">Your browser asks which screen or window to share. It stops when you stop it here or close this page.</p>}
        <TargetList screens={screens} chosen={chosen} onChange={setChosen} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="cast-title">Name of the tab</Label><Input id="cast-title" maxLength={40} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Defaults to the source" /></div>
          <div className="space-y-2"><Label htmlFor="cast-min">Closes after (minutes)</Label><Input id="cast-min" type="number" min={1} max={1440} value={minutes} onChange={(event) => setMinutes(event.target.value)} /></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fullscreen} onChange={(event) => setFullscreen(event.target.checked)} /> Fullscreen on the screens (no board around it)</label>
        {source !== "file" && (
          <div className="space-y-2">
            <Label htmlFor="cast-transport">How it travels</Label>
            <select id="cast-transport" className={selectClass} value={transport} onChange={(event) => setTransport(event.target.value as CastTransport)}>
              <option value="webrtc">WebRTC video, direct to Faculty screens (frames for the others, and if a link fails)</option>
              <option value="frames">Frames through SmartCampus, about four a second</option>
            </select>
          </div>
        )}
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <Refusals refused={refused} />
        <div className="flex gap-3">
          <Button type="submit" disabled={busy || chosen.size === 0}>{busy ? "Starting…" : "Show it"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>{refused.length > 0 ? "Close" : "Cancel"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function NavigationWindow({ screens, map, onClose, run }: { screens: CampusDevice[]; map: CampusMap | null; onClose: () => void; run: (work: () => Promise<CampusSnapshot | void>) => Promise<void> }) {
  const { client } = useFleet();
  const [destination, setDestination] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const [refused, setRefused] = useState<CastRefusal[]>([]);
  const [busy, setBusy] = useState(false);
  const placeName = (device: CampusDevice) => map?.places.find((place) => place.id === device.placeId)?.name ?? null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    setBusy(true);
    try {
      const answer = await client.navigateCampus({ destination: destination.trim(), targets: [...chosen] });
      await run(async () => undefined);
      if (answer.refused.length === 0) onClose();
      else { setRefused(answer.refused); setBusy(false); }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };

  return (
    <Modal kind="Pop-up screens" title="Navigation note" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <p className="text-sm text-muted-foreground">Each screen shows the way from where it hangs to the place, with the steps, and a mark "You are here". A screen needs its place on the map first; choose it in the list of devices.</p>
        <div className="space-y-2">
          <Label htmlFor="nav-dest">Where to</Label>
          <Input id="nav-dest" required list="nav-places" value={destination} onChange={(event) => setDestination(event.target.value)} />
          <datalist id="nav-places">{map?.places.map((place) => <option key={place.id} value={place.name} />)}</datalist>
        </div>
        <TargetList screens={screens} chosen={chosen} onChange={setChosen} note={(device) => placeName(device) ?? "not marked on the map"} />
        {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
        <Refusals refused={refused} />
        <div className="flex gap-3">
          <Button type="submit" disabled={busy || chosen.size === 0 || !destination.trim()}>{busy ? "Drawing…" : "Send the route"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>{refused.length > 0 ? "Close" : "Cancel"}</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Where a screen hangs on the map of ctOS. A pop-up says it in its header, and a navigation note starts from it. */
export function PlaceSelect({ device, map, onChange }: { device: CampusDevice; map: CampusMap | null; onChange: (placeId: string | null) => void }) {
  if (!map) return null;
  const places = [...map.places].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <select aria-label={`Place of ${device.name} on the map`} className={cn(selectClass, "max-w-52")} value={device.placeId ?? ""} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">Not on the map</option>
      {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
    </select>
  );
}
