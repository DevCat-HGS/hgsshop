import { useState } from "react";
import { formatMoney, startOfDay } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, inputClass, Panel } from "@/demos/kit/ui";
import { TotalsList } from "./QuoteDocument";
import { ErrField, NumInput } from "./shared";
import { bundleLines, computeTotals, hasErrors, lineTotal, nextQuoteNumber, validateQuote, type Quote, type QuoteLine } from "./data";
import type { CotizadorStore } from "./store";

const FREE = "";

function newLine(): QuoteLine {
  return { id: uid("l"), itemId: FREE, description: "", unit: "und", qty: 1, unitPrice: 0, discountPct: 0 };
}

/** Números ilegibles (campo vacío) cuentan como cero en los totales en vivo; la validación los marca al guardar. */
function safe(line: QuoteLine): QuoteLine {
  const n = (v: number) => (Number.isFinite(v) && v >= 0 ? v : 0);
  return { ...line, qty: n(line.qty), unitPrice: Math.round(n(line.unitPrice)), discountPct: Math.min(100, Math.round(n(line.discountPct))) };
}

/**
 * Editor de una cotización en borrador. Los totales se calculan en vivo con las mismas funciones puras que usa el
 * documento. Al guardar se valida cada campo; si hay errores, se muestran junto al campo y no se guarda.
 */
