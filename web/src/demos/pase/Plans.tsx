import { useState } from "react";
import { formatMoney } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, ConfirmButton, Dialog, Empty, Field, FormError, inputClass, Panel, Pill, Table } from "@/demos/kit/ui";
import { planSummary, validatePlan, type FieldErrors, type Plan, type PlanKind } from "./data";
import { FieldError } from "./fields";
import { focusFirstInvalid, invalidProps } from "./formHelpers";
import type { PaseStore } from "./store";

export function Plans({ store, notify, creating, onCreatingChange }: { store: PaseStore; notify: (msg: string) => void; creating: boolean; onCreatingChange: (open: boolean) => void }) {
  const { plans, members } = store;
  const [editing, setEditing] = useState<Plan | null>(null);

  function remove(plan: Plan) {
    store.setPlans((list) => list.filter((p) => p.id !== plan.id));
    notify(`Plan "${plan.name}" eliminado`);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">Un cambio de precio o duración aplica a los pagos nuevos; las membresías y los comprobantes ya emitidos no cambian.</p>
      {plans.length === 0 ? (
        <Panel>
          <Empty>No hay planes. Crea uno para poder cobrar membresías.</Empty>
        </Panel>
      ) : (
        <Table label="Planes" head={["Plan", "Tipo", "Duración", "Precio", "Socios", "Acciones"]} minWidth="44rem">
          {plans.map((p) => (
            <tr key={p.id}>
              <th scope="row" className="font-semibold text-text">
                {p.name}
              </th>
              <td>
                <Pill tone={p.kind === "classes" ? "brand" : "neutral"}>{p.kind === "classes" ? "Pase por clases" : "Por tiempo"}</Pill>
              </td>
              <td>{planSummary(p)}</td>
              <td className="tabular-nums">{formatMoney(p.price)}</td>
              <td className="tabular-nums">{members.filter((m) => m.planId === p.id && !m.leftAt).length}</td>
              <td className="whitespace-nowrap">
                <Btn size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`Editar "${p.name}"`}>
                  Editar
                </Btn>
                <ConfirmButton
                  label="Eliminar"
                  ariaLabel={`Eliminar "${p.name}"`}
                  title="Eliminar plan"
                  message={`Se elimina el plan "${p.name}". Los socios que ya lo tienen conservan su membresía y su historial.`}
                  onConfirm={() => remove(p)}
                />
              </td>
            </tr>
          ))}
        </Table>
      )}
      <PlanForm open={creating || editing !== null} plan={editing} store={store} onClose={() => (editing ? setEditing(null) : onCreatingChange(false))} onSaved={(msg) => notify(msg)} />
    </div>
  );
}

function PlanForm({ open, plan, store, onClose, onSaved }: { open: boolean; plan: Plan | null; store: PaseStore; onClose: () => void; onSaved: (msg: string) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={plan ? "Editar plan" : "Nuevo plan"}>
      {open && <PlanFields key={plan?.id ?? "nuevo"} plan={plan} store={store} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  );
}

function PlanFields({ plan, store, onClose, onSaved }: { plan: Plan | null; store: PaseStore; onClose: () => void; onSaved: (msg: string) => void }) {
  const [name, setName] = useState(plan?.name ?? "");
  const [kind, setKind] = useState<PlanKind>(plan?.kind ?? "time");
  const [days, setDays] = useState(String(plan?.days ?? 30));
  const [entries, setEntries] = useState(String(plan?.entries || 10));
  const [price, setPrice] = useState(plan ? String(plan.price) : "");
  const [errors, setErrors] = useState<FieldErrors>({});

  function save() {
    const input = { name, kind, days: Number(days), entries: kind === "classes" ? Number(entries) : 0, price: Number(price.replace(/[.\s$]/g, "")) };
    const found = validatePlan(input, store.plans, plan?.id);
    setErrors(found);
    if (Object.keys(found).length) return focusFirstInvalid();
    const saved: Plan = { id: plan?.id ?? uid("pl"), name: name.trim(), kind, days: input.days, entries: input.entries, price: input.price };
    store.setPlans((list) => (plan ? list.map((p) => (p.id === plan.id ? saved : p)) : [...list, saved]));
    onClose();
    onSaved(plan ? "Plan actualizado" : "Plan creado");
  }

  const hasErrors = Object.keys(errors).length > 0;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4"
    >
      <Field label="Nombre">
        {(id) => (
          <>
            <input id={id} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} {...invalidProps(id, errors.name)} />
            <FieldError id={id}>{errors.name}</FieldError>
          </>
        )}
      </Field>
      <Field label="Tipo">
        {(id) => (
          <select id={id} className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as PlanKind)}>
            <option value="time">Por tiempo (mensual, trimestral, anual…)</option>
            <option value="classes">Pase por clases (N entradas)</option>
          </select>
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={kind === "classes" ? "Vigencia (días)" : "Duración (días)"}>
          {(id) => (
            <>
              <input id={id} inputMode="numeric" className={inputClass} value={days} onChange={(e) => setDays(e.target.value)} {...invalidProps(id, errors.days)} />
              <FieldError id={id}>{errors.days}</FieldError>
            </>
          )}
        </Field>
        {kind === "classes" && (
          <Field label="Entradas">
            {(id) => (
              <>
                <input id={id} inputMode="numeric" className={inputClass} value={entries} onChange={(e) => setEntries(e.target.value)} {...invalidProps(id, errors.entries)} />
                <FieldError id={id}>{errors.entries}</FieldError>
              </>
            )}
          </Field>
        )}
      </div>
      <Field label="Precio (COP)">
        {(id) => (
          <>
            <input id={id} inputMode="numeric" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} {...invalidProps(id, errors.price)} />
            <FieldError id={id}>{errors.price}</FieldError>
          </>
        )}
      </Field>
      {hasErrors && <FormError>Revisa los campos marcados.</FormError>}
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
