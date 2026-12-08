/**
 * Isotipo provisional de Imeon: un teléfono con su código de barras. Usa el acento del producto
 * (`--color-brand`), así que hereda el turquesa del tema. Los iconos definitivos los define el dueño.
 */
export function ImeonLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="26" height="26" rx="3" fill="var(--color-brand)" />
      <rect x="10" y="6" width="12" height="20" rx="2" fill="var(--color-brand-soft)" stroke="var(--color-brand-contrast)" strokeWidth="1.6" />
      <path d="M13 12v8M16 12v8M19 12v8" stroke="var(--color-brand-contrast)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}