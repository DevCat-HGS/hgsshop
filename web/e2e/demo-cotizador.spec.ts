import fs from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test as base } from "@playwright/test";

// Como las demás demos, las pruebas parten como alguien que ya vio el recorrido (fixtures.ts lo hace para las otras).
const test = base.extend({
  context: async ({ context }, provide) => {
    await context.addInitScript(() => window.localStorage.setItem("hgs-demo-ui:tour:cotizador", "1"));
    await provide(context);
  },
});

async function openDemo(page: Page, vista?: string) {
  await page.goto(`/demos/cotizador${vista ? `?vista=${vista}` : ""}`);
  await expect(page.getByRole("navigation", { name: "Secciones de Cotizador" })).toBeVisible();
}

function nav(page: Page, label: string) {
  return page.getByRole("navigation", { name: "Secciones de Cotizador" }).getByRole("button", { name: new RegExp(`^${label}`) });
}

async function openQuote(page: Page, number: string) {
  await openDemo(page, "cotizaciones");
  await page.getByRole("button", { name: `Abrir ${number}` }).click();
  await expect(page.getByRole("article", { name: `Cotización ${number}` })).toBeVisible();
}

test("crea una cotización con líneas, descuentos e IVA, y los totales salen exactos", async ({ page }) => {
  await openDemo(page, "cotizaciones");
  await page.getByRole("button", { name: "Nueva cotización" }).click();
  const form = page.getByRole("form", { name: "Nueva cotización" });

  // Cada campo se valida por separado.
  await form.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(form.getByText("Elige el cliente.")).toBeVisible();
  await expect(form.getByText("Describe la línea.")).toBeVisible();

  await form.getByLabel("Cliente", { exact: true }).selectOption({ label: "Restaurante La Fogata" });
  // Línea 1: ítem de la lista de precios, 10 m² con 10 % de descuento = 130.500.
  await form.getByLabel("Ítem (línea 1)").selectOption("i-5");
  await form.getByLabel("Cantidad (línea 1)").fill("10");
  await form.getByLabel("Descuento % (línea 1)", { exact: true }).fill("10");
  await expect(form.getByText("Total de la línea: $ 130.500")).toBeVisible();
  // Línea 2: libre, 50.000.
  await form.getByRole("button", { name: "Agregar línea" }).click();
  await form.getByLabel("Descripción (línea 2)").fill("Retiro de escombros");
  await form.getByLabel("Precio unitario (línea 2)").fill("50000");
  // Descuento general 5 %: 180.500 − 9.025 = 171.475; IVA 19 % = 32.580,25 → 32.580; total 204.055.
  await form.getByLabel("Descuento general (%)").fill("5");

  const totals = form.getByRole("region", { name: "Totales" });
  await expect(totals).toContainText("Subtotal$ 180.500");
  await expect(totals).toContainText("Descuento general (5 %)− $ 9.025");
  await expect(totals).toContainText("IVA (19 %)$ 32.580");
  await expect(totals).toContainText("Total$ 204.055");

  await form.getByLabel("Sumar IVA (19 %)").uncheck();
  await expect(totals).toContainText("IVANo aplica");
  await expect(totals).toContainText("Total$ 171.475");
  await form.getByLabel("Sumar IVA (19 %)").check();

  await form.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByRole("status")).toContainText("Cotización COT-0010 creada");
  const doc = page.getByRole("article", { name: "Cotización COT-0010" });
  await expect(doc).toContainText("Restaurante La Fogata");
  await expect(doc).toContainText("Retiro de escombros");
  await expect(doc.getByRole("region", { name: "Totales" })).toContainText("Total$ 204.055");

  // Persiste tras recargar.
  await page.reload();
  await expect(nav(page, "Cotizaciones")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar cotizaciones" }).fill("COT-0010");
  await expect(page.getByRole("table", { name: "Cotizaciones" }).getByRole("row")).toHaveCount(2);
  await expect(page.getByRole("table", { name: "Cotizaciones" })).toContainText("$ 204.055");
});

