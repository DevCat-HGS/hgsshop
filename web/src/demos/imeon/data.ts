import { parseNumber } from "@/demos/kit/csvImport";
import { matches } from "@/demos/kit/format";
import { isBlankStart, uid } from "@/demos/kit/storage";
import type { Tone } from "@/demos/kit/ui";

/**
 * Tipos, semilla y reglas de negocio de la demo de Imeon (sin componentes). Todo en funciones puras y sin red:
 * - Los valores son pesos COP enteros (sin decimales, así que no hay errores de redondeo).
 * - Las fechas de vigencia (garantías, créditos, cierres) son días calendario "AAAA-MM-DD"; los movimientos
 *   (historial, pagos) llevan su instante exacto en milisegundos.
 * Es una maqueta ilustrativa con datos ficticios: el producto real está en imeon.shop.
 */

export const SLUG = "imeon";
/** Nombre ficticio de la tienda de la demo. */
export const BUSINESS = "TecnoManzana Medellín";
/** Código de tienda con el que entran los empleados (en el producto real no necesitan correo). */
export const STORE_CODE = "TMM-01";
export const BRANCHES = ["El Poblado", "Laureles"] as const;
export const STORAGES = ["64 GB", "128 GB", "256 GB", "512 GB", "1 TB"] as const;
export const MODELS = [
  "iPhone 11",
  "iPhone 12",
  "iPhone 13",
  "iPhone 13 Pro",
  "iPhone 14",
  "iPhone 14 Pro",
  "iPhone 15",
  "iPhone 15 Pro Max",
  "iPhone 16",
  "iPhone SE (2022)",
];
export const MAX_AMOUNT = 99_999_999;
/** Base de caja con la que abre el mostrador cada día. */
export const CASH_BASE = 200_000;
/** Una garantía que vence en este número de días o menos se considera "por vencer". */
export const WARRANTY_SOON_DAYS = 15;
export const CREDIT_TERMS = [15, 30, 60, 90] as const;

/** Día calendario, "AAAA-MM-DD". */
export type Day = string;
export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/* ───────────────────────────── Fechas ───────────────────────────── */

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function dayNumber(day: Day): number | null {
  const m = DAY_RE.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return ms / DAY_MS;
}

