import fs from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// La semilla de Cartera usa fechas relativas a hoy, así que los números de cuenta, los saldos y los estados son
// siempre los mismos: CC-0004 debe 1.750.000 (vencida), CC-0012 no tiene abonos, CC-0005 está pagada, CC-0014 anulada.

test.beforeEach(async ({ page }) => {
  // Las demás demos ya traen el recorrido marcado como visto desde fixtures.ts; esta se marca aquí.
  await page.addInitScript(() => window.localStorage.setItem("hgs-demo-ui:tour:cartera", "1"));
});

async function openDemo(page: Page, vista?: string) {
  await page.goto(`/demos/cartera${vista ? `?vista=${vista}` : ""}`);
  await expect(page.getByRole("navigation", { name: "Secciones de Cartera" })).toBeVisible();
}

function nav(page: Page, label: string) {
  return page.getByRole("navigation", { name: "Secciones de Cartera" }).getByRole("button", { name: new RegExp(`^${label}`) });
}

async function openAccount(page: Page, code: string) {
  await page.getByRole("button", { name: new RegExp(`^Ver cuenta ${code}`) }).click();
  await expect(page.getByRole("region", { name: `Cuenta ${code}` })).toBeVisible();
  return page.getByRole("region", { name: `Cuenta ${code}` });
}

test("el panel muestra el total por cobrar, lo vencido, la antigüedad, los mayores deudores y lo que vence", async ({ page }) => {
  await openDemo(page);
  await expect(page.getByText("Por cobrar", { exact: true })).toBeVisible();
  await expect(page.getByText("Vencido", { exact: true })).toBeVisible();
  await expect(page.getByText("Cobrado este mes")).toBeVisible();
  const aging = page.getByRole("region", { name: "Antigüedad de la cartera" });
  for (const label of ["0 a 30 días", "31 a 60 días", "61 a 90 días", "Más de 90 días"]) await expect(aging).toContainText(label);
  const top = page.getByRole("region", { name: "Los 5 que más deben" });
  await expect(top.getByRole("listitem")).toHaveCount(5);
  await expect(top.getByRole("listitem").first()).toContainText("Restaurante Sabor Casero");
  await expect(page.getByRole("region", { name: "Vencen esta semana" })).toContainText("CC-0009");
});

test("crea una cuenta con validación por campo y sobrevive a la recarga", async ({ page }) => {
  await openDemo(page, "cuentas");
  await page.getByRole("button", { name: "Nueva cuenta" }).click();
  const form = page.getByRole("dialog", { name: "Nueva cuenta" });
  await form.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(form.getByRole("alert")).toHaveCount(3);
  await expect(form.getByText("Elige el cliente que debe.")).toBeVisible();
  await expect(form.getByText("Describe el concepto")).toBeVisible();
  await expect(form.getByText("Escribe el valor de la cuenta.")).toBeVisible();

  await form.getByLabel("Cliente", { exact: true }).selectOption({ label: "Panadería El Trigal" });
  await form.getByLabel("Concepto").fill("Pedido de prueba");
  await form.getByLabel("Valor (COP)").fill("1.250.000");
  await form.getByLabel("Fecha de vencimiento").fill("2020-01-01");
  await form.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(form.getByText("El vencimiento no puede ser anterior a la emisión.")).toBeVisible();

  const future = new Date();
  future.setDate(future.getDate() + 30);
  const pad = (n: number) => String(n).padStart(2, "0");
  await form.getByLabel("Fecha de vencimiento").fill(`${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}`);
  await form.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("status")).toHaveText("Cuenta CC-0015 creada");
  const detail = page.getByRole("region", { name: "Cuenta CC-0015" });
  await expect(detail).toContainText("Panadería El Trigal");
  await expect(detail).toContainText("Al día");
  await expect(detail.getByText("Saldo", { exact: true }).locator("xpath=..")).toContainText("1.250.000");

  await page.reload();
  await expect(nav(page, "Cuentas")).toBeVisible();
  await page.getByRole("button", { name: /^Ver cuenta CC-0015/ }).click();
  await expect(page.getByRole("region", { name: "Cuenta CC-0015" })).toBeVisible();
});

