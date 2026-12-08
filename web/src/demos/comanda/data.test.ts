import { describe, expect, it } from "vitest";
import {
  addDishToLines,
  advanceTicket,
  allocate,
  billTotals,
  buildSeed,
  cashExpected,
  closeBill,
  closeCash,
  closesOfDay,
  differenceText,
  dayReport,
  delayLevel,
  elapsedMs,
  formatElapsed,
  freeTables,
  LATE_AFTER,
  mergeTables,
  MINUTE,
  moveTable,
  openTable,
  parseAmount,
  paymentsMatch,
  releaseTable,
  requestBill,
  sendDrafts,
  seatsOf,
  splitByItems,
  splitEqual,
  subtotal,
  tipsByWaiter,
  suggestedTip,
  ticketElapsed,
  validateCashClose,
  validateDish,
  validateGuests,
  validateSend,
  WARN_AFTER,
  type Dish,
  type Line,
  type Sale,
  type Table,
  type Ticket,
} from "./data";

const NOW = new Date(2026, 2, 14, 15, 0, 0).getTime();

const tables = (): Table[] => [
  { id: "a", name: "Mesa A", seats: 4, status: "free", guests: 0, openedAt: null, mergedInto: null, reservation: "" },
  { id: "b", name: "Mesa B", seats: 2, status: "free", guests: 0, openedAt: null, mergedInto: null, reservation: "" },
  { id: "c", name: "Mesa C", seats: 2, status: "reserved", guests: 0, openedAt: null, mergedInto: null, reservation: "Pardo" },
];
const dish = (patch: Partial<Dish> = {}): Dish => ({ id: "d1", name: "Bandeja", category: "platos", price: 38_000, available: true, ...patch });
const counter = () => {
  let n = 0;
  return () => `id-${++n}`;
};

