import { useState } from "react";
import { formatMoney } from "@/demos/kit/format";
import { Dialog, Empty, Field, FormError, inputClass, Pill, type Tone } from "@/demos/kit/ui";
import { billTotals, formatMinutes, openTable, seatsOf, TABLE_STATUS_LABEL, tableLabel, validateGuests, visibleTables, WAITERS, type Table, type TableStatus } from "./data";
import { BillDialog } from "./Bill";
import { OrderPanel } from "./OrderPanel";
import type { ComandaStore } from "./store";

const STATUS_TONE: Record<TableStatus, Tone> = { free: "neutral", occupied: "brand", bill: "warning", reserved: "neutral" };
const STATUS_CARD: Record<TableStatus, string> = {
  free: "border-border bg-surface hover:bg-surface-hover",
  occupied: "border-brand bg-brand-muted hover:bg-brand/40",
  bill: "border-warning bg-warning-muted hover:bg-warning/20",
  reserved: "border-dashed border-border-strong bg-bg hover:bg-surface-hover",
};

/** Mapa de mesas y, al elegir una, su pedido. En móvil se ve una cosa a la vez. */
export function Tables({ store, notify, selectedId, onSelect }: { store: ComandaStore; notify: (msg: string) => void; selectedId: string | null; onSelect: (id: string | null) => void }) {
  const { tables, now } = store;
  const [opening, setOpening] = useState<Table | null>(null);
  const [billing, setBilling] = useState<string | null>(null);

  const visible = visibleTables(tables);
  const selected = visible.find((t) => t.id === selectedId && (t.status === "occupied" || t.status === "bill")) ?? null;
  const count = (s: TableStatus) => visible.filter((t) => t.status === s).length;

  function press(t: Table) {
    if (t.status === "free" || t.status === "reserved") setOpening(t);
    else onSelect(t.id);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <section aria-label="Mapa de mesas" className={`flex flex-col gap-4 ${selected ? "hidden lg:flex" : ""}`}>
        <ul className="flex flex-wrap gap-2 text-[13px]" aria-label="Resumen">
          {(["free", "occupied", "bill", "reserved"] as TableStatus[]).map((s) => (
            <li key={s}>
              <Pill tone={STATUS_TONE[s]}>
                {TABLE_STATUS_LABEL[s]}: {count(s)}
              </Pill>
            </li>
          ))}
        </ul>
        {visible.length === 0 ? (
          <Empty>No hay mesas.</Empty>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => press(t)}
                  aria-pressed={selected?.id === t.id}
                  aria-label={`${tableLabel(tables, t.id)}, ${TABLE_STATUS_LABEL[t.status].toLowerCase()}`}
                  className={`flex min-h-36 w-full flex-col justify-between gap-2 rounded-xl border-2 p-3 text-left transition-colors ${STATUS_CARD[t.status]} ${selected?.id === t.id ? "ring-2 ring-brand-ink ring-offset-2 ring-offset-bg-raised" : ""}`}
                >
                  <span className="flex flex-col items-start gap-1.5">
                    <span className="font-display text-lg leading-tight text-text">{tableLabel(tables, t.id)}</span>
                    <Pill tone={STATUS_TONE[t.status]}>{TABLE_STATUS_LABEL[t.status]}</Pill>
                  </span>
                  <span className="text-[13px] text-text-muted">
                    {t.status === "free" && `${seatsOf(tables, t.id)} lugares`}
                    {t.status === "reserved" && (t.reservation || "Reservada")}
                    {(t.status === "occupied" || t.status === "bill") && (
                      <>
                        {t.guests} {t.guests === 1 ? "persona" : "personas"}
                        <span className="block font-semibold text-text tabular-nums">{t.openedAt ? formatMinutes(now - t.openedAt) : "recién abierta"}</span>
                      </>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[13px] text-text-subtle">Toca una mesa libre para abrirla, o una ocupada para ver su pedido.</p>
      </section>

      {selected ? (
        <OrderPanel store={store} table={selected} notify={notify} onBack={() => onSelect(null)} onBill={() => setBilling(selected.id)} onSelect={onSelect} />
      ) : (
        <ServiceSummary store={store} onSelect={onSelect} />
      )}

      <OpenTableDialog
        table={opening}
        seats={opening ? seatsOf(tables, opening.id) : 0}
        onClose={() => setOpening(null)}
        onOpen={(guests, waiter) => {
          if (!opening) return;
          store.setTables((list) => openTable(list, opening.id, guests, store.clock(), waiter));
          notify(`${opening.name} abierta`);
          onSelect(opening.id);
          setOpening(null);
        }}
      />
      <BillDialog
        store={store}
        table={billing ? (tables.find((t) => t.id === billing) ?? null) : null}
        onClose={() => setBilling(null)}
        onPaid={() => {
          setBilling(null);
          onSelect(null);
        }}
        notify={notify}
      />
    </div>
  );
}

/** Con ninguna mesa elegida, en pantalla ancha: qué está abierto ahora y cuánto va en cada cuenta. */
function ServiceSummary({ store, onSelect }: { store: ComandaStore; onSelect: (id: string) => void }) {
  const { tables, lines, tickets, now } = store;
  const open = visibleTables(tables).filter((t) => t.status === "occupied" || t.status === "bill");
  const inKitchen = tickets.filter((k) => k.status === "new" || k.status === "preparing").length;
  const ready = tickets.filter((k) => k.status === "ready").length;
  const rows = open.map((t) => ({ t, total: billTotals(lines.filter((l) => l.tableId === t.id), 0).total }));
  const onTables = rows.reduce((sum, r) => sum + r.total, 0);
  return (
    <section aria-label="Servicio ahora" className="hidden flex-col gap-3 self-start rounded-xl border border-border bg-bg p-4 lg:flex">
      <h2 className="font-display text-base text-text">Servicio ahora</h2>
      <p className="text-sm text-text-muted">
        {open.length === 0 ? "Ninguna mesa abierta todavía." : `${formatMoney(onTables)} en ${open.length} ${open.length === 1 ? "cuenta abierta" : "cuentas abiertas"}.`}
      </p>
      <ul className="flex gap-2 text-[13px]" aria-label="Cocina">
        <li><Pill tone={inKitchen ? "brand" : "neutral"}>En cocina: {inKitchen}</Pill></li>
        <li><Pill tone={ready ? "success" : "neutral"}>Listas para servir: {ready}</Pill></li>
      </ul>
      {rows.length > 0 && (
        <ul className="-mx-2 flex flex-col">
          {rows.map(({ t, total }) => (
            <li key={t.id}>
              <button type="button" onClick={() => onSelect(t.id)} className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left hover:bg-surface-hover">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-text">{tableLabel(tables, t.id)}</span>
                  <span className="block text-[12px] text-text-muted">{[t.waiter, t.status === "bill" ? "Pidió la cuenta" : t.openedAt ? formatMinutes(now - t.openedAt) : "Recién abierta"].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-text">{formatMoney(total)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[12px] text-text-subtle">Toca una mesa para ver o tomar su pedido.</p>
    </section>
  );
}

function OpenTableDialog({ table, seats, onClose, onOpen }: { table: Table | null; seats: number; onClose: () => void; onOpen: (guests: number, waiter: string) => void }) {
  const [text, setText] = useState("");
  const [waiter, setWaiter] = useState(WAITERS[0]);
  const [error, setError] = useState("");
  // Cada vez que se elige otra mesa, el formulario parte de cero (ajuste de estado durante el render).
  const [forId, setForId] = useState<string | null>(null);
  if ((table?.id ?? null) !== forId) {
    setForId(table?.id ?? null);
    setText(table ? String(Math.min(2, seats)) : "");
    setError("");
  }

  function submit() {
    const guests = Number(text);
    const problem = text.trim() === "" ? "Indica cuántas personas son (al menos 1)." : validateGuests(guests, seats);
    if (problem) return setError(problem);
    onOpen(guests, waiter);
  }

  return (
    <Dialog open={table !== null} onClose={onClose} title={table ? `Abrir ${table.name}` : "Abrir mesa"} onSubmit={submit} submitLabel="Abrir mesa">
      {table && (
        <div className="flex flex-col gap-3">
          {table.status === "reserved" && <p className="rounded-lg bg-surface-hover px-3 py-2 text-sm text-text">Reserva: {table.reservation || "sin nombre"}. Al abrirla se sientan los invitados.</p>}
          <Field label="¿Cuántas personas?" hint={`Esta mesa tiene ${seats} lugares.`} className="max-w-xs">
            {(id) => (
              <input
                id={id}
                type="number"
                inputMode="numeric"
                value={text}
                autoFocus
                onChange={(e) => {
                  setText(e.target.value);
                  setError("");
                }}
                aria-invalid={error ? true : undefined}
                className={`${inputClass} min-h-12 text-base`}
              />
            )}
          </Field>
          <Field label="Mesero" className="max-w-xs">
            {(id) => (
              <select id={id} value={waiter} onChange={(e) => setWaiter(e.target.value)} className={`${inputClass} min-h-12 text-base`}>
                {WAITERS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <FormError>{error}</FormError>
        </div>
      )}
    </Dialog>
  );
}
