import type { AudioSpec, Sound } from "@ctos/contract";
import { Play, Square, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { prepareSoundClip } from "@/lib/audioDevices";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

const MAX_NAME_LENGTH = 40;

interface Props {
  deviceId: string;
  audio: AudioSpec;
  isEnabled: boolean;
}

/** Sounds shared by all operators, played on this robot with one press. */
export function SoundboardPanel({ deviceId, audio, isEnabled }: Props) {
  const { client } = useFleet();
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));
  const refresh = useCallback(() => client.listSounds().then(setSounds).catch(report), [client]);
  useEffect(() => void refresh(), [refresh]);

  const run = (action: () => Promise<unknown>) => {
    setProblem(null);
    action().catch(report);
  };

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const name = file.name.replace(/\.[^.]+$/, "").slice(0, MAX_NAME_LENGTH); // the file name without its extension
    setIsUploading(true);
    run(() => prepareSoundClip(file, audio.maxClipSeconds)
      .then((data) => client.addSound({ name, data }))
      .then(refresh)
      .finally(() => {
        setIsUploading(false);
        input.value = ""; // so the same file can be chosen again
      }));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonoLabel brackets>Soundboard</MonoLabel>
        <Button type="button" variant="secondary" size="sm" disabled={!isEnabled} onClick={() => run(() => client.stopAudio(deviceId))}>
          <Square /> Stop sound
        </Button>
      </div>
      {sounds.length === 0 && <p className="text-sm text-muted-foreground">No sounds yet. Add one below.</p>}
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sounds.map((sound) => (
          <li key={sound.id} className="flex border">
            <Button type="button" variant="ghost" className="h-auto min-w-0 flex-1 justify-start rounded-none py-3" disabled={!isEnabled}
              onClick={() => run(() => client.playSound(deviceId, sound.id))}>
              <Play />
              <span className="truncate">{sound.name}</span>
              <span className="ml-auto font-mono text-xs text-muted-foreground">{(sound.durationMs / 1000).toFixed(1)} s</span>
            </Button>
            <Button type="button" variant="ghost" size="icon" className="h-auto rounded-none" aria-label={`Remove ${sound.name}`}
              onClick={() => window.confirm(`Remove "${sound.name}" for everyone?`) && run(() => client.removeSound(sound.id).then(refresh))}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <Upload className="size-4" aria-hidden /> Add a sound file, {audio.maxClipSeconds} seconds at most
        <Input type="file" accept="audio/*" disabled={isUploading} onChange={upload} />
      </label>
      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}
    </div>
  );
}
