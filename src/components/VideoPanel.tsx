import { Camera, CameraOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";
import { useFleet } from "@/state/FleetProvider";

const NO_FRAME_HINT_MS = 5000;
const FPS_WINDOW_MS = 1000;

interface Props {
  deviceId: string;
  width: number;
  height: number;
  isOnline: boolean;
}

/**
 * Live camera view. Watching starts when the panel is switched on and stops when it is switched off
 * or left, so the robot only streams while somebody looks. Frames are written straight to the image
 * element, going through React state at 10 frames a second would re-render the whole page.
 */
export function VideoPanel({ deviceId, width, height, isOnline }: Props) {
  const { watchVideo } = useFleet();
  const [isWatching, setIsWatching] = useState(false);
  const [fps, setFps] = useState(0);
  const [hasFrame, setHasFrame] = useState(false);
  const [noFrameHint, setNoFrameHint] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!isWatching) return;
    let framesInWindow = 0;
    setHasFrame(false);
    setNoFrameHint(false);

    const stop = watchVideo(deviceId, (jpegBase64) => {
      // The server only forwards data that starts like a JPEG, and the browser checks it again here.
      if (imageRef.current) imageRef.current.src = `data:image/jpeg;base64,${jpegBase64}`;
      framesInWindow++;
      setHasFrame(true);
    });
    const fpsTimer = window.setInterval(() => { setFps(framesInWindow); framesInWindow = 0; }, FPS_WINDOW_MS);
    const hintTimer = window.setTimeout(() => setNoFrameHint(true), NO_FRAME_HINT_MS);
    return () => { stop(); window.clearInterval(fpsTimer); window.clearTimeout(hintTimer); setFps(0); };
  }, [isWatching, deviceId, watchVideo]);

  return (
    <div className="space-y-3">
      <div className="relative grid place-items-center border bg-black" style={{ aspectRatio: `${width} / ${height}`, maxHeight: 480 }}>
        <img ref={imageRef} alt="Live camera" className={hasFrame ? "size-full object-contain [image-rendering:auto]" : "hidden"} />
        {!hasFrame && (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
            <CameraOff className="size-8" />
            <MonoLabel>{!isOnline ? "Device offline" : isWatching ? (noFrameHint ? "No frames yet, see Activity" : "Waiting for the first frame") : "Camera off"}</MonoLabel>
          </div>
        )}
        {hasFrame && <span className="absolute top-2 left-2 bg-black/70 px-2 py-0.5 font-mono text-[10px] tracking-widest text-success uppercase">Live · {fps} fps</span>}
      </div>
      <div className="flex items-center justify-between">
        <MonoLabel>{width}×{height} · JPEG</MonoLabel>
        <Button size="sm" variant={isWatching ? "secondary" : "default"} disabled={!isOnline} onClick={() => setIsWatching((current) => !current)}>
          <Camera /> {isWatching ? "Stop camera" : "Start camera"}
        </Button>
      </div>
    </div>
  );
}
