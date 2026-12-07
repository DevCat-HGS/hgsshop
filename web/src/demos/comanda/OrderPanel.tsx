import { useState } from "react";
import { formatMoney } from "@/demos/kit/format";
import { Btn, Dialog, Field, FormError, inputClass, Pill, type Tone } from "@/demos/kit/ui";
import {
  addDishToLines,
  ALLERGENS,
  COURSE_LABEL,
  COURSES,
  formatMinutes,
  freeTables,
  lineTotal,
  mergeTables,
  moveTable,
  reopenTable,
  requestBill,
  releaseTable,
  sendDrafts,
  subtotal,
  tableLabel,
  TABLE_STATUS_LABEL,
  TICKET_STATUS_LABEL,
  unmergeTable,
  validateSend,
  advanceTicket,
  type Allergen,
  type Dish,
  type Line,
  type Table,
  type TicketStatus,
} from "./data";
import { MenuPicker } from "./MenuPicker";
import type { ComandaStore } from "./store";

const TICKET_TONE: Record<TicketStatus, Tone> = { held: "neutral", new: "brand", preparing: "warning", ready: "success", delivered: "neutral" };

/** Pedido de una mesa: lo que falta enviar (editable) y lo que ya está en cocina. */
export function OrderPanel({
  store,
  table,
  notify,
  onBack,
  onBill,
  onSelect,
}: {
  store: ComandaStore;
  table: Table;
  notify: (msg: string) => void;
  onBack: () => void;
  onBill: () => void;
  onSelect: (id: string | null) => void;
}) {
  const { tables, lines, tickets, dishes, sales, now } = store;
  const [picking, setPicking] = useState(false);
  const [dialog, setDialog] = useState<"move" | "merge" | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const mine = lines.filter((l) => l.tableId === table.id);
  const drafts = mine.filter((l) => !l.ticketId);
  const sent = mine.filter((l) => l.ticketId);
  const myTickets = tickets.filter((t) => t.tableId === table.id).sort((a, b) => a.course - b.course || a.number - b.number);
  const held = myTickets.filter((t) => t.status === "held");
  const merged = tables.filter((t) => t.mergedInto === table.id);
  const total = subtotal(sent);
  const counts: Record<string, number> = {};
  for (const l of drafts) counts[l.dishId] = (counts[l.dishId] ?? 0) + l.qty;

  function updateLine(id: string, change: Partial<Line>) {
    store.setLines((list) => list.map((l) => (l.id === id ? { ...l, ...change } : l)));
    setProblems([]);
  }

  function changeQty(line: Line, delta: number) {
    const qty = line.qty + delta;
    if (qty < 1) store.setLines((list) => list.filter((l) => l.id !== line.id));
    else if (qty <= 99) updateLine(line.id, { qty });
  }

  function add(dish: Dish) {
    if (!dish.available) return;
    store.setLines((list) => addDishToLines(list, table.id, dish));
    if (table.status === "bill") store.setTables((list) => reopenTable(list, table.id));
    setProblems([]);
  }

  function send() {
    const issues = validateSend(drafts, dishes);
    setProblems(issues);
    if (issues.length) return;
    const result = sendDrafts(lines, tickets, sales, table.id, store.clock());
    store.setLines(result.lines);
    store.setTickets(result.tickets);
    if (table.status === "bill") store.setTables((list) => reopenTable(list, table.id));
    notify(result.created.length > 1 ? "Comanda enviada: el primer tiempo ya está en cocina" : "Comanda enviada a cocina");
  }

  function launch(id: string) {
    store.setTickets((list) => list.map((t) => (t.id === id ? advanceTicket(t, store.clock()) : t)));
    notify("Tiempo lanzado a cocina");
  }

  function askBill() {
    if (table.status === "occupied") store.setTables((list) => requestBill(list, table.id));
    onBill();
  }

  function release() {
    store.setTables((list) => releaseTable(list, table.id));
    store.setLines((list) => list.filter((l) => l.tableId !== table.id));
    store.setTickets((list) => list.filter((t) => t.tableId !== table.id));
    notify("Mesa liberada");
    onSelect(null);
  }

  return (
    <section aria-label={`Pedido de ${tableLabel(tables, table.id)}`} className="flex flex-col gap-4 rounded-xl border border-border bg-bg p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-xl text-text">{tableLabel(tables, table.id)}</h3>
          <p className="text-[13px] text-text-muted">
            {table.guests} {table.guests === 1 ? "persona" : "personas"} · {table.openedAt ? formatMinutes(now - table.openedAt) : "recién abierta"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone={table.status === "bill" ? "warning" : "brand"}>{TABLE_STATUS_LABEL[table.status]}</Pill>
          <Btn variant="ghost" onClick={onBack} className="min-h-11! lg:hidden">
            Volver al mapa
          </Btn>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <Btn variant="primary" onClick={() => setPicking(true)} className="min-h-12! px-5! text-base!">
          Agregar platos
        </Btn>
        <Btn onClick={() => setDialog("move")} className="min-h-12!">
          Mover
        </Btn>
        <Btn onClick={() => setDialog("merge")} className="min-h-12!">
          Juntar mesa
        </Btn>
      </div>

      {merged.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
          Juntada con {merged.map((m) => m.name).join(", ")}.
          {merged.map((m) => (
            <Btn key={m.id} size="sm" variant="ghost" onClick={() => store.setTables((list) => unmergeTable(list, m.id))} aria-label={`Separar ${m.name}`}>
              Separar {m.name}
            </Btn>
          ))}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold text-text">Por enviar</h4>
        {drafts.length === 0 ? (
          <p className="rounded-lg bg-surface px-3 py-4 text-sm text-text-muted">Nada por enviar. Agrega platos de la carta.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {drafts.map((l) => (
              <DraftRow key={l.id} line={l} onQty={(d) => changeQty(l, d)} onChange={(c) => updateLine(l.id, c)} onRemove={() => store.setLines((list) => list.filter((x) => x.id !== l.id))} />
            ))}
          </ul>
        )}
        {problems.length > 0 && (
          <div role="alert" className="flex flex-col gap-0.5 text-sm text-danger">
            {problems.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        )}
        <Btn variant="primary" disabled={drafts.length === 0} onClick={send} className="min-h-12! text-base!">
          Enviar a cocina{drafts.length ? ` (${drafts.reduce((n, l) => n + l.qty, 0)})` : ""}
        </Btn>
      </div>

      {sent.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold text-text">En cocina</h4>
          <ul className="flex flex-col gap-1.5">
            {sent.map((l) => {
              const ticket = tickets.find((t) => t.id === l.ticketId);
              return (
                <li key={l.id} className="flex items-start justify-between gap-3 rounded-lg bg-surface px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold text-text">
                      {l.qty} × {l.name}
                    </span>
                    {l.note && <span className="block text-[12px] text-text-muted">{l.note}</span>}
                    {l.allergens.length > 0 && <span className="block text-[12px] font-semibold text-danger">Alergia: {l.allergens.map((a) => ALLERGENS.find((x) => x.id === a)?.label).join(", ")}</span>}
                  </span>
                  {ticket && <Pill tone={TICKET_TONE[ticket.status]}>{TICKET_STATUS_LABEL[ticket.status]}</Pill>}
                </li>
              );
            })}
          </ul>
          {held.map((t) => (
            <Btn key={t.id} onClick={() => launch(t.id)} className="min-h-12!">
              Pedir {COURSE_LABEL[t.course]?.toLowerCase() ?? `tiempo ${t.course}`} a cocina
            </Btn>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <p className="text-sm text-text-muted">
          Llevan <span className="text-lg font-semibold text-text tabular-nums">{formatMoney(total)}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {mine.length === 0 && (
            <Btn onClick={release} className="min-h-12!">
              Liberar mesa
            </Btn>
          )}
          <Btn variant="primary" disabled={sent.length === 0} onClick={askBill} className="min-h-12! px-5! text-base!">
            Cuenta
          </Btn>
        </div>
      </div>

      <MenuPicker open={picking} onClose={() => setPicking(false)} title={`Agregar platos a ${tableLabel(tables, table.id)}`} dishes={dishes} counts={counts} onAdd={add} />
      <TablePickDialog
        key={dialog ?? "none"}
        open={dialog !== null}
        title={dialog === "move" ? `Mover ${table.name} a otra mesa` : `Juntar otra mesa con ${table.name}`}
        hint={dialog === "move" ? "Se llevan los comensales, el pedido y las comandas. Solo mesas con lugar para todos." : "La mesa elegida suma sus lugares a esta."}
        submitLabel={dialog === "move" ? "Mover" : "Juntar"}
        options={freeTables(tables, table.id).filter((t) => dialog !== "move" || t.seats >= table.guests)}
        onClose={() => setDialog(null)}
        onPick={(id) => {
          if (dialog === "move") {
            const r = moveTable(tables, lines, tickets, table.id, id);
            store.setTables(r.tables);
            store.setLines(r.lines);
            store.setTickets(r.tickets);
            notify(`Pedido movido a ${tables.find((t) => t.id === id)?.name}`);
            onSelect(id);
          } else {
            store.setTables(mergeTables(tables, table.id, id));
            notify("Mesas juntadas");
          }
          setDialog(null);
        }}
      />
    </section>
  );
}

function DraftRow({ line, onQty, onChange, onRemove }: { line: Line; onQty: (delta: number) => void; onChange: (change: Partial<Line>) => void; onRemove: () => void }) {
  const toggle = (id: Allergen) => onChange({ allergens: line.allergens.includes(id) ? line.allergens.filter((a) => a !== id) : [...line.allergens, id] });
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-[15px] font-semibold text-text">{line.name}</p>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onQty(-1)} aria-label={`Quitar una unidad de ${line.name}`} className="grid size-11 place-items-center rounded-full bg-surface-hover text-lg font-semibold text-text hover:bg-depth">
            −
          </button>
          <span aria-label={`Cantidad de ${line.name}`} className="w-8 text-center text-base font-semibold tabular-nums">
            {line.qty}
          </span>
          <button type="button" onClick={() => onQty(1)} aria-label={`Agregar una unidad de ${line.name}`} className="grid size-11 place-items-center rounded-full bg-surface-hover text-lg font-semibold text-text hover:bg-depth">
            +
          </button>
        </div>
        <p className="w-24 text-right text-sm text-text-muted tabular-nums">{formatMoney(lineTotal(line))}</p>
      </div>
      <Field label={`Nota para ${line.name}`}>
        {(id) => <input id={id} value={line.note} maxLength={80} placeholder='Ej. "sin cebolla"' onChange={(e) => onChange({ note: e.target.value })} className={`${inputClass} min-h-11`} />}
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[13px] font-semibold text-text-muted">
          Tiempo
          <select aria-label={`Tiempo de ${line.name}`} value={line.course} onChange={(e) => onChange({ course: Number(e.target.value) })} className={`${inputClass} min-h-11 w-auto`}>
            {COURSES.map((c) => (
              <option key={c} value={c}>
                {COURSE_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <details className="min-w-0 flex-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-brand-ink">
            Alérgenos{line.allergens.length ? ` (${line.allergens.length})` : ""}
          </summary>
          <div role="group" aria-label={`Alérgenos de ${line.name}`} className="flex flex-wrap gap-2 pb-1">
            {ALLERGENS.map((a) => (
              <button key={a.id} type="button" aria-pressed={line.allergens.includes(a.id)} onClick={() => toggle(a.id)} className={`min-h-10 rounded-full px-3 text-[13px] font-semibold ${line.allergens.includes(a.id) ? "bg-danger-muted text-danger ring-1 ring-danger" : "bg-surface-hover text-text hover:bg-depth"}`}>
                {a.label}
              </button>
            ))}
          </div>
        </details>
        <Btn variant="ghost" onClick={onRemove} aria-label={`Quitar ${line.name} del pedido`} className="min-h-11!">
          Quitar
        </Btn>
      </div>
    </li>
  );
}

function TablePickDialog({ open, title, hint, submitLabel, options, onClose, onPick }: { open: boolean; title: string; hint: string; submitLabel: string; options: Table[]; onClose: () => void; onPick: (id: string) => void }) {
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  function submit() {
    if (!id) return setError("Elige una mesa libre.");
    onPick(id);
  }
  return (
    <Dialog open={open} onClose={onClose} title={title} onSubmit={submit} submitLabel={submitLabel}>
      {options.length === 0 ? (
        <p className="text-sm text-text-muted">No hay mesas libres en este momento.</p>
      ) : (
        <Field label="Mesa libre" hint={hint}>
          {(fid) => (
            <select
              id={fid}
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setError("");
              }}
              className={`${inputClass} min-h-11`}
            >
              <option value="">Elige una mesa…</option>
              {options.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.seats} lugares)
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <div className="mt-2">
        <FormError>{error}</FormError>
      </div>
    </Dialog>
  );
}
