import { describe, expect, it } from "vitest";
import { productThemes, type ProductTheme } from "@/demos/kit/themes";

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function blend(fg: string, bg: string, alpha: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return "#" + [1, 3, 5].map((i) => Math.round(channel(fg, i) * alpha + channel(bg, i) * (1 - alpha)).toString(16).padStart(2, "0")).join("");
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("paletas de las demos", () => {
  for (const [slug, theme] of Object.entries(productThemes) as [string, ProductTheme][]) {
    const p = theme.palette;
    if (!p) continue;
    describe(slug, () => {
      it("el texto principal alcanza AAA sobre fondo, contenido y tarjetas", () => {
        for (const bg of [p.bg, p.raised, p.surface]) expect(contrast(p.text, bg)).toBeGreaterThanOrEqual(7);
      });
      it("el texto de apoyo alcanza AA sobre fondo, contenido y tarjetas", () => {
        for (const bg of [p.bg, p.raised, p.surface]) {
          expect(contrast(p.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(p.textSubtle, bg)).toBeGreaterThanOrEqual(4.5);
        }
      });
      it("la tinta del acento se lee como texto sobre contenido y tarjetas", () => {
        for (const bg of [p.raised, p.surface]) expect(contrast(p.ink, bg)).toBeGreaterThanOrEqual(4.5);
      });
      it("el texto sobre el relleno pastel del acento alcanza AA", () => {
        expect(contrast(p.contrast, theme.brand)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.contrast, theme.hover)).toBeGreaterThanOrEqual(4.5);
      });
      it("los estados se leen sobre las tarjetas", () => {
        for (const color of [p.success, p.warning, p.danger]) expect(contrast(color, p.surface)).toBeGreaterThanOrEqual(4.5);
      });
      it("la tinta del acento se lee sobre el tinte del acento (insignias, 20 %)", () => {
        for (const bg of [p.bg, p.raised, p.surface, p.surfaceHover]) expect(contrast(p.ink, blend(theme.brand, bg, 0x33 / 255))).toBeGreaterThanOrEqual(4.5);
      });
      it("las insignias de estado se leen sobre su propio tinte (success/danger 12 %, warning 13 %)", () => {
        const tint = { success: 0x1f, warning: 0x22, danger: 0x1f } as const;
        for (const key of ["success", "warning", "danger"] as const)
          for (const bg of [p.bg, p.raised, p.surface, p.surfaceHover]) expect(contrast(p[key], blend(p[key], bg, tint[key] / 255))).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
});
