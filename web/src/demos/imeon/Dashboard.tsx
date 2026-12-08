import { formatDateTime, formatMoney } from "@/demos/kit/format";
import { Btn, Empty, Panel, Stat } from "@/demos/kit/ui";
import { Imei, Note } from "./parts";
import {
  can,
  duePhrase,
  daysBetween,
  expiringWarranties,
  formatDay,
  HISTORY_LABEL,
  inStock,
  inventoryCost,
  inventoryValue,
  isOpenOrder,
  openCredits,
  orderCode,
  recentMovements,
  saleBalance,
  saleCode,
  SERVICE_LABEL,
  salesOfDay,
  stockByBranch,
  warrantyDaysLeft,
  WARRANTY_SOON_DAYS,
} from "./data";
import type { ImeonStore } from "./store";

type Target = "equipos" | "venta" | "ventas" | "garantias" | "servicio";

export function Dashboard({ store, onOpenDevice, onGo }: { store: ImeonStore; onOpenDevice: (id: string) => void; onGo: (view: Target) => void }) {
  const { devices, sales, warranties, orders, today, currentUser } = store;
  const seesCost = can(currentUser.role, "ver_costos");
  const stock = inStock(devices);
  const value = inventoryValue(devices);
  const todays = salesOfDay(sales, today);
  const todaysTotal = todays.reduce((sum, s) => sum + s.total, 0);
  const soon = expiringWarranties(warranties, today);
  const open = orders.filter(isOpenOrder);
  const credits = openCredits(sales);
  const movements = recentMovements(devices);
  const byBranch = stockByBranch(devices);
  const maxBranch = Math.max(...byBranch.map((b) => b.count), 1);

  const notice = <Note>Maqueta ilustrativa con datos ficticios de una tienda de iPhone en Medellín. El producto real está en imeon.shop.</Note>;

  if (devices.length === 0 && sales.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        {notice}
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-8 text-center">
          <p className="text-sm text-text-muted">Todavía no hay equipos. Registra el primero con su IMEI o trae tu inventario desde un CSV en Equipos.</p>
          <Btn variant="primary" onClick={() => onGo("equipos")}>
            Ir a Equipos
          </Btn>
        </div>
      </div>
    );
  }

  const newCount = stock.filter((d) => d.condition === "nuevo").length;

  return (
    <div className="flex flex-col gap-5">
      {notice}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Equipos en stock" value={String(stock.length)} detail={`${newCount} nuevos · ${stock.length - newCount} usados`} />
        <Stat label="Valor del inventario" value={formatMoney(value)} detail={seesCost ? `A costo: ${formatMoney(inventoryCost(devices))}` : "A precio de venta"} />
        <Stat label="Ventas del día" value={formatMoney(todaysTotal)} tone={todays.length ? "success" : undefined} detail={`${todays.length} ${todays.length === 1 ? "venta" : "ventas"} hoy`} />
        <Stat label="Garantías por vencer" value={String(soon.length)} tone={soon.length ? "warning" : undefined} detail={`En los próximos ${WARRANTY_SOON_DAYS} días`} />
        <div className="col-span-2 lg:col-span-1">
          <Stat label="Órdenes de servicio abiertas" value={String(open.length)} tone={open.length ? "warning" : undefined} detail={open.length ? "En el taller o por entregar" : "Nada en el taller"} />
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Panel title="Garantías por vencer" actions={<Btn size="sm" variant="ghost" onClick={() => onGo("garantias")}>Ver garantías</Btn>}>
            {soon.length === 0 ? (
              <Empty>Ninguna garantía vence en los próximos {WARRANTY_SOON_DAYS} días.</Empty>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {soon.map((w) => (
                  <li key={w.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-text">{w.model}</span>
                      <span className="block text-[12px] text-text-muted">
                        {w.customer} · <Imei value={w.imei} />
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[13px] text-warning">
                      {duePhrase(warrantyDaysLeft(w, today))}
                      <span className="block text-text-muted">{formatDay(w.end, false)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Órdenes de servicio abiertas" actions={<Btn size="sm" variant="ghost" onClick={() => onGo("servicio")}>Ver servicio</Btn>}>
            {open.length === 0 ? (
              <Empty>No hay equipos en el taller.</Empty>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {open.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-text">
                        {orderCode(o.number)} · {o.model}
                      </span>
                      <span className="block truncate text-[12px] text-text-muted">{o.issue}</span>
                    </span>
                    <span className="shrink-0 text-[13px] text-text-muted">{SERVICE_LABEL[o.state]}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Créditos con saldo" actions={<Btn size="sm" variant="ghost" onClick={() => onGo("ventas")}>Ver ventas</Btn>}>
            {credits.length === 0 ? (
              <Empty>No hay créditos pendientes.</Empty>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {credits.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-text">{s.customer}</span>
                      <span className="block truncate text-[12px] text-text-muted">
                        {saleCode(s.number)} · {s.credit ? duePhrase(daysBetween(today, s.credit.due)) : ""}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-text">{formatMoney(saleBalance(s))}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel title="Stock por sucursal">
            <ul className="flex flex-col gap-3">
              {byBranch.map((b) => (
                <li key={b.branch}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="text-text">{b.branch}</span>
                    <span className="tabular-nums text-text">
                      <span className="font-semibold">
                        {b.count} {b.count === 1 ? "equipo" : "equipos"}
                      </span>
                      <span className="ml-2 text-[12px] text-text-muted">{formatMoney(b.value)}</span>
                    </span>
                  </div>
                  <div aria-hidden="true" className="mt-1 h-2 rounded-sm bg-depth/60">
                    <div className="h-full rounded-sm bg-brand-ink/60" style={{ width: `${(b.count / maxBranch) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-text-subtle">Equipos en stock, a precio de venta.</p>
          </Panel>

          <Panel title="Últimos movimientos">
            <ol className="flex flex-col divide-y divide-border" aria-label="Últimos movimientos de equipos">
              {movements.map(({ device, line }) => (
                <li key={`${device.id}-${line.id}`}>
                  <button type="button" onClick={() => onOpenDevice(device.id)} aria-label={`Ver equipo ${device.imei}: ${HISTORY_LABEL[line.kind]}`} className="w-full rounded-md px-2 py-2 text-left hover:bg-surface-hover">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-[12px] text-text-muted">
                      <span className="font-semibold">{HISTORY_LABEL[line.kind]}</span>
                      <span>{formatDateTime(line.at)}</span>
                    </span>
                    <span className="block truncate text-sm text-text">
                      {device.model} · {line.text}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
