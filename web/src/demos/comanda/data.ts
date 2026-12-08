import { isBlankStart, uid } from "@/demos/kit/storage";
import { startOfDay } from "@/demos/kit/format";

/**
 * Tipos, semilla y reglas de negocio de Comanda (sin componentes). Todo el dinero son enteros en pesos (COP) y
 * todo el tiempo son milisegundos; las funciones reciben "ahora" como argumento para poder probarlas con un reloj
 * inyectado.
 */

export const SLUG = "comanda";
export const RESTAURANT = "Fogón del Parque";

export const MINUTE = 60_000;
/** Una comanda que lleva más de esto sin salir de cocina pide atención... */
export const WARN_AFTER = 10 * MINUTE;
/** ...y a partir de esto está demorada. */
export const LATE_AFTER = 15 * MINUTE;
/** Propina sugerida (voluntaria): porcentaje de la cuenta antes de propina. */
export const TIP_PERCENT = 10;
export const MAX_NAME = 60;
export const MAX_PRICE = 1_000_000;

export type Clock = () => number;

/* ------------------------------------------------------------------------------------------------ Tipos */

export type Category = "entradas" | "platos" | "bebidas" | "postres";
export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "entradas", label: "Entradas" },
  { id: "platos", label: "Platos" },
  { id: "bebidas", label: "Bebidas" },
  { id: "postres", label: "Postres" },
];

export const ALLERGENS = [
  { id: "gluten", label: "Gluten" },
  { id: "lacteos", label: "Lácteos" },
  { id: "huevo", label: "Huevo" },
  { id: "frutos-secos", label: "Frutos secos" },
  { id: "mariscos", label: "Mariscos" },
  { id: "pescado", label: "Pescado" },
] as const;
export type Allergen = (typeof ALLERGENS)[number]["id"];

export interface Dish {
  id: string;
  name: string;
  category: Category;
  price: number;
  available: boolean;
}

export type TableStatus = "free" | "occupied" | "bill" | "reserved";
export const TABLE_STATUS_LABEL: Record<TableStatus, string> = {
  free: "Libre",
  occupied: "Ocupada",
  bill: "Pidió cuenta",
  reserved: "Reservada",
};

export interface Table {
  id: string;
  name: string;
  seats: number;
  status: TableStatus;
  guests: number;
  openedAt: number | null;
  /** Si está juntada a otra mesa, el id de la mesa principal (y no se dibuja aparte). */
  mergedInto: string | null;
  /** Nota de la reserva ("Familia Pardo · 8:30 p. m."); solo con estado reservada. */
  reservation: string;
  /** Quién atiende la mesa mientras está abierta (de `WAITERS`). Vacío o ausente: sin asignar. */
  waiter?: string;
}

/** Meseros ficticios del restaurante. */
export const WAITERS = ["Camila", "Julián", "Marta"];
export const NO_WAITER = "Sin asignar";

/** `held`: tiempo siguiente en espera, todavía no se lanza a cocina. */
export type TicketStatus = "held" | "new" | "preparing" | "ready" | "delivered";
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  held: "En espera",
  new: "Nueva",
  preparing: "Preparando",
  ready: "Lista",
  delivered: "Entregada",
};
export const COURSE_LABEL: Record<number, string> = { 1: "Primer tiempo", 2: "Segundo tiempo", 3: "Tercer tiempo" };
export const COURSES = [1, 2, 3];

/** Una línea del pedido de una mesa. Sin `ticketId` es borrador: todavía no se envió a cocina. */
export interface Line {
  id: string;
  tableId: string;
  dishId: string;
  name: string;
  price: number;
  qty: number;
  note: string;
  allergens: Allergen[];
  course: number;
  ticketId: string | null;
}

/** Una comanda: lo que cocina recibe de una mesa para un tiempo. */
export interface Ticket {
  id: string;
  tableId: string;
  number: number;
  course: number;
  status: TicketStatus;
  /** Desde cuándo corre el cronómetro (al enviarla o al lanzarla, si estaba en espera). */
  sentAt: number;
  readyAt: number | null;
  deliveredAt: number | null;
}

