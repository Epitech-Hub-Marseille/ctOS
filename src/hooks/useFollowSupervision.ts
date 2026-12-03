import type { CommandRecord, CommandRequest } from "@ctos/contract";
import { useCallback, useEffect, useRef, useState } from "react";
import { followStateOf, isRunOver, orderOf, type Run } from "@/lib/follow";

/** The robot ends a run after two seconds without hearing from the console. */
const KEEP_EVERY_MS = 500;

interface Options {
  readings: Record<string, number | string>;
  history: CommandRecord[];
  onStart: (params: { personId: string; session: string }) => void;
  onDirect: (command: CommandRequest) => void;
  releases: number;
}

/**
 * Starts a follow run and tells the robot twice a second that the operator is still there. It stops
 * saying so when this page is hidden or left, which makes the robot stop.
 */
export function useFollowSupervision({ readings, history, onStart, onDirect, releases }: Options) {
  const [run, setRun] = useState<Run | null>(null);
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
    if (isRunOver(run, state, order, Date.now())) setRun(null);
    else if (state.isActive && !run.wasSeen) setRun({ ...run, wasSeen: true });
  }, [run, state, order]);

  // Releasing control ends the run on the robot. Nothing more is sent, that would take control again.
  useEffect(() => setRun(null), [releases]);

  // Leaving the page ends the run at once, without waiting for the robot to notice the silence.
  const running = useRef<string | undefined>(undefined);
  running.current = session;
  useEffect(() => () => {
    if (running.current) send("off", running.current);
  }, [send]);

  const start = (personId: string) => {
    const next = { session: crypto.randomUUID(), startedAt: Date.now(), wasSeen: false };
    setRun(next);
    onStart({ personId, session: next.session });
  };
  const stop = () => {
    send("off", session ?? "");
    setRun(null);
  };

  return { state, isSupervising: run !== null, order, start, stop };
}
