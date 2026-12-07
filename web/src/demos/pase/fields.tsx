/** Piezas de formulario con error por campo: mensaje enlazado al control y foco en el primero inválido. */

export function FieldError({ id, children }: { id: string; children?: string }) {
  return children ? (
    <p id={`${id}-err`} className="text-[12px] text-danger">
      {children}
    </p>
  ) : null;
}