export type PayMethod = "cash" | "card" | "transfer";
export const PAY_LABEL: Record<PayMethod, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia" };

export interface Payment {
  label: string;
  method: PayMethod;
  amount: number;
}

export interface SaleItem {
  dishId: string;
  name: string;
  price: number;
  qty: number;
}

/** Una cuenta cobrada. */
export interface Sale {
  id: string;
  tableName: string;
  guests: number;
  closedAt: number;
  items: SaleItem[];
  subtotal: number;
  tip: number;
  total: number;
  payments: Payment[];
  tickets: number;
  /** Mesero que atendió la mesa. */
  waiter?: string;
}

/* ------------------------------------------------------------------------------------------------ Dinero */

/** Entero no negativo de un texto con separadores ("12.500", "$ 12 500"); `null` si no es un número. */
export function parseAmount(text: string): number | null {
  const digits = text.replace(/[\s.$,]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) ? value : null;
}

export function lineTotal(line: Pick<Line, "price" | "qty">): number {
  return line.price * line.qty;
}

export function subtotal(lines: Pick<Line, "price" | "qty">[]): number {
  return lines.reduce((sum, l) => sum + lineTotal(l), 0);
}

/** Propina sugerida, redondeada al centenar más cercano (nadie deja $ 2.347 de propina). */
export function suggestedTip(sub: number, percent = TIP_PERCENT): number {
  return Math.round((sub * percent) / 100 / 100) * 100;
}

export function billTotals(lines: Pick<Line, "price" | "qty">[], tip: number) {
  const sub = subtotal(lines);
  return { subtotal: sub, tip, total: sub + tip };
}

/**
 * Reparte `total` entre partes proporcionales a `weights` sin perder ni inventar pesos: cada parte recibe la
 * parte entera de su cuota y los pesos que sobran van, de uno en uno, a quienes tenían el mayor resto
 * (el más a la izquierda gana los empates). Sin pesos positivos, reparte por igual.
 */
export function allocate(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  const w = sum > 0 ? weights : weights.map(() => 1);
  const denom = sum > 0 ? sum : weights.length;
  const base = w.map((x) => Math.floor((total * x) / denom));
  const rest = w.map((x, i) => ({ i, r: (total * x) % denom }));
  let left = total - base.reduce((a, b) => a + b, 0);
  rest.sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of rest) {
    if (left <= 0) break;
    base[i] += 1;
    left -= 1;
  }
  return base;
}

/** División en partes iguales: el resto se reparte de a un peso entre las primeras partes. */
export function splitEqual(total: number, parts: number): number[] {
  return allocate(total, Array.from({ length: Math.max(1, parts) }, () => 1));
}

/**
 * División por ítems: cada línea se asigna a una persona (0-based); cada una paga lo suyo más una parte de la
 * propina proporcional a lo que consumió. La suma de las partes es siempre `subtotal + tip`.
 */
export function splitByItems(lines: Pick<Line, "id" | "price" | "qty">[], assignment: Record<string, number>, parts: number, tip: number): number[] {
  const n = Math.max(1, parts);
  const subs = Array.from({ length: n }, () => 0);
  for (const line of lines) {
    const who = Math.min(n - 1, Math.max(0, assignment[line.id] ?? 0));
    subs[who] += lineTotal(line);
  }
  const tips = allocate(tip, subs);
  return subs.map((s, i) => s + tips[i]);
}

/* ------------------------------------------------------------------------------------------------ Cronómetros */

export function elapsedMs(since: number, now: number): number {
  return Math.max(0, now - since);
}

