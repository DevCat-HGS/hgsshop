import { isBlankStart } from "@/demos/kit/storage";
import { DAY_MS, daysFromToday, startOfDay } from "@/demos/kit/format";
import type { Tone } from "@/demos/kit/ui";

/** Tipos, semilla y reglas de negocio de Cotizador (sin componentes). Todo el dinero son pesos COP enteros. */

export const SLUG = "cotizador";
export const BUSINESS = "Estudio Cobalto";
export const DEFAULT_IVA = 19;
export const DEFAULT_VALID_DAYS = 15;

export type QuoteStatus = "draft" | "sent" | "accepted" | "rejected" | "expired";
export type ItemKind = "service" | "product";

export interface PriceItem {
  id: string;
  name: string;
  kind: ItemKind;
  unit: string;
  /** Pesos COP enteros por unidad. */
  price: number;
  category: string;
}

export interface Customer {
  id: string;
  name: string;
  /** NIT o cédula, tal como la escribió quien cotiza. */
  document: string;
  email: string;
  phone: string;
}

export interface QuoteLine {
  id: string;
  /** Ítem de la lista de precios del que salió, o vacío si es una línea libre. */
  itemId: string;
  /** Copias al cotizar: la cotización no cambia si luego se edita o borra el ítem. */
  description: string;
  unit: string;
  /** Hasta 2 decimales (p. ej. 12,5 m²). */
  qty: number;
  unitPrice: number;
  /** Porcentaje entero de 0 a 100. */
  discountPct: number;
}

export interface StatusEvent {
  status: QuoteStatus;
  at: number;
}

export interface Quote {
  id: string;
  /** Consecutivo: nunca se repite ni se reutiliza (las cotizaciones no se eliminan). */
  number: number;
  customerId: string;
  /** Fecha de la cotización (medianoche local). Se fija de nuevo al enviarla. */
  issuedAt: number;
  validDays: number;
  lines: QuoteLine[];
  globalDiscountPct: number;
  applyIva: boolean;
  /** IVA vigente al crear la cotización. */
  ivaPct: number;
  notes: string;
  terms: string;
  /** Estado guardado. "Vencida" no se guarda: se deduce de la vigencia (`effectiveStatus`). */
  status: Exclude<QuoteStatus, "expired">;
  history: StatusEvent[];
}

export interface BusinessSettings {
  name: string;
  nit: string;
  address: string;
  phone: string;
  email: string;
  terms: string;
  validDays: number;
  ivaPct: number;
  applyIva: boolean;
}

export const DEFAULT_TERMS = "Precios en pesos colombianos. Anticipo del 50 % para iniciar y el saldo contra entrega. Los precios pueden variar si cambia el alcance acordado.";

export const DEFAULT_BUSINESS: BusinessSettings = {
  name: BUSINESS,
  nit: "900.123.456-7",
  address: "Carrera 43A # 14-50, oficina 302, Medellín",
  phone: "604 555 0142",
  email: "hola@estudiocobalto.example",
  terms: DEFAULT_TERMS,
  validDays: DEFAULT_VALID_DAYS,
  ivaPct: DEFAULT_IVA,
  applyIva: true,
};

export const STATUSES: QuoteStatus[] = ["draft", "sent", "accepted", "rejected", "expired"];
export const STATUS_LABEL: Record<QuoteStatus, string> = { draft: "Borrador", sent: "Enviada", accepted: "Aceptada", rejected: "Rechazada", expired: "Vencida" };
export const STATUS_TONE: Record<QuoteStatus, Tone> = { draft: "neutral", sent: "brand", accepted: "success", rejected: "danger", expired: "warning" };
export const KIND_LABEL: Record<ItemKind, string> = { service: "Servicio", product: "Producto" };

// ---------------------------------------------------------------------------------------------------------------------
// Cálculos exactos. Todo es aritmética entera: la cantidad se pasa a centésimas y cada porcentaje se redondea una sola
// vez ("mitad hacia arriba"), así un total nunca arrastra errores de coma flotante.
// ---------------------------------------------------------------------------------------------------------------------

