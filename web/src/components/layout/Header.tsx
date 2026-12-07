import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/layout/Logo";
import { MenuIcon, CloseIcon } from "@/components/icons";

const navLinks = [
  { to: "/productos", label: "Productos" },
  { to: "/desarrollo-a-medida", label: "A medida" },
  { to: "/contacto", label: "Contacto" },
];

function navLinkClasses({ isActive }: { isActive: boolean }) {
  return `rounded-sm px-3 py-2 text-[15px] font-semibold transition-colors duration-150 ${
    isActive ? "text-text" : "text-text-muted hover:text-text"
  }`;
}

/** Barra lisa: marca, tres enlaces y una acción. Al hacer scroll se despega 1rem del borde superior y queda como una píldora redondeada. */
export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { pathname } = useLocation();
  const [menuPathname, setMenuPathname] = useState(pathname);

  // Cerrar el menú móvil al navegar (también con atrás/adelante del navegador).
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setIsMenuOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const floating = isScrolled || isMenuOpen;

  return (
    <header className="pointer-events-none sticky top-0 z-40 h-16">
      <Container>
        <div
          className={`pointer-events-auto mx-auto flex flex-col overflow-hidden border px-4 transition-[transform,background-color,border-color,box-shadow] duration-300 ease-out ${
            floating
              ? "translate-y-4 rounded-[1.75rem] border-border-strong bg-bg/95 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.6)]" // taste-skill-ignore: dirección visual pedida por el cliente (ver docs/marca/identidad.md)
              : "translate-y-1 rounded-[1.75rem] border-transparent bg-transparent"
          }`}
        >
          <div className="flex h-14 items-center justify-between gap-6">
            <NavLink to="/" aria-label="DevCat-HGS, inicio" className="rounded-sm">
              <Logo compact={floating} />
            </NavLink>

            <div className="hidden items-center gap-2 md:flex">
              <nav aria-label="Navegación principal" className="flex items-center gap-1">
                {navLinks.map((link) => (
                  <NavLink key={link.to} to={link.to} className={navLinkClasses}>
                    {link.label}
                  </NavLink>
                ))}
              </nav>
              <Button to="/desarrollo-a-medida" size="sm" className="ml-3">
                Solicitar cotización
              </Button>
            </div>

            <button
              type="button"
              className="press -mr-2 rounded-sm p-2 text-text md:hidden"
              aria-expanded={isMenuOpen}
              aria-controls="mobile-nav"
              aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
              onClick={() => setIsMenuOpen((open) => !open)}
            >
              {isMenuOpen ? <CloseIcon className="size-6" /> : <MenuIcon className="size-6" />}
            </button>
          </div>

          {isMenuOpen && (
            <nav id="mobile-nav" aria-label="Navegación principal (móvil)" className="flex flex-col gap-1 pb-4 md:hidden">
              {navLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) => `rounded-xl px-3 py-3 text-lg font-semibold ${isActive ? "bg-surface text-text" : "text-text-muted"}`}
                >
                  {link.label}
                </NavLink>
              ))}
              <Button to="/desarrollo-a-medida" className="mt-3">
                Solicitar cotización
              </Button>
            </nav>
          )}
        </div>
      </Container>
    </header>
  );
}
