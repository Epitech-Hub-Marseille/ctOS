import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { MonoLabel } from "./MonoLabel";

const ACCENTS = { hot: "bg-hot", violet: "bg-violet", primary: "bg-primary", success: "bg-success" } as const;

/** Coloured bar, condensed title, a hairline and an optional caption on the right. */
export function SectionHeading({ children, accent = "hot", meta }: { children: ReactNode; accent?: keyof typeof ACCENTS; meta?: ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className={cn("h-5 w-1.5", ACCENTS[accent])} />
      <h2 className="text-2xl leading-none">{children}</h2>
      <span className="h-px flex-1 bg-border" />
      {meta && <MonoLabel>{meta}</MonoLabel>}
    </div>
  );
}
