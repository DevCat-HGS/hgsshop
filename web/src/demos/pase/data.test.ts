import { describe, expect, it } from "vitest";
import {
  addDays,
  applyCheckIn,
  buildNotices,
  canFreeze,
  carnetPayload,
  dashboardStats,
  dayKey,
  diffDays,
  evaluateCheckIn,
  findByCodeOrDocument,
  freezeMember,
  memberStatus,
  normalizeDocument,
  registerPayment,
  renewMember,
  retention,
  unfreezeMember,
  validateMember,
  type Member,
  type Plan,
} from "./data";

const TODAY = "2026-12-07";

const monthly: Plan = { id: "pl-m", name: "Mensual", kind: "time", days: 30, entries: 0, price: 90_000 };
const classes: Plan = { id: "pl-c", name: "Pase de 10 clases", kind: "classes", days: 60, entries: 10, price: 120_000 };

function member(over: Partial<Member> = {}): Member {
  return {
    id: "m-1",
    code: "S-001",
    name: "Laura Gómez",
    document: "1020304051",
    phone: "",
    email: "",
    notes: "",
    planId: monthly.id,
    planName: monthly.name,
    expires: addDays(TODAY, 20),
    entries: null,
    freezeSince: null,
    joined: "2026-01-10",
    leftAt: null,
    ...over,
  };
}

describe("días", () => {
  it("suma días cruzando meses, años y bisiestos sin depender de la zona horaria", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-08", 30)).toBe("2026-04-07");
    expect(diffDays("2027-01-01", "2026-12-31")).toBe(1);
    expect(diffDays("2026-12-07", "2026-12-07")).toBe(0);
  });

  it("el día local de un instante usa el calendario local", () => {
    expect(dayKey(new Date(2026, 11, 7, 23, 59).getTime())).toBe("2026-12-07");
    expect(dayKey(new Date(2026, 11, 8, 0, 1).getTime())).toBe("2026-12-08");
  });
});

describe("estados", () => {
  it("activo, por vencer (7 días o menos), vencido, congelado y de baja", () => {
    expect(memberStatus(member(), TODAY)).toBe("active");
    expect(memberStatus(member({ expires: addDays(TODAY, 7) }), TODAY)).toBe("expiring");
    expect(memberStatus(member({ expires: TODAY }), TODAY)).toBe("expiring");
    expect(memberStatus(member({ expires: addDays(TODAY, -1) }), TODAY)).toBe("expired");
    expect(memberStatus(member({ freezeSince: TODAY }), TODAY)).toBe("frozen");
    expect(memberStatus(member({ leftAt: TODAY }), TODAY)).toBe("left");
  });

  it("un pase por clases sin entradas cuenta como vencido", () => {
    expect(memberStatus(member({ entries: 0 }), TODAY)).toBe("expired");
  });
});

describe("renovación", () => {
  it("desde el vencimiento actual si todavía sirve", () => {
    const m = member({ expires: "2026-12-20" });
    expect(renewMember(m, monthly, TODAY).expires).toBe("2027-01-19");
  });

  it("desde hoy si ya venció", () => {
    const m = member({ expires: "2026-11-01" });
    expect(renewMember(m, monthly, TODAY).expires).toBe("2027-01-06");
  });

  it("vence hoy cuenta como vigente: se renueva desde hoy", () => {
    expect(renewMember(member({ expires: TODAY }), monthly, TODAY).expires).toBe("2027-01-06");
  });

  it("conserva las entradas que sobran solo si seguía vigente", () => {
    const vigente = member({ planId: classes.id, expires: addDays(TODAY, 5), entries: 3 });
    expect(renewMember(vigente, classes, TODAY).entries).toBe(13);
    const vencido = member({ planId: classes.id, expires: addDays(TODAY, -5), entries: 3 });
    expect(renewMember(vencido, classes, TODAY).entries).toBe(10);
    expect(renewMember(vigente, monthly, TODAY).entries).toBeNull();
  });

  it("el pago registra el vencimiento anterior y el nuevo, en pesos enteros", () => {
    const m = member({ expires: "2026-12-20" });
    const { member: renewed, payment } = registerPayment(m, monthly, "transfer", TODAY, 5, "pg-1");
    expect(payment).toMatchObject({ number: 5, amount: 90_000, method: "transfer", prevExpiry: "2026-12-20", newExpiry: "2027-01-19", day: TODAY });
    expect(Number.isInteger(payment.amount)).toBe(true);
    expect(renewed.expires).toBe(payment.newExpiry);
  });

  it("renovar a un socio dado de baja lo reactiva", () => {
    expect(renewMember(member({ leftAt: "2026-11-01", expires: "2026-10-01" }), monthly, TODAY).leftAt).toBeNull();
  });
});

