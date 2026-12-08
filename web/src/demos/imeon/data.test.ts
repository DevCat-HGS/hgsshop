import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addAbono,
  addHistory,
  advanceOrder,
  applyDeviceEdit,
  applyImport,
  buildClose,
  buildDevice,
  buildSale,
  buildSeed,
  can,
  cashSummary,
  creditStatus,
  differencePhrase,
  draftTotal,
  EMPTY_DRAFT,
  EMPTY_SALE,
  entry,
  expiringWarranties,
  imeiDigits,
  inStock,
  inventoryValue,
  isCashClosed,
  luhnCheckDigit,
  luhnValid,
  openServiceOrder,
  reopenCash,
  saleBalance,
  SEED_USERS,
  serviceCandidates,
  toDay,
  validateAbono,
  validateClose,
  validateDevice,
  validateDeviceEdit,
  validateImei,
  validateImportRow,
  validateSale,
  validateServiceOrder,
  verifyImei,
  warrantyStatus,
  type Device,
  type DeviceDraft,
  type SaleDraft,
} from "./data";

const money = (n: number) => `$${n}`;
const [owner, seller] = SEED_USERS;
// Mediodía local de un día fijo: las fechas relativas del seed no dependen del reloj de quien corre la prueba.
const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();

function draftFor(imei: string, overrides: Partial<DeviceDraft> = {}): DeviceDraft {
  return { ...EMPTY_DRAFT, imei, serial: "ABCDE12345", model: "iPhone 13", storage: "128 GB", color: "Azul", condition: "usado", battery: "90", price: "2000000", ...overrides };
}

describe("IMEI y algoritmo de Luhn", () => {
  it("acepta un IMEI de ejemplo conocido y rechaza uno con el dígito cambiado", () => {
    expect(luhnValid("490154203237518")).toBe(true);
    expect(luhnValid("490154203237519")).toBe(false);
    expect(luhnValid("49015420323751x")).toBe(false);
  });

  it("calcula el dígito de control que completa los 14 primeros", () => {
    expect(luhnCheckDigit("49015420323751")).toBe("8");
    for (const body of ["35417712048316", "00000000000000", "99999999999999"]) expect(luhnValid(body + luhnCheckDigit(body))).toBe(true);
  });

  it("valida longitud, formato y Luhn con mensajes claros", () => {
    expect(validateImei("", [])).toMatch(/Escribe el IMEI/);
    expect(validateImei("4901 5420 3237 51", [])).toMatch(/15 dígitos y este tiene 14/);
    expect(validateImei("49015420323751A", [])).toMatch(/solo lleva números/);
    expect(validateImei("490154203237519", [])).toMatch(/no es válido/);
    expect(validateImei("490154203237518", [])).toBeNull();
    expect(validateImei("49-0154 2032.37518", [])).toBeNull();
    expect(imeiDigits("49-0154 2032.37518")).toBe("490154203237518");
  });

  it("bloquea duplicados, también al escribirlo con espacios, y deja editar el mismo equipo", () => {
    const device = buildDevice(draftFor("490154203237518"), [], owner, NOW);
    expect(validateImei("490154203237518", [device])).toMatch(/ya está registrado/);
    expect(validateImei("4901 5420 3237 518", [device])).toMatch(/No se permiten duplicados/);
    expect(validateImei("490154203237518", [device], device.id)).toBeNull();
  });

  it("todos los IMEI de la semilla son válidos y únicos", () => {
    const { devices } = buildSeed(NOW);
    expect(devices.length).toBeGreaterThanOrEqual(15);
    for (const d of devices) expect(luhnValid(d.imei) && d.imei.length === 15).toBe(true);
    expect(new Set(devices.map((d) => d.imei)).size).toBe(devices.length);
    expect(new Set(devices.map((d) => d.code)).size).toBe(devices.length);
  });
});

