import { useState, type FormEvent } from "react";
import { changeLocalPassword, type Session } from "@/api/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MIN_PASSWORD_LENGTH = 12;

interface Props {
  username: string;
  currentPassword: string;
  onSignedIn: (session: Session) => void;
}

/** Shown after signing in with a temporary password. The server gives no session until it is replaced. */
export function NewPasswordForm({ username, currentPassword, onSignedIn }: Props) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const isTooShort = password.length < MIN_PASSWORD_LENGTH;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== confirmation) return setError("The two passwords are different");
    setIsBusy(true);
    setError(null);
    try {
      onSignedIn(await changeLocalPassword(username, currentPassword, password));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setIsBusy(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <p className="text-sm text-muted-foreground">Your password is temporary. Choose a new one of at least {MIN_PASSWORD_LENGTH} characters.</p>
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <div className="space-y-1.5">
        <Label htmlFor="new-password">New password</Label>
        <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <Input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
      </div>
      <Button type="submit" className="w-full" disabled={isBusy || isTooShort || !confirmation}>{isBusy ? "Saving…" : "Save and sign in"}</Button>
    </form>
  );
}
