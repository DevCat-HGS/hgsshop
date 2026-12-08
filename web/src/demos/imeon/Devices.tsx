import { useState } from "react";
import { ImportDialog, type ImportField } from "@/demos/kit/ImportDialog";
import { formatDateTime, formatMoney, matches } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Panel, SearchField, Stat, Table, inputClass, Field } from "@/demos/kit/ui";
import { invalid } from "./a11y";
import { exportDevices } from "./exports";
import { ConditionPill, FieldError, Imei, Note, SelectField, StatusPill, TextField, FormActions } from "./parts";
import {
  applyDeviceEdit,
  applyImport,
  BRANCHES,
  buildDevice,
  can,
  deviceLabel,
  EMPTY_DRAFT,
  HISTORY_LABEL,
  IMEI_DISCLAIMER,
  MODELS,
  STATUS_LABEL,
  STORAGES,
  validateDevice,
  validateDeviceEdit,
  validateImportRow,
  verifyImei,
  warrantyDaysLeft,
  warrantyStatus,
  WARRANTY_LABEL,
  formatDay,
  type Device,
  type DeviceDraft,
  type DeviceEdit,
  type DeviceStatus,
  type ImportValues,
} from "./data";
import type { ImeonStore } from "./store";

interface Props {
  store: ImeonStore;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  notify: (msg: string) => void;
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
  importing: boolean;
  onImportingChange: (open: boolean) => void;
  onSell: (deviceId: string) => void;
}

const STATUS_FILTERS: { value: "all" | DeviceStatus; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "en_stock", label: STATUS_LABEL.en_stock },
  { value: "vendido", label: STATUS_LABEL.vendido },
  { value: "en_servicio", label: STATUS_LABEL.en_servicio },
  { value: "garantia", label: STATUS_LABEL.garantia },
];

