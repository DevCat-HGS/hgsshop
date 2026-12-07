import { useState } from "react";
import { formatDateTime, formatMoney } from "@/demos/kit/format";
import { Btn, Dialog, Field, FormError, inputClass } from "@/demos/kit/ui";
import { billTotals, closeBill, PAY_LABEL, parseAmount, RESTAURANT, splitByItems, splitEqual, subtotal, suggestedTip, tableLabel, TIP_PERCENT, type PayMethod, type Table } from "./data";
import type { ComandaStore } from "./store";

type Mode = "whole" | "equal" | "items";
const MODES: { id: Mode; label: string }[] = [
  { id: "whole", label: "Una sola cuenta" },
  { id: "equal", label: "Partes iguales" },
  { id: "items", label: "Por ítems" },
];
const MAX_PARTS = 12;

/*
 * Al imprimir solo queda la cuenta: en cada nivel se ocultan los hermanos de la rama que la contiene (también
 * dentro del diálogo) y sale en colores claros.
 */
const PRINT_CSS = `
@media print {
  @page { size: 80mm auto; margin: 6mm; }
  *:has(.cm-doc) { display: block !important; height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important; position: static !important; padding: 0 !important; margin: 0 !important; border: 0 !important; background: #fff !important; box-shadow: none !important; width: auto !important; max-width: none !important; }
  *:has(.cm-doc) > :not(:has(.cm-doc)):not(.cm-doc) { display: none !important; }
  .cm-doc { border: 0 !important; padding: 0 !important; background: #fff !important; color: #111 !important; font-size: 10pt; }
  .cm-doc * { color: #111 !important; border-color: #bbb !important; background: transparent !important; box-shadow: none !important; }
  .cm-no-print { display: none !important; }
}
`;

/**
 * Cuenta de una mesa: lo enviado a cocina, propina sugerida (editable), división en partes iguales o por ítems,
 * medio de pago de cada parte, cierre con liberación de la mesa y versión imprimible.
 */
export function BillDialog({ store, table, onClose, onPaid, notify }: { store: ComandaStore; table: Table | null; onClose: () => void; onPaid: () => void; notify: (msg: string) => void }) {
  return (
    <Dialog open={table !== null} onClose={onClose} title={table ? `Cuenta de ${tableLabel(store.tables, table.id)}` : "Cuenta"} wide>
      {table && <BillBody key={table.id} store={store} table={table} onClose={onClose} onPaid={onPaid} notify={notify} />}
    </Dialog>
  );
}