describe("equipos", () => {
  it("valida cada campo y exige la batería solo en usados", () => {
    const errors = validateDevice({ ...EMPTY_DRAFT }, []);
    expect(Object.keys(errors).sort()).toEqual(["battery", "color", "imei", "model", "price", "serial"]);
    expect(validateDevice(draftFor("490154203237518", { condition: "nuevo", battery: "" }), [])).toEqual({});
    expect(validateDevice(draftFor("490154203237518", { battery: "101" }), []).battery).toMatch(/entre 1 y 100/);
    expect(validateDevice(draftFor("490154203237518", { price: "0" }), []).price).toMatch(/mayor que cero/);
    expect(validateDevice(draftFor("490154203237518", { serial: "ab" }), []).serial).toMatch(/entre 5 y 20/);
  });

  it("crea el equipo en stock, con código consecutivo y la primera línea del historial", () => {
    const first = buildDevice(draftFor("490154203237518"), [], seller, NOW);
    expect(first).toMatchObject({ code: "EQ-0001", status: "en_stock", battery: 90, imei: "490154203237518", cost: 0 });
    expect(first.history).toHaveLength(1);
    expect(first.history[0]).toMatchObject({ kind: "entrada", by: seller.name });
    const newOne = buildDevice(draftFor("356938035643809", { condition: "nuevo", battery: "" }), [first], owner, NOW);
    expect(newOne).toMatchObject({ code: "EQ-0002", battery: 100 });
  });

  it("el historial solo crece: agregar una línea conserva las anteriores", () => {
    const device = buildDevice(draftFor("490154203237518"), [], owner, NOW);
    const next = addHistory(device, entry("cambio", "Prueba", owner.name, NOW + 1));
    expect(next.history).toHaveLength(2);
    expect(next.history[0]).toBe(device.history[0]);
    expect(device.history).toHaveLength(1);
  });

  it("editar deja una línea por dato cambiado y el vendedor no cambia el precio", () => {
    const device = buildDevice(draftFor("490154203237518"), [], owner, NOW);
    expect(validateDeviceEdit(device, { price: "2100000", battery: "90", branch: "El Poblado" }, "vendedor").price).toMatch(/Solo el propietario/);
    expect(validateDeviceEdit(device, { price: "2100000", battery: "90", branch: "El Poblado" }, "propietario")).toEqual({});
    const edited = applyDeviceEdit(device, { price: "2100000", battery: "88", branch: "Laureles" }, owner, NOW, money);
    expect(edited).toMatchObject({ price: 2_100_000, battery: 88, branch: "Laureles" });
    expect(edited.history).toHaveLength(4);
    expect(applyDeviceEdit(edited, { price: "2100000", battery: "88", branch: "Laureles" }, owner, NOW, money)).toBe(edited);
  });

  it("la verificación registra quién y cuándo, y deja constancia en el historial", () => {
    const device = buildDevice(draftFor("490154203237518"), [], owner, NOW);
    const checked = verifyImei(device, seller, NOW + 5000, "Coincide con la caja");
    expect(checked.imeiCheck).toEqual({ by: seller.name, at: NOW + 5000, note: "Coincide con la caja" });
    const last = checked.history[checked.history.length - 1];
    expect(last).toMatchObject({ kind: "verificacion", by: seller.name });
    expect(last.text).toContain("sin consulta a fuentes oficiales");
  });

  it("el panel cuenta el stock y su valor a precio de venta", () => {
    const { devices } = buildSeed(NOW);
    expect(inStock(devices)).toHaveLength(10);
    expect(inventoryValue(devices)).toBe(inStock(devices).reduce((s, d) => s + d.price, 0));
  });
});

