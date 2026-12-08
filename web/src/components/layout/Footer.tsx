import { Link } from "react-router-dom";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/layout/Logo";
import { site } from "@/config/site";
import { GithubIcon, LinkedinIcon, WhatsappIcon } from "@/components/icons";
import { whatsappMessage, whatsappUrl } from "@/lib/whatsapp";

interface FooterLink {
  to: string;
  label: string;
  external?: boolean;
}

const columns: { title: string; links: FooterLink[] }[] = [
  {
    title: "Producto",
    links: [
      { to: "/productos", label: "Catálogo" },
      { to: "/demos/taskpro", label: "Demo TaskPro" },
      { to: "/desarrollo-a-medida", label: "A medida" },
    ],
  },
  {
    title: "Empresa",
    links: [
      { to: "/contacto", label: "Contacto" },
      { to: site.owner.portfolioUrl, label: "Portafolio", external: true },
    ],
  },
  {
    title: "Legal",
    links: [
      { to: "/privacidad", label: "Privacidad" },
      { to: "/terminos", label: "Términos" },
    ],
  },
];

const socials = [
  { href: whatsappUrl(whatsappMessage()), label: "Escribir por WhatsApp", Icon: WhatsappIcon },
  { href: site.social.github, label: "GitHub de DevCat-HGS", Icon: GithubIcon },
  { href: site.social.linkedin, label: "LinkedIn de Harol Guerrero Salgado", Icon: LinkedinIcon },
] as const;

const currentYear = new Date().getFullYear();
const linkClasses = "inline-flex items-center py-1 text-sm text-text-muted transition-colors hover:text-text pointer-coarse:min-h-11";

/**
 * Footer compacto: marca, tres columnas de enlaces y redes en un solo bloque bajo (~170 px en escritorio). Es
 * siempre lo último de la página y no participa en ningún encaje de scroll; el scroll elástico del navegador
 * está apagado en `index.css`, así que al llegar aquí no hay nada más a lo que arrastrar.
 */
export function Footer() {
  return (
    <footer className="border-t border-border bg-bg">
      <Container className="grid grid-cols-3 gap-x-6 gap-y-4 py-6 md:grid-cols-[1.7fr_1fr_1fr_1fr]">
        <div className="col-span-3 flex flex-col gap-3 md:col-span-1">
          <Link to="/" aria-label={`${site.brand.name}, inicio`} className="w-fit rounded-sm">
            <Logo compact />
          </Link>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href={`mailto:${site.contact.email}`} className="inline-flex items-center py-1 text-[13px] text-text-muted transition-colors hover:text-text pointer-coarse:min-h-11">
              {site.contact.email}
            </a>
            <ul className="-ml-2 flex items-center">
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
          </div>
          <p className="hidden text-[13px] text-text-subtle md:block">
            © {currentYear} {site.owner.name}. {site.brand.tagline}.
          </p>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-text-subtle">{column.title}</p>
            <ul className="flex flex-col">
              {column.links.map((link) => (
                <li key={link.to}>
                  {link.external ? (
                    <a href={link.to} target="_blank" rel="noreferrer" className={linkClasses}>
                      {link.label}
                    </a>
                  ) : (
                    <Link to={link.to} className={linkClasses}>
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <p className="col-span-3 border-t border-border pt-3 text-[13px] text-text-subtle md:hidden">
          © {currentYear} {site.owner.name}. {site.brand.tagline}.
        </p>
      </Container>
    </footer>
  );
}