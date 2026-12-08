import { parseNumber } from "@/demos/kit/csvImport";
import { isBlankStart, uid } from "@/demos/kit/storage";
import type { Tone } from "@/demos/kit/ui";

/**
 * Tipos, semilla y reglas de negocio de Cartera (sin componentes). Todo en funciones puras:
 * - Los valores son pesos COP enteros (sin decimales, así que no hay errores de redondeo).
 * - Las fechas son días calendario "AAAA-MM-DD", no instantes: no dependen de la zona horaria ni del horario de verano.
 */

export const SLUG = "cartera";
/** Nombre por defecto del negocio (ficticio). */
export const BUSINESS = "Distribuidora Aurora";

/** Día calendario, "AAAA-MM-DD". */
export type Day = string;

export interface Debtor {
  id: string;
  name: string;
  /** NIT o cédula, tal como la escribe el usuario. */
  document: string;
  phone: string;
}

export interface Payment {
  id: string;
  date: Day;
  amount: number;
  note: string;
}

export interface Voided {
  reason: string;
  date: Day;
}

export interface Invoice {
  id: string;
  /** Consecutivo visible: CC-0001. */
  number: number;
  debtorId: string;
  concept: string;
  amount: number;
  issued: Day;
  due: Day;
  payments: Payment[];
  voided?: Voided;
}

export type Status = "al_dia" | "por_vencer" | "vencida" | "pagada" | "anulada";

export const STATUS_LABEL: Record<Status, string> = {
  al_dia: "Al día",
  por_vencer: "Por vencer",
  vencida: "Vencida",
  pagada: "Pagada",
  anulada: "Anulada",
};

export const STATUS_TONE: Record<Status, Tone> = {
  al_dia: "success",
  por_vencer: "warning",
  vencida: "danger",
  pagada: "brand",
  anulada: "neutral",
};

/** Una cuenta con vencimiento en los próximos días se considera "por vencer". */
export const DUE_SOON_DAYS = 7;

/* ───────────────────────────── Fechas ───────────────────────────── */

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Días desde 1970-01-01 (UTC) de un día calendario, o null si no es una fecha real ("2026-02-30"). */
export function dayNumber(day: Day): number | null {
  const m = DAY_RE.exec(day);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return ms / DAY_MS;
}

export function isValidDay(day: string): boolean {
  return dayNumber(day) !== null;
}