describe("venta con pagos mixtos", () => {
  let devices: Device[];
  let sales: ReturnType<typeof buildSeed>["sales"];
  beforeEach(() => {
    ({ devices, sales } = buildSeed(NOW));
  });

  const draft = (over: Partial<SaleDraft> = {}): SaleDraft => ({ ...EMPTY_SALE, deviceIds: ["e-4"], ...over });

  it("exige carrito y que el equipo siga en stock", () => {
    expect(validateSale({ ...EMPTY_SALE }, devices, false, money).lines).toMatch(/al menos un equipo/);
    expect(validateSale(draft({ deviceIds: ["e-11"], cash: "3250000" }), devices, false, money).lines).toMatch(/ya no está en stock/);
  });

  it("los pagos de una venta de contado deben sumar exactamente el total", () => {
    expect(draftTotal(draft(), devices)).toBe(2_290_000);
    expect(validateSale(draft({ cash: "1000000", transfer: "1000000" }), devices, false, money).payment).toMatch(/faltan \$290000/);
    expect(validateSale(draft({ cash: "1000000", card: "1500000" }), devices, false, money).payment).toMatch(/sobran \$210000/);
    expect(validateSale(draft({ cash: "290.000", transfer: "1.000.000", card: "1000000" }), devices, false, money)).toEqual({});
    expect(validateSale(draft({ cash: "abc" }), devices, false, money).payment).toMatch(/Revisa los pagos/);
    expect(validateSale(draft({ cash: "-5" }), devices, false, money).payment).toMatch(/Revisa los pagos/);
  });

  it("bloquea la venta si la caja del día está cerrada", () => {
    expect(validateSale(draft({ cash: "2290000" }), devices, true, money).cashbox).toMatch(/ya está cerrada/);
  });

  it("al vender: equipo vendido, garantía ligada al IMEI y pagos por medio que suman el total", () => {
    const d = draft({ cash: "290000", transfer: "1000000", card: "1000000", customer: "Laura Mejía", warranty: { "e-4": 90 } });
    const result = buildSale(d, devices, sales, seller, NOW);
    expect(result.sale).toMatchObject({ number: 7, customer: "Laura Mejía", total: 2_290_000 });
    expect(result.sale.payments.map((p) => [p.method, p.amount])).toEqual([
      ["efectivo", 290_000],
      ["transferencia", 1_000_000],
      ["tarjeta", 1_000_000],
    ]);
    expect(result.sale.payments.reduce((s, p) => s + p.amount, 0)).toBe(result.sale.total);
    expect(saleBalance(result.sale)).toBe(0);
    expect(result.sale.credit).toBeUndefined();

    const sold = result.devices.find((x) => x.id === "e-4") as Device;
    expect(sold.status).toBe("vendido");
    expect(sold.history).toHaveLength(2);
    expect(sold.history[1]).toMatchObject({ kind: "venta" });
    expect(inStock(result.devices)).toHaveLength(inStock(devices).length - 1);
    // Los demás equipos no se tocan.
    expect(result.devices.find((x) => x.id === "e-5")).toBe(devices.find((x) => x.id === "e-5"));

    const [w] = result.warranties;
    expect(w).toMatchObject({ deviceId: "e-4", imei: sold.imei, days: 90, saleNumber: 7, start: toDay(NOW) });
    expect(warrantyStatus(w, toDay(NOW))).toBe("vigente");
    expect(w.end).toBe(toDay(new Date(2026, 5, 15 + 90).getTime()));
  });

  it("sin cliente la venta de contado queda como de mostrador; la garantía por defecto es 90 días nuevo y 30 usado", () => {
    const nuevo = buildSale(draft({ deviceIds: ["e-2"], cash: "3490000" }), devices, sales, owner, NOW);
    expect(nuevo.sale.customer).toBe("Cliente de mostrador");
    expect(nuevo.warranties[0].days).toBe(90);
    const usado = buildSale(draft({ cash: "2290000" }), devices, sales, owner, NOW);
    expect(usado.warranties[0].days).toBe(30);
  });

  it("vende varios equipos en una venta, cada uno con su garantía", () => {
    const d = draft({ deviceIds: ["e-4", "e-5"], cash: "4480000" });
    expect(validateSale(d, devices, false, money)).toEqual({});
    const result = buildSale(d, devices, sales, owner, NOW);
    expect(result.sale.total).toBe(4_480_000);
    expect(result.warranties).toHaveLength(2);
  });

  it("el crédito exige cliente, teléfono y una cuota inicial menor que el total", () => {
    const base = draft({ mode: "credito", cash: "500000" });
    const errors = validateSale(base, devices, false, money);
    expect(errors.customer).toMatch(/a crédito/);
    expect(errors.phone).toMatch(/a crédito/);
    expect(validateSale({ ...base, customer: "Ana", phone: "300 555 0100", cash: "2290000" }, devices, false, money).payment).toMatch(/menor que el total/);
    expect(validateSale({ ...base, customer: "Ana Ríos", phone: "300 555 0100" }, devices, false, money)).toEqual({});
    expect(validateSale({ ...base, customer: "Ana Ríos", phone: "300 555 0100", creditDays: 45 }, devices, false, money).creditDays).toMatch(/plazo/);
  });

  it("la venta a crédito deja saldo con fecha límite y los abonos no pasan del saldo", () => {
    const result = buildSale(draft({ mode: "credito", customer: "Ana Ríos", phone: "300 555 0100", cash: "500000", creditDays: 30 }), devices, sales, seller, NOW);
    const sale = result.sale;
    expect(saleBalance(sale)).toBe(1_790_000);
    expect(sale.credit?.due).toBe(toDay(new Date(2026, 5, 15 + 30).getTime()));
    expect(creditStatus(sale, toDay(NOW))).toBe("al_dia");
    expect(creditStatus(sale, toDay(new Date(2026, 8, 1).getTime()))).toBe("vencido");

    expect(validateAbono(sale, "", money)).toMatch(/Escribe el valor/);
    expect(validateAbono(sale, "0", money)).toMatch(/mayor que cero/);
    expect(validateAbono(sale, "1.790.001", money)).toMatch(/no puede superar el saldo/);
    expect(validateAbono(sale, "1790000", money)).toBeNull();
    // Con la caja cerrada no entra efectivo, pero sí otros medios.
    expect(validateAbono(sale, "100000", money, "efectivo", true)).toMatch(/caja de hoy ya está cerrada/);
    expect(validateAbono(sale, "100000", money, "transferencia", true)).toBeNull();
    expect(validateAbono(sale, "100000", money, "efectivo", false)).toBeNull();

    const paid = addAbono(sale, "transferencia", 1_790_000, seller, NOW + 1000);
    expect(saleBalance(paid)).toBe(0);
    expect(creditStatus(paid, toDay(NOW))).toBe("pagado");
    expect(paid.payments).toHaveLength(2);
    expect(validateAbono(paid, "1", money)).toMatch(/ya está pagado/);
  });

  it("una venta de contado no admite abonos", () => {
    const { sale } = buildSale(draft({ cash: "2290000" }), devices, sales, owner, NOW);
    expect(validateAbono(sale, "1000", money)).toMatch(/de contado/);
  });

  it("la semilla trae un crédito con saldo y garantías por vencer ligadas a su IMEI", () => {
    const seed = buildSeed(NOW);
    const credit = seed.sales.filter((s) => s.credit && saleBalance(s) > 0);
    expect(credit).toHaveLength(1);
    expect(saleBalance(credit[0])).toBe(400_000);
    const soon = expiringWarranties(seed.warranties, toDay(NOW));
    expect(soon.map((w) => w.saleNumber)).toEqual([3, 1, 4]);
    for (const w of seed.warranties) expect(seed.devices.find((d) => d.id === w.deviceId)?.imei).toBe(w.imei);
  });
});

