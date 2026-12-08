import { useState } from "react";
import { downloadCsv } from "@/demos/kit/csv";
import { formatMoney, matches } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Field, inputClass, SearchField, Table } from "@/demos/kit/ui";
import { invalid } from "./a11y";
import { FieldError } from "./parts";
import { Statement } from "./Statement";
import { debtorSummary, newId, validateDebtor, type Debtor, type DebtorSummary } from "./data";
import type { CarteraStore } from "./store";

interface Props {
  store: CarteraStore;
  notify: (msg: string) => void;
  onViewAccounts: (debtorId: string) => void;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
}

export function Debtors({ store, notify, onViewAccounts, creating, onCreatingChange }: Props) {
  const { debtors, invoices, today } = store;
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Debtor | null>(null);
  const [deleting, setDeleting] = useState<Debtor | null>(null);
  const [statementFor, setStatementFor] = useState<string | null>(null);

  const rows = debtors
    .filter((d) => !query || matches(`${d.name} ${d.document} ${d.phone}`, query))
    .map((d) => debtorSummary(d, invoices, today))
    .sort((a, b) => b.balance - a.balance || a.debtor.name.localeCompare(b.debtor.name, "es"));

  function askDelete(s: DebtorSummary) {
    if (s.totalCount > 0) {
      notify(`No se puede eliminar a ${s.debtor.name}: tiene ${s.totalCount} ${s.totalCount === 1 ? "cuenta registrada" : "cuentas registradas"}.`);
      return;
    }
    setDeleting(s.debtor);
  }

  function exportCsv() {
    downloadCsv(
      "cartera-clientes",
      ["Cliente", "Documento", "Teléfono", "Cuentas", "Saldo (COP)", "Vencido (COP)", "Antigüedad de la cuenta más vieja (días)"],
      rows.map((s) => [s.debtor.name, s.debtor.document, s.debtor.phone, s.totalCount, s.balance, s.overdue, s.openCount ? s.oldestAge : ""]),
    );
  }

  if (statementFor) return <Statement store={store} debtorId={statementFor} onBack={() => setStatementFor(null)} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar clientes" placeholder="Nombre, documento o teléfono…" />
        <p className="text-[13px] text-text-muted sm:ml-auto" aria-live="polite">
          {rows.length} de {debtors.length} clientes
        </p>
        <Btn size="sm" onClick={exportCsv} disabled={rows.length === 0} aria-label="Exportar CSV de clientes">
          Exportar CSV
        </Btn>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg">
          {debtors.length ? (
            <Empty>Ningún cliente coincide con la búsqueda.</Empty>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
              <p className="text-sm text-text-muted">Todavía no hay clientes. Crea el primero para registrarle cuentas.</p>
              <Btn variant="primary" onClick={() => onCreatingChange(true)}>
                Nuevo cliente
              </Btn>
            </div>
          )}
        </div>
      ) : (
        <Table label="Clientes" minWidth="52rem" head={["Cliente", "Documento", "Teléfono", "Saldo", "Antigüedad", "Acciones"]}>
          {rows.map((s) => (
            <tr key={s.debtor.id}>
              <th scope="row" className="font-semibold text-text">
                {s.debtor.name}
                <span className="block text-[12px] font-normal text-text-muted">
                  {s.totalCount} {s.totalCount === 1 ? "cuenta" : "cuentas"}
                  {s.overdue > 0 && <span className="text-danger"> · {formatMoney(s.overdue)} vencido</span>}
                </span>
              </th>
              <td className="whitespace-nowrap">{s.debtor.document}</td>
              <td className="whitespace-nowrap">{s.debtor.phone}</td>
              <td className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(s.balance)}</td>
              <td className="whitespace-nowrap text-text-muted">{s.openCount ? `${s.oldestAge} días` : "Sin deuda"}</td>
              <td>
                <div className="flex gap-1">
                  <Btn size="sm" variant="ghost" onClick={() => onViewAccounts(s.debtor.id)} aria-label={`Ver cuentas de ${s.debtor.name}`}>
                    Cuentas
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => setStatementFor(s.debtor.id)} aria-label={`Estado de cuenta de ${s.debtor.name}`}>
                    Estado de cuenta
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => setEditing(s.debtor)} aria-label={`Editar a ${s.debtor.name}`}>
                    Editar
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => askDelete(s)} aria-label={`Eliminar a ${s.debtor.name}`}>
                    Eliminar
                  </Btn>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <Dialog open={creating || editing !== null} onClose={() => (setEditing(null), onCreatingChange(false))} title={editing ? "Editar cliente" : "Nuevo cliente"}>
        {(creating || editing !== null) && (
          <DebtorFields
            key={editing?.id ?? "nuevo"}
            debtor={editing}
            store={store}
            onClose={() => (setEditing(null), onCreatingChange(false))}
            onSaved={(isNew) => notify(isNew ? "Cliente creado" : "Cliente actualizado")}
          />
        )}
      </Dialog>

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} title="Eliminar cliente">
        <p className="text-sm text-text">¿Eliminar a {deleting?.name}? No tiene cuentas registradas.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setDeleting(null)}>
            Cancelar
          </Btn>
          <Btn
            variant="danger"
            onClick={() => {
              if (!deleting) return;
              store.setDebtors((list) => list.filter((d) => d.id !== deleting.id));
              notify(`Cliente "${deleting.name}" eliminado`);
              setDeleting(null);
            }}
          >
            Eliminar
          </Btn>
        </div>
      </Dialog>
    </div>
  );
}

