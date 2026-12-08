import { formatDate, formatMoney } from "@/demos/kit/format";
import { Btn, Empty, Panel, Stat } from "@/demos/kit/ui";
import { StatusPill } from "./shared";
import { daysLeft, effectiveStatus, expiringSoon, formatQuoteNumber, percent, quoteStats, quoteTotals, STATUSES, STATUS_LABEL, validUntil, type QuoteStatus } from "./data";
import type { CotizadorStore } from "./store";

export function Dashboard({ store, onOpen, onFilter }: { store: CotizadorStore; onOpen: (id: string) => void; onFilter: (status: QuoteStatus) => void }) {
  const { quotes, customers, now } = store;
  const stats = quoteStats(quotes, now);
  const soon = expiringSoon(quotes, now, 7);
  const customerName = (id: string) => customers.find((c) => c.id === id)?.name ?? "Cliente eliminado";
  const maxValue = Math.max(1, ...STATUSES.map((s) => stats.values[s]));
  const resolved = stats.counts.accepted + stats.counts.rejected + stats.counts.expired;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Valor en juego" value={formatMoney(stats.inPlay)} detail={`${stats.counts.sent} ${stats.counts.sent === 1 ? "enviada vigente" : "enviadas vigentes"}`} />
        <Stat label="Tasa de aceptación" value={stats.acceptanceRate === null ? "—" : percent(stats.acceptanceRate)} detail={resolved ? `${stats.counts.accepted} de ${resolved} resueltas` : "Aún no hay resueltas"} tone={stats.acceptanceRate !== null && stats.acceptanceRate >= 0.5 ? "success" : undefined} />
        <Stat label="Aceptadas" value={formatMoney(stats.values.accepted)} detail={`${stats.counts.accepted} ${stats.counts.accepted === 1 ? "cotización" : "cotizaciones"}`} />
        <Stat label="Vencen en 7 días" value={soon.length} tone={soon.length ? "warning" : undefined} detail={soon.length ? "Conviene hacerles seguimiento" : "Nada urgente"} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        <Panel title="Cotizaciones por estado">
          <ul aria-label="Cotizaciones por estado" className="flex flex-col gap-1">
            {STATUSES.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => onFilter(s)} aria-label={`Ver cotizaciones: ${STATUS_LABEL[s]} (${stats.counts[s]})`} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-2 text-left hover:bg-surface-hover">
                  <span className="w-24 shrink-0">
                    <StatusPill status={s} />
                  </span>
                  <span className="w-8 shrink-0 text-sm font-semibold text-text tabular-nums">{stats.counts[s]}</span>
                  <span className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-surface-hover" aria-hidden="true">
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${(stats.values[s] / maxValue) * 100}%` }} />
                  </span>
                  <span className="ml-auto w-28 shrink-0 text-right text-sm text-text tabular-nums">{formatMoney(stats.values[s])}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Vencen pronto"
          actions={
            <Btn size="sm" variant="ghost" onClick={() => onFilter("sent")}>
              Ver enviadas
            </Btn>
          }
        >
          {soon.length ? (
            <ul className="-m-2 flex flex-col">
              {soon.map((q) => {
                const left = daysLeft(q, now);
                return (
                  <li key={q.id}>
                    <button type="button" onClick={() => onOpen(q.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-2 text-left hover:bg-surface-hover">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-text">
                          {formatQuoteNumber(q.number)} · {customerName(q.customerId)}
                        </span>
                        <span className="block text-[12px] text-text-muted">
                          {formatMoney(quoteTotals(q).total)} · hasta el {formatDate(validUntil(q))}
                        </span>
                      </span>
                      <span className={`text-sm font-semibold ${left <= 2 ? "text-warning" : "text-text-muted"}`}>{left === 0 ? "Vence hoy" : left === 1 ? "Mañana" : `En ${left} días`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No hay cotizaciones por vencer esta semana.</Empty>
          )}
        </Panel>

        <Panel title="Últimas cotizaciones" className="lg:col-span-2">
          {quotes.length ? (
            <ul className="-m-2 grid grid-cols-[minmax(0,1fr)] md:grid-cols-2">
              {[...quotes]
                .sort((a, b) => b.number - a.number)
                .slice(0, 6)
                .map((q) => (
                  <li key={q.id}>
                    <button type="button" onClick={() => onOpen(q.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-2 text-left hover:bg-surface-hover">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-text">
                          {formatQuoteNumber(q.number)} · {customerName(q.customerId)}
                        </span>
                        <span className="block text-[12px] text-text-muted">{formatMoney(quoteTotals(q).total)}</span>
                      </span>
                      <StatusPill status={effectiveStatus(q, now)} />
                    </button>
                  </li>
                ))}
            </ul>
          ) : (
            <Empty>Todavía no hay cotizaciones.</Empty>
          )}
        </Panel>
      </div>
    </div>
  );
}
