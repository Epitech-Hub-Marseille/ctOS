import type { Asset, AssetKind, DeviceStatus, LinkMedium, SiteInfrastructure } from "@ctos/contract";

export const DEFAULT_RACK_UNITS = 42;

export const ASSET_KINDS: Record<AssetKind, { label: string; color: string }> = {
  rack: { label: "Server rack", color: "#9b9b9b" },
  server: { label: "Server", color: "#7f9bff" },
  switch: { label: "Switch", color: "#3ddc97" },
  router: { label: "Router", color: "#ffb020" },
  firewall: { label: "Firewall", color: "#ff5a3c" },
  access_point: { label: "Access point", color: "#5ad1ff" },
  patch_panel: { label: "Patch panel", color: "#c9c9c9" },
  ups: { label: "UPS", color: "#e0d04a" },
  workstation: { label: "Workstation", color: "#b8a6ff" },
  camera: { label: "Camera", color: "#ff7ab6" },
  door: { label: "Door", color: "#d99a6c" },
  robot: { label: "Robot", color: "#a24bff" },
  other: { label: "Other", color: "#808080" },
};

export const MEDIA: Record<LinkMedium, { label: string; color: string; width: number; dash?: string }> = {
  copper: { label: "Copper", color: "#7f9bff", width: 2 },
  fiber: { label: "Fiber", color: "#a24bff", width: 4 },
  dac: { label: "DAC", color: "#3ddc97", width: 4 },
  wireless: { label: "Wireless", color: "#5ad1ff", width: 2, dash: "8 6" },
  console: { label: "Console", color: "#ffb020", width: 2, dash: "3 5" },
  proprietary: { label: "Proprietary", color: "#ff5a3c", width: 3, dash: "14 4 3 4" },
};

export const STATUS_COLORS: Record<DeviceStatus, string> = { online: "#3ddc97", degraded: "#ffb020", offline: "#ff5a5f" };

export const newId = (prefix: string): string => `${prefix}-${crypto.randomUUID().slice(0, 12)}`;

export const addAsset = (doc: SiteInfrastructure, asset: Asset): SiteInfrastructure => ({ ...doc, assets: [...doc.assets, asset] });

export const updateAsset = (doc: SiteInfrastructure, id: string, patch: Partial<Asset>): SiteInfrastructure => ({
  ...doc,
  assets: doc.assets.map((asset) => (asset.id === id ? { ...asset, ...patch } : asset)),
});

/** Takes its connections with it. What was mounted in a removed rack stays, unmounted. */
export function removeAsset(doc: SiteInfrastructure, id: string): SiteInfrastructure {
  return {
    ...doc,
    assets: doc.assets
      .filter((asset) => asset.id !== id)
      .map((asset) => (asset.rackId === id ? { ...asset, rackId: undefined, unit: undefined } : asset)),
    links: doc.links.filter((link) => link.from !== id && link.to !== id),
  };
}

/** The lowest unit with room for something of this height, or null when the rack is full. */
export function firstFreeUnit(assets: Asset[], rack: Asset, height: number): number | null {
  const mounted = assets.filter((asset) => asset.rackId === rack.id && asset.unit !== undefined);
  for (let unit = 1; unit + height - 1 <= (rack.units ?? DEFAULT_RACK_UNITS); unit++) {
    const isFree = mounted.every((asset) => asset.unit! > unit + height - 1 || asset.unit! + (asset.units ?? 1) - 1 < unit);
    if (isFree) return unit;
  }
  return null;
}
