import { useCallback, useState } from "react";
import { normalizeHeader, parseNumber } from "@/demos/kit/csvImport";
import { ImportDialog, type ImportField, type RowResult } from "@/demos/kit/ImportDialog";
import { formatMoney, matches } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, ConfirmButton, Dialog, Empty, Field, inputClass, Pill, SearchField, Table } from "@/demos/kit/ui";
import { BundlesPanel } from "./Bundles";
import { ErrField, NumInput } from "./shared";
import { KIND_LABEL, validateItem, type Errors, type ItemField, type ItemKind, type PriceItem } from "./data";
import type { CotizadorStore } from "./store";

interface Props {
  store: CotizadorStore;
  notify: (msg: string) => void;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
  importing: boolean;
  onImportingChange: (open: boolean) => void;
}

export function PriceList({ store, notify, creating, onCreatingChange, importing, onImportingChange }: Props) {
  const { items, quotes } = store;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [editing, setEditing] = useState<PriceItem | null>(null);

  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const visible = items
    .filter((i) => category === "all" || i.category === category)
    .filter((i) => !query || matches(`${i.name} ${i.category} ${i.unit}`, query))
    .sort((a, b) => a.category.localeCompare(b.category, "es") || a.name.localeCompare(b.name, "es"));

  function remove(item: PriceItem) {
    store.setItems((list) => list.filter((i) => i.id !== item.id));
    notify(`Ítem "${item.name}" eliminado`);
  }

  const usedBy = (item: PriceItem) => quotes.filter((q) => q.lines.some((l) => l.itemId === item.id)).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar en la lista de precios" placeholder="Nombre, categoría o unidad…" />
        <Field label="Categoría" className="w-full sm:w-48">
          {(id) => (
            <select id={id} className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">Todas</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="text-[13px] text-text-muted sm:ml-auto">
          {visible.length} de {items.length} ítems
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          {items.length ? (
            <Empty>Ningún ítem coincide con la búsqueda.</Empty>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
              <p className="text-sm text-text-muted">Tu lista de precios está vacía. Crea los ítems uno a uno o tráelos desde tu Excel.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Btn onClick={() => onImportingChange(true)}>Importar desde Excel o CSV</Btn>
                <Btn variant="primary" onClick={() => onCreatingChange(true)}>
                  Nuevo ítem
                </Btn>
              </div>
            </div>
          )}
        </div>
      ) : (
        <Table label="Lista de precios" head={["Ítem", "Tipo", "Categoría", "Unidad", "Precio", "Acciones"]} minWidth="46rem">
          {visible.map((i) => (
            <tr key={i.id}>
              <th scope="row" className="font-semibold text-text">
                {i.name}
              </th>
              <td>
                <Pill tone={i.kind === "service" ? "brand" : "neutral"}>{KIND_LABEL[i.kind]}</Pill>
              </td>
              <td>{i.category || <span className="text-text-subtle">—</span>}</td>
              <td>{i.unit}</td>
              <td className="whitespace-nowrap tabular-nums">{formatMoney(i.price)}</td>
              <td className="whitespace-nowrap">
                <Btn size="sm" variant="ghost" onClick={() => setEditing(i)} aria-label={`Editar "${i.name}"`}>
                  Editar
                </Btn>
                <ConfirmButton
                  label="Eliminar"
                  ariaLabel={`Eliminar "${i.name}"`}
                  title="Eliminar ítem"
                  message={
                    usedBy(i)
                      ? `Se quita "${i.name}" de la lista. Las ${usedBy(i)} cotizaciones que ya lo usan conservan su línea tal como está.`
                      : `Se quita "${i.name}" de la lista de precios.`
                  }
                  onConfirm={() => remove(i)}
                />
              </td>
            </tr>
          ))}
        </Table>
      )}

      <BundlesPanel store={store} notify={notify} />

      <ItemImport store={store} open={importing} onClose={() => onImportingChange(false)} onDone={(n) => notify(`${n} ${n === 1 ? "ítem importado" : "ítems importados"}`)} />
      <Dialog
        open={creating || editing !== null}
        onClose={() => {
          setEditing(null);
          onCreatingChange(false);
        }}
        title={editing ? "Editar ítem" : "Nuevo ítem"}
      >
        {(creating || editing !== null) && (
          <ItemFields
            key={editing?.id ?? "nuevo"}
            item={editing}
            onClose={() => {
              setEditing(null);
              onCreatingChange(false);
            }}
            onSave={(saved) => {
              store.setItems((list) => (editing ? list.map((i) => (i.id === saved.id ? saved : i)) : [...list, saved]));
              notify(editing ? "Ítem actualizado" : "Ítem creado");
            }}
          />
        )}
      </Dialog>
    </div>
  );
}

