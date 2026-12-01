import { Group, Progress, Text } from "@mantine/core";

const LOW_BATTERY_PERCENT = 20;
const MEDIUM_BATTERY_PERCENT = 50;

function batteryColor(percent: number): string {
  if (percent < LOW_BATTERY_PERCENT) return "red";
  if (percent < MEDIUM_BATTERY_PERCENT) return "yellow";
  return "green";
}

export function BatteryBar({ percent }: { percent: number }) {
  return (
    <Group gap="xs" wrap="nowrap">
      <Progress value={percent} color={batteryColor(percent)} size="sm" w={80} aria-label="Battery level" />
      <Text size="xs" ff="monospace" c="dimmed">
        {Math.round(percent)}%
      </Text>
    </Group>
  );
}
