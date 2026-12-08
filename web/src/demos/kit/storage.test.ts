import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearDemoData, clearUiFlag, exportDemoData, importDemoData, isBlankStart, readUiFlag, setUiFlag, storageKey, uid } from "./storage";

/**
 * localStorage falso que reproduce lo que hace Chrome al quitar una clave: la última pasa a ocupar su lugar, así que
 * borrar mientras se recorre por índice se salta claves. Es el origen del bug de "Empezar vacío" en Pase.
 */
class FakeStorage {
  keys: string[] = [];
  values = new Map<string, string>();
  get length() {
    return this.keys.length;
  }
  key(i: number) {
    return this.keys[i] ?? null;
  }
  getItem(k: string) {
    return this.values.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (!this.values.has(k)) this.keys.push(k);
    this.values.set(k, v);
  }
  removeItem(k: string) {
    const at = this.keys.indexOf(k);
    if (at < 0) return;
    const last = this.keys.pop() as string;
    if (at < this.keys.length) this.keys[at] = last;
    this.values.delete(k);
  }
}

let store: FakeStorage;
beforeEach(() => {
  store = new FakeStorage();
  vi.stubGlobal("window", { localStorage: store });
});
afterEach(() => vi.unstubAllGlobals());

describe("claves y preferencias", () => {
  it("las claves de datos llevan el prefijo de la demo", () => {
    expect(storageKey("pase", "socios.v1")).toBe("hgs-demo:pase:socios.v1");
  });

  it("las preferencias de la página viven aparte y se pueden quitar", () => {
    expect(readUiFlag("tour:pase")).toBe(false);
    setUiFlag("tour:pase");
    expect(readUiFlag("tour:pase")).toBe(true);
    expect(store.getItem("hgs-demo-ui:tour:pase")).toBe("1");
    clearUiFlag("tour:pase");
    expect(readUiFlag("tour:pase")).toBe(false);
  });

  it("isBlankStart sigue a la preferencia de esa demo", () => {
    expect(isBlankStart("pase")).toBe(false);
    setUiFlag("blank:pase");
    expect(isBlankStart("pase")).toBe(true);
    expect(isBlankStart("cartera")).toBe(false);
  });

  it("uid genera ids distintos con el prefijo pedido", () => {
    const ids = new Set(Array.from({ length: 50 }, () => uid("v")));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id.startsWith("v")).toBe(true);
  });
});

describe("borrado y copia de seguridad", () => {
  function fill(slug: string, n: number) {
    for (let i = 0; i < n; i++) store.setItem(storageKey(slug, `almacen${i}.v1`), JSON.stringify({ i }));
  }

  it("clearDemoData borra TODAS las claves de la demo aunque el almacenamiento reordene al quitar", () => {
    fill("pase", 8);
    fill("otra", 3);
    setUiFlag("tour:pase");
    clearDemoData("pase");
    expect(exportDemoData("pase")).toEqual({});
    expect(Object.keys(exportDemoData("otra"))).toHaveLength(3);
    expect(readUiFlag("tour:pase")).toBe(true);
  });

  it("exporta e importa: importar reemplaza lo que había", () => {
    fill("cartera", 2);
    const copy = exportDemoData("cartera");
    expect(copy).toEqual({ "almacen0.v1": { i: 0 }, "almacen1.v1": { i: 1 } });
    store.setItem(storageKey("cartera", "viejo.v1"), "1");
    importDemoData("cartera", copy);
    expect(exportDemoData("cartera")).toEqual(copy);
  });

  it("sin almacenamiento no lanza: la copia sale vacía", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("denegado");
      },
    });
    expect(exportDemoData("pase")).toEqual({});
    expect(() => clearDemoData("pase")).not.toThrow();
    expect(readUiFlag("x")).toBe(false);
    expect(() => setUiFlag("x")).not.toThrow();
  });
});