/** "04:07" o "1:02:30". */
export function formatElapsed(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** "38 min" o "1 h 05 min", para el tiempo que lleva ocupada una mesa. */
export function formatMinutes(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / MINUTE);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

export type DelayLevel = "ok" | "warn" | "late";

/** Nivel de demora de una comanda: solo corre mientras cocina aún no la termina. */
export function delayLevel(ticket: Pick<Ticket, "status" | "sentAt">, now: number): DelayLevel {
  if (ticket.status !== "new" && ticket.status !== "preparing") return "ok";
  const elapsed = elapsedMs(ticket.sentAt, now);
  if (elapsed >= LATE_AFTER) return "late";
  if (elapsed >= WARN_AFTER) return "warn";
  return "ok";
}

/** Lo que muestra el cronómetro de la comanda: corre hasta que sale y queda fijo cuando se entrega. */
export function ticketElapsed(ticket: Ticket, now: number): number {
  if (ticket.status === "delivered") return elapsedMs(ticket.sentAt, ticket.deliveredAt ?? now);
  if (ticket.status === "ready") return elapsedMs(ticket.sentAt, ticket.readyAt ?? now);
  return elapsedMs(ticket.sentAt, now);
}

/* ------------------------------------------------------------------------------------------------ Mesas */

export function visibleTables(tables: Table[]): Table[] {
  return tables.filter((t) => !t.mergedInto);
}

/** Lugares de una mesa, contando las mesas juntadas a ella. */
export function seatsOf(tables: Table[], id: string): number {
  return tables.filter((t) => t.id === id || t.mergedInto === id).reduce((sum, t) => sum + t.seats, 0);
}

/** "Mesa 2" o "Mesa 2 + Mesa 3". */
export function tableLabel(tables: Table[], id: string): string {
  const main = tables.find((t) => t.id === id);
  if (!main) return "Mesa";
  const joined = tables.filter((t) => t.mergedInto === id).map((t) => t.name);
  return [main.name, ...joined].join(" + ");
}

export function validateGuests(guests: number, seats: number): string | null {
  if (!Number.isInteger(guests) || guests < 1) return "Indica cuántas personas son (al menos 1).";
  if (guests > seats) return `La mesa tiene ${seats} lugares: junta otra mesa si son más.`;
  return null;
}

/** Abre una mesa libre o reservada con `guests` personas. */
export function openTable(tables: Table[], id: string, guests: number, now: number, waiter = ""): Table[] {
  return tables.map((t) => (t.id === id && (t.status === "free" || t.status === "reserved") ? { ...t, status: "occupied", guests, openedAt: now, reservation: "", waiter } : t));
}

export function requestBill(tables: Table[], id: string): Table[] {
  return tables.map((t) => (t.id === id && t.status === "occupied" ? { ...t, status: "bill" } : t));
}

/** Si piden algo más después de pedir la cuenta, la mesa vuelve a estar ocupada. */
export function reopenTable(tables: Table[], id: string): Table[] {
  return tables.map((t) => (t.id === id && t.status === "bill" ? { ...t, status: "occupied" } : t));
}

const FREE_TABLE = (t: Table): Table => ({ ...t, status: "free", guests: 0, openedAt: null, mergedInto: null, reservation: "", waiter: "" });

/** Libera una mesa y las que tenía juntadas. Las reservas de otras mesas no se tocan. */
export function releaseTable(tables: Table[], id: string): Table[] {
  return tables.map((t) => (t.id === id || t.mergedInto === id ? FREE_TABLE(t) : t));
}

/** Mesas libres a las que se puede mover o juntar algo (no reservadas, no juntadas a otra). */
export function freeTables(tables: Table[], exceptId?: string): Table[] {
  return tables.filter((t) => t.status === "free" && !t.mergedInto && t.id !== exceptId);
}

/** Mueve a los comensales, su pedido y sus comandas a otra mesa libre. La de origen queda libre. */
export function moveTable(tables: Table[], lines: Line[], tickets: Ticket[], from: string, to: string) {
  const source = tables.find((t) => t.id === from);
  const target = tables.find((t) => t.id === to);
  if (!source || !target || target.status !== "free" || target.mergedInto || from === to) return { tables, lines, tickets, moved: false };
  const next = tables.map((t) => {
    if (t.id === to) return { ...t, status: source.status, guests: source.guests, openedAt: source.openedAt };
    if (t.id === from) return FREE_TABLE(t);
    if (t.mergedInto === from) return { ...t, mergedInto: to };
    return t;
  });
  const moveId = <T extends { tableId: string }>(item: T): T => (item.tableId === from ? { ...item, tableId: to } : item);
  return { tables: next, lines: lines.map(moveId), tickets: tickets.map(moveId), moved: true };
}

/** Junta una mesa libre a una mesa abierta: la principal suma sus lugares. */
export function mergeTables(tables: Table[], mainId: string, otherId: string): Table[] {
  const main = tables.find((t) => t.id === mainId);
  const other = tables.find((t) => t.id === otherId);
  if (!main || !other || main.status === "free" || main.status === "reserved" || other.status !== "free" || other.mergedInto || mainId === otherId) return tables;
  return tables.map((t) => (t.id === otherId ? { ...t, status: "occupied", mergedInto: mainId } : t));
}

/** Separa una mesa juntada (deja de servir a la principal). */
export function unmergeTable(tables: Table[], otherId: string): Table[] {
  return tables.map((t) => (t.id === otherId ? FREE_TABLE(t) : t));
}

/* ------------------------------------------------------------------------------------------------ Pedido y cocina */

export function addDishToLines(lines: Line[], tableId: string, dish: Dish, newId: () => string = () => uid("l")): Line[] {
  if (!dish.available) return lines;
  const existing = lines.find((l) => l.tableId === tableId && l.dishId === dish.id && !l.ticketId && !l.note && l.allergens.length === 0 && l.course === 1);
  if (existing) return lines.map((l) => (l.id === existing.id ? { ...l, qty: l.qty + 1 } : l));
  return [...lines, { id: newId(), tableId, dishId: dish.id, name: dish.name, price: dish.price, qty: 1, note: "", allergens: [], course: 1, ticketId: null }];
}

/** Motivos por los que el borrador de una mesa no se puede enviar a cocina (vacío si todo está bien). */
export function validateSend(drafts: Line[], dishes: Dish[]): string[] {
  if (drafts.length === 0) return ["No hay nada nuevo para enviar."];
  const problems: string[] = [];
  for (const line of drafts) {
    const dish = dishes.find((d) => d.id === line.dishId);
    if (!dish || !dish.available) problems.push(`"${line.name}" está agotado o ya no está en la carta: quítalo del pedido.`);
  }
  return problems;
}

export function nextTicketNumber(tickets: Ticket[], sales: Sale[]): number {
  return sales.reduce((sum, s) => sum + s.tickets, 0) + tickets.length + 1;
}

/**
 * Envía a cocina los borradores de una mesa: una comanda por tiempo. El primer tiempo sale ya (nueva); los
 * siguientes quedan en espera hasta que se pidan.
 */
export function sendDrafts(lines: Line[], tickets: Ticket[], sales: Sale[], tableId: string, now: number, newId: () => string = () => uid("tk")) {
  const drafts = lines.filter((l) => l.tableId === tableId && !l.ticketId);
  const courses = [...new Set(drafts.map((l) => l.course))].sort((a, b) => a - b);
  const created: Ticket[] = [];
  const pending = tickets.filter((t) => t.tableId === tableId && t.status !== "delivered").map((t) => t.course);
  const idByCourse = new Map<number, string>();
  for (const course of courses) {
    const id = newId();
    idByCourse.set(course, id);
    created.push({
      id,
      tableId,
      number: nextTicketNumber(tickets, sales) + created.length,
      course,
      // En espera si hay un tiempo anterior que todavía no se entrega (de antes o de este mismo envío).
      status: [...pending, ...courses].some((c) => c < course) ? "held" : "new",
      sentAt: now,
      readyAt: null,
      deliveredAt: null,
    });
  }
  return {
    lines: lines.map((l) => (l.tableId === tableId && !l.ticketId ? { ...l, ticketId: idByCourse.get(l.course) ?? null } : l)),
    tickets: [...tickets, ...created],
    created,
  };
}

const NEXT: Partial<Record<TicketStatus, TicketStatus>> = { held: "new", new: "preparing", preparing: "ready", ready: "delivered" };

export const ADVANCE_LABEL: Partial<Record<TicketStatus, string>> = {
  held: "Lanzar a cocina",
  new: "Empezar a preparar",
  preparing: "Marcar lista",
  ready: "Entregada en mesa",
};

/** Pasa la comanda al siguiente estado y fija las horas. Lanzar una comanda en espera reinicia su cronómetro. */
export function advanceTicket(ticket: Ticket, now: number): Ticket {
  const status = NEXT[ticket.status];
  if (!status) return ticket;
  const next: Ticket = { ...ticket, status };
  if (status === "new") next.sentAt = now;
  if (status === "ready") next.readyAt = now;
  if (status === "delivered") next.deliveredAt = now;
  return next;
}

/** Lo que una comanda en tablero lleva dentro, con la mesa para los títulos. */
export function ticketLines(lines: Line[], ticketId: string): Line[] {
  return lines.filter((l) => l.ticketId === ticketId);
}

/* ------------------------------------------------------------------------------------------------ Cobro */

/** Cierra la cuenta de una mesa: pasa lo enviado a una venta y libera la mesa (y las juntadas). */
export function closeBill(
  tables: Table[],
  lines: Line[],
  tickets: Ticket[],
  tableId: string,
  payments: Payment[],
  tip: number,
  now: number,
  newId: () => string = () => uid("v"),
) {
  const table = tables.find((t) => t.id === tableId);
  const billed = lines.filter((l) => l.tableId === tableId && l.ticketId);
  const totals = billTotals(billed, tip);
  const sale: Sale = {
    id: newId(),
    tableName: tableLabel(tables, tableId),
    guests: table?.guests ?? 0,
    closedAt: now,
    items: billed.map((l) => ({ dishId: l.dishId, name: l.name, price: l.price, qty: l.qty })),
    subtotal: totals.subtotal,
    tip: totals.tip,
    total: totals.total,
    payments,
    tickets: tickets.filter((t) => t.tableId === tableId).length,
    waiter: table?.waiter || "",
  };
  return {
    sale,
    tables: releaseTable(tables, tableId),
    lines: lines.filter((l) => l.tableId !== tableId),
    tickets: tickets.filter((t) => t.tableId !== tableId),
  };
}

/** Los cobros de una cuenta tienen que sumar exactamente el total. */
export function paymentsMatch(payments: Payment[], total: number): boolean {
  return payments.reduce((sum, p) => sum + p.amount, 0) === total;
}

/* ------------------------------------------------------------------------------------------------ Reporte */

export function salesOfDay(sales: Sale[], now: number): Sale[] {
  const start = startOfDay(now);
  return sales.filter((s) => s.closedAt >= start && s.closedAt < start + 86_400_000);
}

export interface WaiterTips {
  waiter: string;
  bills: number;
  /** Ventas sin propina. */
  sales: number;
  tips: number;
}

/** Propinas del día por mesero, de mayor a menor; las cuentas sin mesero van a "Sin asignar". */
export function tipsByWaiter(sales: Sale[], now: number): WaiterTips[] {
  const rows = new Map<string, WaiterTips>();
  for (const s of salesOfDay(sales, now)) {
    const waiter = s.waiter || NO_WAITER;
    const row = rows.get(waiter) ?? { waiter, bills: 0, sales: 0, tips: 0 };
    row.bills += 1;
    row.sales += s.subtotal;
    row.tips += s.tip;
    rows.set(waiter, row);
  }
  return [...rows.values()].sort((a, b) => b.tips - a.tips || a.waiter.localeCompare(b.waiter, "es"));
}

/** Efectivo que debería haber en la caja por lo cobrado hoy (propina en efectivo incluida). */
export function cashExpected(sales: Sale[], now: number): number {
  return salesOfDay(sales, now).reduce((sum, s) => sum + s.payments.filter((p) => p.method === "cash").reduce((n, p) => n + p.amount, 0), 0);
}

/** Cierre de caja: lo esperado contra lo contado. `difference` > 0 es sobrante y < 0 es faltante. */
export interface CashClose {
  id: string;
  at: number;
  expected: number;
  counted: number;
  difference: number;
  bills: number;
}

export function differenceText(difference: number, money: (n: number) => string): string {
  if (difference === 0) return "La caja cuadra.";
  return difference > 0 ? `Sobran ${money(difference)}.` : `Faltan ${money(-difference)}.`;
}

/** Texto de error si el cierre no puede hacerse todavía; `null` si se puede. */
export function validateCashClose(countedText: string, openTables: number, bills: number): string | null {
  if (openTables > 0) return `Todavía hay ${openTables} ${openTables === 1 ? "mesa abierta" : "mesas abiertas"}: cóbralas antes de cerrar la caja.`;
  if (bills === 0) return "Hoy no se ha cobrado ninguna cuenta: no hay nada que cerrar.";
  if (countedText.trim() === "") return "Escribe cuánto efectivo contaste (puede ser 0).";
  if (parseAmount(countedText) === null) return "El efectivo debe ser un valor en pesos, sin letras ni decimales.";
  if ((parseAmount(countedText) as number) > 999_999_999) return "Ese valor es demasiado alto.";
  return null;
}

export function closeCash(sales: Sale[], countedText: string, now: number, id: string): CashClose {
  const expected = cashExpected(sales, now);
  const counted = parseAmount(countedText) ?? 0;
  return { id, at: now, expected, counted, difference: counted - expected, bills: salesOfDay(sales, now).length };
}

export function closesOfDay(closes: CashClose[], now: number): CashClose[] {
  const start = startOfDay(now);
  return closes.filter((c) => c.at >= start && c.at < start + 86_400_000).sort((a, b) => b.at - a.at);
}

export interface DayReport {
  revenue: number;
  tips: number;
  bills: number;
  tickets: number;
  average: number;
  byMethod: Record<PayMethod, number>;
  top: { name: string; qty: number; revenue: number }[];
}

export function dayReport(sales: Sale[], openTickets: Ticket[], now: number): DayReport {
  const today = salesOfDay(sales, now);
  const revenue = today.reduce((sum, s) => sum + s.total, 0);
  const byMethod: Record<PayMethod, number> = { cash: 0, card: 0, transfer: 0 };
  const dishes = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const sale of today) {
    for (const p of sale.payments) byMethod[p.method] += p.amount;
    for (const item of sale.items) {
      const entry = dishes.get(item.dishId) ?? { name: item.name, qty: 0, revenue: 0 };
      entry.qty += item.qty;
      entry.revenue += item.qty * item.price;
      dishes.set(item.dishId, entry);
    }
  }
  const startOfToday = startOfDay(now);
  const openToday = openTickets.filter((t) => t.sentAt >= startOfToday && t.status !== "held").length;
  return {
    revenue,
    tips: today.reduce((sum, s) => sum + s.tip, 0),
    bills: today.length,
    tickets: today.reduce((sum, s) => sum + s.tickets, 0) + openToday,
    average: today.length ? Math.round(revenue / today.length) : 0,
    byMethod,
    top: [...dishes.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue || a.name.localeCompare(b.name)).slice(0, 5),
  };
}

