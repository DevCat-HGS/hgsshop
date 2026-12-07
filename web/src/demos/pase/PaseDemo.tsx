import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell, type DemoAppProps } from "@/demos/kit/AppShell";
import type { Command } from "@/demos/kit/CommandPalette";
import { formatMoney } from "@/demos/kit/format";
import { productThemes } from "@/demos/kit/themes";
import { Btn, Dialog } from "@/demos/kit/ui";
import { useToast } from "@/demos/kit/useToast";
import { useView } from "@/demos/kit/useView";
import { CheckIn } from "./CheckIn";
import { buildNotices, planSummary, statusLabel, type Payment } from "./data";
import { Dashboard } from "./Dashboard";
import { PaseLogo } from "./Logo";
import { Members } from "./Members";
import { Notices } from "./Notices";
import { PaymentDialog, Payments } from "./Payments";
import { Plans } from "./Plans";
import { Receipt } from "./Receipt";
import { Reports } from "./Reports";
import { usePaseStore } from "./store";

const VIEWS = ["panel", "socios", "asistencia", "pagos", "planes", "avisos", "reportes"] as const;
type View = (typeof VIEWS)[number];

const TITLES: Record<View, string> = {
  panel: "Panel",
  socios: "Socios",
  asistencia: "Asistencia",
  pagos: "Pagos",
  planes: "Planes",
  avisos: "Avisos",
  reportes: "Reportes",
};

/**
 * Pase: membresías, pagos y asistencia de un club ficticio. Todo vive en el navegador (kit de demos); los avisos
 * de vencimiento se simulan y no sale ningún mensaje.
 */
export function PaseDemo({ embedded }: DemoAppProps) {
  const store = usePaseStore();
  const [view, setView] = useView(VIEWS, "panel", embedded);
  const { notify, toast } = useToast();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [form, setForm] = useState<{ mode: "new" } | { mode: "edit"; id: string } | null>(null);
  const [importing, setImporting] = useState(false);
  const [creatingPlan, setCreatingPlan] = useState(false);
  const [paying, setPaying] = useState<{ memberId: string | null } | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);

  const { members, plans, payments, club, today, notices, sent } = store;
  const pendingNotices = buildNotices(members, notices, today).filter((n) => !sent.includes(n.key)).length;

  const clubName = club.name;
  useEffect(() => {
    if (embedded) return;
    let active = true;
    queueMicrotask(() => {
      if (active) document.title = `${clubName} · Pase`;
    });
    return () => {
      active = false;
    };
  }, [embedded, clubName]);

  const navigate = useCallback(
    (next: View) => {
      if (next === "socios") setMemberId(null);
      setView(next);
    },
    [setView],
  );

  const openMember = useCallback(
    (id: string) => {
      setMemberId(id);
      setView("socios");
    },
    [setView],
  );

  const commands = useMemo<Command[]>(
    () => [
      ...VIEWS.map((id) => ({ id: `vista-${id}`, label: TITLES[id], group: "Pantallas", run: () => navigate(id) })),
      ...members.map((m) => ({
        id: `socio-${m.id}`,
        label: m.name,
        hint: `${m.code} · ${statusLabel(m, today)}`,
        keywords: `${m.document} ${m.phone} ${m.email}`,
        group: "Socios",
        run: () => openMember(m.id),
      })),
      ...plans.map((p) => ({ id: `plan-${p.id}`, label: p.name, hint: `${planSummary(p)} · ${formatMoney(p.price)}`, group: "Planes", run: () => navigate("planes") })),
      ...payments.slice(0, 60).map((p) => ({
        id: `pago-${p.id}`,
        label: `Comprobante P-${String(p.number).padStart(4, "0")}`,
        hint: p.memberName,
        group: "Pagos",
        run: () => setReceipt(p),
      })),
    ],
    [members, plans, payments, today, navigate, openMember],
  );

  const payBtn = (
    <Btn variant="primary" onClick={() => setPaying({ memberId: null })}>
      Registrar pago
    </Btn>
  );
  const actions: Record<View, ReactNode> = {
    panel: payBtn,
    socios: (
      <Btn variant="primary" onClick={() => setForm({ mode: "new" })}>
        Nuevo socio
      </Btn>
    ),
    asistencia: null,
    pagos: payBtn,
    planes: (
      <Btn variant="primary" onClick={() => setCreatingPlan(true)}>
        Nuevo plan
      </Btn>
    ),
    avisos: null,
    reportes: null,
  };

  const receiptMember = receipt ? members.find((m) => m.id === receipt.memberId) : undefined;

  return (
    <>
      <AppShell
        appName="Pase"
        tagline={clubName}
        theme={productThemes.pase}
        logo={<PaseLogo />}
        nav={VIEWS.map((id) => ({ id, label: TITLES[id], badge: id === "avisos" ? pendingNotices : undefined }))}
        view={view}
        onNavigate={navigate}
        title={TITLES[view]}
        actions={actions[view]}
        commands={commands}
        embedded={embedded}
        sidebarFooter={<p className="text-[12px] text-text-subtle">Datos ficticios guardados solo en este navegador. Los avisos se simulan.</p>}
      >
        {view === "panel" && <Dashboard store={store} onOpenMember={openMember} onPay={(id) => setPaying({ memberId: id })} onGo={navigate} />}
        {view === "socios" && (
          <Members
            store={store}
            selectedId={memberId}
            onSelect={setMemberId}
            notify={notify}
            onPay={(id) => setPaying({ memberId: id })}
            onReceipt={setReceipt}
            form={form}
            onForm={setForm}
            importing={importing}
            onImportingChange={setImporting}
          />
        )}
        {view === "asistencia" && <CheckIn store={store} notify={notify} onPay={(id) => setPaying({ memberId: id })} onOpenMember={openMember} />}
        {view === "pagos" && <Payments store={store} onReceipt={setReceipt} onPay={() => setPaying({ memberId: null })} />}
        {view === "planes" && <Plans store={store} notify={notify} creating={creatingPlan} onCreatingChange={setCreatingPlan} />}
        {view === "avisos" && <Notices store={store} notify={notify} />}
        {view === "reportes" && <Reports store={store} notify={notify} />}
      </AppShell>
      <PaymentDialog store={store} memberId={paying?.memberId ?? null} open={paying !== null} onClose={() => setPaying(null)} onPaid={setReceipt} notify={notify} />
      <Dialog open={receipt !== null} onClose={() => setReceipt(null)} title="Comprobante de pago">
        {receipt && <Receipt payment={receipt} member={receiptMember} club={club} />}
      </Dialog>
      {toast}
    </>
  );
}
