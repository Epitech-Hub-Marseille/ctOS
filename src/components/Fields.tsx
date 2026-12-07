import { ExternalLink, Plus, X } from "lucide-react";
import { useId, type ComponentProps } from "react";
import type { DocumentPage, ResourceLink } from "@ctos/contract";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** A labelled input. */
export function TextField({ label, className, value, onChange, ...input }: { label: string; value: string; onChange: (value: string) => void } & Omit<ComponentProps<"input">, "onChange" | "value">) {
  const id = useId();
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} {...input} />
    </div>
  );
}

export function TextArea({ label, value, onChange, rows = 4, maxLength = 2000 }: { label: string; value: string; onChange: (value: string) => void; rows?: number; maxLength?: number }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <textarea id={id} rows={rows} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-md border bg-transparent p-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" />
    </div>
  );
}

/** Where things are kept: a label and a web address, share path or cabinet. */
export function LinksEditor({ links, onChange }: { links: ResourceLink[]; onChange: (links: ResourceLink[]) => void }) {
  const set = (index: number, patch: Partial<ResourceLink>) => onChange(links.map((link, i) => (i === index ? { ...link, ...patch } : link)));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Links and where files are kept</legend>
      {links.map((link, index) => (
        <div key={index} className="flex gap-2">
          <Input className="w-1/3" aria-label={`Link ${index + 1} name`} placeholder="Contract folder" maxLength={80} value={link.label} onChange={(event) => set(index, { label: event.target.value })} />
          <Input aria-label={`Link ${index + 1} location`} placeholder="https://…, \\server\share or cabinet B2" maxLength={500} value={link.url} onChange={(event) => set(index, { url: event.target.value })} />
          <Button type="button" size="icon" variant="ghost" aria-label={`Remove link ${index + 1}`} onClick={() => onChange(links.filter((_, i) => i !== index))}><X /></Button>
        </div>
      ))}
      <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...links, { label: "", url: "" }])}><Plus /> Add a link</Button>
    </fieldset>
  );
}

/** Only http and https addresses are opened. Anything else, a path or a cabinet, is shown as text. */
export function LinkList({ links }: { links: ResourceLink[] }) {
  if (links.length === 0) return <p className="text-sm text-muted-foreground">No link recorded.</p>;
  return (
    <ul className="space-y-2">
      {links.map((link, index) => (
        <li key={index} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border bg-background p-3 text-sm">
          <span className="font-semibold">{link.label}</span>
          {/^https?:\/\//i.test(link.url)
            ? <a href={link.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 break-all text-primary underline">{link.url} <ExternalLink className="size-3" /></a>
            : <span className="font-mono text-xs break-all text-muted-foreground">{link.url}</span>}
        </li>
      ))}
    </ul>
  );
}

export function DocumentsEditor({ documents, onChange }: { documents: DocumentPage[]; onChange: (documents: DocumentPage[]) => void }) {
  const set = (index: number, patch: Partial<DocumentPage>) => onChange(documents.map((page, i) => (i === index ? { ...page, ...patch } : page)));
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Documentation</legend>
      {documents.map((page, index) => (
        <div key={index} className="space-y-2 border p-3">
          <div className="flex gap-2">
            <Input aria-label={`Page ${index + 1} title`} placeholder="Title" maxLength={120} value={page.title} onChange={(event) => set(index, { title: event.target.value })} />
            <Button type="button" size="icon" variant="ghost" aria-label={`Remove page ${index + 1}`} onClick={() => onChange(documents.filter((_, i) => i !== index))}><X /></Button>
          </div>
          <TextArea label={`Page ${index + 1} text`} rows={10} maxLength={20000} value={page.body} onChange={(body) => set(index, { body })} />
        </div>
      ))}
      <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...documents, { title: "", body: "" }])}><Plus /> Add a page</Button>
    </fieldset>
  );
}
