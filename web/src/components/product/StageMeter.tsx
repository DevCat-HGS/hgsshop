import type { ProductStatus } from "@/types/product";
import { lifecycleStages, statusLabels } from "@/lib/format";

type Size = "sm" | "md" | "lg";

// Segmentos del medidor: ancho y alto por tamaño.
const SEGMENT: Record<Size, string> = {
  sm: "h-1 w-3",
  md: "h-1.5 w-4",
  lg: "h-2 w-7",
};

// Cada etapa tiene su color: el estado se lee sin leer la etiqueta.
const FILL: Record<ProductStatus, string> = {
  idea: "bg-text-subtle",
  prototype: "bg-warning",
  in_development: "bg-brand",
  available: "bg-accent",
  quote_required: "bg-accent",
};

/**
 * Etapa de un producto como un medidor de cuatro pasos (idea, prototipo, en desarrollo, disponible): cada
 * etapa llena un segmento más. Un servicio a medida no avanza por etapas: se muestra con los cuatro segmentos
 * en contorno, porque se arma con cada cliente.
 */
export function StageMeter({ status, size = "md", label = true }: { status: ProductStatus; size?: Size; label?: boolean }) {
  const isService = status === "quote_required";
  const total = lifecycleStages.length;
  const filled = isService ? 0 : lifecycleStages.findIndex((stage) => stage.status === status) + 1;

  return (
    <span className="inline-flex items-center gap-3">
      <span
        role="img"
        aria-label={isService ? "Servicio a medida" : `${statusLabels[status]}: etapa ${filled} de ${total}`}
        className="inline-flex shrink-0 items-center gap-1"
      >
        {Array.from({ length: total }, (_, index) => {
          const on = index < filled;
          return (
            <span
              key={index}
              aria-hidden="true"
              className={`${SEGMENT[size]} rounded-full ${on ? FILL[status] : isService ? "border border-dashed border-accent" : "bg-border-strong"}`}
            />
          );
        })}
      </span>
      {label && (
        <span className="text-[15px] leading-tight">
          <span className="block font-semibold text-text">{statusLabels[status]}</span>
          <span className="block text-text-muted">{isService ? "Se arma con cada cliente" : `Etapa ${filled} de ${total}`}</span>
        </span>
      )}
    </span>
  );
}