function DebtorFields({ debtor, store, onClose, onSaved }: { debtor: Debtor | null; store: CarteraStore; onClose: () => void; onSaved: (isNew: boolean) => void }) {
  const [draft, setDraft] = useState({ name: debtor?.name ?? "", document: debtor?.document ?? "", phone: debtor?.phone ?? "" });
  const [errors, setErrors] = useState<ReturnType<typeof validateDebtor>>({});
  const set = (key: keyof typeof draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  function save() {
    const found = validateDebtor(draft, store.debtors, debtor?.id);
    setErrors(found);
    if (Object.keys(found).length) return;
    const saved: Debtor = { id: debtor?.id ?? newId("d"), name: draft.name.trim(), document: draft.document.trim(), phone: draft.phone.trim() };
    store.setDebtors((list) => (debtor ? list.map((d) => (d.id === debtor.id ? saved : d)) : [...list, saved]));
    onSaved(!debtor);
    onClose();
  }

  return (
    <form
      noValidate
      aria-label={debtor ? "Editar cliente" : "Nuevo cliente"}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre o razón social" className="sm:col-span-2">
          {(id) => (
            <>
              <input id={id} className={inputClass} value={draft.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" {...invalid(id, errors.name)} />
              <FieldError id={id}>{errors.name}</FieldError>
            </>
          )}
        </Field>
        <Field label="NIT o cédula">
          {(id) => (
            <>
              <input id={id} className={inputClass} value={draft.document} onChange={(e) => set("document", e.target.value)} inputMode="numeric" autoComplete="off" placeholder="900.123.456-1" {...invalid(id, errors.document)} />
              <FieldError id={id}>{errors.document}</FieldError>
            </>
          )}
        </Field>
        <Field label="Teléfono">
          {(id) => (
            <>
              <input id={id} className={inputClass} value={draft.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" autoComplete="off" placeholder="300 555 0100" {...invalid(id, errors.phone)} />
              <FieldError id={id}>{errors.phone}</FieldError>
            </>
          )}
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Btn variant="ghost" onClick={onClose}>
          Cancelar
        </Btn>
        <Btn variant="primary" type="submit">
          Guardar
        </Btn>
      </div>
    </form>
  );
}
