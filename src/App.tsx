import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import type { Session } from "./api/client";
import { AppLayout } from "./components/AppLayout";
import { AccessPage } from "./pages/AccessPage";
import { AiSessionsPage } from "./pages/AiSessionsPage";
import { ActivityPage } from "./pages/ActivityPage";
import { ControlPage } from "./pages/ControlPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DeviceDetailPage } from "./pages/DeviceDetailPage";
import { EnrollmentPage } from "./pages/EnrollmentPage";
import { InventoryPage } from "./pages/InventoryPage";
import { LoginPage } from "./pages/LoginPage";
import { MyProfilePage } from "./pages/MyProfilePage";
import { AssistantPage } from "./pages/AssistantPage";
import { CtznosPage } from "./pages/CtznosPage";
import { CampusPage } from "./pages/CampusPage";
import { EmergencyBanner } from "./components/EmergencyBanner";
import { EmergencyPage } from "./pages/EmergencyPage";
import { EmergencyProvider, useEmergency } from "./state/EmergencyProvider";
import { FleetProvider } from "./state/FleetProvider";

const STORAGE_KEY = "ctos.session";

/**
 * The session lives in sessionStorage, so it ends with the tab and is not shared with other tabs.
 * Compared with localStorage this limits how long a stolen token is useful.
 */
function loadSession(): Session | null {
  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (!stored) return null;
  try {
    const session = JSON.parse(stored) as Session;
    if (Date.parse(session.expiresAt) > Date.now()) return session;
  } catch {
    // corrupted value, fall through to sign in
  }
  sessionStorage.removeItem(STORAGE_KEY);
  return null;
}

export default function App() {
  return (
    <EmergencyProvider>
      <Console />
    </EmergencyProvider>
  );
}

function Console() {
  const { state } = useEmergency();
  const [session, setSession] = useState<Session | null>(loadSession);

  const signIn = useCallback((next: Session) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  }, []);
  const signOut = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    setSession(null);
  }, []);

  const isLockedOut = state.kind === "lockdown" && session?.user.role !== "admin";
  // Under lockdown only an administrator stays signed in: everybody else sees the message and the login of admins.
  useEffect(() => {
    if (isLockedOut && session) signOut();
  }, [isLockedOut, session, signOut]);

  if (!session) return <><EmergencyBanner /><LoginPage onSignedIn={signIn} /></>;

  return (
    <FleetProvider session={session} onDisconnect={signOut}>
      <EmergencyBanner />
      <BrowserRouter>
        <Routes>
          {/* Outside the layout: controlling a robot takes the whole window. */}
          <Route path="control/:deviceId" element={<ControlPage />} />
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="devices" element={<InventoryPage />} />
            <Route path="devices/:deviceId" element={<DeviceDetailPage />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="me" element={<MyProfilePage />} />
            <Route path="map" element={<CampusPage />} />
            <Route path="assistant" element={<AssistantPage />} />
            {session.user.role !== "viewer" && <Route path="ctznos" element={<CtznosPage />} />}
            {session.user.role === "admin" && <Route path="enrollment" element={<EnrollmentPage />} />}
            {session.user.role === "admin" && <Route path="access" element={<AccessPage />} />}
            {session.user.role === "admin" && <Route path="ai" element={<AiSessionsPage />} />}
            {session.user.role === "admin" && <Route path="emergency" element={<EmergencyPage />} />}
            <Route path="login" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </FleetProvider>
  );
}
