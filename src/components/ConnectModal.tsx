import type { Asset, AssetLink, LinkMedium } from "@ctos/contract";
import { Cable } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { MEDIA } from "@/lib/infrastructure";
import { freePorts, PORT_TYPES } from "@/lib/ports";
import { TextField } from "./Fields";
import { LabelledSelect } from "./LabelledSelect";
import { Modal } from "./Modal";

interface Props {
  from: Asset;
  to: Asset;
  links: AssetLink[];
  medium: LinkMedium;
  onConnect: (details: Pick<AssetLink, "fromPort" | "toPort" | "medium" | "label">) => void;
  onClose: () => void;
}

/** Which port of each end the cable goes into. */
export function ConnectModal({ from, to, links, medium: suggested, onConnect, onClose }: Props) {
  const ends = [from, to].map((asset) => ({ asset, ports: freePorts(asset, links) }));
  const [fromPort, setFromPort] = useState<string | undefined>(ends[0]!.ports[0]?.id);
  const [toPort, setToPort] = useState<string | undefined>(ends[1]!.ports[0]?.id);
  const [medium, setMedium] = useState<LinkMedium>(suggested);
  const [label, setLabel] = useState("");

  const choosePort = (end: number, id: string | undefined) => {
    (end === 0 ? setFromPort : setToPort)(id);
    const port = ends[end]!.ports.find((candidate) => candidate.id === id);
    // The cable follows from the socket: a console port takes a console cable, a cage usually fiber.
    if (port) setMedium(PORT_TYPES[port.type].medium);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onConnect({ fromPort, toPort, medium, label: label.trim() || undefined });
  };

  return (
    <Modal kind="New connection" title={`${from.name} to ${to.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {ends.map(({ asset, ports }, end) => (
          <div key={asset.id}>
            {asset.ports?.length ? (
              <LabelledSelect label={`Port on ${asset.name}`} value={end === 0 ? fromPort : toPort} none="Not noted" onChange={(id) => choosePort(end, id)}
                options={ports.map((port) => [port.id, `${port.name} · ${PORT_TYPES[port.type].label}${port.role ? ` · ${port.role}` : ""}`])} />
            ) : <p className="text-sm text-muted-foreground">{asset.name} has no ports recorded.</p>}
            {asset.ports?.length && ports.length === 0 ? <p className="text-sm text-warning">Every port of {asset.name} is in use.</p> : null}
          </div>
        ))}
        <LabelledSelect label="Link type" value={medium} onChange={(next) => setMedium(next as LinkMedium)} options={Object.entries(MEDIA).map(([id, m]) => [id, m.label])} />
        <TextField label="Note (VLAN, cable number…)" maxLength={40} value={label} onChange={setLabel} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit"><Cable /> Connect</Button>
        </div>
      </form>
    </Modal>
  );
}
