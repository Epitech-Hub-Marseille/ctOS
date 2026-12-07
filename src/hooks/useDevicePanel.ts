import type { Capabilities, CommandRecord, CommandRequest, ParamValue } from "@ctos/contract";
import { useCallback, useEffect, useState } from "react";
import { useFleet } from "@/state/FleetProvider";

const EMPTY_COMMANDS: CommandRecord[] = [];

/** What the pages about one device need: the device, what it can do, its readings and how to command it. */
export function useDevicePanel(deviceId: string) {
  const { client, user, devices, telemetry, commands, sendCommand, sendDirect } = useFleet();
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [capabilityError, setCapabilityError] = useState<string | null>(null);
  const [seeded, setSeeded] = useState<CommandRecord[]>(EMPTY_COMMANDS);

  useEffect(() => {
    setCapabilities(null);
    client.getCapabilities(deviceId).then((result) => { setCapabilities(result); setCapabilityError(null); })
      .catch((error: unknown) => setCapabilityError(error instanceof Error ? error.message : String(error)));
    // History from before this session. Live updates in the fleet state take over once one arrives.
    client.listCommands(deviceId).then(setSeeded).catch(() => setSeeded(EMPTY_COMMANDS));
  }, [client, deviceId]);

  const device = devices.find((candidate) => candidate.id === deviceId);
  const samples = telemetry[deviceId] ?? [];

  const sendLive = useCallback((command: CommandRequest) => sendDirect(deviceId, command), [deviceId, sendDirect]);
  const sendOrder = (action: string, params: Record<string, ParamValue> = {}) => {
    sendCommand(deviceId, { action, params }).catch(() => undefined); // the failure is already in the activity log
  };

  return {
    device,
    user,
    capabilities,
    capabilityError,
    samples,
    readings: samples.at(-1)?.metrics ?? {},
    history: commands[deviceId] ?? seeded,
    isOnline: device !== undefined && device.status !== "offline",
    canControl: user.role !== "viewer",
    sendLive,
    sendOrder,
  };
}
