import type {
  Alert,
  CommandRecord,
  CommandRequest,
  Device,
  ServerMessage,
  TelemetrySample,
} from "@ctos/contract";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiClient, ApiRequestError, type Session } from "../api/client";
import { DeviceSocket, type SocketState } from "../api/socket";
import { appendSample } from "../lib/telemetry";
import type { VideoPicture } from "@/lib/videoView";
import type { EnrolmentResult } from "@/lib/enrolment";

const MAX_ACTIVITY_ENTRIES = 100;
const MAX_ALERTS = 200;
const DEVICE_REFRESH_MS = 10000;

export interface ActivityEntry {
  id: string;
  at: string;
  level: "info" | "error";
  text: string;
}

/** Who the server recognised in the last picture of a device. */
export interface SeenPeople {
  personIds: string[];
  unknown: number;
  /** Where they are in the video, only when the pictures looked at come from it. */
  faces?: { box: [number, number, number, number]; personId?: string }[];
  receivedAt: number;
}

interface FleetContextValue {
  client: ApiClient;
  user: Session["user"];
  socketState: SocketState;
  devices: Device[];
  telemetry: Record<string, TelemetrySample[]>;
  commands: Record<string, CommandRecord[]>;
  activity: ActivityEntry[];
  loadError: string | null;
  /** Newest first. */
  alerts: Alert[];
  /** Counts the changes of the organisation and infrastructure announced by the server. */
  znosRevision: number;
  /** By device id. */
  seen: Record<string, SeenPeople>;
  /** The last answer of a robot to each enrolment request, by person id. */
  enrolments: Record<string, EnrolmentResult>;
  /** Sends over the WebSocket when it is up, REST otherwise. Rejects with a readable message. */
  sendCommand: (deviceId: string, command: CommandRequest) => Promise<void>;
  /** Fire and forget live control: dropped silently when the socket is down. */
  sendDirect: (deviceId: string, command: CommandRequest) => void;
  /**
   * Asks the server to stream a device's camera and calls onFrame with each picture.
   * Returns a function that stops watching. Pictures bypass React state, they arrive up to 30 times a second.
   */
  watchVideo: (deviceId: string, onFrame: (picture: VideoPicture) => void) => () => void;
  /** Calls onPiece with the sound of a device while its camera is watched. Returns a function to stop. */
  listenAudio: (deviceId: string, onPiece: (base64: string) => void) => () => void;
  /** Plays a piece of the operator's speech on the device. Dropped when the socket is down. */
  sendSpeech: (deviceId: string, base64: string) => void;
  disconnect: () => void;
}

const FleetContext = createContext<FleetContextValue | null>(null);

export function useFleet(): FleetContextValue {
  const value = useContext(FleetContext);
  if (!value) throw new Error("useFleet must be used inside <FleetProvider>");
  return value;
}

interface Props {
  session: Session;
  onDisconnect: () => void;
  children: ReactNode;
}

