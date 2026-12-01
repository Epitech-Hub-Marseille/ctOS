import type { Device } from "@ctos/contract";
import { Alert, Badge, Group, Paper, SimpleGrid, Stack, Table, Text, Title } from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { useNavigate } from "react-router-dom";
import { BatteryBar } from "../components/BatteryBar";
import { SectionTitle } from "../components/SectionTitle";
import { StatusPill } from "../components/StatusPill";
import { useFleet } from "../state/FleetProvider";

export function FleetPage() {
  const { devices, loadError } = useFleet();
  const navigate = useNavigate();
  const countByStatus = (status: Device["status"]) => devices.filter((d) => d.status === status).length;

  return (
    <Stack gap="lg">
      <Title order={2}>Fleet</Title>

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

      <SectionTitle>Devices</SectionTitle>
      <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }}>
        {devices.map((device) => (
          <Paper
            key={device.id}
            withBorder
            p="md"
            style={{ cursor: "pointer" }}
            role="link"
            tabIndex={0}
            onClick={() => navigate(`/devices/${device.id}`)}
            onKeyDown={(event) => event.key === "Enter" && navigate(`/devices/${device.id}`)}
          >
            <Group justify="space-between" mb="xs">
              <Badge variant="light">{device.protocol}</Badge>
              <StatusPill status={device.status} />
            </Group>
            <Text fw={600}>{device.name}</Text>
            <Text size="xs" c="dimmed" ff="monospace" mb="sm">{device.id}</Text>
            <BatteryBar percent={device.batteryPercent} />
          </Paper>
        ))}
      </SimpleGrid>

      <SectionTitle>All devices</SectionTitle>
      <Table withTableBorder highlightOnHover bg="var(--mantine-color-body)">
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
    <Paper withBorder p="md">
      <SectionTitle>{title}</SectionTitle>
      <Text fz={32} fw={600}>{value}</Text>
    </Paper>
  );
}
