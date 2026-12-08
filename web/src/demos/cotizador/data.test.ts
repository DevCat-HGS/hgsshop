import { describe, expect, it } from "vitest";
import {
  allowedTransitions,
  applyStatus,
  buildSeed,
  bundleLines,
  bundlePrice,
  computeTotals,
  daysLeft,
  duplicateQuote,
  effectiveStatus,
  expiringSoon,
  formatQuoteNumber,
  isValidDocument,
  lineGross,
  lineTotal,
  nextQuoteNumber,
  quoteStats,
  quoteTotals,
  roundDiv,
  validateCustomer,
  validateBundle,
  validateItem,
  validateLine,
  validateQuote,
  validUntil,
  type Quote,
  type QuoteLine,
} from "./data";

const line = (qty: number, unitPrice: number, discountPct = 0, id = "l"): QuoteLine => ({ id, itemId: "", description: "Trabajo", unit: "und", qty, unitPrice, discountPct });

// Lunes 2 de noviembre de 2026 (hora local).
const NOV_2 = new Date(2026, 10, 2, 15, 30).getTime();

function quote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: "q",
    number: 1,
    customerId: "c",
    issuedAt: new Date(2026, 10, 2).getTime(),
    validDays: 15,
    lines: [line(1, 100_000)],
    globalDiscountPct: 0,
    applyIva: true,
    ivaPct: 19,
    notes: "",
    terms: "",
    status: "sent",
    history: [],
    ...overrides,
  };
}

describe("redondeo y líneas", () => {
  it("redondea a la mitad hacia arriba con enteros", () => {
    expect(roundDiv(5, 2)).toBe(3);
    expect(roundDiv(1, 3)).toBe(0);
    expect(roundDiv(2, 3)).toBe(1);
    expect(roundDiv(950, 100)).toBe(10);
  });

  it("calcula el valor de una línea sin errores de coma flotante", () => {
    expect(lineGross(line(1.15, 100))).toBe(115);
    expect(lineGross(line(0.07, 100))).toBe(7);
    expect(lineGross(line(1.5, 33_333))).toBe(50_000);
    expect(lineGross(line(3, 19_990))).toBe(59_970);
  });

  it("aplica el descuento de la línea", () => {
    expect(lineTotal(line(2, 50_000, 10))).toBe(90_000);
    expect(lineTotal(line(2, 50_000, 100))).toBe(0);
  });
});

describe("totales", () => {
  const lines = [line(2, 50_000, 10, "a"), line(1.5, 33_333, 0, "b")];

  it("suma descuentos por línea, descuento general e IVA", () => {
    expect(computeTotals(lines, 5, true, 19)).toEqual({
      gross: 150_000,
      lineDiscounts: 10_000,
      subtotal: 140_000,
      globalDiscount: 7_000,
      base: 133_000,
      iva: 25_270,
      total: 158_270,
    });
  });

  it("sin IVA el total es la base", () => {
    const totals = computeTotals(lines, 5, false, 19);
    expect(totals.iva).toBe(0);
    expect(totals.total).toBe(133_000);
  });

  it("redondea el IVA a pesos enteros", () => {
    expect(computeTotals([line(1, 1_005)], 0, true, 19).iva).toBe(191);
    expect(computeTotals([line(1, 50)], 0, true, 19).iva).toBe(10);
  });

  it("una cotización sin líneas suma cero", () => {
    expect(computeTotals([], 10, true, 19).total).toBe(0);
  });

  it("todos los valores son enteros", () => {
    const t = quoteTotals(quote({ lines: [line(7.33, 12_345, 7), line(0.3, 999, 3)], globalDiscountPct: 4 }));
    for (const value of Object.values(t)) expect(Number.isInteger(value)).toBe(true);
    expect(t.total).toBe(t.base + t.iva);
  });
});

