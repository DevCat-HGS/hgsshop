import { useState } from "react";
import { Btn, inputClass, Panel } from "@/demos/kit/ui";
import { ErrField, NumInput } from "./shared";
import { validateBusiness, type BusinessSettings } from "./data";
import type { CotizadorStore } from "./store";

/** Ajustes del negocio: lo que sale en el encabezado de cada cotización y los valores por defecto de las nuevas. */
export function Settings({ store, notify }: { store: CotizadorStore; notify: (msg: string) => void }) {
  const { business } = store;
  const [draft, setDraft] = useState<BusinessSettings>(business);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateBusiness(draft) : {};
  const set = <K extends keyof BusinessSettings>(key: K, value: BusinessSettings[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const text = (key: "name" | "nit" | "address" | "phone" | "email", props: { inputMode?: "tel" | "email"; type?: string } = {}) =>
    ({ id, invalid, describedBy }: { id: string; invalid: boolean; describedBy: string | undefined }) => (
      <input id={id} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={draft[key]} onChange={(e) => set(key, e.target.value)} autoComplete="off" {...props} />
    );

  function save() {
    setSubmitted(true);
    if (Object.keys(validateBusiness(draft)).length) return;
    store.setBusiness({ ...draft, name: draft.name.trim(), nit: draft.nit.trim(), address: draft.address.trim(), phone: draft.phone.trim(), email: draft.email.trim(), terms: draft.terms.trim() });
    notify("Ajustes guardados");
  }

  return (
    <form
      noValidate
      aria-label="Ajustes del negocio"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex max-w-3xl flex-col gap-4"
    >
      <Panel title="Tu negocio">
        <div className="grid gap-4 sm:grid-cols-2">
          <ErrField label="Nombre del negocio" error={errors.name} className="sm:col-span-2">
            {text("name")}
          </ErrField>
          <ErrField label="NIT" error={errors.nit}>
            {text("nit")}
          </ErrField>
          <ErrField label="Teléfono" error={errors.phone}>
            {text("phone", { inputMode: "tel" })}
          </ErrField>
          <ErrField label="Correo" error={errors.email}>
            {text("email", { type: "email", inputMode: "email" })}
          </ErrField>
          <ErrField label="Dirección">{text("address")}</ErrField>
        </div>
      </Panel>

      <Panel title="Valores por defecto de las cotizaciones nuevas">
        <div className="grid gap-4 sm:grid-cols-2">
          <ErrField label="Vigencia (días)" error={errors.validDays}>
            {({ id, invalid, describedBy }) => <NumInput id={id} value={draft.validDays} onChange={(v) => set("validDays", v)} invalid={invalid} describedBy={describedBy} />}
          </ErrField>
          <ErrField label="IVA (%)" error={errors.ivaPct} hint="En Colombia, el general es 19 %.">
            {({ id, invalid, describedBy }) => <NumInput id={id} value={draft.ivaPct} onChange={(v) => set("ivaPct", v)} invalid={invalid} describedBy={describedBy} />}
          </ErrField>
          <label className="flex items-center gap-2 text-sm text-text sm:col-span-2">
            <input type="checkbox" checked={draft.applyIva} onChange={(e) => set("applyIva", e.target.checked)} className="size-4 pointer-coarse:size-6 accent-[var(--color-brand-ink)]" />
            Sumar IVA por defecto
          </label>
          <ErrField label="Condiciones" error={errors.terms} className="sm:col-span-2" hint="Salen al final de cada cotización nueva; se pueden cambiar en cada una.">
            {({ id, invalid, describedBy }) => <textarea id={id} rows={4} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={draft.terms} onChange={(e) => set("terms", e.target.value)} />}
          </ErrField>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-text-muted">Los cambios de IVA y condiciones solo afectan a las cotizaciones nuevas.</p>
        <Btn variant="primary" type="submit">
          Guardar ajustes
        </Btn>
      </div>
    </form>
  );
}
