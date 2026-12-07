import { formatDateLong, formatMoney } from "@/demos/kit/format";
import { CotizadorLogo } from "./Logo";
import { formatQuoteNumber, lineDiscount, lineGross, quoteTotals, validUntil, type BusinessSettings, type Customer, type Quote, type Totals } from "./data";

/*
 * Cotización imprimible. Al imprimir solo queda el documento: en cada nivel se ocultan los hermanos de la rama que
 * lo contiene y sale en blanco y negro con filetes grises. El logo conserva su color.
 */
export const PRINT_CSS = `
@media print {
  @page { size: letter; margin: 14mm; }
  *:has(.cz-doc) { display: block !important; height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important; position: static !important; padding: 0 !important; margin: 0 !important; border: 0 !important; background: #fff !important; box-shadow: none !important; width: auto !important; max-width: none !important; }
  *:has(.cz-doc) > :not(:has(.cz-doc)):not(.cz-doc) { display: none !important; }
  .cz-doc { max-width: none !important; border: 0 !important; border-radius: 0 !important; padding: 0 !important; background: #fff !important; color: #111 !important; font-size: 10.5pt; }
  .cz-doc * { color: #111 !important; border-color: #bbb !important; background: transparent !important; box-shadow: none !important; }
  .cz-doc .cz-muted { color: #555 !important; }
  .cz-doc svg { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .cz-doc tr, .cz-doc section { break-inside: avoid; }
  .cz-no-print { display: none !important; }
}
`;

/** Resumen de totales: descuentos solo si los hay, IVA solo si aplica. */
export function TotalsList({ totals, globalDiscountPct, applyIva, ivaPct }: { totals: Totals; globalDiscountPct: number; applyIva: boolean; ivaPct: number }) {
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-6 py-1 ${strong ? "border-t border-border-strong pt-2 text-base font-semibold text-text" : "text-text"}`}>
      <dt className={strong ? "" : "cz-muted text-text-muted"}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
  return (
    <dl className="text-sm">
      {totals.lineDiscounts > 0 && row("Valor bruto", formatMoney(totals.gross))}
      {totals.lineDiscounts > 0 && row("Descuentos por línea", `− ${formatMoney(totals.lineDiscounts)}`)}
      {row("Subtotal", formatMoney(totals.subtotal))}
      {totals.globalDiscount > 0 && row(`Descuento general (${globalDiscountPct} %)`, `− ${formatMoney(totals.globalDiscount)}`)}
      {totals.globalDiscount > 0 && row("Base", formatMoney(totals.base))}
      {applyIva ? row(`IVA (${ivaPct} %)`, formatMoney(totals.iva)) : row("IVA", "No aplica")}
      {row("Total", formatMoney(totals.total), true)}
    </dl>
  );
}

/** La cotización tal como la recibe el cliente. */
export function QuoteDocument({ quote, customer, business }: { quote: Quote; customer: Customer | undefined; business: BusinessSettings }) {
  const totals = quoteTotals(quote);
  const number = formatQuoteNumber(quote.number);
  const contact = [business.address, business.phone && `Tel. ${business.phone}`, business.email].filter(Boolean).join(" · ");
  return (
    <article aria-label={`Cotización ${number}`} className="cz-doc mx-auto w-full max-w-3xl rounded-lg border border-border bg-surface p-5 text-sm sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex min-w-0 items-start gap-3">
          <CotizadorLogo size={36} />
          <div className="min-w-0">
            <p className="font-display text-xl font-semibold text-text">{business.name}</p>
            <p className="cz-muted text-[12px] text-text-muted">NIT {business.nit}</p>
            <p className="cz-muted max-w-xs text-[12px] text-text-muted">{contact}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="cz-muted text-[12px] text-text-muted">Cotización</p>
          <p className="font-display text-xl font-semibold text-text tabular-nums">{number}</p>
          <p className="cz-muted text-[12px] text-text-muted">Fecha: {formatDateLong(quote.issuedAt)}</p>
          <p className="cz-muted text-[12px] text-text-muted">
            {quote.status === "draft" ? `Vigencia: ${quote.validDays} días desde el envío` : `Vigente hasta: ${formatDateLong(validUntil(quote))}`}
          </p>
        </div>
      </header>

      <section aria-label="Cliente" className="mt-5">
        <p className="cz-muted text-[12px] text-text-muted">Para</p>
        <p className="text-base font-semibold text-text">{customer?.name ?? "Cliente eliminado"}</p>
        {customer && (
          <p className="cz-muted text-[12px] text-text-muted">{[customer.document && `NIT/CC ${customer.document}`, customer.email, customer.phone].filter(Boolean).join(" · ")}</p>
        )}
      </section>

      <div className="mt-5">
        <table aria-label="Detalle de la cotización" className="w-full text-left">
          <thead className="cz-muted text-[12px] text-text-muted">
            <tr className="border-b border-border-strong">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Descripción
              </th>
              <th scope="col" className="hidden px-2 py-2 text-right font-semibold sm:table-cell">
                Cant.
              </th>
              <th scope="col" className="hidden px-2 py-2 text-right font-semibold sm:table-cell">
                Precio unit.
              </th>
              <th scope="col" className="hidden px-2 py-2 text-right font-semibold sm:table-cell">
                Desc.
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-semibold">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {quote.lines.map((l) => (
              <tr key={l.id} className="border-b border-border align-top">
                <td className="py-2 pr-3 text-text">
                  {l.description}
                  <span className="cz-muted block text-[12px] text-text-muted tabular-nums sm:hidden">
                    {String(l.qty).replace(".", ",")} {l.unit} × {formatMoney(l.unitPrice)}
                    {l.discountPct > 0 ? ` · desc. ${l.discountPct} %` : ""}
                  </span>
                </td>
                <td className="hidden px-2 py-2 text-right whitespace-nowrap tabular-nums sm:table-cell">
                  {String(l.qty).replace(".", ",")} <span className="cz-muted text-text-muted">{l.unit}</span>
                </td>
                <td className="hidden px-2 py-2 text-right whitespace-nowrap tabular-nums sm:table-cell">{formatMoney(l.unitPrice)}</td>
                <td className="hidden px-2 py-2 text-right whitespace-nowrap tabular-nums sm:table-cell">
                  {l.discountPct > 0 ? (
                    <>
                      {l.discountPct} %<span className="sr-only"> (− {formatMoney(lineDiscount(l))})</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2 pl-2 text-right whitespace-nowrap tabular-nums">{formatMoney(lineGross(l) - lineDiscount(l))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section aria-label="Totales" className="mt-4 ml-auto w-full max-w-xs">
        <TotalsList totals={totals} globalDiscountPct={quote.globalDiscountPct} applyIva={quote.applyIva} ivaPct={quote.ivaPct} />
      </section>

      {(quote.notes || quote.terms) && (
        <section aria-label="Notas y condiciones" className="mt-6 flex flex-col gap-4 border-t border-border pt-4">
          {quote.notes && (
            <div>
              <h3 className="font-semibold text-text">Notas</h3>
              <p className="cz-muted mt-1 whitespace-pre-line text-text-muted">{quote.notes}</p>
            </div>
          )}
          {quote.terms && (
            <div>
              <h3 className="font-semibold text-text">Condiciones</h3>
              <p className="cz-muted mt-1 whitespace-pre-line text-text-muted">{quote.terms}</p>
            </div>
          )}
        </section>
      )}

      <p className="cz-muted mt-6 text-[12px] text-text-subtle">Cotización generada con Cotizador. Datos ficticios de demostración.</p>
    </article>
  );
}
