import type { ScreenSpec } from "@ctos/contract";
import { ImageUp, ImageOff } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { prepareScreenImage, toDataUrl } from "@/lib/screenImage";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

interface Props {
  deviceId: string;
  screen: ScreenSpec;
  isEnabled: boolean;
}

export function ScreenImagePanel({ deviceId, screen, isEnabled }: Props) {
  const { client } = useFleet();
  const [picture, setPicture] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isSending, setIsSending] = useState(false);

  const report = (error: unknown) => setMessage({ text: error instanceof Error ? error.message : String(error), isError: true });

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessage(null);
    prepareScreenImage(file, screen).then(setPicture).catch((error: unknown) => { setPicture(null); report(error); });
  };

  const run = (send: () => Promise<unknown>, done: string) => {
    setIsSending(true);
    send().then(() => setMessage({ text: done, isError: false })).catch(report).finally(() => setIsSending(false));
  };

  return (
    <div className="space-y-3">
      <MonoLabel brackets>Picture on the robot screen</MonoLabel>
      <Input type="file" accept="image/*" aria-label="Picture to show" disabled={!isEnabled} onChange={choose} />
      {picture && <img src={toDataUrl(picture)} alt="Picture to show on the robot" className="max-h-48 border" />}
      <div className="flex gap-2">
        <Button type="button" disabled={!isEnabled || !picture || isSending}
          onClick={() => run(() => client.showScreenImage(deviceId, picture!), "Sent to the robot")}>
          <ImageUp /> Show on robot
        </Button>
        <Button type="button" variant="secondary" disabled={!isEnabled || isSending}
          onClick={() => run(() => client.clearScreenImage(deviceId), "Removed from the robot")}>
          <ImageOff /> Remove
        </Button>
      </div>
      {message && <p className={message.isError ? "text-sm text-destructive" : "text-sm"} role="status">{message.text}</p>}
      <p className="text-xs text-muted-foreground">{screen.maxAnimationBytes ? `Animated GIFs up to ${Math.floor(screen.maxAnimationBytes / 1024)} KB play on this robot. ` : ""}Sending takes control. The picture stays for up to 10 minutes while you stay in control, and the person at the robot can switch between it and the log.</p>
    </div>
  );
}