/** `n / d` redondeado a la mitad hacia arriba, solo con enteros no negativos. */
export function roundDiv(n: number, d: number): number {
  return Math.floor((2 * n + d) / (2 * d));
}

/** Valor de la línea antes de su descuento: cantidad (hasta 2 decimales) por precio unitario. */
export function lineGross(line: Pick<QuoteLine, "qty" | "unitPrice">): number {
  return roundDiv(Math.round(line.qty * 100) * line.unitPrice, 100);
}

export function lineDiscount(line: Pick<QuoteLine, "qty" | "unitPrice" | "discountPct">): number {
  return roundDiv(lineGross(line) * line.discountPct, 100);
}

export function lineTotal(line: Pick<QuoteLine, "qty" | "unitPrice" | "discountPct">): number {
  return lineGross(line) - lineDiscount(line);
}

export interface Totals {
  /** Suma de cantidad por precio, sin descuentos. */
  gross: number;
  /** Suma de los descuentos por línea. */
  lineDiscounts: number;
  /** Después de los descuentos por línea. */
  subtotal: number;
  globalDiscount: number;
  /** Lo que paga IVA (subtotal menos el descuento general). */
  base: number;
  iva: number;
  total: number;
}

export function computeTotals(lines: QuoteLine[], globalDiscountPct: number, applyIva: boolean, ivaPct: number): Totals {
  const gross = lines.reduce((sum, l) => sum + lineGross(l), 0);
  const lineDiscounts = lines.reduce((sum, l) => sum + lineDiscount(l), 0);
  const subtotal = gross - lineDiscounts;
  const globalDiscount = roundDiv(subtotal * globalDiscountPct, 100);
  const base = subtotal - globalDiscount;
  const iva = applyIva ? roundDiv(base * ivaPct, 100) : 0;
  return { gross, lineDiscounts, subtotal, globalDiscount, base, iva, total: base + iva };
}

export function quoteTotals(q: Pick<Quote, "lines" | "globalDiscountPct" | "applyIva" | "ivaPct">): Totals {
  return computeTotals(q.lines, q.globalDiscountPct, q.applyIva, q.ivaPct);
}

// ---------------------------------------------------------------------------------------------------------------------
// Consecutivo, vigencia y estados
// ---------------------------------------------------------------------------------------------------------------------

/** Siguiente número: uno más que el mayor usado. Como no se eliminan cotizaciones, nunca se repite. */
export function nextQuoteNumber(quotes: Pick<Quote, "number">[]): number {
  return quotes.reduce((max, q) => Math.max(max, q.number), 0) + 1;
}

export function formatQuoteNumber(n: number): string {
  return `COT-${String(n).padStart(4, "0")}`;
}

/** Suma `days` días de calendario a una fecha local (respeta cambios de hora). */
export function addCalendarDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Último día de vigencia (medianoche local). La cotización sigue vigente durante todo ese día. */
export function validUntil(q: Pick<Quote, "issuedAt" | "validDays">): number {
  return addCalendarDays(startOfDay(q.issuedAt), q.validDays);
}

/** Días que faltan para el fin de la vigencia (0 = vence hoy, negativo = ya venció). */
export function daysLeft(q: Pick<Quote, "issuedAt" | "validDays">, now: number): number {
  return Math.round((validUntil(q) - startOfDay(now)) / DAY_MS);
}

/** Una cotización enviada que ya pasó su vigencia figura como vencida. Las demás conservan su estado. */
export function effectiveStatus(q: Pick<Quote, "status" | "issuedAt" | "validDays">, now: number): QuoteStatus {
  return q.status === "sent" && daysLeft(q, now) < 0 ? "expired" : q.status;
}