describe("congelamiento", () => {
  it("congelar no cambia el vencimiento; reactivar suma los días congelados", () => {
    const frozen = freezeMember(member({ expires: "2026-12-30" }), "2026-12-01");
    expect(frozen.freezeSince).toBe("2026-12-01");
    expect(frozen.expires).toBe("2026-12-30");
    const { member: back, days } = unfreezeMember(frozen, TODAY);
    expect(days).toBe(6);
    expect(back.freezeSince).toBeNull();
    expect(back.expires).toBe("2027-01-05");
  });

  it("reactivar el mismo día no suma nada", () => {
    const frozen = freezeMember(member(), TODAY);
    expect(unfreezeMember(frozen, TODAY).member.expires).toBe(frozen.expires);
  });

  it("no se congela una membresía vencida, ya congelada o dada de baja", () => {
    expect(canFreeze(member({ expires: addDays(TODAY, -1) }), TODAY)).toMatch(/vencida/);
    expect(canFreeze(member({ freezeSince: TODAY }), TODAY)).toMatch(/congelada/);
    expect(canFreeze(member({ leftAt: TODAY }), TODAY)).toMatch(/baja/);
    expect(canFreeze(member(), TODAY)).toBeNull();
  });
});

describe("entrada", () => {
  it("el código del carné encuentra al socio, y vencido o congelado no entra", () => {
    const ok = member({ id: "a", code: "S-007" });
    const vencido = member({ id: "b", code: "S-008", expires: addDays(TODAY, -3) });
    const congelado = member({ id: "c", code: "S-009", freezeSince: addDays(TODAY, -1) });
    const todos = [ok, vencido, congelado];
    for (const m of todos) expect(findByCodeOrDocument(todos, carnetPayload(m))?.id).toBe(m.id);
    expect(evaluateCheckIn(ok, TODAY, false).kind).toBe("ok");
    expect(evaluateCheckIn(vencido, TODAY, false)).toEqual({ kind: "expired", since: vencido.expires });
    expect(evaluateCheckIn(congelado, TODAY, false)).toEqual({ kind: "frozen" });
  });

  it("deja entrar a quien está al día y descuenta entradas solo en pases por clases", () => {
    expect(evaluateCheckIn(member(), TODAY, false)).toEqual({ kind: "ok", entriesLeft: null });
    const pase = member({ entries: 3 });
    expect(evaluateCheckIn(pase, TODAY, false)).toEqual({ kind: "ok", entriesLeft: 2 });
    expect(applyCheckIn(pase).entries).toBe(2);
    expect(applyCheckIn(member()).entries).toBeNull();
  });

  it("avisa si está vencida, sin entradas, congelada, de baja o ya entró hoy", () => {
    expect(evaluateCheckIn(member({ expires: "2026-12-01" }), TODAY, false)).toEqual({ kind: "expired", since: "2026-12-01" });
    expect(evaluateCheckIn(member({ entries: 0 }), TODAY, false).kind).toBe("no_entries");
    expect(evaluateCheckIn(member({ freezeSince: TODAY }), TODAY, false).kind).toBe("frozen");
    expect(evaluateCheckIn(member({ leftAt: TODAY }), TODAY, false).kind).toBe("left");
    expect(evaluateCheckIn(member(), TODAY, true).kind).toBe("duplicate");
  });

  it("el último día de vigencia todavía entra", () => {
    expect(evaluateCheckIn(member({ expires: TODAY }), TODAY, false).kind).toBe("ok");
  });
});

