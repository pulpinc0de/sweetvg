import { describe, expect, it } from "vitest";
import { rutaInternaSegura } from "./rutas";

describe("rutaInternaSegura", () => {
  it.each(["/", "/cuenta/cambiar-contrasena", "/panel/empleados?pagina=2"])(
    "acepta la ruta interna %s",
    (ruta) => {
      expect(rutaInternaSegura(ruta)).toBe(ruta);
    },
  );

  it.each([
    ["una dirección de otro sitio", "https://sitio-malicioso.com"],
    ["una dirección sin esquema que apunta afuera", "//sitio-malicioso.com"],
    ["una barra invertida", "/\\sitio-malicioso.com"],
    ["un esquema javascript", "javascript:alert(1)"],
    ["una ruta que esconde un esquema", "/javascript:alert(1)"],
    ["una ruta relativa", "cuenta"],
    ["un valor vacío", ""],
  ])("rechaza %s", (_caso, valor) => {
    expect(rutaInternaSegura(valor)).toBe("/");
  });

  it("usa el destino por defecto indicado", () => {
    expect(rutaInternaSegura(null, "/panel")).toBe("/panel");
    expect(rutaInternaSegura("https://x.com", "/panel")).toBe("/panel");
  });
});
