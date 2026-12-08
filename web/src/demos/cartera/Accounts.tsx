import { useState } from "react";
import { ImportDialog, type ImportField } from "@/demos/kit/ImportDialog";
import { formatMoney, matches } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Field, inputClass, Panel, SearchField, Stat, Table } from "@/demos/kit/ui";
import { exportInvoices } from "./exports";
import { invalid } from "./a11y";
import { FieldError, StatusPill } from "./parts";
import {
  addDays,
  addPayment,
  ageDays,
  applyImport,
  balance,
  daysBetween,
  debtorName,
  duePhrase,
  formatDay,
  invoiceCode,
  newId,
  nextNumber,
  paidTotal,
  parseAmount,
  settlePayment,
  statusOf,
  validateImportRow,
  validateInvoice,
  validatePayment,
  validateVoid,
  type Invoice,
  type ImportValues,
  type Status,
} from "./data";
import type { CarteraStore } from "./store";

interface Props {
  store: CarteraStore;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  debtorFilter: string;
  onDebtorFilterChange: (id: string) => void;
  notify: (msg: string) => void;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
  importing: boolean;
  onImportingChange: (open: boolean) => void;
}

const STATUS_FILTERS: { value: "all" | Status; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "al_dia", label: "Al día" },
  { value: "por_vencer", label: "Por vencer" },
  { value: "vencida", label: "Vencida" },
  { value: "pagada", label: "Pagada" },
  { value: "anulada", label: "Anulada" },
];

