import { formatMoney } from "@/demos/kit/format";
import { Btn, Empty } from "@/demos/kit/ui";
import { ageDays, balance, formatDay, invoiceCode, paidTotal, STATUS_LABEL, statementOf, statusOf, type Day } from "./data";
import type { CarteraStore } from "./store";

/*
 * Estado de cuenta imprimible. Al imprimir solo queda el documento (se ocultan los hermanos de la rama que lo
 * contiene), en blanco y negro con filetes grises, como la cotización de Cotizador.
 */
const PRINT_CSS = `
@media print {
  @page { size: letter; margin: 14mm; }
  *:has(.cr-doc) { display: block !important; height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important; position: static !important; padding: 0 !important; margin: 0 !important; border: 0 !important; background: #fff !important; box-shadow: none !important; width: auto !important; max-width: none !important; }
  *:has(.cr-doc) > :not(:has(.cr-doc)):not(.cr-doc) { display: none !important; }
  .cr-doc { max-width: none !important; border: 0 !important; border-radius: 0 !important; padding: 0 !important; background: #fff !important; color: #111 !important; font-size: 10.5pt; }
  .cr-doc * { color: #111 !important; border-color: #bbb !important; background: transparent !important; box-shadow: none !important; }
  .cr-doc .cr-muted { color: #555 !important; }
  .cr-doc tr, .cr-doc section { break-inside: avoid; }
  .cr-no-print { display: none !important; }
}
`;

export function Statement({ store, debtorId, onBack }: { store: CarteraStore; debtorId: string; onBack: () => void }) {
  const { debtors, invoices, business, today } = store;
  const debtor = debtors.find((d) => d.id === debtorId);
  if (!debtor) {
    return (
      <div className="flex flex-col gap-3">
        <Btn size="sm" onClick={onBack}>
          Volver a clientes
        </Btn>
        <Empty>Ese cliente ya no existe.</Empty>
      </div>
    );
  }
  const st = statementOf(debtor, invoices, today);
  const issued: Day = today;

  return (
    <div className="flex flex-col gap-4">
      <style>{PRINT_CSS}</style>
      <div className="cr-no-print flex flex-wrap items-center justify-between gap-2">
        <Btn size="sm" onClick={onBack}>
          Volver a clientes
        </Btn>
        <Btn size="sm" variant="primary" onClick={() => window.print()}>
          Imprimir estado de cuenta
        </Btn>
      </div>

      <article aria-label={`Estado de cuenta de ${debtor.name}`} className="cr-doc mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-lg border border-border bg-bg p-6 text-text">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="font-display text-xl text-text">{business.name}</p>
            <p className="cr-muted text-[13px] text-text-muted">Estado de cuenta al {formatDay(issued)}</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold text-text">{debtor.name}</p>
            <p className="cr-muted text-[13px] text-text-muted">
              {debtor.document}
              {debtor.phone ? ` · ${debtor.phone}` : ""}
            </p>
          </div>
        </header>

        <dl className="grid grid-cols-3 gap-3 text-sm">
          {[
            ["Saldo por pagar", formatMoney(st.balance)],
            ["De ese saldo, vencido", formatMoney(st.overdue)],
            ["Abonado en cuentas vigentes", formatMoney(st.paid)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-md border border-border px-3 py-2">
              <dt className="cr-muted text-[12px] text-text-muted">{label}</dt>
              <dd className="text-base font-semibold tabular-nums text-text">{value}</dd>
            </div>
          ))}
        </dl>

        <section aria-label="Cuentas con saldo">
          <h3 className="mb-2 text-sm font-semibold text-text">Cuentas con saldo</h3>
          {st.open.length === 0 ? (
            <p className="cr-muted text-sm text-text-muted">No tiene cuentas pendientes. Está al día.</p>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead className="cr-muted text-text-muted">
                <tr>
                  <th scope="col" className="py-1 pr-2 font-semibold">Cuenta</th>
                  <th scope="col" className="py-1 pr-2 font-semibold">Concepto</th>
                  <th scope="col" className="py-1 pr-2 font-semibold">Vence</th>
                  <th scope="col" className="py-1 pr-2 text-right font-semibold">Valor</th>
                  <th scope="col" className="py-1 pr-2 text-right font-semibold">Abonado</th>
                  <th scope="col" className="py-1 text-right font-semibold">Saldo</th>
                </tr>
              </thead>
              <tbody className="[&>tr]:border-t [&>tr]:border-border">
                {st.open.map((i) => (
                  <tr key={i.id}>
                    <th scope="row" className="py-1.5 pr-2 font-semibold whitespace-nowrap text-text">{invoiceCode(i.number)}</th>
                    <td className="py-1.5 pr-2">
                      {i.concept}
                      <span className="cr-muted block text-[12px] text-text-muted">
                        {STATUS_LABEL[statusOf(i, today)]} · {ageDays(i, today)} días desde la emisión
                      </span>
                    </td>
                    <td className="py-1.5 pr-2 whitespace-nowrap">{formatDay(i.due)}</td>
                    <td className="py-1.5 pr-2 text-right whitespace-nowrap tabular-nums">{formatMoney(i.amount)}</td>
                    <td className="py-1.5 pr-2 text-right whitespace-nowrap tabular-nums">{formatMoney(paidTotal(i))}</td>
                    <td className="py-1.5 text-right font-semibold whitespace-nowrap tabular-nums">{formatMoney(balance(i))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {st.open.length > 0 && (
          <section aria-label="Antigüedad del saldo">
            <h3 className="mb-2 text-sm font-semibold text-text">Antigüedad del saldo</h3>
            <ul className="grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-4">
              {st.aging.map((row) => (
                <li key={row.bucket.id} className="rounded-md border border-border px-3 py-2">
                  <span className="cr-muted block text-[12px] text-text-muted">{row.bucket.label}</span>
                  <span className="font-semibold tabular-nums text-text">{formatMoney(row.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Últimos abonos">
          <h3 className="mb-2 text-sm font-semibold text-text">Últimos abonos</h3>
          {st.payments.length === 0 ? (
            <p className="cr-muted text-sm text-text-muted">Todavía no registra abonos.</p>
          ) : (
            <ul className="flex flex-col text-[13px]">
              {st.payments.map(({ invoice, payment }) => (
                <li key={payment.id} className="flex items-baseline justify-between gap-3 border-t border-border py-1.5 first:border-t-0">
                  <span>
                    {formatDay(payment.date)} · {invoiceCode(invoice.number)}
                    {payment.note ? <span className="cr-muted text-text-muted"> · {payment.note}</span> : null}
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(payment.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="cr-muted border-t border-border pt-3 text-[12px] text-text-muted">Documento de demostración con datos ficticios: no tiene validez comercial.</p>
      </article>
    </div>
  );
}