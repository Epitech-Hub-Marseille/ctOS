import type { Device } from "@ctos/contract";
import { defaultFilter } from "cmdk";

/**
 * The devices matching the query, closest first. Uses the scoring of the command menu, but the ordering is
 * done here: left to the menu, a better match listed later did not move to the top.
 */
export function rankDevices(devices: Device[], query: string): Device[] {
  const search = query.trim();
  if (!search) return devices;
  return devices
    .map((device) => ({ device, score: defaultFilter!(`${device.name} ${device.id}`, search, [device.model]) }))
    .filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score)
    .map(({ device }) => device);
}
