import { useEffect, useState, type ReactNode } from "react";
import { CommandPalette, type Command } from "@/demos/kit/CommandPalette";
import { themeStyle, type ProductTheme } from "@/demos/kit/themes";
import { Dialog } from "@/demos/kit/ui";

/** Props que reciben todas las demos. `embedded`: incrustada en la portada (S5), sin tocar la URL. */
export interface DemoAppProps {
  embedded?: boolean;
}

export interface NavItem<V extends string> {
  id: V;
  label: string;
  /** Contador opcional junto a la etiqueta (p. ej. alertas pendientes). */
  badge?: number;
}

/**
 * Marco de aplicación de las demos: navegación lateral en escritorio, pestañas desplazables en móvil, y la
 * pantalla actual con su título y acciones. Ocupa toda la altura de su contenedor.
 */
export function AppShell<V extends string>({
  appName,
  tagline,
  nav,
  view,
  onNavigate,
  title,
  actions,
  sidebarFooter,
  commands,
  embedded = false,
  theme,
  logo,
  children,
}: {
  appName: string;
  tagline?: string;
  nav: NavItem<V>[];
  view: V;
  onNavigate: (view: V) => void;
  title: string;
  actions?: ReactNode;
  sidebarFooter?: ReactNode;
  /** Búsqueda global (Ctrl+K): pantallas y registros de la demo. */
  commands?: Command[];
  /** Incrustada en la portada: sin atajo de teclado, que chocaría con el del navegador en esa página. */
  embedded?: boolean;
  /** Acento propio del producto (ver `productThemes`). */
  theme?: ProductTheme;
  /** Isotipo del producto, ~28 px, junto al nombre. */
  logo?: ReactNode;
  children: ReactNode;
}) {
  const [help, setHelp] = useState(false);
  const shortcuts = !embedded;

  // Atajos de teclado: ? abre la ayuda y 1-9 saltan a cada sección. Se ignoran al escribir, con teclas modificadoras
  // o con un diálogo abierto, para no pisar nada.
  useEffect(() => {
    if (!shortcuts) return;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelp(true);
        return;
      }
      const index = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : -1;
      if (index >= 0 && index < nav.length) {
        event.preventDefault();
        onNavigate(nav[index].id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcuts, nav, onNavigate]);

  return (
    <div data-ui style={theme ? themeStyle(theme) : undefined} className="flex h-full min-h-0 flex-col bg-bg-raised text-text lg:flex-row">
      <nav aria-label={`Secciones de ${appName}`} className="shrink-0 border-b border-border bg-bg lg:flex lg:w-56 lg:flex-col lg:border-r lg:border-b-0">
        <div className="hidden items-center gap-3 px-5 pt-5 pb-4 lg:flex">
          {logo && <span className="shrink-0" aria-hidden="true">{logo}</span>}
          <div className="min-w-0">
            <p className="font-display text-xl text-text">{appName}</p>
            {tagline && <p className="truncate text-[12px] text-text-subtle">{tagline}</p>}
          </div>
        </div>
        <ul className="flex gap-1 overflow-x-auto px-2 py-2 lg:flex-1 lg:flex-col lg:overflow-x-visible lg:py-0">
          {nav.map((item) => {
            const active = item.id === view;
            return (
              <li key={item.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm whitespace-nowrap transition-colors ${
                    active ? "bg-surface-hover font-semibold text-text" : "text-text-muted hover:bg-surface hover:text-text"
                  }`}
                >
                  {item.label}
                  {item.badge ? (
                    <span className="rounded-full bg-warning-muted px-1.5 text-[12px] font-semibold text-warning tabular-nums">{item.badge}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
        {shortcuts && (
          <button
            type="button"
            onClick={() => setHelp(true)}
            aria-keyshortcuts="?"
            className="mx-2 mb-2 hidden items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-[13px] text-text-subtle hover:bg-surface hover:text-text-muted pointer-fine:flex"
          >
            Atajos de teclado
            <kbd className="rounded-sm bg-surface-hover px-1.5 text-[12px] text-text-muted">?</kbd>
          </button>
        )}
        {sidebarFooter && <div className="hidden border-t border-border p-4 lg:block">{sidebarFooter}</div>}
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <h2 className="font-display text-2xl text-text">{title}</h2>
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 sm:flex-none">
            {commands && (
              <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
                <CommandPalette commands={commands} enableShortcut={!embedded} />
              </div>
            )}
            {actions}
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>
        {sidebarFooter && <div className="border-t border-border px-4 py-3 lg:hidden">{sidebarFooter}</div>}
      </div>
      <Dialog open={help} onClose={() => setHelp(false)} title="Atajos de teclado">
        <dl className="flex flex-col gap-2 text-sm">
          {[
            ["Ctrl K  (⌘ K)", "Buscar en toda la demo"],
            ["?", "Abrir esta ayuda"],
            ["1 – " + Math.min(nav.length, 9), "Ir a la sección de ese número"],
            ["Esc", "Cerrar un diálogo"],
          ].map(([keys, text]) => (
            <div key={keys} className="flex items-center justify-between gap-4 border-b border-border pb-2 last:border-b-0 last:pb-0">
              <dt className="text-text-muted">{text}</dt>
              <dd>
                <kbd className="rounded-sm bg-surface-hover px-2 py-0.5 text-[13px] whitespace-nowrap text-text">{keys}</kbd>
              </dd>
            </div>
          ))}
        </dl>
        <ol className="mt-4 grid gap-x-6 gap-y-1 text-[13px] text-text-muted sm:grid-cols-2" aria-label="Secciones y su número">
          {nav.slice(0, 9).map((item, i) => (
            <li key={item.id}>
              <kbd className="mr-2 rounded-sm bg-surface-hover px-1.5 text-text">{i + 1}</kbd>
              {item.label}
            </li>
          ))}
        </ol>
      </Dialog>
    </div>
  );
}