export function Accounts({ store, selectedId, onSelect, debtorFilter, onDebtorFilterChange, notify, creating, onCreatingChange, importing, onImportingChange }: Props) {
  const { invoices, debtors, today } = store;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Status>("all");

  const selected = invoices.find((i) => i.id === selectedId);

  const dialogs = (
    <>
      <InvoiceForm
        open={creating}
        store={store}
        onClose={() => onCreatingChange(false)}
        onSaved={(invoice) => {
          notify(`Cuenta ${invoiceCode(invoice.number)} creada`);
          onSelect(invoice.id);
        }}
      />
      <AccountImport store={store} open={importing} onClose={() => onImportingChange(false)} onDone={(n) => notify(`${n} ${n === 1 ? "cuenta importada" : "cuentas importadas"}`)} />
    </>
  );

  if (selected) {
    return (
      <>
        <AccountDetail invoice={selected} store={store} onBack={() => onSelect(null)} notify={notify} />
        {dialogs}
      </>
    );
  }

  const visible = invoices
    .filter((i) => (status === "all" || statusOf(i, today) === status) && (debtorFilter === "all" || i.debtorId === debtorFilter))
    .filter((i) => !query || matches(`${invoiceCode(i.number)} ${debtorName(debtors, i.debtorId)} ${i.concept}`, query))
    .sort((a, b) => a.due.localeCompare(b.due) || a.number - b.number);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar cuentas" placeholder="Cliente, concepto o número…" />
        <Field label="Estado" className="w-full sm:w-40">
          {(id) => (
            <select id={id} className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as "all" | Status)}>
              {STATUS_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Cliente" className="w-full sm:w-56">
          {(id) => (
            <select id={id} className={inputClass} value={debtorFilter} onChange={(e) => onDebtorFilterChange(e.target.value)}>
              <option value="all">Todos</option>
              {[...debtors]
                .sort((a, b) => a.name.localeCompare(b.name, "es"))
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          )}
        </Field>
        <p className="text-[13px] text-text-muted sm:ml-auto" aria-live="polite">
          {visible.length} de {invoices.length} cuentas
        </p>
        <Btn size="sm" onClick={() => exportInvoices(visible, debtors, today)} disabled={visible.length === 0} aria-label="Exportar CSV de cuentas">
          Exportar CSV
        </Btn>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg">
          {invoices.length ? (
            <Empty>Ninguna cuenta coincide con los filtros.</Empty>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
              <p className="text-sm text-text-muted">Todavía no hay cuentas. Créalas una a una o tráelas desde tu Excel.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Btn variant="primary" onClick={() => onCreatingChange(true)}>
                  Nueva cuenta
                </Btn>
                <Btn onClick={() => onImportingChange(true)}>Importar</Btn>
              </div>
            </div>
          )}
        </div>
      ) : (
        <Table label="Cuentas por cobrar" minWidth="50rem" head={["Cuenta", "Cliente", "Vence", "Valor", "Saldo", "Estado"]}>
          {visible.map((i) => {
            const st = statusOf(i, today);
            return (
              <tr key={i.id}>
                <th scope="row" className="font-normal whitespace-nowrap">
                  <button type="button" onClick={() => onSelect(i.id)} aria-label={`Ver cuenta ${invoiceCode(i.number)} de ${debtorName(debtors, i.debtorId)}`} className="rounded-sm font-semibold text-brand-ink underline-offset-2 hover:underline">
                    {invoiceCode(i.number)}
                  </button>
                </th>
                <td className="max-w-64">
                  <span className="block truncate font-semibold text-text">{debtorName(debtors, i.debtorId)}</span>
                  <span className="block truncate text-[12px] text-text-muted">{i.concept}</span>
                </td>
                <td className="whitespace-nowrap">{formatDay(i.due, false)}</td>
                <td className="whitespace-nowrap tabular-nums">{formatMoney(i.amount)}</td>
                <td className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(balance(i))}</td>
                <td>
                  <StatusPill status={st} />
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {dialogs}
    </div>
  );
}

/* ───────────────────────────── Detalle ───────────────────────────── */

function AccountDetail({ invoice, store, onBack, notify }: { invoice: Invoice; store: CarteraStore; onBack: () => void; notify: (msg: string) => void }) {
  const { debtors, today } = store;
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const st = statusOf(invoice, today);
  const left = balance(invoice);
  const debtor = debtors.find((d) => d.id === invoice.debtorId);
  const code = invoiceCode(invoice.number);

  function update(next: Invoice) {
    store.setInvoices((list) => list.map((i) => (i.id === next.id ? next : i)));
  }

  function settle() {
    const payment = settlePayment(invoice, today, newId("p"));
    if (!payment) return;
    update(addPayment(invoice, payment));
    notify(`Cuenta ${code} pagada`);
  }

  return (
    <section aria-label={`Cuenta ${code}`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Btn size="sm" variant="ghost" onClick={onBack}>
          ← Volver a las cuentas
        </Btn>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl text-text">
            {code} · {debtor?.name ?? "Cliente eliminado"}
          </h3>
          <p className="mt-1 text-sm text-text-muted">{invoice.concept}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
            <StatusPill status={st} />
            <span>Emitida {formatDay(invoice.issued)}</span>
            <span aria-hidden="true">·</span>
            <span>
              Vence {formatDay(invoice.due)}
              {left > 0 && ` (${duePhrase(daysBetween(today, invoice.due))})`}
            </span>
            {left > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{ageDays(invoice, today)} días de antigüedad</span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {left > 0 && (
            <>
              <Btn variant="primary" onClick={() => setPaying(true)}>
                Registrar abono
              </Btn>
              <Btn onClick={settle}>Marcar pagada</Btn>
            </>
          )}
          {!invoice.voided && (
            <Btn variant="ghost" onClick={() => setVoiding(true)}>
              Anular
            </Btn>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Valor" value={formatMoney(invoice.amount)} />
        <Stat label="Abonado" value={formatMoney(paidTotal(invoice))} tone={paidTotal(invoice) > 0 ? "success" : undefined} />
        <div className="col-span-2 sm:col-span-1">
          <Stat label="Saldo" value={formatMoney(left)} tone={st === "vencida" ? "danger" : undefined} />
        </div>
      </div>

      {invoice.voided && (
        <p role="note" className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text">
          <span className="font-semibold">Anulada el {formatDay(invoice.voided.date)}.</span> Motivo: {invoice.voided.reason}
        </p>
      )}

      <Panel title="Abonos">
        {invoice.payments.length === 0 ? (
          <Empty>{invoice.voided ? "La cuenta se anuló sin abonos." : "Todavía no hay abonos."}</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {[...invoice.payments]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                  <span className="text-text">
                    {formatDay(p.date)}
                    {p.note && <span className="ml-2 text-text-muted">{p.note}</span>}
                  </span>
                  <span className="font-semibold text-success tabular-nums">{formatMoney(p.amount)}</span>
                </li>
              ))}
          </ul>
        )}
      </Panel>

      <PaymentDialog
        open={paying}
        invoice={invoice}
        today={today}
        onClose={() => setPaying(false)}
        onSave={(payment) => {
          update(addPayment(invoice, payment));
          notify(balance(addPayment(invoice, payment)) === 0 ? `Cuenta ${code} pagada` : "Abono registrado");
        }}
      />
      <VoidDialog
        open={voiding}
        invoice={invoice}
        today={today}
        onClose={() => setVoiding(false)}
        onVoid={(reason) => {
          update({ ...invoice, voided: { reason: reason.trim(), date: today } });
          notify(`Cuenta ${code} anulada`);
        }}
      />
    </section>
  );
}

function PaymentDialog({ open, invoice, today, onClose, onSave }: { open: boolean; invoice: Invoice; today: string; onClose: () => void; onSave: (p: { id: string; date: string; amount: number; note: string }) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Registrar abono">
      {open && <PaymentFields invoice={invoice} today={today} onClose={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function PaymentFields({ invoice, today, onClose, onSave }: { invoice: Invoice; today: string; onClose: () => void; onSave: (p: { id: string; date: string; amount: number; note: string }) => void }) {
  const left = balance(invoice);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({});

  function save() {
    const found = validatePayment(invoice, { amount, date }, today, formatMoney);
    setErrors(found);
    if (found.amount || found.date) return;
    onSave({ id: newId("p"), date, amount: parseAmount(amount) as number, note: note.trim().slice(0, 80) });
    onClose();
  }

  return (
    <form
      noValidate
      aria-label="Registrar abono"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-text-muted">
        Saldo de {invoiceCode(invoice.number)}: <strong className="font-semibold text-text">{formatMoney(left)}</strong>
      </p>
      <Field label="Valor del abono">
        {(id) => (
          <>
            <input id={id} className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="Ej. 500.000" {...invalid(id, errors.amount)} />
            <div>
              <Btn size="sm" variant="ghost" onClick={() => setAmount(String(left))}>
                Poner el saldo completo
              </Btn>
            </div>
            <FieldError id={id}>{errors.amount}</FieldError>
          </>
        )}
      </Field>
      <Field label="Fecha del abono">
        {(id) => (
          <>
            <input id={id} type="date" className={inputClass} value={date} min={invoice.issued} max={today} onChange={(e) => setDate(e.target.value)} {...invalid(id, errors.date)} />
            <FieldError id={id}>{errors.date}</FieldError>
          </>
        )}
      </Field>
      <Field label="Nota (opcional)">{(id) => <input id={id} className={inputClass} value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder="Transferencia, efectivo…" autoComplete="off" />}</Field>
      <div className="flex justify-end gap-2">
        <Btn variant="ghost" onClick={onClose}>
          Cancelar
        </Btn>
        <Btn variant="primary" type="submit">
          Guardar abono
        </Btn>
      </div>
    </form>
  );
}

function VoidDialog({ open, invoice, onClose, onVoid }: { open: boolean; invoice: Invoice; today: string; onClose: () => void; onVoid: (reason: string) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Anular cuenta">
      {open && <VoidFields invoice={invoice} onClose={onClose} onVoid={onVoid} />}
    </Dialog>
  );
}

function VoidFields({ invoice, onClose, onVoid }: { invoice: Invoice; onClose: () => void; onVoid: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      noValidate
      aria-label="Anular cuenta"
      onSubmit={(e) => {
        e.preventDefault();
        const problem = validateVoid(invoice, reason);
        if (problem) return setError(problem);
        onVoid(reason);
        onClose();
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-text-muted">La cuenta {invoiceCode(invoice.number)} dejará de contar en la cartera, pero queda en el historial con su motivo.</p>
      <Field label="Motivo de la anulación">
        {(id) => (
          <>
            <textarea id={id} rows={3} className={inputClass} value={reason} onChange={(e) => (setReason(e.target.value), setError(""))} {...invalid(id, error)} />
            <FieldError id={id}>{error}</FieldError>
          </>
        )}
      </Field>
      <div className="flex justify-end gap-2">
        <Btn variant="ghost" onClick={onClose}>
          Cancelar
        </Btn>
        <Btn variant="danger" type="submit">
          Anular cuenta
        </Btn>
      </div>
    </form>
  );
}

/* ───────────────────────────── Nueva cuenta ───────────────────────────── */

function InvoiceForm({ open, store, onClose, onSaved }: { open: boolean; store: CarteraStore; onClose: () => void; onSaved: (invoice: Invoice) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Nueva cuenta">
      {open && <InvoiceFields store={store} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  );
}

function InvoiceFields({ store, onClose, onSaved }: { store: CarteraStore; onClose: () => void; onSaved: (invoice: Invoice) => void }) {
  const { debtors, today } = store;
  const [draft, setDraft] = useState({ debtorId: "", concept: "", amount: "", issued: today, due: addDays(today, 30) });
  const [errors, setErrors] = useState<ReturnType<typeof validateInvoice>>({});
  const set = (key: keyof typeof draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  function save() {
    const found = validateInvoice(draft, debtors, today);
    setErrors(found);
    if (Object.keys(found).length) return;
    const invoice: Invoice = {
      id: newId("i"),
      number: nextNumber(store.invoices),
      debtorId: draft.debtorId,
      concept: draft.concept.trim(),
      amount: parseAmount(draft.amount) as number,
      issued: draft.issued,
      due: draft.due,
      payments: [],
    };
    store.setInvoices((list) => [...list, invoice]);
    onSaved(invoice);
    onClose();
  }

  if (debtors.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text-muted">Para crear una cuenta primero hace falta un cliente. Créalo en la pantalla Clientes.</p>
        <div className="flex justify-end">
          <Btn onClick={onClose}>Entendido</Btn>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      aria-label="Nueva cuenta"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cliente" className="sm:col-span-2">
          {(id) => (
            <>
              <select id={id} className={inputClass} value={draft.debtorId} onChange={(e) => set("debtorId", e.target.value)} {...invalid(id, errors.debtorId)}>
                <option value="">Elige un cliente…</option>
                {[...debtors]
                  .sort((a, b) => a.name.localeCompare(b.name, "es"))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
              <FieldError id={id}>{errors.debtorId}</FieldError>
            </>
          )}
        </Field>
        <Field label="Concepto" className="sm:col-span-2">
          {(id) => (
            <>
              <input id={id} className={inputClass} value={draft.concept} onChange={(e) => set("concept", e.target.value)} autoComplete="off" placeholder="Pedido de abarrotes" {...invalid(id, errors.concept)} />
              <FieldError id={id}>{errors.concept}</FieldError>
            </>
          )}
        </Field>
        <Field label="Valor (COP)" className="sm:col-span-2">
          {(id) => (
            <>
              <input id={id} className={inputClass} value={draft.amount} onChange={(e) => set("amount", e.target.value)} inputMode="numeric" autoComplete="off" placeholder="1.250.000" {...invalid(id, errors.amount)} />
              <FieldError id={id}>{errors.amount}</FieldError>
            </>
          )}
        </Field>
        <Field label="Fecha de emisión">
          {(id) => (
            <>
              <input id={id} type="date" className={inputClass} value={draft.issued} max={today} onChange={(e) => set("issued", e.target.value)} {...invalid(id, errors.issued)} />
              <FieldError id={id}>{errors.issued}</FieldError>
            </>
          )}
        </Field>
        <Field label="Fecha de vencimiento">
          {(id) => (
            <>
              <input id={id} type="date" className={inputClass} value={draft.due} onChange={(e) => set("due", e.target.value)} {...invalid(id, errors.due)} />
              <FieldError id={id}>{errors.due}</FieldError>
            </>
          )}
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Btn variant="ghost" onClick={onClose}>
          Cancelar
        </Btn>
        <Btn variant="primary" type="submit">
          Crear cuenta
        </Btn>
      </div>
    </form>
  );
}

/* ───────────────────────────── Importar ───────────────────────────── */

const IMPORT_FIELDS: ImportField<Record<string, string>>[] = [
  { key: "cliente", label: "Cliente", required: true, aliases: ["nombre", "razon social"], example: "Tienda La Esquina" },
  { key: "documento", label: "Documento", aliases: ["nit", "cedula", "nit cedula"], example: "900.111.222-3" },
  { key: "telefono", label: "Teléfono", aliases: ["celular", "tel"], example: "300 555 0199" },
  { key: "concepto", label: "Concepto", required: true, aliases: ["descripcion", "detalle"], example: "Pedido de abarrotes" },
  { key: "valor", label: "Valor", required: true, aliases: ["monto", "total", "valor cop"], example: "1250000" },
  { key: "emision", label: "Emisión", required: true, aliases: ["fecha emision", "fecha"], example: "2026-11-20" },
  { key: "vencimiento", label: "Vencimiento", required: true, aliases: ["fecha vencimiento", "vence"], example: "2026-12-20" },
];

function AccountImport({ store, open, onClose, onDone }: { store: CarteraStore; open: boolean; onClose: () => void; onDone: (n: number) => void }) {
  const { debtors, invoices, today } = store;
  return (
    <ImportDialog
      open={open}
      onClose={onClose}
      title="Importar cuentas por cobrar"
      entityPlural="cuentas"
      templateName="cartera-plantilla-cuentas"
      fields={IMPORT_FIELDS}
      validate={(values) => validateImportRow(values as ImportValues, debtors, today)}
      onImport={(records) => {
        const next = applyImport(records, debtors, invoices, newId);
        store.setDebtors(next.debtors);
        store.setInvoices(next.invoices);
        onDone(records.length);
      }}
    />
  );
}

