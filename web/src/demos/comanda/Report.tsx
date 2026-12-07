import { formatMoney, formatTime } from "@/demos/kit/format";
import { Empty, Panel, Stat, Table } from "@/demos/kit/ui";
import { dayReport, PAY_LABEL, salesOfDay, type PayMethod } from "./data";
import { methodsOf } from "./exportDay";
import type { ComandaStore } from "./store";

/** Reporte del día: ventas, comandas, ticket promedio y lo más pedido. */
export function Report({ store }: { store: ComandaStore }) {
  const { sales, tickets, now } = store;
  const report = dayReport(sales, tickets, now);
  const today = salesOfDay(sales, now).sort((a, b) => b.closedAt - a.closedAt);
  const maxQty = Math.max(1, ...report.top.map((t) => t.qty));

  if (today.length === 0 && tickets.length === 0) {
    return <Empty>Hoy todavía no hay ventas. Cuando cobres una cuenta, aparece aquí.</Empty>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label="Resumen del día" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Ventas del día" value={formatMoney(report.revenue)} detail={`Propinas aparte: ${formatMoney(report.tips)}`} />
        <Stat label="Cuentas cobradas" value={report.bills} />
        <Stat label="Comandas" value={report.tickets} detail="Enviadas a cocina hoy" />
        <Stat label="Ticket promedio" value={formatMoney(report.average)} detail="Por cuenta cobrada" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Platos más vendidos">
          {report.top.length === 0 ? (
            <Empty>Sin platos vendidos todavía.</Empty>
          ) : (
            <ol className="flex flex-col gap-3">
              {report.top.map((t) => (
                <li key={t.name}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold text-text">{t.name}</span>
                    <span className="shrink-0 text-text-muted tabular-nums">
                      {t.qty} · {formatMoney(t.revenue)}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface-hover" aria-hidden="true">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${(t.qty / maxQty) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Cómo pagaron">
          <ul className="flex flex-col gap-2 text-sm">
            {(Object.keys(PAY_LABEL) as PayMethod[]).map((m) => (
              <li key={m} className="flex justify-between gap-3 rounded-lg bg-surface-hover px-3 py-2.5">
                <span className="text-text">{PAY_LABEL[m]}</span>
                <span className="font-semibold text-text tabular-nums">{formatMoney(report.byMethod[m])}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <section aria-label="Cuentas del día" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-text">Cuentas del día</h3>
        {today.length === 0 ? (
          <Empty>Todavía no se cobra ninguna cuenta.</Empty>
        ) : (
          <Table label="Cuentas cobradas hoy" head={["Hora", "Mesa", "Personas", "Medio", "Total"]} minWidth="32rem">
            {today.map((s) => (
              <tr key={s.id}>
                <td className="tabular-nums">{formatTime(s.closedAt)}</td>
                <th scope="row" className="font-semibold text-text">
                  {s.tableName}
                </th>
                <td>{s.guests}</td>
                <td className="text-text-muted">{methodsOf(s)}</td>
                <td className="font-semibold tabular-nums">{formatMoney(s.total)}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </div>
  );
}
