import { useState } from "react";
import { formatDateTime, formatMoney } from "@/demos/kit/format";
import { Btn, ConfirmButton, Empty, Field, inputClass, Panel, Stat, Table } from "@/demos/kit/ui";
import { Note, FieldError } from "./parts";
import { invalid } from "./a11y";
import {
  buildClose,
  can,
  cashSummary,
  differencePhrase,
  formatDay,
  isCashClosed,
  parseAmount,
  reopenCash,
  validateClose,
} from "./data";
import type { ImeonStore } from "./store";

/** Caja: lo recibido hoy por medio de pago y el arqueo del efectivo (esperado frente a contado). */
export function Cash({ store, notify }: { store: ImeonStore; notify: (msg: string) => void }) {
  const { sales, closes, today, currentUser } = store;
  const summary = cashSummary(sales, today);
  const closed = isCashClosed(closes, today);
  const mayClose = can(currentUser.role, "cerrar_caja");
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<ReturnType<typeof validateClose>>({});

  const countedValue = counted.trim() ? parseAmount(counted) : null;
  const liveDifference = countedValue === null ? null : countedValue - summary.expected;
  const todayClose = [...closes].reverse().find((c) => c.day === today && !c.reopened);
  const history = [...closes].sort((a, b) => b.at - a.at);

  function close() {
    const found = validateClose(counted, note, summary, currentUser.role);
    setErrors(found);
    if (Object.keys(found).length) return;
    store.setCloses((list) => [...list, buildClose(counted, note, summary, currentUser, today, Date.now())]);
    setCounted("");
    setNote("");
    notify("Caja cerrada");
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Efectivo recibido hoy" value={formatMoney(summary.cash)} detail="Ventas y abonos en efectivo" />
        <Stat label="Transferencias" value={formatMoney(summary.transfer)} detail="No pasan por el cajón" />
        <Stat label="Tarjeta" value={formatMoney(summary.card)} detail="No pasan por el cajón" />
        <Stat label="Total recibido" value={formatMoney(summary.received)} tone="success" detail={`${summary.paymentsCount} ${summary.paymentsCount === 1 ? "pago" : "pagos"} hoy`} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Arqueo de hoy">
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
            <dt className="text-text-muted">Base de caja</dt>
            <dd className="text-right tabular-nums text-text">{formatMoney(summary.base)}</dd>
            <dt className="text-text-muted">Efectivo recibido</dt>
            <dd className="text-right tabular-nums text-text">{formatMoney(summary.cash)}</dd>
            <dt className="font-semibold text-text">Efectivo esperado en el cajón</dt>
            <dd className="text-right font-semibold tabular-nums text-text" data-testid="expected">
              {formatMoney(summary.expected)}
            </dd>
          </dl>

          {closed && todayClose ? (
            <div className="mt-4 flex flex-col gap-3">
              <Note>
                Caja cerrada por {todayClose.by} el {formatDateTime(todayClose.at)}. Contado: {formatMoney(todayClose.counted)}. {differencePhrase(todayClose.difference, formatMoney)}.
                {todayClose.note && ` Nota: ${todayClose.note}.`}
              </Note>
              {mayClose && (
                <div>
                  <ConfirmButton
                    label="Reabrir la caja de hoy"
                    title="Reabrir la caja de hoy"
                    message="El cierre queda guardado en la lista, pero se podrán registrar ventas otra vez y habrá que cerrar de nuevo."
                    confirmLabel="Reabrir caja"
                    size="md"
                    onConfirm={() => {
                      store.setCloses((list) => reopenCash(list, today));
                      notify("Caja reabierta");
                    }}
                  />
                </div>
              )}
            </div>
          ) : mayClose ? (
            <form
              noValidate
              aria-label="Cerrar caja"
              onSubmit={(e) => {
                e.preventDefault();
                close();
              }}
              className="mt-4 flex flex-col gap-3"
            >
              <Field label="Efectivo contado en el cajón (COP)">
                {(id) => (
                  <>
                    <input id={id} className={inputClass} value={counted} onChange={(e) => (setCounted(e.target.value), setErrors({}))} inputMode="numeric" autoComplete="off" placeholder="Cuenta billetes y monedas" {...invalid(id, errors.counted)} />
                    <FieldError id={id}>{errors.counted}</FieldError>
                  </>
                )}
              </Field>
              <p aria-live="polite" data-testid="caja-estado" className={`text-sm ${liveDifference === 0 ? "font-semibold text-success" : liveDifference === null ? "text-text-muted" : "font-semibold text-warning"}`}>
                {liveDifference === null ? "Escribe lo que contaste para ver si la caja cuadra." : `${differencePhrase(liveDifference, formatMoney)}.`}
              </p>
              <Field label={liveDifference ? "Explica la diferencia" : "Nota (opcional)"}>
                {(id) => (
                  <>
                    <input id={id} className={inputClass} value={note} onChange={(e) => (setNote(e.target.value), setErrors({}))} maxLength={160} autoComplete="off" {...invalid(id, errors.note)} />
                    <FieldError id={id}>{errors.note}</FieldError>
                  </>
                )}
              </Field>
              <div>
                <Btn variant="primary" type="submit">
                  Cerrar caja
                </Btn>
              </div>
            </form>
          ) : (
            <div className="mt-4">
              <Note>Solo el propietario cierra la caja. Cambia de usuario en &quot;Usar la demo como&quot; para ver el cierre.</Note>
            </div>
          )}
        </Panel>

        <Panel title="Cierres anteriores">
          {history.length === 0 ? (
            <Empty>Todavía no hay cierres de caja.</Empty>
          ) : (
            <Table label="Cierres de caja" minWidth="30rem" head={["Día", "Esperado", "Contado", "Diferencia"]}>
              {history.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="font-normal whitespace-nowrap">
                    {formatDay(c.day)}
                    {c.reopened && <span className="block text-[12px] text-text-muted">Reabierto</span>}
                  </th>
                  <td className="whitespace-nowrap tabular-nums">{formatMoney(c.expected)}</td>
                  <td className="whitespace-nowrap tabular-nums">{formatMoney(c.counted)}</td>
                  <td className={`${c.difference === 0 ? "text-success" : "text-warning"} font-semibold`}>
                    {differencePhrase(c.difference, formatMoney)}
                    {c.note && <span className="block text-[12px] font-normal text-text-muted">{c.note}</span>}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
    </div>
  );
}