describe("dinero", () => {
  it("lee montos con separadores y rechaza lo que no es número", () => {
    expect(parseAmount("12.500")).toBe(12_500);
    expect(parseAmount("$ 8 000")).toBe(8_000);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("12,5x")).toBeNull();
    expect(parseAmount("-3")).toBeNull();
  });

  it("suma la cuenta y sugiere propina redondeada al centenar", () => {
    const lines = [{ price: 38_000, qty: 2 }, { price: 9_500, qty: 3 }];
    expect(subtotal(lines)).toBe(104_500);
    expect(suggestedTip(104_500)).toBe(10_500);
    expect(suggestedTip(12_340)).toBe(1_200);
    expect(billTotals(lines, 10_500)).toEqual({ subtotal: 104_500, tip: 10_500, total: 115_000 });
  });

  it("reparte sin perder ni inventar pesos", () => {
    expect(splitEqual(100_000, 3)).toEqual([33_334, 33_333, 33_333]);
    expect(splitEqual(10, 4)).toEqual([3, 3, 2, 2]);
    expect(splitEqual(7, 1)).toEqual([7]);
    for (const total of [0, 1, 99, 115_001, 1_234_567]) {
      for (let parts = 1; parts <= 9; parts++) {
        const shares = splitEqual(total, parts);
        expect(shares.reduce((a, b) => a + b, 0)).toBe(total);
        expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("allocate respeta la proporción y la suma, también con pesos en cero", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(100, [3, 1])).toEqual([75, 25]);
    expect(allocate(10, [0, 0])).toEqual([5, 5]);
    expect(allocate(5, [0, 10])).toEqual([0, 5]);
    expect(allocate(0, [2, 3])).toEqual([0, 0]);
  });

  it("divide por ítems con la propina proporcional y sin perder pesos", () => {
    const lines = [
      { id: "1", price: 30_000, qty: 1 },
      { id: "2", price: 10_000, qty: 2 },
      { id: "3", price: 5_001, qty: 1 },
    ];
    const shares = splitByItems(lines, { "1": 0, "2": 1, "3": 1 }, 2, 5_500);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(55_001 + 5_500);
    expect(shares[0]).toBeGreaterThan(30_000);
    // Sin asignar, todo va a la primera persona.
    expect(splitByItems(lines, {}, 3, 0)).toEqual([55_001, 0, 0]);
  });
});

describe("mesas", () => {
  it("valida cuántas personas caben", () => {
    expect(validateGuests(0, 4)).toContain("al menos 1");
    expect(validateGuests(5, 4)).toContain("4 lugares");
    expect(validateGuests(4, 4)).toBeNull();
  });

  it("abre una libre o reservada, pero no una ocupada", () => {
    let t = openTable(tables(), "a", 3, NOW);
    expect(t[0]).toMatchObject({ status: "occupied", guests: 3, openedAt: NOW });
    t = openTable(t, "a", 1, NOW + 1);
    expect(t[0].guests).toBe(3);
    expect(openTable(tables(), "c", 2, NOW)[2]).toMatchObject({ status: "occupied", reservation: "" });
  });

  it("pide la cuenta solo desde ocupada", () => {
    expect(requestBill(tables(), "a")[0].status).toBe("free");
    expect(requestBill(openTable(tables(), "a", 2, NOW), "a")[0].status).toBe("bill");
  });

  it("junta una mesa libre y suma lugares; liberar suelta a las dos", () => {
    let t = openTable(tables(), "a", 4, NOW);
    expect(mergeTables(t, "a", "c")).toEqual(t);
    t = mergeTables(t, "a", "b");
    expect(seatsOf(t, "a")).toBe(6);
    expect(freeTables(t).map((x) => x.id)).toEqual([]);
    t = releaseTable(t, "a");
    expect(t.map((x) => x.status)).toEqual(["free", "free", "reserved"]);
    expect(t[1].mergedInto).toBeNull();
  });

  it("mueve el pedido y las comandas a una mesa libre", () => {
    const lines: Line[] = [{ id: "l", tableId: "a", dishId: "d1", name: "Bandeja", price: 38_000, qty: 1, note: "", allergens: [], course: 1, ticketId: "tk" }];
    const tickets: Ticket[] = [{ id: "tk", tableId: "a", number: 1, course: 1, status: "new", sentAt: NOW, readyAt: null, deliveredAt: null }];
    const opened = openTable(tables(), "a", 2, NOW);
    const moved = moveTable(opened, lines, tickets, "a", "b");
    expect(moved.moved).toBe(true);
    expect(moved.tables[0].status).toBe("free");
    expect(moved.tables[1]).toMatchObject({ status: "occupied", guests: 2, openedAt: NOW });
    expect(moved.lines[0].tableId).toBe("b");
    expect(moved.tickets[0].tableId).toBe("b");
    expect(moveTable(opened, lines, tickets, "a", "c").moved).toBe(false);
  });
});

describe("pedido y comandas", () => {
  it("agrega platos y acumula cantidad; un plato agotado no entra", () => {
    const id = counter();
    let lines = addDishToLines([], "a", dish(), id);
    lines = addDishToLines(lines, "a", dish(), id);
    expect(lines).toHaveLength(1);
    expect(lines[0].qty).toBe(2);
    expect(addDishToLines(lines, "a", dish({ available: false }), id)).toEqual(lines);
  });

  it("no envía si no hay nada o si un plato se agotó", () => {
    expect(validateSend([], [dish()])).toHaveLength(1);
    const lines = addDishToLines([], "a", dish(), counter());
    expect(validateSend(lines, [dish()])).toEqual([]);
    expect(validateSend(lines, [dish({ available: false })])[0]).toContain("agotado");
  });

  it("envía una comanda por tiempo: el primero sale y los siguientes esperan", () => {
    const id = counter();
    let lines = addDishToLines([], "a", dish({ id: "d1" }), id);
    lines = addDishToLines(lines, "a", dish({ id: "d2", name: "Tres leches" }), id).map((l) => (l.dishId === "d2" ? { ...l, course: 2 } : l));
    const sent = sendDrafts(lines, [], [], "a", NOW, id);
    expect(sent.created.map((t) => [t.course, t.status, t.number])).toEqual([[1, "new", 1], [2, "held", 2]]);
    expect(sent.lines.every((l) => l.ticketId)).toBe(true);
    // Lanzar el segundo reinicia su cronómetro.
    const launched = advanceTicket(sent.created[1], NOW + 5 * MINUTE);
    expect(launched).toMatchObject({ status: "new", sentAt: NOW + 5 * MINUTE });
  });

  it("un segundo pedido sale de una vez si el tiempo anterior ya se entregó", () => {
    const id = counter();
    const done: Ticket = { id: "x", tableId: "a", number: 1, course: 1, status: "delivered", sentAt: NOW, readyAt: NOW, deliveredAt: NOW, };
    const lines = addDishToLines([], "a", dish(), id).map((l) => ({ ...l, course: 2 }));
    expect(sendDrafts(lines, [done], [], "a", NOW, id).created[0].status).toBe("new");
  });

  it("avanza new → preparing → ready → delivered y se detiene", () => {
    let t: Ticket = { id: "t", tableId: "a", number: 1, course: 1, status: "new", sentAt: NOW, readyAt: null, deliveredAt: null };
    t = advanceTicket(t, NOW + MINUTE);
    expect(t.status).toBe("preparing");
    t = advanceTicket(t, NOW + 8 * MINUTE);
    expect(t).toMatchObject({ status: "ready", readyAt: NOW + 8 * MINUTE });
    t = advanceTicket(t, NOW + 9 * MINUTE);
    expect(t).toMatchObject({ status: "delivered", deliveredAt: NOW + 9 * MINUTE });
    expect(advanceTicket(t, NOW + 20 * MINUTE)).toBe(t);
  });
});

describe("cronómetros", () => {
  const base: Ticket = { id: "t", tableId: "a", number: 1, course: 1, status: "preparing", sentAt: NOW, readyAt: null, deliveredAt: null };

  it("da formato mm:ss y h:mm:ss y nunca es negativo", () => {
    expect(formatElapsed(0)).toBe("00:00");
    expect(formatElapsed(4 * MINUTE + 7_000)).toBe("04:07");
    expect(formatElapsed(3_750_000)).toBe("1:02:30");
    expect(formatElapsed(-5_000)).toBe("00:00");
    expect(elapsedMs(NOW, NOW - 1_000)).toBe(0);
  });

  it("alerta de demora con un reloj inyectado", () => {
    const clock = (min: number) => () => NOW + min * MINUTE;
    expect(delayLevel(base, clock(WARN_AFTER / MINUTE - 1)())).toBe("ok");
    expect(delayLevel(base, clock(WARN_AFTER / MINUTE)())).toBe("warn");
    expect(delayLevel(base, clock(LATE_AFTER / MINUTE)())).toBe("late");
    expect(delayLevel({ ...base, status: "ready" }, clock(60)())).toBe("ok");
    expect(delayLevel({ ...base, status: "held" }, clock(60)())).toBe("ok");
  });

  it("el cronómetro se detiene al salir de cocina y al entregar", () => {
    expect(ticketElapsed(base, NOW + 3 * MINUTE)).toBe(3 * MINUTE);
    const ready = { ...base, status: "ready" as const, readyAt: NOW + 7 * MINUTE };
    expect(ticketElapsed(ready, NOW + 30 * MINUTE)).toBe(7 * MINUTE);
    expect(ticketElapsed({ ...ready, status: "delivered", deliveredAt: NOW + 9 * MINUTE }, NOW + 30 * MINUTE)).toBe(9 * MINUTE);
  });
});

describe("cobro y reporte", () => {
  it("cierra la cuenta: la venta guarda lo enviado y la mesa queda libre", () => {
    const id = counter();
    const opened = openTable(tables(), "a", 2, NOW);
    let lines = addDishToLines([], "a", dish(), id);
    lines = addDishToLines(lines, "a", dish({ id: "d2", price: 9_500 }), id);
    const sent = sendDrafts(lines, [], [], "a", NOW, id);
    const total = billTotals(sent.lines, 4_750);
    expect(paymentsMatch([{ label: "Persona 1", method: "cash", amount: 20_000 }], total.total)).toBe(false);
    const payments = splitEqual(total.total, 2).map((amount, i) => ({ label: `Persona ${i + 1}`, method: "card" as const, amount }));
    expect(paymentsMatch(payments, total.total)).toBe(true);
    const closed = closeBill(opened, sent.lines, sent.tickets, "a", payments, 4_750, NOW + 40 * MINUTE, id);
    expect(closed.sale).toMatchObject({ subtotal: 47_500, tip: 4_750, total: 52_250, tickets: 1 });
    expect(closed.tables[0]).toMatchObject({ status: "free", guests: 0 });
    expect(closed.lines).toEqual([]);
    expect(closed.tickets).toEqual([]);
  });

  it("el reporte del día suma ventas, ticket promedio y platos más vendidos", () => {
    const seed = buildSeed(NOW);
    const report = dayReport(seed.sales, seed.tickets, NOW);
    expect(report.bills).toBe(seed.sales.length);
    expect(report.revenue).toBe(seed.sales.reduce((s, v) => s + v.total, 0));
    expect(report.average).toBe(Math.round(report.revenue / report.bills));
    expect(report.byMethod.cash + report.byMethod.card + report.byMethod.transfer).toBe(report.revenue);
    expect(report.top).toHaveLength(5);
    expect(report.top[0].qty).toBeGreaterThanOrEqual(report.top[1].qty);
    // Ventas de otro día no cuentan.
    const old = seed.sales.map((s) => ({ ...s, closedAt: s.closedAt - 2 * 86_400_000 }));
    expect(dayReport(old, [], NOW).bills).toBe(0);
  });
});

describe("carta y semilla", () => {
  it("valida nombre y precio", () => {
    const dishes = [dish()];
    expect(validateDish({ name: "", price: "5000" }, dishes).name).toContain("nombre");
    expect(validateDish({ name: "bandeja", price: "5000" }, dishes).name).toContain("Ya hay");
    expect(validateDish({ name: "bandeja", price: "5000" }, dishes, "d1").name).toBeUndefined();
    expect(validateDish({ name: "Sopa", price: "abc" }, dishes).price).toContain("solo números");
    expect(validateDish({ name: "Sopa", price: "50" }, dishes).price).toContain("mínimo");
    expect(validateDish({ name: "Sopa", price: "9.000.000" }, dishes).price).toContain("máximo");
    expect(validateDish({ name: "Sopa", price: "9.500" }, dishes)).toEqual({});
  });

  it("la semilla es coherente: hay un plato agotado, una demora y una reserva", () => {
    const seed = buildSeed(NOW);
    expect(seed.dishes.some((d) => !d.available)).toBe(true);
    expect(seed.tickets.some((t) => delayLevel(t, NOW) === "late")).toBe(true);
    expect(seed.tables.some((t) => t.status === "reserved")).toBe(true);
    for (const l of seed.lines) expect(seed.tickets.some((t) => t.id === l.ticketId)).toBe(true);
  });
});

describe("cierre de caja y propinas", () => {
  const sale = (id: string, waiter: string, subtotal: number, tip: number, cash: number, at = NOW): Sale =>
    ({ id, closedAt: at, tableName: "Mesa 1", guests: 2, items: [], subtotal, tip, total: subtotal + tip, tickets: 1, waiter, payments: [{ label: "Persona 1", method: "cash", amount: cash }, { label: "Persona 2", method: "card", amount: subtotal + tip - cash }] });
  const sales = [sale("a", "Camila", 40_000, 4_000, 30_000), sale("b", "Camila", 20_000, 2_000, 0), sale("c", "", 10_000, 0, 10_000), sale("old", "Marta", 99_000, 9_900, 99_000, NOW - 2 * 86_400_000)];

  it("agrupa propinas por mesero solo con el día de hoy y deja \"Sin asignar\"", () => {
    const rows = tipsByWaiter(sales, NOW);
    expect(rows[0]).toEqual({ waiter: "Camila", bills: 2, sales: 60_000, tips: 6_000 });
    expect(rows.find((r) => r.waiter === "Sin asignar")).toMatchObject({ bills: 1, tips: 0 });
    expect(rows.some((r) => r.waiter === "Marta")).toBe(false);
  });

  it("el efectivo esperado suma solo pagos en efectivo de hoy", () => {
    expect(cashExpected(sales, NOW)).toBe(40_000);
  });

  it("no deja cerrar con mesas abiertas, sin cuentas o con un valor inválido", () => {
    expect(validateCashClose("40000", 2, 3)).toMatch(/2 mesas abiertas/);
    expect(validateCashClose("40000", 1, 3)).toMatch(/1 mesa abierta/);
    expect(validateCashClose("40000", 0, 0)).toMatch(/ninguna cuenta/);
    expect(validateCashClose("  ", 0, 3)).toMatch(/Escribe/);
    expect(validateCashClose("abc", 0, 3)).toMatch(/pesos/);
    expect(validateCashClose("0", 0, 3)).toBeNull();
    expect(validateCashClose("40.000", 0, 3)).toBeNull();
  });

  it("calcula la diferencia: faltante, sobrante o cuadre", () => {
    expect(closeCash(sales, "38000", NOW, "x")).toMatchObject({ expected: 40_000, counted: 38_000, difference: -2_000, bills: 3 });
    expect(differenceText(-2_000, (n) => String(n))).toBe("Faltan 2000.");
    expect(differenceText(500, (n) => String(n))).toBe("Sobran 500.");
    expect(differenceText(0, String)).toBe("La caja cuadra.");
  });

  it("solo lista los cierres de hoy, el más reciente primero", () => {
    const a = closeCash(sales, "40000", NOW, "1");
    const b = closeCash(sales, "40000", NOW + MINUTE, "2");
    const old = { ...a, id: "3", at: NOW - 2 * 86_400_000 };
    expect(closesOfDay([a, old, b], NOW).map((c) => c.id)).toEqual(["2", "1"]);
  });

  it("abrir una mesa guarda el mesero y liberarla lo borra", () => {
    const opened = openTable(tables(), "a", 2, NOW, "Marta");
    expect(opened[0].waiter).toBe("Marta");
    expect(releaseTable(opened, "a")[0].waiter).toBe("");
  });
});
