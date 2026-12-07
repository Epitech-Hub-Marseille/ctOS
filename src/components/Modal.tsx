import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "./MonoLabel";

interface Props {
  /** The small caption above the title, for example "Site or branch". */
  kind: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A window in the middle of the screen, over whatever opened it. Escape and the cross close it. */
export function Modal({ kind, title, onClose, children }: Props) {
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-40 flex max-h-[90vh] w-[min(60rem,94vw)] -translate-x-1/2 -translate-y-1/2 flex-col border-2 border-primary/60 bg-card shadow-2xl">
          <header className="flex items-start gap-3 border-b p-5">
            <div className="min-w-0 flex-1">
              <MonoLabel brackets>{kind}</MonoLabel>
              <Dialog.Title className="font-display text-4xl leading-tight break-words uppercase">{title}</Dialog.Title>
            </div>
            <Button size="icon" variant="ghost" aria-label="Close window" onClick={onClose}><X /></Button>
          </header>
          <div className="min-h-0 overflow-y-auto p-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
