import type { DirectoryProviderId, GroupGrant, Role } from "@ctos/contract";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ChimeSettingsSection } from "@/components/ChimeSettingsSection";
import { ApiKeysPanel } from "@/components/ApiKeysPanel";
import { SectionHeading } from "@/components/SectionHeading";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useFleet } from "@/state/FleetProvider";

const PROVIDER_NAMES: Record<DirectoryProviderId, string> = { entra: "Entra ID", ldap: "LDAP / AD" };
const ROLES: Role[] = ["viewer", "operator", "admin"];

/** Which directory groups may sign in, and with which role. Built-in accounts are not listed here. */
export function AccessPage() {
  const { client } = useFleet();
  const [grants, setGrants] = useState<GroupGrant[]>([]);
  const [provider, setProvider] = useState<DirectoryProviderId>("entra");
  const [role, setRole] = useState<Role>("viewer");
  const [group, setGroup] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);

  const showError = (e: unknown) => setError(e instanceof Error ? e.message : String(e));
  const refresh = useCallback(() => client.listGroups().then(setGrants).catch(showError), [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const act = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await refresh();
    } catch (e) {
      showError(e);
    }
  };

  const addGroup = (event: FormEvent) => {
    event.preventDefault();
    void act(async () => {
      await client.addGroup({ provider, role, group: group.trim(), label: label.trim() || undefined });
      setGroup("");
      setLabel("");
    });
  };

  const confirmRemoval = (grant: GroupGrant) => {
    const name = grant.label ?? grant.group;
    if (window.confirm(`Remove ${name}? Its members cannot sign in with it any more. Open sessions last until they expire.`)) {
      void act(() => client.removeGroup(grant.id));
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading accent="violet" meta={`${grants.length} groups`}>Authorized groups</SectionHeading>
        <p className="mb-4 text-sm text-muted-foreground">Members of these directory groups can sign in with the given role. Changes apply to the next sign-in. The Entra app roles ctos-admin, ctos-operator and ctos-viewer always apply and are not listed.</p>
        {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}
        {grants.length === 0 ? <p className="text-muted-foreground">No group is authorized yet.</p> : (
          <div className="border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Group</TableHead><TableHead>Directory</TableHead><TableHead>Role</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {grants.map((grant) => (
                  <TableRow key={grant.id}>
                    <TableCell>
                      {grant.label && <p className="text-sm">{grant.label}</p>}
                      <p className="font-mono text-xs break-all whitespace-normal text-muted-foreground">{grant.group}</p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{PROVIDER_NAMES[grant.provider]}</TableCell>
                    <TableCell><Badge variant="outline" className="font-mono uppercase">{grant.role}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="destructive" onClick={() => confirmRemoval(grant)}>Remove</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section>
        <SectionHeading accent="hot">Authorize a group</SectionHeading>
        <form onSubmit={addGroup} className="grid max-w-3xl gap-4 border bg-card p-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="group-id">{provider === "entra" ? "Group object id" : "Group name or DN"}</Label>
            <Input id="group-id" required maxLength={256} value={group} onChange={(event) => setGroup(event.target.value)} placeholder={provider === "entra" ? "00000000-0000-0000-0000-000000000000" : "CN or full DN"} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-label">Label (optional)</Label>
            <Input id="group-label" maxLength={64} value={label} onChange={(event) => setLabel(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-provider">Directory</Label>
            <Select value={provider} onValueChange={(value) => setProvider(value as DirectoryProviderId)}>
              <SelectTrigger id="group-provider" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PROVIDER_NAMES).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-role">Role</Label>
            <Select value={role} onValueChange={(value) => setRole(value as Role)}>
              <SelectTrigger id="group-role" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ROLES.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="justify-self-start">Authorize</Button>
        </form>
      </section>

      <ChimeSettingsSection />

      <ApiKeysPanel />
    </div>
  );
}
