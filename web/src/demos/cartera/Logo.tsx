/**
 * Isotipo provisional de Cartera: un libro contable (lomo y renglones) con una moneda. Usa el acento del producto
 * (`--color-brand`), así que hereda el lima del tema. Los iconos definitivos los define el dueño.
 */
export function CarteraLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="26" height="26" rx="6" fill="var(--color-brand)" />
      <rect x="3" y="3" width="6" height="26" rx="3" fill="var(--color-brand-soft)" />
      <path d="M13 11h10M13 16h6" stroke="var(--color-brand-contrast)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="21.5" cy="21.5" r="3.5" stroke="var(--color-brand-contrast)" strokeWidth="2" />
    </svg>
  );
}
