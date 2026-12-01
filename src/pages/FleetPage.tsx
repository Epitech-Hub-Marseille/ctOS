import type { Device } from "@ctos/contract";
import { Alert, Group, SimpleGrid, Stack, Table, Text, Title } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { BatteryBar } from "../components/BatteryBar";
import { CtosTag } from "../components/CtosTag";
import { StatusPill } from "../components/StatusPill";
import { useFleet } from "../state/FleetProvider";

export function FleetPage() {
  const { devices, loadError } = useFleet();
  const navigate = useNavigate();
  const countByStatus = (status: Device["status"]) => devices.filter((d) => d.status === status).length;

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Fleet</Title>
        <span className="ctos-hint"><kbd>A</kbd> select</span>
      </Group>

      {loadError && (
        <Alert color="red" icon={<IconAlertTriangle size={16} />} title="Cannot load devices">
          {loadError}
        </Alert>
      )}

      <SimpleGrid cols={{ base: 2, md: 4 }}>
        <SummaryTile title="Devices" value={devices.length} />
        <SummaryTile title="Online" value={countByStatus("online")} />
        <SummaryTile title="Degraded" value={countByStatus("degraded")} />
        <SummaryTile title="Offline" value={countByStatus("offline")} />
      </SimpleGrid>

      <Text className="ctos-section-title">Devices</Text>
      <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }}>
        {devices.map((device) => (
          <div
            key={device.id}
            className="ctos-panel ctos-frame ctos-tile"
            role="link"
            tabIndex={0}
            onClick={() => navigate(`/devices/${device.id}`)}
            onKeyDown={(event) => event.key === "Enter" && navigate(`/devices/${device.id}`)}
            style={{ padding: 16 }}
          >
            <Group justify="space-between" mb="xs">
              <CtosTag title={device.protocol}>{device.model}</CtosTag>
              <StatusPill status={device.status} />
            </Group>
            <Text fw={600}>{device.name}</Text>
            <Text size="xs" c="dimmed" ff="monospace" mb="sm">{device.id}</Text>
            <BatteryBar percent={device.batteryPercent} />
          </div>
        ))}
      </SimpleGrid>

      <Text className="ctos-section-title">All resources</Text>
      <Table highlightOnHover className="ctos-panel">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Name</Table.Th>
            <Table.Th>Model</Table.Th>
            <Table.Th>Protocol</Table.Th>
            <Table.Th>Status</Table.Th>
            <Table.Th>Battery</Table.Th>
            <Table.Th>Last seen</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {devices.map((device) => (
            <Table.Tr key={device.id} onClick={() => navigate(`/devices/${device.id}`)} style={{ cursor: "pointer" }}>
              <Table.Td>{device.name}</Table.Td>
              <Table.Td>{device.model}</Table.Td>
              <Table.Td ff="monospace">{device.protocol}</Table.Td>
              <Table.Td><StatusPill status={device.status} /></Table.Td>
              <Table.Td><BatteryBar percent={device.batteryPercent} /></Table.Td>
              <Table.Td c="dimmed">{new Date(device.lastSeen).toLocaleTimeString()}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

function SummaryTile({ title, value }: { title: string; value: number }) {
  return (
    <div className="ctos-panel" style={{ padding: 16 }}>
      <Text className="ctos-section-title">{title}</Text>
      <Text fz={32} fw={300} ff="monospace">{value}</Text>
    </div>
  );
}