export function Devices({ store, selectedId, onSelect, notify, creating, onCreatingChange, importing, onImportingChange, onSell }: Props) {
  const { devices, currentUser } = store;
  const role = currentUser.role;
  const seesCost = can(role, "ver_costos");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | DeviceStatus>("all");
  const [condition, setCondition] = useState("all");
  const [branch, setBranch] = useState("all");

  const selected = devices.find((d) => d.id === selectedId);

  const dialogs = (
    <>
      <DeviceForm
        open={creating}
        store={store}
        onClose={() => onCreatingChange(false)}
        onSaved={(device) => {
          notify(`Equipo ${device.code} guardado`);
          onSelect(device.id);
        }}
      />
      <DeviceImport store={store} open={importing} onClose={() => onImportingChange(false)} notify={notify} />
    </>
  );

  if (selected) {
    return (
      <>
        <DeviceDetail device={selected} store={store} onBack={() => onSelect(null)} notify={notify} onSell={onSell} />
        {dialogs}
      </>
    );
  }

  const visible = devices
    .filter((d) => (status === "all" || d.status === status) && (condition === "all" || d.condition === condition) && (branch === "all" || d.branch === branch))
    .filter((d) => !query || matches(`${d.imei} ${d.code} ${d.serial} ${d.model} ${d.color} ${d.storage}`, query))
    .sort((a, b) => a.code.localeCompare(b.code));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField value={query} onChange={setQuery} label="Buscar equipos" placeholder="IMEI, código, serie o modelo…" />
        <Field label="Estado" className="w-full sm:w-40">
          {(id) => (
            <select id={id} className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as "all" | DeviceStatus)}>
              {STATUS_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Condición" className="w-full sm:w-36">
          {(id) => (
            <select id={id} className={inputClass} value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="all">Todas</option>
              <option value="nuevo">Nuevo</option>
              <option value="usado">Usado</option>
            </select>
          )}
        </Field>
        <Field label="Sucursal" className="w-full sm:w-40">
          {(id) => (
            <select id={id} className={inputClass} value={branch} onChange={(e) => setBranch(e.target.value)}>
              <option value="all">Todas</option>
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}
        </Field>
        <p className="text-[13px] text-text-muted sm:ml-auto" aria-live="polite">
          {visible.length} de {devices.length} equipos
        </p>
        <Btn size="sm" onClick={() => exportDevices(visible, seesCost)} disabled={visible.length === 0} aria-label="Exportar equipos a CSV">
          Exportar CSV
        </Btn>
        {can(role, "importar") && (
          <Btn size="sm" onClick={() => onImportingChange(true)} aria-label="Importar equipos desde CSV">
            Importar CSV
          </Btn>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg">
          {devices.length ? (
            <Empty>Ningún equipo coincide con los filtros.</Empty>
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
              <p className="text-sm text-text-muted">Todavía no hay equipos. Regístralos uno a uno con su IMEI o tráelos desde tu Excel.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Btn variant="primary" onClick={() => onCreatingChange(true)}>
                  Nuevo equipo
                </Btn>
                {can(role, "importar") && <Btn onClick={() => onImportingChange(true)}>Importar</Btn>}
              </div>
            </div>
          )}
        </div>
      ) : (
        <Table label="Inventario de equipos" minWidth={seesCost ? "62rem" : "56rem"} head={["IMEI", "Modelo", "Condición", "Batería", "Precio", ...(seesCost ? ["Costo"] : []), "Estado", "Sucursal"]}>
          {visible.map((d) => (
            <tr key={d.id}>
              <th scope="row" className="font-normal whitespace-nowrap">
                <button type="button" onClick={() => onSelect(d.id)} aria-label={`Ver equipo ${d.imei}`} className="rounded-sm font-semibold text-brand-ink underline-offset-2 hover:underline">
                  <Imei value={d.imei} />
                </button>
              </th>
              <td className="max-w-64">
                <span className="block truncate font-semibold text-text">
                  {d.model} {d.storage}
                </span>
                <span className="block truncate text-[12px] text-text-muted">
                  {d.color} · {d.code} · serie {d.serial}
                </span>
              </td>
              <td>
                <ConditionPill condition={d.condition} />
              </td>
              <td className="whitespace-nowrap tabular-nums">{d.battery} %</td>
              <td className="font-semibold whitespace-nowrap tabular-nums">{formatMoney(d.price)}</td>
              {seesCost && <td className="whitespace-nowrap tabular-nums text-text-muted">{d.cost ? formatMoney(d.cost) : "Sin costo"}</td>}
              <td>
                <StatusPill status={d.status} />
              </td>
              <td className="whitespace-nowrap">{d.branch}</td>
            </tr>
          ))}
        </Table>
      )}
      {dialogs}
    </div>
  );
}

/* ───────────────────────────── Detalle ───────────────────────────── */

function DeviceDetail({ device, store, onBack, notify, onSell }: { device: Device; store: ImeonStore; onBack: () => void; notify: (msg: string) => void; onSell: (id: string) => void }) {
  const { currentUser, warranties, today } = store;
  const role = currentUser.role;
  const [editing, setEditing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const warranty = warranties.filter((w) => w.deviceId === device.id).sort((a, b) => b.start.localeCompare(a.start))[0];
  const history = [...device.history].sort((a, b) => b.at - a.at);
  const margin = device.cost ? device.price - device.cost : null;

  function update(next: Device) {
    store.setDevices((list) => list.map((d) => (d.id === next.id ? next : d)));
  }

  return (
    <section aria-label={`Equipo ${device.imei}`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Btn size="sm" variant="ghost" onClick={onBack}>
          ← Volver a los equipos
        </Btn>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl text-text">{deviceLabel(device)}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-text-muted">
            <Imei value={device.imei} />
            <span aria-hidden="true">·</span>
            <span>{device.code}</span>
            <span aria-hidden="true">·</span>
            <span>Serie {device.serial}</span>
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-2">
            <StatusPill status={device.status} />
            <ConditionPill condition={device.condition} />
            <span className="text-[13px] text-text-muted">{device.branch}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {device.status === "en_stock" && (
            <Btn variant="primary" onClick={() => onSell(device.id)}>
              Vender
            </Btn>
          )}
          <Btn onClick={() => setEditing(true)}>Editar</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Precio de venta" value={formatMoney(device.price)} />
        <Stat label="Batería" value={`${device.battery} %`} detail={device.condition === "nuevo" ? "Equipo nuevo" : "Salud medida al recibirlo"} />
        {can(role, "ver_costos") ? (
          <>
            <Stat label="Costo de compra" value={device.cost ? formatMoney(device.cost) : "Sin costo"} />
            <Stat label="Margen" value={margin === null ? "—" : formatMoney(margin)} tone={margin !== null && margin > 0 ? "success" : undefined} detail="Precio menos costo" />
          </>
        ) : (
          <div className="col-span-2">
            <Stat label="Costos y márgenes" value="Solo propietario" detail="Tu rol de vendedor no los ve." />
          </div>
        )}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Panel title="Verificación de IMEI">
            {device.imeiCheck ? (
              <p className="text-sm text-text">
                Verificado por <strong className="font-semibold">{device.imeiCheck.by}</strong> el {formatDateTime(device.imeiCheck.at)}.
                {device.imeiCheck.note && <span className="text-text-muted"> Nota: {device.imeiCheck.note}.</span>}
              </p>
            ) : (
              <p className="text-sm text-text-muted">Todavía nadie ha registrado la verificación de este IMEI.</p>
            )}
            <div className="mt-3">
              <Note>{IMEI_DISCLAIMER}</Note>
            </div>
            <div className="mt-3">
              <Btn onClick={() => setVerifying(true)}>{device.imeiCheck ? "Registrar otra verificación" : "Registrar verificación"}</Btn>
            </div>
          </Panel>

          <Panel title="Garantía">
            {warranty ? (
              <p className="text-sm text-text">
                <strong className="font-semibold">{WARRANTY_LABEL[warrantyStatus(warranty, today)]}</strong>: {warranty.days} días desde la venta V-{String(warranty.saleNumber).padStart(4, "0")}, hasta el {formatDay(warranty.end)}
                {warrantyDaysLeft(warranty, today) >= 0 ? ` (quedan ${warrantyDaysLeft(warranty, today)} días).` : "."}
              </p>
            ) : (
              <p className="text-sm text-text-muted">Sin garantía: el equipo no se ha vendido. Se crea sola al vender.</p>
            )}
          </Panel>
        </div>

        <Panel title="Historial del equipo">
          <p className="mb-3 text-[12px] text-text-subtle">El historial solo crece: no se edita ni se borra.</p>
          <ol className="flex flex-col divide-y divide-border" aria-label="Historial de movimientos">
            {history.map((h) => (
              <li key={h.id} className="py-2 text-sm">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[12px] text-text-muted">
                  <span className="font-semibold">{HISTORY_LABEL[h.kind]}</span>
                  <span>
                    {formatDateTime(h.at)} · {h.by}
                  </span>
                </p>
                <p className="text-text">{h.text}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <EditDialog
        open={editing}
        device={device}
        role={role}
        onClose={() => setEditing(false)}
        onSave={(edit) => {
          const next = applyDeviceEdit(device, edit, currentUser, Date.now(), formatMoney);
          update(next);
          notify(next === device ? "No había cambios" : "Equipo actualizado");
        }}
      />
      <VerifyDialog
        open={verifying}
        onClose={() => setVerifying(false)}
        userName={currentUser.name}
        onSave={(note) => {
          update(verifyImei(device, currentUser, Date.now(), note));
          notify("Verificación registrada");
        }}
      />
    </section>
  );
}

function VerifyDialog({ open, onClose, userName, onSave }: { open: boolean; onClose: () => void; userName: string; onSave: (note: string) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Registrar verificación de IMEI">
      {open && <VerifyFields onClose={onClose} userName={userName} onSave={onSave} />}
    </Dialog>
  );
}

function VerifyFields({ onClose, userName, onSave }: { onClose: () => void; userName: string; onSave: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <form
      noValidate
      aria-label="Registrar verificación de IMEI"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(note);
        onClose();
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-text">
        Quedará registrado que la hizo <strong className="font-semibold">{userName}</strong>, con la fecha y la hora de ahora.
      </p>
      <Note>{IMEI_DISCLAIMER}</Note>
      <TextField label="Nota (opcional)" value={note} onChange={setNote} maxLength={120} placeholder="Ej. Coincide con la caja" />
      <FormActions onCancel={onClose} submit="Registrar verificación" />
    </form>
  );
}

function EditDialog({ open, device, role, onClose, onSave }: { open: boolean; device: Device; role: "propietario" | "vendedor"; onClose: () => void; onSave: (edit: DeviceEdit) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Editar equipo">
      {open && <EditFields device={device} role={role} onClose={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function EditFields({ device, role, onClose, onSave }: { device: Device; role: "propietario" | "vendedor"; onClose: () => void; onSave: (edit: DeviceEdit) => void }) {
  const [edit, setEdit] = useState<DeviceEdit>({ price: String(device.price), battery: String(device.battery), branch: device.branch });
  const [errors, setErrors] = useState<ReturnType<typeof validateDeviceEdit>>({});
  const canPrice = can(role, "cambiar_precios");
  return (
    <form
      noValidate
      aria-label="Editar equipo"
      onSubmit={(e) => {
        e.preventDefault();
        const found = validateDeviceEdit(device, edit, role);
        setErrors(found);
        if (Object.keys(found).length) return;
        onSave(edit);
        onClose();
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-text-muted">Cada cambio queda en el historial del equipo, con quién lo hizo y cuándo.</p>
      <TextField
        label="Precio de venta (COP)"
        value={edit.price}
        onChange={(v) => setEdit((s) => ({ ...s, price: v }))}
        error={errors.price}
        inputMode="numeric"
        disabled={!canPrice}
        hint={canPrice ? undefined : "Solo el propietario cambia el precio."}
      />
      {device.condition === "usado" && <TextField label="Batería (%)" value={edit.battery} onChange={(v) => setEdit((s) => ({ ...s, battery: v }))} error={errors.battery} inputMode="numeric" />}
      <SelectField label="Sucursal" value={edit.branch} onChange={(v) => setEdit((s) => ({ ...s, branch: v }))} error={errors.branch}>
        {BRANCHES.map((b) => (
          <option key={b} value={b}>
            {b}
          </option>
        ))}
      </SelectField>
      <FormActions onCancel={onClose} submit="Guardar cambios" />
    </form>
  );
}

/* ───────────────────────────── Nuevo equipo ───────────────────────────── */

function DeviceForm({ open, store, onClose, onSaved }: { open: boolean; store: ImeonStore; onClose: () => void; onSaved: (device: Device) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Nuevo equipo" wide>
      {open && <DeviceFields store={store} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  );
}

function DeviceFields({ store, onClose, onSaved }: { store: ImeonStore; onClose: () => void; onSaved: (device: Device) => void }) {
  const { devices, currentUser } = store;
  const seesCost = can(currentUser.role, "ver_costos");
  const [draft, setDraft] = useState<DeviceDraft>({ ...EMPTY_DRAFT });
  const [errors, setErrors] = useState<ReturnType<typeof validateDevice>>({});
  const set = (key: keyof DeviceDraft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  function save() {
    const found = validateDevice(draft, devices);
    setErrors(found);
    if (Object.keys(found).length) return;
    const device = buildDevice(draft, devices, currentUser, Date.now());
    store.setDevices((list) => [...list, device]);
    onSaved(device);
    onClose();
  }

  return (
    <form
      noValidate
      aria-label="Nuevo equipo"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField className="sm:col-span-2" label="IMEI (15 dígitos)" value={draft.imei} onChange={set("imei")} error={errors.imei} inputMode="numeric" placeholder="Ej. 490154203237518" hint="Se valida con el dígito de control (Luhn) y no se puede repetir." maxLength={24} />
        <TextField label="Serie" value={draft.serial} onChange={set("serial")} error={errors.serial} placeholder="Ej. F2LXK3N9QD" maxLength={20} />
        <Field label="Modelo">
          {(id) => (
            <>
              <input id={id} list={`${id}-modelos`} className={inputClass} value={draft.model} onChange={(e) => set("model")(e.target.value)} autoComplete="off" placeholder="Ej. iPhone 13" {...invalid(id, errors.model)} />
              <datalist id={`${id}-modelos`}>
                {MODELS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <FieldError id={id}>{errors.model}</FieldError>
            </>
          )}
        </Field>
        <SelectField label="Almacenamiento" value={draft.storage} onChange={set("storage")} error={errors.storage}>
          {STORAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectField>
        <TextField label="Color" value={draft.color} onChange={set("color")} error={errors.color} placeholder="Ej. Azul" maxLength={30} />
        <SelectField label="Condición" value={draft.condition} onChange={set("condition")} error={errors.condition}>
          <option value="usado">Usado</option>
          <option value="nuevo">Nuevo</option>
        </SelectField>
        {draft.condition === "usado" ? (
          <TextField label="Batería (%)" value={draft.battery} onChange={set("battery")} error={errors.battery} inputMode="numeric" placeholder="Ej. 88" />
        ) : (
          <p className="self-end pb-2 text-[13px] text-text-muted">Un equipo nuevo entra con la batería al 100 %.</p>
        )}
        <TextField label="Precio de venta (COP)" value={draft.price} onChange={set("price")} error={errors.price} inputMode="numeric" placeholder="Ej. 2.190.000" />
        {seesCost ? (
          <TextField label="Costo de compra (COP)" value={draft.cost} onChange={set("cost")} error={errors.cost} inputMode="numeric" placeholder="Opcional" hint="Solo lo ve el propietario." />
        ) : (
          <p className="self-end pb-2 text-[13px] text-text-muted">El costo lo registra el propietario.</p>
        )}
        <SelectField label="Sucursal" value={draft.branch} onChange={set("branch")} error={errors.branch}>
          {BRANCHES.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </SelectField>
      </div>
      <FormActions onCancel={onClose} submit="Guardar equipo" />
    </form>
  );
}

/* ───────────────────────────── Importar CSV ───────────────────────────── */

const IMPORT_FIELDS: ImportField<ImportValues>[] = [
  { key: "imei", label: "IMEI", required: true, example: "490154203237518" },
  { key: "serie", label: "Serie", required: true, aliases: ["serial"], example: "F2LXK3N9QD" },
  { key: "modelo", label: "Modelo", required: true, example: "iPhone 13" },
  { key: "almacenamiento", label: "Almacenamiento", required: true, aliases: ["capacidad", "memoria"], example: "128 GB" },
  { key: "color", label: "Color", required: true, example: "Azul" },
  { key: "condicion", label: "Condición", required: true, aliases: ["estado del equipo"], example: "Usado" },
  { key: "bateria", label: "Batería (%)", aliases: ["salud de bateria"], example: "88" },
  { key: "costo", label: "Costo (COP)", aliases: ["costo de compra"], example: "1.850.000" },
  { key: "precio", label: "Precio (COP)", required: true, aliases: ["precio venta", "valor"], example: "2.290.000" },
  { key: "sucursal", label: "Sucursal", required: true, example: "El Poblado" },
];

function DeviceImport({ store, open, onClose, notify }: { store: ImeonStore; open: boolean; onClose: () => void; notify: (msg: string) => void }) {
  const { devices, currentUser } = store;
  return (
    <ImportDialog<DeviceDraft>
      open={open}
      onClose={onClose}
      title="Importar equipos"
      entityPlural="equipos"
      templateName="imeon-plantilla-equipos"
      fields={IMPORT_FIELDS as unknown as ImportField<Record<string, string>>[]}
      validate={(values) => validateImportRow(values as ImportValues, devices)}
      onImport={(records) => {
        const result = applyImport(records, devices, currentUser, Date.now());
        store.setDevices(result.devices);
        notify(`${result.imported} ${result.imported === 1 ? "equipo importado" : "equipos importados"}${result.skipped ? `; ${result.skipped} omitidos por IMEI repetido` : ""}`);
      }}
    />
  );
}