describe("servicio técnico", () => {
  it("solo recibe equipos en stock o vendidos, sin otra orden abierta", () => {
    const { devices, orders } = buildSeed(NOW);
    const ids = serviceCandidates(devices, orders).map((d) => d.id);
    expect(ids).toContain("e-4");
    expect(ids).toContain("e-13");
    expect(ids).not.toContain("e-11");
    expect(ids).not.toContain("e-12");
    const errors = validateServiceOrder({ deviceId: "e-11", customer: "A", phone: "1", issue: "x", estimate: "" }, devices, orders);
    expect(Object.keys(errors).sort()).toEqual(["customer", "deviceId", "issue", "phone"]);
  });

  it("un equipo vendido con garantía vigente entra por garantía y sin costo; sin garantía se cobra", () => {
    const { devices, orders, warranties } = buildSeed(NOW);
    const draft = { deviceId: "e-13", customer: "Mariana Ospina", phone: "300 555 0141", issue: "Se apaga sola", estimate: "150.000" };
    expect(validateServiceOrder(draft, devices, orders)).toEqual({});
    const warranty = openServiceOrder(draft, devices[12], orders, warranties, seller, NOW);
    expect(warranty.order).toMatchObject({ number: 3, state: "recibido", byWarranty: true, estimate: 0, previousStatus: "vendido" });
    expect(warranty.device.status).toBe("garantia");

    // El e-4 está en stock: es una revisión interna y no hay garantía.
    const paid = openServiceOrder({ ...draft, deviceId: "e-4" }, devices[3], orders, warranties, seller, NOW);
    expect(paid.order).toMatchObject({ byWarranty: false, estimate: 150_000, previousStatus: "en_stock" });
    expect(paid.device.status).toBe("en_servicio");
  });

  it("avanza recibido → en reparación → listo → entregado y el equipo vuelve a su estado anterior", () => {
    const { devices, orders, warranties } = buildSeed(NOW);
    let { order, device } = openServiceOrder({ deviceId: "e-13", customer: "Mariana Ospina", phone: "300 555 0141", issue: "Se apaga sola", estimate: "" }, devices[12], orders, warranties, owner, NOW);
    const historyBefore = device.history.length;
    const states = [order.state];
    for (let i = 0; i < 3; i++) {
      const step = advanceOrder(order, device, owner, NOW + (i + 1) * 1000);
      expect(step).not.toBeNull();
      ({ order, device } = step as NonNullable<typeof step>);
      states.push(order.state);
      if (order.state !== "entregado") expect(device.status).toBe("garantia");
    }
    expect(states).toEqual(["recibido", "en_reparacion", "listo", "entregado"]);
    expect(device.status).toBe("vendido");
    expect(device.history.length).toBeGreaterThan(historyBefore + 3);
    expect(order.log).toHaveLength(4);
    expect(advanceOrder(order, device, owner, NOW)).toBeNull();
  });
});

