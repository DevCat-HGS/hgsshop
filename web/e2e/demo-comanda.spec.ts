import fs from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// El recorrido de la primera visita tiene su propia prueba; aquí se parte como alguien que ya lo vio.
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => window.localStorage.setItem("hgs-demo-ui:tour:comanda", "1"));
});

async function openDemo(page: Page, vista?: string) {
  await page.goto(`/demos/comanda${vista ? `?vista=${vista}` : ""}`);
  await expect(page.getByRole("navigation", { name: "Secciones de Comanda" })).toBeVisible();
}

function nav(page: Page, label: string) {
  return page.getByRole("navigation", { name: "Secciones de Comanda" }).getByRole("button", { name: new RegExp(`^${label}`) });
}

/** Abre una mesa libre con `guests` personas y deja a la vista su pedido. */
async function openTable(page: Page, name: string, guests: string) {
  await page.getByRole("button", { name: new RegExp(`^${name}, libre`) }).click();
  const dialog = page.getByRole("dialog", { name: `Abrir ${name}` });
  await dialog.getByLabel("¿Cuántas personas?").fill(guests);
  await dialog.getByRole("button", { name: "Abrir mesa" }).click();
  await expect(page.getByRole("status")).toHaveText(`${name} abierta`);
  return page.getByRole("region", { name: `Pedido de ${name}` });
}

async function addDishes(page: Page, tableName: string, dishes: RegExp[]) {
  await page.getByRole("button", { name: "Agregar platos" }).click();
  const picker = page.getByRole("dialog", { name: `Agregar platos a ${tableName}` });
  for (const dish of dishes) await picker.getByRole("button", { name: dish }).click();
  await picker.getByRole("button", { name: "Listo" }).click();
  await expect(picker).toBeHidden();
}

test("abre una mesa, toma el pedido con notas, lo envía a cocina y la cocina lo lleva hasta entregado", async ({ page }) => {
  await openDemo(page);

  // Validación al abrir: no caben más personas que lugares.
  await page.getByRole("button", { name: /^Mesa 3, libre/ }).click();
  const dialog = page.getByRole("dialog", { name: "Abrir Mesa 3" });
  await dialog.getByLabel("¿Cuántas personas?").fill("5");
  await dialog.getByRole("button", { name: "Abrir mesa" }).click();
  await expect(dialog.getByRole("alert")).toContainText("2 lugares");
  await dialog.getByLabel("¿Cuántas personas?").fill("2");
  await dialog.getByRole("button", { name: "Abrir mesa" }).click();
  await expect(page.getByRole("status")).toHaveText("Mesa 3 abierta");

  const order = page.getByRole("region", { name: "Pedido de Mesa 3" });
  await expect(order.getByRole("button", { name: "Enviar a cocina" })).toBeDisabled();
  await addDishes(page, "Mesa 3", [/^Bandeja paisa/, /^Limonada de coco/, /^Limonada de coco/]);

  await order.getByLabel("Nota para Bandeja paisa").fill("sin cebolla");
  await order.getByText("Alérgenos").first().click();
  await order.getByRole("group", { name: "Alérgenos de Bandeja paisa" }).getByRole("button", { name: "Gluten" }).click();
  await order.getByRole("button", { name: "Agregar una unidad de Bandeja paisa" }).click();
  await order.getByRole("button", { name: "Quitar una unidad de Bandeja paisa" }).click();

  await order.getByRole("button", { name: /^Enviar a cocina \(3\)/ }).click();
  await expect(page.getByRole("status")).toHaveText("Comanda enviada a cocina");
  await expect(order.getByText("1 × Bandeja paisa")).toBeVisible();
  await expect(order.getByText("Nueva").first()).toBeVisible();

  // Cocina: la comanda llega con su nota y su alérgeno, y avanza con un toque.
  await nav(page, "Cocina").click();
  const ticket = (column: string) => page.getByRole("region", { name: column }).getByRole("article", { name: /Mesa 3/ });
  await expect(ticket("Nuevas")).toContainText("Nota: sin cebolla");
  await expect(ticket("Nuevas")).toContainText("Alergia: Gluten");
  await expect(ticket("Nuevas").locator("time")).toHaveText(/^\d\d:\d\d$/);
  await ticket("Nuevas").getByRole("button", { name: /Empezar a preparar/ }).click();
  await ticket("Preparando").getByRole("button", { name: /Marcar lista/ }).click();
  await ticket("Listas").getByRole("button", { name: /Entregada en mesa/ }).click();
  await expect(ticket("Entregadas")).toBeVisible();
  await expect(ticket("Entregadas").getByRole("button")).toHaveCount(0);
});

