import { useState } from "react";
import { formatMoney, matches } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Field, FormError, inputClass, Panel, Pill, SearchField, Table } from "@/demos/kit/ui";
import { canRenew, formatDay, formatDayFull, formatDayYear, METHOD_LABEL, METHODS, planSummary, receiptCode, renewalBase, renewMember, type Method, type Payment } from "./data";
import { payMembership, type PaseStore } from "./store";

/** Registrar un pago: renueva la membresía y deja el comprobante. Se abre desde Pagos, la ficha, el panel o el mostrador. */
export function PaymentDialog({ store, memberId, open, onClose, onPaid, notify }: { store: PaseStore; memberId: string | null; open: boolean; onClose: () => void; onPaid: (payment: Payment) => void; notify: (msg: string) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Registrar pago">
      {open && <PaymentFields key={memberId ?? "nuevo"} store={store} memberId={memberId} onClose={onClose} onPaid={onPaid} notify={notify} />}
    </Dialog>
  );
}

function PaymentFields({ store, memberId, onClose, onPaid, notify }: { store: PaseStore; memberId: string | null; onClose: () => void; onPaid: (payment: Payment) => void; notify: (msg: string) => void }) {
  const { members, plans, today } = store;
  const payable = members.filter((m) => !m.leftAt);
  const [member, setMember] = useState(memberId ?? "");
  const [plan, setPlan] = useState(() => members.find((m) => m.id === memberId)?.planId ?? plans[0]?.id ?? "");
  const [method, setMethod] = useState<Method>("cash");
  const [error, setError] = useState("");

  const selected = members.find((m) => m.id === member);
  const selectedPlan = plans.find((p) => p.id === plan);
  const preview = selected && selectedPlan && !canRenew(selected) ? renewMember(selected, selectedPlan, today) : null;
  const fromToday = selected ? selected.expires < today : false;

  function pickMember(id: string) {
    setMember(id);
    setError("");
    const m = members.find((x) => x.id === id);
    if (m && plans.some((p) => p.id === m.planId)) setPlan(m.planId);
  }

  function submit() {
    const result = payMembership(store, member, plan, method);
    if ("error" in result) return setError(result.error);
    notify(`Pago registrado: ${receiptCode(result.payment.number)}`);
    onClose();
    onPaid(result.payment);
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4"
    >
      <Field label="Socio">
        {(id) => (
          <select id={id} className={inputClass} value={member} onChange={(e) => pickMember(e.target.value)}>
            <option value="">Elige un socio…</option>
            {payable.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.code})
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Plan">
        {(id) => (
          <select id={id} className={inputClass} value={plan} onChange={(e) => setPlan(e.target.value)}>
            {plans.length === 0 && <option value="">No hay planes: crea uno en Planes</option>}
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {formatMoney(p.price)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Medio de pago">
        {(id) => (
          <select id={id} className={inputClass} value={method} onChange={(e) => setMethod(e.target.value as Method)}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_LABEL[m]}
              </option>
            ))}
          </select>
        )}
      </Field>
      {selected && selectedPlan && (
        <p className="rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text">
          {preview ? (
            <>
              Total <strong className="tabular-nums">{formatMoney(selectedPlan.price)}</strong> · {planSummary(selectedPlan)}. Cuenta desde{" "}
              <strong>{fromToday ? "hoy" : `su vencimiento (${formatDay(renewalBase(selected.expires, today))})`}</strong> y queda vigente hasta{" "}
              <strong>{formatDayFull(preview.expires)}</strong>
              {preview.entries !== null && <>, con {preview.entries} entradas</>}.
            </>
          ) : (
            canRenew(selected)
          )}
        </p>
      )}
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Btn variant="ghost" onClick={onClose}>
          Cancelar
        </Btn>
        <Btn variant="primary" type="submit">
          Registrar pago
        </Btn>
      </div>
    </form>
  );
}

export function Payments({ store, onReceipt, onPay }: { store: PaseStore; onReceipt: (payment: Payment) => void; onPay: () => void }) {
  const { payments, members } = store;
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState<"all" | Method>("all");
  const sorted = [...payments].sort((a, b) => b.day.localeCompare(a.day) || b.number - a.number);
  const visible = sorted.filter((p) => (method === "all" || p.method === method) && (!query.trim() || matches(`${p.memberName} ${receiptCode(p.number)} ${members.find((m) => m.id === p.memberId)?.document ?? ""}`, query)));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-full sm:w-auto sm:flex-1 sm:max-w-xs">
          <SearchField value={query} onChange={setQuery} label="Buscar pagos" placeholder="Socio, documento o comprobante…" />
        </div>
        <Field label="Medio de pago" className="w-44">
          {(id) => (
            <select id={id} className={`${inputClass} py-1.5`} value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
              <option value="all">Todos</option>
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {METHOD_LABEL[m]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="ml-auto text-[13px] text-text-muted tabular-nums">
          {visible.length} pagos · {formatMoney(visible.reduce((s, p) => s + p.amount, 0))}
        </p>
      </div>
      {payments.length === 0 ? (
        <Panel>
          <Empty>Todavía no hay pagos. Registra el primero y la membresía del socio se renueva sola.</Empty>
          <div className="flex justify-center">
            <Btn variant="primary" onClick={onPay}>
              Registrar pago
            </Btn>
          </div>
        </Panel>
      ) : visible.length === 0 ? (
        <Panel>
          <Empty>Ningún pago coincide con la búsqueda.</Empty>
        </Panel>
      ) : (
        <Table label="Pagos" head={["Comprobante", "Fecha", "Socio", "Plan", "Medio", "Total", "Vigente hasta", ""]} minWidth="52rem">
          {visible.slice(0, 200).map((p) => (
            <tr key={p.id}>
              <th scope="row" className="font-semibold whitespace-nowrap text-text tabular-nums">
                {receiptCode(p.number)}
              </th>
              <td className="whitespace-nowrap">{formatDayYear(p.day)}</td>
              <td>{p.memberName}</td>
              <td>{p.planName}</td>
              <td>
                <Pill>{METHOD_LABEL[p.method]}</Pill>
              </td>
              <td className="tabular-nums">{formatMoney(p.amount)}</td>
              <td className="whitespace-nowrap">{formatDayYear(p.newExpiry)}</td>
              <td className="text-right whitespace-nowrap">
                <Btn size="sm" variant="ghost" onClick={() => onReceipt(p)} aria-label={`Ver comprobante ${receiptCode(p.number)}`}>
                  Comprobante
                </Btn>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
