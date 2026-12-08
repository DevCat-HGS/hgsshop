import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell, type DemoAppProps } from "@/demos/kit/AppShell";
import type { Command } from "@/demos/kit/CommandPalette";
import { formatMoney } from "@/demos/kit/format";
import { productThemes } from "@/demos/kit/themes";
import { Btn, Field, inputClass } from "@/demos/kit/ui";
import { useToast } from "@/demos/kit/useToast";
import { useView } from "@/demos/kit/useView";
import { Cash } from "./Cash";
import { Dashboard } from "./Dashboard";
import { Devices } from "./Devices";
import { ImeonLogo } from "./Logo";
import { Pos } from "./Pos";
import { Sales } from "./Sales";
import { Service } from "./Service";
import { Users } from "./Users";
import { Warranties } from "./Warranties";
import { BUSINESS, orderCode, ROLE_LABEL, saleCode, STATUS_LABEL, isOpenOrder } from "./data";
import { useImeonStore } from "./store";

const VIEWS = ["panel", "equipos", "venta", "ventas", "garantias", "servicio", "caja", "usuarios"] as const;
type View = (typeof VIEWS)[number];

const TITLES: Record<View, string> = {
  panel: "Panel",
  equipos: "Equipos",
  venta: "Punto de venta",
  ventas: "Ventas",
  garantias: "Garantías",
  servicio: "Servicio técnico",
  caja: "Caja",
  usuarios: "Usuarios",
};

/**
 * Imeon: maqueta ilustrativa del inventario por IMEI y punto de venta para una tienda de iPhone ficticia en Medellín.
 * Todo vive en el navegador (kit de demos) con datos inventados; el producto real, con su prueba gratuita de 7 días,
 * está en imeon.shop. La verificación de IMEI solo registra quién y cuándo: no consulta fuentes oficiales.
 */
