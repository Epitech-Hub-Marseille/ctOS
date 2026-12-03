import { Camera, CameraOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";
import type { VideoSpec } from "@ctos/contract";
import { canShow, h264View, jpegView } from "@/lib/videoView";
import { useFleet } from "@/state/FleetProvider";

const NO_FRAME_HINT_MS = 5000;
const RATE_WINDOW_MS = 1000;
const BITS_PER_BASE64_CHARACTER = 6;
const NO_DECODER_HINT = "This browser cannot decode the video here. Open the console over https or on localhost";

interface Props {
  deviceId: string;
  video: VideoSpec;
  isOnline: boolean;
  /** True while the robot returns to its base and keeps the camera to itself. */
  isPaused?: boolean;
}

/**
 * Live camera view. Watching starts when the panel is switched on and stops when it is switched off
 * or left, so the robot only streams while somebody looks. Pictures are drawn straight to the image
 * or canvas element, going through React state at 30 a second would re-render the whole page.
 */
export function VideoPanel({ deviceId, video, isOnline, isPaused = false }: Props) {
  const { codec, width, height } = video;
  const isSupported = canShow(codec);
  const { watchVideo } = useFleet();
  const [isWatching, setIsWatching] = useState(false);
  const [rate, setRate] = useState({ fps: 0, megabits: 0 });
  const [hasFrame, setHasFrame] = useState(false);
  const [noFrameHint, setNoFrameHint] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isWatching) return;
    let shown = 0;
    let characters = 0;
    setHasFrame(false);
    setNoFrameHint(false);

    const onShown = () => {
      shown++;
      setHasFrame(true);
    };
    const view = codec === "h264" ? h264View(canvasRef.current!, onShown) : jpegView(imageRef.current!, onShown);
    const stop = watchVideo(deviceId, (picture) => {
      characters += picture.data.length;
      view.show(picture);
    });
    const rateTimer = window.setInterval(() => {
      setRate({ fps: shown, megabits: (characters * BITS_PER_BASE64_CHARACTER) / 1_000_000 });
      shown = 0;
      characters = 0;
    }, RATE_WINDOW_MS);
    const hintTimer = window.setTimeout(() => setNoFrameHint(true), NO_FRAME_HINT_MS);
    return () => {
      stop();
      view.close();
      window.clearInterval(rateTimer);
      window.clearTimeout(hintTimer);
      setRate({ fps: 0, megabits: 0 });
    };
  }, [isWatching, deviceId, codec, watchVideo]);

  const status = !isSupported ? NO_DECODER_HINT
    : !isOnline ? "Device offline"
    : isPaused ? "Camera off until the robot is parked"
    : !isWatching ? "Camera off"
    : noFrameHint ? "No frames yet, see Activity" : "Waiting for the first frame";
  const isPictureShown = hasFrame && isWatching && !isPaused;
  const pictureClass = isPictureShown ? "size-full object-contain" : "hidden";

  return (
    <div className="space-y-3">
      <div className="relative grid place-items-center border bg-black" style={{ aspectRatio: `${width} / ${height}`, maxHeight: 480 }}>
        {codec === "h264"
          ? <canvas ref={canvasRef} aria-label="Live camera" className={pictureClass} />
          : <img ref={imageRef} alt="Live camera" className={pictureClass} />}
        {!isPictureShown && (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
            <CameraOff className="size-8" />
            <MonoLabel>{status}</MonoLabel>
          </div>
        )}
        {isPictureShown && (
          <span className="absolute top-2 left-2 bg-black/70 px-2 py-0.5 font-mono text-[10px] tracking-widest text-success uppercase">
            Live · {rate.fps} fps · {rate.megabits.toFixed(1)} Mbit/s
          </span>
        )}
      </div>
      <div className="flex items-center justify-between">
        <MonoLabel>{width}×{height} · {codec === "h264" ? "H.264" : "JPEG"}</MonoLabel>
        <Button size="sm" variant={isWatching ? "secondary" : "default"} disabled={!isOnline || !isSupported || isPaused} onClick={() => setIsWatching((current) => !current)}>
          <Camera /> {isWatching ? "Stop camera" : "Start camera"}
        </Button>
      </div>
    </div>
  );
}
