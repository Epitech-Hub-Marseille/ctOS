import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Prefab } from "@/lib/ports";

const MAX_SHOWN = 8;

/** Finds a UniFi model by name or part number. The list is only loaded once somebody types. */
export function PrefabSearch({ onChoose }: { onChoose: (prefab: Prefab) => void }) {
  const [query, setQuery] = useState("");
  const [prefabs, setPrefabs] = useState<Prefab[]>([]);
  const isTyping = query.trim().length > 1;

  useEffect(() => {
    if (isTyping && prefabs.length === 0) void import("@/data/unifi.json").then((data) => setPrefabs(data.default.prefabs as unknown as Prefab[]));
  }, [isTyping, prefabs.length]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = isTyping ? prefabs.filter((prefab) => words.every((word) => `${prefab.name} ${prefab.sku}`.toLowerCase().includes(word))) : [];

  return (
    <div className="space-y-1">
      <Input aria-label="Search a UniFi model" placeholder="UniFi model, e.g. pro 24 poe" value={query} onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()} />
      {matches.slice(0, MAX_SHOWN).map((prefab) => (
        <Button key={prefab.name} type="button" size="sm" variant="ghost" className="h-auto w-full justify-between gap-2 py-1 text-left whitespace-normal"
          onClick={() => { onChoose(prefab); setQuery(""); }}>
          <span>{prefab.name}</span>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">{prefab.ports.reduce((total, [, count]) => total + count, 0)} ports</span>
        </Button>
      ))}
      {matches.length > MAX_SHOWN && <p className="text-xs text-muted-foreground">{matches.length - MAX_SHOWN} more, type more to narrow down.</p>}
    </div>
  );
}
