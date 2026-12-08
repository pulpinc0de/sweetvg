// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { COOKIE_SESION } from "@/lib/sesion-servidor";
import { config, proxy } from "./proxy";

const pedir = (ruta: string, conSesion = false) =>
  proxy(
    new NextRequest(`http://localhost:3001${ruta}`, {
      headers: conSesion ? { cookie: `${COOKIE_SESION}=jwt` } : {},
    }),
  );

describe("proxy de pantallas privadas", () => {
  it("con sesión deja pasar", () => {
    expect(pedir("/carrito", true).headers.get("location")).toBeNull();
  });

  it("sin sesión deja ver el ingreso del panel", () => {
    expect(pedir("/panel/ingresar").headers.get("location")).toBeNull();
  });

  it.each([
    ["/panel/clientes", "http://localhost:3001/panel/ingresar"],
    ["/carrito", "http://localhost:3001/ingresar?siguiente=%2Fcarrito"],
  ])("sin sesión desvía %s al ingreso", (ruta, destino) => {
    expect(pedir(ruta).headers.get("location")).toBe(destino);
  });

  it("declara las rutas que protege", () => {
    expect(config.matcher.length).toBeGreaterThan(0);
  });
});
