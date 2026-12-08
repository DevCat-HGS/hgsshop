import fs from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// La semilla de Imeon usa fechas relativas a hoy, así que los equipos, las ventas y los saldos son siempre los mismos:
// 10 equipos en stock, 6 ventas (V-0005 es un crédito con saldo de 400.000, V-0006 es de hoy), 3 garantías por vencer,
// 2 órdenes abiertas (OS-0001 pagada y OS-0002 por garantía) y un efectivo esperado de 1.090.000 en la caja de hoy.
const IMEI_4 = "354663105874132"; // iPhone 13 128 GB azul, en stock, 2.290.000
const IMEI_13 = "354609108362740"; // iPhone 14 128 GB, vendido con garantía por vencer
const IMEI_1 = "354177120483167"; // iPhone 15 Pro Max, en stock
const IMEI_5 = "355296104738203"; // iPhone 13 128 GB medianoche, en stock
const NEW_IMEI = "490154203237518"; // válido por Luhn y no está en la semilla

test.beforeEach(async ({ page }) => {
  // Las demás demos ya traen el recorrido marcado como visto desde fixtures.ts; esta se marca aquí.
  await page.addInitScript(() => window.localStorage.setItem("hgs-demo-ui:tour:imeon", "1"));
});

async function openDemo(page: Page, vista?: string) {
  await page.goto(`/demos/imeon${vista ? `?vista=${vista}` : ""}`);
  await expect(page.getByRole("navigation", { name: "Secciones de Imeon" })).toBeVisible();
}

/** El aviso breve de la demo (no el cargador de arranque del sitio, que también es role=status mientras dura). */
function toast(page: Page) {
  return page.locator('[role="status"]:not(#boot-loader)');
}

function nav(page: Page, label: string) {
  return page.getByRole("navigation", { name: "Secciones de Imeon" }).getByRole("button", { name: new RegExp(`^${label}`) });
}

function asUser(page: Page, name: string) {
  return page.getByRole("combobox", { name: "Usar la demo como" }).selectOption({ label: name });
}

async function fillValidDevice(form: ReturnType<Page["getByRole"]>) {
  await form.getByLabel("IMEI (15 dígitos)").fill(NEW_IMEI);
  await form.getByLabel("Serie").fill("QWERT12345");
  await form.getByLabel("Modelo").fill("iPhone 12");
  await form.getByLabel("Color").fill("Negro");
  await form.getByLabel("Batería (%)").fill("84");
  await form.getByLabel("Precio de venta (COP)").fill("1.590.000");
}

