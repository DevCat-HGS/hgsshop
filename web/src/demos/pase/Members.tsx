import { useCallback, useRef, useState } from "react";
import { formatDateTime, formatMoney, matches } from "@/demos/kit/format";
import { normalizeHeader } from "@/demos/kit/csvImport";
import { ImportDialog, type ImportField, type RowResult } from "@/demos/kit/ImportDialog";
import { Btn, ConfirmButton, Dialog, Empty, Field, FormError, inputClass, Panel, Pill, SearchField, Table } from "@/demos/kit/ui";
import { uid } from "@/demos/kit/storage";
import {
  addDays,
  canFreeze,
  formatDay,
  formatDayYear,
  formatDayFull,
  frozenDays,
  memberStatus,
  METHOD_LABEL,
  METHODS,
  newMember,
  nextCode,
  normalizeDocument,
  parseImportDay,
  receiptCode,
  registerPayment,
  nextReceiptNumber,
  STATUS_TONE,
  statusLabel,
  validateMember,
  type FieldErrors,
  type Member,
  type Method,
  type Payment,
  type Status,
} from "./data";
import { FieldError } from "./fields";
import { focusFirstInvalid, invalidProps } from "./formHelpers";
import { Carnet } from "./Carnet";
import { MemberCard } from "./MemberCard";
import { freezeById, unfreezeById, type PaseStore } from "./store";

type Filter = "all" | Status;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "active", label: "Activos" },
  { id: "expiring", label: "Por vencer" },
  { id: "expired", label: "Vencidos" },
  { id: "frozen", label: "Congelados" },
  { id: "left", label: "De baja" },
];

interface Props {
  store: PaseStore;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  notify: (msg: string) => void;
  onPay: (memberId: string) => void;
  onReceipt: (payment: Payment) => void;
  /** Formulario de socio abierto desde la cabecera, o editando este socio. */
  form: { mode: "new" } | { mode: "edit"; id: string } | null;
  onForm: (form: Props["form"]) => void;
  importing: boolean;
  onImportingChange: (open: boolean) => void;
}

