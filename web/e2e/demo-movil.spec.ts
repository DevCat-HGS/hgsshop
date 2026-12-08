import { expect, test } from "./fixtures";

// Guardia de teléfono: en cada sección de cada demo, a 390 px y con pantalla táctil, la página no se desborda de
// lado y ningún control visible es más chico que 24x24 px (mínimo de WCAG 2.2, criterio 2.5.8).
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "desktop", "Ya emula un teléfono por su cuenta; basta una vez");
});
test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });

const demos = [
  { slug: "stockflow", nombre: "StockFlow" },
  { slug: "clientia", nombre: "Clientia" },
  { slug: "roboacademy", nombre: "RoboAcademy" },
  { slug: "taskpro", nombre: "TaskPro" },
  { slug: "cotizador", nombre: "Cotizador" },
  { slug: "cartera", nombre: "Cartera" },
  { slug: "comanda", nombre: "Comanda" },
  { slug: "pase", nombre: "Pase" },
];

for (const { slug, nombre } of demos) {
  test(`${nombre}: sin desborde lateral y con controles tocables en teléfono`, async ({ page }) => {
    await page.addInitScript((s) => window.localStorage.setItem(`hgs-demo-ui:tour:${s}`, "1"), slug);
    await page.goto(`/demos/${slug}`);
    const nav = page.getByRole("navigation", { name: `Secciones de ${nombre}` });
    await expect(nav).toBeVisible();
    const secciones = await nav.getByRole("button").evaluateAll((els) => els.map((e) => (e.textContent ?? "").replace(/\d+$/, "").trim()));
    const fallos: string[] = [];
    for (const seccion of secciones) {
      await nav.getByRole("button", { name: new RegExp(`^${seccion}`) }).click();
      await page.waitForTimeout(150);
      const r = await page.evaluate(() => {
        const de = document.documentElement;
        const chicos = [...document.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, [role=tab]")]
          .filter((e) => {
            const box = e.getBoundingClientRect();
            const s = getComputedStyle(e);
            return box.width > 0 && box.height > 0 && s.visibility !== "hidden" && !e.closest("[hidden], [inert]") && e.offsetParent !== null && !e.closest(".sr-only") && (box.width < 24 || box.height < 24);
          })
          .map((e) => `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 24)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
        return { desborde: de.scrollWidth - de.clientWidth, chicos: chicos.slice(0, 4) };
      });
      if (r.desborde > 1) fallos.push(`${seccion}: desborde lateral de ${r.desborde}px`);
      if (r.chicos.length) fallos.push(`${seccion}: controles chicos → ${r.chicos.join("; ")}`);
    }
    expect(fallos, fallos.join("\n")).toEqual([]);
  });
}