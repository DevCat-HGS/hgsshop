import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRightIcon, ChatIcon, CloseIcon, MailIcon, WhatsappIcon } from "@/components/icons";
import { whatsappMessage, whatsappUrl } from "@/lib/whatsapp";
import { trackEvent } from "@/lib/analytics";
import { site } from "@/config/site";

// Páginas donde ya se está contactando: ahí el botón sobra.
const HIDDEN_ON = ["/contacto", "/desarrollo-a-medida"];
// Desde cuánto scroll aparece: lo justo para que no tape la portada al llegar.
const SHOW_AFTER = 240;

/**
 * Botón flotante "Contáctame" al borde derecho. Aparece al hacer scroll y se queda a la vista en todas las
 * páginas, para que contactar esté siempre a un toque. Abre un panel con las vías más rápidas.
 */
export function ContactFab() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [footerInView, setFooterInView] = useState(false);
  // El panel se recuerda con la ruta en la que se abrió: al navegar deja de contar como abierto, sin efectos.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > SHOW_AFTER);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Con el footer a la vista el botón sobra (el footer ya trae WhatsApp y los enlaces) y taparía sus iconos.
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setFooterInView(entry.isIntersecting));
    observer.observe(footer);
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpenPath(null);
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpenPath(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  if (HIDDEN_ON.includes(pathname)) return null;
  const visible = (scrolled && !footerInView) || open;

  return (
    <div
      ref={rootRef}
      /* taste-skill-ignore: botón flotante de contacto pedido por el cliente; la sombra es la de un elemento superpuesto */
      className={`fixed right-4 bottom-5 z-30 flex flex-col items-end gap-3 transition-[opacity,transform] duration-200 motion-reduce:transition-none sm:right-6 ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      {open && (
        <div
          id="contact-fab-panel"
          role="group"
          aria-label="Formas de contactarme"
          className="w-72 rounded-2xl bg-surface p-4 shadow-[var(--shadow-float)]" // taste-skill-ignore: panel superpuesto
        >
          <p className="text-lg font-semibold text-text">¿Hablamos?</p>
          <p className="mt-0.5 text-[14px] text-text-muted">Te respondo personalmente.</p>
          {/* WhatsApp primero: es la vía más rápida. El mensaje lleva el nombre de la página desde la que escribe. */}
          <a
            href={whatsappUrl(whatsappMessage(document.title.replace(/ · .*$/, "")))}
            target="_blank"
            rel="noreferrer"
            className="press mt-4 flex items-center justify-between gap-2 rounded-md bg-brand px-4 py-3.5 font-semibold text-brand-contrast hover:bg-brand-hover"
          >
            <span className="flex items-center gap-2">
              <WhatsappIcon className="size-5" aria-hidden="true" />
              Escribir por WhatsApp
            </span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </a>
          <Link
            to="/desarrollo-a-medida"
            onClick={() => trackEvent("quote_cta_clicked", { source: "contact_fab" })}
            className="press mt-2 flex items-center justify-between gap-2 rounded-md bg-surface-hover px-4 py-3.5 font-semibold text-text hover:bg-depth"
          >
            Pedir una cotización
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
          <a
            href={`mailto:${site.contact.email}`}
            className="press mt-2 flex min-h-11 items-center gap-2 rounded-md px-4 py-2.5 text-[15px] text-text-muted hover:text-text"
          >
            <MailIcon className="size-4" aria-hidden="true" />
            {site.contact.email}
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpenPath(open ? null : pathname)}
        aria-expanded={open}
        aria-controls="contact-fab-panel"
        aria-label={open ? "Cerrar contacto" : "Contáctame"}
        className="press flex items-center gap-2.5 rounded-full bg-brand px-4 py-3.5 font-semibold text-brand-contrast shadow-[var(--shadow-float)] hover:bg-brand-hover sm:px-5" // taste-skill-ignore: botón flotante
      >
        {open ? <CloseIcon className="size-5" aria-hidden="true" /> : <ChatIcon className="size-5" aria-hidden="true" />}
        <span className="hidden sm:inline">{open ? "Cerrar" : "Contáctame"}</span>
      </button>
    </div>
  );
}
