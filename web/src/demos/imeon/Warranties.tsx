import { useState } from "react";
import { matches } from "@/demos/kit/format";
import { Empty, Field, inputClass, Pill, SearchField, Table } from "@/demos/kit/ui";
import { Imei, Note } from "./parts";
import { formatDay, saleCode, warrantyDaysLeft, warrantyStatus, WARRANTY_LABEL, WARRANTY_SOON_DAYS, WARRANTY_TONE, type WarrantyStatus } from "./data";
import type { ImeonStore } from "./store";

const FILTERS: { value: "all" | WarrantyStatus; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "vigente", label: WARRANTY_LABEL.vigente },
  { value: "por_vencer", label: WARRANTY_LABEL.por_vencer },
  { value: "vencida", label: WARRANTY_LABEL.vencida },
];

export function Warranties({ store, onOpenSale }: { store: ImeonStore; onOpenSale: (saleId: string) => void }) {
  const { warranties, today } = store;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | WarrantyStatus>("all");

  const visible = warranties
    .filter((w) => status === "all" || warrantyStatus(w, today) === status)
    .filter((w) => !query || matches(`${w.imei} ${w.model} ${w.customer} ${saleCode(w.saleNumber)}`, query))
    .sort((a, b) => a.end.localeCompare(b.end));

  return (
    <div className="flex flex-col gap-4">
      <Note>Cada garantía nace al vender y queda ligada al IMEI del equipo (30 o 90 días). Se considera por vencer cuando faltan {WARRANTY_SOON_DAYS} días o menos.</Note>
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar garantías" placeholder="IMEI, equipo o cliente…" />
        <Field label="Estado" className="w-full sm:w-44">
          {(id) => (
            <select id={id} className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as "all" | WarrantyStatus)}>
              {FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="text-[13px] text-text-muted sm:ml-auto" aria-live="polite">
          {visible.length} de {warranties.length} garantías
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg">
          <Empty>{warranties.length ? "Ninguna garantía coincide con los filtros." : "Todavía no hay garantías. Se crean solas al vender un equipo."}</Empty>
        </div>
      ) : (
        <Table label="Garantías" minWidth="56rem" head={["IMEI", "Equipo", "Cliente", "Venta", "Hasta", "Quedan", "Estado"]}>
          {visible.map((w) => {
            const st = warrantyStatus(w, today);
            const left = warrantyDaysLeft(w, today);
            return (
              <tr key={w.id}>
                <th scope="row" className="font-normal whitespace-nowrap">
                  <Imei value={w.imei} />
                </th>
                <td className="max-w-56">
                  <span className="block truncate font-semibold text-text">{w.model}</span>
                  <span className="block text-[12px] text-text-muted">{w.days} días de garantía</span>
                </td>
                <td className="max-w-44 truncate">{w.customer}</td>
                <td className="whitespace-nowrap">
                  <button type="button" onClick={() => onOpenSale(w.saleId)} aria-label={`Ver venta ${saleCode(w.saleNumber)}`} className="rounded-sm font-semibold text-brand-ink underline-offset-2 hover:underline">
                    {saleCode(w.saleNumber)}
                  </button>
                </td>
                <td className="whitespace-nowrap">{formatDay(w.end)}</td>
                <td className="whitespace-nowrap tabular-nums">{left >= 0 ? `${left} días` : "—"}</td>
                <td>
                  <Pill tone={WARRANTY_TONE[st]}>{WARRANTY_LABEL[st]}</Pill>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
