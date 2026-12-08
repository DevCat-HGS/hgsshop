import { useState } from "react";
import { downloadCsv } from "@/demos/kit/csv";
import { formatDate, formatDateTime, formatMoney, matches, relativeDays } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, Empty, Field, inputClass, Panel, SearchField, Table } from "@/demos/kit/ui";
import { QuoteDocument, PRINT_CSS } from "./QuoteDocument";
import { QuoteEditor } from "./QuoteEditor";
import { StatusPill } from "./shared";
import {
  allowedTransitions,
  applyStatus,
  daysLeft,
  duplicateQuote,
  effectiveStatus,
  formatQuoteNumber,
  nextQuoteNumber,
  quoteTotals,
  STATUSES,
  STATUS_LABEL,
  validUntil,
  type Quote,
  type QuoteStatus,
} from "./data";
import type { CotizadorStore } from "./store";

/** Dónde está quien usa la sección: la lista, una cotización abierta o el editor (`id` nulo = cotización nueva). */
export type QuoteRoute = { kind: "list" } | { kind: "view"; id: string } | { kind: "edit"; id: string | null };

interface Props {
  store: CotizadorStore;
  notify: (msg: string) => void;
  route: QuoteRoute;
  onRoute: (route: QuoteRoute) => void;
  statusFilter: "all" | QuoteStatus;
  onStatusFilter: (status: "all" | QuoteStatus) => void;
}

export function Quotes({ store, notify, route, onRoute, statusFilter, onStatusFilter }: Props) {
  if (route.kind === "edit") {
    const quote = route.id ? store.quotes.find((q) => q.id === route.id) ?? null : null;
    return (
      <QuoteEditor
        key={route.id ?? "nueva"}
        store={store}
        quote={quote}
        onCancel={() => onRoute(quote ? { kind: "view", id: quote.id } : { kind: "list" })}
        onSaved={(saved, isNew) => {
          notify(isNew ? `Cotización ${formatQuoteNumber(saved.number)} creada` : "Cambios guardados");
          onRoute({ kind: "view", id: saved.id });
        }}
      />
    );
  }
  if (route.kind === "view") {
    const quote = store.quotes.find((q) => q.id === route.id);
    if (quote) return <QuoteView store={store} quote={quote} notify={notify} onRoute={onRoute} />;
  }
  return <QuoteList store={store} onRoute={onRoute} statusFilter={statusFilter} onStatusFilter={onStatusFilter} />;
}

function validityText(q: Quote, now: number) {
  const status = effectiveStatus(q, now);
  if (status !== "sent" && status !== "expired") return <span className="text-text-subtle">—</span>;
  const left = daysLeft(q, now);
  if (left < 0) return <span className="text-warning">Venció {relativeDays(validUntil(q))}</span>;
  if (left === 0) return <span className="font-semibold text-warning">Vence hoy</span>;
  return <span className={left <= 3 ? "text-warning" : ""}>{left === 1 ? "Vence mañana" : `Vence en ${left} días`}</span>;
}

