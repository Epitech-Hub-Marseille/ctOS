import type { ActionSpec, Capabilities, CommandRecord } from "@ctos/contract";
import { Alert, Anchor, Badge, Breadcrumbs, Group, Paper, Select, SimpleGrid, Stack, Table, Tabs, Text, Title } from "@mantine/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BatteryBar } from "../components/BatteryBar";
import { CommandForm } from "../components/CommandForm";
import { SectionTitle } from "../components/SectionTitle";
import { DrivePad } from "../components/DrivePad";
import { Sparkline } from "../components/Sparkline";
import { StatusPill } from "../components/StatusPill";
import { useFleet } from "../state/FleetProvider";

const EMPTY_COMMANDS: CommandRecord[] = [];

export function DeviceDetailPage() {
  const { deviceId = "" } = useParams();
  const { client, user, devices, telemetry, commands, sendCommand, sendDirect } = useFleet();
  const canControl = user.role !== "viewer";
  const device = devices.find((d) => d.id === deviceId);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [capabilityError, setCapabilityError] = useState<string | null>(null);
  const [seeded, setSeeded] = useState<CommandRecord[]>(EMPTY_COMMANDS);

  useEffect(() => {
    setCapabilities(null);
    client
      .getCapabilities(deviceId)
      .then((result) => {
        setCapabilities(result);
        setCapabilityError(null);
      })
      .catch((error: unknown) => setCapabilityError(error instanceof Error ? error.message : String(error)));
    // History from before this session. Live updates in the fleet state take over once one arrives.
    client.listCommands(deviceId).then(setSeeded).catch(() => setSeeded(EMPTY_COMMANDS));
  }, [client, deviceId]);

  const history = commands[deviceId] ?? seeded;

  const samples = telemetry[deviceId] ?? [];
  const orderActions = capabilities?.actions.filter((a) => a.mode === "order") ?? [];
  const driveAction = capabilities?.actions.find((a) => a.mode === "direct" && a.name === "drive");

  const sendDriveCommand = useCallback(
    (command: Parameters<typeof sendDirect>[1]) => sendDirect(deviceId, command),
    [deviceId, sendDirect],
  );

  if (!device) return <Text c="dimmed">Device "{deviceId}" not found. It may still be loading.</Text>;

  return (
    <Stack gap="lg">
      <Breadcrumbs>
        <Anchor component={Link} to="/" size="sm">Fleet</Anchor>
        <Text size="sm">{device.name}</Text>
      </Breadcrumbs>

      <Group justify="space-between">
        <Group>
          <Title order={2}>{device.name}</Title>
          <Badge variant="light">{device.protocol}</Badge>
        </Group>
        <StatusPill status={device.status} />
      </Group>

      <Tabs defaultValue="overview" keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="overview">Overview</Tabs.Tab>
          <Tabs.Tab value="control">Control</Tabs.Tab>
          <Tabs.Tab value="commands">Commands</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="overview" pt="md">
          <SimpleGrid cols={{ base: 1, md: 2 }}>
            <Panel title="Battery"><BatteryBar percent={device.batteryPercent} /></Panel>
            <Panel title="Last seen"><Text ff="monospace">{new Date(device.lastSeen).toLocaleString()}</Text></Panel>
            <Panel title="Battery trend">
              <Sparkline values={samples.map((s) => s.batteryPercent)} />
            </Panel>
            <Panel title="Latest readings">
              <Stack gap={2}>
                {Object.entries(samples.at(-1)?.metrics ?? {}).map(([name, value]) => (
                  <Group key={name} justify="space-between">
                    <Text size="sm" c="dimmed">{name}</Text>
                    <Text size="sm" ff="monospace">{value}</Text>
                  </Group>
                ))}
                {samples.length === 0 && <Text size="sm" c="dimmed">Waiting for telemetry</Text>}
              </Stack>
            </Panel>
          </SimpleGrid>
        </Tabs.Panel>

        <Tabs.Panel value="control" pt="md">
          {capabilityError && <Alert color="red" title="Cannot load capabilities">{capabilityError}</Alert>}
          {device.status === "offline" && <Alert color="yellow" mb="md">The device is offline, commands will be rejected.</Alert>}
          {!canControl && <Alert color="blue" mb="md">Your role is view only. Ask an administrator for the operator role to send commands.</Alert>}
          {canControl && <SimpleGrid cols={{ base: 1, md: 2 }}>
            <Panel title={`Orders (${device.protocol})`}>
              <OrderPanel actions={orderActions} onSend={(action, params) => sendCommand(deviceId, { action, params })} />
            </Panel>
            <Panel title="Direct control">
              {driveAction ? <DrivePad action={driveAction} onSend={sendDriveCommand} /> : <Text size="sm" c="dimmed">This device has no drive action.</Text>}
            </Panel>
          </SimpleGrid>}
        </Tabs.Panel>

        <Tabs.Panel value="commands" pt="md">
          <CommandTable commands={history} />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Paper withBorder p="md">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </Paper>
  );
}

interface OrderPanelProps {
  actions: ActionSpec[];
  onSend: (action: string, params: Record<string, string | number | boolean>) => Promise<void>;
}

function OrderPanel({ actions, onSend }: OrderPanelProps) {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const selected = useMemo(
    () => actions.find((a) => a.name === selectedName) ?? actions[0],
    [actions, selectedName],
  );
  if (!selected) return <Text size="sm" c="dimmed">No orders available.</Text>;

  return (
    <Stack>
      <Select
        label="Order"
        data={actions.map((a) => ({ value: a.name, label: a.label }))}
        value={selected.name}
        onChange={setSelectedName}
        allowDeselect={false}
      />
      <CommandForm key={selected.name} action={selected} onSubmit={(params) => onSend(selected.name, params)} />
    </Stack>
  );
}

const STATUS_COLOR: Record<CommandRecord["status"], string> = {
  accepted: "gray",
  running: "cyan",
  succeeded: "green",
  failed: "red",
  rejected: "red",
};

function CommandTable({ commands }: { commands: CommandRecord[] }) {
  if (commands.length === 0) return <Text c="dimmed">No commands sent yet.</Text>;
  return (
    <Table withTableBorder bg="var(--mantine-color-body)">
      <Table.Thead>
        <Table.Tr><Table.Th>Time</Table.Th><Table.Th>Action</Table.Th><Table.Th>Parameters</Table.Th><Table.Th>Status</Table.Th></Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {commands.map((command) => (
          <Table.Tr key={command.id}>
            <Table.Td c="dimmed">{new Date(command.createdAt).toLocaleTimeString()}</Table.Td>
            <Table.Td ff="monospace">{command.action}</Table.Td>
            <Table.Td ff="monospace" fz="xs">{JSON.stringify(command.params)}</Table.Td>
            <Table.Td><Badge color={STATUS_COLOR[command.status]} variant="light">{command.status}</Badge></Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
