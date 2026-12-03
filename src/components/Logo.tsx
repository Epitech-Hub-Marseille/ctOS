import { cn } from "@/lib/utils";

/** The ctOS wordmark, for dark backgrounds. Set the size with a height class. */
export function Logo({ className }: { className?: string }) {
  return <img src="/brand/ctos-wordmark.svg" alt="ctOS" className={cn("h-7 w-auto", className)} />;
}

/** The mark of ctZNOS, the people the robots may recognise. For dark backgrounds. */
export function ZnosLogo({ className }: { className?: string }) {
  return <img src="/brand/ctznos-wordmark.svg" alt="ctZNOS, Identity Recognition System" className={cn("h-16 w-auto", className)} />;
}
