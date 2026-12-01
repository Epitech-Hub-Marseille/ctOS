import { ActionIcon, AppShell, Badge, Group, NavLink, Text, TextInput, Tooltip } from "@mantine/core";
import { IconActivity, IconDashboard, IconLogout, IconRobot, IconSearch } from "@tabler/icons-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useFleet } from "../state/FleetProvider";

const NAV_ITEMS = [
  { to: "/", label: "Fleet", icon: IconDashboard },
  { to: "/activity", label: "Activity", icon: IconActivity },
];

const SOCKET_BADGE = {
  open: { color: "green", label: "Live" },
  connecting: { color: "yellow", label: "Connecting" },
  closed: { color: "red", label: "Offline" },
} as const;

/** Azure portal frame: dark top bar with search and account actions, collapsible-style left navigation. */
export function AppLayout() {
  const { socketState, disconnect, devices } = useFleet();
  const location = useLocation();
  const navigate = useNavigate();
  const badge = SOCKET_BADGE[socketState];

  const openDeviceFromSearch = (query: string) => {
    const match = devices.find((d) => `${d.name} ${d.id}`.toLowerCase().includes(query.toLowerCase()));
    if (match) navigate(`/devices/${match.id}`);
  };

  return (
    <AppShell header={{ height: 48 }} navbar={{ width: 220, breakpoint: "sm" }} padding="lg">
      <AppShell.Header className="ctos-topbar">
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Link to="/" style={{ textDecoration: "none", color: "inherit" }}>
            <Group gap="sm">
              <IconRobot size={22} color="var(--ctos-cyan)" />
              <Text fw={700} ff="monospace" lts="0.08em">ctOS</Text>
              <Text size="sm" c="dimmed">Control console</Text>
            </Group>
          </Link>
          <TextInput
            placeholder="Search devices (Enter to open)"
            leftSection={<IconSearch size={14} />}
            size="xs"
            w={{ base: 140, sm: 360 }}
            onKeyDown={(event) => event.key === "Enter" && openDeviceFromSearch(event.currentTarget.value)}
          />
          <Group gap="xs">
            <Badge color={badge.color} variant="dot">{badge.label}</Badge>
            <Tooltip label="Disconnect">
              <ActionIcon variant="subtle" color="gray" onClick={disconnect} aria-label="Disconnect from server">
                <IconLogout size={18} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs" bg="#0b1018">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            component={Link}
            to={to}
            label={label}
            leftSection={<Icon size={18} />}
            active={to === "/" ? location.pathname === "/" || location.pathname.startsWith("/devices") : location.pathname === to}
            className="ctos-nav-link"
          />
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