/* ------------------------------------------------------------------------------------------------ Carta */

export function validateDish(input: { name: string; price: string }, dishes: Dish[], editingId?: string): { name?: string; price?: string } {
  const errors: { name?: string; price?: string } = {};
  const name = input.name.trim();
  if (!name) errors.name = "Escribe el nombre del plato.";
  else if (name.length > MAX_NAME) errors.name = `Máximo ${MAX_NAME} caracteres.`;
  else if (dishes.some((d) => d.id !== editingId && d.name.toLowerCase() === name.toLowerCase())) errors.name = "Ya hay un plato con ese nombre.";
  const price = parseAmount(input.price);
  if (price === null) errors.price = "Escribe el precio en pesos, solo números.";
  else if (price < 100) errors.price = "El precio mínimo es $ 100.";
  else if (price > MAX_PRICE) errors.price = "El precio máximo es $ 1.000.000.";
  return errors;
}

/* ------------------------------------------------------------------------------------------------ Semilla */

export interface Seed {
  tables: Table[];
  dishes: Dish[];
  lines: Line[];
  tickets: Ticket[];
  sales: Sale[];
  closes: CashClose[];
}

function tableSeed(id: number, seats: number, patch: Partial<Table> = {}): Table {
  return { id: `m-${id}`, name: `Mesa ${id}`, seats, status: "free", guests: 0, openedAt: null, mergedInto: null, reservation: "", ...patch };
}

