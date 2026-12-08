import { formatMoney } from "@/demos/kit/format";
import { Btn, Empty, Panel, Stat } from "@/demos/kit/ui";
import { agingBuckets, collectedInMonth, debtorName, dueThisWeek, duePhrase, daysBetween, formatDay, invoiceCode, balance, topDebtors, totalOverdue, totalReceivable, type Invoice } from "./data";
import { AgingChart } from "./parts";
import type { CarteraStore } from "./store";

export function Dashboard({ store, onOpenInvoice, onOpenDebtor, onGo }: { store: CarteraStore; onOpenInvoice: (id: string) => void; onOpenDebtor: (id: string) => void; onGo: (view: "cuentas") => void }) {
  const { invoices, debtors, today } = store;
  const receivable = totalReceivable(invoices);
  const overdue = totalOverdue(invoices, today);
  const collected = collectedInMonth(invoices, today.slice(0, 7));
  const aging = agingBuckets(invoices, today);
  const top = topDebtors(debtors, invoices, today);
  const soon = dueThisWeek(invoices, today);
  const openCount = invoices.filter((i) => balance(i) > 0).length;

  if (invoices.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-12 text-center">
        <p className="text-sm text-text-muted">Todavía no hay cuentas. Crea la primera o trae las que ya tienes desde tu Excel en Reportes.</p>
        <Btn variant="primary" onClick={() => onGo("cuentas")}>
          Ir a Cuentas
        </Btn>
      </div>
    );
  }

  const row = (i: Invoice, detail: string) => (
    <li key={i.id}>
      <button type="button" onClick={() => onOpenInvoice(i.id)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-surface-hover">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-text">{debtorName(debtors, i.debtorId)}</span>
          <span className="block truncate text-[12px] text-text-muted">
            {invoiceCode(i.number)} · {i.concept}
          </span>
        </span>
        <span className="shrink-0 text-right text-sm tabular-nums text-text">
          {formatMoney(balance(i))}
          <span className="block text-[12px] text-text-muted">{detail}</span>
        </span>
      </button>
    </li>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Por cobrar" value={formatMoney(receivable)} detail={`${openCount} ${openCount === 1 ? "cuenta abierta" : "cuentas abiertas"}`} />
        <Stat label="Vencido" value={formatMoney(overdue)} tone={overdue > 0 ? "danger" : undefined} detail={receivable ? `${Math.round((overdue / receivable) * 100)} % de lo que se debe` : undefined} />
        <Stat label="Cobrado este mes" value={formatMoney(collected)} tone="success" />
        <Stat label="Vencen en 7 días" value={String(soon.length)} tone={soon.length ? "warning" : undefined} detail={soon.length ? formatMoney(soon.reduce((s, i) => s + balance(i), 0)) : "Nada por vencer pronto"} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Antigüedad de la cartera">
          <AgingChart rows={aging} />
          <p className="mt-3 text-[12px] text-text-subtle">Días desde la emisión de cada cuenta, sobre lo que aún se debe.</p>
        </Panel>

        <Panel title="Los 5 que más deben">
          {top.length === 0 ? (
            <Empty>Nadie debe nada. Buen momento para respirar.</Empty>
          ) : (
            <ol className="flex flex-col">
              {top.map((s, index) => (
                <li key={s.debtor.id}>
                  <button type="button" onClick={() => onOpenDebtor(s.debtor.id)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-surface-hover">
                    <span aria-hidden="true" className="w-5 text-sm text-text-subtle tabular-nums">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-text">{s.debtor.name}</span>
                      <span className="block text-[12px] text-text-muted">
                        {s.openCount} {s.openCount === 1 ? "cuenta" : "cuentas"} · la más vieja, {s.oldestAge} días
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-text tabular-nums">{formatMoney(s.balance)}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel
        title="Vencen esta semana"
        actions={
          <Btn size="sm" variant="ghost" onClick={() => onGo("cuentas")}>
            Ver todas las cuentas
          </Btn>
        }
      >
        {soon.length === 0 ? (
          <Empty>No hay cuentas por vencer en los próximos 7 días.</Empty>
        ) : (
          <ul className="flex flex-col">
            {soon.map((i) => row(i, `${duePhrase(daysBetween(today, i.due))} · ${formatDay(i.due, false)}`))}
          </ul>
        )}
      </Panel>

    </div>
  );
}
