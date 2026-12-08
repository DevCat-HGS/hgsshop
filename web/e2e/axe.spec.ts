import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Auditoría automática con axe: ninguna violación seria o crítica en las rutas clave ni en la primera pantalla de
// cada demo (que cada una trae su propia paleta pastel, así que el contraste se mide en las ocho).
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "desktop", "La auditoría no cambia con el tamaño; basta una vez");
});

// Excepciones documentadas de "etiqueta en el nombre" (WCAG 2.5.3): tarjetas compuestas cuyo nombre accesible es una
// frase completa y estable que las pruebas y los lectores de pantalla ya usan ("Mesa 1, ocupada", "Cita: …"). Cada
// una muestra además texto visual suelto (iniciales, estado) que no tiene sentido repetir en el nombre.
const COMPUESTAS = ['[aria-label^="Cita: "]', '[aria-label^="Ver el día "]', '[aria-label^="Mesa "]', '[aria-label^="Abrir ficha de "]'];

async function auditar(page: Page) {
  let axe = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
  for (const selector of COMPUESTAS) axe = axe.exclude(selector);
  const resultado = await axe.analyze();
  return resultado.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.length} nodo(s), p. ej. ${v.nodes[0]?.target.join(" ")} — ${v.help}`);
}

const rutas = ["/", "/productos", "/productos/imeon", "/productos/flowauto", "/productos/flowauto/ejemplos", "/desarrollo-a-medida", "/contacto", "/privacidad", "/terminos"];

for (const ruta of rutas) {
  test(`axe: ${ruta}`, async ({ page }) => {
    await page.goto(ruta);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await page.waitForTimeout(600);
    expect(await auditar(page), "violaciones serias o críticas").toEqual([]);
  });
}

const demos = ["stockflow", "clientia", "roboacademy", "taskpro", "cotizador", "cartera", "comanda", "pase"];

for (const slug of demos) {
  test(`axe: demo ${slug}`, async ({ page }) => {
    await page.addInitScript((s) => window.localStorage.setItem(`hgs-demo-ui:tour:${s}`, "1"), slug);
    await page.goto(`/demos/${slug}`);
    await expect(page.getByRole("navigation", { name: /^Secciones de / })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await auditar(page), "violaciones serias o críticas").toEqual([]);
  });
}