import { describe, expect, it } from "vitest";
import { whatsappMessage, whatsappUrl } from "@/lib/whatsapp";

describe("whatsapp", () => {
  it("arma el enlace con el número del sitio y el mensaje codificado", () => {
    const url = whatsappUrl("Hola, ¿qué tal?");
    expect(url.startsWith("https://wa.me/573215634429?text=")).toBe(true);
    expect(decodeURIComponent(url.split("?text=")[1])).toBe("Hola, ¿qué tal?");
  });

  it("el número va sin símbolos, como exige wa.me", () => {
    expect(whatsappUrl("x")).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
  });

  it("incluye el contexto de la página cuando se da", () => {
    expect(whatsappMessage("Imeon")).toContain("«Imeon»");
    expect(whatsappMessage()).not.toContain("«");
  });
});
