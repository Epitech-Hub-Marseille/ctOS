import type { ActionSpec, ParamSpec } from "@ctos/contract";
import { Button, NumberInput, Select, Stack, Switch, Text, TextInput } from "@mantine/core";
import { useState } from "react";
import { parseFormValues, type RawFormValues } from "../lib/commandParams";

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
    <Stack gap="sm">
      <Text size="sm" c="dimmed">{action.description}</Text>
      {action.params.map((spec) => (
        <ParamField key={spec.name} spec={spec} value={values[spec.name]} error={errors[spec.name]} onChange={setValue} />
      ))}
      {serverError && <Text size="sm" c="red">{serverError}</Text>}
      <Button onClick={submit} loading={isSending} w="fit-content">
        Send {action.label.toLowerCase()}
      </Button>
    </Stack>
  );
}

interface FieldProps {
  spec: ParamSpec;
  value: string | boolean | undefined;
  error?: string;
  onChange: (name: string, value: string | boolean) => void;
}

function ParamField({ spec, value, error, onChange }: FieldProps) {
  const label = `${spec.name}${spec.required ? " *" : ""}`;
  const description = spec.description;

  if (spec.type === "boolean") {
    return <Switch label={label} description={description} checked={value === true} onChange={(e) => onChange(spec.name, e.currentTarget.checked)} />;
  }
  if (spec.type === "enum") {
    return (
      <Select
        label={label}
        description={description}
        data={spec.options ?? []}
        value={typeof value === "string" ? value : null}
        onChange={(next) => onChange(spec.name, next ?? "")}
        error={error}
      />
    );
  }
  if (spec.type === "number") {
    return (
      <NumberInput
        label={label}
        description={`${description}${spec.min !== undefined ? ` (${spec.min} to ${spec.max})` : ""}`}
        value={typeof value === "string" && value !== "" ? Number(value) : ""}
        onChange={(next) => onChange(spec.name, String(next))}
        error={error}
      />
    );
  }
  return (
    <TextInput label={label} description={description} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(spec.name, e.currentTarget.value)} error={error} />
  );
}
