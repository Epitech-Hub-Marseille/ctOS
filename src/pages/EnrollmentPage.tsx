import type { EnrollmentRequest } from "@ctos/contract";
import { formatFingerprint } from "../lib/fingerprint";
import { Alert, Badge, Button, Code, Group, Paper, Stack, Table, Text, Title } from "@mantine/core";
import { useCallback, useEffect, useState } from "react";
import { SectionTitle } from "../components/SectionTitle";
import { useFleet } from "../state/FleetProvider";

const REFRESH_MS = 5000;
const STATUS_COLOR: Record<EnrollmentRequest["status"], string> = {
  pending: "yellow", active: "green", denied: "red", revoked: "red", expired: "gray", unknown: "gray",
};

export function EnrollmentPage() {
  const { client } = useFleet();
  const [requests, setRequests] = useState<EnrollmentRequest[]>([]);
  const [serverKey, setServerKey] = useState<{ publicKey: string; fingerprint: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () => client.listEnrollments().then(setRequests).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))),
    [client],
  );

  useEffect(() => {
    void refresh();
    client.getServerKey().then(setServerKey).catch(() => undefined);
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [client, refresh]);

  const act = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Stack gap="lg">
      <Title order={2}>Enrollment</Title>
      {error && <Alert color="red">{error}</Alert>}

      <Paper withBorder p="md">
        <SectionTitle>Server key to provision on devices</SectionTitle>
        {serverKey ? (
          <Stack gap={4}>
            <Text size="sm" ff="monospace">Fingerprint {formatFingerprint(serverKey.fingerprint)}</Text>
            <Code block style={{ wordBreak: "break-all" }}>{serverKey.publicKey}</Code>
          </Stack>
        ) : <Text size="sm" c="dimmed">Loading</Text>}
      </Paper>

      <Text size="sm" c="dimmed">
        Before approving, compare the fingerprint with the one the device shows. Approve only a device you recognise.
      </Text>

      <Table withTableBorder bg="var(--mantine-color-body)">
        <Table.Thead>
          <Table.Tr><Table.Th>Device</Table.Th><Table.Th>Model</Table.Th><Table.Th>Fingerprint</Table.Th><Table.Th>Requested</Table.Th><Table.Th>Status</Table.Th><Table.Th /></Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {requests.map((request) => (
            <Table.Tr key={request.deviceId}>
              <Table.Td><Text size="sm">{request.name}</Text><Text size="xs" c="dimmed" ff="monospace">{request.deviceId}</Text></Table.Td>
              <Table.Td>{request.model}</Table.Td>
              <Table.Td ff="monospace" fz="xs" maw={260} style={{ wordBreak: "break-all" }}>{formatFingerprint(request.fingerprint)}</Table.Td>
              <Table.Td c="dimmed">{new Date(request.requestedAt).toLocaleString()}</Table.Td>
              <Table.Td><Badge color={STATUS_COLOR[request.status]} variant="light">{request.status}</Badge></Table.Td>
              <Table.Td>
                <Group gap="xs" justify="flex-end">
                  {request.status === "pending" && (
                    <>
                      <Button size="xs" onClick={() => act(() => client.approveEnrollment(request.deviceId))}>Approve</Button>
                      <Button size="xs" variant="default" onClick={() => act(() => client.denyEnrollment(request.deviceId))}>Deny</Button>
                    </>
                  )}
                  {request.status === "active" && (
                    <Button size="xs" color="red" variant="light" onClick={() => window.confirm(`Revoke ${request.name}? It will be disconnected and cannot reconnect.`) && act(() => client.revokeDevice(request.deviceId))}>
                      Revoke
                    </Button>
                  )}
                </Group>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      {requests.length === 0 && <Text c="dimmed">No enrollment requests yet.</Text>}
    </Stack>
  );
}
