// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE_SESION } from "@/lib/sesion-servidor";
import { GET, POST } from "./route";

const VENCE = new Date(Date.now() + 8 * 3600_000).toISOString();

function pedido(
  ruta: string,
  {
    metodo = "GET",
    cuerpo,
    cookie,
    tipo = "application/json",
    ip,
  }: {
    metodo?: string;
    cuerpo?: unknown;
    cookie?: string;
    tipo?: string;
    ip?: string;
  } = {},
) {
  const encabezados = new Headers();
  if (cuerpo !== undefined) encabezados.set("content-type", tipo);
  if (cookie) encabezados.set("cookie", `${COOKIE_SESION}=${cookie}`);
  if (ip) encabezados.set("x-forwarded-for", ip);
  return new NextRequest(`http://localhost:3001/api/${ruta}`, {
    method: metodo,
    headers: encabezados,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
}

const contexto = (ruta: string) => ({
  params: Promise.resolve({ ruta: ruta.split("/") }),
});

function backendResponde(status: number, cuerpo?: unknown) {
  const simulado = vi.fn().mockResolvedValue(
    cuerpo === undefined
      ? new Response(null, { status })
      : new Response(JSON.stringify(cuerpo), {
          status,
          headers: { "content-type": "application/json" },
        }),
  );
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("proxy hacia el backend", () => {
  it("deja pasar un PDF tal cual, con el nombre del archivo", async () => {
    const bytes = new TextEncoder().encode("%PDF-1.3 contenido");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(bytes, {
          status: 200,
          headers: {
            "content-type": "application/pdf",
            "content-disposition": 'attachment; filename="cierre-de-caja-2026-11-12.pdf"',
          },
        }),
      ),
    );

    const respuesta = await GET(
      pedido("cierre-caja/abc/pdf", { cookie: "jwt" }),
      contexto("cierre-caja/abc/pdf"),
    );

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("content-type")).toBe("application/pdf");
    expect(respuesta.headers.get("content-disposition")).toContain("cierre-de-caja-2026-11-12.pdf");
    expect(new TextDecoder().decode(await respuesta.arrayBuffer())).toBe("%PDF-1.3 contenido");
  });

  it("al iniciar sesión guarda el token en una cookie httpOnly y no lo devuelve al navegador", async () => {
    backendResponde(200, {
      token: "jwt-secreto",
      expiraEn: VENCE,
      usuario: { id: "u1" },
    });

    const respuesta = await POST(
      pedido("auth/panel/login", {
        metodo: "POST",
        cuerpo: { email: "a@b.com", contrasena: "x" },
      }),
      contexto("auth/panel/login"),
    );

    const cuerpo = await respuesta.json();
    expect(JSON.stringify(cuerpo)).not.toContain("jwt-secreto");
    expect(cuerpo.usuario).toEqual({ id: "u1" });
    const cookie = respuesta.cookies.get(COOKIE_SESION);
    expect(cookie?.value).toBe("jwt-secreto");
    const encabezado = respuesta.headers.get("set-cookie") ?? "";
    expect(encabezado).toMatch(/HttpOnly/i);
    expect(encabezado).toMatch(/SameSite=lax/i);
    expect(encabezado).toMatch(/Path=\//i);
  });

  it("al registrar un cliente nuevo también guarda el token que viene dentro de `sesion`", async () => {
    backendResponde(201, {
      verificacionPendiente: false,
      sesion: { token: "jwt-secreto", expiraEn: VENCE, usuario: { id: "u1" } },
    });
    const respuesta = await POST(
      pedido("auth/tienda/registro", { metodo: "POST", cuerpo: {} }),
      contexto("auth/tienda/registro"),
    );
    expect(respuesta.cookies.get(COOKIE_SESION)?.value).toBe("jwt-secreto");
    expect(JSON.stringify(await respuesta.json())).not.toContain("jwt-secreto");
  });

  it("si el registro pide confirmar el correo no crea ninguna cookie", async () => {
    backendResponde(201, {
      verificacionPendiente: true,
      mensaje: "Revisá tu correo.",
    });
    const respuesta = await POST(
      pedido("auth/tienda/registro", { metodo: "POST", cuerpo: {} }),
      contexto("auth/tienda/registro"),
    );
    expect(respuesta.cookies.get(COOKIE_SESION)).toBeUndefined();
    expect((await respuesta.json()).verificacionPendiente).toBe(true);
  });

  it("agrega el token de la cookie como Authorization y reenvía la dirección del usuario", async () => {
    const simulado = backendResponde(200, { id: "u1" });
    await GET(pedido("auth/yo", { cookie: "jwt-guardado", ip: "190.1.2.3" }), contexto("auth/yo"));
    const [url, opciones] = simulado.mock.calls[0];
    expect(String(url)).toBe("http://localhost:3000/api/auth/yo");
    const encabezados = opciones.headers as Headers;
    expect(encabezados.get("authorization")).toBe("Bearer jwt-guardado");
    expect(encabezados.get("x-forwarded-for")).toBe("190.1.2.3");
  });

  it("reenvía los parámetros de la consulta", async () => {
    const simulado = backendResponde(200, { items: [] });
    await GET(pedido("empleados?busqueda=ana&pagina=2"), contexto("empleados"));
    expect(String(simulado.mock.calls[0][0])).toBe(
      "http://localhost:3000/api/empleados?busqueda=ana&pagina=2",
    );
  });

  it("devuelve el error del backend tal cual, con su estado", async () => {
    const error = {
      statusCode: 400,
      codigo: "DATOS_INVALIDOS",
      errores: { email: ["Ingresá un correo electrónico válido."] },
      erroresGenerales: [],
    };
    backendResponde(400, error);
    const respuesta = await POST(
      pedido("auth/panel/login", { metodo: "POST", cuerpo: {} }),
      contexto("auth/panel/login"),
    );
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toEqual(error);
    expect(respuesta.cookies.get(COOKIE_SESION)).toBeUndefined();
  });

  it("un ingreso con datos incorrectos no borra una sesión que ya existía", async () => {
    backendResponde(401, {
      statusCode: 401,
      codigo: "REGLA_DE_NEGOCIO",
      errores: {},
      erroresGenerales: ["Correo o contraseña incorrectos."],
    });
    const respuesta = await POST(
      pedido("auth/panel/login", {
        metodo: "POST",
        cuerpo: {},
        cookie: "viejo",
      }),
      contexto("auth/panel/login"),
    );
    expect(respuesta.headers.get("set-cookie")).toBeNull();
  });

  it("cerrar sesión borra la cookie aunque el token ya hubiera vencido", async () => {
    backendResponde(401, {
      statusCode: 401,
      codigo: "SESION_REQUERIDA",
      errores: {},
      erroresGenerales: ["Tu sesión terminó o no es válida. Iniciá sesión de nuevo."],
    });
    const respuesta = await POST(
      pedido("auth/cerrar-sesion", {
        metodo: "POST",
        cuerpo: {},
        cookie: "vencido",
      }),
      contexto("auth/cerrar-sesion"),
    );
    expect(respuesta.headers.get("set-cookie")).toMatch(new RegExp(`${COOKIE_SESION}=;`));
  });

  it("si el backend dice que la sesión terminó, borra la cookie", async () => {
    backendResponde(401, {
      statusCode: 401,
      codigo: "SESION_REQUERIDA",
      errores: {},
      erroresGenerales: ["Tu sesión terminó o no es válida. Iniciá sesión de nuevo."],
    });
    const respuesta = await GET(pedido("auth/yo", { cookie: "vencido" }), contexto("auth/yo"));
    expect(respuesta.status).toBe(401);
    expect(respuesta.headers.get("set-cookie")).toMatch(new RegExp(`${COOKIE_SESION}=;`));
  });

  it("cerrar sesión con éxito (sin contenido) también borra la cookie", async () => {
    const simulado = backendResponde(204);
    const respuesta = await POST(
      pedido("auth/cerrar-sesion", {
        metodo: "POST",
        cuerpo: {},
        cookie: "jwt",
      }),
      contexto("auth/cerrar-sesion"),
    );
    expect(respuesta.status).toBe(204);
    expect(respuesta.headers.get("set-cookie")).toMatch(new RegExp(`${COOKIE_SESION}=;`));
    expect((simulado.mock.calls[0][1].headers as Headers).get("authorization")).toBe("Bearer jwt");
  });

  it("deja pasar una respuesta sin contenido", async () => {
    backendResponde(204);
    const respuesta = await POST(
      pedido("auth/cerrar-sesion", {
        metodo: "POST",
        cuerpo: {},
        cookie: "jwt",
      }),
      contexto("auth/cerrar-sesion"),
    );
    expect(respuesta.status).toBe(204);
  });

  it("rechaza un pedido con cuerpo que no es JSON (evita formularios de otros sitios)", async () => {
    const simulado = backendResponde(200, {});
    const respuesta = await POST(
      pedido("empleados", {
        metodo: "POST",
        cuerpo: "x",
        tipo: "text/plain",
        cookie: "jwt",
      }),
      contexto("empleados"),
    );
    expect(respuesta.status).toBe(415);
    expect(simulado).not.toHaveBeenCalled();
  });

  describe("subida de archivos", () => {
    const subida = (cabeceras: Record<string, string> = {}, ruta = "solicitudes/imagenes") => {
      const formulario = new FormData();
      formulario.append("imagen", new Blob([new Uint8Array([137, 80, 78, 71])]), "foto.png");
      return new NextRequest(`http://localhost:3001/api/${ruta}`, {
        method: "POST",
        headers: { cookie: `${COOKIE_SESION}=jwt`, ...cabeceras },
        body: formulario,
      });
    };

    it("reenvía el archivo con su separador de partes y el token de la sesión", async () => {
      const simulado = backendResponde(201, {
        ruta: "solicitudes/c1/a.png",
        url: "https://x",
      });
      const respuesta = await POST(
        subida({ "x-requested-with": "fetch" }),
        contexto("solicitudes/imagenes"),
      );

      expect(respuesta.status).toBe(201);
      const enviado = simulado.mock.calls[0][1];
      expect((enviado.headers as Headers).get("content-type")).toMatch(
        /^multipart\/form-data; boundary=/,
      );
      expect((enviado.headers as Headers).get("authorization")).toBe("Bearer jwt");
      expect(enviado.body).toBeInstanceOf(ArrayBuffer);
    });

    it("sin el encabezado propio no deja pasar el archivo (evita formularios de otros sitios)", async () => {
      const simulado = backendResponde(201, {});
      const respuesta = await POST(subida(), contexto("solicitudes/imagenes"));

      expect(respuesta.status).toBe(415);
      expect(simulado).not.toHaveBeenCalled();
    });

    it("también deja subir las imágenes de un producto", async () => {
      const id = "3f2a1b4c-5d6e-4f70-8a91-b2c3d4e5f607";
      const simulado = backendResponde(201, { id });
      const respuesta = await POST(
        subida({ "x-requested-with": "fetch" }, `productos/${id}/imagenes`),
        contexto(`productos/${id}/imagenes`),
      );

      expect(respuesta.status).toBe(201);
      expect(simulado).toHaveBeenCalled();
    });

    it("en cualquier otra ruta, un archivo sigue sin pasar", async () => {
      const simulado = backendResponde(200, {});
      const respuesta = await POST(
        subida({ "x-requested-with": "fetch" }, "empleados"),
        contexto("empleados"),
      );

      expect(respuesta.status).toBe(415);
      expect(simulado).not.toHaveBeenCalled();
    });

    it("corta un archivo enorme antes de leerlo, con un mensaje claro", async () => {
      const simulado = backendResponde(201, {});
      const respuesta = await POST(
        subida({
          "x-requested-with": "fetch",
          "content-length": String(20 * 1024 * 1024),
        }),
        contexto("solicitudes/imagenes"),
      );

      expect(respuesta.status).toBe(413);
      expect((await respuesta.json()).erroresGenerales[0]).toMatch(/demasiado grande/);
      expect(simulado).not.toHaveBeenCalled();
    });
  });

  it("rechaza caminos que intentan salir de /api/", async () => {
    const simulado = backendResponde(200, {});
    const respuesta = await GET(pedido("salud"), {
      params: Promise.resolve({ ruta: ["..", "salud"] }),
    });
    expect(respuesta.status).toBe(400);
    expect(simulado).not.toHaveBeenCalled();
  });

  it("si el backend no responde, avisa con el formato del contrato de errores", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const respuesta = await GET(pedido("auth/yo"), contexto("auth/yo"));
    expect(respuesta.status).toBe(503);
    expect(await respuesta.json()).toMatchObject({
      codigo: "SERVICIO_NO_DISPONIBLE",
      erroresGenerales: [expect.any(String)],
    });
  });

  it("las respuestas no se guardan en caché", async () => {
    backendResponde(200, { id: "u1" });
    const respuesta = await GET(pedido("auth/yo", { cookie: "jwt" }), contexto("auth/yo"));
    expect(respuesta.headers.get("cache-control")).toBe("no-store");
  });
});

describe("casos poco comunes del proxy", () => {
  it("rechaza un envío sin tipo de contenido", async () => {
    const respuesta = await POST(pedido("clientes", { metodo: "POST" }), contexto("clientes"));

    expect(respuesta.status).toBe(415);
  });

  it("un archivo sin nombre pasa igual", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(new Uint8Array([1]), { headers: { "content-type": "application/pdf" } }),
      ),
    );

    const respuesta = await GET(pedido("reportes/ventas/pdf"), contexto("reportes/ventas/pdf"));

    expect(respuesta.headers.get("content-disposition")).toBeNull();
  });

  it.each([
    ["no es JSON", new Response("<html>", { status: 502 }), 502],
    ["no trae nada", new Response(null, { status: 204 }), 204],
  ])("si la respuesta %s, no la reenvía", async (_caso, delBackend, estado) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(delBackend));

    const respuesta = await GET(pedido("catalogo"), contexto("catalogo"));

    expect(respuesta.status).toBe(estado);
    expect(await respuesta.text()).toBe("");
  });
});