describe("consecutivo", () => {
  it("empieza en 1 y nunca repite el mayor", () => {
    expect(nextQuoteNumber([])).toBe(1);
    expect(nextQuoteNumber([{ number: 1 }, { number: 5 }, { number: 3 }])).toBe(6);
  });

  it("da formato al número", () => {
    expect(formatQuoteNumber(6)).toBe("COT-0006");
    expect(formatQuoteNumber(12_345)).toBe("COT-12345");
  });
});

describe("vigencia y vencimiento", () => {
  it("la cotización vale durante todo el último día", () => {
    const q = quote();
    expect(validUntil(q)).toBe(new Date(2026, 10, 17).getTime());
    expect(daysLeft(q, new Date(2026, 10, 17, 23, 59).getTime())).toBe(0);
    expect(daysLeft(q, new Date(2026, 10, 18, 0, 1).getTime())).toBe(-1);
  });

  it("solo la enviada vence", () => {
    const late = new Date(2026, 10, 18, 9).getTime();
    expect(effectiveStatus(quote(), new Date(2026, 10, 17, 20).getTime())).toBe("sent");
    expect(effectiveStatus(quote(), late)).toBe("expired");
    expect(effectiveStatus(quote({ status: "draft" }), late)).toBe("draft");
    expect(effectiveStatus(quote({ status: "accepted" }), late)).toBe("accepted");
    expect(effectiveStatus(quote({ status: "rejected" }), late)).toBe("rejected");
  });

  it("lista las que vencen pronto, la más próxima primero", () => {
    const soon = quote({ id: "soon", validDays: 3 });
    const sooner = quote({ id: "sooner", validDays: 1 });
    const far = quote({ id: "far", validDays: 30 });
    const expired = quote({ id: "expired", validDays: 0 + 1, issuedAt: new Date(2026, 9, 1).getTime() });
    const draft = quote({ id: "draft", status: "draft", validDays: 2 });
    const result = expiringSoon([far, soon, expired, draft, sooner], NOV_2, 7).map((q) => q.id);
    expect(result).toEqual(["sooner", "soon"]);
  });
});

describe("estados", () => {
  it("el borrador solo pasa a enviada", () => {
    expect(allowedTransitions("draft")).toEqual(["sent"]);
    expect(applyStatus(quote({ status: "draft" }), "accepted", NOV_2)).toBeNull();
  });

  it("enviar fija la fecha de hoy y deja historial", () => {
    const sent = applyStatus(quote({ status: "draft", issuedAt: new Date(2026, 9, 20).getTime() }), "sent", NOV_2);
    expect(sent?.status).toBe("sent");
    expect(sent?.issuedAt).toBe(new Date(2026, 10, 2).getTime());
    expect(sent?.history).toEqual([{ status: "sent", at: NOV_2 }]);
  });

  it("aceptar o rechazar conserva la fecha y suma al historial", () => {
    const accepted = applyStatus(quote(), "accepted", NOV_2 + 1000);
    expect(accepted?.status).toBe("accepted");
    expect(accepted?.issuedAt).toBe(quote().issuedAt);
    expect(accepted?.history.at(-1)).toEqual({ status: "accepted", at: NOV_2 + 1000 });
  });

  it("una vencida no se puede aceptar, pero sí reenviar con vigencia nueva", () => {
    const late = new Date(2026, 10, 25, 9).getTime();
    expect(applyStatus(quote(), "accepted", late)).toBeNull();
    const resent = applyStatus(quote(), "sent", late);
    expect(resent?.issuedAt).toBe(new Date(2026, 10, 25).getTime());
    expect(effectiveStatus(resent!, late)).toBe("sent");
  });

  it("la aceptada y la rechazada solo se pueden volver a enviar", () => {
    expect(allowedTransitions("accepted")).toEqual(["sent"]);
    expect(allowedTransitions("rejected")).toEqual(["sent"]);
  });

  it("duplica como borrador nuevo con otro número", () => {
    let n = 0;
    const copy = duplicateQuote(quote({ status: "accepted", history: [{ status: "sent", at: 1 }] }), "q2", 2, NOV_2, () => `n${++n}`);
    expect(copy).toMatchObject({ id: "q2", number: 2, status: "draft", issuedAt: new Date(2026, 10, 2).getTime() });
    expect(copy.history).toEqual([{ status: "draft", at: NOV_2 }]);
    expect(copy.lines[0].id).toBe("n1");
  });
});