function ItemFields({ item, onClose, onSave }: { item: PriceItem | null; onClose: () => void; onSave: (item: PriceItem) => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [kind, setKind] = useState<ItemKind>(item?.kind ?? "service");
  const [unit, setUnit] = useState(item?.unit ?? "");
  const [price, setPrice] = useState<number>(item?.price ?? NaN);
  const [category, setCategory] = useState(item?.category ?? "");
  const [errors, setErrors] = useState<Errors<ItemField>>({});

  function save() {
    const found = validateItem({ name, unit, price: Number.isFinite(price) ? price : null, category });
    setErrors(found);
    if (Object.keys(found).length) return;
    onSave({ id: item?.id ?? uid("i"), name: name.trim().replace(/\s+/g, " "), kind, unit: unit.trim(), price, category: category.trim() });
    onClose();
  }

  const bad = (e?: string) => ({ "aria-invalid": e ? true : undefined }) as const;
  return (
    <form
      noValidate
      aria-label={item ? "Editar ítem" : "Nuevo ítem"}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <ErrField label="Nombre" error={errors.name} className="sm:col-span-2">
          {({ id, describedBy }) => <input id={id} {...bad(errors.name)} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />}
        </ErrField>
        <Field label="Tipo">
          {(id) => (
            <select id={id} className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
              <option value="service">Servicio</option>
              <option value="product">Producto</option>
            </select>
          )}
        </Field>
        <ErrField label="Unidad" error={errors.unit} hint="Por ejemplo: und, m², hora, jornada.">
          {({ id, describedBy }) => <input id={id} {...bad(errors.unit)} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={unit} onChange={(e) => setUnit(e.target.value)} autoComplete="off" />}
        </ErrField>
        <ErrField label="Precio por unidad (COP)" error={errors.price}>
          {({ id, invalid, describedBy }) => <NumInput id={id} value={price} onChange={setPrice} invalid={invalid} describedBy={describedBy} />}
        </ErrField>
        <ErrField label="Categoría" error={errors.category} hint="Opcional. Sirve para filtrar la lista.">
          {({ id, describedBy }) => <input id={id} {...bad(errors.category)} aria-describedby={describedBy} className={`${inputClass} aria-invalid:border-danger`} value={category} onChange={(e) => setCategory(e.target.value)} autoComplete="off" />}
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

const IMPORT_FIELDS: ImportField<Record<string, string>>[] = [
  { key: "name", label: "Nombre", required: true, aliases: ["item", "ítem", "descripcion", "producto", "servicio", "concepto"], example: "Pintura de muros (2 manos)" },
  { key: "price", label: "Precio", required: true, aliases: ["valor", "precio unitario", "precio por unidad", "tarifa", "precio cop"], example: "14500" },
  { key: "unit", label: "Unidad", aliases: ["und", "medida", "unidad de medida", "u m"], example: "m²" },
  { key: "kind", label: "Tipo", aliases: ["clase", "tipo de item"], example: "Servicio" },
  { key: "category", label: "Categoría", aliases: ["rubro", "grupo", "linea"], example: "Acabados" },
];

/** Importar ítems desde Excel o CSV con las mismas reglas del formulario. Unidad vacía = "und"; tipo vacío = servicio. */
function ItemImport({ store, open, onClose, onDone }: { store: CotizadorStore; open: boolean; onClose: () => void; onDone: (count: number) => void }) {
  const validate = useCallback((values: Record<string, string>): RowResult<PriceItem> => {
    const price = parseNumber(values.price);
    const kindText = normalizeHeader(values.kind);
    let kind: ItemKind = "service";
    if (kindText) {
      if (["servicio", "servicios", "service", "s"].includes(kindText)) kind = "service";
      else if (["producto", "productos", "product", "material", "p"].includes(kindText)) kind = "product";
      else return { ok: false, error: `tipo "${values.kind}" no válido (Servicio o Producto)` };
    }
    const record = { name: values.name.trim().replace(/\s+/g, " "), unit: values.unit.trim() || "und", price: price !== null && Number.isInteger(price) ? price : null, category: values.category.trim() };
    const errors = validateItem(record);
    const first = Object.values(errors)[0];
    if (first) return { ok: false, error: first.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase()) };
    return { ok: true, record: { id: uid("i"), name: record.name, kind, unit: record.unit, price: record.price as number, category: record.category } };
  }, []);

  return (
    <ImportDialog
      open={open}
      onClose={onClose}
      title="Importar lista de precios"
      entityPlural="ítems"
      templateName="plantilla-lista-de-precios-cotizador"
      fields={IMPORT_FIELDS}
      validate={validate}
      onImport={(records) => {
        store.setItems((list) => [...list, ...records]);
        onDone(records.length);
      }}
    />
  );
}
