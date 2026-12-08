/**
 * Crea la base de una demo nueva: carpeta con AppShell, store y prueba mínima, y la registra (registro, tema y
 * recorrido). Uso: npm run demo:nueva -- <slug> ["Nombre visible"]
 * Los pasos que siguen (ficha del producto, vistas, pruebas e2e) están en docs/crear-demo.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [slug, ...rest] = process.argv.slice(2);
if (!slug || !/^[a-z][a-z0-9]{1,23}$/.test(slug)) {
  console.error('Uso: npm run demo:nueva -- <slug> ["Nombre visible"]\nEl slug va en minúsculas y sin espacios (por ejemplo: agendapro).');
  process.exit(1);
}
const name = rest.join(" ").trim() || slug[0].toUpperCase() + slug.slice(1);
const Pascal = name.replace(/[^A-Za-z0-9]+(.)?/g, (_, c = "") => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase()) || slug[0].toUpperCase() + slug.slice(1);
const dir = path.join(root, "src/demos", slug);
if (fs.existsSync(dir)) {
  console.error(`Ya existe src/demos/${slug}. No se sobrescribe nada.`);
  process.exit(1);
}

const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const write = (rel, text) => fs.writeFileSync(path.join(root, rel), text);
/** Inserta `text` justo antes de la última aparición de `anchor`; falla si no está. */
function insertBefore(rel, anchor, text) {
  const src = read(rel);
  const eol = src.includes("\r\n") ? "\r\n" : "\n";
  const at = src.lastIndexOf(anchor);
  if (at < 0) throw new Error(`No encontré "${anchor}" en ${rel}`);
  write(rel, src.slice(0, at) + text.replace(/\n/g, eol) + src.slice(at));
}

fs.mkdirSync(dir, { recursive: true });
const files = {
  [`${Pascal}Demo.tsx`]: `import { useMemo } from "react";
import { AppShell, type DemoAppProps } from "@/demos/kit/AppShell";
import type { Command } from "@/demos/kit/CommandPalette";
import { productThemes } from "@/demos/kit/themes";
import { Empty, Panel } from "@/demos/kit/ui";
import { useView } from "@/demos/kit/useView";
import { ${Pascal}Logo } from "./Logo";
import { use${Pascal}Store } from "./store";

const VIEWS = ["panel"] as const;
type View = (typeof VIEWS)[number];
const TITLES: Record<View, string> = { panel: "Panel" };

/** ${name}: demo en el navegador con datos ficticios. Agrega vistas a VIEWS y una carpeta por vista a medida que crezca. */
export function ${Pascal}Demo({ embedded }: DemoAppProps) {
  const store = use${Pascal}Store();
  const [view, setView] = useView(VIEWS, "panel", embedded);
  const commands = useMemo<Command[]>(() => VIEWS.map((id) => ({ id: \`vista-\${id}\`, label: TITLES[id], group: "Pantallas", run: () => setView(id) })), [setView]);

  return (
    <AppShell
      appName="${name}"
      theme={productThemes.${slug}}
      logo={<${Pascal}Logo />}
      nav={VIEWS.map((id) => ({ id, label: TITLES[id] }))}
      view={view}
      onNavigate={setView}
      title={TITLES[view]}
      commands={commands}
      embedded={embedded}
      sidebarFooter={<p className="text-[12px] text-text-subtle">Datos ficticios guardados solo en este navegador.</p>}
    >
      <Panel title="Resumen">
        {store.items.length === 0 ? <Empty>Todavía no hay datos.</Empty> : <p className="text-sm text-text">{store.items.length} elementos de ejemplo.</p>}
      </Panel>
    </AppShell>
  );
}
`,
  "Logo.tsx": `/** Isotipo provisional de ${name}. Usa el acento del producto (\`--color-brand\`); el icono definitivo lo define el dueño. */
export function ${Pascal}Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="26" height="26" rx="7" fill="var(--color-brand)" />
      <circle cx="16" cy="16" r="5" stroke="var(--color-brand-contrast)" strokeWidth="2" />
    </svg>
  );
}
`,
  "data.ts": `export const SLUG = "${slug}";

export interface Item {
  id: string;
  name: string;
}

/** Datos de ejemplo. Las fechas, si las hay, se calculan respecto a hoy para que la demo nunca "caduque". */
export function buildSeed(): { items: Item[] } {
  return { items: [{ id: "i-1", name: "Elemento de ejemplo" }] };
}

/** Texto de error si el nombre no sirve; \`null\` si es válido. */
export function validateName(name: string): string | null {
  if (name.trim() === "") return "Escribe un nombre.";
  if (name.trim().length > 80) return "El nombre es demasiado largo (máximo 80 caracteres).";
  return null;
}
`,
  "data.test.ts": `import { describe, expect, it } from "vitest";
import { buildSeed, validateName } from "./data";

describe("${name}", () => {
  it("la semilla trae datos con id único", () => {
    const { items } = buildSeed();
    expect(items.length).toBeGreaterThan(0);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });

  it("valida el nombre", () => {
    expect(validateName("  ")).not.toBeNull();
    expect(validateName("x".repeat(81))).not.toBeNull();
    expect(validateName("Ejemplo")).toBeNull();
  });
});
`,
  "store.ts": `import { useState } from "react";
import { usePersistentState } from "@/demos/kit/storage";
import { buildSeed, SLUG, type Item } from "./data";

/** Estado persistido de ${name}. Cada clave lleva versión (".v1"): si cambia la forma de los datos, súbela. */
export function use${Pascal}Store() {
  const [seed] = useState(() => buildSeed());
  const [items, setItems] = usePersistentState<Item[]>(SLUG, "items.v1", () => seed.items);
  return { items, setItems };
}

export type ${Pascal}Store = ReturnType<typeof use${Pascal}Store>;
`,
};
for (const [file, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, file), text);

insertBefore("src/demos/registry.ts", "};\n", `  ${slug}: lazy(() => import("@/demos/${slug}/${Pascal}Demo").then((m) => ({ default: m.${Pascal}Demo }))),\n`);
insertBefore("src/demos/kit/themes.ts", "} satisfies Record<string, ProductTheme>;", `  // ${name}: acento provisional. Define una \`palette\` pastel completa (ver docs/crear-demo.md); themes.test.ts la revisa.\n  ${slug}: {\n    brand: "#9ec9f0",\n    hover: "#b3d4f4",\n    soft: "#c4dff7",\n    radius: 8,\n  },\n`);
insertBefore("src/demos/kit/tours.ts", "};\n", `  ${slug}: [\n    { title: "Bienvenido a ${name}", body: "Es una demo con datos ficticios. Todo lo que hagas se guarda solo en este navegador." },\n  ],\n`);

console.log(`Demo "${name}" creada en src/demos/${slug}/ y registrada (registro, tema y recorrido).
Faltan: la ficha del producto con \`demo\` en src/data/products.ts, las vistas y las pruebas e2e. Ver docs/crear-demo.md.`);
