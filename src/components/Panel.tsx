import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

/** The portal's flat grey panel: shadcn Card with the rounded corners and shadow taken off. */
export function Panel({ className, ...props }: ComponentProps<typeof Card>) {
  return <Card className={cn("gap-3 rounded-md py-4 shadow-none", className)} {...props} />;
}
