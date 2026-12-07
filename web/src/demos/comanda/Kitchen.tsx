import { Btn, Empty, Pill, type Tone } from "@/demos/kit/ui";
import { advanceTicket, ADVANCE_LABEL, ALLERGENS, COURSE_LABEL, delayLevel, formatElapsed, tableLabel, ticketElapsed, ticketLines, TICKET_STATUS_LABEL, type Ticket, type TicketStatus } from "./data";
import type { ComandaStore } from "./store";

const COLUMNS: { status: TicketStatus; title: string; tone: Tone; empty: string }[] = [
  { status: "new", title: "Nuevas", tone: "brand", empty: "Sin comandas nuevas." },
  { status: "preparing", title: "Preparando", tone: "warning", empty: "Nada en preparación." },
  { status: "ready", title: "Listas", tone: "success", empty: "Nada listo para salir." },
  { status: "delivered", title: "Entregadas", tone: "neutral", empty: "Aún no se entrega nada." },
];

/** Tablero de cocina pensado para tableta: columnas por estado, cronómetro por comanda y un botón grande para avanzar. */
export function Kitchen({ store, notify }: { store: ComandaStore; notify: (msg: string) => void }) {
  const { tickets, now } = store;

  function advance(ticket: Ticket) {
    const at = store.clock();
    store.setTickets((list) => list.map((t) => (t.id === ticket.id ? advanceTicket(t, at) : t)));
    if (ticket.status === "held") notify("Tiempo lanzado a cocina");
  }

  const held = tickets.filter((t) => t.status === "held");
  const late = tickets.filter((t) => delayLevel(t, now) === "late").length;

  return (
    <div className="flex flex-col gap-5">
      {late > 0 && (
        <p role="status" className="rounded-lg bg-danger-muted px-4 py-3 text-sm font-semibold text-danger">
          {late === 1 ? "Hay 1 comanda demorada." : `Hay ${late} comandas demoradas.`} Atiéndelas primero.
        </p>
      )}

      {held.length > 0 && (
        <section aria-label="Tiempos en espera" className="flex flex-col gap-2 rounded-xl border border-dashed border-border-strong p-3">
          <h3 className="text-sm font-semibold text-text">En espera ({held.length})</h3>
          <p className="text-[13px] text-text-muted">Son los siguientes tiempos de mesas que ya comen. Lánzalos cuando el salón lo pida.</p>
          <ul className="flex flex-wrap gap-2">
            {held.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-lg bg-surface px-3 py-2 text-sm">
                <span className="text-text">
                  {tableLabel(store.tables, t.tableId)} · {COURSE_LABEL[t.course] ?? `Tiempo ${t.course}`}
                </span>
                <Btn onClick={() => advance(t)} aria-label={`Lanzar a cocina ${tableLabel(store.tables, t.tableId)}, ${COURSE_LABEL[t.course]}`} className="min-h-11!">
                  Lanzar
                </Btn>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          let list = tickets.filter((t) => t.status === col.status);
          list = col.status === "delivered" ? list.sort((a, b) => (b.deliveredAt ?? 0) - (a.deliveredAt ?? 0)).slice(0, 6) : list.sort((a, b) => a.sentAt - b.sentAt);
          return (
            <section key={col.status} aria-label={col.title} className="flex flex-col gap-3 rounded-xl bg-bg p-3">
              <h3 className="flex items-center justify-between gap-2 px-1 text-base font-semibold text-text">
                {col.title}
                <Pill tone={col.tone}>{tickets.filter((t) => t.status === col.status).length}</Pill>
              </h3>
              {list.length === 0 ? (
                <Empty>{col.empty}</Empty>
              ) : (
                <ul className="flex flex-col gap-3">
                  {list.map((t) => (
                    <li key={t.id}>
                      <TicketCard store={store} ticket={t} onAdvance={() => advance(t)} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TicketCard({ store, ticket, onAdvance }: { store: ComandaStore; ticket: Ticket; onAdvance: () => void }) {
  const { now } = store;
  const level = delayLevel(ticket, now);
  const items = ticketLines(store.lines, ticket.id);
  const table = tableLabel(store.tables, ticket.tableId);
  const label = ADVANCE_LABEL[ticket.status];
  const border = level === "late" ? "border-danger" : level === "warn" ? "border-warning" : "border-border";
  const caption = ticket.status === "ready" ? "salió en" : ticket.status === "delivered" ? "total" : "en cocina";

  return (
    <article aria-label={`Comanda ${ticket.number}, ${table}`} className={`flex flex-col gap-3 rounded-xl border-2 bg-surface p-3 ${border}`}>
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-lg text-text">{table}</p>
          <p className="text-[13px] text-text-muted">
            Comanda {ticket.number} · {COURSE_LABEL[ticket.course] ?? `Tiempo ${ticket.course}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <p className={`text-xl font-semibold tabular-nums ${level === "late" ? "text-danger" : level === "warn" ? "text-warning" : "text-text"}`}>
            <time>{formatElapsed(ticketElapsed(ticket, now))}</time>
          </p>
          <p className="text-[12px] text-text-subtle">{caption}</p>
        </div>
      </header>

      {level !== "ok" && <Pill tone={level === "late" ? "danger" : "warning"}>{level === "late" ? "Demorada" : "Va tardando"}</Pill>}

      <ul className="flex flex-col gap-1.5">
        {items.map((l) => (
          <li key={l.id} className="text-[15px] text-text">
            <span className="font-semibold">
              {l.qty} × {l.name}
            </span>
            {l.note && <span className="block text-sm font-semibold text-brand-ink">Nota: {l.note}</span>}
            {l.allergens.length > 0 && <span className="block text-sm font-semibold text-danger">Alergia: {l.allergens.map((a) => ALLERGENS.find((x) => x.id === a)?.label).join(", ")}</span>}
          </li>
        ))}
      </ul>

      {label ? (
        <Btn variant="primary" onClick={onAdvance} aria-label={`${label}: comanda ${ticket.number}, ${table}`} className="min-h-14! w-full text-base!">
          {label}
        </Btn>
      ) : (
        <Pill tone="neutral">{TICKET_STATUS_LABEL[ticket.status]}</Pill>
      )}
    </article>
  );
}
