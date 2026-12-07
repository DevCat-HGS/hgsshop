import { site } from "../config/site.ts";

/** Enlace de WhatsApp (wa.me) con el mensaje ya escrito. Función pura: se prueba sin DOM. */
export function whatsappUrl(message: string): string {
  return `https://wa.me/${site.contact.whatsapp.number}?text=${encodeURIComponent(message)}`;
}

/** Mensaje inicial para quien escribe desde una página concreta: el contexto llega sin que tenga que explicarlo. */
export function whatsappMessage(about?: string): string {
  return about
    ? `Hola, vi «${about}» en ${site.brand.name} y me gustaría hablar contigo.`
    : `Hola, vi ${site.brand.name} y me gustaría hablar contigo.`;
}
