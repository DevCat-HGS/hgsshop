import { isBlankStart, uid } from "@/demos/kit/storage";
import type { Tone } from "@/demos/kit/ui";

/**
 * Tipos, semilla y reglas de negocio de Pase (sin componentes). Todas las fechas son "días" de calendario escritos
 * como `AAAA-MM-DD` y las cuentas se hacen en UTC sobre ese texto: así no hay corrimientos por zona horaria ni por
 * cambios de hora. El único lugar que mira el reloj es `dayKey(ms)`, y el reloj siempre llega por parámetro
 * (`today`), así que todo se puede probar con una fecha fija. Dinero siempre en pesos enteros.
 */

export const SLUG = "pase";
export const CLUB = "Club Cumbre";

export type Day = string;

const DAY_MS = 86_400_000;

// ---------- Días ----------

const pad = (n: number) => String(n).padStart(2, "0");

/** El día local de un instante (el único punto donde la zona horaria importa). */
export function dayKey(ms: number): Day {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDay(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

function utc(day: Day): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): Day {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(day: Day, days: number): Day {
  return fromUtc(utc(day) + days * DAY_MS);
}

/** Días entre dos fechas: positivo si `a` es posterior a `b`. */
export function diffDays(a: Day, b: Day): number {
  return Math.round((utc(a) - utc(b)) / DAY_MS);
}

/** Día de la semana: 0 = domingo. */
export function weekdayOf(day: Day): number {
  return new Date(utc(day)).getUTCDay();
}

export const monthOf = (day: Day) => day.slice(0, 7);
export const monthStart = (day: Day) => `${monthOf(day)}-01`;

/** Meses hacia atrás desde el mes de `day` (el actual primero... el más antiguo al final si `n` es grande). */
export function monthsBack(day: Day, n: number): string[] {
  const [y, m] = day.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const t = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
  });
}

const shortFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const yearFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("es-CO", { month: "short", timeZone: "UTC" });

export const formatDay = (day: Day) => shortFmt.format(utc(day));
/** Con año: para tablas de pagos, donde un mismo día y mes pueden ser de años distintos. */
export const formatDayYear = (day: Day) => yearFmt.format(utc(day));
export const formatDayFull = (day: Day) => fullFmt.format(utc(day));
export const formatMonth = (month: string) => monthFmt.format(utc(`${month}-01`));

export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

// ---------- Tipos ----------

/** `time`: vale por días corridos. `classes`: pase por clases, con N entradas dentro de su vigencia. */
export type PlanKind = "time" | "classes";

export interface Plan {
  id: string;
  name: string;
  kind: PlanKind;
  /** Días que dura (en un pase por clases, la vigencia de las entradas). */
  days: number;
  /** Solo pase por clases. */
  entries: number;
  price: number;
}

export type Method = "cash" | "transfer" | "card";
export const METHOD_LABEL: Record<Method, string> = { cash: "Efectivo", transfer: "Transferencia", card: "Tarjeta" };
export const METHODS = Object.keys(METHOD_LABEL) as Method[];

export interface Member {
  id: string;
  /** Código corto para el mostrador: "S-014". */
  code: string;
  name: string;
  /** Documento tal como lo escribió quien lo registró. */
  document: string;
  phone: string;
  email: string;
  notes: string;
  planId: string;
  /** Copia del nombre del plan: el historial no cambia si luego se edita o borra el plan. */
  planName: string;
  /** Último día en que la membresía sirve (inclusive). */
  expires: Day;
  /** Entradas que le quedan; `null` si el plan es por tiempo. */
  entries: number | null;
  /** Día en que se congeló, si está congelada. */
  freezeSince: Day | null;
  joined: Day;
  /** Día de la baja, si se dio de baja. */
  leftAt: Day | null;
}

export interface Payment {
  id: string;
  /** Consecutivo del comprobante. */
  number: number;
  memberId: string;
  memberName: string;
  planName: string;
  amount: number;
  method: Method;
  day: Day;
  /** Vencimiento antes de este pago (`null` en el primero): sirve para medir la retención. */
  prevExpiry: Day | null;
  /** Vencimiento resultante. */
  newExpiry: Day;
  /** Entradas del pase por clases tras el pago. */
  entriesAfter: number | null;
}

