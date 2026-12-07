import type { ReactNode } from "react";
import { formatMoney } from "@/demos/kit/format";
import { Pill } from "@/demos/kit/ui";
import { errorId } from "./a11y";
import { STATUS_LABEL, STATUS_TONE, type AgingRow, type Status } from "./data";

export function StatusPill({ status }: { status: Status }) {
  return <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>;
}

export function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={errorId(id)} role="alert" className="text-[13px] text-danger">
      {children}
    </p>
  );
}

/**
 * Antigüedad de la cartera en barras. El texto lleva todo el dato (valor y porcentaje); la barra solo lo acompaña.
 */
export function AgingChart({ rows }: { rows: AgingRow[] }) {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.bucket.id}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="text-text">{r.bucket.label}</span>
            <span className="tabular-nums text-text">
              <span className="font-semibold">{formatMoney(r.amount)}</span>
              <span className="ml-2 text-[12px] text-text-muted">
                {total ? Math.round((r.amount / total) * 100) : 0} % · {r.count} {r.count === 1 ? "cuenta" : "cuentas"}
              </span>
            </span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2 rounded-sm bg-depth/60">
            <div className={`h-full rounded-sm ${r.bucket.id === "90+" ? "bg-danger/70" : r.bucket.id === "61-90" ? "bg-warning/60" : "bg-brand-ink/60"}`} style={{ width: `${(r.amount / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-border bg-surface px-3 py-2 text-[13px] text-text-muted">{children}</p>;
}
