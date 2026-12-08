import { useState } from "react";
import { formatDateTime, formatMoney, matches } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Field, inputClass, Panel, Pill, SearchField, Stat, Table } from "@/demos/kit/ui";
import { FieldError, FormActions, Imei, SelectField } from "./parts";
import { invalid } from "./a11y";
import {
  addAbono,
  isCashClosed,
  creditStatus,
  CREDIT_LABEL,
  CREDIT_TONE,
  daysBetween,
  duePhrase,
  formatDay,
  METHOD_LABEL,
  METHODS,
  paidTotal,
  parseAmount,
  saleBalance,
  saleCode,
  validateAbono,
  warrantyStatus,
  WARRANTY_LABEL,
  WARRANTY_TONE,
  type CreditStatus,
  type Method,
  type Sale,
} from "./data";
import type { ImeonStore } from "./store";

const TYPE_FILTERS: { value: "all" | CreditStatus; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "contado", label: CREDIT_LABEL.contado },
  { value: "al_dia", label: CREDIT_LABEL.al_dia },
  { value: "vencido", label: CREDIT_LABEL.vencido },
  { value: "pagado", label: CREDIT_LABEL.pagado },
];

export function Sales({ store, selectedId, onSelect, notify }: { store: ImeonStore; selectedId: string | null; onSelect: (id: string | null) => void; notify: (msg: string) => void }) {
  const { sales, today } = store;
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | CreditStatus>("all");
  const selected = sales.find((s) => s.id === selectedId);

  if (selected) return <SaleDetail sale={selected} store={store} onBack={() => onSelect(null)} notify={notify} />;

  const visible = sales
    .filter((s) => type === "all" || creditStatus(s, today) === type)
    .filter((s) => !query || matches(`${saleCode(s.number)} ${s.customer} ${s.lines.map((l) => `${l.imei} ${l.description}`).join(" ")}`, query))
    .sort((a, b) => b.at - a.at);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar ventas" placeholder="Número, cliente o IMEI…" />
        <Field label="Tipo" className="w-full sm:w-48">
          {(id) => (
            <select id={id} className={inputClass} value={type} onChange={(e) => setType(e.target.value as "all" | CreditStatus)}>
              {TYPE_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="text-[13px] text-text-muted sm:ml-auto" aria-live="polite">
          {visible.length} de {sales.length} ventas
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg">
          <Empty>{sales.length ? "Ninguna venta coincide con los filtros." : "Todavía no hay ventas. Se crean desde el Punto de venta."}</Empty>
        </div>
      ) : (
        <Table label="Ventas" minWidth="54rem" head={["Venta", "Fecha", "Cliente", "Equipo", "Total", "Saldo", "Tipo"]}>
          {visible.map((s) => (
            <tr key={s.id}>
              <th scope="row" className="font-normal whitespace-nowrap">
                <button type="button" onClick={() => onSelect(s.id)} aria-label={`Ver venta ${saleCode(s.number)} de ${s.customer}`} className="rounded-sm font-semibold text-brand-ink underline-offset-2 hover:underline">
                  {saleCode(s.number)}
                </button>
              </th>
              <td className="whitespace-nowrap">{formatDateTime(s.at)}</td>
              <td className="max-w-48 truncate">{s.customer}</td>
              <td className="max-w-56">
                <span className="block truncate">{s.lines.map((l) => l.description).join(", ")}</span>
              </td>
              <td className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(s.total)}</td>
              <td className="whitespace-nowrap tabular-nums">{formatMoney(saleBalance(s))}</td>
              <td>
                <Pill tone={CREDIT_TONE[creditStatus(s, today)]}>{CREDIT_LABEL[creditStatus(s, today)]}</Pill>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

function SaleDetail({ sale, store, onBack, notify }: { sale: Sale; store: ImeonStore; onBack: () => void; notify: (msg: string) => void }) {
  const { today, warranties, currentUser } = store;
  const [paying, setPaying] = useState(false);
  const code = saleCode(sale.number);
  const left = saleBalance(sale);
  const status = creditStatus(sale, today);
  const myWarranties = warranties.filter((w) => w.saleId === sale.id);
  const payments = [...sale.payments].sort((a, b) => b.at - a.at);

  return (
    <section aria-label={`Venta ${code}`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Btn size="sm" variant="ghost" onClick={onBack}>
          ← Volver a las ventas
        </Btn>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl text-text">
            {code} · {sale.customer}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
            <Pill tone={CREDIT_TONE[status]}>{CREDIT_LABEL[status]}</Pill>
            <span>{formatDateTime(sale.at)}</span>
            <span aria-hidden="true">·</span>
            <span>Vendió {sale.by}</span>
            {sale.phone && (
              <>
                <span aria-hidden="true">·</span>
                <span>{sale.phone}</span>
              </>
            )}
          </p>
          {sale.credit && (
            <p className="mt-1 text-[13px] text-text-muted">
              Plazo hasta el {formatDay(sale.credit.due)}
              {left > 0 && ` (${duePhrase(daysBetween(today, sale.credit.due))})`}
            </p>
          )}
        </div>
        {left > 0 && (
          <Btn variant="primary" onClick={() => setPaying(true)}>
            Registrar abono
          </Btn>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Total" value={formatMoney(sale.total)} />
        <Stat label="Pagado" value={formatMoney(paidTotal(sale))} tone={paidTotal(sale) > 0 ? "success" : undefined} />
        <div className="col-span-2 sm:col-span-1">
          <Stat label="Saldo" value={formatMoney(left)} tone={status === "vencido" ? "danger" : undefined} />
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Equipos y garantía">
          <ul className="flex flex-col divide-y divide-border">
            {sale.lines.map((l) => {
              const w = myWarranties.find((x) => x.deviceId === l.deviceId);
              return (
                <li key={l.deviceId} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-text">{l.description}</span>
                    <span className="block text-[12px] text-text-muted">
                      <Imei value={l.imei} />
                    </span>
                    {w && (
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-text-muted">
                        <Pill tone={WARRANTY_TONE[warrantyStatus(w, today)]}>{WARRANTY_LABEL[warrantyStatus(w, today)]}</Pill>
                        Garantía de {w.days} días, hasta el {formatDay(w.end)}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-text">{formatMoney(l.price)}</span>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Pagos">
          <ul className="flex flex-col divide-y divide-border">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                <span className="text-text">
                  {METHOD_LABEL[p.method]}
                  <span className="ml-2 text-text-muted">
                    {p.kind === "abono" ? "Abono" : "Pago de la venta"} · {formatDateTime(p.at)} · {p.by}
                  </span>
                </span>
                <span className="font-semibold text-success tabular-nums">{formatMoney(p.amount)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Dialog open={paying} onClose={() => setPaying(false)} title="Registrar abono">
        {paying && (
          <AbonoFields
            sale={sale}
            cashClosed={isCashClosed(store.closes, today)}
            onClose={() => setPaying(false)}
            onSave={(method, amount) => {
              const next = addAbono(sale, method, amount, currentUser, Date.now());
              store.setSales((list) => list.map((s) => (s.id === next.id ? next : s)));
              notify(saleBalance(next) === 0 ? `Crédito ${code} pagado` : "Abono registrado");
            }}
          />
        )}
      </Dialog>
    </section>
  );
}

function AbonoFields({ sale, cashClosed, onClose, onSave }: { sale: Sale; cashClosed: boolean; onClose: () => void; onSave: (method: Method, amount: number) => void }) {
  const left = saleBalance(sale);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("efectivo");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      aria-label="Registrar abono"
      onSubmit={(e) => {
        e.preventDefault();
        const problem = validateAbono(sale, amount, formatMoney, method, cashClosed);
        setError(problem);
        if (problem) return;
        onSave(method, parseAmount(amount) as number);
        onClose();
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-text-muted">
        Saldo de {saleCode(sale.number)}: <strong className="font-semibold text-text">{formatMoney(left)}</strong>
      </p>
      <Field label="Valor del abono">
        {(id) => (
          <>
            <input id={id} className={inputClass} value={amount} onChange={(e) => (setAmount(e.target.value), setError(null))} inputMode="numeric" autoComplete="off" placeholder="Ej. 200.000" {...invalid(id, error ?? undefined)} />
            <div>
              <Btn size="sm" variant="ghost" onClick={() => setAmount(String(left))}>
                Poner el saldo completo
              </Btn>
            </div>
            <FieldError id={id}>{error ?? undefined}</FieldError>
          </>
        )}
      </Field>
      <SelectField label="Medio de pago" value={method} onChange={(v) => (setMethod(v as Method), setError(null))}>
        {METHODS.map((m) => (
          <option key={m} value={m}>
            {METHOD_LABEL[m]}
          </option>
        ))}
      </SelectField>
      <p className="text-[12px] text-text-subtle">Los abonos en efectivo suman al arqueo de caja del día.</p>
      <FormActions onCancel={onClose} submit="Guardar abono" />
    </form>
  );
}
