import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell, type DemoAppProps } from "@/demos/kit/AppShell";
import type { Command } from "@/demos/kit/CommandPalette";
import { formatMoney } from "@/demos/kit/format";
import { productThemes } from "@/demos/kit/themes";
import { Btn } from "@/demos/kit/ui";
import { useToast } from "@/demos/kit/useToast";
import { useView } from "@/demos/kit/useView";
import { Customers } from "./Customers";
import { Dashboard } from "./Dashboard";
import { CotizadorLogo } from "./Logo";
import { PriceList } from "./PriceList";
import { Quotes, type QuoteRoute } from "./Quotes";
import { Settings } from "./Settings";
import { effectiveStatus, formatQuoteNumber, quoteTotals, STATUS_LABEL, type QuoteStatus } from "./data";
import { useCotizadorStore } from "./store";

const VIEWS = ["panel", "cotizaciones", "precios", "clientes", "ajustes"] as const;
type View = (typeof VIEWS)[number];

const TITLES: Record<View, string> = {
  panel: "Panel",
  cotizaciones: "Cotizaciones",
  precios: "Lista de precios",
  clientes: "Clientes",
  ajustes: "Ajustes",
};

/**
 * Cotizador: cotizaciones con buena presentación a partir de la lista de precios de un estudio de remodelación
 * ficticio. Todo vive en el navegador (kit de demos); no se envía ningún PDF ni correo.
 */
export function CotizadorDemo({ embedded }: DemoAppProps) {
  const store = useCotizadorStore();
  const [view, setView] = useView(VIEWS, "panel", embedded);
  const { notify, toast } = useToast();
  const [route, setRoute] = useState<QuoteRoute>({ kind: "list" });
  const [statusFilter, setStatusFilter] = useState<"all" | QuoteStatus>("all");
  const [creating, setCreating] = useState<View | null>(null);
  const [importing, setImporting] = useState(false);
  const { quotes, customers, items, business, now } = store;

  // Pestaña con el nombre del negocio y del producto. Se aplica después del título genérico de la página de la demo.
  const businessName = business.name;
  useEffect(() => {
    if (embedded) return;
    let active = true;
    queueMicrotask(() => {
      if (active) document.title = `${businessName} · Cotizador`;
    });
    return () => {
      active = false;
    };
  }, [embedded, businessName]);

  const navigate = useCallback(
    (next: View) => {
      setRoute({ kind: "list" });
      if (next !== "cotizaciones") setStatusFilter("all");
      setCreating(null);
      setView(next);
    },
    [setView],
  );

  const openQuote = useCallback(
    (id: string) => {
      setRoute({ kind: "view", id });
      setView("cotizaciones");
    },
    [setView],
  );

  const commands = useMemo<Command[]>(() => {
    const customerName = (id: string) => customers.find((c) => c.id === id)?.name ?? "Cliente eliminado";
    return [
      ...VIEWS.map((id) => ({ id: `vista-${id}`, label: TITLES[id], group: "Pantallas", run: () => navigate(id) })),
      ...quotes.map((q) => ({
        id: `cotizacion-${q.id}`,
        label: `${formatQuoteNumber(q.number)} · ${customerName(q.customerId)}`,
        hint: `${STATUS_LABEL[effectiveStatus(q, now)]} · ${formatMoney(quoteTotals(q).total)}`,
        keywords: q.lines.map((l) => l.description).join(" "),
        group: "Cotizaciones",
        run: () => openQuote(q.id),
      })),
      ...customers.map((c) => ({
        id: `cliente-${c.id}`,
        label: c.name,
        hint: c.document,
        keywords: `${c.email} ${c.phone}`,
        group: "Clientes",
        run: () => {
          setRoute({ kind: "list" });
          setView("clientes");
        },
      })),
      ...items.map((i) => ({
        id: `item-${i.id}`,
        label: i.name,
        hint: `${formatMoney(i.price)}/${i.unit} · ${i.category || "Sin categoría"}`,
        group: "Lista de precios",
        run: () => {
          setRoute({ kind: "list" });
          setView("precios");
        },
      })),
    ];
  }, [quotes, customers, items, now, setView, navigate, openQuote]);

  const newQuote = (
    <Btn
      variant="primary"
      aria-label="Nueva cotización"
      onClick={() => {
        setRoute({ kind: "edit", id: null });
        setView("cotizaciones");
      }}
    >
      <span className="sm:hidden">Nueva</span>
      <span className="hidden sm:inline">Nueva cotización</span>
    </Btn>
  );
  const inList = route.kind === "list";
  const actions: Record<View, ReactNode> = {
    panel: newQuote,
    cotizaciones: inList ? newQuote : null,
    precios: (
      <>
        <Btn onClick={() => setImporting(true)}>Importar</Btn>
        <Btn variant="primary" onClick={() => setCreating("precios")}>
          Nuevo ítem
        </Btn>
      </>
    ),
    clientes: (
      <Btn variant="primary" onClick={() => setCreating("clientes")}>
        Nuevo cliente
      </Btn>
    ),
    ajustes: null,
  };

  const title = view === "cotizaciones" && route.kind === "edit" ? (route.id ? "Editar cotización" : "Nueva cotización") : TITLES[view];
  const draftCount = quotes.filter((q) => q.status === "draft").length;

  return (
    <>
      <AppShell
        appName="Cotizador"
        tagline={businessName}
        theme={productThemes.cotizador}
        logo={<CotizadorLogo />}
        nav={VIEWS.map((id) => ({ id, label: TITLES[id], badge: id === "cotizaciones" ? draftCount : undefined }))}
        view={view}
        onNavigate={navigate}
        title={title}
        actions={actions[view]}
        commands={commands}
        embedded={embedded}
        sidebarFooter={<p className="text-[12px] text-text-subtle">Datos ficticios guardados solo en este navegador. No se envía ningún correo ni PDF.</p>}
      >
        {view === "panel" && (
          <Dashboard
            store={store}
            onOpen={openQuote}
            onFilter={(status) => {
              setStatusFilter(status);
              setRoute({ kind: "list" });
              setView("cotizaciones");
            }}
          />
        )}
        {view === "cotizaciones" && <Quotes store={store} notify={notify} route={route} onRoute={setRoute} statusFilter={statusFilter} onStatusFilter={setStatusFilter} />}
        {view === "precios" && (
          <PriceList
            store={store}
            notify={notify}
            creating={creating === "precios"}
            onCreatingChange={(open) => setCreating(open ? "precios" : null)}
            importing={importing}
            onImportingChange={setImporting}
          />
        )}
        {view === "clientes" && <Customers store={store} notify={notify} creating={creating === "clientes"} onCreatingChange={(open) => setCreating(open ? "clientes" : null)} />}
        {view === "ajustes" && <Settings store={store} notify={notify} />}
      </AppShell>
      {toast}
    </>
  );
}
