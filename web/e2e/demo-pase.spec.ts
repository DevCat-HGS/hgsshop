import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// El recorrido de la primera visita no es lo que se prueba aquí (fixtures.ts solo conoce las otras demos).
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => window.localStorage.setItem("hgs-demo-ui:tour:pase", "1"));
});

/** Fecha de hoy más `n` días, como la muestra la demo en los comprobantes y tarjetas ("7 de diciembre de 2026"). */
function inDays(n: number) {
  const now = new Date();
  const ms = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + n);
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(ms);
}

async function openDemo(page: Page, vista?: string) {
  await page.goto(`/demos/pase${vista ? `?vista=${vista}` : ""}`);
  await expect(page.getByRole("navigation", { name: "Secciones de Pase" })).toBeVisible();
}

/** El aviso breve de la demo (el cargador inicial de la página también es un role=status). */
function toast(page: Page) {
  return page.locator('[role="status"]:not(#boot-loader)');
}

function nav(page: Page, label: string) {
  return page.getByRole("navigation", { name: "Secciones de Pase" }).getByRole("button", { name: new RegExp(`^${label}`) });
}

async function openMember(page: Page, name: string) {
  await openDemo(page, "socios");
  await page.getByRole("button", { name: `Abrir ficha de ${name}` }).click();
  return page.getByRole("region", { name: `Ficha de ${name}` });
}

async function pay(page: Page, member: string) {
  const dialog = page.getByRole("dialog", { name: "Registrar pago" });
  await dialog.getByLabel("Socio").selectOption({ label: member });
  await dialog.getByRole("button", { name: "Registrar pago" }).click();
}

test("alta de socio: el documento no se puede repetir, el primer pago deja la membresía vigente y todo sobrevive a la recarga", async ({ page }) => {
  await openDemo(page, "socios");
  await page.getByRole("button", { name: "Nuevo socio" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo socio" });
  await dialog.getByLabel("Nombre completo").fill("Valeria Prueba");
  await dialog.getByLabel("Documento").fill("1.020.304.051");
  await dialog.getByLabel("Correo").fill("no-es-un-correo");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByText("Ese documento ya pertenece a Laura Gómez Pardo (S-001).")).toBeVisible();
  await expect(dialog.getByText("El correo no parece válido")).toBeVisible();
  await expect(dialog.getByLabel("Documento")).toBeFocused();

  await dialog.getByLabel("Documento").fill("99887766");
  await dialog.getByLabel("Correo").fill("valeria@ejemplo.com");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(toast(page)).toHaveText("Socio creado y primer pago registrado");

  const card = page.getByRole("region", { name: "Ficha de Valeria Prueba" });
  await expect(card).toBeVisible();
  await expect(card.getByText(inDays(30), { exact: true })).toBeVisible();
  await expect(card.getByRole("table", { name: "Pagos del socio" }).getByRole("row")).toHaveCount(2);

  await page.reload();
  await page.getByRole("searchbox", { name: "Buscar socios" }).fill("valeria");
  await expect(page.getByRole("list", { name: "Socios" }).getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "Abrir ficha de Valeria Prueba" }).click();
  await expect(page.getByRole("region", { name: "Ficha de Valeria Prueba" })).toContainText("99887766");
});

test("filtros de la lista de socios por estado", async ({ page }) => {
  await openDemo(page, "socios");
  const list = page.getByRole("list", { name: "Socios" });
  await page.getByRole("button", { name: /^Congelados/ }).click();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list).toContainText("Paula Jaramillo");
  await page.getByRole("button", { name: /^Vencidos/ }).click();
  await expect(list).toContainText("Daniel Arango");
  await expect(list).not.toContainText("Paula Jaramillo");
  await page.getByRole("button", { name: /^Por vencer/ }).click();
  await expect(list).toContainText("Isabela Moreno");
});

