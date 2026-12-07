import type { ProfileRequest } from "@ctos/contract";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MonoLabel } from "./MonoLabel";

const KINDS: Record<ProfileRequest["kind"], string> = {
  recognition: "Face recognition",
  deletion: "Profile deletion",
  face_removed: "Face removed",
};

const STATUS_STYLE: Record<ProfileRequest["status"], string> = {
  open: "border-l-warning",
  done: "border-l-success",
  declined: "border-l-destructive",
  cancelled: "border-l-border",
};

/** One line of the record of requests and deletions. */
export function RequestLine({ request, showName = false, children }: { request: ProfileRequest; showName?: boolean; children?: ReactNode }) {
  return (
    <li className={cn("space-y-2 border border-l-4 bg-card p-3", STATUS_STYLE[request.status])}>
      <div>
        <p className="text-sm font-semibold">{KINDS[request.kind]}{showName && ` · ${request.personName}`}</p>
        <MonoLabel>
          {new Date(request.requestedAt).toLocaleString()} by {request.requestedBy}
          {request.handledBy ? ` · ${request.status} by ${request.handledBy}, ${new Date(request.handledAt!).toLocaleString()}` : " · waiting"}
        </MonoLabel>
      </div>
      {children}
    </li>
  );
}
