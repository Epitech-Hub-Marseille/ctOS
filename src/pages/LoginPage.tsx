import type { AuthProvider } from "@ctos/contract";
import { LayoutGrid } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiRequestError, exchangeTicket, getProviders, passwordLogin, type Session } from "@/api/client";
import { Logo } from "@/components/Logo";
import { NewPasswordForm } from "@/components/NewPasswordForm";
import { MonoLabel } from "@/components/MonoLabel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  const [mustChangePassword, setMustChangePassword] = useState(false);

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
      // The temporary password is kept, the change form sends it along with the new one.
      if (e instanceof ApiRequestError && e.code === "password_change_required") return setMustChangePassword(true);
      setError(messageOf(e));
      setPassword("");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-md border bg-card">
        <div className="relative bg-primary p-6 text-primary-foreground">
          <img src="/brand/ctos-emblem.svg" alt="" className="absolute top-1/2 right-6 size-20 -translate-y-1/2 rounded-sm bg-background p-2" />
          <MonoLabel brackets className="text-primary-foreground/80">Control console</MonoLabel>
          <h1 className="mt-2 text-5xl leading-none">Sign in</h1>
        </div>
        <div className="space-y-5 p-6">
          <Logo className="h-12" />
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
          {providers?.length === 0 && <Alert><AlertDescription>No sign-in method is configured on the server.</AlertDescription></Alert>}

          {mustChangePassword && <NewPasswordForm username={username} currentPassword={password} onSignedIn={onSignedIn} />}

          {!mustChangePassword && passwordProviders.length > 0 && (
            <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void signIn(); }}>
              {passwordProviders.length > 1 && (
                <Tabs value={selected} onValueChange={(value) => setSelected(value as "local" | "ldap")}>
                  <TabsList className="w-full">
                    {passwordProviders.map((provider) => <TabsTrigger key={provider.id} value={provider.id}>{provider.name}</TabsTrigger>)}
                  </TabsList>
                </Tabs>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="username">Username</Label>
                <Input id="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={isBusy || !username || !password}>{isBusy ? "Signing in…" : "Sign in"}</Button>
            </form>
          )}

          {!mustChangePassword && passwordProviders.length > 0 && entra && <Separator />}
          {!mustChangePassword && entra && (
            <Button variant="outline" className="w-full" asChild>
              <a href="/api/v1/auth/entra/login"><LayoutGrid /> Sign in with {entra.name}</a>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiRequestError || error instanceof Error ? error.message : "Sign in failed";
}
