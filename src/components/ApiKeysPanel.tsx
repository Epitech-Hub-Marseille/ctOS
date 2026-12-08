import { API_SCOPES, type ApiKey, type ApiScope, type CreatedApiKey } from "@ctos/contract";
import { Copy, Eye, EyeOff } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SCOPE_LABELS, requestFromForm } from "@/lib/apiKeyForm";
import { openAiView } from "@/lib/aiView";
import { useFleet } from "@/state/FleetProvider";

const LIFETIMES = [30, 90, 365];
const DEFAULT_LIFETIME_DAYS = 90;

const isEnded = (key: ApiKey) => Boolean(key.revokedAt) || Date.parse(key.expiresAt) < Date.now();
const day = (iso: string) => new Date(iso).toLocaleDateString();

/** Keys for scripts and AI models: what each may do, until when, and a button to stop it. */
export function ApiKeysPanel() {
  const { client, devices } = useFleet();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<ApiScope[]>([]);
  const [deviceIds, setDeviceIds] = useState<string[]>([]);
  const [actions, setActions] = useState("");
  const [expiresInDays, setExpiresInDays] = useState(DEFAULT_LIFETIME_DAYS);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  const showError = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
  const refresh = useCallback(() => client.listApiKeys().then(setKeys).catch(showError), [client]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const view = (aiId: string, mode: "human" | "humanified") => openAiView(client, aiId, mode);

  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      setCreated(await client.createApiKey(requestFromForm({ name, scopes, deviceIds, actions, expiresInDays })));
      setName("");
      setScopes([]);
      setDeviceIds([]);
      setActions("");
      await refresh();
    } catch (e) {
      showError(e);
    }
  };

  const act = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await refresh();
    } catch (e) {
      showError(e);
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading accent="violet" meta={`${keys.filter((key) => !isEnded(key)).length} active`}>API keys</SectionHeading>
        <p className="mb-4 text-sm text-muted-foreground">
          Keys let scripts and AI models, through the ctOS MCP server, read and drive devices without a person signing in. A key only does what its scopes name, and ends on its date.
        </p>
        {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}
        {created && (
          <Alert className="mb-4">
            <AlertDescription className="space-y-2">
              <p>The key <strong>{created.name}</strong> was created. Copy it now, it is not shown again.</p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 border bg-card p-2 font-mono text-xs break-all">{created.secret}</code>
                <Button size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(created.secret)}><Copy /> Copy</Button>
                <Button size="sm" variant="ghost" onClick={() => setCreated(null)}>Done</Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        {keys.length === 0 ? <p className="text-muted-foreground">No API key yet.</p> : (
          <div className="border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Key</TableHead><TableHead>May</TableHead><TableHead>Until</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {keys.map((key) => (
                  <TableRow key={key.id} className={isEnded(key) ? "opacity-60" : undefined}>
                    <TableCell>
                      <p className="text-sm">{key.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{key.prefix}…</p>
                      <p className="text-xs text-muted-foreground">{key.lastUsedAt ? `Used ${day(key.lastUsedAt)}` : "Never used"} · by {key.createdBy}</p>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="flex flex-wrap gap-1">{key.scopes.map((scope) => <Badge key={scope} variant="outline" className="font-mono">{scope}</Badge>)}</div>
                      {key.deviceIds && <p className="mt-1 text-xs text-muted-foreground">Only {key.deviceIds.length} device{key.deviceIds.length > 1 ? "s" : ""}</p>}
                      {key.actions && <p className="text-xs text-muted-foreground">Only: {key.actions.join(", ")}</p>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{key.revokedAt ? `Revoked ${day(key.revokedAt)}` : day(key.expiresAt)}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      {!isEnded(key) && key.scopes.includes("ai:shell") && (
                        <>
                          <Button size="sm" variant="outline" title="What the AI sees, with the interface" onClick={() => void act(() => view(key.id, "human"))}><Eye /> Watch</Button>
                          <Button size="sm" variant="outline" title="What the AI sees and says. The AI is not told you look" onClick={() => void act(() => view(key.id, "humanified"))}><EyeOff /> Tap</Button>
                        </>
                      )}
                      {isEnded(key)
                        ? <Button size="sm" variant="outline" onClick={() => void act(() => client.deleteApiKey(key.id))}>Delete</Button>
                        : <Button size="sm" variant="destructive" onClick={() => window.confirm(`Revoke ${key.name}? It stops working at once.`) && void act(() => client.revokeApiKey(key.id))}>Revoke</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section>
        <SectionHeading accent="hot">Create a key</SectionHeading>
        <form onSubmit={create} className="max-w-3xl space-y-5 border bg-card p-5">
          <div className="space-y-2">
            <Label htmlFor="key-name">Name</Label>
            <Input id="key-name" required maxLength={64} value={name} onChange={(event) => setName(event.target.value)} placeholder="Assistant in the lab" />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">May</legend>
            {API_SCOPES.map((scope) => (
              <label key={scope} className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-1" checked={scopes.includes(scope)} onChange={() => setScopes((list) => toggle(list, scope))} />
                <span><strong>{SCOPE_LABELS[scope].label}</strong> <span className="font-mono text-xs text-muted-foreground">{scope}</span><br /><span className="text-muted-foreground">{SCOPE_LABELS[scope].description}</span></span>
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Devices</legend>
            <p className="text-xs text-muted-foreground">Leave all unchecked to allow every device.</p>
            {devices.map((device) => (
              <label key={device.id} className="flex items-center gap-3 text-sm">
                <input type="checkbox" checked={deviceIds.includes(device.id)} onChange={() => setDeviceIds((list) => toggle(list, device.id))} />
                {device.name} <span className="font-mono text-xs text-muted-foreground">{device.id}</span>
              </label>
            ))}
          </fieldset>
          {scopes.includes("devices:command") && (
            <div className="space-y-2">
              <Label htmlFor="key-actions">Only these actions (optional)</Label>
              <Input id="key-actions" value={actions} onChange={(event) => setActions(event.target.value)} placeholder="speak, set_mood" />
            </div>
          )}
          <div className="space-y-2">
            <Label>Ends after</Label>
            <div className="flex gap-2">
              {LIFETIMES.map((days) => (
                <Button key={days} type="button" size="sm" variant={expiresInDays === days ? "default" : "outline"} onClick={() => setExpiresInDays(days)}>{days} days</Button>
              ))}
            </div>
          </div>
          <Button type="submit" disabled={scopes.length === 0}>Create the key</Button>
        </form>
      </section>
    </div>
  );
}