const D = (id: number, name: string, category: Category, price: number, available = true): Dish => ({ id: `d-${id}`, name, category, price, available });

export const SEED_DISHES: Dish[] = [
  D(1, "Empanadas de pipián", "entradas", 12_000),
  D(2, "Ceviche de camarón", "entradas", 24_000),
  D(3, "Patacones con hogao", "entradas", 14_000),
  D(4, "Sopa del día", "entradas", 11_000),
  D(5, "Bandeja paisa", "platos", 38_000),
  D(6, "Sancocho de gallina", "platos", 32_000),
  D(7, "Churrasco con papas", "platos", 42_000),
  D(8, "Trucha al ajillo", "platos", 36_000),
  D(9, "Arroz con coco y pollo", "platos", 29_000),
  D(10, "Ajiaco santafereño", "platos", 31_000, false),
  D(11, "Limonada de coco", "bebidas", 9_500),
  D(12, "Jugo natural", "bebidas", 8_000),
  D(13, "Cerveza artesanal", "bebidas", 12_000),
  D(14, "Agua con gas", "bebidas", 4_000),
  D(15, "Café de la casa", "bebidas", 4_500),
  D(16, "Tres leches", "postres", 12_000),
  D(17, "Brownie con helado", "postres", 13_000),
  D(18, "Arequipe con queso", "postres", 9_000),
];