test("el panel muestra stock, valor, ventas del día, garantías por vencer, órdenes abiertas y el aviso de maqueta", async ({ page }) => {
  await openDemo(page);
  await expect(page.getByText("Maqueta ilustrativa con datos ficticios de una tienda de iPhone")).toBeVisible();
  const stat = (label: string) => page.locator("p").filter({ hasText: new RegExp(`^${label}$`) }).locator("xpath=..");
  await expect(stat("Equipos en stock")).toContainText("10");
  await expect(stat("Valor del inventario")).toContainText("A costo");
  await expect(stat("Ventas del día")).toContainText("2.190.000");
  await expect(stat("Garantías por vencer")).toContainText("3");
  await expect(stat("Órdenes de servicio abiertas")).toContainText("2");
  await expect(page.getByRole("region", { name: "Garantías por vencer" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("region", { name: "Créditos con saldo" })).toContainText("Luz Marina Giraldo");
  await expect(page.getByRole("region", { name: "Stock por sucursal" })).toContainText("El Poblado");
});

test("crea un equipo: valida el IMEI de 15 dígitos, el dígito de control y los duplicados, y deja su historial", async ({ page }) => {
  await openDemo(page, "equipos");
  await page.getByRole("button", { name: "Nuevo equipo" }).first().click();
  const form = page.getByRole("dialog", { name: "Nuevo equipo" });
  await form.getByRole("button", { name: "Guardar equipo" }).click();
  await expect(form.getByRole("alert")).toHaveCount(6);
  await expect(form.getByText("Escribe el IMEI.")).toBeVisible();

  await form.getByLabel("IMEI (15 dígitos)").fill("49015420323751");
  await form.getByRole("button", { name: "Guardar equipo" }).click();
  await expect(form.getByText("debe tener 15 dígitos y este tiene 14")).toBeVisible();

  await form.getByLabel("IMEI (15 dígitos)").fill("490154203237519");
  await form.getByRole("button", { name: "Guardar equipo" }).click();
  await expect(form.getByText("El IMEI no es válido")).toBeVisible();

  // Un IMEI que ya existe se bloquea, también escrito con espacios.
  await form.getByLabel("IMEI (15 dígitos)").fill("3541 7712 0483 167");
  await form.getByRole("button", { name: "Guardar equipo" }).click();
  await expect(form.getByText("Ese IMEI ya está registrado")).toBeVisible();
  await expect(form.getByText("No se permiten duplicados")).toBeVisible();

  await fillValidDevice(form);
  await form.getByRole("button", { name: "Guardar equipo" }).click();
  await expect(toast(page)).toHaveText("Equipo EQ-0017 guardado");
  const detail = page.getByRole("region", { name: `Equipo ${NEW_IMEI}` });
  await expect(detail).toContainText("iPhone 12 128 GB");
  await expect(detail).toContainText("En stock");
  await expect(detail.getByRole("list", { name: "Historial de movimientos" })).toContainText("Entra al inventario en El Poblado");
  await expect(detail.getByText("El historial solo crece")).toBeVisible();

  await page.reload();
  await expect(nav(page, "Equipos")).toBeVisible();
  await page.getByRole("button", { name: `Ver equipo ${NEW_IMEI}` }).click();
  await expect(page.getByRole("region", { name: `Equipo ${NEW_IMEI}` })).toBeVisible();
});

test("la verificación de IMEI registra quién y cuándo, y dice que no consulta fuentes oficiales", async ({ page }) => {
  await openDemo(page, "equipos");
  await page.getByRole("button", { name: `Ver equipo ${IMEI_4}` }).click();
  const detail = page.getByRole("region", { name: `Equipo ${IMEI_4}` });
  await expect(detail).toContainText("Todavía nadie ha registrado la verificación");
  await expect(detail).toContainText("No consulta fuentes oficiales ni garantiza que el equipo esté libre de reportes");
  await detail.getByRole("button", { name: "Registrar verificación" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar verificación de IMEI" });
  await expect(dialog).toContainText("Camila Restrepo");
  await expect(dialog).toContainText("No consulta fuentes oficiales");
  await dialog.getByLabel("Nota (opcional)").fill("Coincide con la caja");
  await dialog.getByRole("button", { name: "Registrar verificación" }).click();
  await expect(toast(page)).toHaveText("Verificación registrada");
  await expect(detail).toContainText("Verificado por Camila Restrepo el");
  await expect(detail.getByRole("list", { name: "Historial de movimientos" })).toContainText("sin consulta a fuentes oficiales");
});

test("vende con pago mixto que debe cuadrar, marca el equipo como vendido y crea su garantía", async ({ page }) => {
  await openDemo(page, "venta");
  await page.getByRole("searchbox", { name: "Buscar por IMEI o código" }).fill(IMEI_4);
  await page.getByRole("button", { name: `Agregar ${IMEI_4} al carrito` }).click();
  await expect(page.getByTestId("total")).toContainText("2.290.000");

  const form = page.getByRole("form", { name: "Registrar venta" });
  await form.getByRole("button", { name: "Registrar venta" }).click();
  await expect(form.getByRole("alert")).toContainText("faltan");

  await form.getByLabel("Efectivo", { exact: true }).fill("1.000.000");
  await form.getByLabel("Transferencia", { exact: true }).fill("1.000.000");
  await form.getByRole("button", { name: "Registrar venta" }).click();
  await expect(form.getByRole("alert")).toContainText("deben ser iguales");
  await expect(form.getByRole("alert")).toContainText("faltan");
  await form.getByLabel("Tarjeta", { exact: true }).fill("500.000");
  await form.getByRole("button", { name: "Registrar venta" }).click();
  await expect(form.getByRole("alert")).toContainText("sobran");

  await form.getByLabel("Tarjeta", { exact: true }).fill("290.000");
  await expect(page.getByTestId("pago-estado")).toContainText("Los pagos cuadran");
  await form.getByLabel("Garantía de iPhone 13").selectOption("90");
  await form.getByLabel("Cliente (opcional)").fill("Laura Mejía");
  await form.getByRole("button", { name: "Registrar venta" }).click();
  await expect(toast(page)).toHaveText("Venta V-0007 registrada");
  const done = page.getByRole("region", { name: "Venta registrada" });
  await expect(done).toContainText("Garantía de 90 días");
  await expect(page.getByTestId("total")).toContainText("$ 0");

  // La garantía quedó ligada al IMEI.
  await nav(page, "Garantías").click();
  const row = page.getByRole("row", { name: new RegExp(IMEI_4) });
  await expect(row).toContainText("Laura Mejía");
  await expect(row).toContainText("90 días de garantía");
  await expect(row).toContainText("Vigente");
  await expect(row).toContainText("V-0007");

  // El equipo ya no está en stock y su historial lo cuenta.
  await nav(page, "Equipos").click();
  await page.getByRole("button", { name: `Ver equipo ${IMEI_4}` }).click();
  const detail = page.getByRole("region", { name: `Equipo ${IMEI_4}` });
  await expect(detail).toContainText("Vendido");
  await expect(detail.getByRole("list", { name: "Historial de movimientos" })).toContainText("Vendido en V-0007 a Laura Mejía");
  await expect(detail.getByRole("region", { name: "Garantía" })).toContainText("90 días");

  // La venta suma al panel.
  await nav(page, "Panel").click();
  await expect(page.getByText("2 ventas hoy")).toBeVisible();
});

test("un crédito deja saldo con plazo y los abonos no pasan del saldo", async ({ page }) => {
  await openDemo(page, "ventas");
  await page.getByRole("button", { name: /^Ver venta V-0005/ }).click();
  const detail = page.getByRole("region", { name: "Venta V-0005" });
  await expect(detail).toContainText("Crédito al día");
  await expect(detail.getByText("Saldo", { exact: true }).locator("xpath=..")).toContainText("400.000");
  await detail.getByRole("button", { name: "Registrar abono" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar abono" });
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(dialog.getByText("Escribe el valor del abono.")).toBeVisible();
  await dialog.getByLabel("Valor del abono").fill("400.001");
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(dialog.getByRole("alert")).toContainText("no puede superar el saldo");
  await dialog.getByRole("button", { name: "Poner el saldo completo" }).click();
  await dialog.getByLabel("Medio de pago").selectOption("tarjeta");
  await dialog.getByRole("button", { name: "Guardar abono" }).click();
  await expect(toast(page)).toHaveText("Crédito V-0005 pagado");
  await expect(detail).toContainText("Crédito pagado");
  await expect(detail.getByRole("button", { name: "Registrar abono" })).toHaveCount(0);
});

test("vende a crédito: exige cliente y teléfono, y deja el saldo pendiente", async ({ page }) => {
  await openDemo(page, "venta");
  await page.getByRole("button", { name: `Agregar ${IMEI_1} al carrito` }).click();
  const form = page.getByRole("form", { name: "Registrar venta" });
  await form.getByText("A crédito").click();
  await form.getByLabel("Efectivo", { exact: true }).fill("1.000.000");
  await form.getByRole("button", { name: "Registrar venta" }).click();
  await expect(form.getByText("escribe el nombre del cliente")).toBeVisible();
  await expect(form.getByText("escribe un teléfono de contacto")).toBeVisible();
  await form.getByLabel("Cliente", { exact: true }).fill("Daniela Ruiz");
  await form.getByLabel("Teléfono", { exact: true }).fill("300 555 0188");
  await form.getByRole("button", { name: "Registrar venta" }).click();
  await expect(toast(page)).toHaveText("Venta V-0007 registrada");
  await expect(page.getByRole("region", { name: "Venta registrada" })).toContainText("Quedó a crédito");
  await nav(page, "Panel").click();
  await expect(page.getByRole("region", { name: "Créditos con saldo" })).toContainText("Daniela Ruiz");
});

test("el servicio técnico liga la orden al IMEI y recorre recibido, en reparación, listo y entregado", async ({ page }) => {
  await openDemo(page, "servicio");
  await expect(page.getByText("2 de 2 órdenes")).toBeVisible();
  await expect(page.getByRole("row", { name: /OS-0002/ })).toContainText("Garantía");

  await page.getByRole("button", { name: "Nueva orden" }).first().click();
  const form = page.getByRole("dialog", { name: "Nueva orden de servicio" });
  await form.getByRole("button", { name: "Crear orden" }).click();
  await expect(form.getByRole("alert")).toHaveCount(4);
  await form.getByLabel("Equipo (por IMEI)").selectOption({ label: `${IMEI_13} · iPhone 14 128 GB (Vendido)` });
  await expect(form.getByText("garantía vigente")).toBeVisible();
  await form.getByLabel("Quién lo entrega").fill("Mariana Ospina");
  await form.getByLabel("Teléfono").fill("300 555 0141");
  await form.getByLabel("Qué le pasa al equipo").fill("Se apaga sola");
  await form.getByRole("button", { name: "Crear orden" }).click();
  await expect(toast(page)).toHaveText("Orden OS-0003 creada");
  const detail = page.getByRole("region", { name: "Orden OS-0003" });
  await expect(detail).toContainText("Por garantía");
  await expect(detail).toContainText("Cubierta por la garantía: sin costo");

  for (const step of ["En reparación", "Listo", "Entregado"]) {
    await detail.getByRole("button", { name: `Pasar a ${step}` }).click();
    await expect(toast(page)).toHaveText(`OS-0003: ${step}`);
  }
  await expect(detail.getByRole("button", { name: /^Pasar a/ })).toHaveCount(0);
  await expect(detail.getByRole("list", { name: "Pasos de la orden" }).getByRole("listitem")).toHaveCount(4);

  // El equipo volvió a "Vendido" y su historial cuenta el paso por el taller.
  await nav(page, "Equipos").click();
  await page.getByRole("button", { name: `Ver equipo ${IMEI_13}` }).click();
  const device = page.getByRole("region", { name: `Equipo ${IMEI_13}` });
  await expect(device).toContainText("Vendido");
  await expect(device.getByRole("list", { name: "Historial de movimientos" })).toContainText("OS-0003 entregada");
});

test("la caja hace el arqueo: esperado contra contado, exige explicar la diferencia y bloquea las ventas al cerrar", async ({ page }) => {
  await openDemo(page, "caja");
  await expect(page.getByTestId("expected")).toContainText("1.090.000");
  const form = page.getByRole("form", { name: "Cerrar caja" });
  await form.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(form.getByText("Escribe cuánto efectivo contaste.")).toBeVisible();
  await form.getByLabel("Efectivo contado en el cajón (COP)").fill("1.000.000");
  await expect(page.getByTestId("caja-estado")).toContainText("Faltan");
  await form.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(form.getByRole("alert")).toContainText("explica la diferencia");
  await form.getByLabel("Explica la diferencia").fill("Vuelto mal dado");
  await form.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(toast(page)).toHaveText("Caja cerrada");
  await expect(page.getByText(/Caja cerrada por Camila Restrepo/)).toBeVisible();
  await expect(page.getByRole("table", { name: "Cierres de caja" }).getByRole("row")).toHaveCount(5);

  // Con la caja cerrada no se vende, hasta que el propietario la reabre.
  await nav(page, "Punto de venta").click();
  await expect(page.getByText("La caja de hoy ya está cerrada, así que no se pueden registrar ventas")).toBeVisible();
  await nav(page, "Caja").click();
  await page.getByRole("button", { name: "Reabrir la caja de hoy" }).click();
  await page.getByRole("dialog", { name: "Reabrir la caja de hoy" }).getByRole("button", { name: "Reabrir caja" }).click();
  await expect(toast(page)).toHaveText("Caja reabierta");
  await expect(page.getByRole("form", { name: "Cerrar caja" })).toBeVisible();
});

test("el vendedor no ve costos ni cierra la caja, y los permisos son visibles en Usuarios", async ({ page }) => {
  await openDemo(page, "equipos");
  await expect(page.getByRole("columnheader", { name: "Costo" })).toHaveCount(1);
  await asUser(page, "Andrés (vendedor)");
  await expect(toast(page)).toContainText("Ahora usas la demo como Andrés Londoño (Vendedor)");
  await expect(page.getByRole("columnheader", { name: "Costo" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Importar equipos desde CSV" })).toHaveCount(0);

  await page.getByRole("button", { name: `Ver equipo ${IMEI_4}` }).click();
  const detail = page.getByRole("region", { name: `Equipo ${IMEI_4}` });
  await expect(detail).toContainText("Solo propietario");
  await expect(detail).not.toContainText("Costo de compra");
  await detail.getByRole("button", { name: "Editar" }).click();
  await expect(page.getByRole("dialog", { name: "Editar equipo" }).getByLabel("Precio de venta (COP)")).toBeDisabled();
  await page.keyboard.press("Escape");

  await nav(page, "Caja").click();
  await expect(page.getByText("Solo el propietario cierra la caja.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar caja" })).toHaveCount(0);

  await nav(page, "Usuarios").click();
  const matrix = page.getByRole("table", { name: "Permisos por rol" });
  await expect(matrix.getByRole("row", { name: /Cerrar la caja del día/ })).toContainText("Sí");
  await expect(matrix.getByRole("row", { name: /Cerrar la caja del día/ })).toContainText("No");
  await expect(matrix.getByRole("row", { name: /Ver costos/ })).toContainText("No");
  await expect(page.getByRole("table", { name: "Usuarios" })).toContainText("Valentina Zapata");

  // El historial registra a quien hizo la verificación.
  await nav(page, "Equipos").click();
  await page.getByRole("button", { name: `Ver equipo ${IMEI_4}` }).click();
  await detail.getByRole("button", { name: "Registrar verificación" }).click();
  await page.getByRole("dialog", { name: "Registrar verificación de IMEI" }).getByRole("button", { name: "Registrar verificación" }).click();
  await expect(detail).toContainText("Verificado por Andrés Londoño el");
});

test("filtra los equipos, exporta CSV e importa equipos con errores por fila", async ({ page }) => {
  await openDemo(page, "equipos");
  await expect(page.getByText("16 de 16 equipos")).toBeVisible();
  await page.getByLabel("Estado", { exact: true }).selectOption({ label: "En stock" });
  await expect(page.getByText("10 de 16 equipos")).toBeVisible();
  await page.getByLabel("Condición", { exact: true }).selectOption({ label: "Nuevo" });
  await expect(page.getByText("3 de 16 equipos")).toBeVisible();
  await page.getByLabel("Condición", { exact: true }).selectOption({ label: "Todas" });
  await page.getByLabel("Estado", { exact: true }).selectOption({ label: "Todos" });
  await page.getByRole("searchbox", { name: "Buscar equipos" }).fill(IMEI_4);
  await expect(page.getByText("1 de 16 equipos")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar equipos" }).fill("zzz");
  await expect(page.getByText("Ningún equipo coincide con los filtros.")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar equipos" }).fill("");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar equipos a CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^imeon-equipos-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = fs.readFileSync((await file.path()) as string, "utf8");
  expect(csv).toContain("IMEI;Serie;Código;Modelo;Almacenamiento;Color;Condición;Batería (%);Costo (COP);Precio (COP);Estado;Sucursal");
  expect(csv).toContain(`${IMEI_4};`);

  await page.getByRole("button", { name: "Importar equipos desde CSV" }).click();
  const dialog = page.getByRole("dialog", { name: "Importar equipos" });
  const rows = [
    "IMEI;Serie;Modelo;Almacenamiento;Color;Condición;Batería (%);Costo (COP);Precio (COP);Sucursal",
    `${NEW_IMEI};QWERT12345;iPhone 12;128;Negro;Usado;84;1.200.000;1.590.000;Laureles`,
    `${IMEI_4};QWERT12346;iPhone 12;128;Negro;Usado;84;1.200.000;1.590.000;Laureles`,
    "490154203237519;QWERT12347;iPhone 12;128;Negro;Usado;84;1.200.000;1.590.000;Laureles",
  ];
  await dialog.locator('input[type="file"]').setInputFiles({ name: "equipos.csv", mimeType: "text/csv", buffer: Buffer.from(rows.join("\n"), "utf8") });
  await expect(dialog.getByText("1 listas para importar")).toBeVisible();
  await expect(dialog.getByText("2 con errores")).toBeVisible();
  await expect(dialog.getByText(/ya está registrado/)).toBeVisible();
  await dialog.getByRole("button", { name: "Importar 1 equipos" }).click();
  await expect(toast(page)).toHaveText("1 equipo importado");
  await expect(page.getByText("17 de 17 equipos")).toBeVisible();
});

test("la búsqueda global encuentra equipos por IMEI", async ({ page, isMobile }) => {
  await openDemo(page);
  if (isMobile) await page.getByRole("button", { name: "Buscar en todo" }).click();
  const dialog = page.getByRole("dialog", { name: "Buscar en la demo" });
  // Con el servidor de desarrollo frío, el atajo puede pulsarse antes de que la demo lo registre: se reintenta.
  if (!isMobile) await expect(async () => { await page.keyboard.press("Control+k"); await expect(dialog).toBeVisible({ timeout: 1000 }); }).toPass();
  await dialog.getByRole("combobox").fill(IMEI_5);
  await dialog.getByRole("option").first().click();
  await expect(page.getByRole("region", { name: `Equipo ${IMEI_5}` })).toBeVisible();
});

test("empezar vacío deja la demo sin registros, coherente, y permite cargar el primer equipo", async ({ page }) => {
  await openDemo(page, "equipos");
  await page.getByRole("button", { name: "Tus datos" }).click();
  await page.getByRole("button", { name: "Empezar vacío" }).click();
  await page.getByRole("dialog", { name: "Empezar vacío" }).getByRole("button", { name: "Empezar vacío" }).click();
  await expect(nav(page, "Equipos")).toBeVisible();
  await expect(page.getByText("Todavía no hay equipos.")).toBeVisible();

  await nav(page, "Panel").click();
  await expect(page.getByText("Todavía no hay equipos.")).toBeVisible();
  await nav(page, "Ventas").click();
  await expect(page.getByText("Todavía no hay ventas.")).toBeVisible();
  await nav(page, "Garantías").click();
  await expect(page.getByText("Todavía no hay garantías.")).toBeVisible();
  await nav(page, "Servicio técnico").click();
  await expect(page.getByText("Todavía no hay órdenes de servicio.")).toBeVisible();
  await nav(page, "Punto de venta").click();
  await expect(page.getByText("No hay equipos en stock. Registra uno en Equipos.")).toBeVisible();
  await nav(page, "Caja").click();
  await expect(page.getByTestId("expected")).toContainText("200.000");
  await nav(page, "Usuarios").click();
  await expect(page.getByRole("table", { name: "Usuarios" })).toContainText("Camila Restrepo");

  await nav(page, "Equipos").click();
  await page.getByRole("button", { name: "Nuevo equipo" }).first().click();
  const form = page.getByRole("dialog", { name: "Nuevo equipo" });
  await fillValidDevice(form);
  await form.getByRole("button", { name: "Guardar equipo" }).click();
  await expect(toast(page)).toHaveText("Equipo EQ-0001 guardado");

  await page.reload();
  await nav(page, "Equipos").click();
  await expect(page.getByText("1 de 1 equipos")).toBeVisible();
});

test("reiniciar los datos vuelve a la semilla", async ({ page }) => {
  await openDemo(page, "servicio");
  await page.getByRole("button", { name: "Pasar OS-0002 a En reparación" }).click();
  await expect(toast(page)).toHaveText("OS-0002: En reparación");
  await page.getByRole("button", { name: "Tus datos" }).click();
  await page.getByRole("button", { name: "Volver a los datos de ejemplo" }).click();
  await page.getByRole("dialog", { name: "Volver a los datos de ejemplo" }).getByRole("button", { name: "Usar datos de ejemplo" }).click();
  await expect(nav(page, "Servicio técnico")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pasar OS-0002 a En reparación" })).toBeVisible();
});

test("ninguna pantalla se desborda en horizontal y los controles táctiles son tocables", async ({ page, isMobile }) => {
  for (const vista of ["panel", "equipos", "venta", "ventas", "garantias", "servicio", "caja", "usuarios"]) {
    await openDemo(page, vista);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `desborde en ${vista}`).toBeLessThanOrEqual(0);
  }
  if (isMobile) {
    await openDemo(page, "equipos");
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main button, main select, main input:not([type=file]):not([type=radio])")]
        .filter((el) => el.offsetParent !== null)
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height < 24 || r.width < 24).length,
    );
    expect(small).toBe(0);
  }
});
