import { describe, expect, it } from "vitest";
import {
  extraerSesion,
  ipDelCliente,
  quitarToken,
  rutaPermitida,
} from "./sesion-servidor";

const VENCE = "2026-11-09T12:00:00.000Z";

describe("extraerSesion", () => {
  it("toma el token de un ingreso común", () => {
    expect(extraerSesion({ token: "abc", expiraEn: VENCE, usuario: {} })).toEqual({
      token: "abc",
      expiraEn: VENCE,
    });
  });

  it("toma el token de un registro, donde viene dentro de `sesion`", () => {
    const cuerpo = {
      verificacionPendiente: false,
      sesion: { token: "abc", expiraEn: VENCE, usuario: {} },
    };
    expect(extraerSesion(cuerpo)).toEqual({ token: "abc", expiraEn: VENCE });
  });

  it.each([
    ["una respuesta sin token", { mensaje: "ok" }],
    ["un registro que espera confirmar el correo", { verificacionPendiente: true }],
    ["un token sin vencimiento", { token: "abc" }],
    ["un valor que no es un objeto", "texto"],
    ["nada", undefined],
    ["una lista", []],
  ])("devuelve null con %s", (_caso, cuerpo) => {
    expect(extraerSesion(cuerpo)).toBeNull();
  });
});

describe("quitarToken", () => {
  it("saca el token de la respuesta y deja el resto", () => {
    expect(quitarToken({ token: "abc", expiraEn: VENCE, usuario: { id: "1" } })).toEqual({
      expiraEn: VENCE,
      usuario: { id: "1" },
    });
  });

  it("saca el token anidado de un registro", () => {
    const limpio = quitarToken({
      verificacionPendiente: false,
      sesion: { token: "abc", expiraEn: VENCE },
    });
    expect(limpio).toEqual({
      verificacionPendiente: false,
      sesion: { expiraEn: VENCE },
    });
    expect(JSON.stringify(limpio)).not.toContain("abc");
  });

  it("deja igual lo que no tiene token", () => {
    expect(quitarToken({ mensaje: "ok" })).toEqual({ mensaje: "ok" });
    expect(quitarToken(undefined)).toBeUndefined();
  });
});

describe("ipDelCliente", () => {
  it("usa la primera dirección de x-forwarded-for", () => {
    const encabezados = new Headers({ "x-forwarded-for": "190.1.2.3, 10.0.0.1" });
    expect(ipDelCliente(encabezados)).toBe("190.1.2.3");
  });

  it("si no hay, usa x-real-ip", () => {
    expect(ipDelCliente(new Headers({ "x-real-ip": "190.1.2.3" }))).toBe("190.1.2.3");
  });

  it("si no hay ninguna, devuelve null", () => {
    expect(ipDelCliente(new Headers())).toBeNull();
  });
});

describe("rutaPermitida", () => {
  it("acepta caminos normales", () => {
    expect(rutaPermitida(["auth", "panel", "login"])).toBe(true);
    expect(rutaPermitida(["empleados", "9f1c1e2a-0000-4000-8000-000000000000"])).toBe(true);
  });

  it.each([
    ["sin segmentos", []],
    ["un segmento vacío", ["auth", ""]],
    ["un punto", ["auth", "."]],
    ["dos puntos", ["auth", "..", "salud"]],
    ["una barra", ["auth/../salud"]],
    ["una barra invertida", ["auth\\salud"]],
  ])("rechaza %s", (_caso, segmentos) => {
    expect(rutaPermitida(segmentos)).toBe(false);
  });
});