function QuoteList({ store, onRoute, statusFilter, onStatusFilter }: Pick<Props, "store" | "onRoute" | "statusFilter" | "onStatusFilter">) {
  const { quotes, customers, now } = store;
  const [query, setQuery] = useState("");
  const [customerId, setCustomerId] = useState("all");
  const customerName = (id: string) => customers.find((c) => c.id === id)?.name ?? "Cliente eliminado";

  const visible = quotes
    .filter((q) => statusFilter === "all" || effectiveStatus(q, now) === statusFilter)
    .filter((q) => customerId === "all" || q.customerId === customerId)
    .filter((q) => !query || matches(`${formatQuoteNumber(q.number)} ${customerName(q.customerId)} ${q.notes} ${q.lines.map((l) => l.description).join(" ")}`, query))
    .sort((a, b) => b.number - a.number);

  function exportCsv() {
    downloadCsv(
      "cotizador-cotizaciones",
      ["Número", "Cliente", "Documento", "Fecha", "Vigente hasta", "Estado", "Líneas", "Subtotal (COP)", "Descuento general (COP)", "IVA (COP)", "Total (COP)"],
      visible.map((q) => {
        const t = quoteTotals(q);
        const c = customers.find((x) => x.id === q.customerId);
        return [formatQuoteNumber(q.number), c?.name ?? "Cliente eliminado", c?.document ?? "", formatDate(q.issuedAt), formatDate(validUntil(q)), STATUS_LABEL[effectiveStatus(q, now)], q.lines.length, t.subtotal, t.globalDiscount, t.iva, t.total];
      }),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar cotizaciones" placeholder="Número, cliente o ítem…" />
        <Field label="Estado" className="w-full sm:w-40">
          {(id) => (
            <select id={id} className={inputClass} value={statusFilter} onChange={(e) => onStatusFilter(e.target.value as "all" | QuoteStatus)}>
              <option value="all">Todos</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Cliente" className="w-full sm:w-52">
          {(id) => (
            <select id={id} className={inputClass} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="all">Todos</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="text-[13px] text-text-muted sm:ml-auto">
          {visible.length} de {quotes.length} cotizaciones
        </p>
        <Btn size="sm" onClick={exportCsv} disabled={visible.length === 0} aria-label="Exportar CSV de cotizaciones">
          Exportar CSV
        </Btn>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          {quotes.length ? (
            <Empty>Ninguna cotización coincide con los filtros.</Empty>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
              <p className="text-sm text-text-muted">Todavía no hay cotizaciones. Crea la primera con tu lista de precios.</p>
              <Btn variant="primary" onClick={() => onRoute({ kind: "edit", id: null })}>
                Nueva cotización
              </Btn>
            </div>
          )}
        </div>
      ) : (
        <Table label="Cotizaciones" head={["Número", "Cliente", "Fecha", "Vigencia", "Total", "Estado"]} minWidth="46rem">
          {visible.map((q) => (
            <tr key={q.id}>
              <th scope="row" className="font-normal whitespace-nowrap">
                <button type="button" onClick={() => onRoute({ kind: "view", id: q.id })} className="font-semibold text-text tabular-nums hover:text-brand-ink" aria-label={`Abrir ${formatQuoteNumber(q.number)}`}>
                  {formatQuoteNumber(q.number)}
                </button>
              </th>
              <td className="max-w-56 truncate">{customerName(q.customerId)}</td>
              <td className="whitespace-nowrap">{formatDate(q.issuedAt)}</td>
              <td className="whitespace-nowrap">{validityText(q, now)}</td>
              <td className="whitespace-nowrap tabular-nums">{formatMoney(quoteTotals(q).total)}</td>
              <td>
                <StatusPill status={effectiveStatus(q, now)} />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

const ACTION_LABEL: Record<string, string> = {
  "draft>sent": "Marcar como enviada",
  "sent>accepted": "Marcar como aceptada",
  "sent>rejected": "Marcar como rechazada",
  "sent>draft": "Volver a borrador",
  "accepted>sent": "Reabrir como enviada",
  "rejected>sent": "Reenviar",
  "expired>sent": "Reenviar con vigencia nueva",
  "expired>draft": "Volver a borrador",
};

function QuoteView({ store, quote, notify, onRoute }: { store: CotizadorStore; quote: Quote; notify: (msg: string) => void; onRoute: (route: QuoteRoute) => void }) {
  const { customers, business, now } = store;
  const customer = customers.find((c) => c.id === quote.customerId);
  const status = effectiveStatus(quote, now);
  const number = formatQuoteNumber(quote.number);

  function move(next: Exclude<QuoteStatus, "expired">) {
    const updated = applyStatus(quote, next, Date.now());
    if (!updated) return;
    store.setQuotes((list) => list.map((q) => (q.id === quote.id ? updated : q)));
    notify(`${number}: ${STATUS_LABEL[next].toLowerCase()}`);
  }

  function duplicate() {
    const copy = duplicateQuote(quote, uid("q"), nextQuoteNumber(store.quotes), Date.now(), () => uid("l"));
    store.setQuotes((list) => [...list, copy]);
    notify(`Duplicada como ${formatQuoteNumber(copy.number)}`);
    onRoute({ kind: "view", id: copy.id });
  }

  return (
    <div className="flex flex-col gap-4">
      <style>{PRINT_CSS}</style>
      <div className="cz-no-print flex flex-wrap items-center justify-between gap-2">
        <Btn size="sm" variant="ghost" onClick={() => onRoute({ kind: "list" })}>
          ‹ Volver a cotizaciones
        </Btn>
        <div className="flex flex-wrap gap-2">
          {status === "draft" && (
            <Btn size="sm" onClick={() => onRoute({ kind: "edit", id: quote.id })}>
              Editar
            </Btn>
          )}
          <Btn size="sm" onClick={duplicate}>
            Duplicar
          </Btn>
          <Btn size="sm" variant="primary" onClick={() => window.print()}>
            Imprimir
          </Btn>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <QuoteDocument quote={quote} customer={customer} business={business} />

        <div className="cz-no-print flex flex-col gap-4 xl:order-last">
          <Panel title="Seguimiento" className="self-start">
            <div className="flex flex-col gap-3">
              <p className="flex flex-wrap items-center gap-2 text-sm text-text">
                Estado: <StatusPill status={status} />
              </p>
              {status === "draft" ? (
                <p className="text-[13px] text-text-muted">La vigencia ({quote.validDays} días) empieza a contar cuando la envías.</p>
              ) : (
                <p className="text-[13px] text-text-muted">
                  Vigencia hasta el {formatDate(validUntil(quote))}
                  {(status === "sent" || status === "expired") && <> · {validityText(quote, now)}</>}
                </p>
              )}
              <div className="flex flex-col items-stretch gap-2">
                {allowedTransitions(status).map((next) => (
                  <Btn key={next} variant={next === "sent" || next === "accepted" ? "primary" : "secondary"} onClick={() => move(next)}>
                    {ACTION_LABEL[`${status}>${next}`]}
                  </Btn>
                ))}
              </div>
              <p className="text-[12px] text-text-subtle">En la demo, "enviada" solo cambia el estado: no se manda ningún correo ni PDF.</p>
            </div>
          </Panel>
          <Panel title="Historial" className="self-start">
            <ol aria-label="Historial de estados" className="flex flex-col gap-2 text-sm">
              {[...quote.history].reverse().map((e, i) => (
                <li key={`${e.at}-${i}`} className="flex flex-wrap items-center justify-between gap-2">
                  <StatusPill status={e.status} />
                  <span className="text-[12px] text-text-muted">{formatDateTime(e.at)}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