export function FleetProvider({ session, onDisconnect, children }: Props) {
  const client = useMemo(() => new ApiClient(session.token, onDisconnect), [session.token, onDisconnect]);
  const socketRef = useRef<DeviceSocket | null>(null);
  const [socketState, setSocketState] = useState<SocketState>("closed");
  const [devices, setDevices] = useState<Device[]>([]);
  const [telemetry, setTelemetry] = useState<Record<string, TelemetrySample[]>>({});
  const [commands, setCommands] = useState<Record<string, CommandRecord[]>>({});
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [seen, setSeen] = useState<Record<string, SeenPeople>>({});
  const [znosRevision, setZnosRevision] = useState(0);
  const [enrolments, setEnrolments] = useState<Record<string, EnrolmentResult>>({});
  const videoListeners = useRef(new Map<string, Set<(picture: VideoPicture) => void>>());
  const audioListeners = useRef(new Map<string, Set<(base64: string) => void>>());

  const log = useCallback((level: ActivityEntry["level"], text: string) => {
    const entry = { id: crypto.randomUUID(), at: new Date().toISOString(), level, text };
    setActivity((previous) => [entry, ...previous].slice(0, MAX_ACTIVITY_ENTRIES));
  }, []);

  const handleMessage = useCallback(
    (message: ServerMessage) => {
      switch (message.type) {
        case "device.status":
          setDevices((previous) => previous.map((d) => (d.id === message.device.id ? message.device : d)));
          break;
        case "telemetry":
          setTelemetry((previous) => ({
            ...previous,
            [message.sample.deviceId]: appendSample(previous[message.sample.deviceId] ?? [], message.sample),
          }));
          setDevices((previous) =>
            previous.map((d) =>
              d.id === message.sample.deviceId
                ? { ...d, batteryPercent: message.sample.batteryPercent, lastSeen: message.sample.at }
                : d,
            ),
          );
          break;
        case "command.update": {
          const record = message.command;
          setCommands((previous) => {
            const list = previous[record.deviceId] ?? [];
            const exists = list.some((c) => c.id === record.id);
            const next = exists ? list.map((c) => (c.id === record.id ? record : c)) : [record, ...list];
            return { ...previous, [record.deviceId]: next.slice(0, 50) };
          });
          const outcome = record.message ? `${record.status}, ${record.message}` : record.status;
          log("info", `${record.deviceId} ${record.action}: ${outcome}`);
          break;
        }
        case "video.frame":
          videoListeners.current.get(message.deviceId)?.forEach((listener) => listener(message));
          break;
        case "audio.frame":
          audioListeners.current.get(message.deviceId)?.forEach((listener) => listener(message.data));
          break;
        case "alert":
          setAlerts((previous) => [message.alert, ...previous].slice(0, MAX_ALERTS));
          break;
        case "znos.changed":
          setZnosRevision((count) => count + 1);
          break;
        case "people.seen":
          setSeen((previous) => ({ ...previous, [message.deviceId]: { personIds: message.personIds, unknown: message.unknown, faces: message.faces, receivedAt: Date.now() } }));
          break;
        case "people.update": {
          const result = { outcome: message.outcome, message: message.message, receivedAt: Date.now() };
          setEnrolments((previous) => ({ ...previous, [message.personId]: result }));
          const reason = message.message ? `, ${message.message}` : "";
          log(message.outcome === "failed" ? "error" : "info", `${message.deviceId} enrolment: ${message.outcome}${reason}`);
          break;
        }
        case "error":
          log("error", message.error.message);
          break;
      }
    },
    [log],
  );

  useEffect(() => {
    const socket = new DeviceSocket(session.token, handleMessage, setSocketState, onDisconnect);
    socketRef.current = socket;
    socket.start();
    return () => socket.stop();
  }, [session.token, handleMessage, onDisconnect]);

  useEffect(() => {
    const refresh = () =>
      client
        .listDevices()
        .then((list) => {
          setDevices(list);
          setLoadError(null);
          socketRef.current?.subscribe(list.map((d) => d.id));
        })
        .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : String(error)));
    refresh();
    const timer = window.setInterval(refresh, DEVICE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [client]);

  const sendCommand = useCallback(
    async (deviceId: string, command: CommandRequest) => {
      const requestId = crypto.randomUUID();
      const sentOverSocket = socketRef.current?.send({ type: "command", requestId, deviceId, command });
      if (sentOverSocket) return;
      try {
        const record = await client.sendCommand(deviceId, command);
        handleMessage({ type: "command.update", command: record });
      } catch (error) {
        const text = error instanceof ApiRequestError ? error.message : "Command failed";
        log("error", text);
        throw error;
      }
    },
    [client, handleMessage, log],
  );

  // Loaded again after a reconnect, so nothing that happened in between is missing.
  useEffect(() => {
    client.listAlerts().then(setAlerts).catch(() => undefined); // the live ones still arrive
  }, [client, socketState]);

  // After a reconnect the server has forgotten who was watching: ask again.
  useEffect(() => {
    if (socketState !== "open") return;
    for (const deviceId of videoListeners.current.keys()) socketRef.current?.send({ type: "video.watch", deviceId });
  }, [socketState]);

  const watchVideo = useCallback((deviceId: string, onFrame: (picture: VideoPicture) => void) => {
    const listeners = videoListeners.current.get(deviceId) ?? new Set();
    const isFirst = listeners.size === 0;
    listeners.add(onFrame);
    videoListeners.current.set(deviceId, listeners);
    if (isFirst) socketRef.current?.send({ type: "video.watch", deviceId });
    return () => {
      listeners.delete(onFrame);
      if (listeners.size > 0) return;
      videoListeners.current.delete(deviceId);
      socketRef.current?.send({ type: "video.unwatch", deviceId });
    };
  }, []);

  const listenAudio = useCallback((deviceId: string, onPiece: (base64: string) => void) => {
    const listeners = audioListeners.current.get(deviceId) ?? new Set();
    listeners.add(onPiece);
    audioListeners.current.set(deviceId, listeners);
    return () => void listeners.delete(onPiece);
  }, []);

  const sendSpeech = useCallback((deviceId: string, data: string) => {
    socketRef.current?.send({ type: "audio.talk", deviceId, data });
  }, []);

  const sendDirect = useCallback((deviceId: string, command: CommandRequest) => {
    socketRef.current?.send({ type: "command", requestId: crypto.randomUUID(), deviceId, command });
  }, []);

  const value: FleetContextValue = {
    client, user: session.user, socketState, devices, telemetry, commands, activity, loadError, alerts, seen, znosRevision, enrolments, sendCommand, sendDirect,
    watchVideo, listenAudio, sendSpeech, disconnect: onDisconnect,
  };
  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>;
}
