import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import { ErrorDeApi, MENSAJE_SIN_CONEXION } from "./errores";

function responderCon(status: number, cuerpo?: unknown) {
  const respuesta =
    cuerpo === undefined
      ? new Response(null, { status })
      : new Response(JSON.stringify(cuerpo), {
          status,
          headers: { "content-type": "application/json" },
        });
  const simulado = vi.fn().mockResolvedValue(respuesta);
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api", () => {
  it("llama al proxy de este sitio y devuelve el JSON", async () => {
    const fetchSimulado = responderCon(200, { hola: "mundo" });
    await expect(api<{ hola: string }>("auth/yo")).resolves.toEqual({ hola: "mundo" });
    const [url, opciones] = fetchSimulado.mock.calls[0];
    expect(url).toBe("/api/auth/yo");
    expect(opciones).toMatchObject({ method: "GET", credentials: "same-origin" });
  });

  it("envía el cuerpo como JSON", async () => {
    const fetchSimulado = responderCon(200, {});
    await api("auth/panel/login", { metodo: "POST", cuerpo: { email: "a@b.com" } });
    const [, opciones] = fetchSimulado.mock.calls[0];
    expect(opciones.body).toBe(JSON.stringify({ email: "a@b.com" }));
    expect(opciones.headers).toEqual({ "content-type": "application/json" });
  });

  it("un pedido que no es de lectura y no tiene datos igual viaja como JSON (por ejemplo, cerrar sesión)", async () => {
    const fetchSimulado = responderCon(204);
    await api("auth/cerrar-sesion", { metodo: "POST" });
    const [, opciones] = fetchSimulado.mock.calls[0];
    expect(opciones.headers).toEqual({ "content-type": "application/json" });
    expect(opciones.body).toBe("{}");
  });

  it("una consulta de lectura no lleva cuerpo", async () => {
    const fetchSimulado = responderCon(200, {});
    await api("empleados");
    const [, opciones] = fetchSimulado.mock.calls[0];
    expect(opciones.body).toBeUndefined();
    expect(opciones.headers).toBeUndefined();
  });

  it("una respuesta sin contenido devuelve undefined", async () => {
    responderCon(204);
    await expect(api("auth/cerrar-sesion", { metodo: "POST" })).resolves.toBeUndefined();
  });

  it("convierte el contrato de errores del backend en un ErrorDeApi", async () => {
    responderCon(400, {
      statusCode: 400,
      codigo: "DATOS_INVALIDOS",
      errores: { email: ["Ingresá un correo electrónico válido."] },
      erroresGenerales: [],
    });
    const error = await api("auth/panel/login", { metodo: "POST", cuerpo: {} }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ErrorDeApi);
    expect(error).toMatchObject({
      status: 400,
      codigo: "DATOS_INVALIDOS",
      errores: { email: ["Ingresá un correo electrónico válido."] },
    });
  });

  it("si el error no sigue el contrato, muestra un mensaje genérico y no el texto crudo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>Bad Gateway</html>", { status: 502 })),
    );
    const error = (await api("auth/yo").catch((e: unknown) => e)) as ErrorDeApi;
    expect(error).toBeInstanceOf(ErrorDeApi);
    expect(error.status).toBe(502);
    expect(error.mensajes.join(" ")).not.toContain("Bad Gateway");
  });

  it("si no hay conexión, avisa en lenguaje natural", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const error = (await api("auth/yo").catch((e: unknown) => e)) as ErrorDeApi;
    expect(error).toBeInstanceOf(ErrorDeApi);
    expect(error.mensajes).toEqual([MENSAJE_SIN_CONEXION]);
  });
});
