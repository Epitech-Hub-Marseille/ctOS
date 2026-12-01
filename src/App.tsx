import { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import type { ConnectionSettings } from "./api/client";
import { AppLayout } from "./components/AppLayout";
import { ActivityPage } from "./pages/ActivityPage";
import { ConnectPage } from "./pages/ConnectPage";
import { DeviceDetailPage } from "./pages/DeviceDetailPage";
import { FleetPage } from "./pages/FleetPage";
import { FleetProvider } from "./state/FleetProvider";

const STORAGE_KEY = "ctos.connection";
const DEFAULT_SETTINGS: ConnectionSettings = { baseUrl: "http://localhost:8080", token: "" };

function loadSettings(): ConnectionSettings | null {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as ConnectionSettings;
  } catch {
    localStorage.removeItem(STORAGE_KEY); // corrupted value, fall back to the connect screen
    return null;
  }
}

export default function App() {
  const [settings, setSettings] = useState<ConnectionSettings | null>(loadSettings);

  const connect = (next: ConnectionSettings) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSettings(next);
  };
  const disconnect = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(null);
  };

  if (!settings) return <ConnectPage initial={DEFAULT_SETTINGS} onConnect={connect} />;

  return (
    <FleetProvider settings={settings} onDisconnect={disconnect}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<FleetPage />} />
            <Route path="devices/:deviceId" element={<DeviceDetailPage />} />
            <Route path="activity" element={<ActivityPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </FleetProvider>
  );
}
