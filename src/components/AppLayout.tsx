import { CameraConsentPrompt } from "@/components/CameraConsentPrompt";
import type { Role } from "@ctos/contract";
import { Activity, Bell, Bot, BrainCircuit, Map as MapIcon, LayoutDashboard, LogOut, MessageSquare, ScanFace, ShieldCheck, Siren, UserRound, Users } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useFleet } from "@/state/FleetProvider";
import { DeviceSearch } from "./DeviceSearch";
import { Logo } from "./Logo";
import { MonoLabel } from "./MonoLabel";

const EVERYONE: Role[] = ["viewer", "operator", "admin"];
const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: EVERYONE },
  { to: "/devices", label: "Devices", icon: Bot, roles: EVERYONE },
  { to: "/map", label: "Campus map", icon: MapIcon, roles: EVERYONE },
  { to: "/assistant", label: "Assistant", icon: MessageSquare, roles: EVERYONE },
  { to: "/me", label: "My profile", icon: UserRound, roles: EVERYONE },
  { to: "/activity", label: "Activity", icon: Activity, roles: EVERYONE },
  { to: "/ctznos", label: "ctZNOS", icon: ScanFace, roles: ["operator", "admin"] as Role[] },
  { to: "/enrollment", label: "Enrollment", icon: ShieldCheck, roles: ["admin"] as Role[] },
  { to: "/access", label: "Access", icon: Users, roles: ["admin"] as Role[] },
  { to: "/ai", label: "AI sessions", icon: BrainCircuit, roles: ["admin"] as Role[] },
  { to: "/emergency", label: "Emergency", icon: Siren, roles: ["admin"] as Role[] },
];

const LINK_STATE = {
  open: { label: "Live", dot: "bg-success" },
  connecting: { label: "Connecting", dot: "bg-warning" },
  closed: { label: "Offline", dot: "bg-destructive" },
} as const;

/** Top bar with search and account menu, left navigation with a "< SECTION />" caption, like the portal. */
export function AppLayout() {
  const { socketState, disconnect, user } = useFleet();
  const link = LINK_STATE[socketState];

  return (
    <div className="flex min-h-screen flex-col">
      <CameraConsentPrompt />
      <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b bg-sidebar/95 px-4 backdrop-blur">
        <Link to="/" aria-label="ctOS home"><Logo /></Link>
        <DeviceSearch />
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-2" title={`Link to the server: ${link.label}`}>
            <span className={cn("size-2 rounded-full", link.dot)} />
            <MonoLabel>{link.label}</MonoLabel>
          </span>
          <Bell className="size-5 text-muted-foreground" aria-hidden />
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 font-display text-lg tracking-wide uppercase outline-none">
              <span className="grid size-8 place-items-center rounded-sm bg-primary text-sm text-primary-foreground">{user.displayName.slice(0, 1)}</span>
              {user.displayName}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="font-mono text-[11px] tracking-widest uppercase">{user.role} · {user.provider}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link to="/me"><UserRound /> My profile</Link></DropdownMenuItem>
              <DropdownMenuItem onSelect={disconnect}><LogOut /> Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex flex-1">
        <nav className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 border-r bg-sidebar p-3 md:block" aria-label="Main">
          <MonoLabel brackets className="mb-3 block px-2 pt-2">Overview</MonoLabel>
          <ul className="space-y-1">
            {NAV_ITEMS.filter((item) => item.roles.includes(user.role)).map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    cn("flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors", isActive ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent")
                  }
                >
                  <Icon className="size-4" /> {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 flex-1 p-6"><Outlet /></main>
      </div>
    </div>
  );
}