test("la cocina avisa de una comanda demorada y deja lanzar un tiempo en espera", async ({ page }) => {
  await openDemo(page, "cocina");
  await expect(page.getByRole("status").filter({ hasText: "demorada" })).toContainText("Atiéndelas primero");
  const late = page.getByRole("region", { name: "Preparando" }).getByRole("article", { name: /Mesa 2/ });
  await expect(late.getByText("Demorada")).toBeVisible();

  const waiting = page.getByRole("region", { name: "Tiempos en espera" });
  await waiting.getByRole("button", { name: /Lanzar a cocina Mesa 2/ }).click();
  await expect(page.getByRole("region", { name: "Nuevas" }).getByRole("article", { name: /Mesa 2/ })).toBeVisible();
  await expect(waiting).toBeHidden();
});

test("un plato agotado no se puede pedir y el cambio se refleja en el pedido y en la carta", async ({ page }) => {
  await openDemo(page);
  await openTable(page, "Mesa 6", "3");
  await page.getByRole("button", { name: "Agregar platos" }).click();
  const picker = page.getByRole("dialog", { name: "Agregar platos a Mesa 6" });
  // Agotado desde el inicio: se ve, pero no se puede tocar.
  await expect(picker.getByRole("button", { name: /Ajiaco santafereño.*agotado/ })).toBeDisabled();
  await picker.getByRole("button", { name: /^Limonada de coco/ }).click();
  await picker.getByLabel("Buscar plato").fill("brownie");
  await expect(picker.getByRole("button", { name: /^Limonada/ })).toHaveCount(0);
  await expect(picker.getByRole("button", { name: /^Brownie con helado/ })).toBeEnabled();
  await picker.getByRole("button", { name: "Listo" }).click();

  // Se agota en la carta mientras el pedido sigue sin enviar: no sale a cocina.
  await nav(page, "Carta").click();
  await page.getByRole("button", { name: "Marcar agotado: Limonada de coco" }).click();
  await expect(page.getByRole("status")).toHaveText("Limonada de coco: agotado");
  await nav(page, "Mesas").click();
  await page.getByRole("region", { name: "Pedido de Mesa 6" }).getByRole("button", { name: /^Enviar a cocina/ }).click();
  await expect(page.getByRole("alert")).toContainText("Limonada de coco");
  await expect(page.getByRole("alert")).toContainText("agotado");

  await page.getByRole("button", { name: "Agregar platos" }).click();
  await expect(page.getByRole("dialog", { name: "Agregar platos a Mesa 6" }).getByRole("button", { name: /^Limonada de coco.*agotado/ })).toBeDisabled();
});

test("la carta valida el plato nuevo y lo ofrece al pedir", async ({ page }) => {
  await openDemo(page, "carta");
  await page.getByRole("button", { name: "Nuevo plato" }).click();
  const form = page.getByRole("dialog", { name: "Nuevo plato" });
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(form.getByRole("alert").first()).toContainText("nombre");
  await form.getByLabel("Nombre").fill("Bandeja paisa");
  await form.getByLabel("Precio (COP)").fill("20");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(form.getByRole("alert").first()).toContainText("Ya hay un plato");
  await expect(form.getByRole("alert").nth(1)).toContainText("mínimo");
  await form.getByLabel("Nombre").fill("Mazorca desgranada");
  await form.getByLabel("Categoría").selectOption({ label: "Platos" });
  await form.getByLabel("Precio (COP)").fill("18.500");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status")).toHaveText("Plato creado");
  await expect(page.getByRole("row", { name: /Mazorca desgranada/ })).toContainText("18.500");

  await nav(page, "Mesas").click();
  await openTable(page, "Mesa 8", "2");
  await page.getByRole("button", { name: "Agregar platos" }).click();
  await expect(page.getByRole("dialog", { name: "Agregar platos a Mesa 8" }).getByRole("button", { name: /^Mazorca desgranada/ })).toBeEnabled();
});

