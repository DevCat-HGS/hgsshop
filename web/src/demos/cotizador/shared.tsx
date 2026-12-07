import { useId, useState, type ReactNode } from "react";
import { inputClass, Pill } from "@/demos/kit/ui";
import { parseInput, showNumber } from "./numbers";
import { STATUS_LABEL, STATUS_TONE, type QuoteStatus } from "./data";

/** Campo con etiqueta, ayuda y error ligado al control (`aria-invalid` y `aria-describedby` los pone quien lo usa). */
export function ErrField({
  label,
  error,
  hint,
  className = "",
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  /** Recibe el id del control, el del mensaje de error y si hay error. */
  children: (props: { id: string; invalid: boolean; describedBy: string | undefined }) => ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold text-text-muted">
        {label}
      </label>
      {children({ id, invalid: Boolean(error), describedBy: error ? errorId : undefined })}
      {error ? (
        <p id={errorId} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="text-[12px] text-text-subtle">{hint}</p>
      )}
    </div>
  );
}

export function StatusPill({ status }: { status: QuoteStatus }) {
  return <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>;
}

/**
 * Campo numérico en texto (con teclado numérico en el móvil). Guarda lo que se escribe tal cual para no pelear con
 * el cursor y avisa el número; vacío o ilegible avisa `NaN`, que la validación marca. Para cambiar el valor desde
 * fuera, cambia su `key`.
 */
export function NumInput({
  value,
  onChange,
  id,
  label,
  invalid,
  describedBy,
  decimal = false,
  className = "",
}: {
  value: number;
  onChange: (value: number) => void;
  id?: string;
  label?: string;
  invalid?: boolean;
  describedBy?: string;
  decimal?: boolean;
  className?: string;
}) {
  const [text, setText] = useState(showNumber(value));
  return (
    <input
      id={id}
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      inputMode={decimal ? "decimal" : "numeric"}
      autoComplete="off"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseInput(e.target.value));
      }}
      className={`${inputClass} tabular-nums aria-invalid:border-danger ${className}`}
    />
  );
}