describe("validación del socio", () => {
  const existing = [member()];

  it("el documento es único, sin importar puntos ni espacios", () => {
    expect(normalizeDocument("1.020 304-051")).toBe("1020304051");
    const errors = validateMember({ name: "Otra Persona", document: "1.020.304.051", phone: "", email: "" }, existing);
    expect(errors.document).toMatch(/ya pertenece a Laura Gómez/);
  });

  it("al editar, el propio documento no cuenta como repetido", () => {
    expect(validateMember({ name: "Laura Gómez", document: "1020304051", phone: "", email: "" }, existing, "m-1")).toEqual({});
  });

  it("valida nombre, teléfono y correo por campo", () => {
    const errors = validateMember({ name: "Al", document: "12", phone: "12", email: "x" }, []);
    expect(Object.keys(errors).sort()).toEqual(["document", "email", "name", "phone"]);
  });
});

describe("panel, retención y avisos", () => {
  const members = [
    member({ id: "a", code: "S-001", expires: addDays(TODAY, 30), joined: "2026-12-02" }),
    member({ id: "b", code: "S-002", document: "2", expires: addDays(TODAY, 3) }),
    member({ id: "c", code: "S-003", document: "3", expires: addDays(TODAY, -10) }),
    member({ id: "d", code: "S-004", document: "4", freezeSince: TODAY }),
    member({ id: "e", code: "S-005", document: "5", leftAt: "2026-12-03", expires: addDays(TODAY, -40) }),
  ];

  it("cuenta socios, ingresos del mes, asistencia de hoy, altas y bajas", () => {
    const payments = [
      { id: "p1", number: 1, memberId: "a", memberName: "A", planName: "Mensual", amount: 90_000, method: "cash" as const, day: "2026-12-02", prevExpiry: null, newExpiry: "2027-01-01", entriesAfter: null },
      { id: "p2", number: 2, memberId: "b", memberName: "B", planName: "Mensual", amount: 90_000, method: "card" as const, day: "2026-11-30", prevExpiry: null, newExpiry: "2026-12-30", entriesAfter: null },
    ];
    const attendance = [
      { id: "1", memberId: "a", day: TODAY, at: 1 },
      { id: "2", memberId: "b", day: "2026-12-06", at: 2 },
    ];
    expect(dashboardStats(members, payments, attendance, TODAY)).toEqual({
      active: 2,
      expiringWeek: 1,
      expired: 1,
      frozen: 1,
      incomeMonth: 90_000,
      attendanceToday: 1,
      joinedMonth: 1,
      leftMonth: 1,
    });
  });

  it("retención: renovadas sobre las que vencieron en los últimos 30 días", () => {
    const payments = [{ id: "p", number: 1, memberId: "x", memberName: "X", planName: "Mensual", amount: 1, method: "cash" as const, day: addDays(TODAY, -4), prevExpiry: addDays(TODAY, -5), newExpiry: addDays(TODAY, 25), entriesAfter: null }];
    // "c" venció hace 10 días y no volvió a pagar: se perdió. Una renovada y una perdida: 50 %.
    expect(retention(members, payments, TODAY)).toEqual({ due: 2, renewed: 1, rate: 50 });
    expect(retention([], [], TODAY).rate).toBeNull();
  });

  it("los avisos incluyen a quien vence pronto o venció hace poco, y excluyen congelados y bajas", () => {
    const list = buildNotices(members, { leadDays: 7, template: "" }, TODAY);
    expect(list.map((n) => n.member.id)).toEqual(["c", "b"]);
    expect(buildNotices(members, { leadDays: 2, template: "" }, TODAY).map((n) => n.member.id)).toEqual(["c"]);
  });
});
