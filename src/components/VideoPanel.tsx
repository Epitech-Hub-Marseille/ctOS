import { Camera, CameraOff, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FaceBoxes } from "./FaceBoxes";
import { MonoLabel } from "./MonoLabel";
import type { VideoSpec } from "@ctos/contract";
import { createPcmPlayer } from "@/lib/audioDevices";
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
  isWatching: boolean;
  onWatchingChange: (isWatching: boolean) => void;
  /** Told when the picture appears and when it goes away. */
  onLiveChange: (isLive: boolean) => void;
  /** True while the robot returns to its base and keeps the camera to itself. */
  isPaused?: boolean;
  /** True when the device sends the sound of its microphone with the picture. */
  hasMicrophone?: boolean;
  /** True while the operator talks: playing the room then would only echo. */
  isSoundHeld?: boolean;
  /** Lets the picture take the height of its container instead of a fixed maximum. */
  isLarge?: boolean;
  /** Large text shown briefly over the picture, such as the zoom while it changes. */
  indicator?: string;
  /** Controls of the picture itself, only offered while watching. */
  children?: ReactNode;
}

/**
 * Live camera view. Watching starts when the panel is switched on and stops when it is switched off
 * or left, so the robot only streams while somebody looks. Pictures are drawn straight to the image
 * or canvas element, going through React state at 30 a second would re-render the whole page.
 */
export function VideoPanel({ deviceId, video, isOnline, isWatching, onWatchingChange, onLiveChange, isPaused = false, hasMicrophone = false, isSoundHeld = false, isLarge = false, indicator, children }: Props) {
  const { codec, width, height } = video;
  const isSupported = canShow(codec);
  const { watchVideo, listenAudio } = useFleet();
  const [isMuted, setIsMuted] = useState(false);
  const [isHearing, setIsHearing] = useState(false);
  const isSilenced = useRef(false);
  isSilenced.current = isMuted || isSoundHeld;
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

  useEffect(() => {
    if (!isWatching || !hasMicrophone) return;
    const player = createPcmPlayer();
    let silenceTimer: number | undefined;
    const stop = listenAudio(deviceId, (piece) => {
      setIsHearing(true);
      window.clearTimeout(silenceTimer);
      silenceTimer = window.setTimeout(() => setIsHearing(false), RATE_WINDOW_MS);
      if (!isSilenced.current) player.play(piece);
    });
    return () => {
      stop();
      player.close();
      window.clearTimeout(silenceTimer);
      setIsHearing(false);
    };
  }, [isWatching, hasMicrophone, deviceId, listenAudio]);

  const status = !isSupported ? NO_DECODER_HINT
    : !isOnline ? "Device offline"
    : isPaused ? "Camera off until the robot is parked"
    : !isWatching ? "Camera off"
    : noFrameHint ? "No frames yet, see Activity" : "Waiting for the first frame";
  const isPictureShown = hasFrame && isWatching && !isPaused;
  // Taken out of the layout: in flow, the size of the video stretched the picture past the height
  // limit of its box and over the controls under it.
  const pictureClass = isPictureShown ? "absolute inset-0 size-full object-contain" : "hidden";

  useEffect(() => onLiveChange(isPictureShown), [isPictureShown, onLiveChange]);
  // Leaving the panel ends the watching, it does not resume by itself on the way back.
  useEffect(() => () => {
    onWatchingChange(false);
    onLiveChange(false);
  }, [deviceId, onWatchingChange, onLiveChange]);

  return (
    <div className="space-y-3">
      <div className="relative mx-auto grid w-full place-items-center border bg-black" style={{ aspectRatio: `${width} / ${height}`, maxHeight: isLarge ? "calc(100dvh - 11rem)" : 480 }}>
        {codec === "h264"
          ? <canvas ref={canvasRef} aria-label="Live camera" className={pictureClass} />
          : <img ref={imageRef} alt="Live camera" className={pictureClass} />}
        {isPictureShown && <FaceBoxes deviceId={deviceId} width={width} height={height} />}
        {!isPictureShown && (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
            <CameraOff className="size-8" />
            <MonoLabel>{status}</MonoLabel>
          </div>
        )}
        {indicator && (
          <output className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 px-4 py-1 font-mono text-3xl text-white">{indicator}</output>
        )}
        {isPictureShown && (
          <span className="absolute top-2 left-2 bg-black/70 px-2 py-0.5 font-mono text-[10px] tracking-widest text-success uppercase">
            Live · {rate.fps} fps · {rate.megabits.toFixed(1)} Mbit/s
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MonoLabel className="mr-auto">{width}×{height} · {codec === "h264" ? "H.264" : "JPEG"}</MonoLabel>
        {hasMicrophone && isWatching && (
          <Button size="sm" variant="secondary" aria-pressed={isMuted} onClick={() => setIsMuted((current) => !current)}>
            {isMuted ? <VolumeX /> : <Volume2 />} {isMuted ? "Sound muted" : isHearing ? "Hearing the room" : "No sound yet"}
          </Button>
        )}
        {isWatching && children}
        <Button size="sm" variant={isWatching ? "secondary" : "default"} disabled={!isOnline || !isSupported || isPaused} onClick={() => onWatchingChange(!isWatching)}>
          <Camera /> {isWatching ? "Stop camera" : "Start camera"}
        </Button>
      </div>
    </div>
  );
}
