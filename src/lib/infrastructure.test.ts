import type { Asset, SiteInfrastructure } from "@ctos/contract";
import { describe, expect, it } from "vitest";
import { firstFreeUnit, removeAsset } from "./infrastructure";

const rack: Asset = { id: "r", kind: "rack", name: "Rack", units: 6 };
const mounted = (id: string, unit: number, units: number): Asset => ({ id, kind: "server", name: id, rackId: "r", unit, units });
const doc: SiteInfrastructure = { siteId: "s", version: 0, assets: [rack, mounted("a", 1, 2), mounted("b", 4, 1)], links: [{ id: "l", from: "a", to: "b", medium: "copper" }], zones: [] };

describe("firstFreeUnit", () => {
  it("finds_the_lowest_gap_that_is_high_enough", () => {
    expect(firstFreeUnit(doc.assets, rack, 1)).toBe(3);
    expect(firstFreeUnit(doc.assets, rack, 2)).toBe(5);
  });
  it("says_when_the_rack_is_full", () => {
    expect(firstFreeUnit(doc.assets, rack, 3)).toBeNull();
  });
});

describe("removeAsset", () => {
  it("takes_its_connections_and_unmounts_what_a_rack_held", () => {
    expect(removeAsset(doc, "a").links).toEqual([]);
    expect(removeAsset(doc, "r").assets.every((asset) => asset.rackId === undefined)).toBe(true);
  });
});