describe("caja y arqueo", () => {
  it("el efectivo esperado es la base más el efectivo del día; transferencias y tarjetas se cuentan aparte", () => {
    const { sales } = buildSeed(NOW);
    const today = cashSummary(sales, toDay(NOW));
    expect(today).toMatchObject({ cash: 890_000, transfer: 1_500_000, card: 0, base: 200_000, expected: 1_090_000, salesCount: 1, salesTotal: 2_190_000, paymentsCount: 3 });
    expect(today.received).toBe(2_390_000);
  });

  it("una venta nueva en efectivo sube lo esperado", () => {
    const { devices, sales } = buildSeed(NOW);
    const { sale } = buildSale({ ...EMPTY_SALE, deviceIds: ["e-7"], cash: "1150000" }, devices, sales, owner, NOW);
    expect(cashSummary([...sales, sale], toDay(NOW)).expected).toBe(1_090_000 + 1_150_000);
  });

  it("cuadra o explica la diferencia, y solo el propietario cierra", () => {
    const summary = cashSummary(buildSeed(NOW).sales, toDay(NOW));
    expect(validateClose("", "", summary, "propietario").counted).toMatch(/cuánto efectivo/);
    expect(validateClose("1.090.000", "", summary, "propietario")).toEqual({});
    expect(validateClose("1.000.000", "", summary, "propietario").note).toMatch(/explica la diferencia/);
    expect(validateClose("1.000.000", "Vuelto mal dado", summary, "propietario")).toEqual({});
    expect(validateClose("1.090.000", "", summary, "vendedor").role).toMatch(/Solo el propietario/);
    expect(can("vendedor", "cerrar_caja")).toBe(false);
    expect(can("propietario", "cerrar_caja")).toBe(true);
  });

  it("el cierre guarda esperado, contado y diferencia, y bloquea el día hasta reabrirlo sin borrarlo", () => {
    const day = toDay(NOW);
    const summary = cashSummary(buildSeed(NOW).sales, day);
    const close = buildClose("1.085.000", "Faltaron 5.000 de un vuelto", summary, owner, day, NOW);
    expect(close).toMatchObject({ expected: 1_090_000, counted: 1_085_000, difference: -5_000, by: owner.name, day });
    expect(differencePhrase(close.difference, money)).toBe("Faltan $5000");
    expect(differencePhrase(0, money)).toBe("La caja cuadra");
    expect(differencePhrase(7, money)).toBe("Sobran $7");
    expect(isCashClosed([close], day)).toBe(true);
    const reopened = reopenCash([close], day);
    expect(reopened).toHaveLength(1);
    expect(reopened[0].reopened).toBe(true);
    expect(isCashClosed(reopened, day)).toBe(false);
  });

  it("los cierres de la semilla coinciden con sus ventas", () => {
    const { closes, sales } = buildSeed(NOW);
    expect(closes).toHaveLength(3);
    for (const c of closes) expect(c.expected).toBe(cashSummary(sales, c.day).expected);
    expect(closes.some((c) => c.difference === 0)).toBe(true);
    expect(closes.some((c) => c.difference < 0 && c.note)).toBe(true);
  });
});

describe("permisos", () => {
  it("el vendedor no ve costos, no cambia precios ni importa, pero vende y verifica", () => {
    expect(can("vendedor", "ver_costos")).toBe(false);
    expect(can("vendedor", "cambiar_precios")).toBe(false);
    expect(can("vendedor", "importar")).toBe(false);
    expect(can("vendedor", "vender")).toBe(true);
    expect(can("vendedor", "verificar_imei")).toBe(true);
    expect(can("propietario", "ver_costos")).toBe(true);
  });
});

