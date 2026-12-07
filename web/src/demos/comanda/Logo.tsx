/**
 * Isotipo provisional de Comanda: una comanda (papelito con borde en picos) sobre el salmón del tema. Usa los
 * tokens `--color-brand*`, así que hereda la paleta de la app. Los íconos definitivos llegan después.
 */
export function ComandaLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <rect x="1.5" y="1.5" width="29" height="29" rx="10" fill="var(--color-brand)" />
      <path d="M9.5 6.5h13a1.5 1.5 0 0 1 1.5 1.5v17.5l-2.17-1.6-2.16 1.6-2.17-1.6-2.17 1.6-2.16-1.6L8 25.5V8a1.5 1.5 0 0 1 1.5-1.5Z" fill="var(--color-brand-soft)" />
      <path d="M12 11.5h8M12 15.5h8M12 19.5h4.5" stroke="var(--color-brand-contrast)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
