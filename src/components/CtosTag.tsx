import type { ReactNode } from "react";

interface Props {
  title: string;
  children?: ReactNode;
}

/** Cyan title bar over a dark body line, the label style of the ctOS profiler. */
export function CtosTag({ title, children }: Props) {
  return (
    <span className="ctos-tag">
      <span className="ctos-tag-title">{title}</span>
      {children && <span className="ctos-tag-body">{children}</span>}
    </span>
  );
}