test("cambia el estado con historial y duplica una cotización", async ({ page }) => {
  await openQuote(page, "COT-0009");
  await expect(page.getByRole("region", { name: "Seguimiento" })).toContainText("Borrador");
  await page.getByRole("button", { name: "Marcar como enviada" }).click();
  await expect(page.getByRole("status")).toContainText("COT-0009: enviada");
  await page.getByRole("button", { name: "Marcar como aceptada" }).click();
  const tracking = page.getByRole("region", { name: "Seguimiento" });
  await expect(tracking).toContainText("Aceptada");
  // Semilla (borrador) + enviada + aceptada. Ya no se puede editar.
  await expect(page.getByRole("list", { name: "Historial de estados" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Editar", exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Duplicar" }).click();
  await expect(page.getByRole("status")).toContainText("Duplicada como COT-0010");
  const doc = page.getByRole("article", { name: "Cotización COT-0010" });
  await expect(doc).toContainText("Cielo raso en drywall");
  await expect(page.getByRole("region", { name: "Seguimiento" })).toContainText("Borrador");
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(page.getByRole("form", { name: "Editar cotización" })).toBeVisible();
});

test("el panel resume los estados, la tasa de aceptación y las que vencen pronto", async ({ page }) => {
  await openDemo(page);
  await expect(page.getByText("Tasa de aceptación")).toBeVisible();
  const byStatus = page.getByRole("list", { name: "Cotizaciones por estado" });
  await expect(byStatus.getByRole("button", { name: "Aceptada 3 " })).toBeVisible();
  await expect(byStatus.getByRole("button", { name: "Vencida 1 " })).toBeVisible();
  await expect(page.getByRole("region", { name: "Vencen pronto" })).toContainText("COT-0007");

  await byStatus.getByRole("button", { name: /Aceptada/ }).click();
  await expect(page.getByLabel("Estado", { exact: true })).toHaveValue("accepted");
  await expect(page.getByRole("table", { name: "Cotizaciones" }).getByRole("row")).toHaveCount(4);
});

test("lista de precios: valida, crea, edita, elimina e importa desde CSV", async ({ page }) => {
  await openDemo(page, "precios");
  await page.getByRole("button", { name: "Nuevo ítem" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo ítem" });
  await dialog.getByLabel("Nombre").fill("Ta");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByText("mínimo 3 letras")).toBeVisible();
  await expect(dialog.getByText("Indica la unidad")).toBeVisible();
  await expect(dialog.getByText("precio debe ser un número entero")).toBeVisible();
  await dialog.getByLabel("Nombre").fill("Tapizado de silla");
  await dialog.getByLabel("Unidad", { exact: true }).fill("und");
  await dialog.getByLabel("Precio por unidad (COP)").fill("120000");
  await dialog.getByLabel("Categoría").fill("Decoración");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Ítem creado");

  const table = page.getByRole("table", { name: "Lista de precios" });
  const row = table.getByRole("row", { name: /Tapizado de silla/ });
  await expect(row).toContainText("120.000");
  await row.getByRole("button", { name: 'Editar "Tapizado de silla"' }).click();
  const edit = page.getByRole("dialog", { name: "Editar ítem" });
  await edit.getByLabel("Precio por unidad (COP)").fill("135000");
  await edit.getByRole("button", { name: "Guardar" }).click();
  await expect(row).toContainText("135.000");

  await row.getByRole("button", { name: 'Eliminar "Tapizado de silla"' }).click();
  await page.getByRole("dialog", { name: "Eliminar ítem" }).getByRole("button", { name: "Eliminar" }).click();
  await expect(table.getByRole("row", { name: /Tapizado de silla/ })).toHaveCount(0);

  // Importación: una fila válida, una con precio ilegible y otra con tipo desconocido.
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  const importer = page.getByRole("dialog", { name: "Importar lista de precios" });
  const csv = "Nombre;Precio;Unidad;Tipo;Categoría\r\nCortina blackout;180.000;m²;Producto;Decoración\r\nFila mala;abc;und;;\r\nOtra fila;5000;und;Regalo;\r\n";
  await importer.locator('input[type="file"]').setInputFiles({ name: "precios.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
  const review = importer.getByRole("region", { name: "Resultado de la revisión" });
  await expect(review).toContainText("1 listas para importar");
  await expect(review).toContainText("2 con errores");
  await expect(review).toContainText("tipo \"Regalo\" no válido");
  await importer.getByRole("button", { name: "Importar 1 ítems" }).click();
  await expect(page.getByRole("status")).toContainText("1 ítem importado");
  await expect(table.getByRole("row", { name: /Cortina blackout/ })).toContainText("180.000");
});

test("clientes: valida el documento y no elimina a uno con cotizaciones", async ({ page }) => {
  await openDemo(page, "clientes");
  await page.getByRole("button", { name: "Nuevo cliente" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo cliente" });
  await dialog.getByLabel("Nombre o razón social").fill("Nuevo Cliente SAS");
  await dialog.getByLabel("NIT o cédula").fill("12");
  await dialog.getByLabel("Correo").fill("no-es-correo");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByText("entre 5 y 12 dígitos")).toBeVisible();
  await expect(dialog.getByText("El correo no es válido.")).toBeVisible();
  await dialog.getByLabel("NIT o cédula").fill("43215880");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByText("Ya hay otro cliente con ese documento.")).toBeVisible();
  await dialog.getByLabel("NIT o cédula").fill("800.111.222-3");
  await dialog.getByLabel("Correo").fill("");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Cliente creado");

  const table = page.getByRole("table", { name: "Clientes" });
  // Con cotizaciones: no se elimina.
  await table.getByRole("button", { name: 'Eliminar "Restaurante La Fogata"' }).click();
  const blocked = page.getByRole("dialog", { name: "No se puede eliminar" });
  await expect(blocked).toContainText("tiene 2 cotizaciones");
  await blocked.getByRole("button", { name: "Entendido" }).click();
  await expect(table.getByRole("row", { name: /Restaurante La Fogata/ })).toHaveCount(1);

  // Sin cotizaciones: sí.
  await table.getByRole("button", { name: 'Eliminar "Nuevo Cliente SAS"' }).click();
  await page.getByRole("dialog", { name: "Eliminar cliente" }).getByRole("button", { name: "Eliminar" }).click();
  await expect(table.getByRole("row", { name: /Nuevo Cliente SAS/ })).toHaveCount(0);
});

test("al imprimir solo sale la cotización, con la marca del negocio, el número y las condiciones", async ({ page }) => {
  await openQuote(page, "COT-0001");
  await page.evaluate(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed += 1;
    };
  });
  await page.getByRole("button", { name: "Imprimir" }).click();
  expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);

  await page.emulateMedia({ media: "print" });
  const doc = page.getByRole("article", { name: "Cotización COT-0001" });
  await expect(doc).toBeVisible();
  await expect(doc).toContainText("Estudio Cobalto");
  await expect(doc).toContainText("NIT 900.123.456-7");
  await expect(doc).toContainText("Vigente hasta");
  await expect(doc).toContainText("Condiciones");
  await expect(doc.getByRole("region", { name: "Totales" })).toContainText("Total$ 5.155.080");
  await expect(page.getByRole("navigation", { name: "Secciones de Cotizador" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Imprimir" })).toBeHidden();
  await expect(page.getByRole("region", { name: "Seguimiento" })).toBeHidden();
  await expect(page.getByRole("note", { name: "Entorno de demostración" })).toBeHidden();
});

test("exporta a CSV las cotizaciones filtradas", async ({ page }) => {
  await openDemo(page, "cotizaciones");
  await page.getByLabel("Estado", { exact: true }).selectOption("accepted");
  const button = page.getByRole("button", { name: "Exportar CSV de cotizaciones" });
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  expect(download.suggestedFilename()).toMatch(/^cotizador-cotizaciones-.*\.csv$/);
  const csv = fs.readFileSync(await download.path(), "utf8");
  expect(csv.split("\r\n")[0]).toContain("Número;Cliente;Documento;Fecha;Vigente hasta;Estado;Líneas;Subtotal (COP);Descuento general (COP);IVA (COP);Total (COP)");
  expect(csv).toContain("COT-0001;Inmobiliaria Altos del Poblado;901.234.567-1");
  expect(csv).toContain(";Aceptada;3;4560000;228000;823080;5155080");
  expect(csv).not.toContain("COT-0006");
});

test("ajustes: valida y el nombre del negocio sale en la cotización", async ({ page }) => {
  await openDemo(page, "ajustes");
  const form = page.getByRole("form", { name: "Ajustes del negocio" });
  await form.getByLabel("Nombre del negocio").fill("Estudio Nube Azul");
  await form.getByLabel("Vigencia (días)").fill("0");
  await form.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(form.getByText("La vigencia debe ser de 1 a 365 días.")).toBeVisible();
  await form.getByLabel("Vigencia (días)").fill("20");
  await form.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByRole("status")).toHaveText("Ajustes guardados");
  await nav(page, "Cotizaciones").click();
  await page.getByRole("button", { name: "Abrir COT-0001" }).click();
  await expect(page.getByRole("article", { name: "Cotización COT-0001" })).toContainText("Estudio Nube Azul");
});

test("búsqueda global: abre una cotización por su número o cliente", async ({ page }) => {
  await openDemo(page);
  const palette = page.getByRole("dialog", { name: "Buscar en la demo" });
  if (test.info().project.name.includes("mobile")) await page.getByRole("button", { name: "Buscar en todo" }).click();
  else await page.keyboard.press("Control+k");
  await palette.getByRole("combobox", { name: "Buscar registros o pantallas" }).fill("COT-0008");
  await expect(palette.getByRole("option").first()).toContainText("COT-0008");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("article", { name: "Cotización COT-0008" })).toBeVisible();
});

test("empezar vacío deja Cotizador sin registros y permite crear lo primero", async ({ page }) => {
  await openDemo(page, "cotizaciones");
  await page.getByRole("button", { name: "Tus datos" }).click();
  const data = page.getByRole("dialog", { name: "Tus datos en esta demo" });
  await data.getByRole("button", { name: "Empezar vacío" }).click();
  await page.getByRole("dialog", { name: "Empezar vacío" }).getByRole("button", { name: "Empezar vacío" }).click();
  await expect(page.getByText("Todavía no hay cotizaciones.")).toBeVisible();

  await nav(page, "Lista de precios").click();
  await expect(page.getByText("Tu lista de precios está vacía.")).toBeVisible();
  await nav(page, "Clientes").click();
  await expect(page.getByText("Todavía no hay clientes.")).toBeVisible();
  await nav(page, "Panel").click();
  await expect(page.getByText("Aún no hay resueltas")).toBeVisible();

  // Con negocio y sin clientes, la primera cotización avisa qué falta.
  await page.getByRole("button", { name: "Nueva cotización" }).click();
  await expect(page.getByText("Todavía no hay clientes: créalos primero")).toBeVisible();
});

test("paquetes: se crean con validación y se agregan a una cotización de un toque", async ({ page }) => {
  await openDemo(page, "precios");
  const panel = page.getByRole("region", { name: "Paquetes" });
  await expect(panel).toContainText("Remodelación de cocina básica");

  await panel.getByRole("button", { name: "Nuevo paquete" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo paquete" });
  await dialog.getByRole("button", { name: "Guardar paquete" }).click();
  await expect(dialog.getByText("Escribe el nombre del paquete")).toBeVisible();
  await expect(dialog.getByText("Elige un ítem de la lista de precios")).toBeVisible();

  await dialog.getByLabel("Nombre del paquete").fill("Baño completo");
  await dialog.getByLabel("Ítem 1", { exact: true }).selectOption("i-5");
  await dialog.getByLabel("Cantidad del ítem 1").fill("30");
  await dialog.getByRole("button", { name: "Agregar ítem" }).click();
  await dialog.getByLabel("Ítem 2", { exact: true }).selectOption("i-5");
  await dialog.getByRole("button", { name: "Guardar paquete" }).click();
  await expect(dialog.getByText("no puede repetirse")).toBeVisible();
  await dialog.getByLabel("Ítem 2", { exact: true }).selectOption("i-12");
  await dialog.getByLabel("Cantidad del ítem 2").fill("6");
  await dialog.getByRole("button", { name: "Guardar paquete" }).click();
  await expect(panel).toContainText("Baño completo");
  // 30 m² x 14.500 + 6 x 24.500 = 582.000
  await expect(panel).toContainText("2 ítems · $ 582.000");

  // En una cotización nueva, el paquete reemplaza la línea vacía de partida y suma sus líneas.
  await nav(page, "Cotizaciones").click();
  await page.getByRole("button", { name: "Nueva cotización" }).click();
  const form = page.getByRole("form", { name: "Nueva cotización" });
  await form.getByLabel("Agregar un paquete").selectOption({ label: "Baño completo" });
  await expect(form.getByLabel("Descripción (línea 1)")).toHaveValue("Pintura de muros (2 manos)");
  await expect(form.getByLabel("Descripción (línea 2)")).toHaveValue("Lámpara empotrable LED");
  await expect(form.getByLabel("Descripción (línea 3)")).toHaveCount(0);

  // Eliminar el paquete no toca la cotización en curso.
  await form.getByRole("button", { name: "Cancelar" }).click();
  await nav(page, "Lista de precios").click();
  await panel.getByRole("button", { name: 'Eliminar paquete "Baño completo"' }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(panel).not.toContainText("Baño completo");
});