export function Members({ store, selectedId, onSelect, notify, onPay, onReceipt, form, onForm, importing, onImportingChange }: Props) {
  const { members, today } = store;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const selected = members.find((m) => m.id === selectedId);

  const counts: Record<Filter, number> = { all: members.length, active: 0, expiring: 0, expired: 0, frozen: 0, left: 0 };
  for (const m of members) counts[memberStatus(m, today)] += 1;

  const visible = members
    .filter((m) => filter === "all" || memberStatus(m, today) === filter)
    .filter((m) => !query.trim() || matches(`${m.name} ${m.code} ${m.document} ${m.phone} ${m.email}`, query))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  return (
    <>
      {selected ? (
        <Ficha store={store} member={selected} onBack={() => onSelect(null)} notify={notify} onPay={onPay} onReceipt={onReceipt} onEdit={() => onForm({ mode: "edit", id: selected.id })} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <SearchField value={query} onChange={setQuery} label="Buscar socios" placeholder="Nombre, documento o código…" />
            <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors ${filter === f.id ? "border-transparent bg-brand text-brand-contrast" : "border-border-strong bg-surface text-text-muted hover:bg-surface-hover hover:text-text"}`}
                >
                  {f.label} <span className="tabular-nums opacity-75">{counts[f.id]}</span>
                </button>
              ))}
            </div>
            <Btn size="sm" className="sm:ml-auto" onClick={() => onImportingChange(true)}>
              Importar CSV
            </Btn>
          </div>
          {members.length === 0 ? (
            <Panel>
              <Empty>Todavía no hay socios. Crea el primero o impórtalos desde un archivo CSV.</Empty>
            </Panel>
          ) : visible.length === 0 ? (
            <Panel>
              <Empty>Ningún socio coincide con la búsqueda o el filtro.</Empty>
            </Panel>
          ) : (
            <ul aria-label="Socios" className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {visible.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onSelect(m.id)} aria-label={`Abrir ficha de ${m.name}`} className="block w-full rounded-xl text-left transition-transform hover:-translate-y-0.5 motion-reduce:transition-none">
                    <MemberCard member={m} today={today} club={store.club} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <MemberFormDialog store={store} form={form} onClose={() => onForm(null)} notify={notify} onCreated={(id) => onSelect(id)} />
      <MemberImport store={store} open={importing} onClose={() => onImportingChange(false)} onDone={(n) => notify(`${n} ${n === 1 ? "socio importado" : "socios importados"}`)} />
    </>
  );
}

function Ficha({ store, member, onBack, notify, onPay, onReceipt, onEdit }: { store: PaseStore; member: Member; onBack: () => void; notify: (msg: string) => void; onPay: (memberId: string) => void; onReceipt: (payment: Payment) => void; onEdit: () => void }) {
  const { today, payments, attendance } = store;
  const status = memberStatus(member, today);
  const memberPayments = payments.filter((p) => p.memberId === member.id).sort((a, b) => b.day.localeCompare(a.day) || b.number - a.number);
  const visits = attendance.filter((a) => a.memberId === member.id).sort((a, b) => b.at - a.at);
  const last30 = visits.filter((a) => a.day > addDays(today, -30)).length;
  const freezeProblem = canFreeze(member, today);

  const [carnet, setCarnet] = useState(false);

  function freeze() {
    const problem = freezeById(store, member.id);
    notify(problem ?? "Membresía congelada");
  }
  function unfreeze() {
    const days = unfreezeById(store, member.id);
    notify(days > 0 ? `Membresía reactivada: se sumaron ${days} ${days === 1 ? "día" : "días"}` : "Membresía reactivada");
  }
  function leave() {
    store.setMembers((list) => list.map((m) => (m.id === member.id ? { ...m, leftAt: today, freezeSince: null } : m)));
    notify("Socio dado de baja");
  }
  function rejoin() {
    store.setMembers((list) => list.map((m) => (m.id === member.id ? { ...m, leftAt: null } : m)));
    notify("Socio reactivado");
  }

  return (
    <section aria-label={`Ficha de ${member.name}`} className="flex flex-col gap-4">
      <div>
        <Btn variant="ghost" size="sm" onClick={onBack}>
          ← Volver a socios
        </Btn>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <MemberCard member={member} today={today} club={store.club} large />
          {member.freezeSince && (
            <p role="note" className="rounded-lg border border-border bg-brand-muted px-3 py-2 text-sm text-text">
              Congelada desde el {formatDayFull(member.freezeSince)} ({frozenDays(member, today)} {frozenDays(member, today) === 1 ? "día" : "días"}). Al reactivarla, esos días se suman al vencimiento.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {!member.leftAt && (
              <Btn variant="primary" onClick={() => onPay(member.id)} disabled={Boolean(member.freezeSince)} title={member.freezeSince ? "Reactiva la membresía para registrar un pago" : undefined}>
                Registrar pago
              </Btn>
            )}
            {member.freezeSince ? (
              <Btn onClick={unfreeze}>Reactivar membresía</Btn>
            ) : (
              !member.leftAt && (
                <Btn onClick={freeze} disabled={Boolean(freezeProblem)} title={freezeProblem ?? undefined}>
                  Congelar
                </Btn>
              )
            )}
            <Btn onClick={onEdit}>Editar datos</Btn>
            <Btn onClick={() => setCarnet(true)}>Carné con QR</Btn>
            {member.leftAt ? (
              <Btn onClick={rejoin}>Reactivar socio</Btn>
            ) : (
              <ConfirmButton
                label="Dar de baja"
                title="Dar de baja"
                message={`${member.name} deja de contar como socio activo. Conserva su historial y puedes reactivarlo cuando quieras.`}
                confirmLabel="Dar de baja"
                size="md"
                onConfirm={leave}
              />
            )}
          </div>
          <Panel title="Datos">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-text-muted">Estado</dt>
              <dd>
                <Pill tone={STATUS_TONE[status]}>{statusLabel(member, today)}</Pill>
              </dd>
              <dt className="text-text-muted">Documento</dt>
              <dd className="text-text">{member.document}</dd>
              <dt className="text-text-muted">Teléfono</dt>
              <dd className="text-text">{member.phone || "—"}</dd>
              <dt className="text-text-muted">Correo</dt>
              <dd className="break-all text-text">{member.email || "—"}</dd>
              <dt className="text-text-muted">Socio desde</dt>
              <dd className="text-text">{formatDayFull(member.joined)}</dd>
              {member.notes && (
                <>
                  <dt className="text-text-muted">Notas</dt>
                  <dd className="text-text">{member.notes}</dd>
                </>
              )}
            </dl>
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Historial de pagos">
            {memberPayments.length === 0 ? (
              <Empty>Todavía no ha pagado.</Empty>
            ) : (
              <div className="-m-4">
                <Table label="Pagos del socio" head={["Fecha", "Plan", "Medio", "Total", "Vigente hasta", ""]} minWidth="36rem">
                  {memberPayments.map((p) => (
                    <tr key={p.id}>
                      <th scope="row" className="font-semibold whitespace-nowrap text-text">
                        {formatDayYear(p.day)}
                      </th>
                      <td>{p.planName}</td>
                      <td>{METHOD_LABEL[p.method]}</td>
                      <td className="tabular-nums">{formatMoney(p.amount)}</td>
                      <td className="whitespace-nowrap">{formatDayYear(p.newExpiry)}</td>
                      <td className="text-right">
                        <Btn size="sm" variant="ghost" onClick={() => onReceipt(p)} aria-label={`Ver comprobante ${receiptCode(p.number)}`}>
                          Comprobante
                        </Btn>
                      </td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
          </Panel>
          <Panel title="Asistencia">
            <p className="text-sm text-text-muted">
              {visits.length === 0 ? "Sin entradas registradas." : `${last30} ${last30 === 1 ? "entrada" : "entradas"} en los últimos 30 días · ${visits.length} en total.`}
            </p>
            {visits.length > 0 && (
              <ul aria-label="Últimas entradas" className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
                {visits.slice(0, 8).map((a) => (
                  <li key={a.id} className="flex justify-between gap-3 rounded-md bg-bg px-3 py-1.5 text-text">
                    <span>{formatDay(a.day)}</span>
                    <span className="text-text-muted tabular-nums">{formatDateTime(a.at).split(", ")[1]}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
      <Dialog open={carnet} onClose={() => setCarnet(false)} title="Carné de socio">
        <Carnet member={member} club={store.club} />
      </Dialog>
    </section>
  );
}

function MemberFormDialog({ store, form, onClose, notify, onCreated }: { store: PaseStore; form: Props["form"]; onClose: () => void; notify: (msg: string) => void; onCreated: (id: string) => void }) {
  const member = form?.mode === "edit" ? store.members.find((m) => m.id === form.id) : undefined;
  return (
    <Dialog open={form !== null} onClose={onClose} title={form?.mode === "edit" ? "Editar socio" : "Nuevo socio"}>
      {form && <MemberFields key={form.mode === "edit" ? form.id : "nuevo"} store={store} member={member} onClose={onClose} notify={notify} onCreated={onCreated} />}
    </Dialog>
  );
}

function MemberFields({ store, member, onClose, notify, onCreated }: { store: PaseStore; member?: Member; onClose: () => void; notify: (msg: string) => void; onCreated: (id: string) => void }) {
  const { plans, members, today } = store;
  const [name, setName] = useState(member?.name ?? "");
  const [document, setDocument] = useState(member?.document ?? "");
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [notes, setNotes] = useState(member?.notes ?? "");
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [payNow, setPayNow] = useState(true);
  const [method, setMethod] = useState<Method>("cash");
  const [errors, setErrors] = useState<FieldErrors>({});

  function save() {
    const found = validateMember({ name, document, phone, email }, members, member?.id);
    setErrors(found);
    if (Object.keys(found).length) return focusFirstInvalid();

    if (member) {
      store.setMembers((list) => list.map((m) => (m.id === member.id ? { ...m, name: name.trim().replace(/\s+/g, " "), document: document.trim(), phone: phone.trim(), email: email.trim(), notes: notes.trim() } : m)));
      onClose();
      notify("Socio actualizado");
      return;
    }
    const plan = plans.find((p) => p.id === planId) ?? null;
    let created = newMember({ name, document, phone, email, notes }, plan, members, today);
    if (payNow && plan) {
      const result = registerPayment(created, plan, method, today, nextReceiptNumber(store.payments), uid("pg"));
      created = result.member;
      store.setPayments((list) => [result.payment, ...list]);
    }
    store.setMembers((list) => [...list, created]);
    onClose();
    notify(payNow && plan ? "Socio creado y primer pago registrado" : "Socio creado");
    onCreated(created.id);
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4"
    >
      <Field label="Nombre completo">
        {(id) => (
          <>
            <input id={id} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" {...invalidProps(id, errors.name)} />
            <FieldError id={id}>{errors.name}</FieldError>
          </>
        )}
      </Field>
      <Field label="Documento" hint="Cédula, tarjeta de identidad o pasaporte. No se puede repetir.">
        {(id) => (
          <>
            <input id={id} className={inputClass} value={document} onChange={(e) => setDocument(e.target.value)} autoComplete="off" {...invalidProps(id, errors.document)} />
            <FieldError id={id}>{errors.document}</FieldError>
          </>
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Teléfono">
          {(id) => (
            <>
              <input id={id} type="tel" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} {...invalidProps(id, errors.phone)} />
              <FieldError id={id}>{errors.phone}</FieldError>
            </>
          )}
        </Field>
        <Field label="Correo">
          {(id) => (
            <>
              <input id={id} type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} {...invalidProps(id, errors.email)} />
              <FieldError id={id}>{errors.email}</FieldError>
            </>
          )}
        </Field>
      </div>
      <Field label="Notas">
        {(id) => <textarea id={id} rows={2} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </Field>
      {!member && (
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border px-4 py-3">
          <legend className="px-1 text-[13px] font-semibold text-text-muted">Membresía</legend>
          <Field label="Plan">
            {(id) => (
              <select id={id} className={inputClass} value={planId} onChange={(e) => setPlanId(e.target.value)}>
                {plans.length === 0 && <option value="">Sin planes (créalos en Planes)</option>}
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {formatMoney(p.price)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <label className="flex items-center gap-2 text-sm text-text">
            <input type="checkbox" className="size-4 pointer-coarse:size-6 accent-brand" checked={payNow} onChange={(e) => setPayNow(e.target.checked)} />
            Registrar el primer pago ahora
          </label>
          {payNow ? (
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
          ) : (
            <p className="text-[12px] text-text-subtle">Sin pago, la membresía queda vencida hasta que registres uno.</p>
          )}
        </fieldset>
      )}
      {Object.keys(errors).length > 0 && <FormError>Revisa los campos marcados.</FormError>}
      <div className="flex justify-end gap-2">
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

const IMPORT_FIELDS: ImportField<Record<string, string>>[] = [
  { key: "name", label: "Nombre", required: true, aliases: ["socio", "nombre completo", "nombres"], example: "Lucía Arango" },
  { key: "document", label: "Documento", required: true, aliases: ["cedula", "cédula", "cc", "identificacion", "id"], example: "1020304050" },
  { key: "phone", label: "Teléfono", aliases: ["telefono", "celular", "whatsapp", "movil", "móvil"], example: "300 123 4567" },
  { key: "email", label: "Correo", aliases: ["email", "e-mail", "correo electrónico", "mail"], example: "lucia@ejemplo.com" },
  { key: "plan", label: "Plan", aliases: ["membresia", "membresía"], example: "Mensual" },
  { key: "expires", label: "Vencimiento", aliases: ["vence", "fecha de vencimiento", "vencimiento (aaaa-mm-dd)"], example: "2026-12-31" },
];

/** Importar socios desde CSV con las mismas reglas del formulario (documento único, también dentro del archivo). */
function MemberImport({ store, open, onClose, onDone }: { store: PaseStore; open: boolean; onClose: () => void; onDone: (count: number) => void }) {
  const { members, plans, today } = store;
  const seen = useRef<string[]>([]);

  const validate = useCallback(
    (values: Record<string, string>, index: number): RowResult<Member> => {
      if (index === 1) seen.current = [];
      const errors = validateMember({ name: values.name, document: values.document, phone: values.phone, email: values.email }, members);
      const first = Object.values(errors)[0];
      if (first) return { ok: false, error: first };
      const doc = normalizeDocument(values.document);
      if (seen.current.includes(doc)) return { ok: false, error: `el documento ${values.document} está repetido en el archivo` };
      const plan = plans.find((p) => normalizeHeader(p.name) === normalizeHeader(values.plan));
      if (values.plan.trim() && !plan) return { ok: false, error: `el plan "${values.plan}" no existe (${plans.map((p) => p.name).join(", ") || "crea planes primero"})` };
      let expires = addDays(today, -1);
      if (values.expires.trim()) {
        const parsed = parseImportDay(values.expires);
        if (!parsed) return { ok: false, error: `fecha de vencimiento "${values.expires}" no válida (AAAA-MM-DD o DD/MM/AAAA)` };
        expires = parsed;
      }
      seen.current.push(doc);
      // El código definitivo se asigna al guardar, en orden, para que no choque con los existentes.
      const base = newMember({ name: values.name, document: values.document, phone: values.phone, email: values.email, notes: "" }, plan ?? null, [], today);
      return { ok: true, record: { ...base, expires, entries: plan?.kind === "classes" ? plan.entries : null } };
    },
    [members, plans, today],
  );

  return (
    <ImportDialog
      open={open}
      onClose={onClose}
      title="Importar socios"
      entityPlural="socios"
      templateName="plantilla-socios-pase"
      fields={IMPORT_FIELDS}
      validate={validate}
      onImport={(records) => {
        store.setMembers((list) => {
          let next = list;
          for (const r of records) next = [...next, { ...r, code: nextCode(next) }];
          return next;
        });
        onDone(records.length);
      }}
    />
  );
}
