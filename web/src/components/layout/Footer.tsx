import { Link } from "react-router-dom";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/layout/Logo";
import { site } from "@/config/site";
import { GithubIcon, LinkedinIcon, WhatsappIcon } from "@/components/icons";
import { whatsappMessage, whatsappUrl } from "@/lib/whatsapp";

const columns = [
  {
    title: "Producto",
    links: [
      { to: "/productos", label: "Catálogo" },
      { to: "/demos/taskpro", label: "Demo de TaskPro" },
      { to: "/desarrollo-a-medida", label: "Desarrollo a medida" },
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
      { to: "/privacidad", label: "Aviso de privacidad" },
      { to: "/terminos", label: "Términos del servicio" },
    ],
  },
];

const currentYear = new Date().getFullYear();
const linkClasses = "inline-flex items-center text-sm text-text-muted transition-colors hover:text-text pointer-coarse:min-h-11";

/** S11 · Footer. En la portada es el destino del último scroll, tras el cierre (snap-end). */
export function Footer() {
  return (
    <footer /* taste-skill-ignore: footer elegido por el cliente */ className="relative snap-end border-t border-border bg-bg/70 backdrop-blur-sm">
      <div /* taste-skill-ignore: footer elegido por el cliente */ className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/50 to-transparent" aria-hidden="true" />
      <Container className="grid grid-cols-2 gap-10 py-16 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 flex flex-col gap-4 md:col-span-1">
          <Logo />
          <p className="max-w-xs text-sm text-pretty text-text-muted">{site.brand.tagline}.</p>
          <a href={`mailto:${site.contact.email}`} className="inline-flex items-center text-[13px] text-text-muted transition-colors hover:text-brand pointer-coarse:min-h-11">
            {site.contact.email}
          </a>
          <div className="mt-1 flex items-center gap-3">
            {[
              { href: whatsappUrl(whatsappMessage()), label: "Escribir por WhatsApp", Icon: WhatsappIcon },
              { href: site.social.github, label: "GitHub de DevCat-HGS", Icon: GithubIcon },
              { href: site.social.linkedin, label: "LinkedIn de Harol Guerrero Salgado", Icon: LinkedinIcon },
            ].map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="flex size-10 items-center justify-center rounded-full border border-border-strong text-text-muted transition-colors hover:border-brand hover:text-brand"
              >
                <Icon className="size-[18px]" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="mb-4 text-[13px] font-semibold uppercase tracking-[0.14em] text-text-subtle">{column.title}</p>
            <ul className="flex flex-col gap-2.5 pointer-coarse:gap-0">
              {column.links.map((link) => (
                <li key={link.label}>
                  {"external" in link && link.external ? (
                    <a href={link.to} target="_blank" rel="noreferrer" className={linkClasses}>
                      {link.label} ↗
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
      </Container>

      <Container /* taste-skill-ignore: footer elegido por el cliente */ className="flex flex-col gap-2 border-t border-border py-6 text-[13px] text-text-subtle sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {currentYear} {site.owner.name}
        </p>
        <p className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
          Catálogo en desarrollo activo
        </p>
      </Container>
    </footer>
  );
}
