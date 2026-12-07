import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOrganisation } from "@/hooks/useOrganisation";
import { useSiteInfrastructure } from "@/hooks/useSiteInfrastructure";
import { removeAsset, updateAsset } from "@/lib/infrastructure";
import { withoutMissingPorts } from "@/lib/ports";
import { useFleet } from "@/state/FleetProvider";
import { AssetPanel } from "./AssetPanel";
import { NetworkMap } from "./NetworkMap";
import { LabelledSelect } from "./LabelledSelect";
import { PlanEditor } from "./PlanEditor";
import { AccessDenied } from "./Restricted";
import { RackView } from "./RackView";

/** One site seen three ways: where things are, what is in the racks, and how it is wired. */
export function InfrastructureView({ initialSiteId = "", onManageSites }: { initialSiteId?: string; onManageSites: () => void }) {
  const { units } = useOrganisation();
  const sites = units.filter((unit) => unit.kind === "site");
  const [chosen, setChosen] = useState(initialSiteId);
  const site = sites.find((candidate) => candidate.id === chosen) ?? sites[0];

  if (!site) {
    return (
      <p className="text-muted-foreground">
        Infrastructure belongs to a site. <button type="button" className="underline" onClick={onManageSites}>Create a site first</button>.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <div className="max-w-xs"><LabelledSelect label="Site" value={site.id} onChange={(id) => setChosen(id ?? "")} options={sites.map((s) => [s.id, s.name])} /></div>
      {site.restricted ? <AccessDenied /> : <SiteEditor key={site.id} siteId={site.id} />}
    </div>
  );
}

function SiteEditor({ siteId }: { siteId: string }) {
  const { user } = useFleet();
  const { doc, problem, change } = useSiteInfrastructure(siteId);
  const [selected, setSelected] = useState<string | null>(null);
  const canEdit = user.role === "admin";
  const asset = doc?.assets.find((candidate) => candidate.id === selected);

  if (!doc) return <p className="text-muted-foreground">{problem ?? "Loading…"}</p>;
  const view = { doc, canEdit, change, selected, onSelect: setSelected };

  return (
    <>
      {problem && <Alert variant="destructive"><AlertDescription>{problem}</AlertDescription></Alert>}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <Tabs defaultValue="plans" className="min-w-0 flex-1">
          <TabsList variant="line" className="justify-start bg-transparent">
            <TabsTrigger value="plans">Building plans</TabsTrigger>
            <TabsTrigger value="racks">Server racks</TabsTrigger>
            <TabsTrigger value="network">Network map</TabsTrigger>
          </TabsList>
          <TabsContent value="plans" className="pt-3"><PlanEditor siteId={siteId} {...view} /></TabsContent>
          <TabsContent value="racks" className="pt-3"><RackView {...view} /></TabsContent>
          <TabsContent value="network" className="pt-3"><NetworkMap {...view} /></TabsContent>
        </Tabs>
        {/* The column is always there: appearing on a click would resize the plan or map in the middle of a drag. */}
        <div className="w-full shrink-0 lg:w-72">
          {asset ? (
            // Remounted when the entry changes elsewhere, so the form never shows stale values.
            <AssetPanel key={JSON.stringify(asset)} asset={asset} racks={doc.assets.filter((a) => a.kind === "rack" && a.id !== asset.id)} canEdit={canEdit}
              onSave={(patch) => change((current) => {
                const next = updateAsset(current, asset.id, patch);
                return { ...next, links: withoutMissingPorts(next.links, next.assets.find((a) => a.id === asset.id)!) };
              })}
              onRemove={() => { change((current) => removeAsset(current, asset.id)); setSelected(null); }}
              onClose={() => setSelected(null)} />
          ) : <p className="border border-dashed p-4 text-sm text-muted-foreground">Select a piece of equipment to see its details.</p>}
        </div>
      </div>
    </>
  );
}
