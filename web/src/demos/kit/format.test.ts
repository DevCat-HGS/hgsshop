import { describe, expect, it } from "vitest";
import { daysFromToday, formatMoney, fromDateInput, matches, relativeDays, startOfDay, toDateInput } from "./format";

describe("formatos", () => {
  it("formatMoney usa pesos colombianos sin decimales", () => {
    const text = formatMoney(1250000).replace(/\s/g, " ");
    expect(text).toMatch(/^\$ ?1\.250\.000$/);
    expect(formatMoney(0)).toContain("0");
  });

  it("las fechas de los campos de fecha son locales y hacen ida y vuelta", () => {
    const ms = new Date(2026, 0, 31, 23, 59).getTime();
    expect(toDateInput(ms)).toBe("2026-01-31");
    expect(fromDateInput("2026-01-31")).toBe(new Date(2026, 0, 31).getTime());
    expect(toDateInput(fromDateInput("2026-03-08"))).toBe("2026-03-08");
  });

  it("startOfDay y daysFromToday caen a la hora pedida del día correcto", () => {
    const d = new Date(daysFromToday(-2, 9, 30));
    expect([d.getHours(), d.getMinutes()]).toEqual([9, 30]);
    expect(startOfDay(d.getTime())).toBe(startOfDay(daysFromToday(-2)));
  });

  it("relativeDays dice hoy, ayer, mañana y los demás en días", () => {
    expect(relativeDays(daysFromToday(0, 12))).toBe("hoy");
    expect(relativeDays(daysFromToday(-1, 12))).toBe("ayer");
    expect(relativeDays(daysFromToday(1, 12))).toBe("mañana");
    expect(relativeDays(daysFromToday(-5, 12))).toBe("hace 5 días");
    expect(relativeDays(daysFromToday(4, 12))).toBe("en 4 días");
  });

  it("matches ignora mayúsculas, tildes y espacios de los bordes", () => {
    expect(matches("María Pérez", "  maria p ")).toBe(true);
    expect(matches("Camión", "CAMION")).toBe(true);
    expect(matches("Ana", "luis")).toBe(false);
    expect(matches("cualquier cosa", "")).toBe(true);
  });
});
