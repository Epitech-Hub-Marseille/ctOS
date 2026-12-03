import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  children: ReactNode;
  isActive?: boolean;
  disabled: boolean;
  onPointerDown: () => void;
  onPointerUp?: () => void;
  onPointerLeave?: () => void;
}

/** A large button meant to be held, used by the drive and head pads. */
export function PadButton({ label, isActive = false, ...props }: Props) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon-lg"
      className={cn("size-14 touch-none", isActive && "bg-primary text-primary-foreground hover:bg-primary")}
      aria-label={label}
      aria-pressed={isActive}
      {...props}
    />
  );
}
