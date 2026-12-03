import type { CommandRecord, CommandRequest } from "@ctos/contract";
import { useCallback, useEffect, useRef, useState } from "react";
import { CAMERA_WAIT_MS, followStateOf, isRunOver, orderOf, refusalOf, type Run } from "@/lib/follow";

/** The robot ends a run after two seconds without hearing from the console. */
const KEEP_EVERY_MS = 500;

interface Options {
  readings: Record<string, number | string>;
  history: CommandRecord[];
  onStart: (params: { personId: string; session: string }) => void;
  onDirect: (command: CommandRequest) => void;
  releases: number;
  /** True while this page shows the picture of the robot's camera. */
  isCameraLive: boolean;
  onStartCamera: () => void;
}

/**
 * Starts a follow run and tells the robot twice a second that the operator is still there. It stops
 * saying so when this page is hidden or left, which makes the robot stop. The robot only follows
 * while somebody watches, so the camera is started first and the order waits for its picture.
 */
export function useFollowSupervision({ readings, history, onStart, onDirect, releases, isCameraLive, onStartCamera }: Options) {
  const [run, setRun] = useState<Run | null>(null);
  /** Who to follow once the camera shows a picture. */
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  // Kept apart from the run: a refused run is over at once, its reason has to stay readable.
  const [refusal, setRefusal] = useState<string>();
  const state = followStateOf(readings);
  const order = run ? orderOf(run, history) : undefined;
  const direct = useRef(onDirect);
  direct.current = onDirect;
  const session = run?.session;

  const send = useCallback((mode: "keep" | "off", of: string) => direct.current({ action: "follow", params: { mode, session: of } }), []);

  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) send("keep", session);
    }, KEEP_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [session, send]);

  useEffect(() => {
    if (!run) return;
    if (isRunOver(run, state, order, Date.now())) {
      setRefusal(refusalOf(order));
      setRun(null);
    } else if (state.isActive && !run.wasSeen) setRun({ ...run, wasSeen: true });
  }, [run, state, order]);

  // Releasing control ends the run on the robot. Nothing more is sent, that would take control again.
  useEffect(() => {
    setRun(null);
    setWaitingFor(null);
  }, [releases]);

  // Leaving the page ends the run at once, without waiting for the robot to notice the silence.
  const running = useRef<string | undefined>(undefined);
  running.current = session;
  useEffect(() => () => {
    if (running.current) send("off", running.current);
  }, [send]);

  const begin = (personId: string) => {
    const next = { session: crypto.randomUUID(), startedAt: Date.now(), wasSeen: false };
    setRun(next);
    onStart({ personId, session: next.session });
  };

  useEffect(() => {
    if (!waitingFor || !isCameraLive) return;
    setWaitingFor(null);
    begin(waitingFor);
  }, [waitingFor, isCameraLive]);

  useEffect(() => {
    if (!waitingFor) return;
    const timer = window.setTimeout(() => {
      setWaitingFor(null);
      setRefusal("The camera showed no picture, so the robot was not asked to follow");
    }, CAMERA_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [waitingFor]);

  const start = (personId: string) => {
    setRefusal(undefined);
    if (isCameraLive) return begin(personId);
    onStartCamera();
    setWaitingFor(personId);
  };
  const stop = () => {
    setWaitingFor(null);
    send("off", session ?? "");
    setRun(null);
  };

  return { state, isSupervising: run !== null, isWaitingForCamera: waitingFor !== null, refusal, start, stop };
}
