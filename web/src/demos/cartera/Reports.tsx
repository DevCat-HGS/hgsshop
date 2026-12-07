import { formatMoney } from "@/demos/kit/format";
import { Btn, Panel, Stat } from "@/demos/kit/ui";
import { agingBuckets, collectedByMonth, formatMonth, totalOverdue, totalReceivable } from "./data";
import { exportAging, exportInvoices } from "./exports";
import { AgingChart } from "./parts";
import type { CarteraStore } from "./store";

export function Reports({ store, onImport }: { store: CarteraStore; onImport: () => void }) {
  const { invoices, debtors, today } = store;
  const aging = agingBuckets(invoices, today);
  const months = collectedByMonth(invoices, today);
  const max = Math.max(...months.map((m) => m.amount), 1);
  const receivable = totalReceivable(invoices);
  const overdue = totalOverdue(invoices, today);
  const collected6 = months.reduce((s, m) => s + m.amount, 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Btn onClick={() => exportInvoices(invoices, debtors, today)} disabled={invoices.length === 0}>
          Exportar cuentas (CSV)
        </Btn>
        <Btn onClick={() => exportAging(invoices, today)} disabled={invoices.length === 0}>
          Exportar antigüedad (CSV)
        </Btn>
        <Btn onClick={onImport}>Importar cuentas</Btn>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Por cobrar" value={formatMoney(receivable)} />
        <Stat label="Vencido" value={formatMoney(overdue)} tone={overdue > 0 ? "danger" : undefined} />
        <Stat label="Cobrado en 6 meses" value={formatMoney(collected6)} tone="success" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Antigüedad de la cartera">
          <AgingChart rows={aging} />
          <p className="mt-3 text-[12px] text-text-subtle">Días desde la emisión de cada cuenta, sobre lo que aún se debe.</p>
        </Panel>

        <Panel title="Cobrado por mes">
          <ul className="flex flex-col gap-3">
            {months.map((m) => (
              <li key={m.month}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-text">{formatMonth(m.month)}</span>
                  <span className="font-semibold text-text tabular-nums">{formatMoney(m.amount)}</span>
                </div>
                <div aria-hidden="true" className="mt-1 h-2 rounded-sm bg-depth/60">
                  <div className="h-full rounded-sm bg-brand-ink/60" style={{ width: `${(m.amount / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
