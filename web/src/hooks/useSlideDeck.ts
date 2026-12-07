import { useEffect } from "react";

/**
 * Activa el modo diapositivas mientras la página que lo usa está montada: cada sección `snap-start`
 * encaja al hacer scroll y el footer (`snap-end`) pide un scroll más tras la última. Es CSS nativo
 * (scroll-snap): no se intercepta la rueda ni el teclado. Las reglas están en index.css y solo aplican
 * en pantallas grandes.
 *
 * Las secciones tienen el alto de su contenido, así que el encaje es siempre por proximidad
 * (`slide-deck-soft`): ayuda a asentar una sección sin forzar saltos ni dejar contenido fuera de alcance.
 */
export function useSlideDeck() {
  useEffect(() => {
    const root = document.documentElement;

    root.classList.add("slide-deck-soft");

    return () => {
      root.classList.remove("slide-deck", "slide-deck-soft");
    };
  }, []);
}
