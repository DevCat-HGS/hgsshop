import { expect, test } from "@playwright/test";

const WHATSAPP = "https://wa.me/573215634429";

test.describe("contacto rápido", () => {
  test("el botón Contáctame aparece al hacer scroll y abre WhatsApp primero", async ({ page }) => {
    await page.goto("/productos");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const fab = page.getByRole("button", { name: "Contáctame" });
    const wrapper = fab.locator("xpath=..");
    // Arriba del todo está oculto (sin pointer-events); tras el scroll queda a la vista.
    await expect(wrapper).toHaveCSS("opacity", "0");
    await page.evaluate(() => window.scrollTo(0, 600));
    await expect(wrapper).toHaveCSS("opacity", "1");

    await fab.click();
    const whatsapp = page.getByRole("link", { name: /Escribir por WhatsApp/ }).first();
    await expect(whatsapp).toBeVisible();
    expect(await whatsapp.getAttribute("href")).toContain(`${WHATSAPP}?text=`);
    await expect(page.getByRole("link", { name: "Pedir una cotización" })).toBeVisible();

    // Escape cierra el panel.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("link", { name: "Pedir una cotización" })).toHaveCount(0);
  });

  test("el mensaje de WhatsApp lleva la página desde la que se escribe", async ({ page }) => {
    await page.goto("/productos/imeon");
    await expect(page.getByRole("heading", { level: 1, name: "Imeon" })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.getByRole("button", { name: "Contáctame" }).click();
    const href = await page.getByRole("link", { name: /Escribir por WhatsApp/ }).first().getAttribute("href");
    expect(decodeURIComponent(href ?? "")).toContain("Imeon");
  });

  test("en las páginas de contacto el botón sobra y no aparece", async ({ page }) => {
    for (const path of ["/contacto", "/desarrollo-a-medida"]) {
      await page.goto(path);
      await page.evaluate(() => window.scrollTo(0, 600));
      await expect(page.getByRole("button", { name: "Contáctame" })).toHaveCount(0);
    }
  });

  test("la ficha de un producto ofrece WhatsApp con el producto en el mensaje", async ({ page }) => {
    await page.goto("/productos/clientia");
    const link = page.locator("aside").getByRole("link", { name: "Escribir por WhatsApp" });
    const href = await link.getAttribute("href");
    expect(href).toContain(`${WHATSAPP}?text=`);
    expect(decodeURIComponent(href ?? "")).toContain("Clientia");
  });

  test("la página de contacto muestra el número de WhatsApp", async ({ page }) => {
    await page.goto("/contacto");
    const link = page.getByRole("link", { name: "+57 321 563 4429" });
    await expect(link).toBeVisible();
    expect(await link.getAttribute("href")).toContain(WHATSAPP);
  });
});