test("registra un abono parcial, no deja pasar del saldo y marca la cuenta pagada", async ({ page }) => {
  await openDemo(page, "cuentas");
  const detail = await openAccount(page, "CC-0004");
  await expect(detail).toContainText("Vencida");
  await expect(detail.getByText("Saldo", { exact: true }).locator("xpath=..")).toContainText("1.750.000");

  await detail.getByRole("button", { name: "Registrar abono" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar abono" });
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(dialog.getByText("Escribe el valor del abono.")).toBeVisible();
  await dialog.getByLabel("Valor del abono").fill("1.750.001");
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(dialog.getByRole("alert")).toContainText("no puede superar el saldo");
  await dialog.getByLabel("Valor del abono").fill("0");
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(dialog.getByRole("alert")).toContainText("mayor que cero");

  await dialog.getByLabel("Valor del abono").fill("750.000");
  await dialog.getByLabel("Nota (opcional)").fill("Efectivo");
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(page.getByRole("status")).toHaveText("Abono registrado");
  await expect(detail.getByText("Saldo", { exact: true }).locator("xpath=..")).toContainText("1.000.000");
  await expect(detail.getByText("Abonado").locator("xpath=..")).toContainText("1.750.000");
  await expect(detail).toContainText("Efectivo");

  // El saldo exacto sí se acepta: queda pagada y ya no ofrece abonar.
  await detail.getByRole("button", { name: "Registrar abono" }).click();
  await dialog.getByRole("button", { name: "Poner el saldo completo" }).click();
  await expect(dialog.getByLabel("Valor del abono")).toHaveValue("1000000");
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(page.getByRole("status")).toHaveText("Cuenta CC-0004 pagada");
  await expect(detail).toContainText("Pagada");
  await expect(detail.getByRole("button", { name: "Registrar abono" })).toHaveCount(0);

  // Y "Marcar pagada" cierra una cuenta de una vez.
  await detail.getByRole("button", { name: "← Volver a las cuentas" }).click();
  const second = await openAccount(page, "CC-0006");
  await second.getByRole("button", { name: "Marcar pagada" }).click();
  await expect(page.getByRole("status")).toHaveText("Cuenta CC-0006 pagada");
  await expect(second).toContainText("Pagada");
  await expect(second.getByText("Saldo", { exact: true }).locator("xpath=..")).toContainText("$ 0");
});

test("filtra las cuentas por estado, cliente y búsqueda", async ({ page }) => {
  await openDemo(page, "cuentas");
  await expect(page.getByText("14 de 14 cuentas")).toBeVisible();

  const status = page.getByLabel("Estado", { exact: true });
  await status.selectOption({ label: "Vencida" });
  await expect(page.getByText("6 de 14 cuentas")).toBeVisible();
  await status.selectOption({ label: "Por vencer" });
  await expect(page.getByText("3 de 14 cuentas")).toBeVisible();
  await status.selectOption({ label: "Al día" });
  await expect(page.getByText("3 de 14 cuentas")).toBeVisible();
  await status.selectOption({ label: "Pagada" });
  await expect(page.getByText("1 de 14 cuentas")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ver cuenta CC-0005/ })).toBeVisible();
  await status.selectOption({ label: "Anulada" });
  await expect(page.getByRole("button", { name: /^Ver cuenta CC-0014/ })).toBeVisible();

  await status.selectOption({ label: "Todas" });
  await page.getByRole("searchbox", { name: "Buscar cuentas" }).fill("naranjos");
  await expect(page.getByText("2 de 14 cuentas")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar cuentas" }).fill("zzz");
  await expect(page.getByText("Ninguna cuenta coincide con los filtros.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar cuentas" }).fill("");

  await page.getByLabel("Cliente", { exact: true }).selectOption({ label: "Restaurante Sabor Casero" });
  await expect(page.getByText("3 de 14 cuentas")).toBeVisible();
});

test("anula una cuenta con motivo y no anula una con abonos", async ({ page }) => {
  await openDemo(page, "cuentas");
  const detail = await openAccount(page, "CC-0012");
  await detail.getByRole("button", { name: "Anular" }).click();
  const dialog = page.getByRole("dialog", { name: "Anular cuenta" });
  await dialog.getByRole("button", { name: "Anular cuenta" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Cuenta por qué se anula");
  await dialog.getByLabel("Motivo de la anulación").fill("El cliente canceló el pedido");
  await dialog.getByRole("button", { name: "Anular cuenta" }).click();
  await expect(page.getByRole("status")).toHaveText("Cuenta CC-0012 anulada");
  await expect(detail).toContainText("Anulada");
  await expect(detail).toContainText("El cliente canceló el pedido");
  await expect(detail.getByRole("button", { name: "Registrar abono" })).toHaveCount(0);

  await detail.getByRole("button", { name: "← Volver a las cuentas" }).click();
  const withPayments = await openAccount(page, "CC-0004");
  await withPayments.getByRole("button", { name: "Anular" }).click();
  await dialog.getByLabel("Motivo de la anulación").fill("Intento de anular");
  await dialog.getByRole("button", { name: "Anular cuenta" }).click();
  await expect(dialog.getByRole("alert")).toContainText("ya hay dinero registrado");
});

test("crea, edita y elimina clientes, pero no elimina uno con cuentas", async ({ page }) => {
  await openDemo(page, "clientes");
  await page.getByRole("button", { name: "Nuevo cliente" }).click();
  const form = page.getByRole("dialog", { name: "Nuevo cliente" });
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(form.getByRole("alert")).toHaveCount(3);
  await form.getByLabel("Nombre o razón social").fill("Tienda Prueba");
  await form.getByLabel("NIT o cédula").fill("900.123.456-1");
  await form.getByLabel("Teléfono").fill("300 555 0188");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(form.getByText("Ya hay un cliente con ese documento.")).toBeVisible();
  await form.getByLabel("NIT o cédula").fill("1.098.765.432");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Cliente creado");
  await expect(page.getByText("8 de 8 clientes")).toBeVisible();

  await page.getByRole("button", { name: "Editar a Tienda Prueba" }).click();
  const edit = page.getByRole("dialog", { name: "Editar cliente" });
  await edit.getByLabel("Nombre o razón social").fill("Tienda Prueba Dos");
  await edit.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Cliente actualizado");

  // Con cuentas, no se elimina; sin cuentas, sí (con confirmación).
  await page.getByRole("button", { name: "Eliminar a Tienda Doña Rosa" }).click();
  await expect(page.getByRole("status")).toContainText("No se puede eliminar a Tienda Doña Rosa: tiene 2 cuentas registradas.");
  await expect(page.getByText("Tienda Doña Rosa").first()).toBeVisible();
  await page.getByRole("button", { name: "Eliminar a Tienda Prueba Dos" }).click();
  await page.getByRole("dialog", { name: "Eliminar cliente" }).getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByRole("status")).toHaveText('Cliente "Tienda Prueba Dos" eliminado');
  await expect(page.getByText("7 de 7 clientes")).toBeVisible();

  // Desde el cliente se llega a sus cuentas.
  await page.getByRole("button", { name: "Ver cuentas de Panadería El Trigal" }).click();
  await expect(page.getByText("2 de 14 cuentas")).toBeVisible();
});

test("los recordatorios son simulados: arman el mensaje con la cuenta y el envío no sale del navegador", async ({ page }) => {
  await openDemo(page, "recordatorios");
  await expect(page.getByText("Todo es simulado.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Listos \(7\)/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Enviados \(1\)/ })).toBeVisible();

  await page.getByRole("button", { name: /^Ver mensaje para Restaurante Sabor Casero, cuenta CC-0004/ }).click();
  const preview = page.getByRole("dialog", { name: "Vista previa del recordatorio" });
  await expect(preview).toContainText("Restaurante Sabor Casero");
  await expect(preview).toContainText("CC-0004");
  await expect(preview).toContainText("1.750.000");
  await expect(preview).toContainText("Mensaje simulado");
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();

  const requests: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1")) requests.push(r.url());
  });
  await page.getByRole("button", { name: /^Simular envío a Tienda Los Arrayanes, cuenta CC-0001/ }).click();
  await expect(page.getByRole("status")).toContainText("Envío simulado");
  await expect(page.getByRole("button", { name: /^Listos \(6\)/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Enviados \(2\)/ })).toBeVisible();
  expect(requests).toEqual([]);

  await page.getByRole("button", { name: /^Enviados/ }).click();
  await expect(page.getByRole("button", { name: /^Ver mensaje para Tienda Los Arrayanes/ })).toBeVisible();

  // Programación y plantillas: la plantilla se valida.
  await page.getByText("Programación y plantillas").click();
  const settings = page.getByRole("form", { name: "Programación de recordatorios" });
  await settings.getByLabel("Plantilla amable").fill("Hola {cliente}, recuerda tu pago.");
  await settings.getByRole("button", { name: "Guardar programación" }).click();
  await expect(settings.getByRole("alert")).toContainText("Incluye {saldo}");
  await settings.getByLabel("Plantilla amable").fill("Hola {cliente}, recuerda tu pago de {saldo}.");
  await settings.getByRole("button", { name: "Guardar programación" }).click();
  await expect(page.getByRole("status")).toHaveText("Programación de recordatorios guardada");
});

test("los reportes muestran antigüedad y cobrado por mes, exportan CSV e importan cuentas", async ({ page }) => {
  await openDemo(page, "reportes");
  await expect(page.getByRole("region", { name: "Antigüedad de la cartera" })).toContainText("Más de 90 días");
  await expect(page.getByRole("region", { name: "Cobrado por mes" }).getByRole("listitem")).toHaveCount(6);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar cuentas (CSV)" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^cartera-cuentas-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = fs.readFileSync((await file.path()) as string, "utf8");
  expect(csv).toContain("Cuenta;Cliente;Documento");
  expect(csv).toContain("CC-0004;Restaurante Sabor Casero");

  await page.getByRole("button", { name: "Importar cuentas" }).click();
  const dialog = page.getByRole("dialog", { name: "Importar cuentas por cobrar" });
  const rows = [
    "Cliente;Documento;Teléfono;Concepto;Valor;Emisión;Vencimiento",
    "Tienda Importada;800.111.222-3;300 555 0199;Pedido importado;1.500.000;15/01/2026;2026-02-15",
    "Tienda Rota;;;Pedido;abc;2026-01-01;2026-02-01",
  ];
  await dialog.locator('input[type="file"]').setInputFiles({ name: "cuentas.csv", mimeType: "text/csv", buffer: Buffer.from(rows.join("\n"), "utf8") });
  await expect(dialog.getByText("1 listas para importar")).toBeVisible();
  await expect(dialog.getByText("1 con errores")).toBeVisible();
  await dialog.getByRole("button", { name: "Importar 1 cuentas" }).click();
  await expect(page.getByRole("status")).toHaveText("1 cuenta importada");
  await expect(page.getByText("15 de 15 cuentas")).toBeVisible();

  await nav(page, "Clientes").click();
  // Primero se espera a que la pantalla de cuentas se vaya: el nombre también está en su selector y su tabla.
  await expect(page.getByRole("table", { name: "Cuentas por cobrar" })).toBeHidden();
  await expect(page.getByText("Tienda Importada")).toBeVisible();
});

test("la búsqueda global encuentra clientes y cuentas", async ({ page, isMobile }) => {
  await openDemo(page);
  if (isMobile) await page.getByRole("button", { name: "Buscar en todo" }).click();
  else await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Buscar en la demo" });
  await dialog.getByRole("combobox").fill("CC-0004");
  await dialog.getByRole("option").first().click();
  await expect(page.getByRole("region", { name: "Cuenta CC-0004" })).toBeVisible();
});

test("empezar vacío deja la demo sin registros y la pantalla guía a crear la primera cuenta", async ({ page }) => {
  await openDemo(page, "cuentas");
  await page.getByRole("button", { name: "Tus datos" }).click();
  await page.getByRole("button", { name: "Empezar vacío" }).click();
  await page.getByRole("dialog", { name: "Empezar vacío" }).getByRole("button", { name: "Empezar vacío" }).click();
  await expect(nav(page, "Cuentas")).toBeVisible();
  await expect(page.getByText("Todavía no hay cuentas.")).toBeVisible();
  await nav(page, "Panel").click();
  await expect(page.getByText("Todavía no hay cuentas.")).toBeVisible();

  // Sin clientes no se puede crear una cuenta: la app lo explica.
  await page.getByRole("button", { name: "Nueva cuenta" }).first().click();
  await expect(page.getByRole("dialog", { name: "Nueva cuenta" })).toContainText("primero hace falta un cliente");
  await page.keyboard.press("Escape");

  await page.reload();
  await nav(page, "Clientes").click();
  await expect(page.getByText("Todavía no hay clientes.")).toBeVisible();
});

test("reiniciar los datos vuelve a la semilla", async ({ page }) => {
  await openDemo(page, "cuentas");
  const detail = await openAccount(page, "CC-0012");
  await detail.getByRole("button", { name: "Marcar pagada" }).click();
  await expect(detail).toContainText("Pagada");
  await page.getByRole("button", { name: "Tus datos" }).click();
  await page.getByRole("button", { name: "Volver a los datos de ejemplo" }).click();
  await page.getByRole("dialog", { name: "Volver a los datos de ejemplo" }).getByRole("button", { name: "Usar datos de ejemplo" }).click();
  await expect(nav(page, "Cuentas")).toBeVisible();
  await page.getByLabel("Estado", { exact: true }).selectOption({ label: "Pagada" });
  await expect(page.getByText("1 de 14 cuentas")).toBeVisible();
});

test("estado de cuenta: resumen, cuentas con saldo, antigüedad y solo el documento al imprimir", async ({ page }) => {
  await openDemo(page, "clientes");
  await page.getByRole("button", { name: "Estado de cuenta de Restaurante Sabor Casero" }).click();
  const doc = page.getByRole("article", { name: "Estado de cuenta de Restaurante Sabor Casero" });
  await expect(doc).toBeVisible();
  await expect(doc).toContainText("$ 5.590.000");
  const open = doc.getByRole("region", { name: "Cuentas con saldo" });
  await expect(open).toContainText("CC-0004");
  await expect(open.getByRole("row")).toHaveCount(4);
  await expect(doc.getByRole("region", { name: "Antigüedad del saldo" })).toContainText("61 a 90 días");
  await expect(doc.getByRole("region", { name: "Últimos abonos" })).toBeVisible();

  // Volver deja la lista de clientes como estaba.
  await page.getByRole("button", { name: "Volver a clientes" }).click();
  await expect(page.getByRole("table", { name: "Clientes" })).toBeVisible();

  // Al imprimir, el menú y los botones desaparecen: queda solo el documento.
  await page.getByRole("button", { name: "Estado de cuenta de Restaurante Sabor Casero" }).click();
  await page.evaluate(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed += 1;
    };
  });
  await page.getByRole("button", { name: "Imprimir estado de cuenta" }).click();
  expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation", { name: "Secciones de Cartera" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Volver a clientes" })).toBeHidden();
  await expect(page.getByRole("article", { name: "Estado de cuenta de Restaurante Sabor Casero" })).toBeVisible();
});