export interface Attendance {
  id: string;
  memberId: string;
  day: Day;
  /** Hora exacta de la entrada (ms). */
  at: number;
}

export interface Club {
  name: string;
  address: string;
  phone: string;
}

export interface NoticeSettings {
  /** Con cuántos días de anticipación se avisa. */
  leadDays: number;
  template: string;
}

export const DEFAULT_TEMPLATE = "Hola {nombre}, tu plan {plan} en {club} vence el {vence}. Renuévalo en el mostrador y sigue entrenando con nosotros.";
export const NOTICE_VARIABLES = ["{nombre}", "{plan}", "{vence}", "{club}"];
/** Hasta cuántos días después del vencimiento sigue apareciendo en la bandeja. */
export const NOTICE_GRACE = 15;
export const EXPIRING_DAYS = 7;

// ---------- Estados ----------

export type Status = "active" | "expiring" | "expired" | "frozen" | "left";

export function memberStatus(m: Member, today: Day): Status {
  if (m.leftAt) return "left";
  if (m.freezeSince) return "frozen";
  if (m.expires < today) return "expired";
  if (m.entries !== null && m.entries <= 0) return "expired";
  return diffDays(m.expires, today) <= EXPIRING_DAYS ? "expiring" : "active";
}

/** Texto del estado: distingue "sin entradas" de "vencido" aunque ambos bloqueen la entrada. */
export function statusLabel(m: Member, today: Day): string {
  const s = memberStatus(m, today);
  if (s === "expired") return m.expires >= today && m.entries !== null && m.entries <= 0 ? "Sin entradas" : "Vencido";
  return STATUS_LABEL[s];
}

export const STATUS_LABEL: Record<Status, string> = { active: "Activo", expiring: "Por vencer", expired: "Vencido", frozen: "Congelado", left: "De baja" };
export const STATUS_TONE: Record<Status, Tone> = { active: "success", expiring: "warning", expired: "danger", frozen: "brand", left: "neutral" };

/** Días que le quedan (negativo si ya venció). */
export function daysLeft(m: Member, today: Day): number {
  return diffDays(m.expires, today);
}

export function expiryText(m: Member, today: Day): string {
  const left = daysLeft(m, today);
  if (m.leftAt) return "Dada de baja";
  if (m.freezeSince) return "Congelada";
  if (left === 0) return "Vence hoy";
  if (left === 1) return "Vence mañana";
  if (left > 1) return `Vence en ${left} días`;
  if (left === -1) return "Venció ayer";
  return `Venció hace ${-left} días`;
}

// ---------- Renovación, congelamiento y entradas ----------

/** Desde dónde cuenta una renovación: el vencimiento actual si todavía sirve; si ya venció, desde hoy. */
export function renewalBase(expires: Day, today: Day): Day {
  return expires >= today ? expires : today;
}

export function canRenew(m: Member): string | null {
  if (m.leftAt) return "El socio está dado de baja: reactívalo primero.";
  if (m.freezeSince) return "La membresía está congelada: reactívala antes de registrar un pago.";
  return null;
}

/**
 * Aplica un plan a un socio. La renovación suma `plan.days` al vencimiento actual (o a hoy si ya venció). En un pase
 * por clases, las entradas que sobraban solo se conservan si la membresía todavía estaba vigente.
 */
export function renewMember(m: Member, plan: Plan, today: Day): Member {
  const stillValid = m.expires >= today;
  const carried = stillValid && m.entries !== null && m.entries > 0 ? m.entries : 0;
  return {
    ...m,
    planId: plan.id,
    planName: plan.name,
    expires: addDays(renewalBase(m.expires, today), plan.days),
    entries: plan.kind === "classes" ? carried + plan.entries : null,
    leftAt: null,
  };
}

export function nextReceiptNumber(payments: Payment[]): number {
  return payments.reduce((max, p) => Math.max(max, p.number), 0) + 1;
}

export const receiptCode = (n: number) => `P-${String(n).padStart(4, "0")}`;

