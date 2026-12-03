import type { Device, TelemetrySample } from "@ctos/contract";
import { useEffect, useState } from "react";
import { isStale, numberReadings, signalQualityOf } from "@/lib/network";
import { MonoLabel } from "./MonoLabel";
import { Sparkline } from "./Sparkline";

const CLOCK_MS = 1000;
const SHOWN_EVENTS = 6;

interface Props {
  device: Device;
  samples: TelemetrySample[];
}

/** Connectivity of one device: the link as the server sees it, and the radio as the device reports it. */
export function NetworkPanel({ device, samples }: Props) {
  const latest = samples.at(-1);
  const readings = latest?.metrics ?? {};
  const signal = readings.wifiSignalDbm;
  const signals = numberReadings(samples, "wifiSignalDbm");
  const isOnline = device.status !== "offline";
  const now = useClock();

  return (
    <div className="space-y-3">
      <MonoLabel brackets>Network</MonoLabel>
      {!isOnline && <p className="text-sm text-destructive" role="status">Disconnected</p>}
      {isOnline && isStale(latest?.at, now) && <p className="text-sm text-destructive" role="status">Connected, but readings stopped arriving</p>}
      <Row name="Connection" value={isOnline ? readings.network ?? "unknown" : "offline"} />
      {isOnline && typeof signal === "number" && (
        <Row name="Wi-Fi signal" value={`${signal} dBm, ${signalQualityOf(signal).label.toLowerCase()}`} isAlert={signalQualityOf(signal).isPoor} />
      )}
      {isOnline && readings.wifiLinkMbps !== undefined && <Row name="Wi-Fi link" value={`${readings.wifiLinkMbps} Mbit/s, ${readings.wifiBandGhz} GHz`} />}
      {isOnline && readings.linkRoundTripMs !== undefined && <Row name="Round trip to server" value={`${readings.linkRoundTripMs} ms`} />}
      {isOnline && signals.length > 1 && <Sparkline values={signals} width={420} />}
      <div>
        <MonoLabel>Connection history</MonoLabel>
        {(device.connectionLog ?? []).slice(0, SHOWN_EVENTS).map((event) => (
          <div key={event.at} className="flex justify-between text-sm">
            <span className={event.isConnected ? "text-success" : "text-destructive"}>{event.isConnected ? "Connected" : "Disconnected"}</span>
            <span className="font-mono text-muted-foreground">{new Date(event.at).toLocaleString()}</span>
          </div>
        ))}
        {!device.connectionLog?.length && <p className="text-sm text-muted-foreground">Nothing since the server started.</p>}
      </div>
    </div>
  );
}

function Row({ name, value, isAlert = false }: { name: string; value: number | string; isAlert?: boolean }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{name}</span>
      <span className={isAlert ? "font-mono text-warning" : "font-mono"}>{value}</span>
    </div>
  );
}

/** Re-renders every second, so that silence shows without a new message. */
function useClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
