import { TriangleAlert } from "lucide-react";
import { AlertDialog } from "radix-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TONES = {
  amber: { band: "bg-warning text-black", border: "border-warning", button: "bg-warning text-black hover:bg-warning/90" },
  violet: { band: "bg-violet text-white", border: "border-violet", button: "bg-violet text-white hover:bg-violet/90" },
  red: { band: "bg-destructive text-white", border: "border-destructive", button: "bg-destructive text-white hover:bg-destructive/90" },
} as const;

export interface Confirmation {
  tone: keyof typeof TONES;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/**
 * Asks before something that cannot be taken back at once, such as sending a robot off on its own.
 * Cancel has the focus, so Enter or Space pressed out of habit does nothing harmful. Y confirms.
 */
export function ConfirmDialog({ request, onClose }: { request: Confirmation | null; onClose: () => void }) {
  return (
    <AlertDialog.Root open={request !== null} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {request && <ConfirmContent request={request} onClose={onClose} />}
    </AlertDialog.Root>
  );
}

function ConfirmContent({ request, onClose }: { request: Confirmation; onClose: () => void }) {
  const tone = TONES[request.tone];
  const confirm = () => {
    request.onConfirm();
    onClose();
  };

  return (
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm" />
      <AlertDialog.Content
        className={cn("fixed top-1/2 left-1/2 z-50 w-[min(34rem,92vw)] -translate-x-1/2 -translate-y-1/2 border-4 bg-card shadow-2xl", tone.border)}
        onKeyDown={(event) => {
          if (event.code === "KeyY" && !event.repeat) confirm();
        }}
      >
        <div className={cn("flex items-center gap-4 p-5", tone.band)}>
          <TriangleAlert className="size-10 shrink-0 animate-pulse" aria-hidden />
          <AlertDialog.Title className="font-display text-4xl leading-none uppercase">{request.title}</AlertDialog.Title>
        </div>
        <AlertDialog.Description className="p-5 text-base">{request.description}</AlertDialog.Description>
        <div className="flex justify-end gap-3 p-5 pt-0">
          <AlertDialog.Cancel asChild><Button size="lg" variant="secondary">Cancel (Esc)</Button></AlertDialog.Cancel>
          <Button size="lg" className={tone.button} onClick={confirm}>{request.confirmLabel} (Y)</Button>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  );
}