/** Cobra: devuelve el socio ya renovado y el pago para el historial. */
export function registerPayment(m: Member, plan: Plan, method: Method, today: Day, number: number, id: string): { member: Member; payment: Payment } {
  const member = renewMember(m, plan, today);
  const payment: Payment = {
    id,
    number,
    memberId: m.id,
    memberName: m.name,
    planName: plan.name,
    amount: plan.price,
    method,
    day: today,
    prevExpiry: m.expires,
    newExpiry: member.expires,
    entriesAfter: member.entries,
  };
  return { member, payment };
}

export function canFreeze(m: Member, today: Day): string | null {
  if (m.leftAt) return "El socio está dado de baja.";
  if (m.freezeSince) return "Ya está congelada.";
  if (m.expires < today) return "Una membresía vencida no se puede congelar: renuévala primero.";
  return null;
}

export function freezeMember(m: Member, today: Day): Member {
  return canFreeze(m, today) ? m : { ...m, freezeSince: today };
}

/** Días que lleva congelada hasta `today` (nunca negativo). */
export function frozenDays(m: Member, today: Day): number {
  return m.freezeSince ? Math.max(0, diffDays(today, m.freezeSince)) : 0;
}

/** Reactiva: los días congelados se suman al vencimiento. */
export function unfreezeMember(m: Member, today: Day): { member: Member; days: number } {
  if (!m.freezeSince) return { member: m, days: 0 };
  const days = frozenDays(m, today);
  return { member: { ...m, freezeSince: null, expires: addDays(m.expires, days) }, days };
}

export type CheckInOutcome =
  | { kind: "ok"; entriesLeft: number | null }
  | { kind: "duplicate" }
  | { kind: "expired"; since: Day }
  | { kind: "no_entries" }
  | { kind: "frozen" }
  | { kind: "left" };

/** ¿Puede entrar hoy? No cambia nada: `applyCheckIn` descuenta la entrada. */
export function evaluateCheckIn(m: Member, today: Day, alreadyToday: boolean): CheckInOutcome {
  if (m.leftAt) return { kind: "left" };
  if (m.freezeSince) return { kind: "frozen" };
  if (m.expires < today) return { kind: "expired", since: m.expires };
  if (m.entries !== null && m.entries <= 0) return { kind: "no_entries" };
  if (alreadyToday) return { kind: "duplicate" };
  return { kind: "ok", entriesLeft: m.entries === null ? null : m.entries - 1 };
}

export function applyCheckIn(m: Member): Member {
  return m.entries === null ? m : { ...m, entries: Math.max(0, m.entries - 1) };
}

// ---------- Búsqueda de socios y validación ----------

/** Documento sin puntos, espacios ni guiones, en minúscula: "1.020 304-051" y "1020304051" son el mismo. */
export function normalizeDocument(value: string): string {
  return value.replace(/[\s.-]/g, "").toLowerCase();
}

export function findByCodeOrDocument(members: Member[], query: string): Member | undefined {
  const q = query.trim();
  if (!q) return undefined;
  const code = q.toUpperCase().replace(/\s/g, "");
  const doc = normalizeDocument(q);
  return members.find((m) => m.code === code || m.code === `S-${code.replace(/^S-?/, "").padStart(3, "0")}` || normalizeDocument(m.document) === doc);
}

/** Texto que lleva el QR del carné: el código del socio, tal como se escribe en Asistencia. */
export const carnetPayload = (m: Member) => m.code;