export function QuoteEditor({
  store,
  quote,
  onCancel,
  onSaved,
}: {
  store: CotizadorStore;
  /** Borrador que se edita, o `null` para una cotización nueva. */
  quote: Quote | null;
  onCancel: () => void;
  onSaved: (quote: Quote, isNew: boolean) => void;
}) {
  const { items, customers, business, now } = store;
  const [customerId, setCustomerId] = useState(quote?.customerId ?? "");
  const [validDays, setValidDays] = useState(quote?.validDays ?? business.validDays);
  const [globalDiscountPct, setGlobalDiscountPct] = useState(quote?.globalDiscountPct ?? 0);
  const [applyIva, setApplyIva] = useState(quote?.applyIva ?? business.applyIva);
  const [lines, setLines] = useState<QuoteLine[]>(quote?.lines ?? [newLine()]);
  const [notes, setNotes] = useState(quote?.notes ?? "");
  const [terms, setTerms] = useState(quote?.terms ?? business.terms);
  const [submitted, setSubmitted] = useState(false);
  const ivaPct = quote?.ivaPct ?? business.ivaPct;

  const draft = { customerId, validDays, globalDiscountPct, lines, notes, terms };
  const errors = validateQuote(draft, customers);
  const shown = submitted ? errors : { fields: {}, lines: {} };
  const totals = computeTotals(lines.map(safe), Math.min(100, Math.max(0, Number.isFinite(globalDiscountPct) ? Math.round(globalDiscountPct) : 0)), applyIva, ivaPct);

  function updateLine(id: string, change: Partial<QuoteLine>) {
    setLines((list) => list.map((l) => (l.id === id ? { ...l, ...change } : l)));
  }

  /** Agrega las líneas de un paquete; si solo hay una línea vacía (la de partida), la reemplaza. */
  function addBundle(bundleId: string) {
    const bundle = store.bundles.find((b) => b.id === bundleId);
    if (!bundle) return;
    const added = bundleLines(bundle, items, () => uid("l"));
    if (added.length === 0) return;
    setLines((list) => {
      const onlyBlank = list.length === 1 && !list[0].description.trim() && list[0].itemId === FREE && !list[0].unitPrice;
      return onlyBlank ? added : [...list, ...added];
    });
  }

  function pickItem(line: QuoteLine, itemId: string) {
    const item = items.find((i) => i.id === itemId);
    if (!item) return updateLine(line.id, { itemId: FREE });
    updateLine(line.id, { itemId: item.id, description: item.name, unit: item.unit, unitPrice: item.price });
  }

  function save() {
    setSubmitted(true);
    if (hasErrors(errors)) return;
    const base = { customerId, validDays, globalDiscountPct, lines: lines.map((l) => ({ ...l, description: l.description.trim(), unit: l.unit.trim() })), applyIva, ivaPct, notes: notes.trim(), terms: terms.trim() };
    const saved: Quote = quote
      ? { ...quote, ...base }
      : {
          ...base,
          id: uid("q"),
          number: nextQuoteNumber(store.quotes),
          issuedAt: startOfDay(now),
          status: "draft",
          history: [{ status: "draft", at: now }],
        };
    store.setQuotes((list) => (quote ? list.map((q) => (q.id === quote.id ? saved : q)) : [...list, saved]));
    onSaved(saved, !quote);
  }

  const errorCount = Object.keys(shown.fields).length + Object.keys(shown.lines).length;

  return (
    <form
      noValidate
      aria-label={quote ? "Editar cotización" : "Nueva cotización"}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4"
    >
      {submitted && errorCount > 0 && (
        <p role="alert" className="rounded-md bg-danger-muted px-3 py-2 text-sm font-semibold text-danger">
          Revisa los campos marcados para poder guardar.
        </p>
      )}

      <Panel title="Datos de la cotización">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ErrField label="Cliente" error={shown.fields.customerId} className="sm:col-span-2">
            {({ id, invalid, describedBy }) => (
              <select id={id} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Elige un cliente…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </ErrField>
          <ErrField label="Vigencia (días)" error={shown.fields.validDays}>
            {({ id, invalid, describedBy }) => <NumInput id={id} value={validDays} onChange={setValidDays} invalid={invalid} describedBy={describedBy} />}
          </ErrField>
          <ErrField label="Descuento general (%)" error={shown.fields.globalDiscountPct}>
            {({ id, invalid, describedBy }) => <NumInput id={id} value={globalDiscountPct} onChange={setGlobalDiscountPct} invalid={invalid} describedBy={describedBy} />}
          </ErrField>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-text">
          <input type="checkbox" checked={applyIva} onChange={(e) => setApplyIva(e.target.checked)} className="size-4 pointer-coarse:size-6 accent-[var(--color-brand-ink)]" />
          Sumar IVA ({ivaPct} %)
        </label>
        {customers.length === 0 && <p className="mt-3 text-[13px] text-warning">Todavía no hay clientes: créalos primero en la sección Clientes.</p>}
      </Panel>

      <Panel
        title="Líneas"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {store.bundles.length > 0 && (
              <select
                aria-label="Agregar un paquete"
                className={`${inputClass} w-auto py-1 text-[13px]`}
                value=""
                onChange={(e) => addBundle(e.target.value)}
              >
                <option value="">Agregar paquete…</option>
                {store.bundles.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
            <Btn size="sm" onClick={() => setLines((list) => [...list, newLine()])}>
              Agregar línea
            </Btn>
          </div>
        }
      >
        {shown.fields.lines && (
          <p role="alert" className="mb-3 text-[13px] text-danger">
            {shown.fields.lines}
          </p>
        )}
        {lines.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-muted">Aún no hay líneas. Agrega un ítem de tu lista de precios o una línea libre.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {lines.map((line, index) => {
              const e = shown.lines[line.id] ?? {};
              const n = index + 1;
              return (
                <li key={line.id} aria-label={`Línea ${n}`} className="rounded-lg border border-border bg-bg-raised p-3">
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-12">
                    <ErrField label={`Ítem (línea ${n})`} className="col-span-2 lg:col-span-4">
                      {({ id }) => (
                        <select id={id} className={inputClass} value={line.itemId} onChange={(ev) => pickItem(line, ev.target.value)}>
                          <option value={FREE}>Línea libre</option>
                          {items.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name} · {formatMoney(i.price)}/{i.unit}
                            </option>
                          ))}
                        </select>
                      )}
                    </ErrField>
                    <ErrField label={`Descripción (línea ${n})`} error={e.description} className="col-span-2 lg:col-span-8">
                      {({ id, invalid, describedBy }) => (
                        <input
                          id={id}
                          aria-invalid={invalid || undefined}
                          aria-describedby={describedBy}
                          className={`${inputClass} aria-invalid:border-danger`}
                          value={line.description}
                          onChange={(ev) => updateLine(line.id, { description: ev.target.value })}
                          autoComplete="off"
                        />
                      )}
                    </ErrField>
                    <ErrField label={`Cantidad (línea ${n})`} error={e.qty} className="lg:col-span-3">
                      {({ id, invalid, describedBy }) => <NumInput id={id} decimal value={line.qty} onChange={(v) => updateLine(line.id, { qty: v })} invalid={invalid} describedBy={describedBy} />}
                    </ErrField>
                    <ErrField label={`Unidad (línea ${n})`} error={e.unit} className="lg:col-span-2">
                      {({ id, invalid, describedBy }) => (
                        <input
                          id={id}
                          aria-invalid={invalid || undefined}
                          aria-describedby={describedBy}
                          className={`${inputClass} aria-invalid:border-danger`}
                          key={`${line.id}-${line.itemId}`}
                          defaultValue={line.unit}
                          onChange={(ev) => updateLine(line.id, { unit: ev.target.value })}
                          autoComplete="off"
                        />
                      )}
                    </ErrField>
                    <ErrField label={`Precio unitario (línea ${n})`} error={e.unitPrice} className="lg:col-span-4">
                      {({ id, invalid, describedBy }) => (
                        <NumInput key={`${line.id}-${line.itemId}`} id={id} value={line.unitPrice} onChange={(v) => updateLine(line.id, { unitPrice: v })} invalid={invalid} describedBy={describedBy} />
                      )}
                    </ErrField>
                    <ErrField label={`Descuento % (línea ${n})`} error={e.discountPct} className="lg:col-span-3">
                      {({ id, invalid, describedBy }) => <NumInput id={id} value={line.discountPct} onChange={(v) => updateLine(line.id, { discountPct: v })} invalid={invalid} describedBy={describedBy} />}
                    </ErrField>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                    <p className="text-sm text-text-muted">
                      Total de la línea: <span className="font-semibold text-text tabular-nums">{formatMoney(lineTotal(safe(line)))}</span>
                    </p>
                    <Btn size="sm" variant="ghost" onClick={() => setLines((list) => list.filter((l) => l.id !== line.id))} aria-label={`Quitar la línea ${n}`}>
                      Quitar
                    </Btn>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Notas y condiciones">
          <div className="flex flex-col gap-4">
            <ErrField label="Notas para el cliente" error={shown.fields.notes} hint="Opcional. Salen en la cotización.">
              {({ id, invalid, describedBy }) => <textarea id={id} rows={2} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={notes} onChange={(e) => setNotes(e.target.value)} />}
            </ErrField>
            <ErrField label="Condiciones" error={shown.fields.terms} hint="Vienen de Ajustes; puedes cambiarlas solo en esta cotización.">
              {({ id, invalid, describedBy }) => <textarea id={id} rows={3} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={terms} onChange={(e) => setTerms(e.target.value)} />}
            </ErrField>
          </div>
        </Panel>
        <Panel title="Totales" className="self-start">
          <TotalsList totals={totals} globalDiscountPct={Number.isFinite(globalDiscountPct) ? Math.round(globalDiscountPct) : 0} applyIva={applyIva} ivaPct={ivaPct} />
        </Panel>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Btn variant="ghost" onClick={onCancel}>
          Cancelar
        </Btn>
        <Btn variant="primary" type="submit">
          Guardar borrador
        </Btn>
      </div>
    </form>
  );
}