function blankTables(): Table[] {
  return [tableSeed(1, 4), tableSeed(2, 2), tableSeed(3, 2), tableSeed(4, 4), tableSeed(5, 4), tableSeed(6, 6)];
}

export function buildSeed(now: number = Date.now()): Seed {
  if (isBlankStart(SLUG)) return { tables: blankTables(), dishes: [], lines: [], tickets: [], sales: [], closes: [] };

  const dish = (n: number) => SEED_DISHES.find((d) => d.id === `d-${n}`)!;
  const line = (id: string, tableId: string, n: number, qty: number, ticketId: string, course: number, extra: Partial<Line> = {}): Line => ({
    id,
    tableId,
    dishId: `d-${n}`,
    name: dish(n).name,
    price: dish(n).price,
    qty,
    note: "",
    allergens: [],
    course,
    ticketId,
    ...extra,
  });
  const ticket = (id: string, tableId: string, number: number, course: number, status: TicketStatus, sentMinAgo: number, readyMinAgo: number | null = null, deliveredMinAgo: number | null = null): Ticket => ({
    id,
    tableId,
    number: number + 14,
    course,
    status,
    sentAt: now - sentMinAgo * MINUTE,
    readyAt: readyMinAgo === null ? null : now - readyMinAgo * MINUTE,
    deliveredAt: deliveredMinAgo === null ? null : now - deliveredMinAgo * MINUTE,
  });

  const tables: Table[] = [
    tableSeed(1, 4, { status: "occupied", guests: 3, openedAt: now - 38 * MINUTE, waiter: "Camila" }),
    tableSeed(2, 2, { status: "occupied", guests: 2, openedAt: now - 22 * MINUTE, waiter: "Julián" }),
    tableSeed(3, 2),
    tableSeed(4, 4, { status: "bill", guests: 4, openedAt: now - 70 * MINUTE, waiter: "Marta" }),
    tableSeed(5, 4, { status: "reserved", reservation: "Familia Pardo · 8:30 p. m." }),
    tableSeed(6, 6),
    tableSeed(7, 2, { status: "occupied", guests: 2, openedAt: now - 6 * MINUTE, waiter: "Camila" }),
    tableSeed(8, 4),
  ];

  const tickets: Ticket[] = [
    ticket("tk-1", "m-1", 1, 1, "delivered", 36, 31, 30),
    ticket("tk-2", "m-1", 2, 2, "ready", 14, 1),
    ticket("tk-3", "m-2", 3, 1, "preparing", 17),
    ticket("tk-4", "m-2", 4, 3, "held", 15),
    ticket("tk-5", "m-4", 5, 1, "delivered", 66, 60, 58),
    ticket("tk-6", "m-4", 6, 2, "delivered", 50, 38, 36),
    ticket("tk-7", "m-4", 7, 3, "delivered", 25, 20, 18),
    ticket("tk-8", "m-7", 8, 1, "new", 4),
  ];

  const lines: Line[] = [
    line("l-1", "m-1", 1, 2, "tk-1", 1),
    line("l-2", "m-1", 11, 2, "tk-1", 1),
    line("l-3", "m-1", 5, 1, "tk-2", 2),
    line("l-4", "m-1", 6, 1, "tk-2", 2),
    line("l-5", "m-1", 9, 1, "tk-2", 2, { note: "sin cebolla" }),
    line("l-6", "m-2", 7, 1, "tk-3", 1, { note: "término medio" }),
    line("l-7", "m-2", 8, 1, "tk-3", 1, { note: "sin cebolla", allergens: ["pescado"] }),
    line("l-8", "m-2", 16, 2, "tk-4", 3, { allergens: ["lacteos", "huevo"] }),
    line("l-9", "m-4", 2, 2, "tk-5", 1, { allergens: ["mariscos"] }),
    line("l-10", "m-4", 3, 1, "tk-5", 1),
    line("l-11", "m-4", 13, 4, "tk-5", 1),
    line("l-12", "m-4", 5, 2, "tk-6", 2),
    line("l-13", "m-4", 9, 1, "tk-6", 2),
    line("l-14", "m-4", 16, 2, "tk-7", 3),
    line("l-15", "m-7", 4, 2, "tk-8", 1, { note: "sin cilantro" }),
    line("l-16", "m-7", 12, 1, "tk-8", 1, { note: "sin azúcar" }),
  ];

  // Cuentas ya cobradas hoy, repartidas entre la medianoche y ahora para que el reporte siempre tenga el día.
  const start = startOfDay(now);
  const history: { table: string; guests: number; items: [number, number][]; method: PayMethod; tip: boolean; tickets: number }[] = [
    { table: "Mesa 3", guests: 2, items: [[5, 2], [11, 2]], method: "cash", tip: true, tickets: 2 },
    { table: "Mesa 6", guests: 5, items: [[1, 3], [6, 3], [13, 5], [16, 2]], method: "card", tip: true, tickets: 3 },
    { table: "Mesa 1", guests: 2, items: [[7, 1], [8, 1], [14, 2]], method: "transfer", tip: false, tickets: 2 },
    { table: "Mesa 8", guests: 3, items: [[9, 3], [12, 3], [18, 1]], method: "cash", tip: true, tickets: 2 },
    { table: "Mesa 2", guests: 2, items: [[2, 1], [5, 1], [15, 2]], method: "card", tip: true, tickets: 2 },
    { table: "Mesa 5", guests: 4, items: [[5, 2], [6, 1], [11, 3], [17, 2]], method: "card", tip: true, tickets: 3 },
  ];
  const sales: Sale[] = history.map((h, i) => {
    const items: SaleItem[] = h.items.map(([n, qty]) => ({ dishId: `d-${n}`, name: dish(n).name, price: dish(n).price, qty }));
    const sub = items.reduce((sum, it) => sum + it.price * it.qty, 0);
    const tip = h.tip ? suggestedTip(sub) : 0;
    return {
      id: `v-${i + 1}`,
      tableName: h.table,
      guests: h.guests,
      closedAt: start + Math.floor(((now - start) * (i + 1)) / (history.length + 1)),
      items,
      subtotal: sub,
      tip,
      total: sub + tip,
      payments: [{ label: "Cuenta completa", method: h.method, amount: sub + tip }],
      tickets: h.tickets,
      waiter: WAITERS[i % WAITERS.length],
    };
  });

  return { tables, dishes: SEED_DISHES, lines, tickets, sales, closes: [] };
}
