import { cn } from "@/lib/utils";

/** Shown instead of a takeover notice while an AI agent drives a device: a blinking orange pin. */
export function AgentPin({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-agent", className)}>
      <span className="size-2.5 rounded-full bg-agent motion-safe:animate-[agent-blink_0.7s_ease-in-out_infinite_alternate]" aria-hidden />
      AI · {name}
    </span>
  );
}
