import { Text } from "@mantine/core";
import type { ReactNode } from "react";

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts="0.05em" mb="xs">{children}</Text>;
}