describe("estadísticas", () => {
  const quotes = [
    quote({ id: "1", status: "accepted", lines: [line(1, 100_000)] }),
    quote({ id: "2", status: "rejected" }),
    quote({ id: "3", status: "sent", lines: [line(1, 200_000)] }),
    quote({ id: "4", status: "sent", issuedAt: new Date(2026, 8, 1).getTime() }),
    quote({ id: "5", status: "draft" }),
  ];

  it("cuenta por estado efectivo, suma el valor en juego y calcula la tasa", () => {
    const s = quoteStats(quotes, NOV_2);
    expect(s.counts).toEqual({ draft: 1, sent: 1, accepted: 1, rejected: 1, expired: 1 });
    expect(s.inPlay).toBe(238_000);
    expect(s.acceptanceRate).toBeCloseTo(1 / 3);
  });

  it("sin cotizaciones resueltas no hay tasa", () => {
    expect(quoteStats([quote({ status: "draft" })], NOV_2).acceptanceRate).toBeNull();
    expect(quoteStats([], NOV_2).inPlay).toBe(0);
  });
});

describe("validación", () => {
  it("valida documentos de identidad", () => {
    expect(isValidDocument("900.123.456-7")).toBe(true);
    expect(isValidDocument("43215880")).toBe(true);
    expect(isValidDocument("12")).toBe(false);
    expect(isValidDocument("ABC123456")).toBe(false);
  });

  it("valida un ítem de la lista", () => {
    expect(validateItem({ name: "Pintura", unit: "m²", price: 14_500, category: "" })).toEqual({});
    const errors = validateItem({ name: "Pi", unit: "", price: 0, category: "" });
    expect(Object.keys(errors).sort()).toEqual(["name", "price", "unit"]);
    expect(validateItem({ name: "Pintura", unit: "m²", price: 10.5, category: "" }).price).toBeDefined();
  });

  it("valida un cliente y rechaza documentos repetidos", () => {
    const others = [{ id: "c1", name: "Ana", document: "43.215.880", email: "", phone: "" }];
    expect(validateCustomer({ name: "Beatriz Gómez", document: "43215880", email: "", phone: "" }, others).document).toContain("Ya hay otro");
    expect(validateCustomer({ name: "Beatriz Gómez", document: "52.987.654", email: "x", phone: "12" }, others)).toMatchObject({ email: expect.any(String), phone: expect.any(String) });
  });

  it("valida las líneas", () => {
    expect(validateLine(line(1, 1000))).toEqual({});
    expect(validateLine(line(0, 1000)).qty).toBeDefined();
    expect(validateLine(line(1.234, 1000)).qty).toBeDefined();
    expect(validateLine(line(1, 1000, 101)).discountPct).toBeDefined();
    expect(validateLine({ ...line(1, 1000), description: " " }).description).toBeDefined();
  });

  it("valida la cotización completa", () => {
    const customers = [{ id: "c", name: "Ana", document: "12345", email: "", phone: "" }];
    expect(validateQuote(quote(), customers)).toEqual({ fields: {}, lines: {} });
    const bad = validateQuote(quote({ customerId: "", lines: [], validDays: 0 }), customers);
    expect(Object.keys(bad.fields).sort()).toEqual(["customerId", "lines", "validDays"]);
    expect(validateQuote(quote({ lines: [line(0, 1, 0, "x")] }), customers).lines.x?.qty).toBeDefined();
  });
});