function fromDayNumber(n: number): Day {
  const d = new Date(n * DAY_MS);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(day: Day, days: number): Day {
  const n = dayNumber(day);
  if (n === null) throw new Error(`Fecha inválida: ${day}`);
  return fromDayNumber(n + days);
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

/** Lee una fecha escrita como AAAA-MM-DD o como D/M/AAAA (Excel es-CO). Devuelve null si no es válida. */
export function parseDayText(text: string): Day | null {
  const t = text.trim();
  if (isValidDay(t)) return t;
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(t);
  if (!m) return null;
  const day = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return isValidDay(day) ? day : null;
}

const dayFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayShortFormat = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("es-CO", { month: "short", year: "numeric", timeZone: "UTC" });

export function formatDay(day: Day, withYear = true): string {
  const n = dayNumber(day);
  if (n === null) return day;
  return (withYear ? dayFormat : dayShortFormat).format(new Date(n * DAY_MS));
}

/** "AAAA-MM" → "dic 2026". */
export function formatMonth(month: string): string {
  const n = dayNumber(`${month}-01`);
  return n === null ? month : monthFormat.format(new Date(n * DAY_MS));
}

/** Texto de plazo: "vence hoy", "vence en 3 días", "venció hace 5 días". */
export function duePhrase(daysToDue: number): string {
  if (daysToDue === 0) return "vence hoy";
  if (daysToDue === 1) return "vence mañana";
  if (daysToDue > 1) return `vence en ${daysToDue} días`;
  if (daysToDue === -1) return "venció ayer";
  return `venció hace ${-daysToDue} días`;
}

/* ─────────────────────── Saldos, abonos y estados ─────────────────────── */

export function paidTotal(invoice: Invoice): number {
  return invoice.payments.reduce((sum, p) => sum + p.amount, 0);
}

/** Lo que falta por cobrar. Una cuenta anulada ya no se cobra: saldo 0. */
export function balance(invoice: Invoice): number {
  if (invoice.voided) return 0;
  return Math.max(0, invoice.amount - paidTotal(invoice));
}

export function isOpen(invoice: Invoice): boolean {
  return balance(invoice) > 0;
}

export function statusOf(invoice: Invoice, today: Day): Status {
  if (invoice.voided) return "anulada";
  if (balance(invoice) === 0) return "pagada";
  const toDue = daysBetween(today, invoice.due);
  if (toDue < 0) return "vencida";
  if (toDue <= DUE_SOON_DAYS) return "por_vencer";
  return "al_dia";
}

/** Días transcurridos desde la emisión (nunca negativos). */
export function ageDays(invoice: Invoice, today: Day): number {
  return Math.max(0, daysBetween(invoice.issued, today));
}

export function invoiceCode(number: number): string {
  return `CC-${String(number).padStart(4, "0")}`;
}

/** Valor entero en pesos desde lo que escribe la persona ("1.250.000", "$ 800000"). Null si no es un entero. */
export function parseAmount(text: string): number | null {
  const value = parseNumber(text);
  if (value === null || !Number.isInteger(value)) return null;
  return value;
}

export const MAX_AMOUNT = 9_999_999_999;

export interface PaymentDraft {
  amount: string;
  date: string;
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** Valida un abono contra el saldo de la cuenta. Devuelve los errores por campo (vacío si es válido). */
export function validatePayment(invoice: Invoice, draft: PaymentDraft, today: Day, money: (n: number) => string): FieldErrors<"amount" | "date"> {
  const errors: FieldErrors<"amount" | "date"> = {};
  const left = balance(invoice);
  if (invoice.voided) {
    errors.amount = "La cuenta está anulada: no recibe abonos.";
    return errors;
  }
  if (left === 0) {
    errors.amount = "La cuenta ya está pagada: no queda saldo.";
    return errors;
  }
  if (!draft.amount.trim()) errors.amount = "Escribe el valor del abono.";
  else {
    const amount = parseAmount(draft.amount);
    if (amount === null || amount <= 0) errors.amount = "El abono debe ser un valor mayor que cero, en pesos enteros.";
    else if (amount > left) errors.amount = `El abono no puede superar el saldo (${money(left)}).`;
  }
  if (!isValidDay(draft.date)) errors.date = "Elige una fecha válida.";
  else if (draft.date < invoice.issued) errors.date = "El abono no puede ser anterior a la emisión de la cuenta.";
  else if (draft.date > today) errors.date = "La fecha del abono no puede ser futura.";
  return errors;
}

/** Registra un abono (ya validado). No muta la cuenta. */
export function addPayment(invoice: Invoice, payment: Payment): Invoice {
  return { ...invoice, payments: [...invoice.payments, payment] };
}

/** "Marcar pagada": un abono por todo el saldo, en la fecha indicada. Null si no hay saldo. */
export function settlePayment(invoice: Invoice, date: Day, id: string): Payment | null {
  const left = balance(invoice);
  if (left === 0) return null;
  return { id, date: date < invoice.issued ? invoice.issued : date, amount: left, note: "Pago del saldo" };
}

/** Anular exige un motivo y que la cuenta no tenga abonos (el dinero ya recibido no se borra del libro). */
export function validateVoid(invoice: Invoice, reason: string): string | null {
  if (invoice.voided) return "La cuenta ya está anulada.";
  if (invoice.payments.length > 0) return "Una cuenta con abonos no se anula: ya hay dinero registrado en ella.";
  if (reason.trim().length < 5) return "Cuenta por qué se anula (mínimo 5 letras).";
  if (reason.trim().length > 200) return "El motivo es muy largo (máximo 200 caracteres).";
  return null;
}

export interface InvoiceDraft {
  debtorId: string;
  concept: string;
  amount: string;
  issued: string;
  due: string;
}

export function validateInvoice(draft: InvoiceDraft, debtors: Debtor[], today: Day): FieldErrors<keyof InvoiceDraft> {
  const errors: FieldErrors<keyof InvoiceDraft> = {};
  if (!draft.debtorId || !debtors.some((d) => d.id === draft.debtorId)) errors.debtorId = "Elige el cliente que debe.";
  const concept = draft.concept.trim();
  if (concept.length < 3) errors.concept = "Describe el concepto (mínimo 3 letras).";
  else if (concept.length > 120) errors.concept = "El concepto es muy largo (máximo 120 caracteres).";
  const amount = parseAmount(draft.amount);
  if (!draft.amount.trim()) errors.amount = "Escribe el valor de la cuenta.";
  else if (amount === null || amount <= 0) errors.amount = "El valor debe ser mayor que cero, en pesos enteros.";
  else if (amount > MAX_AMOUNT) errors.amount = "El valor es demasiado grande para la demo.";
  if (!isValidDay(draft.issued)) errors.issued = "Elige una fecha de emisión válida.";
  else if (draft.issued > today) errors.issued = "La emisión no puede ser futura.";
  if (!isValidDay(draft.due)) errors.due = "Elige una fecha de vencimiento válida.";
  else if (isValidDay(draft.issued) && draft.due < draft.issued) errors.due = "El vencimiento no puede ser anterior a la emisión.";
  return errors;
}

export interface DebtorDraft {
  name: string;
  document: string;
  phone: string;
}

/** Cédula o NIT: entre 6 y 12 dígitos; se aceptan puntos, guiones y espacios. */
export function documentDigits(document: string): string {
  return document.replace(/\D/g, "");
}

export function phoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("57") ? digits.slice(2) : digits;
}

export function validateDebtor(draft: DebtorDraft, debtors: Debtor[], editingId?: string): FieldErrors<keyof DebtorDraft> {
  const errors: FieldErrors<keyof DebtorDraft> = {};
  if (draft.name.trim().length < 3) errors.name = "Escribe el nombre del cliente (mínimo 3 letras).";
  else if (draft.name.trim().length > 80) errors.name = "El nombre es muy largo (máximo 80 caracteres).";
  const doc = documentDigits(draft.document);
  if (!draft.document.trim()) errors.document = "Escribe el NIT o la cédula.";
  else if (/[^\d\s.-]/.test(draft.document) || doc.length < 6 || doc.length > 12) errors.document = "El documento debe tener entre 6 y 12 dígitos.";
  else if (debtors.some((d) => d.id !== editingId && documentDigits(d.document) === doc)) errors.document = "Ya hay un cliente con ese documento.";
  const phone = phoneDigits(draft.phone);
  if (!draft.phone.trim()) errors.phone = "Escribe un teléfono de contacto.";
  else if (/[^\d\s+()-]/.test(draft.phone) || phone.length < 7 || phone.length > 10) errors.phone = "El teléfono debe tener entre 7 y 10 dígitos.";
  return errors;
}

/** Consecutivo siguiente: nunca se reutiliza un número, aunque la cuenta se anule. */
export function nextNumber(invoices: Invoice[]): number {
  return invoices.reduce((max, i) => Math.max(max, i.number), 0) + 1;
}

/* ───────────────────── Resúmenes: panel y reportes ───────────────────── */

export interface Bucket {
  id: "0-30" | "31-60" | "61-90" | "90+";
  label: string;
  from: number;
  to: number;
}

export const BUCKETS: Bucket[] = [
  { id: "0-30", label: "0 a 30 días", from: 0, to: 30 },
  { id: "31-60", label: "31 a 60 días", from: 31, to: 60 },
  { id: "61-90", label: "61 a 90 días", from: 61, to: 90 },
  { id: "90+", label: "Más de 90 días", from: 91, to: Infinity },
];

export function bucketOf(age: number): Bucket {
  return BUCKETS.find((b) => age >= b.from && age <= b.to) ?? BUCKETS[BUCKETS.length - 1];
}

export interface AgingRow {
  bucket: Bucket;
  amount: number;
  count: number;
}

/** Antigüedad de la cartera: el saldo abierto repartido por los días transcurridos desde la emisión. */
export function agingBuckets(invoices: Invoice[], today: Day): AgingRow[] {
  const rows: AgingRow[] = BUCKETS.map((bucket) => ({ bucket, amount: 0, count: 0 }));
  for (const inv of invoices) {
    const left = balance(inv);
    if (left === 0) continue;
    const row = rows.find((r) => r.bucket.id === bucketOf(ageDays(inv, today)).id);
    if (!row) continue;
    row.amount += left;
    row.count += 1;
  }
  return rows;
}

export function totalReceivable(invoices: Invoice[]): number {
  return invoices.reduce((sum, i) => sum + balance(i), 0);
}

export function totalOverdue(invoices: Invoice[], today: Day): number {
  return invoices.reduce((sum, i) => (statusOf(i, today) === "vencida" ? sum + balance(i) : sum), 0);
}

/** Todos los abonos de cuentas no anuladas, con su cuenta. */
function allPayments(invoices: Invoice[]): Payment[] {
  return invoices.filter((i) => !i.voided).flatMap((i) => i.payments);
}

export function collectedInMonth(invoices: Invoice[], month: string): number {
  return allPayments(invoices).reduce((sum, p) => (p.date.startsWith(month) ? sum + p.amount : sum), 0);
}

export interface MonthTotal {
  month: string;
  amount: number;
}

/** Cobrado por mes de los últimos `count` meses, del más viejo al actual. */
export function collectedByMonth(invoices: Invoice[], today: Day, count = 6): MonthTotal[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const result: MonthTotal[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const index = year * 12 + (month - 1) - i;
    const key = `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
    result.push({ month: key, amount: collectedInMonth(invoices, key) });
  }
  return result;
}

export interface DebtorSummary {
  debtor: Debtor;
  balance: number;
  overdue: number;
  openCount: number;
  totalCount: number;
  /** Antigüedad de la cuenta abierta más vieja, en días (0 si no debe nada). */
  oldestAge: number;
}

export function debtorSummary(debtor: Debtor, invoices: Invoice[], today: Day): DebtorSummary {
  const mine = invoices.filter((i) => i.debtorId === debtor.id);
  const open = mine.filter(isOpen);
  return {
    debtor,
    balance: totalReceivable(mine),
    overdue: totalOverdue(mine, today),
    openCount: open.length,
    totalCount: mine.length,
    oldestAge: open.reduce((max, i) => Math.max(max, ageDays(i, today)), 0),
  };
}

/** Los clientes que más deben, de mayor a menor saldo. */
export function topDebtors(debtors: Debtor[], invoices: Invoice[], today: Day, limit = 5): DebtorSummary[] {
  return debtors
    .map((d) => debtorSummary(d, invoices, today))
    .filter((s) => s.balance > 0)
    .sort((a, b) => b.balance - a.balance || a.debtor.name.localeCompare(b.debtor.name, "es"))
    .slice(0, limit);
}

/** Cuentas abiertas que vencen hoy o en los próximos 7 días, la más próxima primero. */
export interface Statement {
  debtor: Debtor;
  /** Cuentas con saldo, las que vencen primero arriba. */
  open: Invoice[];
  balance: number;
  overdue: number;
  /** Lo que ya abonó el cliente en las cuentas anuladas o no: todo lo pagado en cuentas vigentes. */
  paid: number;
  aging: AgingRow[];
  /** Últimos abonos, del más reciente al más antiguo. */
  payments: { invoice: Invoice; payment: Payment }[];
}

/** Estado de cuenta de un cliente: lo que debe, lo vencido, su antigüedad y sus últimos abonos. */
export function statementOf(debtor: Debtor, invoices: Invoice[], today: Day, paymentLimit = 8): Statement {
  const mine = invoices.filter((i) => i.debtorId === debtor.id && !i.voided);
  const open = mine.filter(isOpen).sort((a, b) => a.due.localeCompare(b.due) || a.number - b.number);
  const payments = mine
    .flatMap((invoice) => invoice.payments.map((payment) => ({ invoice, payment })))
    .sort((a, b) => b.payment.date.localeCompare(a.payment.date) || b.invoice.number - a.invoice.number)
    .slice(0, paymentLimit);
  return {
    debtor,
    open,
    balance: open.reduce((sum, i) => sum + balance(i), 0),
    overdue: open.filter((i) => statusOf(i, today) === "vencida").reduce((sum, i) => sum + balance(i), 0),
    paid: mine.reduce((sum, i) => sum + paidTotal(i), 0),
    aging: agingBuckets(open, today),
    payments,
  };
}

export function dueThisWeek(invoices: Invoice[], today: Day): Invoice[] {
  return invoices.filter((i) => isOpen(i) && statusOf(i, today) === "por_vencer").sort((a, b) => a.due.localeCompare(b.due) || a.number - b.number);
}

/** Pone una cuenta con el cliente al que le debe, para listas y exportes. */
export function debtorName(debtors: Debtor[], id: string): string {
  return debtors.find((d) => d.id === id)?.name ?? "Cliente eliminado";
}

/* ───────────────────────── Recordatorios simulados ───────────────────────── */

export type ReminderTone = "amable" | "firme" | "ultimo";

export const TONE_LABEL: Record<ReminderTone, string> = {
  amable: "Amable",
  firme: "Firme",
  ultimo: "Último aviso",
};

export interface ReminderRule {
  id: string;
  /** Días respecto al vencimiento: negativo = antes, 0 = el mismo día, positivo = después. */
  offset: number;
  tone: ReminderTone;
}

export interface ReminderSettings {
  enabled: boolean;
  rules: ReminderRule[];
  templates: Record<ReminderTone, string>;
}

export const TEMPLATE_VARIABLES = ["{cliente}", "{numero}", "{concepto}", "{saldo}", "{vencimiento}", "{plazo}", "{negocio}"];

export const DEFAULT_TEMPLATES: Record<ReminderTone, string> = {
  amable: "Hola {cliente}, te escribimos de {negocio}. Te recordamos con cariño que la cuenta {numero} ({concepto}) por {saldo} {plazo}. Si ya la pagaste, ignora este mensaje. ¡Gracias!",
  firme: "Hola {cliente}. La cuenta {numero} de {negocio} por {saldo} {plazo} ({vencimiento}). Necesitamos que nos confirmes la fecha de pago esta semana. Gracias por tu atención.",
  ultimo: "{cliente}: este es el último aviso por la cuenta {numero} ({concepto}) de {negocio}, por {saldo}, que {plazo}. Comunícate hoy para acordar el pago antes de suspender el crédito.",
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: true,
  rules: [
    { id: "r-1", offset: -3, tone: "amable" },
    { id: "r-2", offset: 3, tone: "firme" },
    { id: "r-3", offset: 15, tone: "ultimo" },
  ],
  templates: DEFAULT_TEMPLATES,
};

export function offsetLabel(offset: number): string {
  if (offset === 0) return "El día del vencimiento";
  return offset < 0 ? `${-offset} ${-offset === 1 ? "día" : "días"} antes` : `${offset} ${offset === 1 ? "día" : "días"} después`;
}

/** Reemplaza las variables de la plantilla con los datos de la cuenta. */
export function renderTemplate(template: string, invoice: Invoice, debtor: Debtor | undefined, business: string, today: Day, money: (n: number) => string): string {
  const values: Record<string, string> = {
    "{cliente}": debtor?.name ?? "cliente",
    "{numero}": invoiceCode(invoice.number),
    "{concepto}": invoice.concept,
    "{saldo}": money(balance(invoice)),
    "{vencimiento}": formatDay(invoice.due),
    "{plazo}": duePhrase(daysBetween(today, invoice.due)),
    "{negocio}": business,
  };
  return template.replace(/\{[^}]*\}/g, (v) => values[v] ?? v);
}

export function validateTemplate(text: string): string | null {
  const t = text.trim();
  if (!t) return "La plantilla no puede quedar vacía.";
  if (t.length > 500) return "La plantilla es muy larga (máximo 500 caracteres).";
  const unknown = (t.match(/\{[^}]*\}/g) ?? []).find((v) => !TEMPLATE_VARIABLES.includes(v));
  if (unknown) return `La variable ${unknown} no existe. Usa ${TEMPLATE_VARIABLES.join(", ")}.`;
  if (!t.includes("{saldo}")) return "Incluye {saldo} para que el cliente sepa cuánto debe.";
  return null;
}

export function validateRules(rules: ReminderRule[]): string | null {
  if (rules.length === 0) return "Agrega al menos un aviso o desactiva los recordatorios.";
  if (rules.length > 6) return "Son demasiados avisos: máximo 6.";
  for (const r of rules) {
    if (!Number.isInteger(r.offset) || Math.abs(r.offset) > 365) return "Los días deben ser un número entero entre 0 y 365.";
  }
  if (new Set(rules.map((r) => r.offset)).size !== rules.length) return "Dos avisos caen el mismo día: cambia uno.";
  return null;
}

export type OutboxState = "listo" | "programado" | "enviado";

export const OUTBOX_LABEL: Record<OutboxState, string> = {
  listo: "Listo para enviar",
  programado: "Programado",
  enviado: "Enviado (simulado)",
};

export interface OutboxItem {
  /** `${cuenta}:${aviso}`, también la clave del registro de enviados. */
  key: string;
  invoice: Invoice;
  debtor: Debtor | undefined;
  rule: ReminderRule;
  sendOn: Day;
  state: OutboxState;
}

export interface SentEntry {
  key: string;
  at: Day;
}

/**
 * Bandeja de recordatorios de las cuentas abiertas. Cada aviso cae en `vencimiento + días`. Los que ya tocaban y
 * no se enviaron quedan "listos", pero solo el más reciente por cuenta (los anteriores ya no tienen sentido);
 * los que aún no llegan, "programados"; y los que se simuló enviar, "enviados". Nunca se envía nada real.
 */
export function buildOutbox(settings: ReminderSettings, invoices: Invoice[], debtors: Debtor[], sent: SentEntry[], today: Day): OutboxItem[] {
  if (!settings.enabled) return [];
  const sentKeys = new Set(sent.map((s) => s.key));
  const items: OutboxItem[] = [];
  for (const invoice of invoices) {
    if (!isOpen(invoice)) continue;
    const debtor = debtors.find((d) => d.id === invoice.debtorId);
    const planned = settings.rules
      .map((rule) => ({ rule, sendOn: addDays(invoice.due, rule.offset), key: `${invoice.id}:${rule.id}` }))
      .sort((a, b) => a.sendOn.localeCompare(b.sendOn));
    const lastSentOn = planned.filter((p) => sentKeys.has(p.key)).reduce((max, p) => (p.sendOn > max ? p.sendOn : max), "");
    const pastUnsent = planned.filter((p) => p.sendOn <= today && !sentKeys.has(p.key));
    const current = pastUnsent[pastUnsent.length - 1];
    for (const p of planned) {
      let state: OutboxState | null = null;
      if (sentKeys.has(p.key)) state = "enviado";
      else if (p.sendOn > today) state = "programado";
      else if (p === current && p.sendOn > lastSentOn) state = "listo";
      if (state) items.push({ key: p.key, invoice, debtor, rule: p.rule, sendOn: p.sendOn, state });
    }
  }
  return items.sort((a, b) => a.sendOn.localeCompare(b.sendOn) || a.invoice.number - b.invoice.number);
}

/* ───────────────────────────── Importar CSV ───────────────────────────── */

export interface ImportRecord {
  name: string;
  document: string;
  phone: string;
  concept: string;
  amount: number;
  issued: Day;
  due: Day;
}

export type ImportValues = Record<"cliente" | "documento" | "telefono" | "concepto" | "valor" | "emision" | "vencimiento", string>;

function normName(name: string) {
  return name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Busca al cliente por documento y, si no hay, por nombre. */
export function findDebtor(debtors: Debtor[], name: string, document: string): Debtor | undefined {
  const doc = documentDigits(document);
  if (doc) {
    const byDoc = debtors.find((d) => documentDigits(d.document) === doc);
    if (byDoc) return byDoc;
  }
  const n = normName(name);
  return n ? debtors.find((d) => normName(d.name) === n) : undefined;
}

/** Valida una fila del CSV de cuentas. Un cliente que no existe se crea, así que necesita documento y teléfono. */
export function validateImportRow(values: ImportValues, debtors: Debtor[], today: Day): { ok: true; record: ImportRecord } | { ok: false; error: string } {
  const name = values.cliente.trim();
  const concept = values.concepto.trim();
  if (name.length < 3) return { ok: false, error: "El nombre del cliente es muy corto" };
  if (concept.length < 3 || concept.length > 120) return { ok: false, error: "El concepto debe tener entre 3 y 120 caracteres" };
  const amount = parseAmount(values.valor);
  if (amount === null || amount <= 0 || amount > MAX_AMOUNT) return { ok: false, error: `El valor "${values.valor}" no es un entero en pesos mayor que cero` };
  const issued = parseDayText(values.emision);
  if (!issued) return { ok: false, error: `La emisión "${values.emision}" no es una fecha válida (usa AAAA-MM-DD o D/M/AAAA)` };
  if (issued > today) return { ok: false, error: "La emisión no puede ser futura" };
  const due = parseDayText(values.vencimiento);
  if (!due) return { ok: false, error: `El vencimiento "${values.vencimiento}" no es una fecha válida (usa AAAA-MM-DD o D/M/AAAA)` };
  if (due < issued) return { ok: false, error: "El vencimiento es anterior a la emisión" };
  const existing = findDebtor(debtors, name, values.documento);
  if (!existing) {
    const problems = validateDebtor({ name, document: values.documento, phone: values.telefono }, debtors);
    if (problems.document || problems.phone) return { ok: false, error: `Cliente nuevo: ${problems.document ?? problems.phone}` };
  }
  return { ok: true, record: { name, document: values.documento.trim(), phone: values.telefono.trim(), concept, amount, issued, due } };
}

/** Aplica las filas validadas: reutiliza clientes que ya existen, crea los nuevos y numera las cuentas en orden. */
export function applyImport(records: ImportRecord[], debtors: Debtor[], invoices: Invoice[], makeId: (prefix: string) => string): { debtors: Debtor[]; invoices: Invoice[] } {
  const nextDebtors = [...debtors];
  const nextInvoices = [...invoices];
  let number = nextNumber(invoices);
  for (const r of records) {
    let debtor = findDebtor(nextDebtors, r.name, r.document);
    if (!debtor) {
      debtor = { id: makeId("d"), name: r.name, document: r.document, phone: r.phone };
      nextDebtors.push(debtor);
    }
    nextInvoices.push({ id: makeId("i"), number: number++, debtorId: debtor.id, concept: r.concept, amount: r.amount, issued: r.issued, due: r.due, payments: [] });
  }
  return { debtors: nextDebtors, invoices: nextInvoices };
}

/* ─────────────────────────────── Semilla ─────────────────────────────── */

export interface Seed {
  debtors: Debtor[];
  invoices: Invoice[];
  reminders: ReminderSettings;
  sent: SentEntry[];
  business: { name: string };
}

/** Datos de ejemplo ficticios, con fechas relativas a hoy para que siempre haya de todo. */
export function buildSeed(now = Date.now()): Seed {
  const today = toDay(now);
  const business = { name: BUSINESS };
  if (isBlankStart(SLUG)) return { debtors: [], invoices: [], reminders: DEFAULT_REMINDERS, sent: [], business };

  const at = (offset: number) => addDays(today, offset);
  const debtors: Debtor[] = [
    { id: "d-1", name: "Tienda Doña Rosa", document: "900.123.456-1", phone: "300 555 0101" },
    { id: "d-2", name: "Minimercado Los Naranjos", document: "900.234.567-2", phone: "310 555 0102" },
    { id: "d-3", name: "Panadería El Trigal", document: "901.345.678-3", phone: "315 555 0103" },
    { id: "d-4", name: "Restaurante Sabor Casero", document: "900.456.789-4", phone: "320 555 0104" },
    { id: "d-5", name: "Cafetería Punto Dulce", document: "52.345.678", phone: "300 555 0105" },
    { id: "d-6", name: "Tienda Los Arrayanes", document: "79.456.789", phone: "311 555 0106" },
    { id: "d-7", name: "Tienda El Vecino", document: "1.020.345.678", phone: "312 555 0107" },
  ];

  let n = 0;
  const inv = (debtorId: string, concept: string, amount: number, issued: number, due: number, payments: [number, number, string?][] = [], voided?: Voided): Invoice => {
    n += 1;
    return {
      id: `i-${n}`,
      number: n,
      debtorId,
      concept,
      amount,
      issued: at(issued),
      due: at(due),
      payments: payments.map(([offset, value, note], k) => ({ id: `p-${n}-${k}`, date: at(offset), amount: value, note: note ?? "" })),
      voided,
    };
  };

  const invoices: Invoice[] = [
    inv("d-6", "Surtido general", 1_150_000, -128, -98, [[-95, 400_000, "Abono en efectivo"]]),
    inv("d-2", "Pedido de aseo", 2_300_000, -110, -80),
    inv("d-1", "Pedido de abarrotes", 1_850_000, -75, -45, [[-50, 500_000, "Transferencia"]]),
    inv("d-4", "Pedido mensual", 2_750_000, -62, -32, [[-2, 1_000_000, "Transferencia"]]),
    inv("d-3", "Pedido quincenal", 760_000, -66, -36, [[-34, 760_000, "Pago completo"]]),
    inv("d-7", "Abarrotes", 520_000, -40, -10, [[-1, 200_000, "Abono en efectivo"]]),
    inv("d-2", "Bebidas, 2 cajas", 980_000, -35, -5, [[-12, 300_000, "Transferencia"]]),
    inv("d-3", "Harina y azúcar", 1_420_000, -20, 5),
    inv("d-4", "Carnes y verduras", 3_200_000, -28, 2),
    inv("d-4", "Bebidas", 640_000, -6, 4),
    inv("d-5", "Café y desayunos", 890_000, -8, 22),
    inv("d-1", "Pedido de lácteos", 640_000, -12, 18),
    inv("d-5", "Pedido navideño", 1_600_000, -3, 27),
    inv("d-6", "Pedido duplicado", 450_000, -30, 0, [], { reason: "Pedido registrado dos veces", date: at(-29) }),
  ];

  // Lo que ya se "envió": el aviso de 3 días antes de la cuenta de Doña Rosa, para que la bandeja muestre los tres estados.
  const sent: SentEntry[] = [{ key: "i-3:r-1", at: at(-48) }];

  return { debtors, invoices, reminders: DEFAULT_REMINDERS, sent, business };
}

export function newId(prefix: string) {
  return uid(prefix);
}