/** Estados a los que se puede pasar desde el estado actual (la vencida solo se puede reenviar con vigencia nueva). */
export function allowedTransitions(status: QuoteStatus): Exclude<QuoteStatus, "expired">[] {
  switch (status) {
    case "draft":
      return ["sent"];
    case "sent":
      return ["accepted", "rejected", "draft"];
    case "accepted":
      return ["sent"];
    case "rejected":
      return ["sent"];
    case "expired":
      return ["sent", "draft"];
  }
}

/**
 * Cambia el estado de una cotización y deja el cambio en el historial. Devuelve `null` si la transición no está
 * permitida. Al (re)enviar se fija la fecha de hoy, que es desde donde corre la vigencia.
 */
export function applyStatus(q: Quote, next: Exclude<QuoteStatus, "expired">, now: number): Quote | null {
  if (!allowedTransitions(effectiveStatus(q, now)).includes(next)) return null;
  return {
    ...q,
    status: next,
    issuedAt: next === "sent" ? startOfDay(now) : q.issuedAt,
    history: [...q.history, { status: next, at: now }],
  };
}

/** Cotizaciones enviadas y vigentes que vencen dentro de `days` días, las más próximas primero. */
export function expiringSoon(quotes: Quote[], now: number, days = 7): Quote[] {
  return quotes
    .filter((q) => effectiveStatus(q, now) === "sent" && daysLeft(q, now) <= days)
    .sort((a, b) => validUntil(a) - validUntil(b));
}

export interface QuoteStats {
  counts: Record<QuoteStatus, number>;
  values: Record<QuoteStatus, number>;
  /** Valor de las enviadas que siguen vigentes: lo que está pendiente de respuesta. */
  inPlay: number;
  /** Aceptadas sobre las ya resueltas (aceptadas, rechazadas y vencidas). `null` si todavía no hay ninguna. */
  acceptanceRate: number | null;
}

export function quoteStats(quotes: Quote[], now: number): QuoteStats {
  const counts = { draft: 0, sent: 0, accepted: 0, rejected: 0, expired: 0 } as Record<QuoteStatus, number>;
  const values = { draft: 0, sent: 0, accepted: 0, rejected: 0, expired: 0 } as Record<QuoteStatus, number>;
  for (const q of quotes) {
    const s = effectiveStatus(q, now);
    counts[s] += 1;
    values[s] += quoteTotals(q).total;
  }
  const resolved = counts.accepted + counts.rejected + counts.expired;
  return { counts, values, inPlay: values.sent, acceptanceRate: resolved ? counts.accepted / resolved : null };
}

export function percent(ratio: number): string {
  return `${Math.round(ratio * 100)} %`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Validación (por campo, con mensajes para quien cotiza)
// ---------------------------------------------------------------------------------------------------------------------

export type Errors<K extends string> = Partial<Record<K, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15 && !/[^\d\s+()-]/.test(value);
}

/** NIT (con o sin dígito de verificación) o cédula: de 5 a 12 dígitos, con puntos, espacios o guion. */
export function isValidDocument(value: string): boolean {
  const text = value.trim();
  if (!/^[\d.\s-]+$/.test(text)) return false;
  const digits = text.replace(/\D/g, "");
  return digits.length >= 5 && digits.length <= 12;
}

export function documentDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export type ItemField = "name" | "unit" | "price" | "category";

export function validateItem(values: { name: string; unit: string; price: number | null; category: string }): Errors<ItemField> {
  const errors: Errors<ItemField> = {};
  const name = values.name.trim();
  if (name.length < 3) errors.name = "Escribe el nombre del ítem (mínimo 3 letras).";
  else if (name.length > 80) errors.name = "El nombre es muy largo (máximo 80 caracteres).";
  const unit = values.unit.trim();
  if (!unit) errors.unit = "Indica la unidad (und, m², hora…).";
  else if (unit.length > 12) errors.unit = "La unidad es muy larga (máximo 12 caracteres).";
  if (values.price === null || !Number.isInteger(values.price) || values.price <= 0) errors.price = "El precio debe ser un número entero mayor que cero.";
  else if (values.price > 999_999_999) errors.price = "El precio es demasiado alto.";
  if (values.category.trim().length > 30) errors.category = "La categoría es muy larga (máximo 30 caracteres).";
  return errors;
}