test("divide la cuenta, ajusta la propina, cobra y libera la mesa", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("button", { name: /^Mesa 4, pidió cuenta/ }).click();
  await page.getByRole("region", { name: "Pedido de Mesa 4" }).getByRole("button", { name: "Cuenta", exact: true }).click();
  const bill = page.getByRole("dialog", { name: "Cuenta de Mesa 4" });
  const doc = bill.getByRole("article", { name: "Cuenta para imprimir" });
  await expect(doc).toContainText(/Subtotal\s*\$\s239\.000/);
  await expect(doc).toContainText(/Propina\s*\$\s23\.900/);
  await expect(doc).toContainText(/Total\s*\$\s262\.900/);

  // Por ítems: la bandeja paisa de la segunda persona, con su parte proporcional de la propina.
  await bill.getByText("Por ítems").click();
  await bill.getByLabel("Quién paga Bandeja paisa").selectOption({ label: "Persona 2" });
  const division = bill.getByRole("list", { name: "División de la cuenta" });
  await expect(division).toContainText(/Persona 1\s*\$\s179\.300/);
  await expect(division).toContainText(/Persona 2\s*\$\s83\.600/);

  // Partes iguales entre 3 con la propina cambiada: el resto se reparte sin perder pesos (259.000 = 86.334 + 86.333 + 86.333).
  await bill.getByText("Partes iguales").click();
  await bill.getByLabel("Entre cuántas personas").fill("3");
  await bill.getByLabel("Propina (COP)").fill("20000");
  await expect(doc).toContainText(/Total\s*\$\s259\.000/);
  await expect(division).toContainText(/Persona 1\s*\$\s86\.334/);
  await expect(division).toContainText(/Persona 2\s*\$\s86\.333/);
  await expect(division).toContainText(/Persona 3\s*\$\s86\.333/);
  await bill.getByLabel("Medio de pago de Persona 2").selectOption("card");
  await bill.getByLabel("Medio de pago de Persona 3").selectOption("transfer");

  // Una propina inválida bloquea el cobro con un mensaje claro.
  await bill.getByLabel("Propina (COP)").fill("mucha");
  await bill.getByRole("button", { name: /^Cobrar/ }).click();
  await expect(bill.getByRole("alert").first()).toContainText("solo números");
  await bill.getByLabel("Propina (COP)").fill("20000");

  await bill.getByRole("button", { name: /^Cobrar/ }).click();
  await expect(page.getByRole("status")).toContainText("Cuenta cobrada");
  await expect(bill).toBeHidden();
  await expect(page.getByRole("button", { name: /^Mesa 4, libre/ })).toBeVisible();

  await nav(page, "Reporte").click();
  await expect(page.getByText("Cuentas cobradas", { exact: true }).locator("xpath=following-sibling::p[1]")).toHaveText("7");
  await expect(page.getByRole("table", { name: "Cuentas cobradas hoy" }).getByRole("row", { name: /Mesa 4/ })).toContainText(/259\.000/);
});

test("el reporte del día resume las ventas y se exporta a CSV", async ({ page }) => {
  await openDemo(page, "reporte");
  const summary = page.getByRole("group", { name: "Resumen del día" });
  await expect(summary).toContainText("Ventas del día");
  await expect(summary).toContainText("Ticket promedio");
  await expect(page.getByText("Cuentas cobradas", { exact: true }).locator("xpath=following-sibling::p[1]")).toHaveText("6");
  await expect(page.getByRole("region", { name: "Platos más vendidos" }).getByRole("listitem")).toHaveCount(5);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^comanda-ventas-del-dia-\d{4}-\d{2}-\d{2}\.csv$/);
  const text = fs.readFileSync((await file.path())!, "utf8");
  expect(text).toContain("Hora;Mesa;Personas;Subtotal;Propina;Total;Medios de pago");
  expect(text.trim().split("\r\n")).toHaveLength(7);
});

