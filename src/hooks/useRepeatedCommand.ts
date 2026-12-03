import type { CommandRequest } from "@ctos/contract";
import { useEffect, useRef } from "react";

const SEND_INTERVAL_MS = 100;

/**
 * Live control: while active, the current parameters are resent every 100 ms, and the stopped ones
 * are sent when it ends, including when the component leaves the page.
 */
export function useRepeatedCommand(
  isActive: boolean,
  action: string,
  params: object,
  stopped: object,
  onSend: (command: CommandRequest) => void,
): void {
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const stoppedRef = useRef(stopped);
  stoppedRef.current = stopped;

  useEffect(() => {
    if (!isActive) return;
    const send = (values: object) => onSend({ action, params: { ...values } as CommandRequest["params"] });
    send(paramsRef.current);
    const timer = window.setInterval(() => send(paramsRef.current), SEND_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      send(stoppedRef.current);
    };
  }, [isActive, action, onSend]);
}
