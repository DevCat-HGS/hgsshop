/** Id del mensaje de error de un campo; el control lo enlaza con `aria-describedby`. */
export const errorId = (id: string) => `${id}-error`;

/** Atributos de accesibilidad para un control con error. */
export const invalid = (id: string, message?: string) => ({ "aria-invalid": message ? true : undefined, "aria-describedby": message ? errorId(id) : undefined });

