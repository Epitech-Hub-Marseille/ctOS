import { cn } from "@/lib/utils";

/** The ctOS wordmark, for dark backgrounds. Set the size with a height class. */
export function Logo({ className }: { className?: string }) {
  return <img src="/brand/ctos-wordmark.svg" alt="ctOS" className={cn("h-7 w-auto", className)} />;
}
