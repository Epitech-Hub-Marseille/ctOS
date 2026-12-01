import type { DeviceStatus } from "@ctos/contract";
import { Badge } from "@mantine/core";

const STATUS_COLOR: Record<DeviceStatus, string> = {
  online: "green",
  degraded: "yellow",
  offline: "gray",
};

export function StatusPill({ status }: { status: DeviceStatus }) {
  return (
    <Badge color={STATUS_COLOR[status]} variant="dot" size="sm" tt="uppercase">
      {status}
    </Badge>
  );
}