export function addDays(day: Day, days: number): Day {
  const n = dayNumber(day);
  if (n === null) throw new Error(`Fecha inválida: ${day}`);
  const d = new Date((n + days) * DAY_MS);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Días que hay de `from` a `to` (negativo si `to` es anterior). */
export function daysBetween(from: Day, to: Day): number {
  const a = dayNumber(from);
  const b = dayNumber(to);
  if (a === null || b === null) throw new Error("Fecha inválida");
  return b - a;
}

/** Día calendario local de un instante (el "hoy" de quien usa la demo). */
export function toDay(ms: number): Day {
  const d = new Date(ms);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const dayFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayShortFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

export function formatDay(day: Day, withYear = true): string {
  const n = dayNumber(day);
  if (n === null) return day;
  return (withYear ? dayFormat : dayShortFormat).format(new Date(n * DAY_MS));
}

/** Plazo en texto: "vence hoy", "vence en 3 días", "venció hace 5 días". */
export function duePhrase(daysToDue: number): string {
  if (daysToDue === 0) return "vence hoy";
  if (daysToDue === 1) return "vence mañana";
  if (daysToDue > 1) return `vence en ${daysToDue} días`;
  if (daysToDue === -1) return "venció ayer";
  return `venció hace ${-daysToDue} días`;
}

export function parseAmount(text: string): number | null {
  const value = parseNumber(text);
  if (value === null || !Number.isInteger(value)) return null;
  return value;
}

/* ───────────────────────── Usuarios y permisos ───────────────────────── */

export type Role = "propietario" | "vendedor";

export const ROLE_LABEL: Record<Role, string> = { propietario: "Propietario", vendedor: "Vendedor" };

export interface User {
  id: string;
  name: string;
  /** Nombre de usuario con el que entra con el código de tienda; no lleva correo. */
  username: string;
  role: Role;
}

export type Permission = "ver_costos" | "cambiar_precios" | "importar" | "cerrar_caja" | "registrar_equipos" | "verificar_imei" | "vender" | "servicio" | "exportar";

export const PERMISSIONS: { id: Permission; label: string; roles: Role[] }[] = [
  { id: "ver_costos", label: "Ver costos y márgenes de los equipos", roles: ["propietario"] },
  { id: "cambiar_precios", label: "Cambiar el precio de venta", roles: ["propietario"] },
  { id: "importar", label: "Importar equipos desde un CSV", roles: ["propietario"] },
  { id: "cerrar_caja", label: "Cerrar la caja del día", roles: ["propietario"] },
  { id: "registrar_equipos", label: "Registrar equipos y su batería", roles: ["propietario", "vendedor"] },
  { id: "verificar_imei", label: "Registrar la verificación de un IMEI", roles: ["propietario", "vendedor"] },
  { id: "vender", label: "Vender, dar crédito y recibir abonos", roles: ["propietario", "vendedor"] },
  { id: "servicio", label: "Abrir y mover órdenes de servicio técnico", roles: ["propietario", "vendedor"] },
  { id: "exportar", label: "Exportar equipos a CSV (sin costos si es vendedor)", roles: ["propietario", "vendedor"] },
];

export function can(role: Role, permission: Permission): boolean {
  return PERMISSIONS.find((p) => p.id === permission)?.roles.includes(role) ?? false;
}

/* ───────────────────────── IMEI: formato y Luhn ───────────────────────── */

/** Deja solo los dígitos de un IMEI escrito con espacios, puntos o guiones. */
export function imeiDigits(text: string): string {
  return text.replace(/[\s.-]/g, "");
}

/** Algoritmo de Luhn: el IMEI termina en un dígito de control calculado con los anteriores. */
export function luhnValid(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Dígito de control que hay que añadir a `body` (los 14 primeros del IMEI) para que cumpla Luhn. */
export function luhnCheckDigit(body: string): string {
  let sum = 0;
  let double = true;
  for (let i = body.length - 1; i >= 0; i--) {
    let d = Number(body[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return String((10 - (sum % 10)) % 10);
}

/** Valida un IMEI: 15 dígitos, Luhn correcto y que no esté ya registrado (los duplicados se bloquean). */
export function validateImei(text: string, devices: Device[], editingId?: string): string | null {
  const raw = text.trim();
  if (!raw) return "Escribe el IMEI.";
  if (/[^\d\s.-]/.test(raw)) return "El IMEI solo lleva números (15 dígitos).";
  const digits = imeiDigits(raw);
  if (digits.length !== 15) return `El IMEI debe tener 15 dígitos y este tiene ${digits.length}.`;
  if (!luhnValid(digits)) return "El IMEI no es válido: su último dígito no cuadra con los anteriores. Revisa que no haya un número cambiado.";
  const duplicate = devices.find((d) => d.id !== editingId && d.imei === digits);
  if (duplicate) return `Ese IMEI ya está registrado (${duplicate.model}, ${duplicate.code}). No se permiten duplicados.`;
  return null;
}

/* ───────────────────────────── Equipos ───────────────────────────── */

export type Condition = "nuevo" | "usado";
export type DeviceStatus = "en_stock" | "vendido" | "en_servicio" | "garantia";

export const CONDITION_LABEL: Record<Condition, string> = { nuevo: "Nuevo", usado: "Usado" };
export const STATUS_LABEL: Record<DeviceStatus, string> = { en_stock: "En stock", vendido: "Vendido", en_servicio: "En servicio", garantia: "En garantía" };
export const STATUS_TONE: Record<DeviceStatus, Tone> = { en_stock: "success", vendido: "neutral", en_servicio: "warning", garantia: "brand" };

export type HistoryKind = "entrada" | "estado" | "venta" | "servicio" | "verificacion" | "cambio";

/** Una línea del historial de un equipo. Solo se agregan: nada se edita ni se borra. */
export interface HistoryEntry {
  id: string;
  at: number;
  by: string;
  kind: HistoryKind;
  text: string;
}

export const HISTORY_LABEL: Record<HistoryKind, string> = {
  entrada: "Entrada",
  estado: "Cambio de estado",
  venta: "Venta",
  servicio: "Servicio técnico",
  verificacion: "Verificación de IMEI",
  cambio: "Cambio de datos",
};

/** Verificación de IMEI: quién y cuándo. No consulta ninguna fuente oficial. */
export interface ImeiCheck {
  by: string;
  at: number;
  note: string;
}

export interface Device {
  id: string;
  /** Código interno para buscar o leer con el lector: EQ-0001. */
  code: string;
  imei: string;
  serial: string;
  model: string;
  storage: string;
  color: string;
  condition: Condition;
  /** Salud de la batería, en %. Un equipo nuevo está al 100. */
  battery: number;
  /** Costo de compra. 0 = sin registrar (solo lo ve el propietario). */
  cost: number;
  price: number;
  status: DeviceStatus;
  branch: string;
  history: HistoryEntry[];
  imeiCheck?: ImeiCheck;
}

export const IMEI_DISCLAIMER =
  "Esta verificación solo deja constancia de quién la hizo y cuándo. No consulta fuentes oficiales ni garantiza que el equipo esté libre de reportes o bloqueos.";

export function deviceCode(number: number): string {
  return `EQ-${String(number).padStart(4, "0")}`;
}

export function nextDeviceNumber(devices: Device[]): number {
  return devices.reduce((max, d) => Math.max(max, Number(d.code.replace(/\D/g, "")) || 0), 0) + 1;
}

export function deviceLabel(d: Device): string {
  return `${d.model} ${d.storage} · ${d.color}`;
}

export function entry(kind: HistoryKind, text: string, by: string, at: number, id = uid("h")): HistoryEntry {
  return { id, at, by, kind, text };
}

/** Agrega una línea al historial sin tocar las anteriores. */
export function addHistory(device: Device, line: HistoryEntry): Device {
  return { ...device, history: [...device.history, line] };
}

/** Cambia el estado y deja constancia en el historial. */
export function changeStatus(device: Device, status: DeviceStatus, text: string, by: string, at: number, kind: HistoryKind = "estado"): Device {
  const line = entry(kind, `${text} (${STATUS_LABEL[device.status]} → ${STATUS_LABEL[status]})`, by, at);
  return { ...addHistory(device, line), status };
}

export function matchesDevice(d: Device, text: string): boolean {
  return matches(`${d.imei} ${d.code} ${d.serial} ${d.model} ${d.color} ${d.storage}`, text);
}

export interface DeviceDraft {
  imei: string;
  serial: string;
  model: string;
  storage: string;
  color: string;
  condition: string;
  battery: string;
  cost: string;
  price: string;
  branch: string;
}

export const EMPTY_DRAFT: DeviceDraft = { imei: "", serial: "", model: "", storage: "128 GB", color: "", condition: "usado", battery: "", cost: "", price: "", branch: BRANCHES[0] };

/** Valida el formulario de un equipo. `devices` sirve para bloquear IMEI duplicados. */
export function validateDevice(draft: DeviceDraft, devices: Device[], editingId?: string): FieldErrors<keyof DeviceDraft> {
  const errors: FieldErrors<keyof DeviceDraft> = {};
  const imei = validateImei(draft.imei, devices, editingId);
  if (imei) errors.imei = imei;
  if (!/^[A-Za-z0-9]{5,20}$/.test(draft.serial.trim())) errors.serial = "La serie lleva entre 5 y 20 letras o números, sin espacios.";
  if (draft.model.trim().length < 3) errors.model = "Escribe el modelo (por ejemplo, iPhone 13).";
  else if (draft.model.trim().length > 40) errors.model = "El modelo es muy largo (máximo 40 caracteres).";
  if (!STORAGES.includes(draft.storage as (typeof STORAGES)[number])) errors.storage = "Elige el almacenamiento.";
  if (draft.color.trim().length < 3) errors.color = "Escribe el color.";
  else if (draft.color.trim().length > 30) errors.color = "El color es muy largo (máximo 30 caracteres).";
  if (draft.condition !== "nuevo" && draft.condition !== "usado") errors.condition = "Elige la condición.";
  if (draft.condition === "usado") {
    const battery = parseAmount(draft.battery);
    if (!draft.battery.trim()) errors.battery = "Escribe la salud de la batería (1 a 100).";
    else if (battery === null || battery < 1 || battery > 100) errors.battery = "La batería es un número entero entre 1 y 100.";
  }
  if (draft.cost.trim()) {
    const cost = parseAmount(draft.cost);
    if (cost === null || cost < 0 || cost > MAX_AMOUNT) errors.cost = "El costo debe ser un valor en pesos enteros (o déjalo vacío).";
  }
  const price = parseAmount(draft.price);
  if (!draft.price.trim()) errors.price = "Escribe el precio de venta.";
  else if (price === null || price <= 0 || price > MAX_AMOUNT) errors.price = "El precio debe ser mayor que cero, en pesos enteros.";
  if (!BRANCHES.includes(draft.branch as (typeof BRANCHES)[number])) errors.branch = "Elige la sucursal.";
  return errors;
}

/** Crea el equipo (ya validado) con su primera línea de historial. */
export function buildDevice(draft: DeviceDraft, devices: Device[], user: User, now: number, makeId: (prefix: string) => string = uid): Device {
  const condition = draft.condition as Condition;
  const branch = draft.branch;
  return {
    id: makeId("e"),
    code: deviceCode(nextDeviceNumber(devices)),
    imei: imeiDigits(draft.imei),
    serial: draft.serial.trim().toUpperCase(),
    model: draft.model.trim(),
    storage: draft.storage,
    color: draft.color.trim(),
    condition,
    battery: condition === "nuevo" ? 100 : (parseAmount(draft.battery) as number),
    cost: draft.cost.trim() ? (parseAmount(draft.cost) as number) : 0,
    price: parseAmount(draft.price) as number,
    status: "en_stock",
    branch,
    history: [entry("entrada", `Entra al inventario en ${branch}, ${condition === "nuevo" ? "equipo nuevo" : "equipo usado"}`, user.name, now, makeId("h"))],
  };
}

export interface DeviceEdit {
  price: string;
  battery: string;
  branch: string;
}

/** Valida la edición de precio, batería y sucursal. El vendedor no puede cambiar el precio. */
export function validateDeviceEdit(device: Device, edit: DeviceEdit, role: Role): FieldErrors<keyof DeviceEdit> {
  const errors: FieldErrors<keyof DeviceEdit> = {};
  const price = parseAmount(edit.price);
  if (price === null || price <= 0 || price > MAX_AMOUNT) errors.price = "El precio debe ser mayor que cero, en pesos enteros.";
  else if (price !== device.price && !can(role, "cambiar_precios")) errors.price = "Solo el propietario cambia el precio de venta.";
  if (device.condition === "usado") {
    const battery = parseAmount(edit.battery);
    if (battery === null || battery < 1 || battery > 100) errors.battery = "La batería es un número entero entre 1 y 100.";
  }
  if (!BRANCHES.includes(edit.branch as (typeof BRANCHES)[number])) errors.branch = "Elige la sucursal.";
  return errors;
}

/** Aplica la edición y deja una línea de historial por cada dato que cambió. Si nada cambió, devuelve el mismo equipo. */
export function applyDeviceEdit(device: Device, edit: DeviceEdit, user: User, now: number, money: (n: number) => string): Device {
  let next = device;
  const price = parseAmount(edit.price) as number;
  if (price !== device.price) next = addHistory({ ...next, price }, entry("cambio", `Precio de venta: ${money(device.price)} → ${money(price)}`, user.name, now));
  if (device.condition === "usado") {
    const battery = parseAmount(edit.battery) as number;
    if (battery !== device.battery) next = addHistory({ ...next, battery }, entry("cambio", `Batería: ${device.battery} % → ${battery} %`, user.name, now));
  }
  if (edit.branch !== device.branch) next = addHistory({ ...next, branch: edit.branch }, entry("cambio", `Sucursal: ${device.branch} → ${edit.branch}`, user.name, now));
  return next;
}

/** Registra la verificación del IMEI: quién y cuándo. Queda también en el historial. */
export function verifyImei(device: Device, user: User, now: number, note: string): Device {
  const clean = note.trim().slice(0, 120);
  const line = entry("verificacion", `IMEI verificado por ${user.name}${clean ? `: ${clean}` : ""}. Constancia interna, sin consulta a fuentes oficiales`, user.name, now);
  return { ...addHistory(device, line), imeiCheck: { by: user.name, at: now, note: clean } };
}

/* ───────────────────── Ventas, pagos mixtos y crédito ───────────────────── */

export type Method = "efectivo" | "transferencia" | "tarjeta";
export const METHODS: Method[] = ["efectivo", "transferencia", "tarjeta"];
export const METHOD_LABEL: Record<Method, string> = { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta" };
export type WarrantyDays = 30 | 90;

export interface Payment {
  id: string;
  at: number;
  method: Method;
  amount: number;
  kind: "venta" | "abono";
  by: string;
}

export interface SaleLine {
  deviceId: string;
  imei: string;
  description: string;
  price: number;
  warrantyDays: WarrantyDays;
}

export interface Sale {
  id: string;
  number: number;
  at: number;
  by: string;
  customer: string;
  phone: string;
  lines: SaleLine[];
  total: number;
  payments: Payment[];
  /** Solo en ventas a crédito: fecha límite para pagar el saldo. */
  credit?: { due: Day };
}

export interface Warranty {
  id: string;
  saleId: string;
  saleNumber: number;
  deviceId: string;
  imei: string;
  model: string;
  customer: string;
  start: Day;
  days: WarrantyDays;
  end: Day;
}

export type WarrantyStatus = "vigente" | "por_vencer" | "vencida";
export const WARRANTY_LABEL: Record<WarrantyStatus, string> = { vigente: "Vigente", por_vencer: "Por vencer", vencida: "Vencida" };
export const WARRANTY_TONE: Record<WarrantyStatus, Tone> = { vigente: "success", por_vencer: "warning", vencida: "neutral" };

export function saleCode(number: number): string {
  return `V-${String(number).padStart(4, "0")}`;
}

export function nextSaleNumber(sales: Sale[]): number {
  return sales.reduce((max, s) => Math.max(max, s.number), 0) + 1;
}

export function paidTotal(sale: Sale): number {
  return sale.payments.reduce((sum, p) => sum + p.amount, 0);
}

export function saleBalance(sale: Sale): number {
  return Math.max(0, sale.total - paidTotal(sale));
}

export type CreditStatus = "contado" | "pagado" | "al_dia" | "vencido";
export const CREDIT_LABEL: Record<CreditStatus, string> = { contado: "De contado", pagado: "Crédito pagado", al_dia: "Crédito al día", vencido: "Crédito vencido" };
export const CREDIT_TONE: Record<CreditStatus, Tone> = { contado: "neutral", pagado: "success", al_dia: "brand", vencido: "danger" };

export function creditStatus(sale: Sale, today: Day): CreditStatus {
  if (!sale.credit) return "contado";
  if (saleBalance(sale) === 0) return "pagado";
  return daysBetween(today, sale.credit.due) < 0 ? "vencido" : "al_dia";
}

export function defaultWarrantyDays(device: Device): WarrantyDays {
  return device.condition === "nuevo" ? 90 : 30;
}

export function warrantyDaysLeft(w: Warranty, today: Day): number {
  return daysBetween(today, w.end);
}

export function warrantyStatus(w: Warranty, today: Day): WarrantyStatus {
  const left = warrantyDaysLeft(w, today);
  if (left < 0) return "vencida";
  return left <= WARRANTY_SOON_DAYS ? "por_vencer" : "vigente";
}

export interface SaleDraft {
  deviceIds: string[];
  warranty: Record<string, WarrantyDays>;
  customer: string;
  phone: string;
  mode: "contado" | "credito";
  cash: string;
  transfer: string;
  card: string;
  creditDays: number;
}

export const EMPTY_SALE: SaleDraft = { deviceIds: [], warranty: {}, customer: "", phone: "", mode: "contado", cash: "", transfer: "", card: "", creditDays: 30 };

export type SaleErrors = FieldErrors<"lines" | "customer" | "phone" | "payment" | "creditDays" | "cashbox">;

export function phoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("57") ? digits.slice(2) : digits;
}

/** Monto de un campo de pago: vacío vale 0. Null si no es un entero en pesos válido. */
export function paymentAmount(text: string): number | null {
  if (!text.trim()) return 0;
  const value = parseAmount(text);
  return value === null || value < 0 || value > MAX_AMOUNT ? null : value;
}

export function draftPayments(draft: SaleDraft): { method: Method; amount: number }[] | null {
  const parts = [paymentAmount(draft.cash), paymentAmount(draft.transfer), paymentAmount(draft.card)];
  if (parts.some((p) => p === null)) return null;
  return METHODS.map((method, i) => ({ method, amount: parts[i] as number }));
}

export function draftTotal(draft: SaleDraft, devices: Device[]): number {
  return draft.deviceIds.reduce((sum, id) => sum + (devices.find((d) => d.id === id)?.price ?? 0), 0);
}

/**
 * Valida la venta: equipos en stock, y pagos mixtos que cuadren con el total. En una venta a crédito, la cuota
 * inicial (los pagos) debe ser menor que el total y el cliente queda identificado.
 */
export function validateSale(draft: SaleDraft, devices: Device[], cashClosed: boolean, money: (n: number) => string): SaleErrors {
  const errors: SaleErrors = {};
  if (cashClosed) errors.cashbox = "La caja de hoy ya está cerrada: el propietario puede reabrirla en Caja.";
  if (draft.deviceIds.length === 0) errors.lines = "Agrega al menos un equipo al carrito.";
  else if (draft.deviceIds.some((id) => devices.find((d) => d.id === id)?.status !== "en_stock")) errors.lines = "Hay un equipo que ya no está en stock. Quítalo del carrito.";
  const customer = draft.customer.trim();
  const phone = phoneDigits(draft.phone);
  const credit = draft.mode === "credito";
  if (credit && customer.length < 3) errors.customer = "En una venta a crédito escribe el nombre del cliente (mínimo 3 letras).";
  else if (customer && customer.length < 3) errors.customer = "El nombre es muy corto (mínimo 3 letras).";
  else if (customer.length > 80) errors.customer = "El nombre es muy largo (máximo 80 caracteres).";
  if (credit && !draft.phone.trim()) errors.phone = "En una venta a crédito escribe un teléfono de contacto.";
  else if (draft.phone.trim() && (/[^\d\s+()-]/.test(draft.phone) || phone.length < 7 || phone.length > 10)) errors.phone = "El teléfono debe tener entre 7 y 10 dígitos.";
  const parts = draftPayments(draft);
  if (!parts) {
    errors.payment = "Revisa los pagos: cada valor debe ser en pesos enteros, sin negativos.";
    return errors;
  }
  const total = draftTotal(draft, devices);
  const paid = parts.reduce((sum, p) => sum + p.amount, 0);
  if (draft.deviceIds.length > 0) {
    if (credit) {
      if (paid >= total) errors.payment = "La cuota inicial debe ser menor que el total. Si el cliente paga todo, la venta es de contado.";
      if (!(CREDIT_TERMS as readonly number[]).includes(draft.creditDays)) errors.creditDays = "Elige un plazo válido.";
    } else if (paid !== total) {
      errors.payment = `Los pagos suman ${money(paid)} y la venta es de ${money(total)}: deben ser iguales${paid < total ? ` (faltan ${money(total - paid)})` : ` (sobran ${money(paid - total)})`}.`;
    }
  }
  return errors;
}

export interface SaleResult {
  sale: Sale;
  warranties: Warranty[];
  devices: Device[];
}

/**
 * Registra la venta (ya validada): marca cada equipo como vendido, crea su garantía ligada al IMEI y reparte los
 * pagos por medio. En crédito, el saldo queda pendiente con su fecha límite. No muta nada: devuelve lo nuevo.
 */
export function buildSale(
  draft: SaleDraft,
  devices: Device[],
  sales: Sale[],
  user: User,
  now: number,
  makeId: (prefix: string) => string = uid,
): SaleResult {
  const today = toDay(now);
  const number = nextSaleNumber(sales);
  const sold = draft.deviceIds.map((id) => devices.find((d) => d.id === id) as Device);
  const lines: SaleLine[] = sold.map((d) => ({ deviceId: d.id, imei: d.imei, description: deviceLabel(d), price: d.price, warrantyDays: draft.warranty[d.id] ?? defaultWarrantyDays(d) }));
  const customer = draft.customer.trim() || "Cliente de mostrador";
  const credit = draft.mode === "credito";
  const sale: Sale = {
    id: makeId("v"),
    number,
    at: now,
    by: user.name,
    customer,
    phone: draft.phone.trim(),
    lines,
    total: lines.reduce((sum, l) => sum + l.price, 0),
    payments: (draftPayments(draft) ?? []).filter((p) => p.amount > 0).map((p) => ({ id: makeId("p"), at: now, method: p.method, amount: p.amount, kind: "venta" as const, by: user.name })),
    ...(credit ? { credit: { due: addDays(today, draft.creditDays) } } : {}),
  };
  const warranties: Warranty[] = lines.map((l) => ({
    id: makeId("g"),
    saleId: sale.id,
    saleNumber: number,
    deviceId: l.deviceId,
    imei: l.imei,
    model: l.description,
    customer,
    start: today,
    days: l.warrantyDays,
    end: addDays(today, l.warrantyDays),
  }));
  const soldIds = new Set(draft.deviceIds);
  const nextDevices = devices.map((d) =>
    soldIds.has(d.id) ? changeStatus(d, "vendido", `Vendido en ${saleCode(number)} a ${customer}, con garantía de ${draft.warranty[d.id] ?? defaultWarrantyDays(d)} días`, user.name, now, "venta") : d,
  );
  return { sale, warranties, devices: nextDevices };
}

/**
 * Valida un abono a un crédito: no puede superar el saldo, y con la caja de hoy cerrada no se recibe efectivo
 * (cambiaría un arqueo ya hecho; el propietario puede reabrir la caja, o el cliente paga por otro medio).
 */
export function validateAbono(sale: Sale, amountText: string, money: (n: number) => string, method: Method = "efectivo", cashClosed = false): string | null {
  if (!sale.credit) return "Esta venta fue de contado: no tiene saldo.";
  const left = saleBalance(sale);
  if (left === 0) return "El crédito ya está pagado.";
  const amount = parseAmount(amountText);
  if (!amountText.trim()) return "Escribe el valor del abono.";
  if (amount === null || amount <= 0) return "El abono debe ser mayor que cero, en pesos enteros.";
  if (amount > left) return `El abono no puede superar el saldo (${money(left)}).`;
  if (cashClosed && method === "efectivo") return "La caja de hoy ya está cerrada: no se recibe efectivo. Elige otro medio de pago o pide al propietario que reabra la caja.";
  return null;
}

export function addAbono(sale: Sale, method: Method, amount: number, user: User, now: number, makeId: (prefix: string) => string = uid): Sale {
  return { ...sale, payments: [...sale.payments, { id: makeId("p"), at: now, method, amount, kind: "abono", by: user.name }] };
}

/* ───────────────────────────── Servicio técnico ───────────────────────────── */

export type ServiceState = "recibido" | "en_reparacion" | "listo" | "entregado";
export const SERVICE_FLOW: ServiceState[] = ["recibido", "en_reparacion", "listo", "entregado"];
export const SERVICE_LABEL: Record<ServiceState, string> = { recibido: "Recibido", en_reparacion: "En reparación", listo: "Listo", entregado: "Entregado" };
export const SERVICE_TONE: Record<ServiceState, Tone> = { recibido: "neutral", en_reparacion: "warning", listo: "success", entregado: "brand" };

export interface ServiceLog {
  at: number;
  state: ServiceState;
  by: string;
}

export interface ServiceOrder {
  id: string;
  number: number;
  deviceId: string;
  imei: string;
  model: string;
  customer: string;
  phone: string;
  issue: string;
  state: ServiceState;
  /** Cubierta por una garantía vigente: no se cobra al cliente. */
  byWarranty: boolean;
  estimate: number;
  /** Estado en el que estaba el equipo antes de entrar al taller; vuelve a él al entregarlo. */
  previousStatus: DeviceStatus;
  log: ServiceLog[];
}

export function orderCode(number: number): string {
  return `OS-${String(number).padStart(4, "0")}`;
}

export function nextOrderNumber(orders: ServiceOrder[]): number {
  return orders.reduce((max, o) => Math.max(max, o.number), 0) + 1;
}

export function isOpenOrder(o: ServiceOrder): boolean {
  return o.state !== "entregado";
}

export function nextState(state: ServiceState): ServiceState | null {
  const i = SERVICE_FLOW.indexOf(state);
  return i >= 0 && i < SERVICE_FLOW.length - 1 ? SERVICE_FLOW[i + 1] : null;
}

/** Equipos que se pueden recibir en el taller: en stock o vendidos, y sin otra orden abierta. */
export function serviceCandidates(devices: Device[], orders: ServiceOrder[]): Device[] {
  const busy = new Set(orders.filter(isOpenOrder).map((o) => o.deviceId));
  return devices.filter((d) => (d.status === "en_stock" || d.status === "vendido") && !busy.has(d.id));
}

/** ¿Tiene el equipo una garantía vigente (aunque esté por vencer)? */
export function hasActiveWarranty(deviceId: string, warranties: Warranty[], today: Day): boolean {
  return warranties.some((w) => w.deviceId === deviceId && warrantyStatus(w, today) !== "vencida");
}

export interface ServiceDraft {
  deviceId: string;
  customer: string;
  phone: string;
  issue: string;
  estimate: string;
}

export function validateServiceOrder(draft: ServiceDraft, devices: Device[], orders: ServiceOrder[]): FieldErrors<keyof ServiceDraft> {
  const errors: FieldErrors<keyof ServiceDraft> = {};
  if (!serviceCandidates(devices, orders).some((d) => d.id === draft.deviceId)) errors.deviceId = "Elige el equipo (por IMEI). Debe estar en stock o vendido y sin otra orden abierta.";
  if (draft.customer.trim().length < 3) errors.customer = "Escribe quién entrega el equipo (mínimo 3 letras).";
  const phone = phoneDigits(draft.phone);
  if (!draft.phone.trim()) errors.phone = "Escribe un teléfono de contacto.";
  else if (/[^\d\s+()-]/.test(draft.phone) || phone.length < 7 || phone.length > 10) errors.phone = "El teléfono debe tener entre 7 y 10 dígitos.";
  if (draft.issue.trim().length < 5) errors.issue = "Cuenta qué le pasa al equipo (mínimo 5 letras).";
  else if (draft.issue.trim().length > 200) errors.issue = "La descripción es muy larga (máximo 200 caracteres).";
  if (draft.estimate.trim()) {
    const estimate = parseAmount(draft.estimate);
    if (estimate === null || estimate < 0 || estimate > MAX_AMOUNT) errors.estimate = "El presupuesto debe ser un valor en pesos enteros (o déjalo vacío).";
  }
  return errors;
}

export function openServiceOrder(
  draft: ServiceDraft,
  device: Device,
  orders: ServiceOrder[],
  warranties: Warranty[],
  user: User,
  now: number,
  makeId: (prefix: string) => string = uid,
): { order: ServiceOrder; device: Device } {
  const byWarranty = device.status === "vendido" && hasActiveWarranty(device.id, warranties, toDay(now));
  const number = nextOrderNumber(orders);
  const order: ServiceOrder = {
    id: makeId("o"),
    number,
    deviceId: device.id,
    imei: device.imei,
    model: deviceLabel(device),
    customer: draft.customer.trim(),
    phone: draft.phone.trim(),
    issue: draft.issue.trim(),
    state: "recibido",
    byWarranty,
    estimate: byWarranty ? 0 : draft.estimate.trim() ? (parseAmount(draft.estimate) as number) : 0,
    previousStatus: device.status,
    log: [{ at: now, state: "recibido", by: user.name }],
  };
  const nextDevice = changeStatus(device, byWarranty ? "garantia" : "en_servicio", `Entra al taller en ${orderCode(number)}${byWarranty ? " por garantía" : ""}: ${order.issue}`, user.name, now, "servicio");
  return { order, device: nextDevice };
}

/** Pasa la orden al siguiente paso. Al entregarla, el equipo vuelve al estado que tenía antes de entrar. */
export function advanceOrder(order: ServiceOrder, device: Device, user: User, now: number): { order: ServiceOrder; device: Device } | null {
  const state = nextState(order.state);
  if (!state) return null;
  const nextOrder: ServiceOrder = { ...order, state, log: [...order.log, { at: now, state, by: user.name }] };
  let nextDevice = addHistory(device, entry("servicio", `${orderCode(order.number)}: ${SERVICE_LABEL[order.state]} → ${SERVICE_LABEL[state]}`, user.name, now));
  if (state === "entregado") nextDevice = changeStatus(nextDevice, order.previousStatus, `Sale del taller (${orderCode(order.number)} entregada)`, user.name, now, "servicio");
  return { order: nextOrder, device: nextDevice };
}

/* ───────────────────────────── Caja y arqueo ───────────────────────────── */

export interface CashSummary {
  cash: number;
  transfer: number;
  card: number;
  /** Lo que entró en el día por todos los medios (ventas y abonos). */
  received: number;
  base: number;
  /** Efectivo que debería haber en el cajón: base + efectivo recibido. */
  expected: number;
  /** Ventas del día (sin contar abonos). */
  salesCount: number;
  salesTotal: number;
  paymentsCount: number;
}

export function cashSummary(sales: Sale[], day: Day, base = CASH_BASE): CashSummary {
  let cash = 0;
  let transfer = 0;
  let card = 0;
  let paymentsCount = 0;
  for (const s of sales) {
    for (const p of s.payments) {
      if (toDay(p.at) !== day) continue;
      paymentsCount += 1;
      if (p.method === "efectivo") cash += p.amount;
      else if (p.method === "transferencia") transfer += p.amount;
      else card += p.amount;
    }
  }
  const todays = sales.filter((s) => toDay(s.at) === day);
  return { cash, transfer, card, received: cash + transfer + card, base, expected: base + cash, salesCount: todays.length, salesTotal: todays.reduce((sum, s) => sum + s.total, 0), paymentsCount };
}

export interface CashClose {
  id: string;
  day: Day;
  at: number;
  by: string;
  base: number;
  expected: number;
  counted: number;
  /** Contado menos esperado: negativo = faltante, positivo = sobrante. */
  difference: number;
  transfer: number;
  card: number;
  note: string;
  /** Un cierre reabierto se conserva en la lista; solo deja de bloquear las ventas del día. */
  reopened?: boolean;
}

export function isCashClosed(closes: CashClose[], day: Day): boolean {
  return closes.some((c) => c.day === day && !c.reopened);
}

export function differencePhrase(difference: number, money: (n: number) => string): string {
  if (difference === 0) return "La caja cuadra";
  return difference < 0 ? `Faltan ${money(-difference)}` : `Sobran ${money(difference)}`;
}

export function validateClose(countedText: string, note: string, summary: CashSummary, role: Role): FieldErrors<"counted" | "note" | "role"> {
  const errors: FieldErrors<"counted" | "note" | "role"> = {};
  if (!can(role, "cerrar_caja")) errors.role = "Solo el propietario cierra la caja.";
  const counted = parseAmount(countedText);
  if (!countedText.trim()) errors.counted = "Escribe cuánto efectivo contaste.";
  else if (counted === null || counted < 0 || counted > MAX_AMOUNT) errors.counted = "El efectivo contado debe ser un valor en pesos enteros.";
  else if (counted !== summary.expected && note.trim().length < 5) errors.note = "La caja no cuadra: explica la diferencia (mínimo 5 letras).";
  if (note.trim().length > 160) errors.note = "La nota es muy larga (máximo 160 caracteres).";
  return errors;
}

export function buildClose(countedText: string, note: string, summary: CashSummary, user: User, day: Day, now: number, makeId: (prefix: string) => string = uid): CashClose {
  const counted = parseAmount(countedText) as number;
  return { id: makeId("c"), day, at: now, by: user.name, base: summary.base, expected: summary.expected, counted, difference: counted - summary.expected, transfer: summary.transfer, card: summary.card, note: note.trim() };
}

export function reopenCash(closes: CashClose[], day: Day): CashClose[] {
  return closes.map((c) => (c.day === day && !c.reopened ? { ...c, reopened: true } : c));
}

/* ───────────────────────────── Panel ───────────────────────────── */

export function inStock(devices: Device[]): Device[] {
  return devices.filter((d) => d.status === "en_stock");
}

export function inventoryValue(devices: Device[]): number {
  return inStock(devices).reduce((sum, d) => sum + d.price, 0);
}

export function inventoryCost(devices: Device[]): number {
  return inStock(devices).reduce((sum, d) => sum + d.cost, 0);
}

export function stockByBranch(devices: Device[]): { branch: string; count: number; value: number }[] {
  const stock = inStock(devices);
  return BRANCHES.map((branch) => {
    const mine = stock.filter((d) => d.branch === branch);
    return { branch, count: mine.length, value: mine.reduce((sum, d) => sum + d.price, 0) };
  });
}

export function salesOfDay(sales: Sale[], day: Day): Sale[] {
  return sales.filter((s) => toDay(s.at) === day);
}

/** Garantías que vencen en los próximos 15 días, la más próxima primero. */
export function expiringWarranties(warranties: Warranty[], today: Day): Warranty[] {
  return warranties.filter((w) => warrantyStatus(w, today) === "por_vencer").sort((a, b) => a.end.localeCompare(b.end));
}

export function openCredits(sales: Sale[]): Sale[] {
  return sales.filter((s) => s.credit && saleBalance(s) > 0).sort((a, b) => (a.credit?.due ?? "").localeCompare(b.credit?.due ?? ""));
}

/** Los últimos movimientos de todos los equipos, el más reciente primero. */
export function recentMovements(devices: Device[], limit = 6): { device: Device; line: HistoryEntry }[] {
  return devices
    .flatMap((device) => device.history.map((line) => ({ device, line })))
    .sort((a, b) => b.line.at - a.line.at)
    .slice(0, limit);
}

/* ───────────────────────────── Importar CSV ───────────────────────────── */

export type ImportValues = Record<"imei" | "serie" | "modelo" | "almacenamiento" | "color" | "condicion" | "bateria" | "costo" | "precio" | "sucursal", string>;

function norm(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Valida una fila del CSV de equipos. El IMEI duplicado frente al inventario se rechaza aquí; entre filas, al aplicar. */
export function validateImportRow(values: ImportValues, devices: Device[]): { ok: true; record: DeviceDraft } | { ok: false; error: string } {
  const storageRaw = norm(values.almacenamiento).replace(/\s/g, "");
  const storage = STORAGES.find((s) => norm(s).replace(/\s/g, "") === storageRaw || norm(s).replace(/\s*gb$/, "") === storageRaw) ?? values.almacenamiento;
  const branch = BRANCHES.find((b) => norm(b) === norm(values.sucursal)) ?? values.sucursal;
  const condition = norm(values.condicion);
  const draft: DeviceDraft = {
    imei: values.imei,
    serial: values.serie,
    model: values.modelo,
    storage,
    color: values.color,
    condition: condition === "nuevo" || condition === "usado" ? condition : values.condicion,
    battery: values.bateria,
    cost: values.costo,
    price: values.precio,
    branch,
  };
  const errors = validateDevice(draft, devices);
  const first = Object.values(errors)[0];
  if (first) return { ok: false, error: first };
  return { ok: true, record: draft };
}

/** Agrega los equipos válidos. Los que repiten un IMEI (del inventario o de una fila anterior) se omiten y se cuentan. */
export function applyImport(records: DeviceDraft[], devices: Device[], user: User, now: number, makeId: (prefix: string) => string = uid): { devices: Device[]; imported: number; skipped: number } {
  const next = [...devices];
  let skipped = 0;
  for (const record of records) {
    if (validateImei(record.imei, next)) {
      skipped += 1;
      continue;
    }
    next.push(buildDevice(record, next, user, now, makeId));
  }
  return { devices: next, imported: next.length - devices.length, skipped };
}

/* ─────────────────────────────── Semilla ─────────────────────────────── */

export interface Seed {
  users: User[];
  devices: Device[];
  sales: Sale[];
  warranties: Warranty[];
  orders: ServiceOrder[];
  closes: CashClose[];
}

export const SEED_USERS: User[] = [
  { id: "u-1", name: "Camila Restrepo", username: "camila", role: "propietario" },
  { id: "u-2", name: "Andrés Londoño", username: "andres", role: "vendedor" },
  { id: "u-3", name: "Valentina Zapata", username: "valentina", role: "vendedor" },
];

/**
 * Datos de ejemplo ficticios de una tienda de iPhone en Medellín, con fechas relativas a hoy para que siempre
 * haya de todo (garantías por vencer, un crédito con saldo, una orden en el taller, una venta hoy).
 * Los IMEI son inventados: cumplen Luhn pero no corresponden a ningún equipo real.
 */
export function buildSeed(now = Date.now()): Seed {
  const base = { users: SEED_USERS, devices: [], sales: [], warranties: [], orders: [], closes: [] } satisfies Seed;
  if (isBlankStart(SLUG)) return base;

  const today = toDay(now);
  /** Instante de hace `days` días a una hora dada (hoy nunca queda en el futuro). */
  const at = (days: number, hour = 10, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, minute, 0, 0);
    return Math.min(d.getTime(), now);
  };
  const [owner, andres] = SEED_USERS;
  let hn = 0;
  const hid = () => `h-${++hn}`;
  const imei = (body: string) => body + luhnCheckDigit(body);

  const spec = (
    n: number,
    body: string,
    serial: string,
    model: string,
    storage: string,
    color: string,
    condition: Condition,
    battery: number,
    cost: number,
    price: number,
    branch: string,
    enteredDaysAgo: number,
  ): Device => ({
    id: `e-${n}`,
    code: deviceCode(n),
    imei: imei(body),
    serial,
    model,
    storage,
    color,
    condition,
    battery,
    cost,
    price,
    status: "en_stock",
    branch,
    history: [{ id: hid(), at: at(-enteredDaysAgo, 9, 30), by: owner.name, kind: "entrada", text: `Entra al inventario en ${branch}, ${condition === "nuevo" ? "equipo nuevo" : "equipo usado"}` }],
  });

  const devices: Device[] = [
    spec(1, "35417712048316", "H7QX2M4TLK", "iPhone 15 Pro Max", "256 GB", "Titanio natural", "nuevo", 100, 4_600_000, 5_350_000, "El Poblado", 12),
    spec(2, "35391812094527", "G9RT5N2WPA", "iPhone 15", "128 GB", "Negro", "nuevo", 100, 3_000_000, 3_490_000, "El Poblado", 12),
    spec(3, "35288410361972", "F2LXK3N9QD", "iPhone 14 Pro", "128 GB", "Morado oscuro", "usado", 92, 2_800_000, 3_350_000, "Laureles", 9),
    spec(4, "35466310587413", "DX3JH8M2ZV", "iPhone 13", "128 GB", "Azul", "usado", 88, 1_850_000, 2_290_000, "Laureles", 21),
    spec(5, "35529610473820", "C8WP4K7RNB", "iPhone 13", "128 GB", "Medianoche", "usado", 85, 1_800_000, 2_190_000, "El Poblado", 33),
    spec(6, "35731910265148", "K5MZ9T3XQE", "iPhone 12", "64 GB", "Blanco", "usado", 81, 1_150_000, 1_490_000, "El Poblado", 45),
    spec(7, "35604810159326", "L4VN7B2YHC", "iPhone 11", "64 GB", "Negro", "usado", 78, 850_000, 1_150_000, "Laureles", 52),
    spec(8, "35847210382659", "J6RD2P8WKS", "iPhone 14", "128 GB", "Estelar", "usado", 90, 2_250_000, 2_690_000, "El Poblado", 6),
    spec(9, "35918310427764", "N3QF8L5TMX", "iPhone 16", "128 GB", "Rosa", "nuevo", 100, 3_700_000, 4_190_000, "El Poblado", 4),
    spec(10, "35172410594831", "P7HC3V9ZRA", "iPhone SE (2022)", "64 GB", "Medianoche", "usado", 87, 900_000, 1_250_000, "Laureles", 18),
    // Equipos que ya salieron (vendidos) o están en el taller.
    spec(11, "35283710671945", "B2TY6K4NWG", "iPhone 13 Pro", "256 GB", "Grafito", "usado", 87, 2_500_000, 3_250_000, "El Poblado", 60),
    spec(12, "35395210748163", "R9XM5D3JQF", "iPhone 12", "64 GB", "Azul", "usado", 83, 1_100_000, 1_490_000, "Laureles", 48),
    spec(13, "35460910836274", "T4GB7W2LHK", "iPhone 14", "128 GB", "Medianoche", "usado", 91, 2_150_000, 2_750_000, "El Poblado", 100),
    spec(14, "35572310925387", "S8ZL4C6VPN", "iPhone 13", "128 GB", "Rosa", "usado", 86, 1_650_000, 2_190_000, "Laureles", 40),
    spec(15, "35684710013498", "W3KP9H5RDM", "iPhone 11", "64 GB", "Blanco", "usado", 79, 800_000, 1_150_000, "El Poblado", 30),
    spec(16, "35796110102509", "V6NJ2Q8XBT", "iPhone 13", "128 GB", "Verde", "usado", 89, 1_700_000, 2_190_000, "El Poblado", 14),
  ];
  const device = (n: number) => devices[n - 1];

  type Pay = [Method, number, number?];
  let sn = 0;
  let pn = 0;
  const sales: Sale[] = [];
  const warranties: Warranty[] = [];
  const sell = (n: number, daysAgo: number, hour: number, customer: string, phone: string, warrantyDays: WarrantyDays, pays: Pay[], by: User, credit?: Day, abonos: { daysAgo: number; method: Method; amount: number }[] = []) => {
    const d = device(n);
    sn += 1;
    const when = at(-daysAgo, hour, 15);
    const payments: Payment[] = [
      ...pays.map(([method, amount]): Payment => ({ id: `p-${++pn}`, at: when, method, amount, kind: "venta", by: by.name })),
      ...abonos.map((a): Payment => ({ id: `p-${++pn}`, at: at(-a.daysAgo, 16, 5), method: a.method, amount: a.amount, kind: "abono", by: owner.name })),
    ];
    const sale: Sale = {
      id: `v-${sn}`,
      number: sn,
      at: when,
      by: by.name,
      customer,
      phone,
      lines: [{ deviceId: d.id, imei: d.imei, description: deviceLabel(d), price: d.price, warrantyDays }],
      total: d.price,
      payments,
      ...(credit ? { credit: { due: credit } } : {}),
    };
    sales.push(sale);
    const start = toDay(when);
    warranties.push({ id: `g-${sn}`, saleId: sale.id, saleNumber: sn, deviceId: d.id, imei: d.imei, model: deviceLabel(d), customer, start, days: warrantyDays, end: addDays(start, warrantyDays) });
    d.status = "vendido";
    d.history.push({ id: hid(), at: when, by: by.name, kind: "venta", text: `Vendido en ${saleCode(sn)} a ${customer}, con garantía de ${warrantyDays} días (En stock → Vendido)` });
    return sale;
  };

  sell(13, 85, 11, "Mariana Ospina", "300 555 0141", 90, [["efectivo", 2_750_000]], owner);
  sell(11, 40, 15, "Esteban Vélez", "311 555 0142", 30, [["transferencia", 2_000_000], ["tarjeta", 1_250_000]], owner);
  sell(14, 27, 10, "Juan David Cárdenas", "310 555 0143", 30, [["efectivo", 1_000_000], ["transferencia", 1_190_000]], andres);
  sell(12, 20, 17, "Paula Andrea Gil", "315 555 0144", 30, [["tarjeta", 1_490_000]], owner);
  sell(15, 3, 12, "Luz Marina Giraldo", "320 555 0145", 30, [["efectivo", 400_000]], andres, addDays(today, 12), [
    { daysAgo: 1, method: "transferencia", amount: 150_000 },
    { daysAgo: 0, method: "efectivo", amount: 200_000 },
  ]);
  sell(16, 0, 10, "Santiago Muñoz", "300 555 0146", 30, [["efectivo", 690_000], ["transferencia", 1_500_000]], andres);

  // Dos equipos en el taller: uno con la garantía ya vencida (se cobra) y otro cubierto por garantía.
  const orders: ServiceOrder[] = [
    {
      id: "o-1",
      number: 1,
      deviceId: device(11).id,
      imei: device(11).imei,
      model: deviceLabel(device(11)),
      customer: "Esteban Vélez",
      phone: "311 555 0142",
      issue: "La pantalla muestra líneas verdes verticales",
      state: "en_reparacion",
      byWarranty: false,
      estimate: 420_000,
      previousStatus: "vendido",
      log: [
        { at: at(-4, 9, 40), state: "recibido", by: andres.name },
        { at: at(-2, 14, 10), state: "en_reparacion", by: owner.name },
      ],
    },
    {
      id: "o-2",
      number: 2,
      deviceId: device(12).id,
      imei: device(12).imei,
      model: deviceLabel(device(12)),
      customer: "Paula Andrea Gil",
      phone: "315 555 0144",
      issue: "No carga con ningún cable",
      state: "recibido",
      byWarranty: true,
      estimate: 0,
      previousStatus: "vendido",
      log: [{ at: at(-1, 16, 30), state: "recibido", by: andres.name }],
    },
  ];
  const [o1, o2] = orders;
  device(11).status = "en_servicio";
  device(11).history.push({ id: hid(), at: o1.log[0].at, by: andres.name, kind: "servicio", text: `Entra al taller en ${orderCode(1)}: ${o1.issue} (Vendido → En servicio)` });
  device(11).history.push({ id: hid(), at: o1.log[1].at, by: owner.name, kind: "servicio", text: `${orderCode(1)}: Recibido → En reparación` });
  device(12).status = "garantia";
  device(12).history.push({ id: hid(), at: o2.log[0].at, by: andres.name, kind: "servicio", text: `Entra al taller en ${orderCode(2)} por garantía: ${o2.issue} (Vendido → En garantía)` });

  // La verificación del IMEI de un par de equipos ya quedó registrada.
  for (const [n, who, daysAgo] of [[1, owner, 11], [9, andres, 4]] as const) {
    const d = device(n);
    const when = at(-daysAgo, 10, 5);
    d.imeiCheck = { by: who.name, at: when, note: "Caja sellada y número coincide con la caja" };
    d.history.push({ id: hid(), at: when, by: who.name, kind: "verificacion", text: `IMEI verificado por ${who.name}: Caja sellada y número coincide con la caja. Constancia interna, sin consulta a fuentes oficiales` });
  }
  for (const d of devices) d.history.sort((a, b) => a.at - b.at);

  // Cierres de caja de los últimos días, calculados con las ventas de ejemplo: uno cuadra y otro tiene faltante.
  const closes: CashClose[] = [3, 2, 1].map((daysAgo) => {
    const day = addDays(today, -daysAgo);
    const summary = cashSummary(sales, day);
    const missing = daysAgo === 1 ? 2_000 : 0;
    return {
      id: `c-${daysAgo}`,
      day,
      at: at(-daysAgo, 19, 45),
      by: owner.name,
      base: summary.base,
      expected: summary.expected,
      counted: summary.expected - missing,
      difference: -missing,
      transfer: summary.transfer,
      card: summary.card,
      note: missing ? "Faltaron 2.000 de un vuelto; se revisó el cajón" : "",
    };
  });

  return { users: SEED_USERS, devices, sales, warranties, orders, closes };
}
