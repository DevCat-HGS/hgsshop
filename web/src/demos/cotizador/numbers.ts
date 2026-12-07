/** Lectura y muestra de números en los campos de texto. */

/** Texto de un campo numérico: vacío o inválido da `NaN` para que la validación lo marque. */
export function parseInput(raw: string): number {
  const text = raw.trim().replace(",", ".");
  return text === "" ? NaN : Number(text);
}

/** Cómo se muestra un número editable: sin separador de miles, con coma decimal si la hay. */
export function showNumber(value: number): string {
  return Number.isFinite(value) ? String(value).replace(".", ",") : "";
}
