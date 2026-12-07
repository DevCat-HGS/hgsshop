import { useState } from "react";
import { formatMoney, matches } from "@/demos/kit/format";
import { uid } from "@/demos/kit/storage";
import { Btn, ConfirmButton, Dialog, Empty, Field, FormError, inputClass, Pill, SearchField, Table } from "@/demos/kit/ui";
import { CATEGORIES, MAX_NAME, parseAmount, validateDish, type Category, type Dish } from "./data";
import type { ComandaStore } from "./store";

const LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<Category, string>;

/** Carta del restaurante: alta, edición y baja de platos, y el interruptor de agotado que se refleja al pedir. */
export function Menu({
  store,
  notify,
  creating,
  onCreatingChange,
  focus,
}: {
  store: ComandaStore;
  notify: (msg: string) => void;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
  /** Plato a abrir en edición, pedido desde la búsqueda global (objeto nuevo en cada petición). */
  focus: { id: string } | null;
}) {
  const { dishes } = store;
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Dish | null>(null);

  const [handled, setHandled] = useState<{ id: string } | null>(null);
  if (focus && focus !== handled) {
    setHandled(focus);
    setEditing(dishes.find((d) => d.id === focus.id) ?? null);
  }

  const shown = dishes.filter((d) => (category === "all" || d.category === category) && (!query.trim() || matches(d.name, query)));
  const soldOut = dishes.filter((d) => !d.available).length;

  function toggle(d: Dish) {
    store.setDishes((list) => list.map((x) => (x.id === d.id ? { ...x, available: !x.available } : x)));
    notify(d.available ? `${d.name}: agotado` : `${d.name}: disponible otra vez`);
  }

  function remove(d: Dish) {
    store.setDishes((list) => list.filter((x) => x.id !== d.id));
    notify(`"${d.name}" salió de la carta`);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">
        {dishes.length === 0 ? "La carta está vacía. Crea tu primer plato." : `${dishes.length} platos${soldOut ? `, ${soldOut} agotado${soldOut === 1 ? "" : "s"}` : ""}. Un plato agotado no se puede pedir en las mesas.`}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <SearchField value={query} onChange={setQuery} label="Buscar en la carta" placeholder="Buscar en la carta…" />
        <div role="group" aria-label="Categoría" className="flex flex-wrap gap-2">
          {[{ id: "all" as const, label: "Todo" }, ...CATEGORIES].map((c) => (
            <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)} className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-colors ${category === c.id ? "bg-brand text-brand-contrast" : "bg-surface-hover text-text hover:bg-depth"}`}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <Empty>{dishes.length === 0 ? "Todavía no hay platos." : "Ningún plato coincide con el filtro."}</Empty>
      ) : (
        <Table label="Platos de la carta" head={["Plato", "Categoría", "Precio", "Estado", <span key="a" className="sr-only">Acciones</span>]} minWidth="40rem">
          {shown.map((d) => (
            <tr key={d.id}>
              <th scope="row" className="font-semibold text-text">
                {d.name}
              </th>
              <td className="text-text-muted">{LABEL[d.category]}</td>
              <td className="tabular-nums">{formatMoney(d.price)}</td>
              <td>
                <Pill tone={d.available ? "success" : "danger"}>{d.available ? "Disponible" : "Agotado"}</Pill>
              </td>
              <td>
                <div className="flex flex-wrap justify-end gap-1">
                  <Btn size="sm" onClick={() => toggle(d)} aria-label={d.available ? `Marcar ${d.name} como agotado` : `Marcar ${d.name} como disponible`} className="min-h-10!">
                    {d.available ? "Marcar agotado" : "Marcar disponible"}
                  </Btn>
                  <Btn size="sm" variant="ghost" onClick={() => setEditing(d)} aria-label={`Editar ${d.name}`} className="min-h-10!">
                    Editar
                  </Btn>
                  <ConfirmButton label="Eliminar" ariaLabel={`Eliminar ${d.name}`} title="Eliminar plato" message={`¿Sacar "${d.name}" de la carta? Los pedidos ya enviados no cambian.`} onConfirm={() => remove(d)} />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <DishDialog key={editing?.id ?? (creating ? "new" : "closed")} store={store} open={creating || editing !== null} dish={editing} onClose={() => (editing ? setEditing(null) : onCreatingChange(false))} notify={notify} />
    </div>
  );
}

function DishDialog({ store, open, dish, onClose, notify }: { store: ComandaStore; open: boolean; dish: Dish | null; onClose: () => void; notify: (msg: string) => void }) {
  const [name, setName] = useState(dish?.name ?? "");
  const [category, setCategory] = useState<Category>(dish?.category ?? "platos");
  const [price, setPrice] = useState(dish ? String(dish.price) : "");
  const [available, setAvailable] = useState(dish?.available ?? true);
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});

  function submit() {
    const found = validateDish({ name, price }, store.dishes, dish?.id);
    setErrors(found);
    if (found.name || found.price) return;
    const value = { name: name.trim(), category, price: parseAmount(price) ?? 0, available };
    if (dish) store.setDishes((list) => list.map((d) => (d.id === dish.id ? { ...d, ...value } : d)));
    else store.setDishes((list) => [...list, { id: uid("d"), ...value }]);
    notify(dish ? "Plato guardado" : "Plato creado");
    onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title={dish ? "Editar plato" : "Nuevo plato"} onSubmit={submit}>
      <div className="flex flex-col gap-3">
        <Field label="Nombre">
          {(id) => <input id={id} value={name} maxLength={MAX_NAME + 20} onChange={(e) => setName(e.target.value)} aria-invalid={errors.name ? true : undefined} className={`${inputClass} min-h-11`} />}
        </Field>
        <FormError>{errors.name}</FormError>
        <Field label="Categoría">
          {(id) => (
            <select id={id} value={category} onChange={(e) => setCategory(e.target.value as Category)} className={`${inputClass} min-h-11`}>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Precio (COP)">{(id) => <input id={id} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={errors.price ? true : undefined} className={`${inputClass} min-h-11`} />}</Field>
        <FormError>{errors.price}</FormError>
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-text">
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="size-5 accent-[var(--color-brand-ink)]" />
          Disponible hoy
        </label>
      </div>
    </Dialog>
  );
}
