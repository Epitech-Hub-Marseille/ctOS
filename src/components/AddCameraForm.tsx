import { Cctv } from "lucide-react";
import { useState, type FormEvent } from "react";
import { TextField } from "@/components/Fields";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFleet } from "@/state/FleetProvider";

const EMPTY = { name: "", url: "", username: "", password: "", onvifUrl: "" };

/** For admins: adds a network camera that has no ctOS app, by its stream address and sign-in. */
export function AddCameraForm({ onAdded }: { onAdded: (deviceId: string) => void }) {
  const { client } = useFleet();
  const [isOpen, setIsOpen] = useState(false);
  const [camera, setCamera] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const set = (field: keyof typeof EMPTY) => (value: string) => setCamera((current) => ({ ...current, [field]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const { name, url, username, password, onvifUrl } = camera;
    client.addCamera({ name, url, username: username || undefined, password: password || undefined, onvifUrl: onvifUrl || undefined })
      .then((device) => { setCamera(EMPTY); setIsOpen(false); onAdded(device.id); })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  if (!isOpen) return <Button size="sm" variant="secondary" onClick={() => setIsOpen(true)}><Cctv /> Add an RTSP camera</Button>;
  return (
    <form className="grid items-end gap-3 border p-3 md:grid-cols-2" aria-label="New RTSP camera" onSubmit={submit}>
      <TextField label="Name" value={camera.name} onChange={set("name")} maxLength={64} required />
      <TextField label="Stream address" value={camera.url} onChange={set("url")} placeholder="rtsp://10.0.0.5:554/stream1" maxLength={500} required />
      <TextField label="User" value={camera.username} onChange={set("username")} maxLength={128} autoComplete="off" />
      <TextField label="Password" value={camera.password} onChange={set("password")} type="password" maxLength={128} autoComplete="new-password" />
      <TextField className="md:col-span-2" label="ONVIF address, to turn the camera (optional)" value={camera.onvifUrl} onChange={set("onvifUrl")}
        placeholder="http://10.0.0.5/onvif/device_service" maxLength={500} />
      {error && <Alert variant="destructive" className="md:col-span-2"><AlertDescription>{error}</AlertDescription></Alert>}
      <div className="flex gap-2 md:col-span-2">
        <Button type="submit" size="sm">Add camera</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => { setIsOpen(false); setCamera(EMPTY); }}>Cancel</Button>
      </div>
    </form>
  );
}
