import type { CSSProperties } from "react";

/**
 * Identidad de cada producto dentro de su app. Hay dos niveles:
 *
 * - Acento (`brand`, `hover`, `soft`): lo mínimo. Lo usan también los isotipos del catálogo (`ProductIcon`).
 * - Paleta completa (`palette`) y carácter (`radius`, `displayFont`): cada demo con fondo, superficies, tintas y
 *   acento pastel propios, para que no se parezcan entre sí. Se aplica redefiniendo los tokens en el contenedor
 *   de la app (`themeStyle`): los diálogos y avisos que cuelgan de él heredan todo.
 *
 * Reglas de las paletas pastel (se comprueban con `themes.test.ts`):
 * - `brand` es el relleno pastel (botones, selección, barras) y el texto sobre él es `contrast`, oscuro.
 * - `ink` es el mismo tono, más profundo, para TEXTO de acento (enlaces, cifras): el pastel no tendría contraste
 *   sobre un fondo claro. Los componentes usan `text-brand-ink`, nunca `text-brand`.
 */
export interface ProductTheme {
  brand: string;
  hover: string;
  soft: string;
  palette?: ThemePalette;
  /** Radio de las esquinas dentro de la app (px). Cambia el carácter: recto y técnico, o blando y amable. */
  radius?: number;
  /** Familia de los titulares dentro de la app; por defecto, la de la marca. */
  displayFont?: string;
}

export interface ThemePalette {
  /** Barra lateral y superficies de fondo. */
  bg: string;
  /** Área de contenido. */
  raised: string;
  /** Tarjetas y paneles. */
  surface: string;
  surfaceHover: string;
  /** Capas y estados seleccionados. */
  depth: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  ink: string;
  contrast: string;
  success: string;
  warning: string;
  danger: string;
}

const FIGTREE = '"Figtree", ui-sans-serif, system-ui, sans-serif';

