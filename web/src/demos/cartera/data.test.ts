import { describe, expect, it } from "vitest";
import {
  addDays,
  addPayment,
  agingBuckets,
  applyImport,
  balance,
  buildOutbox,
  buildSeed,
  collectedByMonth,
  debtorSummary,
  dayNumber,
  daysBetween,
  DEFAULT_REMINDERS,
  dueThisWeek,
  invoiceCode,
  nextNumber,
  parseAmount,
  parseDayText,
  renderTemplate,
  settlePayment,
  statementOf,
  statusOf,
  topDebtors,
  totalOverdue,
  totalReceivable,
  validateDebtor,
  validateImportRow,
  validateInvoice,
  validatePayment,
  validateVoid,
  type Debtor,
  type Invoice,
} from "./data";

const TODAY = "2026-12-07";
const money = (n: number) => `$${n}`;

const debtor = (id: string, name = id, document = "900.123.456-1"): Debtor => ({ id, name, document, phone: "300 555 0101" });

function invoice(over: Partial<Invoice> & { id: string }): Invoice {
  return { number: 1, debtorId: "d-1", concept: "Pedido", amount: 1_000_000, issued: "2026-11-01", due: "2026-12-01", payments: [], ...over };
}
const pay = (amount: number, date = "2026-11-10") => ({ id: `p-${amount}-${date}`, date, amount, note: "" });

describe("fechas", () => {
  it("calcula días entre fechas sin depender de la zona horaria ni del horario de verano", () => {
    expect(daysBetween("2026-03-01", "2026-03-31")).toBe(30);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-12-07", "2026-12-01")).toBe(-6);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-07", -7)).toBe("2026-11-30");
  });

  it("rechaza fechas que no existen", () => {
    expect(dayNumber("2026-02-30")).toBeNull();
    expect(dayNumber("2026-13-01")).toBeNull();
    expect(dayNumber("26-12-01")).toBeNull();
    expect(dayNumber("2028-02-29")).not.toBeNull();
    expect(dayNumber("2027-02-29")).toBeNull();
  });

  it("lee fechas de Excel en AAAA-MM-DD y D/M/AAAA", () => {
    expect(parseDayText("2026-12-07")).toBe("2026-12-07");
    expect(parseDayText("7/12/2026")).toBe("2026-12-07");
    expect(parseDayText("07-12-2026")).toBe("2026-12-07");
    expect(parseDayText("31/04/2026")).toBeNull();
    expect(parseDayText("mañana")).toBeNull();
  });
});

