/** Ayudas de accesibilidad de los formularios: atributos de un campo con error y foco en el primero inválido. */

/** Atributos de accesibilidad de un campo con error. */
export function invalidProps(id: string, error?: string) {
  return error ? { "aria-invalid": true as const, "aria-describedby": `${id}-err` } : {};
}

/** Lleva el foco al primer campo con error del diálogo abierto. */
export function focusFirstInvalid() {
  requestAnimationFrame(() => document.querySelector<HTMLElement>('dialog[open] [aria-invalid="true"]')?.focus());
}
