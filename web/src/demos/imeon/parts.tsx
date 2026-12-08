import type { InputHTMLAttributes, ReactNode } from "react";
import { Btn, Field, inputClass, Pill } from "@/demos/kit/ui";
import { errorId, invalid } from "./a11y";
import { CONDITION_LABEL, STATUS_LABEL, STATUS_TONE, type Condition, type DeviceStatus } from "./data";

export function StatusPill({ status }: { status: DeviceStatus }) {
  return <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>;
}

export function ConditionPill({ condition }: { condition: Condition }) {
  return <Pill tone={condition === "nuevo" ? "brand" : "neutral"}>{CONDITION_LABEL[condition]}</Pill>;
}

export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={errorId(id)} role="alert" className="text-[13px] text-danger">
      {children}
    </p>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-border bg-surface px-3 py-2 text-[13px] text-text-muted">{children}</p>;
}

/** El IMEI en cifras de ancho fijo, para que se lea y se compare con facilidad. */
export function Imei({ value }: { value: string }) {
  return <span className="font-mono text-[13px] tracking-tight tabular-nums">{value}</span>;
}

/** Campo de texto con etiqueta y mensaje de error enlazado. */
export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  className,
  ...input
}: { label: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; className?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id) => (
        <>
          <input id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" {...input} {...invalid(id, error)} />
          <FieldError id={id}>{error}</FieldError>
        </>
      )}
    </Field>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  error,
  className,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Field label={label} className={className}>
      {(id) => (
        <>
          <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} {...invalid(id, error)}>
            {children}
          </select>
          <FieldError id={id}>{error}</FieldError>
        </>
      )}
    </Field>
  );
}

export function FormActions({ onCancel, submit, danger = false }: { onCancel: () => void; submit: string; danger?: boolean }) {
  return (
    <div className="flex justify-end gap-2">
      <Btn variant="ghost" onClick={onCancel}>
        Cancelar
      </Btn>
      <Btn variant={danger ? "danger" : "primary"} type="submit">
        {submit}
      </Btn>
    </div>
  );
}