import type { VideoSpec } from "@ctos/contract";
import { H264Stream, bytesFromBase64 } from "./h264";

export interface VideoPicture {
  data: string;
  /** Only present on H.264 pictures. */
  key?: boolean;
}

export interface VideoView {
  show: (picture: VideoPicture) => void;
  close: () => void;
}

export function canShow(codec: VideoSpec["codec"]): boolean {
  // WebCodecs only exists in a secure context: https or localhost.
  return codec === "jpeg" || "VideoDecoder" in window;
}

/** The server only forwards data that starts like a JPEG, and the browser checks it again here. */
export function jpegView(image: HTMLImageElement, onShown: () => void): VideoView {
  return {
    show: (picture) => {
      image.src = `data:image/jpeg;base64,${picture.data}`;
      onShown();
    },
    close: () => undefined,
  };
}

export function h264View(canvas: HTMLCanvasElement, onShown: () => void): VideoView {
  const context = canvas.getContext("2d");
  const draw = (frame: VideoFrame) => {
    if (canvas.width !== frame.displayWidth) canvas.width = frame.displayWidth;
    if (canvas.height !== frame.displayHeight) canvas.height = frame.displayHeight;
    context?.drawImage(frame, 0, 0);
    frame.close(); // frames hold decoder memory until closed
    onShown();
  };
  const stream = new H264Stream({
    createChunk: (init) => new EncodedVideoChunk(init),
    createDecoder: () => new VideoDecoder({ output: draw, error: (error) => console.warn("video decoder:", error.message) }),
  });
  return {
    show: (picture) => stream.push(bytesFromBase64(picture.data), picture.key === true),
    close: () => stream.close(),
  };
}
