import { Mic } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { canUseMicrophone, startMicrophone } from "@/lib/audioDevices";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";

interface Props {
  deviceId: string;
  isEnabled: boolean;
  /** Lets the page silence what it plays while the operator speaks, which would otherwise echo. */
  onTalkingChange: (isTalking: boolean) => void;
}

/** Push to talk: the microphone of the operator is open only while the button is held. */
export function TalkButton({ deviceId, isEnabled, onTalkingChange }: Props) {
  const { sendSpeech } = useFleet();
  const [isTalking, setIsTalking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isHeld = useRef(false);
  const closeMicrophone = useRef<(() => void) | null>(null);
  const isSupported = canUseMicrophone();

  const release = useCallback(() => {
    isHeld.current = false;
    closeMicrophone.current?.();
    closeMicrophone.current = null;
    setIsTalking(false);
    onTalkingChange(false);
  }, [onTalkingChange]);

  const press = () => {
    if (isHeld.current) return;
    isHeld.current = true;
    setProblem(null);
    onTalkingChange(true);
    startMicrophone((piece) => sendSpeech(deviceId, piece))
      .then((close) => {
        // Released while the browser was still asking for permission.
        if (!isHeld.current) return close();
        closeMicrophone.current = close;
        setIsTalking(true);
      })
      .catch((error: unknown) => {
        release();
        setProblem(`Microphone unavailable: ${error instanceof Error ? error.message : String(error)}`);
      });
  };

  useEffect(() => release, [release, deviceId]);
  useEffect(() => {
    if (!isEnabled) release();
  }, [isEnabled, release]);

  const onKey = (event: KeyboardEvent, action: () => void) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    action();
  };

  return (
    <div className="space-y-1">
      <Button type="button" variant="secondary" disabled={!isEnabled || !isSupported} aria-pressed={isTalking}
        className={cn("touch-none select-none", isTalking && "bg-destructive text-white hover:bg-destructive")}
        onPointerDown={press} onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
        onKeyDown={(event) => onKey(event, press)} onKeyUp={(event) => onKey(event, release)} onBlur={release}>
        <Mic /> {isTalking ? "Talking, release to stop" : "Hold to talk"}
      </Button>
      {!isSupported && <p className="text-xs text-muted-foreground">Talking needs the console opened over https or on localhost.</p>}
      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}
    </div>
  );
}
