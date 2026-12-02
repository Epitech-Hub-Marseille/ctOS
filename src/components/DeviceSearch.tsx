import { useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { rankDevices } from "@/lib/deviceSearch";
import { useFleet } from "@/state/FleetProvider";
import { StatusBadge } from "./StatusBadge";

/**
 * Device search with suggestions. The list is ordered by how closely each device matches and the first
 * one is highlighted, so Enter opens what is shown. Arrows move, Escape closes.
 */
export function DeviceSearch() {
  const { devices } = useFleet();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const matches = rankDevices(devices, query);

  const openDevice = (deviceId: string) => {
    navigate(`/devices/${deviceId}`);
    setQuery("");
    setIsOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape") setIsOpen(false);
  };

  return (
    <Command
      label="Search a device"
      shouldFilter={false}
      loop
      onKeyDown={closeOnEscape}
      className="relative mx-auto h-9 w-full max-w-xl overflow-visible border bg-background **:data-[slot=command-input-wrapper]:h-full **:data-[slot=command-input-wrapper]:border-b-0"
    >
      <CommandInput
        placeholder="Search a device…"
        value={query}
        onValueChange={(value) => {
          setQuery(value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onClick={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
      />
      {isOpen && (
        // Keeps the focus in the input while clicking a suggestion, otherwise the list closes before the click lands.
        <CommandList className="absolute top-full right-0 left-0 z-30 mt-1 rounded-md border bg-popover shadow-lg" onMouseDown={(event) => event.preventDefault()}>
          <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">No device matches.</CommandEmpty>
          {matches.length > 0 && (
            <CommandGroup heading="Devices">
              {matches.map((device) => (
                <CommandItem key={device.id} value={device.id} onSelect={() => openDevice(device.id)} className="cursor-pointer gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{device.name}</span>
                    <span className="block truncate font-mono text-xs text-muted-foreground">{device.model} · {device.id}</span>
                  </span>
                  <StatusBadge status={device.status} />
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      )}
    </Command>
  );
}