export const productThemes = {
  // Almacén cálido: crema, durazno y ámbar. Recto y ordenado, como una estantería.
  stockflow: {
    brand: "#f3b95f",
    hover: "#f6c77a",
    soft: "#f9d58f",
    radius: 6,
    palette: {
      bg: "#fbeed7",
      raised: "#fff8ec",
      surface: "#ffffff",
      surfaceHover: "#fdecc9",
      depth: "#f6dfb4",
      border: "#efdcc0",
      borderStrong: "#e2c898",
      text: "#3a2a14",
      textMuted: "#6a5434",
      textSubtle: "#7d6643",
      ink: "#945608",
      contrast: "#3a2a14",
      success: "#1b6b4b",
      warning: "#825500",
      danger: "#a8334a",
    },
  },
  // Estudio suave: rosa empolvado y malva. Esquinas amplias y titulares blandos, trato cercano.
  clientia: {
    brand: "#f2a6c0",
    hover: "#f5b8cd",
    soft: "#f9c7d8",
    radius: 14,
    displayFont: FIGTREE,
    palette: {
      bg: "#fbe6ee",
      raised: "#fff5f8",
      surface: "#ffffff",
      surfaceHover: "#fbdde8",
      depth: "#f4cddd",
      border: "#f0d3de",
      borderStrong: "#e6bccd",
      text: "#3b2230",
      textMuted: "#6e4a5c",
      textSubtle: "#80586b",
      ink: "#ab2f5d",
      contrast: "#3b2230",
      success: "#1a6647",
      warning: "#794f00",
      danger: "#9e3046",
    },
  },
  // Aula fresca: menta, salvia y cielo. Esquinas medias, aire de laboratorio escolar.
  roboacademy: {
    brand: "#8fdcb8",
    hover: "#a5e5c7",
    soft: "#a3e8c6",
    radius: 10,
    palette: {
      bg: "#dff3ea",
      raised: "#f2fbf6",
      surface: "#ffffff",
      surfaceHover: "#d3efe2",
      depth: "#c2e6d4",
      border: "#cfe8dc",
      borderStrong: "#b4d9c6",
      text: "#17372b",
      textMuted: "#3d6354",
      textSubtle: "#4a6f60",
      ink: "#1b714d",
      contrast: "#17372b",
      success: "#166947",
      warning: "#7d5000",
      danger: "#a13147",
    },
  },
  // Taller sereno: lavanda y cielo. Esquinas casi rectas y precisas, herramienta de trabajo.
  taskpro: {
    brand: "#b9a6ff",
    hover: "#c8b9ff",
    soft: "#d4c6ff",
    radius: 4,
    palette: {
      bg: "#e9e4fb",
      raised: "#f6f4ff",
      surface: "#ffffff",
      surfaceHover: "#e0daf8",
      depth: "#d3cbf3",
      border: "#dcd6f2",
      borderStrong: "#c6bdea",
      text: "#241c47",
      textMuted: "#4e467a",
      textSubtle: "#5f5890",
      ink: "#5a3fd6",
      contrast: "#241c47",
      success: "#185f42",
      warning: "#744c00",
      danger: "#962d42",
    },
  },
  // Papelería elegante: papel hueso sobre celeste pálido, tinta azul-pizarra. Esquinas de 8 px, orden y confianza.
  cotizador: {
    brand: "#9ccdf2",
    hover: "#b0d9f6",
    soft: "#bfe0f8",
    radius: 8,
    displayFont: FIGTREE,
    palette: {
      bg: "#e3f0fb",
      raised: "#f5f9fd",
      surface: "#fffdf8",
      surfaceHover: "#e6f2fc",
      depth: "#d2e6f7",
      border: "#d4e3f0",
      borderStrong: "#b8d0e5",
      text: "#18293b",
      textMuted: "#3d5269",
      textSubtle: "#4c6580",
      ink: "#1b5c91",
      contrast: "#18293b",
      success: "#1b6b4b",
      warning: "#825500",
      danger: "#a8334a",
    },
  },
  // Libro contable sereno: lima y verde oliva suave. Esquinas de 6 px, aire de renglón contable.
  cartera: {
    brand: "#c5df9a",
    hover: "#d1e6ac",
    soft: "#d9ebbb",
    radius: 6,
    palette: {
      bg: "#eaf1d8",
      raised: "#f7faee",
      surface: "#ffffff",
      surfaceHover: "#e0ebc6",
      depth: "#d3e2b0",
      border: "#dde8c3",
      borderStrong: "#c3d39d",
      text: "#1f2a14",
      textMuted: "#46543a",
      textSubtle: "#55633f",
      ink: "#4a6a12",
      contrast: "#1f2a14",
      success: "#186635",
      warning: "#7c5100",
      danger: "#a13147",
    },
  },
  // Cocina viva: salmón y durazno, cálido y rápido. Esquinas de 12 px y botones grandes, pensada para tableta.
  comanda: {
    brand: "#f7a894",
    hover: "#f9bba9",
    soft: "#fbcabc",
    radius: 12,
    palette: {
      bg: "#fde8df",
      raised: "#fff6f1",
      surface: "#ffffff",
      surfaceHover: "#fbdacd",
      depth: "#f6c8b8",
      border: "#f3d5c8",
      borderStrong: "#e8b8a5",
      text: "#3f1f22",
      textMuted: "#6b4044",
      textSubtle: "#7c4f52",
      ink: "#9f3c21",
      contrast: "#3f1f22",
      success: "#196244",
      warning: "#774d00",
      danger: "#a5231c",
    },
  },
  // Club: mantequilla y arena. Esquinas redondeadas de tarjeta de membresía; más claro y limón que el ámbar.
  pase: {
    brand: "#f2e08a",
    hover: "#f6e8a3",
    soft: "#f8eeb5",
    radius: 16,
    palette: {
      bg: "#f8f1d2",
      raised: "#fffbe8",
      surface: "#ffffff",
      surfaceHover: "#f6edc0",
      depth: "#eee1a4",
      border: "#ece2b8",
      borderStrong: "#d9cb8c",
      text: "#3a3416",
      textMuted: "#5e5628",
      textSubtle: "#6c6330",
      ink: "#6f6200",
      contrast: "#3a3416",
      success: "#1b6b4b",
      warning: "#855500",
      danger: "#a53249",
    },
  },
  // Mostrador técnico: turquesa agua y espuma. Esquinas casi rectas (2 px), como la ficha de un equipo electrónico.
  imeon: {
    brand: "#7ad8da",
    hover: "#95e1e2",
    soft: "#a8e8e8",
    radius: 2,
    palette: {
      bg: "#d8f2f1",
      raised: "#eefaf9",
      surface: "#ffffff",
      surfaceHover: "#cdecea",
      depth: "#bce3e1",
      border: "#c8e6e4",
      borderStrong: "#a9d4d2",
      text: "#0f3235",
      textMuted: "#34595c",
      textSubtle: "#42676a",
      ink: "#0b6e74",
      contrast: "#0f3235",
      success: "#126043",
      warning: "#744a00",
      danger: "#a32f47",
    },
  },
} satisfies Record<string, ProductTheme>;

export function themeStyle(theme: ProductTheme): CSSProperties {
  const style: Record<string, string> = {
    "--color-brand": theme.brand,
    "--color-brand-hover": theme.hover,
    "--color-brand-soft": theme.soft,
    "--color-brand-muted": `${theme.brand}33`,
  };
  const p = theme.palette;
  if (p) {
    Object.assign(style, {
      "--color-bg": p.bg,
      "--color-bg-raised": p.raised,
      "--color-surface": p.surface,
      "--color-surface-hover": p.surfaceHover,
      "--color-depth": p.depth,
      "--color-border": p.border,
      "--color-border-strong": p.borderStrong,
      "--color-text": p.text,
      "--color-text-muted": p.textMuted,
      "--color-text-subtle": p.textSubtle,
      "--color-brand-ink": p.ink,
      "--color-brand-contrast": p.contrast,
      "--color-success": p.success,
      "--color-success-muted": `${p.success}1f`,
      "--color-warning": p.warning,
      "--color-warning-muted": `${p.warning}22`,
      "--color-danger": p.danger,
      "--color-danger-muted": `${p.danger}1f`,
      "--color-info": p.textMuted,
      "--color-info-muted": `${p.textMuted}1a`,
    });
  } else {
    style["--color-brand-ink"] = theme.brand;
  }
  if (theme.radius !== undefined) {
    for (const size of ["sm", "md", "lg", "xl", "2xl", "3xl"]) style[`--radius-${size}`] = `${theme.radius}px`;
  }
  if (theme.displayFont) style["--font-display"] = theme.displayFont;
  return style as CSSProperties;
}
