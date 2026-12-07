import { Outlet, useLocation } from "react-router-dom";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BackButton } from "@/components/layout/BackButton";
import { ContactFab } from "@/components/layout/ContactFab";
import { Container } from "@/components/ui/Container";
import { SiteBackground } from "@/components/background/SiteBackground";
import { useReveal } from "@/hooks/useReveal";

export function Layout() {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  useReveal();

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <SiteBackground />
      <a href="#main-content" className="skip-link rounded-md bg-brand px-4 py-2 text-sm font-semibold text-brand-contrast">
        Saltar al contenido principal
      </a>
      <Header />
      <main id="main-content" className="flex-1">
        {!isHome && (
          <Container className="pt-6">
            <BackButton />
          </Container>
        )}
        <Outlet />
      </main>
      <Footer />
      <ContactFab />
    </div>
  );
}
