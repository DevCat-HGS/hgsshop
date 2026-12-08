import { useState } from "react";
import { formatMoney, formatTime } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, Empty, Field, FormError, inputClass, Panel, Stat, Table } from "@/demos/kit/ui";
import { cashExpected, closeCash, closesOfDay, dayReport, differenceText, PAY_LABEL, salesOfDay, tipsByWaiter, validateCashClose, type PayMethod } from "./data";
import { methodsOf } from "./exportDay";
import type { ComandaStore } from "./store";

/** Cierre de caja del día: efectivo esperado contra efectivo contado. No se puede cerrar con mesas abiertas. */
function CashClosePanel({ store }: { store: ComandaStore }) {
  const { sales, tables, closes, now } = store;
  const [counted, setCounted] = useState("");
  const [error, setError] = useState("");
  const expected = cashExpected(sales, now);
  const bills = salesOfDay(sales, now).length;
  const openTables = tables.filter((t) => t.status === "occupied" || t.status === "bill").length;
  const done = closesOfDay(closes, now);

  function submit() {
    const problem = validateCashClose(counted, openTables, bills);
    setError(problem ?? "");
    if (problem) return;
    store.setCloses((list) => [...list, closeCash(sales, counted, store.clock(), uid("cc"))]);
    setCounted("");
  }

  return (
    <Panel title="Cierre de caja">
      <form
        aria-label="Cerrar la caja"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex flex-col gap-3"
      >
        <p className="text-sm text-text-muted">
          Efectivo esperado hoy: <span className="font-semibold text-text tabular-nums">{formatMoney(expected)}</span> (lo cobrado en efectivo, propinas incluidas).
        </p>
        <Field label="Efectivo contado en caja" className="max-w-xs">
          {(id) => (
            <input
              id={id}
              inputMode="numeric"
              value={counted}
              onChange={(e) => {
                setCounted(e.target.value);
                setError("");
              }}
              aria-invalid={error ? true : undefined}
              placeholder="Ej.: 250.000"
              className={`${inputClass} tabular-nums`}
            />
          )}
        </Field>
        <FormError>{error}</FormError>
        <div>
          <Btn variant="primary" type="submit">
            Cerrar caja
          </Btn>
        </div>
      </form>
      {done.length > 0 && (
        <ul aria-label="Cierres de hoy" className="mt-4 flex flex-col gap-2 border-t border-border pt-3 text-sm">
          {done.map((c) => (
            <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-text-muted">
                {formatTime(c.at)} · contado {formatMoney(c.counted)} de {formatMoney(c.expected)}
              </span>
              <span className={`font-semibold ${c.difference === 0 ? "text-success" : "text-warning"}`}>{differenceText(c.difference, formatMoney)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Reporte del día: ventas, comandas, ticket promedio y lo más pedido. */
export function Report({ store }: { store: ComandaStore }) {
  const { sales, tickets, now } = store;
  const report = dayReport(sales, tickets, now);
  const today = salesOfDay(sales, now).sort((a, b) => b.closedAt - a.closedAt);
  const maxQty = Math.max(1, ...report.top.map((t) => t.qty));
  const waiters = tipsByWaiter(sales, now);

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

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Propinas por mesero">
          {waiters.length === 0 ? (
            <Empty>Todavía no hay propinas hoy.</Empty>
          ) : (
            <Table label="Propinas por mesero" head={["Mesero", "Cuentas", "Ventas", "Propinas"]} minWidth="22rem">
              {waiters.map((w) => (
                <tr key={w.waiter}>
                  <th scope="row" className="font-semibold text-text">
                    {w.waiter}
                  </th>
                  <td>{w.bills}</td>
                  <td className="tabular-nums">{formatMoney(w.sales)}</td>
                  <td className="font-semibold tabular-nums">{formatMoney(w.tips)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>

        <CashClosePanel store={store} />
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
