import { useState, type ReactNode } from "react";
import { CheckIcon, AlertTriangleIcon, ChevronDownIcon } from "@/components/icons";

/** Botón de "ver más / ver menos" para listas largas: la persona decide si quiere el detalle. */
function MoreToggle({ expanded, hidden, onClick }: { expanded: boolean; hidden: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className="press mt-2 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand hover:text-brand-hover"
    >
      {expanded ? "Ver menos" : `Ver ${hidden} más`}
      <ChevronDownIcon className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
    </button>
  );
}

function useLimited(items: string[], limit?: number) {
  const [expanded, setExpanded] = useState(false);
  const collapsible = limit !== undefined && items.length > limit + 1; // si solo sobra uno, se muestra entero
  const shown = collapsible && !expanded ? items.slice(0, limit) : items;
  return { shown, collapsible, expanded, hidden: items.length - (limit ?? items.length), toggle: () => setExpanded((v) => !v) };
}

export function CheckList({ items, limit }: { items: string[]; limit?: number }) {
  const { shown, collapsible, expanded, hidden, toggle } = useLimited(items, limit);
  return (
    <>
      <ul className="flex flex-col gap-3">
        {shown.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-base text-text">
            <CheckIcon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
      {collapsible && <MoreToggle expanded={expanded} hidden={hidden} onClick={toggle} />}
    </>
  );
}

export function LimitationsList({ items, limit }: { items: string[]; limit?: number }) {
  const { shown, collapsible, expanded, hidden, toggle } = useLimited(items, limit);
  if (items.length === 0) return null;
  return (
    <>
      <ul className="flex flex-col gap-3">
        {shown.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-base text-text">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
      {collapsible && <MoreToggle expanded={expanded} hidden={hidden} onClick={toggle} />}
    </>
  );
}

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="py-8">
      <h2 className="font-display text-[length:var(--text-step-lead)] text-text">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}