export type CustomerField = "name" | "document" | "email" | "phone";

export function validateCustomer(values: Omit<Customer, "id">, others: Customer[]): Errors<CustomerField> {
  const errors: Errors<CustomerField> = {};
  const name = values.name.trim();
  if (name.length < 3) errors.name = "Escribe el nombre del cliente (mínimo 3 letras).";
  else if (name.length > 80) errors.name = "El nombre es muy largo (máximo 80 caracteres).";
  if (!values.document.trim()) errors.document = "Escribe el NIT o la cédula.";
  else if (!isValidDocument(values.document)) errors.document = "El documento debe tener entre 5 y 12 dígitos (puede llevar puntos o guion).";
  else if (others.some((c) => documentDigits(c.document) === documentDigits(values.document))) errors.document = "Ya hay otro cliente con ese documento.";
  if (values.email.trim() && !isValidEmail(values.email)) errors.email = "El correo no es válido.";
  if (values.phone.trim() && !isValidPhone(values.phone)) errors.phone = "El teléfono debe tener entre 7 y 15 dígitos.";
  return errors;
}

export type BusinessField = "name" | "nit" | "email" | "phone" | "terms" | "validDays" | "ivaPct";

export function validateBusiness(b: BusinessSettings): Errors<BusinessField> {
  const errors: Errors<BusinessField> = {};
  if (b.name.trim().length < 3) errors.name = "Escribe el nombre del negocio (mínimo 3 letras).";
  if (!isValidDocument(b.nit)) errors.nit = "El NIT debe tener entre 5 y 12 dígitos.";
  if (b.email.trim() && !isValidEmail(b.email)) errors.email = "El correo no es válido.";
  if (b.phone.trim() && !isValidPhone(b.phone)) errors.phone = "El teléfono debe tener entre 7 y 15 dígitos.";
  if (b.terms.length > 1000) errors.terms = "Las condiciones son muy largas (máximo 1000 caracteres).";
  if (!Number.isInteger(b.validDays) || b.validDays < 1 || b.validDays > 365) errors.validDays = "La vigencia debe ser de 1 a 365 días.";
  if (!Number.isInteger(b.ivaPct) || b.ivaPct < 0 || b.ivaPct > 100) errors.ivaPct = "El IVA debe ser un porcentaje entero entre 0 y 100.";
  return errors;
}

export type QuoteField = "customerId" | "validDays" | "globalDiscountPct" | "lines" | "notes" | "terms";
export type LineField = "description" | "unit" | "qty" | "unitPrice" | "discountPct";

export interface QuoteErrors {
  fields: Errors<QuoteField>;
  /** Errores por id de línea. */
  lines: Record<string, Errors<LineField>>;
}

export function validateLine(line: QuoteLine): Errors<LineField> {
  const errors: Errors<LineField> = {};
  if (!line.description.trim()) errors.description = "Describe la línea.";
  else if (line.description.trim().length > 120) errors.description = "La descripción es muy larga (máximo 120 caracteres).";
  if (!line.unit.trim()) errors.unit = "Indica la unidad.";
  else if (line.unit.trim().length > 12) errors.unit = "Unidad muy larga (máximo 12).";
  if (!Number.isFinite(line.qty) || line.qty <= 0) errors.qty = "La cantidad debe ser mayor que cero.";
  else if (line.qty > 100_000 || Math.abs(line.qty * 100 - Math.round(line.qty * 100)) > 1e-6) errors.qty = "Máximo 2 decimales y 100.000.";
  if (!Number.isInteger(line.unitPrice) || line.unitPrice < 0) errors.unitPrice = "El precio debe ser un entero de cero o más.";
  else if (line.unitPrice > 999_999_999) errors.unitPrice = "El precio es demasiado alto.";
  if (!Number.isInteger(line.discountPct) || line.discountPct < 0 || line.discountPct > 100) errors.discountPct = "El descuento es de 0 a 100 %.";
  return errors;
}