test("el reporte muestra propinas por mesero y no deja cerrar la caja con mesas abiertas", async ({ page }) => {
  await openDemo(page, "reporte");
  const tips = page.getByRole("table", { name: "Propinas por mesero" });
  await expect(tips).toBeVisible();
  await expect(tips.getByRole("row")).not.toHaveCount(1);

  const form = page.getByRole("form", { name: "Cerrar la caja" });
  await expect(form).toContainText("Efectivo esperado hoy");
  await form.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(form.getByRole("alert")).toContainText(/mesas? abiertas?/);
  await form.getByLabel("Efectivo contado en caja").fill("1000");
  await expect(form.getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Cierres de hoy" })).toHaveCount(0);
});

test("con todas las mesas cobradas, la caja se cierra: cuadra o muestra el faltante, y queda en el historial", async ({ page }) => {
  await openDemo(page, "reporte");
  // Se dejan las mesas libres (como si ya se hubieran cobrado todas) conservando las ventas del día.
  await page.evaluate(() => {
    const key = "hgs-demo:comanda:mesas.v1";
    const tables = JSON.parse(window.localStorage.getItem(key) ?? "[]") as { status: string }[];
    window.localStorage.setItem(key, JSON.stringify(tables.map((t) => ({ ...t, status: "free" }))));
  });
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Secciones de Comanda" })).toBeVisible();

  const form = page.getByRole("form", { name: "Cerrar la caja" });
  const text = await form.locator("span.tabular-nums").first().innerText();
  const expected = Number(text.replace(/[^0-9]/g, ""));
  expect(expected).toBeGreaterThan(0);

  await form.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(form.getByRole("alert")).toContainText("Escribe cuánto efectivo contaste");

  await form.getByLabel("Efectivo contado en caja").fill(String(expected - 5000));
  await form.getByRole("button", { name: "Cerrar caja" }).click();
  const history = page.getByRole("list", { name: "Cierres de hoy" });
  await expect(history.getByRole("listitem")).toHaveCount(1);
  await expect(history).toContainText("Faltan");
  await expect(form.getByLabel("Efectivo contado en caja")).toHaveValue("");

  await form.getByLabel("Efectivo contado en caja").fill(String(expected));
  await form.getByRole("button", { name: "Cerrar caja" }).click();
  await expect(history.getByRole("listitem")).toHaveCount(2);
  await expect(history).toContainText("La caja cuadra.");

  await page.reload();
  await expect(page.getByRole("list", { name: "Cierres de hoy" }).getByRole("listitem")).toHaveCount(2);
});

test("mover y juntar mesas", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("button", { name: /^Mesa 7, ocupada/ }).click();
  const order = page.getByRole("region", { name: "Pedido de Mesa 7" });
  await order.getByRole("button", { name: "Juntar mesa" }).click();
  const join = page.getByRole("dialog", { name: "Juntar otra mesa con Mesa 7" });
  await join.getByRole("button", { name: "Juntar" }).click();
  await expect(join.getByRole("alert")).toContainText("Elige una mesa");
  await join.getByLabel("Mesa libre").selectOption({ label: "Mesa 8 (4 lugares)" });
  await join.getByRole("button", { name: "Juntar" }).click();
  await expect(page.getByRole("region", { name: "Pedido de Mesa 7 + Mesa 8" })).toBeVisible();

  await page.getByRole("region", { name: "Pedido de Mesa 7 + Mesa 8" }).getByRole("button", { name: "Mover" }).click();
  const move = page.getByRole("dialog", { name: /Mover Mesa 7 a otra mesa/ });
  await move.getByLabel("Mesa libre").selectOption({ label: "Mesa 6 (6 lugares)" });
  await move.getByRole("button", { name: "Mover" }).click();
  await expect(page.getByRole("status")).toHaveText("Pedido movido a Mesa 6");
  await expect(page.getByRole("region", { name: "Pedido de Mesa 6 + Mesa 8" })).toBeVisible();
  await nav(page, "Cocina").click();
  await expect(page.getByRole("region", { name: "Nuevas" }).getByRole("article", { name: /Mesa 6/ })).toBeVisible();
});

test("la búsqueda global encuentra mesas y platos", async ({ page }) => {
  await openDemo(page);
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog");
  await palette.getByRole("combobox").fill("tres leches");
  await palette.getByRole("option", { name: /Tres leches/ }).click();
  await expect(page).toHaveURL(/vista=carta/);
  await expect(page.getByRole("dialog", { name: "Editar plato" })).toBeVisible();
});

test("empezar vacío deja la carta sin platos y los cambios sobreviven a la recarga", async ({ page }) => {
  await openDemo(page);
  await openTable(page, "Mesa 3", "2");
  await page.reload();
  await expect(page.getByRole("button", { name: /^Mesa 3, ocupada/ })).toBeVisible();

  await page.getByRole("button", { name: "Tus datos" }).click();
  await page.getByRole("button", { name: "Empezar vacío" }).click();
  await page.getByRole("dialog", { name: "Empezar vacío" }).getByRole("button", { name: "Empezar vacío" }).click();
  await expect(page.getByRole("navigation", { name: "Secciones de Comanda" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Mesa 1, libre/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /ocupada|pidió cuenta|reservada/ })).toHaveCount(0);

  await nav(page, "Carta").click();
  await expect(page.getByText("La carta está vacía")).toBeVisible();
  await nav(page, "Reporte").click();
  await expect(page.getByText("Hoy todavía no hay ventas")).toBeVisible();
  await nav(page, "Cocina").click();
  await expect(page.getByRole("region", { name: "Nuevas" })).toContainText("Sin comandas nuevas");
});
