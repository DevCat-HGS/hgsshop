/**
 * Isotipo provisional de Pase: una tarjeta de membresía con su franja y un chip. Usa el acento del producto
 * (`--color-brand`), así que hereda la mantequilla del tema. Marcador hasta tener el isotipo definitivo.
 */
export function PaseLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <rect x="2" y="6" width="28" height="20" rx="7" fill="var(--color-brand)" />
      <rect x="2" y="11" width="28" height="4" fill="var(--color-brand-contrast)" opacity="0.85" />
      <rect x="6" y="19" width="9" height="3" rx="1.5" fill="var(--color-brand-contrast)" />
      <circle cx="24" cy="21" r="2.5" fill="var(--color-brand-contrast)" />
    </svg>
  );
}
