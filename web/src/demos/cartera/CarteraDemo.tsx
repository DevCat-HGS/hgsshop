import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell, type DemoAppProps } from "@/demos/kit/AppShell";
import type { Command } from "@/demos/kit/CommandPalette";
import { formatMoney } from "@/demos/kit/format";
import { productThemes } from "@/demos/kit/themes";
import { Btn } from "@/demos/kit/ui";
import { useToast } from "@/demos/kit/useToast";
import { useView } from "@/demos/kit/useView";
import { Accounts } from "./Accounts";
import { buildOutbox, balance, debtorName, invoiceCode } from "./data";
import { Dashboard } from "./Dashboard";
import { Debtors } from "./Debtors";
import { CarteraLogo } from "./Logo";
import { Reminders } from "./Reminders";
import { Reports } from "./Reports";
import { useCarteraStore } from "./store";

const VIEWS = ["panel", "cuentas", "clientes", "recordatorios", "reportes"] as const;
type View = (typeof VIEWS)[number];

const TITLES: Record<View, string> = {
  panel: "Panel",
  cuentas: "Cuentas",
  clientes: "Clientes",
  recordatorios: "Recordatorios",
  reportes: "Reportes",
};

/**
 * Cartera: cuentas por cobrar y recordatorios de pago de una distribuidora ficticia. Todo vive en el navegador
 * (kit de demos); los recordatorios se simulan y no sale ningún mensaje.
 */
export function CarteraDemo({ embedded }: DemoAppProps) {
  const store = useCarteraStore();
  const [view, setView] = useView(VIEWS, "panel", embedded);
  const { notify, toast } = useToast();
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [debtorFilter, setDebtorFilter] = useState("all");
  const [creating, setCreating] = useState<"cuentas" | "clientes" | null>(null);
  const [importing, setImporting] = useState(false);

  // Pestaña del navegador con el nombre del negocio y del producto. Se aplica después del título genérico que
  // pone la página de la demo al montar (sus efectos corren después de los de la app).
  const businessName = store.business.name;
  useEffect(() => {
    if (embedded) return;
    let active = true;
    queueMicrotask(() => {
      if (active) document.title = `${businessName} · Cartera`;
    });
    return () => {
      active = false;
    };
  }, [embedded, businessName]);

  const navigate = useCallback(
    (next: View) => {
      if (next === "cuentas") {
        setInvoiceId(null);
        setDebtorFilter("all");
      }
      setView(next);
    },
    [setView],
  );

  const openInvoice = useCallback(
    (id: string) => {
      setInvoiceId(id);
      setDebtorFilter("all");
      setView("cuentas");
    },
    [setView],
  );

  const openDebtorAccounts = useCallback(
    (id: string) => {
      setInvoiceId(null);
      setDebtorFilter(id);
      setView("cuentas");
    },
    [setView],
  );

  const { debtors, invoices, reminders, sent, today } = store;
  const readyCount = useMemo(() => buildOutbox(reminders, invoices, debtors, sent, today).filter((o) => o.state === "listo").length, [reminders, invoices, debtors, sent, today]);

  const commands = useMemo<Command[]>(
    () => [
      ...VIEWS.map((id) => ({ id: `vista-${id}`, label: TITLES[id], group: "Pantallas", run: () => navigate(id) })),
      ...debtors.map((d) => ({
        id: `cliente-${d.id}`,
        label: d.name,
        hint: `${d.document} · ver sus cuentas`,
        keywords: `${d.document} ${d.phone}`,
        group: "Clientes",
        run: () => openDebtorAccounts(d.id),
      })),
      ...invoices.map((i) => ({
        id: `cuenta-${i.id}`,
        label: `${invoiceCode(i.number)} · ${debtorName(debtors, i.debtorId)}`,
        hint: `${i.concept} · ${formatMoney(balance(i))}`,
        keywords: i.concept,
        group: "Cuentas",
        run: () => openInvoice(i.id),
      })),
    ],
    [debtors, invoices, navigate, openDebtorAccounts, openInvoice],
  );

  const newInvoice = (
    <Btn
      variant="primary"
      onClick={() => {
        setView("cuentas");
        setCreating("cuentas");
      }}
    >
      Nueva cuenta
    </Btn>
  );
  const actions: Record<View, ReactNode> = {
    panel: newInvoice,
    cuentas: (
      <>
        <div className="hidden sm:block">
          <Btn onClick={() => setImporting(true)}>Importar</Btn>
        </div>
        {newInvoice}
      </>
    ),
    clientes: (
      <Btn variant="primary" onClick={() => setCreating("clientes")}>
        Nuevo cliente
      </Btn>
    ),
    recordatorios: null,
    reportes: null,
  };

  return (
    <>
      <AppShell
        appName="Cartera"
        tagline={businessName}
        theme={productThemes.cartera}
        logo={<CarteraLogo />}
        nav={VIEWS.map((id) => ({ id, label: TITLES[id], badge: id === "recordatorios" ? readyCount : undefined }))}
        view={view}
        onNavigate={navigate}
        title={TITLES[view]}
        actions={actions[view]}
        commands={commands}
        embedded={embedded}
        sidebarFooter={<p className="text-[12px] text-text-subtle">Datos ficticios guardados solo en este navegador. Los recordatorios se simulan.</p>}
      >
        {view === "panel" && <Dashboard store={store} onOpenInvoice={openInvoice} onOpenDebtor={openDebtorAccounts} onGo={navigate} />}
        {view === "cuentas" && (
          <Accounts
            store={store}
            selectedId={invoiceId}
            onSelect={setInvoiceId}
            debtorFilter={debtorFilter}
            onDebtorFilterChange={setDebtorFilter}
            notify={notify}
            creating={creating === "cuentas"}
            onCreatingChange={(open) => setCreating(open ? "cuentas" : null)}
            importing={importing}
            onImportingChange={setImporting}
          />
        )}
        {view === "clientes" && <Debtors store={store} notify={notify} onViewAccounts={openDebtorAccounts} creating={creating === "clientes"} onCreatingChange={(open) => setCreating(open ? "clientes" : null)} />}
        {view === "recordatorios" && <Reminders store={store} notify={notify} />}
        {view === "reportes" && (
          <Reports
            store={store}
            onImport={() => {
              setImporting(true);
              navigate("cuentas");
            }}
          />
        )}
      </AppShell>
      {toast}
    </>
  );
}