export function nextCode(members: Member[]): string {
  const max = members.reduce((acc, m) => Math.max(acc, Number(m.code.replace(/\D/g, "")) || 0), 0);
  return `S-${String(max + 1).padStart(3, "0")}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface MemberInput {
  name: string;
  document: string;
  phone: string;
  email: string;
}

export type FieldErrors = Partial<Record<string, string>>;

/** Reglas del formulario y de la importación. `excludeId`: el socio que se está editando. */
export function validateMember(input: MemberInput, members: Member[], excludeId?: string): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 3) errors.name = "Escribe el nombre completo (mínimo 3 letras).";
  else if (name.length > 80) errors.name = "El nombre es muy largo (máximo 80 caracteres).";

  const doc = normalizeDocument(input.document);
  if (!doc) errors.document = "Escribe el documento.";
  else if (!/^[a-z0-9]{5,15}$/.test(doc)) errors.document = "El documento debe tener entre 5 y 15 letras o números.";
  else {
    const dup = members.find((m) => m.id !== excludeId && normalizeDocument(m.document) === doc);
    if (dup) errors.document = `Ese documento ya pertenece a ${dup.name} (${dup.code}).`;
  }

  const phone = input.phone.trim();
  if (phone && !/^\+?\d{7,15}$/.test(phone.replace(/[\s()-]/g, ""))) errors.phone = "El teléfono debe tener entre 7 y 15 dígitos.";
  const email = input.email.trim();
  if (email && !EMAIL_RE.test(email)) errors.email = "El correo no parece válido (ejemplo: nombre@correo.com).";
  return errors;
}

export function validatePlan(input: { name: string; kind: PlanKind; days: number; entries: number; price: number }, plans: Plan[], excludeId?: string): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.name.trim();
  if (name.length < 3) errors.name = "Escribe un nombre de al menos 3 letras.";
  else if (plans.some((p) => p.id !== excludeId && p.name.toLowerCase() === name.toLowerCase())) errors.name = "Ya hay un plan con ese nombre.";
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > 730) errors.days = "La duración va de 1 a 730 días.";
  if (input.kind === "classes" && (!Number.isInteger(input.entries) || input.entries < 1 || input.entries > 200)) errors.entries = "Las entradas van de 1 a 200.";
  if (!Number.isInteger(input.price) || input.price < 1000 || input.price > 100_000_000) errors.price = "El precio debe ser un entero en pesos, mayor que $1.000.";
  return errors;
}

export function planSummary(p: Plan): string {
  const dur = p.days === 30 ? "1 mes" : p.days === 90 ? "3 meses" : p.days === 365 ? "1 año" : `${p.days} días`;
  return p.kind === "classes" ? `${p.entries} entradas, vigentes ${dur}` : dur;
}

// ---------- Panel y reportes ----------

export interface DashboardStats {
  active: number;
  expiringWeek: number;
  expired: number;
  frozen: number;
  incomeMonth: number;
  attendanceToday: number;
  joinedMonth: number;
  leftMonth: number;
}

export function dashboardStats(members: Member[], payments: Payment[], attendance: Attendance[], today: Day): DashboardStats {
  const month = monthOf(today);
  const count = (...s: Status[]) => members.filter((m) => s.includes(memberStatus(m, today))).length;
  return {
    active: count("active", "expiring"),
    expiringWeek: count("expiring"),
    expired: count("expired"),
    frozen: count("frozen"),
    incomeMonth: payments.filter((p) => monthOf(p.day) === month).reduce((s, p) => s + p.amount, 0),
    attendanceToday: attendance.filter((a) => a.day === today).length,
    joinedMonth: members.filter((m) => monthOf(m.joined) === month).length,
    leftMonth: members.filter((m) => m.leftAt && monthOf(m.leftAt) === month).length,
  };
}

export function incomeByMonth(payments: Payment[], today: Day, months = 6): { month: string; total: number; count: number }[] {
  return monthsBack(today, months).map((month) => {
    const list = payments.filter((p) => monthOf(p.day) === month);
    return { month, total: list.reduce((s, p) => s + p.amount, 0), count: list.length };
  });
}

/**
 * Retención de los últimos `window` días: de las membresías que se vencieron en ese lapso, cuántas se renovaron. Se
 * renovaron las que tienen un pago con `prevExpiry` dentro del lapso; se perdieron las que siguen vencidas con ese
 * vencimiento. Las congeladas o dadas de baja no cuentan en ninguno de los dos lados.
 */
export function retention(members: Member[], payments: Payment[], today: Day, window = 30): { due: number; renewed: number; rate: number | null } {
  const from = addDays(today, -window);
  const inWindow = (d: Day) => d >= from && d < today;
  const renewed = payments.filter((p) => p.prevExpiry && inWindow(p.prevExpiry)).length;
  const lost = members.filter((m) => !m.leftAt && !m.freezeSince && inWindow(m.expires) && !payments.some((p) => p.memberId === m.id && p.day >= m.expires)).length;
  const due = renewed + lost;
  return { due, renewed, rate: due ? Math.round((renewed / due) * 100) : null };
}

/** Entradas por día de la semana en las últimas `weeks` semanas (índice 0 = domingo). */
export function attendanceByWeekday(attendance: Attendance[], today: Day, weeks = 8): number[] {
  const from = addDays(today, -weeks * 7 + 1);
  const out = Array.from({ length: 7 }, () => 0);
  for (const a of attendance) if (a.day >= from && a.day <= today) out[weekdayOf(a.day)] += 1;
  return out;
}

// ---------- Avisos (simulados) ----------

export interface Notice {
  key: string;
  member: Member;
  daysLeft: number;
}

/** Quién recibiría un aviso: vence en `leadDays` o menos, o venció hace poco. Congelados y bajas no. */
export function buildNotices(members: Member[], settings: NoticeSettings, today: Day): Notice[] {
  return members
    .filter((m) => !m.leftAt && !m.freezeSince)
    .map((m) => ({ key: `${m.id}:${m.expires}`, member: m, daysLeft: daysLeft(m, today) }))
    .filter((n) => n.daysLeft <= settings.leadDays && n.daysLeft >= -NOTICE_GRACE)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.member.name.localeCompare(b.member.name, "es"));
}

export function renderNotice(template: string, m: Member, club: string): string {
  return template
    .replaceAll("{nombre}", m.name.split(" ")[0])
    .replaceAll("{plan}", m.planName)
    .replaceAll("{vence}", formatDayFull(m.expires))
    .replaceAll("{club}", club);
}

export function validateTemplate(template: string): string | null {
  const text = template.trim();
  if (!text) return "La plantilla no puede quedar vacía.";
  if (text.length > 400) return "La plantilla es muy larga (máximo 400 caracteres).";
  const unknown = (text.match(/\{[^}]*\}/g) ?? []).find((v) => !NOTICE_VARIABLES.includes(v));
  if (unknown) return `La variable ${unknown} no existe. Usa ${NOTICE_VARIABLES.join(", ")}.`;
  if (!text.includes("{vence}")) return "Incluye {vence} para que el socio sepa cuándo vence.";
  return null;
}

// ---------- Importación ----------

/** Fecha escrita como AAAA-MM-DD o DD/MM/AAAA (lo usual en Excel de Colombia). */
export function parseImportDay(raw: string): Day | null {
  const text = raw.trim();
  if (!text) return null;
  if (isDay(text)) return text;
  const m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(text);
  if (!m) return null;
  const day = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return isDay(day) ? day : null;
}

// ---------- Semilla ----------

export interface Seed {
  club: Club;
  plans: Plan[];
  members: Member[];
  payments: Payment[];
  attendance: Attendance[];
  notices: NoticeSettings;
  sent: string[];
}

export const DEFAULT_PLANS: Plan[] = [
  { id: "pl-mensual", name: "Mensual", kind: "time", days: 30, entries: 0, price: 90_000 },
  { id: "pl-trimestral", name: "Trimestral", kind: "time", days: 90, entries: 0, price: 240_000 },
  { id: "pl-anual", name: "Anual", kind: "time", days: 365, entries: 0, price: 850_000 },
  { id: "pl-clases", name: "Pase de 10 clases", kind: "classes", days: 60, entries: 10, price: 120_000 },
];

function rng(seed: number) {
  let r = seed;
  return () => {
    r = (r + 0x6d2b79f5) | 0;
    let t = Math.imul(r ^ (r >>> 15), 1 | r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Spec {
  name: string;
  document: string;
  plan: string;
  /** Vencimiento relativo a hoy, en días. */
  expires: number;
  /** Renovaciones anteriores (pagos previos al último). */
  history: number;
  entries?: number;
  frozenFor?: number;
  joinedThisMonth?: boolean;
  leftThisMonth?: boolean;
  left?: boolean;
  /** Probabilidad base de ir un día cualquiera. */
  freq: number;
}

const SPECS: Spec[] = [
  { name: "Laura Gómez Pardo", document: "1020304051", plan: "pl-anual", expires: 210, history: 1, freq: 0.7 },
  { name: "Andrés Rojas", document: "80123456", plan: "pl-trimestral", expires: 55, history: 2, freq: 0.6 },
  { name: "Camila Torres", document: "1037999210", plan: "pl-mensual", expires: 21, history: 3, freq: 0.5 },
  { name: "Jorge Méndez", document: "71650321", plan: "pl-trimestral", expires: 34, history: 1, freq: 0.4 },
  { name: "Natalia Herrera", document: "1128440015", plan: "pl-mensual", expires: 12, history: 4, freq: 0.65 },
  { name: "Sebastián Vargas", document: "1017220934", plan: "pl-anual", expires: 120, history: 0, freq: 0.55 },
  { name: "Mariana Castaño", document: "43987654", plan: "pl-mensual", expires: 5, history: 2, freq: 0.6 },
  { name: "Felipe Ospina", document: "98765432", plan: "pl-mensual", expires: 2, history: 5, freq: 0.5 },
  { name: "Isabela Moreno", document: "1036611222", plan: "pl-trimestral", expires: 0, history: 1, freq: 0.45 },
  { name: "Carolina Duque", document: "32145678", plan: "pl-mensual", expires: 6, history: 3, freq: 0.4 },
  { name: "Daniel Arango", document: "1152330987", plan: "pl-mensual", expires: -3, history: 2, freq: 0.5 },
  { name: "Valentina Ríos", document: "1000456789", plan: "pl-mensual", expires: -12, history: 1, freq: 0.4 },
  { name: "Esteban Cardona", document: "71778899", plan: "pl-trimestral", expires: -25, history: 0, freq: 0.3 },
  { name: "Paula Jaramillo", document: "1022987654", plan: "pl-trimestral", expires: 40, history: 1, freq: 0.3, frozenFor: 4 },
  { name: "Mateo Restrepo", document: "1040123123", plan: "pl-mensual", expires: 18, history: 2, freq: 0.3, frozenFor: 10 },
  { name: "Juliana Salazar", document: "1053112233", plan: "pl-clases", expires: 30, history: 1, entries: 7, freq: 0.25 },
  { name: "Camilo Ortega", document: "1088776655", plan: "pl-clases", expires: 9, history: 0, entries: 2, freq: 0.25 },
  { name: "Luisa Fernanda Mejía", document: "1019001900", plan: "pl-clases", expires: 14, history: 2, entries: 0, freq: 0.2 },
  { name: "Tomás Bedoya", document: "1007654321", plan: "pl-mensual", expires: 27, history: 0, joinedThisMonth: true, freq: 0.5 },
  { name: "Sara Ceballos", document: "1020555666", plan: "pl-mensual", expires: 25, history: 0, joinedThisMonth: true, freq: 0.5 },
  { name: "Ricardo Pineda", document: "70555444", plan: "pl-mensual", expires: -6, history: 3, left: true, leftThisMonth: true, freq: 0.3 },
  { name: "Gloria Zapata", document: "42888777", plan: "pl-mensual", expires: -60, history: 4, left: true, freq: 0.3 },
];

/** Datos de ejemplo, relativos a `today`. Con "Empezar vacío" quedan solo los planes y la configuración. */
export function buildSeed(now: number = Date.now()): Seed {
  const today = dayKey(now);
  const base = { club: { name: CLUB, address: "Carrera 43A # 12-30, Medellín", phone: "604 555 0142" }, plans: DEFAULT_PLANS, notices: { leadDays: 7, template: DEFAULT_TEMPLATE }, sent: [] as string[] };
  if (isBlankStart(SLUG)) return { ...base, club: { name: "Mi club", address: "", phone: "" }, members: [], payments: [], attendance: [] };

  const rand = rng(20261207);
  const planOf = (id: string) => DEFAULT_PLANS.find((p) => p.id === id)!;
  const members: Member[] = [];
  const payments: Payment[] = [];
  const firstOfMonth = monthStart(today);

  SPECS.forEach((s, i) => {
    const plan = planOf(s.plan);
    let expires = addDays(today, s.expires);
    // Congelada: el vencimiento guardado es el de antes de congelar; los días congelados se suman al reactivar.
    const freezeSince = s.frozenFor ? addDays(today, -s.frozenFor) : null;
    let lastPaid = addDays(expires, -plan.days);
    if (s.joinedThisMonth) {
      lastPaid = firstOfMonth;
      expires = addDays(lastPaid, plan.days);
    }
    if (lastPaid > today) lastPaid = today;
    const leftAt = s.left ? (s.leftThisMonth ? firstOfMonth : addDays(today, -45)) : null;
    const id = `m-${i + 1}`;
    const code = `S-${String(i + 1).padStart(3, "0")}`;
    const days = Array.from({ length: s.history + 1 }, (_, k) => addDays(lastPaid, -plan.days * k)).reverse();
    const joined = s.joinedThisMonth ? firstOfMonth : days[0];
    days.forEach((day, k) => {
      payments.push({
        id: `pg-${i + 1}-${k}`,
        number: 0,
        memberId: id,
        memberName: s.name,
        planName: plan.name,
        amount: plan.price,
        method: (["cash", "transfer", "card"] as Method[])[(i + k) % 3],
        day,
        prevExpiry: null,
        newExpiry: addDays(day, plan.days),
        entriesAfter: plan.kind === "classes" ? plan.entries : null,
      });
    });
    members.push({
      id,
      code,
      name: s.name,
      document: s.document,
      phone: `30${(i % 9) + 1} 555 ${String(100 + i * 7).padStart(4, "0")}`,
      email: i % 3 === 0 ? `${s.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")}@ejemplo.com` : "",
      notes: i === 0 ? "Entrena en la mañana." : "",
      planId: plan.id,
      planName: plan.name,
      expires,
      entries: plan.kind === "classes" ? (s.entries ?? plan.entries) : null,
      freezeSince,
      joined,
      leftAt,
    });
  });

  // Números de comprobante en orden cronológico; el prevExpiry de cada pago es el vencimiento del pago anterior.
  payments.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  payments.forEach((p, i) => (p.number = i + 1));
  const lastByMember = new Map<string, Payment>();
  for (const p of payments) {
    const before = lastByMember.get(p.memberId);
    p.prevExpiry = before ? before.newExpiry : null;
    lastByMember.set(p.memberId, p);
  }
  // El último pago de cada socio coincide con su vencimiento actual.
  for (const m of members) {
    const last = lastByMember.get(m.id);
    if (last && last.newExpiry !== m.expires) last.newExpiry = m.expires;
  }

  const attendance: Attendance[] = [];
  const startMs = new Date(now);
  startMs.setHours(0, 0, 0, 0);
  const weekdayWeight = [0.35, 1, 1, 0.95, 0.9, 0.8, 0.6];
  for (const [i, s] of SPECS.entries()) {
    const m = members[i];
    for (let back = 56; back >= 1; back--) {
      const day = addDays(today, -back);
      if (day < m.joined || day > m.expires || (m.leftAt && day >= m.leftAt)) continue;
      if (m.freezeSince && day >= m.freezeSince) continue;
      if (rand() > s.freq * weekdayWeight[weekdayOf(day)]) continue;
      const at = startMs.getTime() - back * DAY_MS + (6 + Math.floor(rand() * 14)) * 3_600_000 + Math.floor(rand() * 60) * 60_000;
      attendance.push({ id: `a-${attendance.length + 1}`, memberId: m.id, day, at });
    }
  }
  // Hoy: unos cuantos socios al día ya entraron.
  members
    .filter((m) => memberStatus(m, today) === "active")
    .slice(0, 5)
    .forEach((m, k) => attendance.push({ id: `a-${attendance.length + 1}`, memberId: m.id, day: today, at: startMs.getTime() + (6 + k) * 3_600_000 + k * 7 * 60_000 }));

  return { ...base, members, payments, attendance };
}

export function newMember(input: MemberInput & { notes: string }, plan: Plan | null, members: Member[], today: Day): Member {
  return {
    id: uid("m"),
    code: nextCode(members),
    name: input.name.trim().replace(/\s+/g, " "),
    document: input.document.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    notes: input.notes.trim().slice(0, 500),
    planId: plan?.id ?? "",
    planName: plan?.name ?? "Sin plan",
    // Sin pago registrado queda vencida desde ayer, hasta que se cobre.
    expires: addDays(today, -1),
    entries: plan?.kind === "classes" ? 0 : null,
    freezeSince: null,
    joined: today,
    leftAt: null,
  };
}
