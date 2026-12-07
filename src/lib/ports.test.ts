import type { Asset } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import catalogue from "../data/unifi.json";
import { freePorts, fromPrefab, makePorts, nextNumber, withoutMissingPorts, type Prefab } from "./ports";

const prefab = (name: string) => (catalogue.prefabs as unknown as Prefab[]).find((entry) => entry.name === name)!;

describe("makePorts", () => {
  it("numbers_ports_the_way_a_switch_does_and_continues_after_the_last", () => {
    const ports = makePorts("gbe", 3);
    expect(ports.map((port) => port.name)).toEqual(["GigabitEthernet0/1", "GigabitEthernet0/2", "GigabitEthernet0/3"]);
    expect(nextNumber(ports, "GigabitEthernet0/")).toBe(4);
  });
});

describe("UniFi prefabs", () => {
  it("give_a_pro_24_switch_its_sockets_and_cages", () => {
    const { ports, units } = fromPrefab(prefab("Switch Pro 24 PoE"));
    expect(ports!.filter((port) => port.type === "gbe")).toHaveLength(24);
    expect(ports!.filter((port) => port.type === "sfp_plus").map((port) => port.name)).toEqual(["Port 25", "Port 26"]);
    expect(units).toBe(1);
  });
  it("mark_the_wan_ports_of_a_gateway", () => {
    expect(fromPrefab(prefab("Dream Machine Pro")).ports!.some((port) => port.role === "WAN")).toBe(true);
  });
});

describe("connections and ports", () => {
  const asset: Asset = { id: "a", kind: "switch", name: "A", ports: makePorts("gbe", 2) };
  const links = [{ id: "l", from: "a", to: "b", medium: "copper" as const, fromPort: asset.ports![0]!.id }];

  it("offers_only_ports_without_a_cable", () => {
    expect(freePorts(asset, links)).toEqual([asset.ports![1]]);
  });
  it("unhooks_a_connection_whose_port_was_removed", () => {
    expect(withoutMissingPorts(links, { ...asset, ports: [] })[0]!.fromPort).toBeUndefined();
  });
});
