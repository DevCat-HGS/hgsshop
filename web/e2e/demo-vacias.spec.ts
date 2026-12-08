import { expect, test } from "./fixtures";

// Cada demo nueva, tras "Empezar vacío", debe poder recorrerse entera: ninguna sección queda en blanco, rota ni con
// valores como "NaN" o "undefined", y las que no tienen datos explican el primer paso.
const demos = [
  { slug: "cotizador", nombre: "Cotizador" },
  { slug: "cartera", nombre: "Cartera" },
  { slug: "comanda", nombre: "Comanda" },
  { slug: "pase", nombre: "Pase" },
];

for (const { slug, nombre } of demos) {
  test(`${nombre}: todas las secciones funcionan sin datos`, async ({ page }) => {
    const errores: string[] = [];
    page.on("pageerror", (e) => errores.push(e.message));
    await page.addInitScript((s) => window.localStorage.setItem(`hgs-demo-ui:tour:${s}`, "1"), slug);
    await page.goto(`/demos/${slug}`);
    const nav = page.getByRole("navigation", { name: `Secciones de ${nombre}` });
    await expect(nav).toBeVisible();
    await page.getByRole("button", { name: "Tus datos" }).click();
    await page.getByRole("dialog", { name: "Tus datos en esta demo" }).getByRole("button", { name: "Empezar vacío" }).click();
    await page.getByRole("dialog", { name: "Empezar vacío" }).getByRole("button", { name: "Empezar vacío" }).click();
    await expect(nav).toBeVisible();

    const secciones = await nav.getByRole("button").evaluateAll((els) => els.map((e) => (e.textContent ?? "").replace(/\d+$/, "").trim()));
    expect(secciones.length).toBeGreaterThan(3);
    for (const seccion of secciones) {
      await nav.getByRole("button", { name: new RegExp(`^${seccion}`) }).click();
      const main = page.getByRole("main");
      await expect(main).toBeVisible();
      const texto = (await main.innerText()).replace(/\s+/g, " ");
      expect(texto.length, `${seccion} quedó en blanco`).toBeGreaterThan(40);
      expect(texto, `${seccion} muestra un valor roto`).not.toMatch(/NaN|undefined|\[object/);
    }
    expect(errores).toEqual([]);
  });
}