describe("saldos y abonos", () => {
  it("el saldo es el valor menos los abonos", () => {
    const inv = invoice({ id: "i", amount: 1_250_000, payments: [pay(500_000), pay(250_000)] });
    expect(balance(inv)).toBe(500_000);
  });

  it("no hay errores de redondeo con valores enteros grandes", () => {
    const inv = invoice({ id: "i", amount: 9_999_999_999, payments: [pay(3_333_333_333), pay(3_333_333_333), pay(3_333_333_333)] });
    expect(balance(inv)).toBe(0);
  });

  it("acepta un abono hasta el saldo exacto y rechaza uno de más", () => {
    const inv = invoice({ id: "i", amount: 1_000_000, payments: [pay(400_000)] });
    expect(validatePayment(inv, { amount: "600.000", date: TODAY }, TODAY, money)).toEqual({});
    expect(validatePayment(inv, { amount: "600001", date: TODAY }, TODAY, money).amount).toContain("no puede superar el saldo");
    expect(validatePayment(inv, { amount: "0", date: TODAY }, TODAY, money).amount).toBeDefined();
    expect(validatePayment(inv, { amount: "-5", date: TODAY }, TODAY, money).amount).toBeDefined();
    expect(validatePayment(inv, { amount: "10,5", date: TODAY }, TODAY, money).amount).toBeDefined();
    expect(validatePayment(inv, { amount: "", date: TODAY }, TODAY, money).amount).toBeDefined();
  });

  it("valida la fecha del abono: real, no anterior a la emisión y no futura", () => {
    const inv = invoice({ id: "i" });
    expect(validatePayment(inv, { amount: "1000", date: "2026-10-31" }, TODAY, money).date).toContain("anterior");
    expect(validatePayment(inv, { amount: "1000", date: "2026-12-08" }, TODAY, money).date).toContain("futura");
    expect(validatePayment(inv, { amount: "1000", date: "" }, TODAY, money).date).toBeDefined();
    expect(validatePayment(inv, { amount: "1000", date: TODAY }, TODAY, money).date).toBeUndefined();
  });

  it("una cuenta pagada o anulada no recibe abonos", () => {
    const paid = invoice({ id: "i", payments: [pay(1_000_000)] });
    expect(validatePayment(paid, { amount: "1", date: TODAY }, TODAY, money).amount).toContain("pagada");
    const voided = invoice({ id: "j", voided: { reason: "Duplicada", date: TODAY } });
    expect(validatePayment(voided, { amount: "1", date: TODAY }, TODAY, money).amount).toContain("anulada");
  });

  it("marcar pagada abona exactamente el saldo y deja la cuenta pagada", () => {
    const inv = invoice({ id: "i", payments: [pay(300_000)] });
    const payment = settlePayment(inv, TODAY, "p-x");
    expect(payment?.amount).toBe(700_000);
    const done = addPayment(inv, payment!);
    expect(balance(done)).toBe(0);
    expect(statusOf(done, TODAY)).toBe("pagada");
    expect(settlePayment(done, TODAY, "p-y")).toBeNull();
  });

  it("anular exige motivo y que no haya abonos", () => {
    expect(validateVoid(invoice({ id: "i" }), "")).toBeTruthy();
    expect(validateVoid(invoice({ id: "i" }), "Duplicada")).toBeNull();
    expect(validateVoid(invoice({ id: "i", payments: [pay(10)] }), "Duplicada")).toContain("abonos");
  });
});

describe("estados por fecha", () => {
  const due = (d: string, over: Partial<Invoice> = {}) => invoice({ id: "i", due: d, ...over });

  it("distingue al día, por vencer y vencida en los límites", () => {
    expect(statusOf(due("2026-12-06"), TODAY)).toBe("vencida");
    expect(statusOf(due("2026-12-07"), TODAY)).toBe("por_vencer");
    expect(statusOf(due("2026-12-14"), TODAY)).toBe("por_vencer");
    expect(statusOf(due("2026-12-15"), TODAY)).toBe("al_dia");
  });

  it("pagada y anulada mandan sobre la fecha", () => {
    expect(statusOf(due("2026-01-01", { payments: [pay(1_000_000)] }), TODAY)).toBe("pagada");
    expect(statusOf(due("2026-01-01", { voided: { reason: "Error", date: TODAY } }), TODAY)).toBe("anulada");
  });

  it("un abono parcial no cambia el estado por fecha", () => {
    expect(statusOf(due("2026-12-01", { payments: [pay(1)] }), TODAY)).toBe("vencida");
  });
});

