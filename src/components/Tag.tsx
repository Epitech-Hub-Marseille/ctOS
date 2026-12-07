import { RESTRICTED_NAME } from "@ctos/contract";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const COLORS = {
  green: "bg-success text-black",
  yellow: "bg-warning text-black",
  violet: "bg-violet text-white",
  blue: "bg-primary text-primary-foreground",
  grey: "bg-secondary text-foreground",
} as const;

/** Filled hashtag-style label, like the project tags in the portal. */
export function Tag({ color = "grey", children }: { color?: keyof typeof COLORS; children: ReactNode }) {
  return (
    <span className={cn("px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider", COLORS[color])}>
    {children === RESTRICTED_NAME ? <Lock className="mr-1 inline size-3" aria-hidden /> : "#"}{children}
    </span>
  );
}