describe("importar CSV de equipos", () => {
  const values = (over: Record<string, string> = {}) => ({
    imei: "490154203237518",
    serie: "ABCDE12345",
    modelo: "iPhone 12",
    almacenamiento: "128",
    color: "Negro",
    condicion: "Usado",
    bateria: "84",
    costo: "1.200.000",
    precio: "1.590.000",
    sucursal: "laureles",
    ...over,
  });

  it("normaliza almacenamiento, condición y sucursal", () => {
    const result = validateImportRow(values(), []);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.record).toMatchObject({ storage: "128 GB", condition: "usado", branch: "Laureles" });
  });

  it("rechaza IMEI inválido o ya existente con el motivo", () => {
    const { devices } = buildSeed(NOW);
    expect(validateImportRow(values({ imei: "490154203237519" }), devices)).toMatchObject({ ok: false });
    const dup = validateImportRow(values({ imei: devices[0].imei }), devices);
    expect(dup).toMatchObject({ ok: false });
    if (!dup.ok) expect(dup.error).toMatch(/ya está registrado/);
    expect(validateImportRow(values({ sucursal: "Bogotá" }), devices)).toMatchObject({ ok: false });
  });

  it("al aplicar omite los IMEI repetidos dentro del mismo archivo", () => {
    const { devices } = buildSeed(NOW);
    const a = validateImportRow(values(), devices);
    const b = validateImportRow(values({ serie: "ZZZZZ99999" }), devices);
    const c = validateImportRow(values({ imei: "356938035643809", serie: "QQQQQ11111" }), devices);
    if (!a.ok || !b.ok || !c.ok) throw new Error("las filas deben ser válidas");
    const result = applyImport([a.record, b.record, c.record], devices, owner, NOW);
    expect(result).toMatchObject({ imported: 2, skipped: 1 });
    expect(result.devices).toHaveLength(devices.length + 2);
    expect(new Set(result.devices.map((d) => d.imei)).size).toBe(result.devices.length);
  });
});

describe("semilla", () => {
  it("es coherente: estados, ventas, garantías y órdenes cuadran", () => {
    const seed = buildSeed(NOW);
    expect(seed.devices.filter((d) => d.status === "en_stock")).toHaveLength(10);
    expect(seed.devices.filter((d) => d.status === "vendido")).toHaveLength(4);
    expect(seed.devices.filter((d) => d.status === "en_servicio")).toHaveLength(1);
    expect(seed.devices.filter((d) => d.status === "garantia")).toHaveLength(1);
    expect(seed.sales).toHaveLength(6);
    expect(seed.warranties).toHaveLength(6);
    for (const sale of seed.sales) {
      const paid = sale.payments.reduce((s, p) => s + p.amount, 0);
      if (sale.credit) expect(paid).toBeLessThan(sale.total);
      else expect(paid).toBe(sale.total);
    }
    for (const o of seed.orders) expect(seed.devices.find((d) => d.id === o.deviceId)?.status).toBe(o.byWarranty ? "garantia" : "en_servicio");
    expect(seed.devices.every((d) => d.history.length >= 1 && d.history[0].kind === "entrada")).toBe(true);
    // El historial de cada equipo está en orden cronológico.
    for (const d of seed.devices) expect(d.history.map((h) => h.at)).toEqual([...d.history.map((h) => h.at)].sort((a, b) => a - b));
  });

  it("las fechas son relativas a hoy: la venta de hoy es de hoy", () => {
    const seed = buildSeed(NOW);
    expect(seed.sales.filter((s) => toDay(s.at) === toDay(NOW))).toHaveLength(1);
    expect(seed.users.map((u) => u.role)).toEqual(["propietario", "vendedor", "vendedor"]);
  });

  it("empezar vacío: sin registros pero con usuarios, y sin romper nada", () => {
    // Las pruebas corren en Node: se simula el almacenamiento con la marca de "Empezar vacío".
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => (key === "hgs-demo-ui:blank:imeon" ? "1" : null) } });
    try {
      const blank = buildSeed(NOW);
      expect(blank).toMatchObject({ devices: [], sales: [], warranties: [], orders: [], closes: [] });
      expect(blank.users).toHaveLength(3);
      expect(inventoryValue(blank.devices)).toBe(0);
      expect(cashSummary(blank.sales, toDay(NOW))).toMatchObject({ cash: 0, expected: 200_000, salesCount: 0 });
      const first = buildDevice(draftFor("490154203237518"), blank.devices, owner, NOW);
      expect(first.code).toBe("EQ-0001");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