export function validateQuote(q: Pick<Quote, "customerId" | "validDays" | "globalDiscountPct" | "lines" | "notes" | "terms">, customers: Customer[]): QuoteErrors {
  const fields: Errors<QuoteField> = {};
  if (!q.customerId) fields.customerId = "Elige el cliente.";
  else if (!customers.some((c) => c.id === q.customerId)) fields.customerId = "Ese cliente ya no existe: elige otro.";
  if (!Number.isInteger(q.validDays) || q.validDays < 1 || q.validDays > 365) fields.validDays = "La vigencia debe ser de 1 a 365 días.";
  if (!Number.isInteger(q.globalDiscountPct) || q.globalDiscountPct < 0 || q.globalDiscountPct > 100) fields.globalDiscountPct = "El descuento es de 0 a 100 %.";
  if (q.lines.length === 0) fields.lines = "Agrega al menos una línea.";
  if (q.notes.length > 1000) fields.notes = "Las notas son muy largas (máximo 1000 caracteres).";
  if (q.terms.length > 1000) fields.terms = "Las condiciones son muy largas (máximo 1000 caracteres).";
  const lines: Record<string, Errors<LineField>> = {};
  for (const line of q.lines) {
    const errors = validateLine(line);
    if (Object.keys(errors).length) lines[line.id] = errors;
  }
  return { fields, lines };
}

export function hasErrors(e: QuoteErrors): boolean {
  return Object.keys(e.fields).length > 0 || Object.keys(e.lines).length > 0;
}

