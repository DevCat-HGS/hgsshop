import { useState } from "react";
import { formatMoney, matches } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, ConfirmButton, Dialog, Empty, inputClass, SearchField, Table } from "@/demos/kit/ui";
import { ErrField } from "./shared";
import { effectiveStatus, quoteTotals, validateCustomer, type Customer, type CustomerField, type Errors } from "./data";
import type { CotizadorStore } from "./store";

interface Props {
  store: CotizadorStore;
  notify: (msg: string) => void;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
}

export function Customers({ store, notify, creating, onCreatingChange }: Props) {
  const { customers, quotes, now } = store;
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Customer | null>(null);
  const [blocked, setBlocked] = useState<Customer | null>(null);

  const count = (c: Customer) => quotes.filter((q) => q.customerId === c.id).length;
  const accepted = (c: Customer) => quotes.filter((q) => q.customerId === c.id && effectiveStatus(q, now) === "accepted").reduce((sum, q) => sum + quoteTotals(q).total, 0);
  const visible = customers.filter((c) => !query || matches(`${c.name} ${c.document} ${c.email} ${c.phone}`, query)).sort((a, b) => a.name.localeCompare(b.name, "es"));

  function remove(c: Customer) {
    store.setCustomers((list) => list.filter((x) => x.id !== c.id));
    notify(`Cliente "${c.name}" eliminado`);
  }

  function close() {
    setEditing(null);
    onCreatingChange(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar clientes" placeholder="Nombre, documento o correo…" />
        <p className="text-[13px] text-text-muted sm:ml-auto">
          {visible.length} de {customers.length} clientes
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          {customers.length ? (
            <Empty>Ningún cliente coincide con la búsqueda.</Empty>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
              <p className="text-sm text-text-muted">Todavía no hay clientes. Créalos para poder cotizarles.</p>
              <Btn variant="primary" onClick={() => onCreatingChange(true)}>
                Nuevo cliente
              </Btn>
            </div>
          )}
        </div>
      ) : (
        <Table label="Clientes" head={["Cliente", "NIT / cédula", "Contacto", "Cotizaciones", "Aceptado", "Acciones"]} minWidth="50rem">
          {visible.map((c) => (
            <tr key={c.id}>
              <th scope="row" className="font-semibold text-text">
                {c.name}
              </th>
              <td className="whitespace-nowrap tabular-nums">{c.document}</td>
              <td>
                {c.email || c.phone ? (
                  <>
                    {c.email && <span className="block">{c.email}</span>}
                    {c.phone && <span className="block text-[12px] text-text-muted">{c.phone}</span>}
                  </>
                ) : (
                  <span className="text-text-subtle">—</span>
                )}
              </td>
              <td className="tabular-nums">{count(c)}</td>
              <td className="whitespace-nowrap tabular-nums">{formatMoney(accepted(c))}</td>
              <td className="whitespace-nowrap">
                <Btn size="sm" variant="ghost" onClick={() => setEditing(c)} aria-label={`Editar "${c.name}"`}>
                  Editar
                </Btn>
                {count(c) > 0 ? (
                  <Btn size="sm" variant="ghost" onClick={() => setBlocked(c)} aria-label={`Eliminar "${c.name}"`}>
                    Eliminar
                  </Btn>
                ) : (
                  <ConfirmButton label="Eliminar" ariaLabel={`Eliminar "${c.name}"`} title="Eliminar cliente" message={`Se eliminará a ${c.name}. Esta acción no se puede deshacer.`} onConfirm={() => remove(c)} />
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}

      <Dialog open={blocked !== null} onClose={() => setBlocked(null)} title="No se puede eliminar">
        {blocked && (
          <>
            <p className="text-sm text-text">
              {blocked.name} tiene {count(blocked)} {count(blocked) === 1 ? "cotización" : "cotizaciones"}. Para no perder el historial, un cliente con cotizaciones no se elimina.
            </p>
            <div className="mt-5 flex justify-end">
              <Btn variant="primary" onClick={() => setBlocked(null)}>
                Entendido
              </Btn>
            </div>
          </>
        )}
      </Dialog>

      <Dialog open={creating || editing !== null} onClose={close} title={editing ? "Editar cliente" : "Nuevo cliente"}>
        {(creating || editing !== null) && (
          <CustomerFields
            key={editing?.id ?? "nuevo"}
            customer={editing}
            others={customers.filter((c) => c.id !== editing?.id)}
            onClose={close}
            onSave={(saved) => {
              store.setCustomers((list) => (editing ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved]));
              notify(editing ? "Cliente actualizado" : "Cliente creado");
            }}
          />
        )}
      </Dialog>
    </div>
  );
}

function CustomerFields({ customer, others, onClose, onSave }: { customer: Customer | null; others: Customer[]; onClose: () => void; onSave: (customer: Customer) => void }) {
  const [name, setName] = useState(customer?.name ?? "");
  const [document, setDocument] = useState(customer?.document ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [errors, setErrors] = useState<Errors<CustomerField>>({});

  function save() {
    const values = { name: name.trim().replace(/\s+/g, " "), document: document.trim(), email: email.trim(), phone: phone.trim() };
    const found = validateCustomer(values, others);
    setErrors(found);
    if (Object.keys(found).length) return;
    onSave({ id: customer?.id ?? uid("c"), ...values });
    onClose();
  }

  const input = (value: string, set: (v: string) => void, extra: { inputMode?: "tel" | "email" | "numeric"; type?: string } = {}) =>
    ({ id, invalid, describedBy }: { id: string; invalid: boolean; describedBy: string | undefined }) => (
      <input id={id} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={value} onChange={(e) => set(e.target.value)} autoComplete="off" {...extra} />
    );

  return (
    <form
      noValidate
      aria-label={customer ? "Editar cliente" : "Nuevo cliente"}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <ErrField label="Nombre o razón social" error={errors.name} className="sm:col-span-2">
          {input(name, setName)}
        </ErrField>
        <ErrField label="NIT o cédula" error={errors.document} className="sm:col-span-2" hint="Con o sin puntos y dígito de verificación.">
          {input(document, setDocument)}
        </ErrField>
        <ErrField label="Correo" error={errors.email}>
          {input(email, setEmail, { type: "email", inputMode: "email" })}
        </ErrField>
        <ErrField label="Teléfono" error={errors.phone}>
          {input(phone, setPhone, { inputMode: "tel" })}
        </ErrField>
      </div>
      <div className="-mx-5 mt-5 -mb-4 flex justify-end gap-2 border-t border-border px-5 py-3">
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