describe("antigüedad de la cartera", () => {
  it("reparte el saldo abierto por tramos desde la emisión, en los límites", () => {
    const at = (age: number) => addDays(TODAY, -age);
    const list = [
      invoice({ id: "a", amount: 100, issued: at(0) }),
      invoice({ id: "b", amount: 200, issued: at(30) }),
      invoice({ id: "c", amount: 300, issued: at(31) }),
      invoice({ id: "d", amount: 400, issued: at(60) }),
      invoice({ id: "e", amount: 500, issued: at(61) }),
      invoice({ id: "f", amount: 600, issued: at(90) }),
      invoice({ id: "g", amount: 700, issued: at(91) }),
      invoice({ id: "h", amount: 800, issued: at(400), payments: [pay(800, at(399))] }),
      invoice({ id: "i", amount: 900, issued: at(200), voided: { reason: "Error", date: TODAY } }),
    ];
    const rows = agingBuckets(list, TODAY);
    expect(rows.map((r) => r.amount)).toEqual([300, 700, 1100, 700]);
    expect(rows.map((r) => r.count)).toEqual([2, 2, 2, 1]);
    expect(rows.reduce((s, r) => s + r.amount, 0)).toBe(totalReceivable(list));
  });

  it("calcula lo vencido y los 5 mayores deudores", () => {
    const debtors = ["a", "b", "c", "d", "e", "f", "g"].map((id) => debtor(id));
    const list = debtors.map((d, i) => invoice({ id: `i-${d.id}`, number: i + 1, debtorId: d.id, amount: (i + 1) * 100, due: i === 0 ? "2026-12-20" : "2026-12-01" }));
    expect(totalOverdue(list, TODAY)).toBe(list.reduce((s, i) => s + i.amount, 0) - 100);
    const top = topDebtors(debtors, list, TODAY);
    expect(top.map((t) => t.debtor.id)).toEqual(["g", "f", "e", "d", "c"]);
  });

  it("lista lo que vence en los próximos 7 días, en orden", () => {
    const list = [
      invoice({ id: "a", due: "2026-12-12" }),
      invoice({ id: "b", due: "2026-12-07" }),
      invoice({ id: "c", due: "2026-12-15" }),
      invoice({ id: "d", due: "2026-12-06" }),
      invoice({ id: "e", due: "2026-12-09", payments: [pay(1_000_000)] }),
    ];
    expect(dueThisWeek(list, TODAY).map((i) => i.id)).toEqual(["b", "a"]);
  });

  it("agrupa lo cobrado por mes, también al cruzar de año", () => {
    const list = [invoice({ id: "a", amount: 1000, payments: [pay(100, "2026-12-01"), pay(200, "2026-11-30"), pay(300, "2026-07-02")] }), invoice({ id: "b", payments: [pay(50, "2026-12-05")], voided: { reason: "Error", date: TODAY } })];
    const months = collectedByMonth(list, "2027-01-15", 4);
    expect(months.map((m) => m.month)).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"]);
    expect(months.map((m) => m.amount)).toEqual([0, 200, 100, 0]);
    expect(collectedByMonth(list, TODAY, 6).map((m) => m.amount)).toEqual([300, 0, 0, 0, 200, 100]);
  });
});

