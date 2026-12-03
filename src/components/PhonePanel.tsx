import type { PhoneSettings } from "@ctos/contract";
import { PhoneOff } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiRequestError } from "@/api/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isSentInClear, phoneStateOf } from "@/lib/phone";
import { useFleet } from "@/state/FleetProvider";
import { MonoLabel } from "./MonoLabel";

const DEFAULT_FORM = { server: "", port: "5060", username: "", password: "", answerAfterSeconds: "6" };

interface Props {
  deviceId: string;
  isOnline: boolean;
  /** Telemetry values of the device. */
  readings: Record<string, number | string>;
  onHangUp: () => void;
}

/** What the telephone of a device is doing, and for admins the account it registers. */
export function PhonePanel({ deviceId, isOnline, readings, onHangUp }: Props) {
  const { user } = useFleet();
  const state = phoneStateOf(isOnline ? readings.phone : undefined, readings.phoneDetail);

  return (
    <div className="space-y-3">
      <MonoLabel brackets>Phone</MonoLabel>
      <p className={state.isFailed ? "text-sm text-destructive" : "text-sm"} role="status">{state.label}</p>
      {state.canHangUp && <Button type="button" variant="destructive" onClick={onHangUp}><PhoneOff /> Hang up</Button>}
      <p className="text-xs text-muted-foreground">
        The robot answers by itself after ringing, with a tone and a banner on its screen. Anyone who knows the extension can then listen to the room.
        Calls are only taken while the Buddy app is on screen.
      </p>
      {user.role === "admin" && <PhoneAccountForm key={deviceId} deviceId={deviceId} />}
    </div>
  );
}

function PhoneAccountForm({ deviceId }: { deviceId: string }) {
  const { client } = useFleet();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [hasAccount, setHasAccount] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const show = (account: PhoneSettings) => {
    setHasAccount(true);
    setForm({
      server: account.server, port: String(account.port), username: account.username, password: "",
      answerAfterSeconds: String(account.answerAfterSeconds),
    });
  };
  const report = (error: unknown) => setMessage({ text: error instanceof Error ? error.message : String(error), isError: true });

  useEffect(() => {
    client.getPhone(deviceId).then(show).catch((error: unknown) => {
      const hasNone = error instanceof ApiRequestError && error.status === 404;
      if (!hasNone) report(error);
    });
  }, [client, deviceId]);

  const save = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    client.setPhone(deviceId, {
      server: form.server.trim(), port: Number(form.port), username: form.username.trim(),
      password: form.password || undefined, answerAfterSeconds: Number(form.answerAfterSeconds),
    }).then((account) => { show(account); setMessage({ text: "Saved", isError: false }); }).catch(report);
  };

  const remove = () => {
    if (!window.confirm("Remove the phone account? The robot can no longer be called.")) return;
    setMessage(null);
    client.removePhone(deviceId).then(() => { setHasAccount(false); setForm(DEFAULT_FORM); }).catch(report);
  };

  const field = (name: keyof typeof DEFAULT_FORM, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`phone-${name}`}>{label}</Label>
      <Input id={`phone-${name}`} value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} {...props} />
    </div>
  );

  return (
    <form onSubmit={save} className="grid max-w-3xl gap-3 border-t pt-3 sm:grid-cols-2">
      {isSentInClear(window.location.protocol, window.location.hostname) && (
        <Alert variant="destructive" className="sm:col-span-2">
          <AlertDescription>This page is not encrypted, a password typed here can be read on the network. Open the console over https first.</AlertDescription>
        </Alert>
      )}
      {field("server", "SIP server", { required: true, placeholder: "pbx.example.org" })}
      {field("port", "Port (UDP)", { required: true, type: "number", min: 1, max: 65535 })}
      {field("username", "Extension", { required: true, autoComplete: "off" })}
      {field("password", "Password", {
        type: "password", required: !hasAccount, autoComplete: "new-password",
        placeholder: hasAccount ? "Leave empty to keep it" : "",
      })}
      {field("answerAfterSeconds", "Answer after (seconds)", { required: true, type: "number", min: 2, max: 60 })}
      <div className="flex items-end gap-2">
        <Button type="submit">Save</Button>
        {hasAccount && <Button type="button" variant="outline" onClick={remove}>Remove account</Button>}
      </div>
      {message && <p className={message.isError ? "text-sm text-destructive sm:col-span-2" : "text-sm sm:col-span-2"} role="status">{message.text}</p>}
    </form>
  );
}
