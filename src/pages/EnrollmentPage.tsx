import type { EnrollmentRequest } from "@ctos/contract";
import { useCallback, useEffect, useState } from "react";
import { MonoLabel } from "@/components/MonoLabel";
import { Panel } from "@/components/Panel";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatFingerprint } from "@/lib/fingerprint";
import { useFleet } from "@/state/FleetProvider";

const REFRESH_MS = 5000;
const STATUS_STYLE: Record<EnrollmentRequest["status"], string> = {
  pending: "border-warning text-warning",
  active: "border-success text-success",
  denied: "border-destructive text-destructive",
  revoked: "border-destructive text-destructive",
  expired: "border-border text-muted-foreground",
  unknown: "border-border text-muted-foreground",
};

export function EnrollmentPage() {
  const { client } = useFleet();
  const [requests, setRequests] = useState<EnrollmentRequest[]>([]);
  const [serverKey, setServerKey] = useState<{ publicKey: string; fingerprint: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () => client.listEnrollments().then(setRequests).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))),
    [client],
  );

  useEffect(() => {
    void refresh();
    client.getServerKey().then(setServerKey).catch(() => undefined);
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [client, refresh]);

  const act = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading accent="violet" meta="Provision on devices">Server key</SectionHeading>
        <p className="mb-4 text-sm text-muted-foreground">A device that fetched this key itself shows its fingerprint. Check that both are identical before accepting it there.</p>
        <Panel className="px-5">
          {serverKey ? (
            <>
              <MonoLabel>Fingerprint {formatFingerprint(serverKey.fingerprint)}</MonoLabel>
              <pre className="overflow-x-auto bg-background p-3 font-mono text-xs break-all whitespace-pre-wrap">{serverKey.publicKey}</pre>
            </>
          ) : <p className="text-sm text-muted-foreground">Loading…</p>}
        </Panel>
      </section>

      <section>
        <SectionHeading accent="hot" meta={`${requests.length} requests`}>Enrollment</SectionHeading>
        <p className="mb-4 text-sm text-muted-foreground">Compare the fingerprint with the one the device shows before you approve. Approve only a device you recognise.</p>
        {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}
        {requests.length === 0 ? <p className="text-muted-foreground">No enrollment requests yet.</p> : (
          <div className="border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Device</TableHead><TableHead>Fingerprint</TableHead><TableHead>Requested</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.deviceId}>
                    <TableCell><p className="text-sm">{request.name}</p><p className="font-mono text-xs text-muted-foreground">{request.model} · {request.deviceId}</p></TableCell>
                    <TableCell className="max-w-64 font-mono text-xs break-all whitespace-normal">{formatFingerprint(request.fingerprint)}</TableCell>
                    <TableCell className="text-muted-foreground">{new Date(request.requestedAt).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline" className={`font-mono uppercase ${STATUS_STYLE[request.status]}`}>{request.status}</Badge></TableCell>
                    <TableCell className="space-x-2 text-right">
                      {request.status === "pending" && (
                        <>
                          <Button size="sm" onClick={() => act(() => client.approveEnrollment(request.deviceId))}>Approve</Button>
                          <Button size="sm" variant="outline" onClick={() => act(() => client.denyEnrollment(request.deviceId))}>Deny</Button>
                        </>
                      )}
                      {request.status === "active" && (
                        <Button size="sm" variant="destructive" onClick={() => window.confirm(`Revoke ${request.name}? It will be disconnected and cannot reconnect.`) && act(() => client.revokeDevice(request.deviceId))}>Revoke</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
