import type { ClientMessage, ServerMessage } from "@ctos/contract";

export type SocketState = "connecting" | "open" | "closed";

const AUTH_REJECTED_CLOSE_CODE = 4401;
const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 15000;

/**
 * WebSocket wrapper that authenticates, re-subscribes and reconnects with
 * exponential backoff, so the UI never has to deal with a dropped link.
 */
export class DeviceSocket {
  private socket: WebSocket | null = null;
  private retryDelayMs = INITIAL_RETRY_DELAY_MS;
  private retryTimer: number | undefined;
  private subscribedIds: string[] = [];
  private stopped = false;
  /** True once the server answered auth.ok. Sending before that would get the link closed. */
  private authenticated = false;

  constructor(
    private readonly token: string,
    private readonly onMessage: (message: ServerMessage) => void,
    private readonly onStateChange: (state: SocketState) => void,
    /** Called when the server closes with 4401: the session is no longer valid, retrying would not help. */
    private readonly onAuthRejected: () => void,
  ) {}

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    window.clearTimeout(this.retryTimer);
    this.socket?.close();
  }

  subscribe(deviceIds: string[]): void {
    this.subscribedIds = deviceIds;
    if (this.isOpen()) this.send({ type: "subscribe", deviceIds });
  }

  /** Returns false when the link is down so the caller can fall back to REST. */
  send(message: ClientMessage): boolean {
    if (!this.isOpen()) return false;
    this.socket?.send(JSON.stringify(message));
    return true;
  }

  private isOpen(): boolean {
    return this.authenticated && this.socket?.readyState === WebSocket.OPEN;
  }

  private connect(): void {
    this.onStateChange("connecting");
    const scheme = window.location.protocol === "https:" ? "wss" : "ws";
    const url = `${scheme}://${window.location.host}/api/ws/v1`;
    const socket = new WebSocket(url);
    this.socket = socket;

    socket.onopen = () => {
      this.retryDelayMs = INITIAL_RETRY_DELAY_MS;
      socket.send(JSON.stringify({ type: "auth", token: this.token } satisfies ClientMessage));
    };
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data as string) as ServerMessage;
      if (message.type === "auth.ok") {
        this.authenticated = true;
        this.onStateChange("open");
        if (this.subscribedIds.length > 0) this.send({ type: "subscribe", deviceIds: this.subscribedIds });
      }
      this.onMessage(message);
    };
    socket.onclose = (event) => {
      this.authenticated = false;
      this.onStateChange("closed");
      if (event.code === AUTH_REJECTED_CLOSE_CODE) {
        this.stopped = true;
        this.onAuthRejected();
      }
      if (this.stopped) return;
      this.retryTimer = window.setTimeout(() => this.connect(), this.retryDelayMs);
      this.retryDelayMs = Math.min(this.retryDelayMs * 2, MAX_RETRY_DELAY_MS);
    };
  }
}