/** Duplicado de una cotización: borrador nuevo con número propio, mismas líneas y la fecha de hoy. */
export function duplicateQuote(q: Quote, id: string, number: number, now: number, newLineId: () => string): Quote {
  return {
    ...q,
    id,
    number,
    issuedAt: startOfDay(now),
    status: "draft",
    history: [{ status: "draft", at: now }],
    lines: q.lines.map((l) => ({ ...l, id: newLineId() })),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Semilla (datos ficticios, fechas relativas a hoy)
// ---------------------------------------------------------------------------------------------------------------------

/** Paquete: un conjunto de ítems de la lista de precios con su cantidad, para armar una cotización de un solo toque. */
export interface Bundle {
  id: string;
  name: string;
  lines: { itemId: string; qty: number }[];
}

export type BundleField = "name" | "lines";

export function validateBundle(values: { name: string; lines: { itemId: string; qty: number | null }[] }, others: Bundle[], items: PriceItem[]): Errors<BundleField> {
  const errors: Errors<BundleField> = {};
  const name = values.name.trim();
  if (name.length < 3) errors.name = "Escribe el nombre del paquete (mínimo 3 letras).";
  else if (name.length > 60) errors.name = "El nombre es muy largo (máximo 60 caracteres).";
  else if (others.some((b) => b.name.trim().toLowerCase() === name.toLowerCase())) errors.name = "Ya hay un paquete con ese nombre.";
  if (values.lines.length === 0) errors.lines = "Agrega al menos un ítem al paquete.";
  else if (values.lines.some((l) => !items.some((i) => i.id === l.itemId))) errors.lines = "Elige un ítem de la lista de precios en cada fila.";
  else if (values.lines.some((l) => l.qty === null || !(l.qty > 0) || l.qty > 99_999 || Math.round(l.qty * 100) !== l.qty * 100)) errors.lines = "Las cantidades deben ser mayores que cero (hasta 2 decimales).";
  else if (new Set(values.lines.map((l) => l.itemId)).size !== values.lines.length) errors.lines = "Un ítem no puede repetirse dentro del paquete.";
  return errors;
}

/** Líneas de cotización de un paquete con los precios de hoy; se omiten los ítems que ya no existen. */
export function bundleLines(bundle: Bundle, items: PriceItem[], newLineId: () => string): QuoteLine[] {
  return bundle.lines.flatMap((l) => {
    const item = items.find((i) => i.id === l.itemId);
    return item ? [{ id: newLineId(), itemId: item.id, description: item.name, unit: item.unit, qty: l.qty, unitPrice: item.price, discountPct: 0 }] : [];
  });
}

/** Total del paquete a precios de hoy, sin descuento ni IVA. */
export function bundlePrice(bundle: Bundle, items: PriceItem[]): number {
  return bundleLines(bundle, items, () => "").reduce((sum, l) => sum + lineTotal(l), 0);
}

export interface Seed {
  items: PriceItem[];
  bundles: Bundle[];
  customers: Customer[];
  quotes: Quote[];
  business: BusinessSettings;
}

const ITEMS: PriceItem[] = [
  { id: "i-1", name: "Visita técnica y levantamiento", kind: "service", unit: "visita", price: 120_000, category: "Diseño" },
  { id: "i-2", name: "Plano arquitectónico", kind: "service", unit: "m²", price: 18_000, category: "Diseño" },
  { id: "i-3", name: "Render fotorrealista", kind: "service", unit: "imagen", price: 150_000, category: "Diseño" },
  { id: "i-4", name: "Demolición de muro divisorio", kind: "service", unit: "m²", price: 65_000, category: "Obra" },
  { id: "i-5", name: "Pintura de muros (2 manos)", kind: "service", unit: "m²", price: 14_500, category: "Acabados" },
  { id: "i-6", name: "Instalación de piso laminado", kind: "service", unit: "m²", price: 32_000, category: "Acabados" },
  { id: "i-7", name: "Punto eléctrico completo", kind: "service", unit: "punto", price: 95_000, category: "Instalaciones" },
  { id: "i-8", name: "Cielo raso en drywall", kind: "service", unit: "m²", price: 78_000, category: "Obra" },
  { id: "i-9", name: "Mano de obra por jornada", kind: "service", unit: "jornada", price: 110_000, category: "Obra" },
  { id: "i-10", name: "Piso laminado roble", kind: "product", unit: "m²", price: 58_900, category: "Materiales" },
  { id: "i-11", name: "Pintura vinilo tipo 1 (galón)", kind: "product", unit: "galón", price: 89_900, category: "Materiales" },
  { id: "i-12", name: "Lámpara empotrable LED", kind: "product", unit: "und", price: 24_500, category: "Materiales" },
  { id: "i-13", name: "Mesón de cocina en cuarzo", kind: "product", unit: "ml", price: 690_000, category: "Materiales" },
];

const BUNDLES: Bundle[] = [
  { id: "b-1", name: "Remodelación de cocina básica", lines: [{ itemId: "i-4", qty: 6 }, { itemId: "i-7", qty: 6 }, { itemId: "i-13", qty: 4 }, { itemId: "i-9", qty: 8 }] },
  { id: "b-2", name: "Renovación de sala (pintura y luz)", lines: [{ itemId: "i-5", qty: 60 }, { itemId: "i-11", qty: 5 }, { itemId: "i-12", qty: 8 }, { itemId: "i-9", qty: 3 }] },
];

const CUSTOMERS: Customer[] = [
  { id: "c-1", name: "Inmobiliaria Altos del Poblado", document: "901.234.567-1", email: "compras@altos.example", phone: "604 555 0171" },
  { id: "c-2", name: "Lucía Arango Mejía", document: "43.215.880", email: "lucia.arango@example.com", phone: "300 555 0148" },
  { id: "c-3", name: "Restaurante La Fogata", document: "900.876.543-2", email: "gerencia@lafogata.example", phone: "604 555 0133" },
  { id: "c-4", name: "Santiago Pérez Londoño", document: "1.020.456.789", email: "", phone: "311 555 0190" },
  { id: "c-5", name: "Clínica Dental Sonrisa", document: "800.345.678-9", email: "admin@clinicasonrisa.example", phone: "604 555 0120" },
  { id: "c-6", name: "Marcela Torres Ríos", document: "52.987.654", email: "marcela.torres@example.com", phone: "315 555 0166" },
];

let lineCounter = 0;
function L(itemId: string, qty: number, discountPct = 0): QuoteLine {
  const item = ITEMS.find((i) => i.id === itemId)!;
  lineCounter += 1;
  return { id: `l-${lineCounter}`, itemId, description: item.name, unit: item.unit, qty, unitPrice: item.price, discountPct };
}

/** `ageDays`: hace cuántos días se envió. Las de estado final conservan su historial. */
function Q(number: number, customerId: string, status: Quote["status"], ageDays: number, validDays: number, lines: QuoteLine[], extra: Partial<Quote> = {}): Quote {
  const issuedAt = daysFromToday(-ageDays);
  // Hora del día en que ocurrió cada paso; nunca en el futuro (el borrador de hoy puede ser de hace una hora).
  const at = (hours: number) => Math.min(issuedAt + hours * 3_600_000, Date.now() - 60_000);
  const history: StatusEvent[] = [{ status: "draft", at: at(8) }];
  if (status !== "draft") history.push({ status: "sent", at: at(9) });
  if (status === "accepted" || status === "rejected") history.push({ status, at: at(2 * 24 + 10) });
  return {
    id: `q-${number}`,
    number,
    customerId,
    issuedAt,
    validDays,
    lines,
    globalDiscountPct: 0,
    applyIva: true,
    ivaPct: DEFAULT_IVA,
    notes: "",
    terms: DEFAULT_TERMS,
    status,
    history,
    ...extra,
  };
}

export function buildSeed(): Seed {
  const business = { ...DEFAULT_BUSINESS };
  if (isBlankStart(SLUG)) return { items: [], bundles: [], customers: [], quotes: [], business };
  lineCounter = 0;
  const quotes: Quote[] = [
    Q(1, "c-1", "accepted", 52, 30, [L("i-4", 12), L("i-8", 40), L("i-9", 6)], { globalDiscountPct: 5, notes: "Incluye retiro de escombros." }),
    Q(2, "c-3", "accepted", 38, 15, [L("i-7", 14), L("i-12", 28), L("i-9", 3)]),
    Q(3, "c-2", "rejected", 31, 15, [L("i-6", 48), L("i-10", 48), L("i-1", 1)], { notes: "La clienta prefirió un piso en madera natural." }),
    // Enviada hace 40 días con 20 de vigencia: figura como vencida.
    Q(4, "c-5", "sent", 40, 20, [L("i-2", 120), L("i-3", 4, 10)]),
    Q(5, "c-4", "accepted", 17, 15, [L("i-5", 85), L("i-11", 6)], { applyIva: false, notes: "Persona natural: sin IVA." }),
    Q(6, "c-1", "sent", 12, 30, [L("i-13", 7.5), L("i-9", 4)], { globalDiscountPct: 3 }),
    Q(7, "c-3", "sent", 12, 14, [L("i-5", 210), L("i-12", 16, 5)], { notes: "Trabajo en horario nocturno." }),
    Q(8, "c-6", "sent", 2, 15, [L("i-1", 1), L("i-2", 64), L("i-3", 2)]),
    Q(9, "c-2", "draft", 0, 15, [L("i-8", 22), L("i-7", 6)]),
  ];
  return { items: ITEMS.map((i) => ({ ...i })), bundles: BUNDLES.map((b) => ({ ...b, lines: b.lines.map((l) => ({ ...l })) })), customers: CUSTOMERS.map((c) => ({ ...c })), quotes, business };
}