describe("semilla", () => {
  it("es coherente: números únicos, clientes existentes y totales enteros", () => {
    const seed = buildSeed();
    expect(new Set(seed.quotes.map((q) => q.number)).size).toBe(seed.quotes.length);
    for (const q of seed.quotes) {
      expect(seed.customers.some((c) => c.id === q.customerId)).toBe(true);
      expect(validateQuote(q, seed.customers)).toEqual({ fields: {}, lines: {} });
      expect(Number.isInteger(quoteTotals(q).total)).toBe(true);
    }
  });

  it("muestra los cinco estados para poder probar el panel", () => {
    const now = Date.now();
    const states = new Set(buildSeed().quotes.map((q) => effectiveStatus(q, now)));
    expect([...states].sort()).toEqual(["accepted", "draft", "expired", "rejected", "sent"]);
  });
});

describe("paquetes", () => {
  const seed = buildSeed();
  const kitchen = seed.bundles[0];

  it("la semilla trae paquetes con ítems que existen", () => {
    expect(seed.bundles.length).toBeGreaterThanOrEqual(2);
    for (const b of seed.bundles) for (const l of b.lines) expect(seed.items.some((i) => i.id === l.itemId)).toBe(true);
  });

  it("convierte un paquete en líneas con los precios de hoy y ids nuevos", () => {
    let n = 0;
    const lines = bundleLines(kitchen, seed.items, () => `n-${++n}`);
    expect(lines).toHaveLength(kitchen.lines.length);
    expect(lines.map((l) => l.id)).toEqual(["n-1", "n-2", "n-3", "n-4"]);
    expect(lines[0]).toMatchObject({ itemId: "i-4", description: "Demolición de muro divisorio", unit: "m²", qty: 6, unitPrice: 65_000, discountPct: 0 });
  });

  it("omite los ítems que ya no existen en la lista de precios", () => {
    const items = seed.items.filter((i) => i.id !== "i-7");
    expect(bundleLines(kitchen, items, () => "x")).toHaveLength(kitchen.lines.length - 1);
  });

  it("el precio del paquete suma sus líneas a precios de hoy", () => {
    // 6 m² x 65.000 + 6 puntos x 95.000 + 4 ml x 690.000 + 8 jornadas x 110.000
    expect(bundlePrice(kitchen, seed.items)).toBe(390_000 + 570_000 + 2_760_000 + 880_000);
  });

  it("valida nombre, ítems y cantidades", () => {
    const ok = { name: "Baño completo", lines: [{ itemId: "i-4", qty: 2 }] };
    expect(validateBundle(ok, seed.bundles, seed.items)).toEqual({});
    expect(validateBundle({ ...ok, name: "ab" }, seed.bundles, seed.items).name).toMatch(/mínimo 3/);
    expect(validateBundle({ ...ok, name: "remodelación de cocina básica" }, seed.bundles, seed.items).name).toMatch(/Ya hay/);
    expect(validateBundle({ ...ok, lines: [] }, seed.bundles, seed.items).lines).toMatch(/al menos un ítem/);
    expect(validateBundle({ ...ok, lines: [{ itemId: "", qty: 1 }] }, seed.bundles, seed.items).lines).toMatch(/Elige un ítem/);
    expect(validateBundle({ ...ok, lines: [{ itemId: "i-4", qty: 0 }] }, seed.bundles, seed.items).lines).toMatch(/mayores que cero/);
    expect(validateBundle({ ...ok, lines: [{ itemId: "i-4", qty: null }] }, seed.bundles, seed.items).lines).toMatch(/mayores que cero/);
    expect(validateBundle({ ...ok, lines: [{ itemId: "i-4", qty: 1.234 }] }, seed.bundles, seed.items).lines).toMatch(/2 decimales/);
    expect(validateBundle({ ...ok, lines: [{ itemId: "i-4", qty: 1 }, { itemId: "i-4", qty: 2 }] }, seed.bundles, seed.items).lines).toMatch(/repetirse/);
  });
});