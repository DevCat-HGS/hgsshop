/**
 * Isotipo de Cotizador (marcador): una hoja de papel con la esquina doblada y renglones, donde el último es el
 * total. Usa el acento del producto (`--color-brand`), así que hereda el celeste del tema. Los íconos definitivos
 * los entrega el dueño de la marca.
 */
export function CotizadorLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <path d="M8 2h11l7 7v18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Z" fill="var(--color-brand)" />
      <path d="M19 2v4a3 3 0 0 0 3 3h4l-7-7Z" fill="var(--color-brand-soft)" />
      <path d="M10 14h12M10 18.5h12" stroke="var(--color-brand-contrast)" strokeWidth="2" strokeLinecap="round" />
      <path d="M10 23.5h6" stroke="var(--color-brand-contrast)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
