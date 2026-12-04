import { afterEach, describe, expect, it, vi } from "vitest";
import { api, subirArchivo } from "./api";
import { comoErrorDeApi, ErrorDeApi, MENSAJE_ERROR_INESPERADO } from "./errores";
import { formatearDiaYHora } from "./formatos";
import { aplicarErroresDelServidor } from "./formularios";
import { recargarEn } from "./navegacion";

afterEach(() => vi.unstubAllGlobals());

const archivo = new File(["x"], "foto.jpg", { type: "image/jpeg" });

describe("api y subirArchivo", () => {
  it.each([
    ["api", () => api("algo")],
    ["subirArchivo", () => subirArchivo("algo", "imagen", archivo)],
  ])("%s avisa si no hay conexión", async (_nombre, pedir) => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("sin red")));

    await expect(pedir()).rejects.toMatchObject({ codigo: "SERVICIO_NO_DISPONIBLE" });
  });

  it.each([
    ["api", () => api("algo")],
    ["subirArchivo", () => subirArchivo("algo", "imagen", archivo)],
  ])("%s deja pasar la cancelación", async (_nombre, pedir) => {
    const cancelado = new DOMException("cancelado", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cancelado));

    await expect(pedir()).rejects.toBe(cancelado);
  });

  it("envía el archivo como formulario", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"ruta":"a"}', { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    await expect(subirArchivo("subir", "imagen", archivo)).resolves.toEqual({ ruta: "a" });
    expect(fetch.mock.calls[0][1].body.get("imagen")).toBeInstanceOf(File);
  });
});

describe("errores, fechas y navegación", () => {
  it("sin mensajes usa el genérico", () => {
    expect(new ErrorDeApi(500, "ERROR_INTERNO", {}, []).mensajes).toEqual([MENSAJE_ERROR_INESPERADO]);
    expect(comoErrorDeApi("otra cosa").codigo).toBe("ERROR_INTERNO");
  });

  it("una fecha que no se entiende queda vacía", () => {
    expect(formatearDiaYHora("no es fecha", "—")).toBe("—");
  });

  it("un error sin ningún detalle igual muestra un mensaje", () => {
    const sinDetalle = new ErrorDeApi(500, "ERROR_INTERNO", {}, []);

    expect(aplicarErroresDelServidor(sinDetalle, vi.fn(), [])).toEqual([MENSAJE_ERROR_INESPERADO]);
  });

  it("recarga la página en la dirección pedida", () => {
    const replace = vi.fn();
    vi.stubGlobal("window", { location: { replace } });

    recargarEn("/panel");

    expect(replace).toHaveBeenCalledWith("/panel");
  });
});
