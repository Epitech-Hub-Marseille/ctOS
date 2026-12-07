import type { Asset, AssetKind, AssetLink, LinkMedium, Port, PortType } from "@ctos/contract";
import { newId } from "./infrastructure";

/** Label, designation as a Cisco device would number it, and the usual cable. */
export const PORT_TYPES: Record<PortType, { label: string; prefix: string; medium: LinkMedium }> = {
  console: { label: "Console", prefix: "Console", medium: "console" },
  ethernet: { label: "Ethernet (10M)", prefix: "Ethernet0/", medium: "copper" },
  fast_ethernet: { label: "Fast Ethernet", prefix: "FastEthernet0/", medium: "copper" },
  gbe: { label: "GbE", prefix: "GigabitEthernet0/", medium: "copper" },
  gbe_2_5: { label: "2.5GbE", prefix: "TwoPointFiveGigabitEthernet0/", medium: "copper" },
  gbe_5: { label: "5GbE", prefix: "FiveGigabitEthernet0/", medium: "copper" },
  gbe_10: { label: "10GbE", prefix: "TenGigabitEthernet0/", medium: "copper" },
  sfp: { label: "SFP", prefix: "SFP0/", medium: "fiber" },
  sfp_plus: { label: "SFP+", prefix: "TenGigabitEthernet1/", medium: "fiber" },
  sfp28: { label: "SFP28", prefix: "TwentyFiveGigE1/", medium: "fiber" },
  qsfp_plus: { label: "QSFP+", prefix: "FortyGigabitEthernet1/", medium: "fiber" },
  qsfp28: { label: "QSFP28", prefix: "HundredGigE1/", medium: "fiber" },
  usb: { label: "USB", prefix: "USB", medium: "console" },
  proprietary: { label: "Proprietary", prefix: "Port", medium: "proprietary" },
};

export const MAX_PORTS = 128;

/** A run of numbered ports, "GigabitEthernet0/1" to "GigabitEthernet0/24". */
export function makePorts(type: PortType, count: number, prefix = PORT_TYPES[type].prefix, start = 1, role?: string): Port[] {
  return Array.from({ length: Math.max(0, Math.min(MAX_PORTS, count)) }, (_, index) => ({
    id: newId("port"),
    name: `${prefix}${start + index}`,
    type,
    ...(role ? { role } : {}),
  }));
}

/** The number after the highest one already used with this prefix. */
export function nextNumber(ports: Port[], prefix: string): number {
  const used = ports.filter((port) => port.name.startsWith(prefix)).map((port) => Number(port.name.slice(prefix.length))).filter(Number.isFinite);
  return used.length ? Math.max(...used) + 1 : 1;
}

export interface Prefab {
  name: string;
  sku: string;
  kind: AssetKind;
  units?: number;
  /** Runs of type, count and role, in port order. */
  ports: [PortType | "rj45", number, string][];
}

/** The fields a piece of equipment takes from a vendor model. Ports are numbered through, as printed on the case. */
export function fromPrefab(prefab: Prefab): Pick<Asset, "kind" | "model" | "units" | "ports"> {
  let number = 1;
  const ports = prefab.ports.flatMap(([type, count, role]) => {
    const run = makePorts(type as PortType, count, "Port ", number, role || undefined);
    number += count;
    return run;
  });
  return { kind: prefab.kind, model: prefab.name, ports, ...(prefab.units ? { units: prefab.units } : {}) };
}

/** Ports of a piece of equipment that no connection uses. */
export function freePorts(asset: Asset, links: AssetLink[]): Port[] {
  const used = new Set(links.flatMap((link) => [
    ...(link.from === asset.id && link.fromPort ? [link.fromPort] : []),
    ...(link.to === asset.id && link.toPort ? [link.toPort] : []),
  ]));
  return (asset.ports ?? []).filter((port) => !used.has(port.id));
}

/** Changing the ports of equipment must not leave connections pointing at ports that are gone. */
export function withoutMissingPorts(links: AssetLink[], asset: Asset): AssetLink[] {
  const ids = new Set((asset.ports ?? []).map((port) => port.id));
  const keep = (assetId: string, portId?: string) => (assetId === asset.id && portId && !ids.has(portId) ? undefined : portId);
  return links.map((link) => ({ ...link, fromPort: keep(link.from, link.fromPort), toPort: keep(link.to, link.toPort) }));
}