export function ImeonDemo({ embedded }: DemoAppProps) {
  const store = useImeonStore();
  const [view, setView] = useView(VIEWS, "panel", embedded);
  const { notify, toast } = useToast();
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [saleId, setSaleId] = useState<string | null>(null);
  const [sellPreset, setSellPreset] = useState<string | null>(null);
  const [creating, setCreating] = useState<"equipos" | "servicio" | null>(null);
  const [importing, setImporting] = useState(false);

  // Pestaña del navegador con el nombre de la tienda y del producto. Se aplica después del título genérico que
  // pone la página de la demo al montar (sus efectos corren después de los de la app).
  useEffect(() => {
    if (embedded) return;
    let active = true;
    queueMicrotask(() => {
      if (active) document.title = `${BUSINESS} · Imeon (maqueta)`;
    });
    return () => {
      active = false;
    };
  }, [embedded]);

  const navigate = useCallback(
    (next: View) => {
      if (next === "equipos") setDeviceId(null);
      if (next === "ventas") setSaleId(null);
      setSellPreset(null);
      setView(next);
    },
    [setView],
  );

  const openDevice = useCallback(
    (id: string) => {
      setDeviceId(id);
      setView("equipos");
    },
    [setView],
  );

  const openSale = useCallback(
    (id: string) => {
      setSaleId(id);
      setView("ventas");
    },
    [setView],
  );

  const sell = useCallback(
    (id: string) => {
      setSellPreset(id);
      setView("venta");
    },
    [setView],
  );

  const { devices, sales, orders, currentUser, users } = store;
  const openOrders = useMemo(() => orders.filter(isOpenOrder).length, [orders]);

  const commands = useMemo<Command[]>(
    () => [
      ...VIEWS.map((id) => ({ id: `vista-${id}`, label: TITLES[id], group: "Pantallas", run: () => navigate(id) })),
      ...devices.map((d) => ({
        id: `equipo-${d.id}`,
        label: `${d.model} ${d.storage} · ${d.color}`,
        hint: `${d.imei} · ${STATUS_LABEL[d.status]}`,
        keywords: `${d.imei} ${d.code} ${d.serial}`,
        group: "Equipos",
        run: () => openDevice(d.id),
      })),
      ...sales.map((s) => ({
        id: `venta-${s.id}`,
        label: `${saleCode(s.number)} · ${s.customer}`,
        hint: `${s.lines.map((l) => l.description).join(", ")} · ${formatMoney(s.total)}`,
        keywords: s.lines.map((l) => l.imei).join(" "),
        group: "Ventas",
        run: () => openSale(s.id),
      })),
      ...orders.map((o) => ({
        id: `orden-${o.id}`,
        label: `${orderCode(o.number)} · ${o.model}`,
        hint: `${o.customer} · ${o.issue}`,
        keywords: o.imei,
        group: "Órdenes de servicio",
        run: () => navigate("servicio"),
      })),
    ],
    [devices, sales, orders, navigate, openDevice, openSale],
  );

  const actions: Record<View, ReactNode> = {
    panel: (
      <Btn variant="primary" onClick={() => navigate("venta")}>
        Vender
      </Btn>
    ),
    equipos: (
      <Btn
          variant="primary"
          onClick={() => {
            setDeviceId(null);
            setCreating("equipos");
          }}
        >
          Nuevo equipo
        </Btn>
    ),
    venta: null,
    ventas: null,
    garantias: null,
    servicio: (
      <Btn variant="primary" onClick={() => setCreating("servicio")}>
        Nueva orden
      </Btn>
    ),
    caja: null,
    usuarios: null,
  };

  const footer = (
    <div className="flex flex-col gap-3">
      <Field label="Usar la demo como" hint={`Rol: ${ROLE_LABEL[currentUser.role]}`}>
        {(id) => (
          <select
            id={id}
            className={inputClass}
            value={currentUser.id}
            onChange={(e) => {
              const user = users.find((u) => u.id === e.target.value);
              store.setUserId(e.target.value);
              if (user) notify(`Ahora usas la demo como ${user.name} (${ROLE_LABEL[user.role]})`);
            }}
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name.split(" ")[0]} ({ROLE_LABEL[u.role].toLowerCase()})
              </option>
            ))}
          </select>
        )}
      </Field>
      <p className="text-[12px] text-text-subtle">
        Maqueta ilustrativa con datos ficticios, guardados solo en este navegador. El producto real está en{" "}
        <a href="https://imeon.shop" target="_blank" rel="noopener noreferrer" className="underline hover:text-text-muted">
          imeon.shop
        </a>
        .
      </p>
    </div>
  );

  return (
    <>
      <AppShell
        appName="Imeon"
        tagline={BUSINESS}
        theme={productThemes.imeon}
        logo={<ImeonLogo />}
        nav={VIEWS.map((id) => ({ id, label: TITLES[id], badge: id === "servicio" ? openOrders : undefined }))}
        view={view}
        onNavigate={navigate}
        title={TITLES[view]}
        actions={actions[view]}
        commands={commands}
        embedded={embedded}
        sidebarFooter={footer}
      >
        {view === "panel" && <Dashboard store={store} onOpenDevice={openDevice} onGo={navigate} />}
        {view === "equipos" && (
          <Devices
            store={store}
            selectedId={deviceId}
            onSelect={setDeviceId}
            notify={notify}
            creating={creating === "equipos"}
            onCreatingChange={(open) => setCreating(open ? "equipos" : null)}
            importing={importing}
            onImportingChange={setImporting}
            onSell={sell}
          />
        )}
        {view === "venta" && <Pos store={store} notify={notify} presetDeviceId={sellPreset} onOpenSale={openSale} />}
        {view === "ventas" && <Sales store={store} selectedId={saleId} onSelect={setSaleId} notify={notify} />}
        {view === "garantias" && <Warranties store={store} onOpenSale={openSale} />}
        {view === "servicio" && <Service store={store} notify={notify} creating={creating === "servicio"} onCreatingChange={(open) => setCreating(open ? "servicio" : null)} />}
        {view === "caja" && <Cash store={store} notify={notify} />}
        {view === "usuarios" && <Users store={store} />}
      </AppShell>
      {toast}
    </>
  );
}
