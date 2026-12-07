import { useState } from "react";
import { formatMoney, matches } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Pill, SearchField } from "@/demos/kit/ui";
import { CATEGORIES, type Category, type Dish } from "./data";

/**
 * Carta para tomar el pedido: categorías, búsqueda y un toque por plato. Los agotados se ven pero no se pueden
 * pedir. El diálogo se queda abierto para agregar varios platos seguidos.
 */
export function MenuPicker({ open, onClose, title, dishes, counts, onAdd }: { open: boolean; onClose: () => void; title: string; dishes: Dish[]; counts: Record<string, number>; onAdd: (dish: Dish) => void }) {
  const [category, setCategory] = useState<Category | "all">("all");
  const [query, setQuery] = useState("");

  const shown = dishes.filter((d) => (category === "all" || d.category === category) && (!query.trim() || matches(d.name, query)));

  return (
    <Dialog open={open} onClose={onClose} title={title} wide>
      <div className="flex flex-col gap-4">
        <SearchField value={query} onChange={setQuery} label="Buscar plato" placeholder="Buscar plato…" />
        <div role="group" aria-label="Categoría" className="flex flex-wrap gap-2">
          {[{ id: "all" as const, label: "Todo" }, ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-colors ${category === c.id ? "bg-brand text-brand-contrast" : "bg-surface-hover text-text hover:bg-depth"}`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {dishes.length === 0 ? (
          <Empty>La carta está vacía. Crea platos en la pantalla Carta.</Empty>
        ) : shown.length === 0 ? (
          <Empty>Ningún plato coincide con la búsqueda.</Empty>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {shown.map((d) => {
              const count = counts[d.id] ?? 0;
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    disabled={!d.available}
                    onClick={() => onAdd(d)}
                    aria-label={`${d.name}, ${formatMoney(d.price)}${d.available ? "" : ", agotado"}`}
                    className="flex min-h-16 w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-2 text-left transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-surface"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold text-text">{d.name}</span>
                      <span className="block text-[13px] text-text-muted tabular-nums">{formatMoney(d.price)}</span>
                    </span>
                    {!d.available ? <Pill tone="danger">Agotado</Pill> : count > 0 ? <Pill tone="brand">x{count}</Pill> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex justify-end">
          <Btn variant="primary" onClick={onClose} className="min-h-12! px-6! text-base!">
            Listo
          </Btn>
        </div>
      </div>
    </Dialog>
  );
}
