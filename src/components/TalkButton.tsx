import { Mic } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { canUseMicrophone, startMicrophone } from "@/lib/audioDevices";
import { MicrophoneHold } from "@/lib/microphoneHold";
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
  const send = useRef(sendSpeech);
  send.current = sendSpeech;
  const microphone = useMemo(() => new MicrophoneHold(() => startMicrophone((piece) => send.current(deviceId, piece))), [deviceId]);
  const isSupported = canUseMicrophone();

  const release = useCallback(() => {
    microphone.release();
    setIsTalking(false);
    onTalkingChange(false);
  }, [microphone, onTalkingChange]);

  const press = () => {
    setProblem(null);
    onTalkingChange(true);
    microphone.press()
      .then((isOpen) => {
        if (isOpen) setIsTalking(true);
      })
      .catch((error: unknown) => {
        release();
        setProblem(`Microphone unavailable: ${error instanceof Error ? error.message : String(error)}`);
      });
  };

  useEffect(() => release, [release]);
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
