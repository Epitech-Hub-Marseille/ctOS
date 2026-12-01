import type { AuthProvider } from "@ctos/contract";
import { Alert, Button, Divider, Group, Paper, PasswordInput, SegmentedControl, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconBrandWindows, IconRobot } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { ApiRequestError, exchangeTicket, getProviders, passwordLogin, type Session } from "../api/client";

interface Props {
  onSignedIn: (session: Session) => void;
}

type PasswordProvider = AuthProvider & { id: "local" | "ldap" };
const isPasswordProvider = (provider: AuthProvider): provider is PasswordProvider => provider.id !== "entra";

/** Reads and removes ?ticket= and ?error= left in the URL by the Microsoft redirect. */
function takeRedirectParams(): { ticket: string | null; error: string | null } {
  const params = new URLSearchParams(window.location.search);
  const result = { ticket: params.get("ticket"), error: params.get("error") };
  if (result.ticket || result.error) window.history.replaceState(null, "", window.location.pathname);
  return result;
}

export function LoginPage({ onSignedIn }: Props) {
  const [providers, setProviders] = useState<AuthProvider[] | null>(null);
  const [selected, setSelected] = useState<"local" | "ldap">("local");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    const { ticket, error: redirectError } = takeRedirectParams();
    if (redirectError) setError(redirectError);
    if (ticket) exchangeTicket(ticket).then(onSignedIn).catch((e: unknown) => setError(messageOf(e)));
    getProviders()
      .then((list) => {
        setProviders(list);
        const first = list.find(isPasswordProvider);
        if (first) setSelected(first.id);
      })
      .catch((e: unknown) => setError(messageOf(e)));
  }, [onSignedIn]);

  const passwordProviders = providers?.filter(isPasswordProvider) ?? [];
  const entra = providers?.find((provider) => provider.id === "entra");

  const signIn = async () => {
    setIsBusy(true);
    setError(null);
    try {
      onSignedIn(await passwordLogin(selected, username, password));
    } catch (e) {
      setError(messageOf(e));
      setPassword("");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Stack align="center" justify="center" mih="100vh" p="md" bg="light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-8))">
      <Paper withBorder shadow="sm" p="xl" w="100%" maw={400}>
        <Stack gap="md">
          <Group gap="xs">
            <IconRobot size={28} color="var(--mantine-color-epitechBlue-filled)" />
            <Title order={2} c="epitechBlue">ctOS</Title>
          </Group>
          <Text c="dimmed" size="sm">Sign in to the control console</Text>

          {error && <Alert color="red" role="alert">{error}</Alert>}
          {providers?.length === 0 && <Alert color="yellow">No sign-in method is configured on the server.</Alert>}

          {passwordProviders.length > 0 && (
            <form onSubmit={(event) => { event.preventDefault(); void signIn(); }}>
              <Stack gap="sm">
                {passwordProviders.length > 1 && (
                  <SegmentedControl
                    value={selected}
                    onChange={(value) => setSelected(value as "local" | "ldap")}
                    data={passwordProviders.map((provider) => ({ value: provider.id, label: provider.name }))}
                  />
                )}
                <TextInput label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.currentTarget.value)} />
                <PasswordInput label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
                <Button type="submit" loading={isBusy} disabled={!username || !password}>Sign in</Button>
              </Stack>
            </form>
          )}

          {passwordProviders.length > 0 && entra && <Divider label="or" />}

          {entra && (
            <Button variant="default" leftSection={<IconBrandWindows size={18} />} component="a" href="/api/v1/auth/entra/login">
              Sign in with {entra.name}
            </Button>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiRequestError || error instanceof Error ? error.message : "Sign in failed";
}
