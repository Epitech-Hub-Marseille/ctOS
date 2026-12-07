#!/usr/bin/env python3
"""Rebuilds src/data/unifi.json, the UniFi prefabs of the infrastructure editor.

    curl -o /tmp/unifi-public.json https://static.ui.com/fingerprint/ui/public.json
    python3 -I scripts/update-unifi-prefabs.py /tmp/unifi-public.json

The source is Ubiquiti's public device list. Only names, kinds, rack height and port layout are kept.
It gives port counts for network gear only, and not every multi-gigabit speed, so prefabs are a start
that can be edited in the console.
"""
import json
import re
import sys
from pathlib import Path

OUTPUT = Path(__file__).resolve().parent.parent / "src" / "data" / "unifi.json"

KINDS = {
    "switch": "switch", "access-point": "access_point", "bridge": "access_point", "console": "router", "gateway": "router",
    "router": "router", "camera": "camera", "nas": "server", "network-server-host": "server", "power-supply": "ups",
    "card-reader": "door", "intercom": "door", "access-hub": "door", "doorlock": "door",
}
# These have one network socket even though the list does not say so.
ONE_UPLINK = {"access-point", "camera", "phone", "viewer"}
SLOT_TYPES = {"standard": "rj45", "sfp": "sfp", "plus": "sfp_plus", "sfp28": "sfp28", "qsfp28": "qsfp28"}


def numbers(value, start):
    """The port numbers meant by a count (8), a list ([25, 26]) or a range ("29-32")."""
    if isinstance(value, int):
        return list(range(start, start + value))
    if isinstance(value, list):
        return [int(n) for n in value]
    match = re.fullmatch(r"(\d+)-(\d+)", str(value))
    return list(range(int(match[1]), int(match[2]) + 1)) if match else []


def copper_type(speed, has_cages):
    if speed == 100:
        return "fast_ethernet"
    if speed == 2500:
        return "gbe_2_5"
    # 10000 on a device with SFP+ cages describes the cages, not the sockets.
    return "gbe_10" if speed == 10000 and not has_cages else "gbe"


def ports_of(network, device_type):
    """Runs of [type, count, role] in port order."""
    layout = network.get("ports") or {}
    speed = network.get("ethernetMaxSpeedMegabitsPerSecond")
    copper = copper_type(speed, any(key in layout for key in ("sfp", "plus", "sfp28", "qsfp28")))
    slots = {}
    following = 1
    for key in ("standard", "sfp", "plus", "sfp28", "qsfp28"):
        if key in layout:
            for number in numbers(layout[key], following):
                slots[number] = copper if key == "standard" else SLOT_TYPES[key]
                following = number + 1
    if not slots:
        count = sum(1 for key in layout if re.fullmatch(r"eth\d+", key))
        slots = {n: copper for n in range(1, count + 1)}
    if not slots and device_type in ONE_UPLINK:
        return [[copper, 1, "Uplink"]]
    runs = []
    for number in sorted(slots):
        role = layout.get(f"eth{number - 1}")
        role = role if isinstance(role, str) and role.startswith("WAN") else ""
        if runs and runs[-1][0] == slots[number] and runs[-1][2] == role:
            runs[-1][1] += 1
        else:
            runs.append([slots[number], 1, role])
    return runs


def main(source):
    data = json.loads(Path(source).read_text())
    prefabs = {}
    for device in data["devices"]:
        if not (device.get("line") or {}).get("id", "").startswith("unifi"):
            continue
        network = (device.get("unifi") or {}).get("network") or {}
        name = device["product"]["name"]
        rack = next((re.match(r"RACK_(\d+)U", f) for f in network.get("formFactor", []) if f.startswith("RACK_")), None)
        prefabs[name] = {
            "name": name,
            "sku": device.get("sku", ""),
            "kind": KINDS.get(device.get("deviceType"), "other"),
            **({"units": int(rack[1])} if rack else {}),
            "ports": ports_of(network, device.get("deviceType")),
        }
    ordered = sorted(prefabs.values(), key=lambda p: p["name"].lower())
    OUTPUT.write_text(json.dumps({"sourceVersion": data.get("version"), "prefabs": ordered}, separators=(",", ":")) + "\n")
    print(f"{len(ordered)} prefabs, {sum(1 for p in ordered if p['ports'])} with ports -> {OUTPUT}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
