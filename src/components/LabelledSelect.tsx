import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NONE = "-";

interface Props {
  label: string;
  value: string | undefined;
  /** Pairs of value and what is shown. */
  options: string[][];
  onChange: (value: string | undefined) => void;
  /** Offers an empty choice with this text. */
  none?: string;
}

/** A labelled select, with the "nothing" choice the select component has no value for. */
export function LabelledSelect({ label, value, options, onChange, none }: Props) {
  const id = useId();
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value ?? (none ? NONE : "")} onValueChange={(next) => onChange(next === NONE ? undefined : next)}>
        <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Choose…" /></SelectTrigger>
        <SelectContent>
          {none && <SelectItem value={NONE}>{none}</SelectItem>}
          {options.map(([key, text]) => <SelectItem key={key} value={key!}>{text}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
