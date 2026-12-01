/** Wordmark in braces, echoing the portal's logo. */
export function Logo({ className = "text-3xl" }: { className?: string }) {
  return (
    <span className={`font-display leading-none tracking-wide text-white ${className}`}>
      <span className="text-primary">{"{"}</span>CTOS<span className="text-primary">{"}"}</span>
    </span>
  );
}
