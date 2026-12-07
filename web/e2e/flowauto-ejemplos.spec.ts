import { expect, test } from "@playwright/test";

test.describe("ejemplos de FlowAuto", () => {
  test("la ficha tiene el botón Ver ejemplos y lleva a la página de ejemplos", async ({ page }) => {
    await page.goto("/productos/flowauto");
    await page.getByRole("link", { name: "Ver ejemplos" }).first().click();
    await expect(page).toHaveURL(/\/productos\/flowauto\/ejemplos$/);
    await expect(page.getByRole("heading", { level: 1, name: "Así se arma una automatización" })).toBeVisible();
    await expect(page).toHaveTitle("Ejemplos de FlowAuto · DevCat-HGS");
  });

  test("explica los cinco tipos de módulo y tiene tres niveles de complejidad", async ({ page }) => {
    await page.goto("/productos/flowauto/ejemplos");
    await expect(page.getByRole("heading", { name: "Los cinco tipos de módulo" })).toBeVisible();
    for (const kind of ["Disparador", "Acción", "Condición", "Datos", "Aviso"]) {
      await expect(page.getByRole("listitem").filter({ hasText: new RegExp(`^${kind}`) }).first()).toBeVisible();
    }
    // Un nivel a la vez: Básico abre por defecto, con sus dos ejemplos.
    await expect(page.getByRole("tab")).toHaveCount(3);
    await expect(page.getByRole("tab", { name: /Básico/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("article")).toHaveCount(2);
    await page.getByRole("tab", { name: /Intermedio/ }).click();
    await expect(page.getByRole("article").filter({ hasText: "Cotización que decide según el monto" })).toBeVisible();
    await page.getByRole("tab", { name: /Avanzado/ }).click();
    await expect(page.getByRole("article").filter({ hasText: "Conciliación diaria de pagos" })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(2);
  });

  test("tocar un módulo muestra qué hace", async ({ page }) => {
    await page.goto("/productos/flowauto/ejemplos#nivel-2");
    const flow = page.getByRole("article").filter({ hasText: "Cotización que decide según el monto" });
    await flow.getByRole("button", { name: /¿Supera el millón\?/ }).click();
    await expect(flow.getByRole("paragraph").filter({ hasText: "Compara el total con el límite de aprobación" })).toBeVisible();
    await expect(flow.getByRole("button", { name: /¿Supera el millón\?/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("avisa que son ejemplos ilustrativos y no demos", async ({ page }) => {
    await page.goto("/productos/flowauto/ejemplos");
    await expect(page.getByText(/no son demos en ejecución ni casos de clientes/)).toBeVisible();
  });
});