describe("validación de formularios", () => {
  it("valida la cuenta nueva campo por campo", () => {
    const debtors = [debtor("d-1")];
    const ok = { debtorId: "d-1", concept: "Pedido", amount: "1.250.000", issued: TODAY, due: "2027-01-06" };
    expect(validateInvoice(ok, debtors, TODAY)).toEqual({});
    const bad = validateInvoice({ debtorId: "", concept: "a", amount: "0", issued: "2026-12-08", due: "2026-12-01" }, debtors, TODAY);
    expect(Object.keys(bad).sort()).toEqual(["amount", "concept", "debtorId", "due", "issued"]);
    expect(validateInvoice({ ...ok, due: "2026-12-06" }, debtors, TODAY).due).toContain("anterior a la emisión");
    expect(validateInvoice({ ...ok, amount: "1,5" }, debtors, TODAY).amount).toBeDefined();
  });

  it("valida el cliente y no repite documentos", () => {
    const debtors = [debtor("d-1", "Tienda Uno", "900.123.456-1")];
    expect(validateDebtor({ name: "Tienda Dos", document: "52.345.678", phone: "300 555 0102" }, debtors)).toEqual({});
    expect(validateDebtor({ name: "Tienda Dos", document: "9001234561", phone: "300 555 0102" }, debtors).document).toContain("Ya hay");
    expect(validateDebtor({ name: "Tienda Uno", document: "900.123.456-1", phone: "300 555 0102" }, debtors, "d-1")).toEqual({});
    expect(Object.keys(validateDebtor({ name: "A", document: "12", phone: "1" }, debtors)).sort()).toEqual(["document", "name", "phone"]);
    expect(validateDebtor({ name: "Tienda Dos", document: "abc123456", phone: "300 555 0102" }, debtors).document).toBeDefined();
  });

  it("lee valores a la colombiana y rechaza decimales", () => {
    expect(parseAmount("1.250.000")).toBe(1_250_000);
    expect(parseAmount("$ 800000")).toBe(800_000);
    expect(parseAmount("10,5")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });

  it("numera las cuentas sin reutilizar números", () => {
    expect(nextNumber([])).toBe(1);
    expect(nextNumber([invoice({ id: "a", number: 7 }), invoice({ id: "b", number: 3, voided: { reason: "Error", date: TODAY } })])).toBe(8);
    expect(invoiceCode(7)).toBe("CC-0007");
  });
});

describe("importar cuentas", () => {
  const debtors = [debtor("d-1", "Tienda Doña Rosa", "900.123.456-1")];
  const row = { cliente: "Tienda Nueva", documento: "52.345.678", telefono: "300 555 0102", concepto: "Pedido", valor: "1.000.000", emision: "1/11/2026", vencimiento: "2026-12-01" };

  it("valida cada fila y explica el error", () => {
    expect(validateImportRow(row, debtors, TODAY).ok).toBe(true);
    expect(validateImportRow({ ...row, valor: "uno" }, debtors, TODAY)).toMatchObject({ ok: false });
    expect(validateImportRow({ ...row, vencimiento: "2026-10-01" }, debtors, TODAY)).toMatchObject({ ok: false, error: expect.stringContaining("anterior") });
    expect(validateImportRow({ ...row, documento: "", telefono: "" }, debtors, TODAY)).toMatchObject({ ok: false, error: expect.stringContaining("Cliente nuevo") });
    // Un cliente que ya existe no necesita documento ni teléfono.
    expect(validateImportRow({ ...row, cliente: "tienda dona rosa", documento: "", telefono: "" }, debtors, TODAY).ok).toBe(true);
  });

  it("reutiliza clientes, crea los nuevos una sola vez y sigue el consecutivo", () => {
    const records = [row, { ...row, concepto: "Otro pedido" }, { ...row, cliente: "Tienda Doña Rosa", documento: "900123456" }].map((r) => {
      const result = validateImportRow(r, debtors, TODAY);
      if (!result.ok) throw new Error(result.error);
      return result.record;
    });
    let n = 0;
    const out = applyImport(records, debtors, [invoice({ id: "x", number: 4 })], (p) => `${p}-${++n}`);
    expect(out.debtors).toHaveLength(2);
    expect(out.invoices.map((i) => i.number)).toEqual([4, 5, 6, 7]);
    expect(out.invoices[3].debtorId).toBe("d-1");
    expect(out.invoices[1].debtorId).toBe(out.invoices[2].debtorId);
  });
});

describe("recordatorios simulados", () => {
  const debtors = [debtor("d-1", "Tienda Doña Rosa")];
  const open = invoice({ id: "i-1", number: 12, concept: "Abarrotes", amount: 1_000_000, due: "2026-12-01", payments: [pay(250_000)] });

  it("arma el mensaje con los datos de la cuenta", () => {
    const text = renderTemplate("{cliente}: {numero} ({concepto}) por {saldo}, {plazo}. {vencimiento} {negocio}", open, debtors[0], "Aurora", TODAY, money);
    expect(text).toContain("Tienda Doña Rosa: CC-0012 (Abarrotes) por $750000, venció hace 6 días.");
    expect(text).toContain("Aurora");
    expect(renderTemplate("{otra}", open, debtors[0], "Aurora", TODAY, money)).toBe("{otra}");
  });

  it("deja listo solo el aviso más reciente, programa los futuros y no repite los enviados", () => {
    const items = buildOutbox(DEFAULT_REMINDERS, [open], debtors, [], TODAY);
    // Vence 2026-12-01: -3 (11-28) y +3 (12-04) ya pasaron, +15 (12-16) es futuro.
    expect(items.map((i) => [i.rule.id, i.state])).toEqual([
      ["r-2", "listo"],
      ["r-3", "programado"],
    ]);
    const after = buildOutbox(DEFAULT_REMINDERS, [open], debtors, [{ key: "i-1:r-2", at: TODAY }], TODAY);
    expect(after.map((i) => [i.rule.id, i.state])).toEqual([
      ["r-2", "enviado"],
      ["r-3", "programado"],
    ]);
  });

  it("no genera avisos de cuentas pagadas, anuladas ni con los recordatorios apagados", () => {
    const paid = invoice({ id: "p", payments: [pay(1_000_000)] });
    expect(buildOutbox(DEFAULT_REMINDERS, [paid], debtors, [], TODAY)).toEqual([]);
    expect(buildOutbox({ ...DEFAULT_REMINDERS, enabled: false }, [open], debtors, [], TODAY)).toEqual([]);
  });
});

describe("datos de ejemplo", () => {
  const seed = buildSeed(new Date(2026, 11, 7, 10).getTime());

  it("cubre todos los estados y todos los tramos, con saldos coherentes", () => {
    const states = new Set(seed.invoices.map((i) => statusOf(i, TODAY)));
    expect([...states].sort()).toEqual(["al_dia", "anulada", "pagada", "por_vencer", "vencida"]);
    expect(agingBuckets(seed.invoices, TODAY).every((r) => r.count > 0)).toBe(true);
    expect(seed.invoices.every((i) => i.payments.every((p) => p.date >= i.issued && p.date <= TODAY))).toBe(true);
    expect(seed.invoices.every((i) => paidTotalOk(i))).toBe(true);
    expect(new Set(seed.invoices.map((i) => i.number)).size).toBe(seed.invoices.length);
    expect(seed.invoices.every((i) => seed.debtors.some((d) => d.id === i.debtorId))).toBe(true);
  });
});

function paidTotalOk(i: Invoice) {
  return i.payments.reduce((s, p) => s + p.amount, 0) <= i.amount;
}

describe("estado de cuenta", () => {
  const seed = buildSeed(Date.parse("2026-12-07T15:00:00-05:00"));
  const today = "2026-12-07";

  it("coincide con el resumen del cliente: saldo, vencido y antigüedad", () => {
    for (const debtor of seed.debtors) {
      const st = statementOf(debtor, seed.invoices, today);
      const summary = debtorSummary(debtor, seed.invoices, today);
      expect(st.balance).toBe(summary.balance);
      expect(st.overdue).toBe(summary.overdue);
      expect(st.open).toHaveLength(summary.openCount);
      expect(st.aging.reduce((sum, r) => sum + r.amount, 0)).toBe(st.balance);
    }
  });

  it("lista primero las cuentas que vencen antes y deja los abonos del más reciente al más antiguo", () => {
    const top = topDebtors(seed.debtors, seed.invoices, today, 1)[0].debtor;
    const st = statementOf(top, seed.invoices, today);
    expect(st.open.length).toBeGreaterThan(1);
    expect(st.open.map((i) => i.due)).toEqual([...st.open.map((i) => i.due)].sort());
    const dates = st.payments.map((p) => p.payment.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("no cuenta las cuentas anuladas ni limita mal los abonos", () => {
    const debtor = seed.debtors[0];
    const voided = seed.invoices.map((i) => (i.debtorId === debtor.id ? { ...i, voided: { reason: "prueba", date: today } } : i));
    const st = statementOf(debtor, voided, today);
    expect(st).toMatchObject({ balance: 0, overdue: 0, paid: 0, open: [], payments: [] });
    expect(statementOf(debtor, seed.invoices, today, 1).payments.length).toBeLessThanOrEqual(1);
  });
});