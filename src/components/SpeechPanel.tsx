import type { CommandRequest } from "@ctos/contract";
import { MessageSquare, Volume2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { playSpeech } from "@/lib/playSpeech";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

const MAX_TEXT_LENGTH = 300;
/** Said by the preview when nothing is typed. */
const SAMPLES = {
  ctos: "This is the ctOS announcer.",
  monika: "Salut, je suis Monika. Qu'est-ce que tu es en train de construire ?",
};

/** "ctos" and "monika" are made by the server, "device" by the robot itself. */
type Voice = "ctos" | "monika" | "device";

interface Props {
  deviceId: string;
  isEnabled: boolean;
  hasDeviceVoice: boolean;
  hasAnnouncer: boolean;
  /** What the device lets through, "all" when its announcements are on. */
  sounds: number | string | undefined;
  onOrder: (command: CommandRequest) => Promise<void>;
}

/** Has the device say typed text, in its own voice or in one of ctOS. */
export function SpeechPanel({ deviceId, isEnabled, hasDeviceVoice, hasAnnouncer, sounds, onOrder }: Props) {
  const { client } = useFleet();
  const [chosen, setChosen] = useState<Voice>("ctos");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const voice: Voice = !hasAnnouncer ? "device" : !hasDeviceVoice ? "ctos" : chosen;
  const isMuted = voice !== "device" && sounds !== undefined && sounds !== "all";

  const report = (error: unknown) => setProblem(error instanceof Error ? error.message : String(error));

  const say = (event: FormEvent) => {
    event.preventDefault();
    setProblem(null);
    const sent = voice === "device"
      ? onOrder({ action: "speak", params: { text } })
      : client.announceText(deviceId, text, voice === "monika" ? voice : undefined);
    sent.catch(report);
  };

  const preview = (previewed: keyof typeof SAMPLES) => {
    setProblem(null);
    setIsLoadingPreview(true);
    const context = new AudioContext();
    client.previewSpeech(text.trim() || SAMPLES[previewed], previewed === "monika" ? previewed : undefined)
      .then((speech) => playSpeech(context, speech))
      .catch((error: unknown) => {
        void context.close();
        report(error);
      })
      .finally(() => setIsLoadingPreview(false));
  };

  return (
    <form className="space-y-3" onSubmit={say}>
      <MonoLabel brackets>Say something</MonoLabel>
      <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
        <div className="space-y-1.5">
          <Label htmlFor="speech-voice">Voice</Label>
          <Select value={voice} onValueChange={(value) => setChosen(value as Voice)}>
            <SelectTrigger id="speech-voice" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {hasAnnouncer && <SelectItem value="ctos">ctOS announcer</SelectItem>}
              {hasAnnouncer && <SelectItem value="monika">Monika (French)</SelectItem>}
              {hasDeviceVoice && <SelectItem value="device">Built-in voice of the device</SelectItem>}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="speech-text">Text</Label>
          <Input id="speech-text" value={text} maxLength={MAX_TEXT_LENGTH} onChange={(event) => setText(event.target.value)} />
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={!isEnabled || !text.trim()}><MessageSquare /> Say</Button>
        {voice !== "device" && (
          <Button type="button" variant="outline" disabled={isLoadingPreview} onClick={() => preview(voice)}>
            <Volume2 /> Preview here
          </Button>
        )}
      </div>
      {isMuted && <p className="text-sm text-destructive">Announcements are muted on this device, see the Robot sounds order.</p>}
      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}
    </form>
  );
}
