import { Stack, Table, Text, Title } from "@mantine/core";
import { useFleet } from "../state/FleetProvider";

export function ActivityPage() {
  const { activity } = useFleet();
  return (
    <Stack>
      <Title order={2}>Activity</Title>
      {activity.length === 0 ? (
        <Text c="dimmed">Nothing yet. Command updates and errors show up here.</Text>
      ) : (
        <Table withTableBorder bg="var(--mantine-color-body)">
          <Table.Tbody>
            {activity.map((entry) => (
              <Table.Tr key={entry.id}>
                <Table.Td c="dimmed" w={110} ff="monospace">{new Date(entry.at).toLocaleTimeString()}</Table.Td>
                <Table.Td c={entry.level === "error" ? "red" : undefined}>{entry.text}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
