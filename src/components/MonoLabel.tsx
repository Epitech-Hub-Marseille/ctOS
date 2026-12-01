import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/** Small monospace caption in the portal's "< LABEL />" style. */
export function MonoLabel({ children, brackets = false, className }: { children: ReactNode; brackets?: boolean; className?: string }) {
  return (
    <span className={cn("font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground", className)}>
      {brackets ? <>&lt; {children} /&gt;</> : children}
    </span>
  );
}
