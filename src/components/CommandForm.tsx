import type { ActionSpec, ParamSpec } from "@ctos/contract";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { parseFormValues, type RawFormValues } from "@/lib/commandParams";

interface Props {
  action: ActionSpec;
  onSubmit: (params: ReturnType<typeof parseFormValues>["params"]) => Promise<void>;
}

/** Form generated from the parameter specs a device advertises, so new actions need no UI code. */
export function CommandForm({ action, onSubmit }: Props) {
  const [values, setValues] = useState<RawFormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const setValue = (name: string, value: string | boolean) => setValues((previous) => ({ ...previous, [name]: value }));

  const submit = async () => {
    const parsed = parseFormValues(action, values);
    setErrors(parsed.errors);
    if (Object.keys(parsed.errors).length > 0) return;
    setIsSending(true);
    setServerError(null);
    try {
      await onSubmit(parsed.params);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Command failed");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <p className="text-sm text-muted-foreground">{action.description}</p>
      {action.params.map((spec) => (
        <ParamField key={spec.name} spec={spec} value={values[spec.name]} error={errors[spec.name]} onChange={setValue} />
      ))}
      {serverError && <p role="alert" className="text-sm text-destructive">{serverError}</p>}
      <Button type="submit" disabled={isSending}>{isSending ? "Sending…" : `Send ${action.label.toLowerCase()}`}</Button>
    </form>
  );
}

interface FieldProps {
  spec: ParamSpec;
  value: string | boolean | undefined;
  error?: string;
  onChange: (name: string, value: string | boolean) => void;
}

function ParamField({ spec, value, error, onChange }: FieldProps) {
  const id = `param-${spec.name}`;
  const hint = spec.type === "number" && spec.min !== undefined ? `${spec.description} (${spec.min} to ${spec.max})` : spec.description;

  if (spec.type === "boolean") {
    return (
      <div className="flex items-center justify-between gap-4">
        <div><Label htmlFor={id}>{spec.name}</Label><p className="text-xs text-muted-foreground">{hint}</p></div>
        <Switch id={id} checked={value === true} onCheckedChange={(checked) => onChange(spec.name, checked)} />
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{spec.name}{spec.required ? " *" : ""}</Label>
      {spec.type === "enum" ? (
        <Select value={typeof value === "string" ? value : ""} onValueChange={(next) => onChange(spec.name, next)}>
          <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Choose…" /></SelectTrigger>
          <SelectContent>{spec.options?.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
        </Select>
      ) : (
        <Input id={id} type={spec.type === "number" ? "number" : "text"} step="any" value={typeof value === "string" ? value : ""} onChange={(event) => onChange(spec.name, event.target.value)} aria-invalid={Boolean(error)} />
      )}
      <p className="text-xs text-muted-foreground">{hint}</p>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
