import { useState } from "react";
import { formatDateTime, formatMoney, matches } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Field, inputClass, Panel, Pill, SearchField, Table } from "@/demos/kit/ui";
import { FieldError, FormActions, Imei, Note, TextField } from "./parts";
import { invalid } from "./a11y";
import {
  advanceOrder,
  hasActiveWarranty,
  isOpenOrder,
  nextState,
  openServiceOrder,
  orderCode,
  serviceCandidates,
  SERVICE_FLOW,
  SERVICE_LABEL,
  SERVICE_TONE,
  STATUS_LABEL,
  validateServiceOrder,
  type ServiceDraft,
  type ServiceOrder,
  type ServiceState,
} from "./data";
import type { ImeonStore } from "./store";

const FILTERS: { value: "abiertas" | "all" | ServiceState; label: string }[] = [
  { value: "abiertas", label: "Abiertas" },
  { value: "all", label: "Todas" },
  ...SERVICE_FLOW.map((s) => ({ value: s, label: SERVICE_LABEL[s] })),
];

export function Service({ store, notify, creating, onCreatingChange }: { store: ImeonStore; notify: (msg: string) => void; creating: boolean; onCreatingChange: (open: boolean) => void }) {
  const { orders, devices, currentUser } = store;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"abiertas" | "all" | ServiceState>("abiertas");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = orders.find((o) => o.id === selectedId);

  function advance(order: ServiceOrder) {
    const device = devices.find((d) => d.id === order.deviceId);
    if (!device) return;
    const step = advanceOrder(order, device, currentUser, Date.now());
    if (!step) return;
    store.setOrders((list) => list.map((o) => (o.id === order.id ? step.order : o)));
    store.setDevices((list) => list.map((d) => (d.id === device.id ? step.device : d)));
    notify(`${orderCode(order.number)}: ${SERVICE_LABEL[step.order.state]}`);
  }

  const dialog = (
    <NewOrderDialog
      open={creating}
      store={store}
      onClose={() => onCreatingChange(false)}
      onSaved={(order) => {
        notify(`Orden ${orderCode(order.number)} creada`);
        setFilter("abiertas");
        setSelectedId(order.id);
      }}
    />
  );

  if (selected) {
    const next = nextState(selected.state);
    return (
      <section aria-label={`Orden ${orderCode(selected.number)}`} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Btn size="sm" variant="ghost" onClick={() => setSelectedId(null)}>
            ← Volver a las órdenes
          </Btn>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-xl text-text">
              {orderCode(selected.number)} · {selected.model}
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-text-muted">
              <Imei value={selected.imei} />
              <Pill tone={SERVICE_TONE[selected.state]}>{SERVICE_LABEL[selected.state]}</Pill>
              {selected.byWarranty && <Pill tone="brand">Por garantía</Pill>}
            </p>
          </div>
          {next && (
            <Btn variant="primary" onClick={() => advance(selected)}>
              Pasar a {SERVICE_LABEL[next]}
            </Btn>
          )}
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Datos de la orden">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt className="text-text-muted">Cliente</dt>
              <dd className="text-text">
                {selected.customer} · {selected.phone}
              </dd>
              <dt className="text-text-muted">Problema</dt>
              <dd className="text-text">{selected.issue}</dd>
              <dt className="text-text-muted">Cobro</dt>
              <dd className="text-text">{selected.byWarranty ? "Cubierta por la garantía: sin costo." : selected.estimate ? `Presupuesto de ${formatMoney(selected.estimate)}.` : "Sin presupuesto registrado."}</dd>
            </dl>
          </Panel>
          <Panel title="Seguimiento">
            <ol className="flex flex-col divide-y divide-border" aria-label="Pasos de la orden">
              {[...selected.log].reverse().map((l) => (
                <li key={l.state} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                  <span className="font-semibold text-text">{SERVICE_LABEL[l.state]}</span>
                  <span className="text-[12px] text-text-muted">
                    {formatDateTime(l.at)} · {l.by}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        {dialog}
      </section>
    );
  }

  const visible = orders
    .filter((o) => (filter === "all" ? true : filter === "abiertas" ? isOpenOrder(o) : o.state === filter))
    .filter((o) => !query || matches(`${orderCode(o.number)} ${o.imei} ${o.model} ${o.customer} ${o.issue}`, query))
    .sort((a, b) => b.number - a.number);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar órdenes" placeholder="IMEI, cliente o problema…" />
        <Field label="Estado" className="w-full sm:w-44">
          {(id) => (
            <select id={id} className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
              {FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="text-[13px] text-text-muted sm:ml-auto" aria-live="polite">
          {visible.length} de {orders.length} órdenes
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg">
          {orders.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
              <p className="text-sm text-text-muted">Todavía no hay órdenes de servicio. Recibe un equipo ligándolo a su IMEI.</p>
              <Btn variant="primary" onClick={() => onCreatingChange(true)}>
                Nueva orden
              </Btn>
            </div>
          ) : (
            <Empty>Ninguna orden coincide con los filtros.</Empty>
          )}
        </div>
      ) : (
        <Table label="Órdenes de servicio técnico" minWidth="58rem" head={["Orden", "Equipo", "Cliente", "Problema", "Estado", "Cobro", "Siguiente paso"]}>
          {visible.map((o) => {
            const next = nextState(o.state);
            return (
              <tr key={o.id}>
                <th scope="row" className="font-normal whitespace-nowrap">
                  <button type="button" onClick={() => setSelectedId(o.id)} aria-label={`Ver orden ${orderCode(o.number)}`} className="rounded-sm font-semibold text-brand-ink underline-offset-2 hover:underline">
                    {orderCode(o.number)}
                  </button>
                </th>
                <td className="max-w-56">
                  <span className="block truncate font-semibold text-text">{o.model}</span>
                  <span className="block text-[12px] text-text-muted">
                    <Imei value={o.imei} />
                  </span>
                </td>
                <td className="max-w-40 truncate">{o.customer}</td>
                <td className="max-w-64">
                  <span className="block truncate">{o.issue}</span>
                </td>
                <td>
                  <Pill tone={SERVICE_TONE[o.state]}>{SERVICE_LABEL[o.state]}</Pill>
                </td>
                <td className="whitespace-nowrap">{o.byWarranty ? <Pill tone="brand">Garantía</Pill> : o.estimate ? formatMoney(o.estimate) : "—"}</td>
                <td>
                  {next ? (
                    <Btn size="sm" onClick={() => advance(o)} aria-label={`Pasar ${orderCode(o.number)} a ${SERVICE_LABEL[next]}`}>
                      Pasar a {SERVICE_LABEL[next]}
                    </Btn>
                  ) : (
                    <span className="text-[13px] text-text-muted">Entregado</span>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {dialog}
    </div>
  );
}

function NewOrderDialog({ open, store, onClose, onSaved }: { open: boolean; store: ImeonStore; onClose: () => void; onSaved: (order: ServiceOrder) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Nueva orden de servicio">
      {open && <NewOrderFields store={store} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  );
}

function NewOrderFields({ store, onClose, onSaved }: { store: ImeonStore; onClose: () => void; onSaved: (order: ServiceOrder) => void }) {
  const { devices, orders, warranties, today, currentUser } = store;
  const candidates = serviceCandidates(devices, orders);
  const [draft, setDraft] = useState<ServiceDraft>({ deviceId: "", customer: "", phone: "", issue: "", estimate: "" });
  const [errors, setErrors] = useState<ReturnType<typeof validateServiceOrder>>({});
  const set = (key: keyof ServiceDraft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const device = candidates.find((d) => d.id === draft.deviceId);
  const covered = device ? device.status === "vendido" && hasActiveWarranty(device.id, warranties, today) : false;

  function save() {
    const found = validateServiceOrder(draft, devices, orders);
    setErrors(found);
    if (Object.keys(found).length || !device) return;
    const result = openServiceOrder(draft, device, orders, warranties, currentUser, Date.now());
    store.setOrders((list) => [...list, result.order]);
    store.setDevices((list) => list.map((d) => (d.id === device.id ? result.device : d)));
    onSaved(result.order);
    onClose();
  }

  return (
    <form
      noValidate
      aria-label="Nueva orden de servicio"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4"
    >
      <Field label="Equipo (por IMEI)">
        {(id) => (
          <>
            <select id={id} className={inputClass} value={draft.deviceId} onChange={(e) => set("deviceId")(e.target.value)} {...invalid(id, errors.deviceId)}>
              <option value="">Elige un equipo…</option>
              {candidates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.imei} · {d.model} {d.storage} ({STATUS_LABEL[d.status]})
                </option>
              ))}
            </select>
            <FieldError id={id}>{errors.deviceId}</FieldError>
          </>
        )}
      </Field>
      {device && (
        <Note>
          {covered ? "Este equipo tiene una garantía vigente: la orden entra por garantía y no se cobra." : device.status === "vendido" ? "La garantía de este equipo ya venció: la orden se cobra según el presupuesto." : "Equipo en stock: es una revisión interna, sin cobro."}
        </Note>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Quién lo entrega" value={draft.customer} onChange={set("customer")} error={errors.customer} maxLength={80} />
        <TextField label="Teléfono" value={draft.phone} onChange={set("phone")} error={errors.phone} inputMode="tel" />
      </div>
      <Field label="Qué le pasa al equipo">
        {(id) => (
          <>
            <textarea id={id} rows={3} className={inputClass} value={draft.issue} onChange={(e) => set("issue")(e.target.value)} maxLength={200} {...invalid(id, errors.issue)} />
            <FieldError id={id}>{errors.issue}</FieldError>
          </>
        )}
      </Field>
      {!covered && <TextField label="Presupuesto (COP, opcional)" value={draft.estimate} onChange={set("estimate")} error={errors.estimate} inputMode="numeric" placeholder="Ej. 180.000" />}
      <FormActions onCancel={onClose} submit="Crear orden" />
    </form>
  );
}
