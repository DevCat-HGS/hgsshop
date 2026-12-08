import { useState } from "react";
import { formatMoney } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, ConfirmButton, Dialog, Empty, FormError, inputClass, Panel } from "@/demos/kit/ui";
import { ErrField } from "./shared";
import { bundlePrice, validateBundle, type Bundle, type BundleField, type Errors } from "./data";
import type { CotizadorStore } from "./store";

interface Row {
  key: string;
  itemId: string;
  qty: string;
}

/** Paquetes: ítems de la lista de precios que se cotizan juntos (p. ej. una cocina básica). Se agregan a una cotización de un toque. */
export function BundlesPanel({ store, notify }: { store: CotizadorStore; notify: (msg: string) => void }) {
  const { bundles, items } = store;
  const [editing, setEditing] = useState<Bundle | "new" | null>(null);

  function remove(bundle: Bundle) {
    store.setBundles((list) => list.filter((b) => b.id !== bundle.id));
    notify(`Paquete "${bundle.name}" eliminado`);
  }

  return (
    <Panel
      title="Paquetes"
      actions={
        <Btn size="sm" onClick={() => setEditing("new")} disabled={items.length === 0}>
          Nuevo paquete
        </Btn>
      }
    >
      {bundles.length === 0 ? (
        <Empty>{items.length === 0 ? "Primero crea ítems en la lista de precios; con ellos armas paquetes." : "Sin paquetes. Junta los ítems que cotizas siempre y agrégalos a una cotización de un solo toque."}</Empty>
      ) : (
        <ul className="-m-2 flex flex-col">
          {bundles.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text">{b.name}</p>
                <p className="truncate text-[12px] text-text-muted">
                  {b.lines.length} {b.lines.length === 1 ? "ítem" : "ítems"} · {formatMoney(bundlePrice(b, items))} a precios de hoy
                </p>
              </div>
              <Btn size="sm" variant="ghost" onClick={() => setEditing(b)} aria-label={`Editar paquete "${b.name}"`}>
                Editar
              </Btn>
              <ConfirmButton label="Eliminar" ariaLabel={`Eliminar paquete "${b.name}"`} title="Eliminar paquete" message={`Se quita el paquete "${b.name}". Las cotizaciones que ya lo usaron no cambian.`} onConfirm={() => remove(b)} />
            </li>
          ))}
        </ul>
      )}
      {editing && <BundleDialog key={editing === "new" ? "new" : editing.id} store={store} bundle={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={(b, isNew) => notify(isNew ? `Paquete "${b.name}" creado` : `Paquete "${b.name}" actualizado`)} />}
    </Panel>
  );
}

function BundleDialog({ store, bundle, onClose, onSaved }: { store: CotizadorStore; bundle: Bundle | null; onClose: () => void; onSaved: (bundle: Bundle, isNew: boolean) => void }) {
  const { items, bundles } = store;
  const [name, setName] = useState(bundle?.name ?? "");
  const [rows, setRows] = useState<Row[]>(bundle ? bundle.lines.map((l) => ({ key: uid("r"), itemId: l.itemId, qty: String(l.qty) })) : [{ key: uid("r"), itemId: "", qty: "1" }]);
  const [errors, setErrors] = useState<Errors<BundleField>>({});

  const parsed = () => rows.map((r) => ({ itemId: r.itemId, qty: r.qty.trim() === "" ? null : Number(r.qty.replace(",", ".")) }));

  function submit() {
    const lines = parsed();
    const found = validateBundle({ name, lines }, bundles.filter((b) => b.id !== bundle?.id), items);
    setErrors(found);
    if (Object.keys(found).length) return;
    const saved: Bundle = { id: bundle?.id ?? uid("b"), name: name.trim(), lines: lines.map((l) => ({ itemId: l.itemId, qty: l.qty as number })) };
    store.setBundles((list) => (bundle ? list.map((b) => (b.id === saved.id ? saved : b)) : [...list, saved]));
    onSaved(saved, !bundle);
    onClose();
  }

  function setRow(key: string, change: Partial<Row>) {
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...change } : r)));
  }

  return (
    <Dialog open onClose={onClose} title={bundle ? "Editar paquete" : "Nuevo paquete"} onSubmit={submit} submitLabel="Guardar paquete" wide>
      <div className="flex flex-col gap-4">
        <ErrField label="Nombre del paquete" error={errors.name}>
          {({ id, invalid, describedBy }) => <input id={id} aria-invalid={invalid || undefined} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Remodelación de baño" autoFocus />}
        </ErrField>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-text">Ítems del paquete</legend>
          {rows.map((r, i) => (
            <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_5.5rem_auto] items-center gap-2">
              <select aria-label={`Ítem ${i + 1}`} className={inputClass} value={r.itemId} onChange={(e) => setRow(r.key, { itemId: e.target.value })}>
                <option value="">Elige un ítem…</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.unit})
                  </option>
                ))}
              </select>
              <input aria-label={`Cantidad del ítem ${i + 1}`} inputMode="decimal" className={`${inputClass} tabular-nums`} value={r.qty} onChange={(e) => setRow(r.key, { qty: e.target.value })} />
              <Btn size="sm" variant="ghost" onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))} disabled={rows.length === 1} aria-label={`Quitar el ítem ${i + 1}`}>
                Quitar
              </Btn>
            </div>
          ))}
          <div>
            <Btn size="sm" onClick={() => setRows((list) => [...list, { key: uid("r"), itemId: "", qty: "1" }])}>
              Agregar ítem
            </Btn>
          </div>
          <FormError>{errors.lines}</FormError>
        </fieldset>
      </div>
    </Dialog>
  );
}