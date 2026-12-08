import { useCallback, useMemo, useRef, useState } from "react";
import { downloadCsv } from "@/demos/kit/csv";
import { parseNumber } from "@/demos/kit/csvImport";
import { formatMoney, matches } from "@/demos/kit/format";
import { ImportDialog, type ImportField, type RowResult } from "@/demos/kit/ImportDialog";
import { Btn, ConfirmButton, Dialog, Empty, Field, FormError, inputClass, Pill, SearchField, Table } from "@/demos/kit/ui";
import { CATEGORIES, STOCK_LABELS, stockStatus, UNITS, type Product, type StockStatus } from "./data";
import { EmptyState, PermBtn, RoleNote, StockPill, Toolbar, type MovementPreset } from "./common";
import { checkProduct, sameName, type ProductDraft, type StockFlow } from "./store";

type StatusFilter = "all" | StockStatus | "archived";

/** null = cerrado; "new" = crear; un producto = editar. */
export type Editing = null | "new" | Product;

/** Filtro con el que se abre la pantalla desde la búsqueda global (rol sin permiso de edición o producto archivado). */
export interface ProductFocus {
  sku: string;
  archived: boolean;
}

export function Products({
  store,
  notify,
  onMove,
  editing,
  setEditing,
  onImport,
  focus = null,
}: {
  store: StockFlow;
  notify: (message: string) => void;
  onMove: (preset: MovementPreset) => void;
  editing: Editing;
  setEditing: (editing: Editing) => void;
  onImport: () => void;
  /** Solo se lee al montar: la raíz cambia la `key` para aplicarlo. */
  focus?: ProductFocus | null;
}) {
  const [query, setQuery] = useState(focus?.sku ?? "");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<StatusFilter>(focus?.archived ? "archived" : "all");

  const rows = store.products
    .filter((p) => (status === "archived" ? p.archived : !p.archived && (status === "all" || stockStatus(p) === status)))
    .filter((p) => !category || p.category === category)
    .filter((p) => !query || matches(`${p.name} ${p.sku}`, query))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  const canMove = store.can("move.in") || store.can("move.out") || store.can("move.adjust");

  function exportCsv() {
    downloadCsv(
      "stockflow-productos",
      ["Producto", "SKU", "Categoría", "Unidad", "Stock", "Mínimo", "Costo (COP)", "Precio (COP)", "Estado", "Proveedor"],
      rows.map((p) => [
        p.name,
        p.sku,
        p.category,
        p.unit,
        p.stock,
        p.min,
        p.cost,
        p.price,
        p.archived ? "Archivado" : STOCK_LABELS[stockStatus(p)],
        store.supplierById.get(p.supplierId)?.name ?? "",
      ]),
    );
  }

  if (store.products.length === 0) {
    return (
      <div>
        <EmptyState
          title="Aún no tienes productos"
          actions={
            <>
              <NewProductButton store={store} onClick={() => setEditing("new")} />
              <ImportProductsButton store={store} onClick={onImport} />
            </>
          }
        >
          Crea tu primer producto con su SKU, costo, precio y stock mínimo, o trae tu catálogo completo desde Excel o CSV. Con productos ya puedes registrar
          movimientos, pedidos y compras.
        </EmptyState>
        <ProductDialog store={store} editing={editing} onClose={() => setEditing(null)} notify={notify} />
      </div>
    );
  }

  return (
    <div>
      <RoleNote store={store} permissions={["product.edit", "product.delete"]} />
      <Toolbar>
        <SearchField value={query} onChange={setQuery} label="Buscar productos" placeholder="Nombre o SKU…" />
        <select aria-label="Filtrar por categoría" value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputClass} sm:w-44`}>
          <option value="">Todas las categorías</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Filtrar por estado" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className={`${inputClass} sm:w-40`}>
          <option value="all">Todos los estados</option>
          <option value="ok">OK</option>
          <option value="low">Bajo mínimo</option>
          <option value="out">Agotado</option>
          <option value="archived">Archivados</option>
        </select>
        <p className="text-[13px] text-text-subtle sm:ml-auto sm:self-center">
          {rows.length} producto{rows.length === 1 ? "" : "s"}
        </p>
        <Btn size="sm" className="sm:self-center" aria-label="Exportar CSV de productos" disabled={rows.length === 0} onClick={exportCsv}>
          Exportar CSV
        </Btn>
        <ImportProductsButton store={store} onClick={onImport} size="sm" className="sm:self-center" />
      </Toolbar>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg">
          <Empty>{status === "archived" ? "No hay productos archivados." : "Ningún producto coincide con la búsqueda."}</Empty>
        </div>
      ) : (
        <Table
          label="Productos"
          head={[
            "Producto",
            "Categoría",
            "Stock",
            "Mínimo",
            "Costo",
            "Precio",
            "Estado",
            <span key="acciones" className="relative">
              <span className="sr-only">Acciones</span>
            </span>,
          ]}
          minWidth="58rem"
        >
          {rows.map((p) => (
            <tr key={p.id}>
              <th scope="row" className="font-normal">
                <p className="font-semibold text-text">{p.name}</p>
                <p className="text-[12px] text-text-subtle">
                  {p.sku}
                  {store.can("purchase.view") && ` · ${store.supplierById.get(p.supplierId)?.name ?? "Sin proveedor"}`}
                </p>
              </th>
              <td className="text-text-muted">{p.category}</td>
              <td className="tabular-nums whitespace-nowrap">
                <span className="font-semibold">{p.stock}</span> <span className="text-text-subtle">{p.unit}</span>
              </td>
              <td className="tabular-nums">{p.min}</td>
              <td className="tabular-nums">{formatMoney(p.cost)}</td>
              <td className="tabular-nums">{formatMoney(p.price)}</td>
              <td>{p.archived ? <Pill>Archivado</Pill> : <StockPill product={p} />}</td>
              <td>
                <div className="flex justify-end gap-1">
                  {p.archived ? (
                    store.can("product.delete") && (
                      <Btn
                        variant="ghost"
                        size="sm"
                        aria-label={`Restaurar "${p.name}"`}
                        onClick={() => {
                          store.restoreProduct(p.id);
                          notify(`"${p.name}" vuelve al inventario activo`);
                        }}
                      >
                        Restaurar
                      </Btn>
                    )
                  ) : (
                    <>
                      {canMove && (
                        <Btn variant="ghost" size="sm" aria-label={`Registrar movimiento de "${p.name}"`} onClick={() => onMove({ productId: p.id })}>
                          Movimiento
                        </Btn>
                      )}
                      {store.can("product.edit") && (
                        <Btn variant="ghost" size="sm" aria-label={`Editar "${p.name}"`} onClick={() => setEditing(p)}>
                          Editar
                        </Btn>
                      )}
                      {store.can("product.delete") && <DeleteProduct store={store} product={p} notify={notify} />}
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <ProductDialog store={store} editing={editing} onClose={() => setEditing(null)} notify={notify} />
    </div>
  );
}

function DeleteProduct({ store, product, notify }: { store: StockFlow; product: Product; notify: (m: string) => void }) {
  const history = store.hasHistory(product.id);
  const moves = store.movements.filter((m) => m.productId === product.id).length;
  return (
    <ConfirmButton
      label={history ? "Archivar" : "Eliminar"}
      ariaLabel={`${history ? "Archivar" : "Eliminar"} "${product.name}"`}
      title={history ? "Archivar producto" : "Eliminar producto"}
      confirmLabel={history ? "Archivar" : "Eliminar"}
      message={
        history
          ? `"${product.name}" tiene ${moves} movimiento${moves === 1 ? "" : "s"} en el historial, así que no se borra: se archiva. Deja de aparecer en el inventario y en los pedidos nuevos, pero su historial se conserva y puedes restaurarlo.`
          : `"${product.name}" no tiene movimientos. Se eliminará de forma permanente.`
      }
      onConfirm={() => {
        const error = store.removeProduct(product.id);
        notify(error ?? (history ? `"${product.name}" archivado` : `"${product.name}" eliminado`));
      }}
    />
  );
}

interface FormState {
  name: string;
  sku: string;
  category: string;
  unit: string;
  cost: string;
  price: string;
  min: string;
  initialStock: string;
  supplierId: string;
}

function toForm(p: Product | null): FormState {
  return p
    ? {
        name: p.name,
        sku: p.sku,
        category: p.category,
        unit: p.unit,
        cost: String(p.cost),
        price: String(p.price),
        min: String(p.min),
        initialStock: String(p.stock),
        supplierId: p.supplierId,
      }
    : {
        name: "",
        sku: "",
        category: "",
        unit: "unidad",
        cost: "",
        price: "",
        min: "5",
        initialStock: "0",
        supplierId: "",
      };
}

const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

function ProductDialog({ store, editing, onClose, notify }: { store: StockFlow; editing: Editing; onClose: () => void; notify: (m: string) => void }) {
  const product = editing && editing !== "new" ? editing : null;
  const [form, setForm] = useState<FormState>(() => toForm(product));
  const [error, setError] = useState("");
  const [last, setLast] = useState<Editing>(editing);
  if (editing !== last) {
    setLast(editing);
    setForm(toForm(product));
    setError("");
  }

  const set = (key: keyof FormState) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const cost = num(form.cost);
  const price = num(form.price);
  const margin = cost > 0 && price > 0 ? Math.round(((price - cost) / price) * 100) : null;

  function submit() {
    const draft: ProductDraft = {
      name: form.name,
      sku: form.sku,
      category: form.category,
      unit: form.unit,
      cost,
      price,
      min: num(form.min),
      initialStock: num(form.initialStock),
      supplierId: form.supplierId,
    };
    const message = store.saveProduct(draft, product?.id);
    if (message) {
      setError(message);
      return;
    }
    notify(product ? "Producto actualizado" : "Producto creado");
    onClose();
  }

  return (
    <Dialog open={editing !== null} onClose={onClose} title={product ? `Editar "${product.name}"` : "Nuevo producto"} onSubmit={submit} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">
          {(id) => <input id={id} value={form.name} onChange={set("name")} maxLength={80} className={inputClass} />}
        </Field>
        <Field label="SKU" hint="Código único, p. ej. TOR-0612">
          {(id) => <input id={id} value={form.sku} onChange={set("sku")} maxLength={20} className={`${inputClass} uppercase`} />}
        </Field>
        <Field label="Categoría">
          {(id) => (
            <select id={id} value={form.category} onChange={set("category")} className={inputClass}>
              <option value="">Elige una categoría…</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Unidad">
          {(id) => (
            <select id={id} value={form.unit} onChange={set("unit")} className={inputClass}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Stock mínimo" hint="Por debajo de esta cantidad, el producto aparece en alertas.">
          {(id) => <input id={id} type="number" inputMode="numeric" min={0} step={1} value={form.min} onChange={set("min")} className={inputClass} />}
        </Field>
        <Field label="Proveedor habitual" hint="Agrupa la sugerencia de compra y define el plazo de entrega." className="sm:col-span-2">
          {(id) => (
            <select id={id} value={form.supplierId} onChange={set("supplierId")} className={inputClass}>
              <option value="">Sin proveedor habitual</option>
              {[...store.suppliers]
                .sort((a, b) => a.name.localeCompare(b.name, "es"))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.leadDays} día{s.leadDays === 1 ? "" : "s"} de plazo)
                  </option>
                ))}
            </select>
          )}
        </Field>
        <Field label="Costo (COP)" hint={product ? "Costo promedio: se recalcula solo al recibir compras." : undefined}>
          {(id) => <input id={id} type="number" inputMode="numeric" min={0} step={50} value={form.cost} onChange={set("cost")} className={inputClass} />}
        </Field>
        <Field label="Precio de venta (COP)" hint={margin !== null ? `Margen: ${margin} %` : undefined}>
          {(id) => <input id={id} type="number" inputMode="numeric" min={0} step={50} value={form.price} onChange={set("price")} className={inputClass} />}
        </Field>
        {product ? (
          <p className="text-[13px] text-text-muted sm:col-span-2">
            Stock actual: <span className="font-semibold text-text tabular-nums">{product.stock}</span> {product.unit}. Para cambiarlo, registra una entrada,
            salida o ajuste: así queda en el historial.
          </p>
        ) : (
          <Field label="Stock inicial" hint="Solo al crear. Queda registrado como una entrada.">
            {(id) => (
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={form.initialStock}
                onChange={set("initialStock")}
                className={inputClass}
              />
            )}
          </Field>
        )}
        <div className="sm:col-span-2">
          <FormError>{error}</FormError>
        </div>
      </div>
    </Dialog>
  );
}

export function ImportProductsButton({ store, onClick, size, className }: { store: StockFlow; onClick: () => void; size?: "sm" | "md"; className?: string }) {
  return (
    <PermBtn store={store} permission="product.edit" onClick={onClick} size={size} className={className}>
      Importar
    </PermBtn>
  );
}

const IMPORT_FIELDS: ImportField<Record<string, string>>[] = [
  { key: "name", label: "Nombre", required: true, aliases: ["producto", "descripcion", "nombre del producto"], example: 'Tornillo drywall 6×1" (caja x100)' },
  { key: "sku", label: "SKU", required: true, aliases: ["codigo", "referencia", "ref"], example: "TOR-0610" },
  { key: "category", label: "Categoría", required: true, aliases: ["categoria", "linea", "grupo"], example: "Tornillería" },
  { key: "unit", label: "Unidad", aliases: ["unidad de medida", "um", "presentacion"], example: "caja" },
  { key: "cost", label: "Costo", required: true, aliases: ["costo cop", "costo unitario", "precio compra", "precio de compra"], example: "9500" },
  { key: "price", label: "Precio de venta", required: true, aliases: ["precio", "precio cop", "valor", "pvp"], example: "14000" },
  { key: "min", label: "Stock mínimo", aliases: ["minimo", "stock min", "punto de reorden"], example: "15" },
  { key: "initialStock", label: "Stock inicial", aliases: ["stock", "existencias", "cantidad", "inventario"], example: "40" },
  { key: "supplier", label: "Proveedor", aliases: ["proveedor habitual"], example: "Tornillos y Pernos del Norte" },
];

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Importar productos desde Excel o CSV, con las mismas reglas del formulario (SKU único también dentro del archivo). */
export function ImportProducts({ store, open, onClose, notify }: { store: StockFlow; open: boolean; onClose: () => void; notify: (m: string) => void }) {
  const fields = useMemo(() => IMPORT_FIELDS, []);
  const { products, suppliers } = store;
  // SKU ya vistos en la pasada actual por el archivo. ImportDialog valida las filas en orden; cuando el índice
  // vuelve a empezar, es una pasada nueva (otro archivo u otro mapeo de columnas) y se limpia.
  const seen = useRef(new Map<string, number>());
  const lastIndex = useRef(0);
  const validate = useCallback(
    (values: Record<string, string>, index: number): RowResult<ProductDraft> => {
      if (index <= lastIndex.current) seen.current.clear();
      lastIndex.current = index;
      const category = CATEGORIES.find((c) => norm(c) === norm(values.category));
      if (!category) return { ok: false, error: `La categoría "${values.category}" no existe. Usa una de: ${CATEGORIES.join(", ")}.` };
      const unit = values.unit ? UNITS.find((u) => norm(u) === norm(values.unit)) : "unidad";
      if (!unit) return { ok: false, error: `La unidad "${values.unit}" no existe. Usa una de: ${UNITS.join(", ")}.` };
      const supplier = values.supplier ? suppliers.find((s) => sameName(s.name, values.supplier)) : undefined;
      if (values.supplier && !supplier) return { ok: false, error: `El proveedor "${values.supplier}" no existe: créalo en Proveedores o deja la columna vacía.` };
      const draft: ProductDraft = {
        name: values.name,
        sku: values.sku,
        category,
        unit,
        cost: parseNumber(values.cost) ?? NaN,
        price: parseNumber(values.price) ?? NaN,
        min: values.min ? (parseNumber(values.min) ?? NaN) : 0,
        initialStock: values.initialStock ? (parseNumber(values.initialStock) ?? NaN) : 0,
        supplierId: supplier?.id ?? "",
      };
      const error = checkProduct(draft, products, suppliers);
      if (error) return { ok: false, error };
      // El SKU no puede repetirse dentro del mismo archivo: entra la primera fila que lo usa.
      const sku = draft.sku.trim().toUpperCase();
      const first = seen.current.get(sku);
      if (first !== undefined) return { ok: false, error: `El SKU ${sku} ya está en la fila ${first + 1} del archivo.` };
      seen.current.set(sku, index);
      return { ok: true, record: draft };
    },
    [products, suppliers],
  );
  return (
    <ImportDialog
      open={open}
      onClose={onClose}
      title="Importar productos"
      entityPlural="productos"
      templateName="stockflow-plantilla-productos"
      fields={fields}
      validate={validate}
      onImport={(records) => {
        const error = store.importProducts(records);
        notify(error ?? `${records.length} producto${records.length === 1 ? "" : "s"} importado${records.length === 1 ? "" : "s"}`);
      }}
    />
  );
}

export function NewProductButton({ store, onClick }: { store: StockFlow; onClick: () => void }) {
  return (
    <PermBtn store={store} permission="product.edit" variant="primary" onClick={onClick}>
      Nuevo producto
    </PermBtn>
  );
}