test("un pago renueva desde el vencimiento actual, o desde hoy si ya venció, y deja un comprobante", async ({ page }) => {
  await openDemo(page, "pagos");
  // Mariana vence en 5 días: la renovación se suma a su vencimiento (5 + 30).
  await page.getByRole("button", { name: "Registrar pago" }).first().click();
  await pay(page, "Mariana Castaño (S-007)");
  await expect(toast(page)).toContainText("Pago registrado: P-");
  const receipt = page.getByRole("dialog", { name: "Comprobante de pago" });
  await expect(receipt.getByRole("article")).toContainText("Mariana Castaño");
  await expect(receipt.getByRole("article")).toContainText(inDays(35));
  await expect(receipt.getByRole("button", { name: "Imprimir comprobante" })).toBeVisible();
  await receipt.getByRole("button", { name: "Cerrar" }).click();

  // Daniel venció hace 3 días: cuenta desde hoy (30).
  await page.getByRole("button", { name: "Registrar pago" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Registrar pago" });
  await dialog.getByLabel("Socio").selectOption({ label: "Daniel Arango (S-011)" });
  await expect(dialog).toContainText("Cuenta desde hoy");
  await dialog.getByLabel("Medio de pago").selectOption("transfer");
  await dialog.getByRole("button", { name: "Registrar pago" }).click();
  await expect(page.getByRole("dialog", { name: "Comprobante de pago" }).getByRole("article")).toContainText(inDays(30));
  await expect(page.getByRole("dialog", { name: "Comprobante de pago" }).getByRole("article")).toContainText("Transferencia");
  await page.getByRole("dialog", { name: "Comprobante de pago" }).getByRole("button", { name: "Cerrar" }).click();

  const table = page.getByRole("table", { name: "Pagos" });
  await expect(table.getByRole("row", { name: /Daniel Arango/ }).first()).toContainText("Transferencia");
  await page.getByRole("searchbox", { name: "Buscar pagos" }).fill("daniel");
  await expect(table.getByRole("row", { name: /Daniel Arango/ }).first()).toBeVisible();
  await expect(table.getByRole("row", { name: /Mariana/ })).toHaveCount(0);
});

test("el carné del socio muestra su QR y el código sirve en el mostrador", async ({ page }) => {
  const card = await openMember(page, "Paula Jaramillo");
  await card.getByRole("button", { name: "Carné con QR" }).click();
  const dialog = page.getByRole("dialog", { name: "Carné de socio" });
  const carnet = dialog.getByRole("article", { name: "Carné de Paula Jaramillo" });
  await expect(carnet).toBeVisible();
  const code = (await carnet.locator("p.tabular-nums").innerText()).trim();
  expect(code).toMatch(/^S-[0-9]{3}$/);
  await expect(carnet.getByRole("img", { name: `Código QR de ${code}` }).locator("svg path")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "Imprimir carné" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cerrar" }).click();

  await nav(page, "Asistencia").click();
  const input = page.getByLabel("Documento o código del socio");
  await input.fill(code);
  await input.press("Enter");
  await expect(page.getByRole("region", { name: "Resultado de la entrada" })).toContainText("Paula");
});

test("el comprobante se puede imprimir: al imprimir solo queda el comprobante", async ({ page }) => {
  await openDemo(page, "pagos");
  await page.getByRole("button", { name: /^Ver comprobante P-/ }).first().click();
  const receipt = page.getByRole("dialog", { name: "Comprobante de pago" });
  await expect(receipt.getByRole("article")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(receipt.getByRole("button", { name: "Imprimir comprobante" })).toBeHidden();
  await expect(receipt.getByRole("article")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Secciones de Pase" })).toBeHidden();
});

test("mostrador: deja entrar, avisa si está vencida, sin entradas, congelada o ya entró, y descuenta entradas", async ({ page }) => {
  await openDemo(page, "asistencia");
  const input = page.getByLabel("Documento o código del socio");
  const result = page.getByRole("region", { name: "Resultado de la entrada" });
  const submit = async (text: string) => {
    await input.fill(text);
    await input.press("Enter");
  };

  await submit("1017220934");
  await expect(result).toContainText("Puede entrar, Sebastián");
  await expect(page.getByRole("list", { name: "Entradas del día" })).toContainText("Sebastián Vargas");
  await expect(toast(page)).toHaveText("Entrada registrada: Sebastián Vargas");

  await submit("S-006");
  await expect(result).toContainText("Ya entró hoy");

  await submit("S-011");
  await expect(result).toContainText("No puede entrar");
  await expect(result).toContainText("Su membresía está vencida.");
  await expect(result.getByRole("button", { name: "Registrar pago" })).toBeVisible();

  await submit("S-018");
  await expect(result).toContainText("Se le acabaron las entradas del pase.");

  await submit("S-014");
  await expect(result).toContainText("congelada");

  await submit("S-016");
  await expect(result).toContainText("Puede entrar, Juliana");
  await expect(result).toContainText("quedan 6 entradas");
  await submit("S-016");
  await expect(result).toContainText("Ya entró hoy");

  await submit("0000");
  await expect(result).toContainText('No encontramos a nadie con "0000"');

  // Pagar desde el aviso del mostrador renueva y deja entrar después.
  await submit("S-011");
  await result.getByRole("button", { name: "Registrar pago" }).click();
  await page.getByRole("dialog", { name: "Registrar pago" }).getByRole("button", { name: "Registrar pago" }).click();
  await page.getByRole("dialog", { name: "Comprobante de pago" }).getByRole("button", { name: "Cerrar" }).click();
  await submit("S-011");
  await expect(result).toContainText("Puede entrar, Daniel");

  // Asistencia por socio, en su ficha.
  await result.getByRole("button", { name: "Ver ficha" }).click();
  // Daniel tenía entradas de otras semanas: la más reciente es la de hoy.
  const now = new Date();
  const today = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" }).format(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  await expect(page.getByRole("list", { name: "Últimas entradas" }).getByRole("listitem").first()).toContainText(today);
});

test("congelar y reactivar: los días congelados se suman al vencimiento", async ({ page }) => {
  // Paula está congelada desde hace 4 días y vence en 40: al reactivar, vence en 44.
  let card = await openMember(page, "Paula Jaramillo");
  await expect(card).toContainText("Congelada desde");
  await expect(card.getByRole("button", { name: "Registrar pago" })).toBeDisabled();
  await card.getByRole("button", { name: "Reactivar membresía" }).click();
  await expect(toast(page)).toHaveText("Membresía reactivada: se sumaron 4 días");
  await expect(card.getByText(inDays(44), { exact: true })).toBeVisible();

  // Congelar y reactivar el mismo día no cambia el vencimiento.
  card = await openMember(page, "Camila Torres");
  await card.getByRole("button", { name: "Congelar" }).click();
  await expect(toast(page)).toHaveText("Membresía congelada");
  await expect(card.getByRole("button", { name: "Congelar" })).toBeHidden();
  await expect(card.getByText("Congelada").first()).toBeVisible();
  await card.getByRole("button", { name: "Reactivar membresía" }).click();
  await expect(card.getByText(inDays(21), { exact: true })).toBeVisible();

  // Una membresía vencida no se congela.
  card = await openMember(page, "Daniel Arango");
  await expect(card.getByRole("button", { name: "Congelar" })).toBeDisabled();
});

test("editar y dar de baja a un socio", async ({ page }) => {
  const card = await openMember(page, "Felipe Ospina");
  await card.getByRole("button", { name: "Editar datos" }).click();
  const dialog = page.getByRole("dialog", { name: "Editar socio" });
  await dialog.getByLabel("Documento").fill("1020304051");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByText("Ese documento ya pertenece a Laura Gómez Pardo")).toBeVisible();
  await dialog.getByLabel("Documento").fill("98765433");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(toast(page)).toHaveText("Socio actualizado");
  await expect(card).toContainText("98765433");

  await card.getByRole("button", { name: "Dar de baja" }).click();
  await page.getByRole("dialog", { name: "Dar de baja" }).getByRole("button", { name: "Dar de baja" }).click();
  await expect(toast(page)).toHaveText("Socio dado de baja");
  await expect(card.getByRole("button", { name: "Reactivar socio" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Registrar pago" })).toBeHidden();
});

test("planes: valida, crea, edita y elimina", async ({ page }) => {
  await openDemo(page, "planes");
  await page.getByRole("button", { name: "Nuevo plan" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo plan" });
  await dialog.getByLabel("Nombre").fill("Semestral");
  await dialog.getByLabel("Duración (días)").fill("180");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByText("El precio debe ser un entero en pesos")).toBeVisible();
  await dialog.getByLabel("Precio (COP)").fill("450000");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(toast(page)).toHaveText("Plan creado");

  const table = page.getByRole("table", { name: "Planes" });
  const row = table.getByRole("row", { name: /Semestral/ });
  await expect(row).toContainText("$ 450.000");

  // Pase por clases con N entradas.
  await page.getByRole("button", { name: "Nuevo plan" }).click();
  const clases = page.getByRole("dialog", { name: "Nuevo plan" });
  await clases.getByLabel("Nombre").fill("Pase de 5 clases");
  await clases.getByLabel("Tipo").selectOption("classes");
  await clases.getByLabel("Entradas").fill("0");
  await clases.getByLabel("Precio (COP)").fill("70000");
  await clases.getByRole("button", { name: "Guardar" }).click();
  await expect(clases.getByText("Las entradas van de 1 a 200.")).toBeVisible();
  await clases.getByLabel("Entradas").fill("5");
  await clases.getByRole("button", { name: "Guardar" }).click();
  await expect(table.getByRole("row", { name: /Pase de 5 clases/ })).toContainText("5 entradas");

  await row.getByRole("button", { name: 'Editar "Semestral"' }).click();
  const edit = page.getByRole("dialog", { name: "Editar plan" });
  await edit.getByLabel("Precio (COP)").fill("480000");
  await edit.getByRole("button", { name: "Guardar" }).click();
  await expect(row).toContainText("$ 480.000");

  await page.reload();
  await expect(page.getByRole("table", { name: "Planes" }).getByRole("row", { name: /Semestral/ })).toContainText("$ 480.000");
  await page.getByRole("table", { name: "Planes" }).getByRole("row", { name: /Semestral/ }).getByRole("button", { name: 'Eliminar "Semestral"' }).click();
  await page.getByRole("dialog", { name: "Eliminar plan" }).getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByRole("table", { name: "Planes" }).getByRole("row", { name: /Semestral/ })).toHaveCount(0);
});

test("avisos: la bandeja es simulada, con plantilla editable y vista previa", async ({ page }) => {
  await openDemo(page, "avisos");
  await expect(page.getByRole("note").filter({ hasText: "Simulación" })).toContainText("no se envía ningún mensaje real");
  const table = page.getByRole("table", { name: "Bandeja de avisos" });
  const row = table.getByRole("row", { name: /Isabela Moreno/ });
  await expect(row).toContainText("Por enviar (simulado)");
  await expect(table.getByRole("row", { name: /Paula Jaramillo/ })).toHaveCount(0);

  await row.getByRole("button", { name: "Ver mensaje para Isabela Moreno" }).click();
  const preview = page.getByRole("dialog", { name: "Vista previa del aviso" });
  await expect(preview).toContainText("Hola Isabela");
  await expect(preview).toContainText("Club Cumbre");
  await expect(preview).toContainText("Mensaje simulado");
  await preview.getByRole("button", { name: "Cerrar" }).click();

  await row.getByRole("button", { name: "Simular envío a Isabela Moreno" }).click();
  await expect(toast(page)).toContainText("marcado como enviado (simulado)");
  await expect(row).toContainText("Enviado (simulado)");

  const settings = page.getByRole("form", { name: "Configuración de avisos" });
  await settings.getByLabel("Plantilla del mensaje").fill("Hola {nombre}, {cosa}");
  await settings.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(settings.getByRole("alert")).toContainText("La variable {cosa} no existe");
  await settings.getByLabel("Plantilla del mensaje").fill("{nombre}: tu {plan} vence el {vence}.");
  await settings.getByLabel("Avisar con anticipación de").selectOption("3");
  await settings.getByRole("button", { name: "Guardar configuración" }).click();
  await expect(toast(page)).toHaveText("Configuración de avisos guardada");
  await page.reload();
  await expect(page.getByRole("form", { name: "Configuración de avisos" }).getByLabel("Plantilla del mensaje")).toHaveValue("{nombre}: tu {plan} vence el {vence}.");
});

test("reportes: cifras, gráficas y exportación a CSV", async ({ page }) => {
  await openDemo(page, "reportes");
  await expect(page.getByRole("list", { name: "Ingresos por mes" }).getByRole("listitem")).toHaveCount(6);
  await expect(page.getByRole("list", { name: "Asistencia por día de la semana" }).getByRole("listitem")).toHaveCount(7);
  await expect(page.getByText("Retención, 30 días")).toBeVisible();

  const [socios] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar socios" }).click()]);
  expect(socios.suggestedFilename()).toMatch(/^socios-pase-\d{4}-\d{2}-\d{2}\.csv$/);
  const fs = await import("node:fs");
  const csv = fs.readFileSync((await socios.path())!, "utf8");
  expect(csv.split("\r\n")[0]).toContain("Código;Nombre;Documento");
  expect(csv).toContain("Laura Gómez Pardo");

  const [pagos] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar pagos" }).click()]);
  expect(pagos.suggestedFilename()).toMatch(/^pagos-pase-/);
  const [asistencia] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar asistencia" }).click()]);
  expect(asistencia.suggestedFilename()).toMatch(/^asistencia-pase-/);
});

test("importa socios desde CSV: valida documentos repetidos y planes que no existen", async ({ page }) => {
  await openDemo(page, "socios");
  await page.getByRole("button", { name: "Importar" }).click();
  const dialog = page.getByRole("dialog", { name: "Importar socios" });
  const csv = [
    "Nombre;Documento;Teléfono;Correo;Plan;Vencimiento",
    "Lucía Arango;1000111222;300 111 2233;lucia@ejemplo.com;Mensual;2027-01-15",
    "Pedro Importado;1000333444;;;Pase de 10 clases;15/02/2027",
    "Repetida Laura;1.020.304.051;;;Mensual;",
    "Plan Raro;1000555666;;;Quincenal;",
    "Sin Fecha Buena;1000777888;;;Mensual;31/02/2027",
  ].join("\n");
  await dialog.locator('input[type="file"]').setInputFiles({ name: "socios.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") });
  await expect(dialog).toContainText("2 listas para importar");
  await expect(dialog).toContainText("3 con errores");
  await expect(dialog).toContainText("ya pertenece a Laura Gómez Pardo");
  await expect(dialog).toContainText('el plan "Quincenal" no existe');
  await dialog.getByRole("button", { name: "Importar 2 socios" }).click();
  await expect(toast(page)).toHaveText("2 socios importados");

  await page.getByRole("searchbox", { name: "Buscar socios" }).fill("1000333444");
  await page.getByRole("button", { name: "Abrir ficha de Pedro Importado" }).click();
  const card = page.getByRole("region", { name: "Ficha de Pedro Importado" });
  await expect(card).toContainText("15 de febrero de 2027");
  await expect(card).toContainText("10 entradas");
});

test("panel: cifras del club y atajo para renovar", async ({ page }) => {
  await openDemo(page);
  await expect(page.getByText("Socios activos")).toBeVisible();
  for (const label of ["Vencen esta semana", "Vencidos", "Entradas de hoy", "Ingresos del mes", "Altas y bajas del mes"]) {
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  }
  const week = page.getByRole("region", { name: "Por vencer esta semana" });
  await expect(week).toContainText("Isabela Moreno");
  await week.getByRole("button", { name: "Renovar a Isabela Moreno" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar pago" });
  await expect(dialog.getByLabel("Socio")).toHaveValue(/.+/);
  await dialog.getByRole("button", { name: "Registrar pago" }).click();
  await page.getByRole("dialog", { name: "Comprobante de pago" }).getByRole("button", { name: "Cerrar" }).click();
  await expect(week).not.toContainText("Isabela Moreno");
});

test("búsqueda global: abre la ficha de un socio", async ({ page }) => {
  await openDemo(page);
  const palette = page.getByRole("dialog", { name: "Buscar en la demo" });
  if (test.info().project.name.includes("mobile")) await page.getByRole("button", { name: "Buscar en todo" }).click();
  else await page.keyboard.press("Control+k");
  await palette.getByRole("combobox", { name: "Buscar registros o pantallas" }).fill("1037999210");
  await expect(palette.getByRole("option").first()).toContainText("Camila Torres");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Ficha de Camila Torres" })).toBeVisible();
  await expect(page).toHaveURL(/vista=socios/);
});

test("empezar vacío: sin socios ni pagos, con los planes, y se mantiene al recargar", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("button", { name: "Tus datos" }).click();
  await page.getByRole("dialog", { name: "Tus datos en esta demo" }).getByRole("button", { name: "Empezar vacío" }).click();
  await page.getByRole("dialog", { name: "Empezar vacío" }).getByRole("button", { name: "Empezar vacío" }).click();
  await expect(page.getByText("El club está vacío")).toBeVisible();
  // Regresión: la asistencia de ejemplo se quedaba guardada (Chrome reordena las claves al borrar por índice).
  await expect(page.getByText("Entradas de hoy", { exact: true }).locator("xpath=following-sibling::p[1]")).toHaveText("0");
  await nav(page, "Asistencia").click();
  await expect(page.getByText("Socio eliminado")).toHaveCount(0);
  await nav(page, "Socios").click();
  await expect(page.getByText("Todavía no hay socios")).toBeVisible();
  await nav(page, "Planes").click();
  await expect(page.getByRole("table", { name: "Planes" }).getByRole("row")).toHaveCount(5);

  // Un socio nuevo funciona desde cero.
  await nav(page, "Socios").click();
  await page.getByRole("button", { name: "Nuevo socio" }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo socio" });
  await dialog.getByLabel("Nombre completo").fill("Primer Socio");
  await dialog.getByLabel("Documento").fill("12345678");
  await dialog.getByLabel("Registrar el primer pago ahora").uncheck();
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("region", { name: "Ficha de Primer Socio" })).toContainText("Vencido");

  await page.reload();
  await nav(page, "Pagos").click();
  await expect(page.getByText("Todavía no hay pagos")).toBeVisible();
});

test("recorrido: la primera visita abre el recorrido de Pase", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/demos/pase");
  const tour = page.getByRole("dialog", { name: "Bienvenido a Pase" });
  await expect(tour).toBeVisible();
  await tour.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("dialog", { name: "Recibe a un socio" })).toBeVisible();
  await context.close();
});
