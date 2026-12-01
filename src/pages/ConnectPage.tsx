import { Button, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconRobot } from "@tabler/icons-react";
import { useState } from "react";
import type { ConnectionSettings } from "../api/client";
import { CtosTag } from "../components/CtosTag";

interface Props {
  initial: ConnectionSettings;
  onConnect: (settings: ConnectionSettings) => void;
}

export function ConnectPage({ initial, onConnect }: Props) {
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [token, setToken] = useState(initial.token);
  const canConnect = baseUrl.trim() !== "" && token.trim() !== "";

  return (
    <Stack align="center" justify="center" mih="100vh" p="md">
      <Stack className="ctos-panel ctos-frame" p="xl" w="100%" maw={420} gap="md">
        <IconRobot size={32} color="var(--ctos-cyan)" />
        <Title order={2}>ctOS Control console</Title>
        <CtosTag title="Device server">REST + WebSocket</CtosTag>
        <TextInput label="Server URL" value={baseUrl} onChange={(e) => setBaseUrl(e.currentTarget.value)} />
        <PasswordInput label="Access token" value={token} onChange={(e) => setToken(e.currentTarget.value)} />
        <Text size="xs" c="dimmed">
          The token is kept in this browser's local storage and sent as a bearer token.
        </Text>
        <Button disabled={!canConnect} onClick={() => onConnect({ baseUrl: baseUrl.trim().replace(/\/$/, ""), token: token.trim() })}>
          Connect
        </Button>
      </Stack>
    </Stack>
  );
}