function BillBody({ store, table, onClose, onPaid, notify }: { store: ComandaStore; table: Table; onClose: () => void; onPaid: () => void; notify: (msg: string) => void }) {
  const { lines, tables, tickets, now } = store;
  const mine = lines.filter((l) => l.tableId === table.id);
  const billed = mine.filter((l) => l.ticketId);
  const drafts = mine.filter((l) => !l.ticketId);
  const sub = subtotal(billed);

  const [tipOn, setTipOn] = useState(true);
  const [tipText, setTipText] = useState(() => String(suggestedTip(sub)));
  const [mode, setMode] = useState<Mode>("whole");
  const [partsText, setPartsText] = useState("2");
  const [assignment, setAssignment] = useState<Record<string, number>>({});
  const [methods, setMethods] = useState<PayMethod[]>([]);
  const [error, setError] = useState("");

  const tipParsed = parseAmount(tipText);
  const tipError = !tipOn ? "" : tipParsed === null ? "Escribe la propina en pesos, solo números." : tipParsed > sub ? "La propina no puede superar el valor de la cuenta." : "";
  const tip = tipOn && tipParsed !== null && !tipError ? tipParsed : 0;
  const totals = billTotals(billed, tip);

  const partsRaw = Number(partsText);
  const partsValid = Number.isInteger(partsRaw) && partsRaw >= 2 && partsRaw <= MAX_PARTS;
  const parts = mode === "whole" ? 1 : partsValid ? partsRaw : 2;
  const amounts = mode === "items" ? splitByItems(billed, assignment, parts, tip) : splitEqual(totals.total, parts);
  const labelOf = (i: number) => (mode === "whole" ? "Cuenta completa" : `Persona ${i + 1}`);

  function pay() {
    setError("");
    if (billed.length === 0) return setError("Esta mesa todavía no tiene nada enviado a cocina.");
    if (drafts.length > 0) return setError("Hay ítems sin enviar a cocina: envíalos o quítalos antes de cobrar.");
    if (tipError) return setError(tipError);
    if (mode !== "whole" && !partsValid) return setError(`Indica entre 2 y ${MAX_PARTS} personas para dividir.`);
    const payments = amounts.map((amount, i) => ({ label: labelOf(i), method: methods[i] ?? "cash", amount })).filter((p) => p.amount > 0);
    const closed = closeBill(tables, lines, tickets, table.id, payments, tip, store.clock());
    store.setTables(closed.tables);
    store.setLines(closed.lines);
    store.setTickets(closed.tickets);
    store.setSales((list) => [...list, closed.sale]);
    notify(`Cuenta cobrada: ${formatMoney(closed.sale.total)}. Mesa liberada.`);
    onPaid();
  }

  return (
    <div className="flex flex-col gap-5">
      <style>{PRINT_CSS}</style>

      <article aria-label="Cuenta para imprimir" className="cm-doc rounded-lg border border-border bg-bg p-4 text-sm">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
          <p className="font-display text-lg text-text">{RESTAURANT}</p>
          <p className="text-[12px] text-text-muted">
            {tableLabel(tables, table.id)} · {table.guests} {table.guests === 1 ? "persona" : "personas"} · {formatDateTime(now)}
          </p>
        </header>
        {billed.length === 0 ? (
          <p className="py-4 text-text-muted">Todavía no hay nada enviado a cocina para cobrar.</p>
        ) : (
          <ul className="divide-y divide-border">
            {billed.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  {l.qty} × {l.name}
                  {l.note && <span className="block text-[12px] text-text-muted">{l.note}</span>}
                </span>
                <span className="shrink-0 tabular-nums">{formatMoney(l.price * l.qty)}</span>
              </li>
            ))}
          </ul>
        )}
        <dl className="mt-2 flex flex-col gap-1 border-t border-border pt-2">
          <Row label="Subtotal" value={formatMoney(totals.subtotal)} />
          <Row label="Propina" value={formatMoney(totals.tip)} />
          <Row label="Total" value={formatMoney(totals.total)} strong />
        </dl>
        {mode !== "whole" && (
          <ul aria-label="División de la cuenta" className="mt-3 flex flex-col gap-0.5 border-t border-border pt-2">
            {amounts.map((a, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{labelOf(i)}</span>
                <span className="tabular-nums">{formatMoney(a)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[12px] text-text-subtle">Precios con impuestos incluidos. Propina voluntaria. Cuenta de demostración, no es un documento fiscal.</p>
      </article>

      <div className="cm-no-print flex flex-col gap-5">
        <section aria-label="Propina" className="flex flex-col gap-2">
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-text">
            <input type="checkbox" checked={tipOn} onChange={(e) => setTipOn(e.target.checked)} className="size-5 accent-[var(--color-brand-ink)]" />
            Incluir propina sugerida ({TIP_PERCENT} %)
          </label>
          {tipOn && (
            <Field label="Propina (COP)" hint={`Sugerida: ${formatMoney(suggestedTip(sub))}. Puedes cambiarla.`} className="max-w-xs">
              {(id) => <input id={id} inputMode="numeric" value={tipText} onChange={(e) => setTipText(e.target.value)} aria-invalid={tipError ? true : undefined} className={`${inputClass} min-h-11`} />}
            </Field>
          )}
          <FormError>{tipError}</FormError>
        </section>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[13px] font-semibold text-text-muted">Cómo se paga</legend>
          <div className="flex flex-wrap gap-2">
            {MODES.map((m) => (
              <label key={m.id} className={`flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm font-semibold has-[:focus-visible]:outline-2 ${mode === m.id ? "bg-brand text-brand-contrast" : "bg-surface-hover text-text hover:bg-depth"}`}>
                <input type="radio" name="cm-mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="sr-only" />
                {m.label}
              </label>
            ))}
          </div>
          {mode !== "whole" && (
            <Field label="Entre cuántas personas" hint={`De 2 a ${MAX_PARTS}.`} className="max-w-xs">
              {(id) => <input id={id} type="number" inputMode="numeric" value={partsText} onChange={(e) => setPartsText(e.target.value)} aria-invalid={!partsValid ? true : undefined} className={`${inputClass} min-h-11`} />}
            </Field>
          )}
        </fieldset>

        {mode === "items" && billed.length > 0 && (
          <section aria-label="Quién paga cada ítem" className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-text">Quién paga cada ítem</h3>
            <ul className="flex flex-col gap-2">
              {billed.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-sm text-text">
                    {l.qty} × {l.name}
                  </span>
                  <select aria-label={`Quién paga ${l.name}`} value={assignment[l.id] ?? 0} onChange={(e) => setAssignment((a) => ({ ...a, [l.id]: Number(e.target.value) }))} className={`${inputClass} min-h-11 w-auto`}>
                    {Array.from({ length: parts }, (_, i) => (
                      <option key={i} value={i}>
                        Persona {i + 1}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Pagos" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-text">Pagos</h3>
          <ul className="flex flex-col gap-2">
            {amounts.map((amount, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2">
                <span className="text-sm text-text">
                  {labelOf(i)} <span className="font-semibold tabular-nums">{formatMoney(amount)}</span>
                </span>
                <select aria-label={`Medio de pago de ${labelOf(i)}`} value={methods[i] ?? "cash"} onChange={(e) => setMethods((m) => Object.assign([...m], { [i]: e.target.value as PayMethod }))} className={`${inputClass} min-h-11 w-auto`}>
                  {(Object.keys(PAY_LABEL) as PayMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PAY_LABEL[m]}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </section>

        <FormError>{error}</FormError>
        <div className="flex flex-wrap justify-end gap-2">
          <Btn variant="ghost" onClick={onClose} className="min-h-12! px-5! text-base!">
            Cerrar
          </Btn>
          <Btn onClick={() => window.print()} className="min-h-12! px-5! text-base!">
            Imprimir cuenta
          </Btn>
          <Btn variant="primary" onClick={pay} className="min-h-12! px-6! text-base!">
            Cobrar {formatMoney(totals.total)}
          </Btn>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? "text-base font-semibold text-text" : "text-text-muted"}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
