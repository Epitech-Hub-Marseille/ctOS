import type {
  ApiError,
  Capabilities,
  CommandRecord,
  CommandRequest,
  Device,
  ProtocolInfo,
} from "@ctos/contract";

/** Error thrown for any non-2xx answer, carrying the contract error code. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiError["code"] | "network",
    message: string,
  ) {
    super(message);
  }
}

export interface ConnectionSettings {
  baseUrl: string;
  token: string;
}

export class ApiClient {
  constructor(private readonly settings: ConnectionSettings) {}

  listDevices = () => this.request<Device[]>("/devices");
  listProtocols = () => this.request<ProtocolInfo[]>("/protocols");
  getCapabilities = (deviceId: string) => this.request<Capabilities>(`/devices/${deviceId}/capabilities`);
  listCommands = (deviceId: string) => this.request<CommandRecord[]>(`/devices/${deviceId}/commands`);
  sendCommand = (deviceId: string, command: CommandRequest) =>
    this.request<CommandRecord>(`/devices/${deviceId}/commands`, {
      method: "POST",
      body: JSON.stringify(command),
    });

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.settings.baseUrl}/api/v1${path}`, {
        ...init,
        headers: { authorization: `Bearer ${this.settings.token}`, "content-type": "application/json" },
      });
    } catch {
      throw new ApiRequestError(0, "network", `Cannot reach ${this.settings.baseUrl}. Check the URL and that the server is running.`);
    }
    if (!response.ok) {
      const error = (await response.json().catch(() => null)) as ApiError | null;
      throw new ApiRequestError(response.status, error?.code ?? "not_found", error?.message ?? response.statusText);
    }
    return (await response.json()) as T;
  }
}
