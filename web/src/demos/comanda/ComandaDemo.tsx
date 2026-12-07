import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell, type DemoAppProps } from "@/demos/kit/AppShell";
import type { Command } from "@/demos/kit/CommandPalette";
import { formatMoney } from "@/demos/kit/format";
import { productThemes } from "@/demos/kit/themes";
import { Btn } from "@/demos/kit/ui";
import { useToast } from "@/demos/kit/useToast";
import { useView } from "@/demos/kit/useView";
import { CATEGORIES, RESTAURANT, salesOfDay, TABLE_STATUS_LABEL, tableLabel, visibleTables } from "./data";
import { Kitchen } from "./Kitchen";
import { ComandaLogo } from "./Logo";
import { Menu } from "./Menu";
import { exportDay } from "./exportDay";
import { Report } from "./Report";
import { useComandaStore } from "./store";
import { Tables } from "./Tables";

const VIEWS = ["mesas", "cocina", "carta", "reporte"] as const;
type View = (typeof VIEWS)[number];

const TITLES: Record<View, string> = { mesas: "Mesas", cocina: "Cocina", carta: "Carta", reporte: "Reporte del día" };
const NAV_LABELS: Record<View, string> = { mesas: "Mesas", cocina: "Cocina", carta: "Carta", reporte: "Reporte" };

/**
 * Comanda: mesas, comandas y cocina de un restaurante ficticio. Todo vive en el navegador (kit de demos): la
 * cocina y el salón comparten datos en esta pestaña, pero no hay sincronización entre dispositivos ni impresora.
 */
export function ComandaDemo({ embedded }: DemoAppProps) {
  const store = useComandaStore();
  const [view, setView] = useView(VIEWS, "mesas", embedded);
  const { notify, toast } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [dishFocus, setDishFocus] = useState<{ id: string } | null>(null);

  useEffect(() => {
    if (embedded) return;
    let active = true;
    queueMicrotask(() => {
      if (active) document.title = `${RESTAURANT} · Comanda`;
    });
    return () => {
      active = false;
    };
  }, [embedded]);

  const { tables, dishes, tickets, sales, now } = store;

  const commands = useMemo<Command[]>(
    () => [
      ...VIEWS.map((id) => ({ id: `vista-${id}`, label: TITLES[id], group: "Pantallas", run: () => setView(id) })),
      ...visibleTables(tables).map((t) => ({
        id: `mesa-${t.id}`,
        label: tableLabel(tables, t.id),
        hint: TABLE_STATUS_LABEL[t.status],
        keywords: t.reservation,
        group: "Mesas",
        run: () => {
          setSelectedId(t.id);
          setView("mesas");
        },
      })),
      ...dishes.map((d) => ({
        id: `plato-${d.id}`,
        label: d.name,
        hint: `${CATEGORIES.find((c) => c.id === d.category)?.label} · ${formatMoney(d.price)}${d.available ? "" : " · agotado"}`,
        group: "Platos",
        run: () => {
          setDishFocus({ id: d.id });
          setView("carta");
        },
      })),
      ...tickets
        .filter((t) => t.status !== "delivered")
        .map((t) => ({ id: `comanda-${t.id}`, label: `Comanda ${t.number} · ${tableLabel(tables, t.tableId)}`, hint: "Ver en cocina", group: "Comandas", run: () => setView("cocina") })),
    ],
    [tables, dishes, tickets, setView],
  );

  const actions: Record<View, ReactNode> = {
    mesas: null,
    cocina: null,
    carta: (
      <Btn variant="primary" onClick={() => setCreating(true)} className="min-h-11!">
        Nuevo plato
      </Btn>
    ),
    reporte: (
      <Btn variant="primary" onClick={() => exportDay(sales, now)} disabled={salesOfDay(sales, now).length === 0} className="min-h-11!">
        Exportar CSV
      </Btn>
    ),
  };

  const badges: Partial<Record<View, number>> = {
    cocina: tickets.filter((t) => t.status === "new").length,
    mesas: tables.filter((t) => t.status === "bill").length,
  };

  return (
    <>
      <AppShell
        appName="Comanda"
        tagline={RESTAURANT}
        theme={productThemes.comanda}
        logo={<ComandaLogo />}
        nav={VIEWS.map((id) => ({ id, label: NAV_LABELS[id], badge: badges[id] }))}
        view={view}
        onNavigate={(next) => {
          if (next !== "carta") setDishFocus(null);
          setView(next);
        }}
        title={TITLES[view]}
        actions={actions[view]}
        commands={commands}
        embedded={embedded}
        sidebarFooter={<p className="text-[12px] text-text-subtle">Datos ficticios guardados solo en este navegador. Sin impresora de comandas ni pagos reales.</p>}
      >
        {view === "mesas" && <Tables store={store} notify={notify} selectedId={selectedId} onSelect={setSelectedId} />}
        {view === "cocina" && <Kitchen store={store} notify={notify} />}
        {view === "carta" && <Menu store={store} notify={notify} creating={creating} onCreatingChange={setCreating} focus={dishFocus} />}
        {view === "reporte" && <Report store={store} />}
      </AppShell>
      {toast}
    </>
  );
}
