import { useState } from "react";
import { formatMoney, matches } from "@/demos/kit/format";
import { Btn, Empty, inputClass, Panel, SearchField } from "@/demos/kit/ui";
import { FieldError, Imei, Note, SelectField, TextField } from "./parts";
import {
  buildSale,
  CREDIT_TERMS,
  defaultWarrantyDays,
  draftPayments,
  draftTotal,
  EMPTY_SALE,
  formatDay,
  inStock,
  isCashClosed,
  METHOD_LABEL,
  saleCode,
  validateSale,
  type Device,
  type SaleDraft,
  type SaleResult,
  type WarrantyDays,
} from "./data";
import type { ImeonStore } from "./store";

const MAX_RESULTS = 8;

export function Pos({ store, notify, presetDeviceId, onOpenSale }: { store: ImeonStore; notify: (msg: string) => void; presetDeviceId: string | null; onOpenSale: (saleId: string) => void }) {
  const { devices, sales, closes, today, currentUser } = store;
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<SaleDraft>(() => {
    const preset = devices.find((d) => d.id === presetDeviceId && d.status === "en_stock");
    return preset ? { ...EMPTY_SALE, deviceIds: [preset.id], warranty: { [preset.id]: defaultWarrantyDays(preset) } } : { ...EMPTY_SALE };
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateSale>>({});
  const [last, setLast] = useState<SaleResult | null>(null);

  const closed = isCashClosed(closes, today);
  const stock = inStock(devices);
  const inCart = new Set(draft.deviceIds);
  const cart = draft.deviceIds.map((id) => devices.find((d) => d.id === id)).filter((d): d is Device => Boolean(d));
  const total = draftTotal(draft, devices);
  const parts = draftPayments(draft);
  const paid = parts ? parts.reduce((sum, p) => sum + p.amount, 0) : null;
  const credit = draft.mode === "credito";

  const found = stock.filter((d) => !query || matches(`${d.imei} ${d.code} ${d.serial} ${d.model} ${d.color}`, query));
  const results = found.slice(0, MAX_RESULTS);

  function add(device: Device) {
    if (inCart.has(device.id)) return;
    setDraft((d) => ({ ...d, deviceIds: [...d.deviceIds, device.id], warranty: { ...d.warranty, [device.id]: defaultWarrantyDays(device) } }));
    setErrors({});
    setLast(null);
  }

  function remove(id: string) {
    setDraft((d) => ({ ...d, deviceIds: d.deviceIds.filter((x) => x !== id) }));
    setErrors({});
  }

  // Como con un lector de códigos: escribir o leer un IMEI o código exacto y pulsar Enter lo agrega al carrito.
  function onSearchEnter() {
    const text = query.trim().replace(/[\s.-]/g, "");
    const exact = stock.filter((d) => d.imei === text || d.code.toLowerCase() === query.trim().toLowerCase());
    const pick = exact.length === 1 ? exact[0] : found.length === 1 ? found[0] : undefined;
    if (pick) {
      add(pick);
      setQuery("");
    }
  }

  function set<K extends keyof SaleDraft>(key: K, value: SaleDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors({});
  }

  function submit() {
    const problems = validateSale(draft, devices, closed, formatMoney);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const result = buildSale(draft, devices, sales, currentUser, Date.now());
    store.setDevices(result.devices);
    store.setSales((list) => [...list, result.sale]);
    store.setWarranties((list) => [...list, ...result.warranties]);
    notify(`Venta ${saleCode(result.sale.number)} registrada`);
    setLast(result);
    setDraft({ ...EMPTY_SALE });
    setQuery("");
  }

  const remaining = paid === null ? null : total - paid;

  return (
    <div className="flex flex-col gap-4">
      {closed && <Note>La caja de hoy ya está cerrada, así que no se pueden registrar ventas. El propietario puede reabrirla en Caja.</Note>}

      {last && (
        <section aria-label="Venta registrada" className="rounded-lg border border-border-strong bg-brand-muted p-4">
          <h3 className="text-sm font-semibold text-text">Venta {saleCode(last.sale.number)} registrada</h3>
          <p className="mt-1 text-sm text-text">
            {last.sale.lines.map((l) => l.description).join(", ")}: {formatMoney(last.sale.total)}.{" "}
            {last.warranties.map((w) => `Garantía de ${w.days} días hasta el ${formatDay(w.end)}.`).join(" ")}
            {last.sale.credit && ` Quedó a crédito: saldo de ${formatMoney(last.sale.total - last.sale.payments.reduce((s, p) => s + p.amount, 0))}, plazo hasta el ${formatDay(last.sale.credit.due)}.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn size="sm" variant="primary" onClick={() => onOpenSale(last.sale.id)}>
              Ver la venta
            </Btn>
            <Btn size="sm" onClick={() => setLast(null)}>
              Cerrar aviso
            </Btn>
          </div>
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <Panel title="Buscar equipo">
          <div className="flex flex-col gap-3">
            <div onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), onSearchEnter())}>
              <SearchField value={query} onChange={setQuery} label="Buscar por IMEI o código" placeholder="IMEI, código (EQ-0001) o modelo…" />
            </div>
            <p className="text-[12px] text-text-subtle" aria-live="polite">
              {found.length === 0 ? "Ningún equipo en stock coincide." : `${found.length} ${found.length === 1 ? "equipo en stock" : "equipos en stock"}. Con un lector de códigos, lee el IMEI y pulsa Enter.`}
            </p>
            {results.length === 0 ? (
              <Empty>{stock.length === 0 ? "No hay equipos en stock. Registra uno en Equipos." : "Prueba con otro IMEI, código o modelo."}</Empty>
            ) : (
              <ul className="flex flex-col divide-y divide-border" aria-label="Equipos disponibles">
                {results.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-text">
                        {d.model} {d.storage} · {d.color}
                      </span>
                      <span className="block text-[12px] text-text-muted">
                        <Imei value={d.imei} /> · {d.code} · {d.condition === "nuevo" ? "Nuevo" : `Usado, batería ${d.battery} %`}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums text-text">{formatMoney(d.price)}</span>
                      <Btn size="sm" variant={inCart.has(d.id) ? "ghost" : "secondary"} disabled={inCart.has(d.id)} onClick={() => add(d)} aria-label={`Agregar ${d.imei} al carrito`}>
                        {inCart.has(d.id) ? "En el carrito" : "Agregar"}
                      </Btn>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {found.length > MAX_RESULTS && <p className="text-[12px] text-text-subtle">Se muestran {MAX_RESULTS} de {found.length}. Escribe más para afinar.</p>}
          </div>
        </Panel>

        <Panel title="Carrito">
          <form
            noValidate
            aria-label="Registrar venta"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex flex-col gap-4"
          >
            {cart.length === 0 ? (
              <Empty>El carrito está vacío. Busca un equipo por IMEI o código y agrégalo.</Empty>
            ) : (
              <ul className="flex flex-col divide-y divide-border" aria-label="Equipos en el carrito">
                {cart.map((d) => (
                  <li key={d.id} className="flex flex-col gap-2 py-2">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-text">{d.model} {d.storage}</span>
                        <span className="block text-[12px] text-text-muted">
                          <Imei value={d.imei} />
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums text-text">{formatMoney(d.price)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-[13px] text-text-muted">
                        Garantía
                        <select
                          aria-label={`Garantía de ${d.model} ${d.imei}`}
                          className={`${inputClass} w-auto py-1`}
                          value={draft.warranty[d.id] ?? defaultWarrantyDays(d)}
                          onChange={(e) => setDraft((s) => ({ ...s, warranty: { ...s.warranty, [d.id]: Number(e.target.value) as WarrantyDays } }))}
                        >
                          <option value={30}>30 días</option>
                          <option value={90}>90 días</option>
                        </select>
                      </label>
                      <Btn size="sm" variant="ghost" onClick={() => remove(d.id)} aria-label={`Quitar ${d.imei} del carrito`}>
                        Quitar
                      </Btn>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <FieldError id="lines">{errors.lines}</FieldError>

            <p className="flex items-baseline justify-between border-t border-border pt-3 text-base font-semibold text-text">
              <span>Total</span>
              <span className="tabular-nums" data-testid="total">{formatMoney(total)}</span>
            </p>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-[13px] font-semibold text-text-muted">Tipo de venta</legend>
              <div className="flex flex-wrap gap-4 text-sm text-text">
                <label className="flex items-center gap-2 pointer-coarse:min-h-10">
                  <input type="radio" name="mode" checked={!credit} onChange={() => set("mode", "contado")} />
                  De contado
                </label>
                <label className="flex items-center gap-2 pointer-coarse:min-h-10">
                  <input type="radio" name="mode" checked={credit} onChange={() => set("mode", "credito")} />A crédito
                </label>
              </div>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={credit ? "Cliente" : "Cliente (opcional)"} value={draft.customer} onChange={(v) => set("customer", v)} error={errors.customer} maxLength={80} />
              <TextField label={credit ? "Teléfono" : "Teléfono (opcional)"} value={draft.phone} onChange={(v) => set("phone", v)} error={errors.phone} inputMode="tel" />
            </div>

            <fieldset className="flex flex-col gap-3">
              <legend className="text-[13px] font-semibold text-text-muted">{credit ? "Cuota inicial, por medio de pago" : "Pagos (pueden ser mixtos)"}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <TextField label="Efectivo" value={draft.cash} onChange={(v) => set("cash", v)} inputMode="numeric" placeholder="0" />
                <TextField label="Transferencia" value={draft.transfer} onChange={(v) => set("transfer", v)} inputMode="numeric" placeholder="0" />
                <TextField label="Tarjeta" value={draft.card} onChange={(v) => set("card", v)} inputMode="numeric" placeholder="0" />
              </div>
              {!credit && remaining !== null && remaining > 0 && (
                <div>
                  <Btn size="sm" variant="ghost" onClick={() => set("cash", String((parts?.[0].amount ?? 0) + remaining))}>
                    Poner lo que falta en efectivo
                  </Btn>
                </div>
              )}
              <p aria-live="polite" data-testid="pago-estado" className={`text-[13px] ${!credit && paid !== null && total > 0 && paid === total ? "font-semibold text-success" : "text-text-muted"}`}>
                {paid === null
                  ? "Revisa los valores de pago."
                  : credit
                    ? `Cuota inicial: ${formatMoney(paid)}. Saldo a crédito: ${formatMoney(Math.max(0, total - paid))}.`
                    : total === 0
                      ? "Agrega un equipo para ver cuánto hay que pagar."
                      : paid === total
                        ? `Los pagos cuadran con el total (${formatMoney(total)}).`
                        : paid < total
                          ? `Pagado ${formatMoney(paid)} de ${formatMoney(total)}: faltan ${formatMoney(total - paid)}.`
                          : `Pagado ${formatMoney(paid)} de ${formatMoney(total)}: sobran ${formatMoney(paid - total)}.`}
              </p>
              <FieldError id="payment">{errors.payment}</FieldError>
            </fieldset>

            {credit && (
              <SelectField label="Plazo para pagar el saldo" value={String(draft.creditDays)} onChange={(v) => set("creditDays", Number(v))} error={errors.creditDays}>
                {CREDIT_TERMS.map((d) => (
                  <option key={d} value={d}>
                    {d} días
                  </option>
                ))}
              </SelectField>
            )}

            <FieldError id="cashbox">{errors.cashbox}</FieldError>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-text-subtle">Pago con {METHOD_LABEL.efectivo.toLowerCase()}, {METHOD_LABEL.transferencia.toLowerCase()} o {METHOD_LABEL.tarjeta.toLowerCase()}: solo se registra, no se cobra nada real.</p>
              <Btn variant="primary" type="submit">
                Registrar venta
              </Btn>
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
