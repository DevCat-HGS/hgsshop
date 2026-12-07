import { Link } from "react-router-dom";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/layout/Logo";
import { site } from "@/config/site";
import { GithubIcon, LinkedinIcon, WhatsappIcon } from "@/components/icons";
import { whatsappMessage, whatsappUrl } from "@/lib/whatsapp";

const links = [
  { to: "/productos", label: "Catálogo" },
  { to: "/desarrollo-a-medida", label: "A medida" },
  { to: "/contacto", label: "Contacto" },
  { to: "/privacidad", label: "Privacidad" },
  { to: "/terminos", label: "Términos" },
] as const;

const socials = [
  { href: whatsappUrl(whatsappMessage()), label: "Escribir por WhatsApp", Icon: WhatsappIcon },
  { href: site.social.github, label: "GitHub de DevCat-HGS", Icon: GithubIcon },
  { href: site.social.linkedin, label: "LinkedIn de Harol Guerrero Salgado", Icon: LinkedinIcon },
] as const;

const currentYear = new Date().getFullYear();

/**
 * Footer corto: una sola franja con marca, enlaces y redes. Es siempre lo último de la página y no participa en
 * ningún encaje de scroll: nada lo mueve ni lo deja a medias.
 */
export function Footer() {
  return (
    <footer className="border-t border-border bg-bg">
      <Container className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
        <div className="flex items-center gap-4">
          <Link to="/" aria-label={`${site.brand.name}, inicio`} className="rounded-sm">
            <Logo compact />
          </Link>
          <p className="hidden text-[13px] text-text-subtle lg:block">
            © {currentYear} {site.owner.name}
          </p>
        </div>

        <nav aria-label="Pie de página">
          <ul className="flex flex-wrap items-center gap-x-4 sm:gap-x-5">
            {links.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="inline-flex items-center py-1.5 text-sm text-text-muted transition-colors hover:text-text pointer-coarse:min-h-11"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <ul className="flex items-center gap-2">
          {socials.map(({ href, label, Icon }) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="flex size-10 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface hover:text-brand"
              >
                <Icon className="size-[18px]" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>

        <p className="w-full text-[13px] text-text-subtle lg:hidden">
          © {currentYear} {site.owner.name}
        </p>
      </Container>
    </footer>
  );
}
